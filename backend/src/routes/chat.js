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
      .select('name maskedPhone rating totalRatings profileImage kycStatus tripsCompleted');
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

    const partner = await User.findById(otherId).select('name maskedPhone rating totalRatings profileImage kycStatus tripsCompleted');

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
