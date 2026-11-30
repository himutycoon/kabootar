const Parcel = require('../models/Parcel');
const Trip = require('../models/Trip');
const Message = require('../models/Message');
const { notify } = require('./notifications');
const { getCommittedWeight } = require('./tripCapacity');

const same = (a, b) => String(a?._id || a || '') === String(b?._id || b || '');
const { cityKey } = require('./cityKey');

// An offer is about one parcel; the sender must be one of the two chatting people.
// Returns { parcel } or { error }.
async function validateOfferParcel(parcelId, fromUserId, toUserId, amount) {
  if (!parcelId) return { parcel: null }; // older app versions send offers without a parcel
  if (!(Number(amount) > 0)) return { error: 'Enter a valid amount' };
  const parcel = await Parcel.findById(parcelId);
  if (!parcel) return { error: 'Parcel not found' };
  const senderIsFrom = same(parcel.userId, fromUserId);
  const senderIsTo = same(parcel.userId, toUserId);
  if (!senderIsFrom && !senderIsTo) return { error: 'That parcel does not belong to either of you' };
  const traveller = senderIsFrom ? toUserId : fromUserId;
  if (parcel.status === 'open') return { parcel };
  if (parcel.status === 'accepted' && same(parcel.travelerId, traveller)) return { parcel }; // price change before pickup
  return { error: 'This parcel already has a traveller or is finished' };
}

// The traveller's active trip on the parcel's route with room for it, soonest first
async function findCarryingTrip(travellerId, parcel) {
  const trips = await Trip.find({ userId: travellerId, status: 'active' });
  const from = cityKey(parcel.fromCity), to = cityKey(parcel.toCity);
  const matching = trips
    .filter(t => cityKey(t.fromCity) === from && cityKey(t.toCity) === to)
    .sort((a, b) => (a.dates?.[0] || 0) - (b.dates?.[0] || 0));
  for (const trip of matching) {
    const committed = await getCommittedWeight(trip._id);
    if (committed + parcel.weight <= trip.availableWeight) return { trip };
  }
  return { none: matching.length === 0 };
}

// The receiver of an offer accepts it. Assigns the traveller (when the parcel is still
// open) and locks in the price. Returns { parcel, message } or { status, error }.
async function acceptOffer(message, responder, io) {
  if (message.type !== 'offer' || !message.parcelId) return { status: 400, error: 'This offer cannot be accepted here' };
  if (!same(message.receiverId, responder._id)) return { status: 403, error: 'Only the person who received the offer can answer it' };
  if (message.offerStatus !== 'pending') return { status: 400, error: 'This offer was already answered' };

  const parcel = await Parcel.findById(message.parcelId);
  if (!parcel) return { status: 404, error: 'Parcel not found' };

  const offererIsSender = same(parcel.userId, message.senderId);
  const travellerId = offererIsSender ? responder._id : message.senderId;

  if (parcel.status === 'open') {
    const { trip, none } = await findCarryingTrip(travellerId, parcel);
    if (!trip) {
      const route = `${parcel.fromCity} → ${parcel.toCity}`;
      const iAmTraveller = same(travellerId, responder._id);
      return { status: 400, error: none
        ? (iAmTraveller ? `Post a trip on ${route} first, then accept` : `The traveller has no active trip on ${route}`)
        : (iAmTraveller ? 'Not enough room left on your trip for this parcel' : 'The traveller has no room left for this parcel') };
    }
    parcel.travelerId = travellerId;
    parcel.tripId = trip._id;
    parcel.status = 'accepted';
    parcel.acceptedAt = new Date();
  } else if (!(parcel.status === 'accepted' && same(parcel.travelerId, travellerId))) {
    return { status: 400, error: 'This parcel already has a traveller or is finished' };
  }
  parcel.offeredPrice = message.amount;
  await parcel.save();

  message.offerStatus = 'accepted';
  await message.save();
  // Any other open offers on this parcel are now moot
  await Message.updateMany({ parcelId: parcel._id, type: 'offer', offerStatus: 'pending', _id: { $ne: message._id } }, { offerStatus: 'declined' });

  const route = `${parcel.fromCity} → ${parcel.toCity}`;
  notify(message.senderId, {
    title: 'Deal agreed',
    body:  `${responder.name} accepted ₹${message.amount} for ${route}. Open the chat to arrange the handover.`,
    type:  'parcel_accepted',
    data:  { type: 'parcel_accepted', parcelId: String(parcel._id), senderId: String(responder._id), screen: `/chat/${responder._id}` },
  }).catch(() => {});
  const roomId = [String(responder._id), String(message.senderId)].sort().join('_');
  io?.to(roomId).emit('offer_updated', { messageId: String(message._id), offerStatus: 'accepted', parcelId: String(parcel._id), parcelStatus: parcel.status });
  io?.to(String(message.senderId)).emit('offer_updated', { messageId: String(message._id), offerStatus: 'accepted', parcelId: String(parcel._id), parcelStatus: parcel.status });
  return { parcel, message };
}

async function declineOffer(message, responder, io) {
  if (message.type !== 'offer') return { status: 400, error: 'Not an offer' };
  if (!same(message.receiverId, responder._id)) return { status: 403, error: 'Only the person who received the offer can answer it' };
  if (message.offerStatus !== 'pending') return { status: 400, error: 'This offer was already answered' };
  message.offerStatus = 'declined';
  await message.save();
  notify(message.senderId, {
    title: 'Offer declined',
    body:  `${responder.name} declined your offer of ₹${message.amount}. You can send a different amount.`,
    type:  'message',
    data:  { type: 'message', senderId: String(responder._id), screen: `/chat/${responder._id}` },
  }).catch(() => {});
  const roomId = [String(responder._id), String(message.senderId)].sort().join('_');
  io?.to(roomId).emit('offer_updated', { messageId: String(message._id), offerStatus: 'declined', parcelId: String(message.parcelId || '') });
  io?.to(String(message.senderId)).emit('offer_updated', { messageId: String(message._id), offerStatus: 'declined', parcelId: String(message.parcelId || '') });
  return { message };
}

// Either person can call off a deal until the parcel has been picked up. The parcel
// goes back to the open list so another traveller can take it.
async function cancelDeal(parcel, user, io) {
  const isSender = same(parcel.userId, user._id);
  const isTraveller = same(parcel.travelerId, user._id);
  if (!isSender && !isTraveller) return { status: 403, error: 'Only the sender or the traveller can cancel this deal' };
  if (parcel.status !== 'accepted') return { status: 400, error: 'A deal can only be cancelled before the parcel is picked up' };

  const otherId = String(isSender ? parcel.travelerId : parcel.userId);
  parcel.travelerId = null;
  parcel.tripId = null;
  parcel.status = 'open';
  parcel.acceptedAt = null;
  for (const k of ['pickupOtp', 'pickupOtpExpiry', 'deliveryOtp', 'deliveryOtpExpiry']) parcel[k] = null;
  parcel.pickupOtpAttempts = 0;
  parcel.deliveryOtpAttempts = 0;
  await parcel.save();
  await Message.updateMany({ parcelId: parcel._id, type: 'offer', offerStatus: 'accepted' }, { offerStatus: 'cancelled' });

  notify(otherId, {
    title: 'Deal cancelled',
    body:  `${user.name} cancelled the deal for ${parcel.fromCity} → ${parcel.toCity}. The parcel is open again.`,
    type:  'parcel',
    data:  { type: 'parcel_cancelled', parcelId: String(parcel._id), senderId: String(user._id), screen: `/chat/${user._id}` },
  }).catch(() => {});
  for (const id of [otherId, String(user._id)]) io?.to(id).emit('parcel_updated', { parcelId: String(parcel._id), status: 'open' });
  return { parcel };
}

module.exports = { validateOfferParcel, acceptOffer, declineOffer, cancelDeal };
