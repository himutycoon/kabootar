// What the Kabutar assistant knows about the product. Every answer here must match how the app
// really works today; when a feature changes, change it here too. Admin-taught answers (from the
// unanswered-questions inbox) are stored in the database and added on top of these.

const KNOWLEDGE = [
  {
    id: 'what-is-kabutar',
    title: 'What Kabutar is',
    keywords: ['kabutar', 'what', 'about', 'how works', 'app', 'service', 'company'],
    content: 'Kabutar connects people travelling between Indian cities with people who need a parcel sent the same way. Senders post a parcel request, travellers post their trip, they agree the details in the in-app chat, and the handover is confirmed with one-time codes inside the app.',
  },
  {
    id: 'send-parcel',
    title: 'How to send a parcel',
    keywords: ['send', 'post parcel', 'parcel request', 'sender', 'ship', 'courier', 'deliver my'],
    content: 'Tap Post, choose Send a parcel, add the pickup and destination cities, what you are sending, its approximate weight and an optional price and "needed by" date. Travellers on that route can see your request and message you. You can also open any trip and tap Request to send. You can have up to 5 open parcel requests at a time.',
    link: '/parcels',
  },
  {
    id: 'post-trip',
    title: 'How to earn by carrying parcels',
    keywords: ['travel', 'traveller', 'post trip', 'earn', 'carry', 'money', 'income', 'journey'],
    content: 'Tap Post, choose I am travelling, add your route, travel dates, transport (train, flight, bus or car), how many kg you can carry and your price per kg. Your ID must be verified before you can post a trip. Senders on your route can then send you booking requests, and you get alerts when a matching parcel is posted.',
    link: '/trips',
  },
  {
    id: 'kyc',
    title: 'ID verification (KYC)',
    keywords: ['kyc', 'verify', 'verification', 'id', 'aadhaar', 'identity', 'verified', 'tick', 'document', 'selfie'],
    content: 'Open Profile, then Identity verification, and upload a government ID and a selfie. The Kabutar team reviews it and you get a notification when it is approved or if anything needs re-uploading. Verified users show a tick on their profile. ID verification is required to post trips.',
    link: '/kyc',
  },
  {
    id: 'price',
    title: 'Prices and fair price suggestion',
    keywords: ['price', 'cost', 'charge', 'fee', 'how much', 'rate', 'fair', 'cheap', 'expensive'],
    content: 'Travellers set a price per kg on their trip, and senders can offer a total price on their request. The final price is agreed in chat: either person can send an offer, and the other can accept or reply with a different price. When posting a parcel, Kabutar shows a fair price range based on real agreed deals on that route, when there is enough data.',
  },
  {
    id: 'payment',
    title: 'Paying the traveller',
    keywords: ['pay', 'payment', 'upi', 'cash', 'money', 'paid', 'advance', 'refund', 'escrow'],
    content: 'Kabutar does not take payments inside the app yet. The sender and traveller agree in chat how and when to pay. For safety, avoid paying the full amount before pickup, and never share OTPs, bank details or card numbers with anyone.',
  },
  {
    id: 'request-to-send',
    title: 'Booking requests and offers',
    keywords: ['request', 'book', 'booking', 'offer', 'accept', 'counter', 'deal', 'negotiate'],
    content: 'Open a trip and tap Request to send, pick your parcel on that route and set a price. The traveller gets it in chat and can accept it or reply with a different price. When an offer is accepted, the deal is agreed and the parcel is assigned to that traveller and trip.',
  },
  {
    id: 'pickup-code',
    title: 'Pickup code',
    keywords: ['pickup', 'pick up', 'code', 'otp', 'handover', 'meet', 'collect'],
    content: 'When the sender and traveller meet, the traveller taps Verify pickup code. A one-time code appears on the sender\'s screen; the sender reads it out and the traveller enters it. That confirms the traveller has the parcel. Codes expire, and too many wrong attempts cancel a code, so a new one must be requested.',
    link: '/my-parcels',
  },
  {
    id: 'delivery-code',
    title: 'Delivery code and completing an order',
    keywords: ['delivery', 'deliver', 'receiver', 'complete', 'received', 'code', 'drop', 'confirm'],
    content: 'At the destination, the traveller taps Verify delivery code. The code goes to the sender, who gives it to the person receiving the parcel; the receiver reads it out and the traveller enters it, which completes the order. If the traveller marks it delivered another way, the sender confirms receipt in My parcels. Both people can then rate each other.',
    link: '/my-parcels',
  },
  {
    id: 'trip-status',
    title: 'Tracking a parcel on the way',
    keywords: ['track', 'tracking', 'status', 'where', 'location', 'on the way', 'reached', 'departed', 'live'],
    content: 'After pickup, the traveller shares trip status in the app: departed, reached the destination city, and out for delivery. The sender gets a notification at each step and sees the timeline in My parcels and the chat.',
    link: '/my-parcels',
  },
  {
    id: 'cancel',
    title: 'Cancelling a deal or request',
    keywords: ['cancel', 'cancellation', 'back out', 'stop', 'delete request', 'withdraw'],
    content: 'Before pickup, either the sender or the traveller can cancel an agreed deal from the deal card; the parcel goes back to open so other travellers can carry it. After pickup a deal cannot be cancelled in the app; contact support if something goes wrong. A sender can delete an open request from My parcels.',
  },
  {
    id: 'prohibited',
    title: 'What you cannot send',
    keywords: ['prohibited', 'banned', 'allowed', 'not allowed', 'illegal', 'liquid', 'cash', 'drugs', 'weapon', 'battery', 'medicine', 'can i send'],
    content: 'Not allowed: cash or currency, liquids and flammable goods, drugs or narcotics, weapons or ammunition, counterfeit goods, and anything banned under Indian law. Travellers can refuse any parcel, and should check what they carry at pickup.',
  },
  {
    id: 'safety',
    title: 'Staying safe',
    keywords: ['safe', 'safety', 'trust', 'scam', 'fraud', 'fake', 'risk', 'secure', 'damage', 'lost', 'insurance'],
    content: 'Check for the verified tick and reviews, keep conversations in the in-app chat, meet in a public place such as a station, take photos at pickup, and only confirm handovers with the in-app codes. Kabutar does not offer parcel insurance yet, so declare items honestly and avoid sending high-value items. You can block or report anyone from their profile or chat.',
  },
  {
    id: 'block-report',
    title: 'Blocking or reporting someone',
    keywords: ['block', 'report', 'abuse', 'harass', 'spam', 'unblock'],
    content: 'Open the person\'s profile or chat and choose Block or Report. Blocked users cannot message you and their trips and requests are hidden from you. Manage blocked users in Profile, under Privacy.',
  },
  {
    id: 'reviews',
    title: 'Ratings and reviews',
    keywords: ['review', 'rating', 'rate', 'stars', 'feedback'],
    content: 'After a delivery is completed, the sender and traveller can rate each other. Reviews only come from completed deliveries, and your rating shows on your profile and trip cards.',
  },
  {
    id: 'referral',
    title: 'Refer a friend',
    keywords: ['refer', 'referral', 'invite', 'points', 'reward', 'friend', 'code'],
    content: 'Open Profile, then Refer a friend, and share your link. You earn reward points when friends join and complete their first delivery. Your points show on the Refer a friend screen.',
    link: '/refer',
  },
  {
    id: 'alerts',
    title: 'Notifications and route alerts',
    keywords: ['notification', 'alert', 'route alert', 'notify', 'push', 'mute'],
    content: 'Kabutar alerts you about messages, deal updates and handover codes. You can follow a route to be told when a new trip or parcel is posted on it, and Kabutar also tells you when a newly posted trip or parcel matches yours. Choose what you get in Profile, under Notifications and Route alerts.',
    link: '/profile',
  },
  {
    id: 'account',
    title: 'Changing details or deleting the account',
    keywords: ['account', 'delete', 'remove', 'deactivate', 'phone number', 'change name', 'profile', 'edit'],
    content: 'Edit your name, hometown, bio and photo in Profile, under Personal information. To delete your account, open Profile and tap Delete account; it is deleted after 3 days, and logging in during that time cancels the deletion.',
    link: '/profile',
  },
  {
    id: 'contact',
    title: 'Contacting the Kabutar team',
    keywords: ['contact', 'support', 'help', 'email', 'complaint', 'team', 'human', 'customer care', 'problem'],
    content: 'Email kabutar.support@gmail.com with your registered phone number and what happened. For a problem with a delivery, include the route and the other person\'s name.',
  },
];

// Paths the assistant may link to (anything else is removed from replies)
const SAFE_LINKS = ['/app', '/explore', '/trips', '/parcels', '/my-parcels', '/messages', '/profile', '/kyc', '/refer', '/notifications', '/privacy', '/terms'];

module.exports = { KNOWLEDGE, SAFE_LINKS };
