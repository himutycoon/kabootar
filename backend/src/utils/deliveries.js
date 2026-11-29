const User = require('../models/User');
const { notify } = require('./notifications');

// After a delivery completes, ask both people to review each other
function promptReviews(parcel, senderId) {
  const travelerId = parcel.travelerId?._id || parcel.travelerId;
  if (!travelerId) return;
  const route = `${parcel.fromCity} → ${parcel.toCity}`;
  notify(senderId, {
    title: 'How did your delivery go?',
    body:  `Leave a review for your traveller on ${route}. Reviews help others decide who to trust.`,
    type:  'parcel',
    data:  { type: 'review_prompt', parcelId: String(parcel._id), screen: '/my-parcels?tab=history' },
  }).catch(() => {});
  notify(travelerId, {
    title: 'Review your sender',
    body:  `Your delivery ${route} is complete. Leave a review for the sender.`,
    type:  'parcel',
    data:  { type: 'review_prompt', parcelId: String(parcel._id), screen: '/my-parcels?tab=history' },
  }).catch(() => {});
}

// Mark a parcel completed: count the delivery for the traveller, tell both people,
// and ask for reviews. Used when the delivery code is entered (the code is the
// sender's confirmation) and by the older "sender confirms receipt" button.
async function completeDelivery(parcel, io) {
  const senderId = String(parcel.userId?._id || parcel.userId);
  const travelerId = String(parcel.travelerId?._id || parcel.travelerId);
  parcel.status = 'completed';
  parcel.completedAt = new Date();
  await parcel.save();
  await User.findByIdAndUpdate(travelerId, { $inc: { tripsCompleted: 1 } });

  const route = `${parcel.fromCity} → ${parcel.toCity}`;
  notify(travelerId, {
    title: 'Delivery complete',
    body:  `Your delivery ${route} is confirmed. Your delivery count is updated.`,
    type:  'parcel',
    data:  { type: 'delivery_confirmed', parcelId: String(parcel._id), screen: '/my-parcels?tab=history' },
  }).catch(() => {});
  notify(senderId, {
    title: 'Your parcel was delivered',
    body:  `${route} is complete.`,
    type:  'parcel',
    data:  { type: 'delivered', parcelId: String(parcel._id), screen: '/my-parcels?tab=history' },
  }).catch(() => {});
  io?.to(travelerId).emit('delivery_confirmed', { parcelId: String(parcel._id), message: 'Delivery complete. Your delivery count is updated.' });
  io?.to(senderId).emit('parcel_completed', { parcelId: String(parcel._id) });
  promptReviews(parcel, senderId);
  require('./referrals').qualifyReferralsFor(parcel).catch(() => {});
  return parcel;
}

module.exports = { promptReviews, completeDelivery };
