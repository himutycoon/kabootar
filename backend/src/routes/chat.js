const express = require('express');
const { isBlockedBetween } = require('../utils/blocks');
const { isTrustedImageUrl } = require('../utils/safeUrl');
const { validateOfferParcel, acceptOffer, declineOffer } = require('../utils/offers');
const router = express.Router();
const Message = require('../models/Message');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { upload, storeUpload } = require('../utils/upload');
const { sendPush } = require('../utils/notifications');

// GET /api/chat/conversations
router.get('/conversations', protect, async (req, res) => {
  try {
    const userId = req.user._id;

    // One database pass: last message and unread count per person (no full history download)
    const rows = await Message.aggregate([
      { $match: { $or: [{ senderId: userId }, { receiverId: userId }] } },
      { $sort: { timestamp: -1 } },
      { $group: {
          _id: { $cond: [{ $eq: ['$senderId', userId] }, '$receiverId', '$senderId'] },
          lastMessage: { $first: '$$ROOT' },
          unreadCount: { $sum: { $cond: [{ $and: [{ $eq: ['$receiverId', userId] }, { $eq: ['$read', false] }] }, 1, 0] } },
      } },
      { $sort: { 'lastMessage.timestamp': -1 } },
      { $limit: 100 },
    ]);

    const partners = await User.find({ _id: { $in: rows.map(r => r._id) } })
      .select('name maskedPhone rating totalRatings profileImage kycStatus tripsCompleted work.org work.kind');
    const byId = new Map(partners.map(p => [String(p._id), p]));
    const conversations = rows.map(r => ({
      partner: byId.get(String(r._id)) || null,
      lastMessage: r.lastMessage,
      unreadCount: r.unreadCount,
    }));

    res.json({ conversations });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/chat/:userId
router.get('/:userId', protect, async (req, res) => {
  try {
    const myId = req.user._id;
    const otherId = req.params.userId;
    const page = parseInt(req.query.page) || 1;
    const limit = 50;

    const messages = await Message.find({
      $or: [
        { senderId: myId, receiverId: otherId },
        { senderId: otherId, receiverId: myId },
      ],
    })
      .sort({ timestamp: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    const partner = await User.findById(otherId).select('name maskedPhone rating totalRatings profileImage kycStatus tripsCompleted work.org work.kind');

    res.json({ messages: messages.reverse(), partner });

    // Mark as read after replying so opening a chat doesn't wait on the write
    Message.updateMany({ senderId: otherId, receiverId: myId, read: false }, { read: true }).catch(() => {});
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/chat/offers/:messageId/respond — { action: 'accept' | 'decline' }
router.post('/offers/:messageId/respond', protect, async (req, res) => {
  try {
    const message = await Message.findById(req.params.messageId);
    if (!message) return res.status(404).json({ message: 'Offer not found' });
    const action = req.body?.action;
    if (!['accept', 'decline'].includes(action)) return res.status(400).json({ message: 'action must be accept or decline' });
    if (await isBlockedBetween(req.user._id, message.senderId)) return res.status(403).json({ message: "You can't respond to this user." });
    const result = action === 'accept'
      ? await acceptOffer(message, req.user, req.io)
      : await declineOffer(message, req.user, req.io);
    if (result.error) return res.status(result.status || 400).json({ message: result.error });
    require('./explore').clearExploreCache(); // an accepted parcel leaves the public feed now
    res.json({ message: result.message, parcel: result.parcel || null });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/chat/:userId/image — multipart photo; stored on our storage, then sent as an image message
router.post('/:userId/image', protect, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Choose an image to send' });
    const to = req.params.userId;
    if (String(to) === String(req.user._id)) return res.status(400).json({ message: 'Invalid recipient' });
    if (await isBlockedBetween(req.user._id, to)) return res.status(403).json({ message: "You can't message this user." });

    const imageUrl = await storeUpload(req.file, `chat-images/${req.user._id}`);
    const message = await Message.create({ senderId: req.user._id, receiverId: to, text: '', type: 'image', imageUrl });

    if (req.io) {
      const roomId = [req.user._id.toString(), String(to)].sort().join('_');
      const payload = {
        _id: message._id, senderId: req.user._id, receiverId: to, text: '', type: 'image',
        imageUrl, parcelId: null, offerStatus: null, timestamp: message.timestamp,
      };
      req.io.to(roomId).emit('receive_message', payload);
      req.io.to(String(to)).emit('receive_message', payload); // clients ignore a message they already have
    }
    sendPush(to, {
      title: req.user.name,
      body:  'Sent you a photo',
      data:  { type: 'message', senderId: String(req.user._id) },
    });
    res.status(201).json({ message });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

// POST /api/chat/request-trip/:tripId { parcelId, amount } — a sender asks a traveller to carry one
// of their open parcels on this trip. Arrives in chat as a normal offer the traveller can accept.
router.post('/request-trip/:tripId', protect, async (req, res) => {
  try {
    const Trip = require('../models/Trip');
    const Parcel = require('../models/Parcel');
    const { cityKey } = require('../utils/cityKey');
    const { getCommittedWeight } = require('../utils/tripCapacity');
    const { notify } = require('../utils/notifications');
    const amount = Math.round(Number(req.body?.amount));
    if (!(amount > 0) || amount > 100000) return res.status(400).json({ message: 'Enter a price between ₹1 and ₹1,00,000' });

    const trip = await Trip.findById(req.params.tripId);
    if (!trip || trip.status !== 'active') return res.status(404).json({ message: 'This trip is no longer available' });
    const travellerId = String(trip.userId);
    if (travellerId === String(req.user._id)) return res.status(400).json({ message: 'This is your own trip' });
    if (await isBlockedBetween(req.user._id, travellerId)) return res.status(403).json({ message: "You can't message this user." });

    const parcel = await Parcel.findById(req.body?.parcelId);
    if (!parcel || String(parcel.userId) !== String(req.user._id)) return res.status(404).json({ message: 'Parcel not found' });
    if (parcel.status !== 'open') return res.status(400).json({ message: 'This parcel already has a traveller or is finished' });
    if (cityKey(parcel.fromCity) !== cityKey(trip.fromCity) || cityKey(parcel.toCity) !== cityKey(trip.toCity))
      return res.status(400).json({ message: `This trip goes ${trip.fromCity} → ${trip.toCity}, but your parcel is ${parcel.fromCity} → ${parcel.toCity}` });
    const room = trip.availableWeight - await getCommittedWeight(trip._id);
    if (parcel.weight > room) return res.status(400).json({ message: `The traveller has ${Math.max(0, room)} kg of space left; your parcel is ${parcel.weight} kg` });

    const already = await Message.exists({ senderId: req.user._id, receiverId: travellerId, parcelId: parcel._id, type: 'offer', offerStatus: 'pending' });
    if (already) return res.status(409).json({ message: 'You already sent this traveller a request for this parcel' });

    const message = await Message.create({
      senderId: req.user._id,
      receiverId: travellerId,
      text: `Booking request: ${parcel.weight} kg of ${parcel.itemType}, ${parcel.fromCity} → ${parcel.toCity}. ${parcel.description}`.slice(0, 500),
      type: 'offer',
      amount,
      parcelId: parcel._id,
      offerStatus: 'pending',
    });

    if (req.io) {
      const roomId = [String(req.user._id), travellerId].sort().join('_');
      req.io.to(roomId).emit('receive_message', {
        _id: message._id, senderId: req.user._id, receiverId: travellerId, text: message.text, type: 'offer',
        amount, imageUrl: null, parcelId: parcel._id, offerStatus: 'pending', timestamp: message.timestamp,
      });
    }
    notify(travellerId, {
      title: `Booking request from ${req.user.name?.split(' ')[0] || 'a sender'}`,
      body: `₹${amount} to carry ${parcel.weight} kg ${parcel.fromCity} → ${parcel.toCity}. Accept or reply in chat.`,
      type: 'parcel',
      data: { type: 'booking_request', senderId: String(req.user._id), parcelId: String(parcel._id), screen: `/chat/${req.user._id}` },
    }).catch(() => {});

    res.status(201).json({ message, travellerId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/chat/:userId
router.post('/:userId', protect, async (req, res) => {
  try {
    const { text, type, amount, imageUrl } = req.body;

    // For image messages text is optional; for others it is required
    if (type !== 'image' && !text) {
      return res.status(400).json({ message: 'Text required' });
    }
    if (type === 'image' && !isTrustedImageUrl(imageUrl)) {
      return res.status(400).json({ message: 'A valid image is required for image messages' });
    }

    if (String(req.params.userId) === String(req.user._id)) {
      return res.status(400).json({ message: 'Invalid recipient' });
    }
    if (await isBlockedBetween(req.user._id, req.params.userId)) {
      return res.status(403).json({ message: "You can't message this user." });
    }

    let offerParcelId = null;
    if (type === 'offer') {
      const { parcel, error } = await validateOfferParcel(req.body.parcelId, req.user._id, req.params.userId, amount);
      if (error) return res.status(400).json({ message: error });
      offerParcelId = parcel ? parcel._id : null;
    }

    const message = await Message.create({
      senderId:  req.user._id,
      receiverId: req.params.userId,
      text:      text || '',
      type:      type || 'text',
      amount:    amount || null,
      imageUrl:  imageUrl || null,
      parcelId:    offerParcelId,
      offerStatus: offerParcelId ? 'pending' : null,
    });

    if (req.io) {
      const roomId = [req.user._id.toString(), req.params.userId].sort().join('_');
      req.io.to(roomId).emit('receive_message', {
        _id:       message._id,
        senderId:  req.user._id,
        receiverId: req.params.userId,
        text:      message.text,
        type:      message.type,
        amount:    message.amount,
        imageUrl:  message.imageUrl,
        parcelId:    message.parcelId,
        offerStatus: message.offerStatus,
        timestamp: message.timestamp,
      });
    }

    // Push notification to receiver (fire-and-forget)
    const notifBody =
      type === 'offer'  ? `💰 Offer: ₹${amount}` :
      type === 'image'  ? '📷 Sent you an image' :
      (text || '').slice(0, 80);
    sendPush(req.params.userId, {
      title: `💬 ${req.user.name}`,
      body:  notifBody,
      data:  { type: 'message', senderId: String(req.user._id) },
    });

    res.status(201).json({ message });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
