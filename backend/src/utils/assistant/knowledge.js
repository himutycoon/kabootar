// What Kabu (the in-app assistant) knows about Kabutar. Every answer must match how the app and the
// Terms really work today; when a feature or rule changes, change it here too. Answers the team
// teaches from the admin inbox are stored in the database and added on top of these.
//
// keywords: words or short phrases people use for the topic (English, Hindi and Hinglish).
// Each keyword in the question scores 3; title words 2; other answer words a little.

const KNOWLEDGE = [
  // ── Getting started ─────────────────────────────────────────────────────────
  {
    id: 'what-is-kabutar',
    title: 'What Kabutar is',
    keywords: ['what is kabutar', 'about kabutar', 'this app', 'app work', 'how works', 'how does it work', 'company', 'courier company', 'kabutar kya'],
    content: 'Kabutar connects people travelling between Indian cities with people who need a parcel sent the same way. Senders post a parcel request, travellers post their trip, they agree the details in the in-app chat, and the handover is confirmed with one-time codes in the app. Kabutar is a platform that connects people; it is not a courier company.',
  },
  {
    id: 'signup',
    title: 'Signing up and logging in',
    keywords: ['sign up', 'signup', 'register', 'login', 'log in', 'create', 'create account', 'new account', 'new user', 'join', 'start', 'account banana'],
    content: 'Tap Log in, enter your mobile number and the OTP sent by SMS, or continue with Google. New users then add their name. You must be at least 18 to use Kabutar. After that, add a profile photo and your hometown, and verify your ID if you want to post trips.',
    link: '/profile',
  },
  {
    id: 'login-otp',
    title: 'Login OTP not received',
    keywords: ['otp not', 'otp nahi', 'no otp', 'sms not', 'code not received', 'not getting otp', 'otp late', 'cannot login', 'cant login', 'login problem', 'login nahi'],
    content: 'Check the number has the right 10 digits, that you have network, and wait up to a minute before tapping resend. If it says "Too many attempts", wait a while before trying again. You can also continue with Google instead. If it still fails, email kabutar.support@gmail.com with your number.',
  },
  {
    id: 'app-slow',
    title: 'App slow or "server is waking up"',
    keywords: ['slow', 'loading', 'waking up', 'not loading', 'stuck', 'server', 'error', 'crash', 'not working', 'blank'],
    content: 'Sometimes the first request after a quiet period takes up to a minute while the server starts; you will see "Server is waking up". Saved trips and parcels still show while offline. If a screen stays stuck, close and reopen the app, check your internet, and update to the latest version from the Play Store.',
  },
  {
    id: 'complete-profile',
    title: 'Completing your profile',
    keywords: ['complete profile', 'profile', 'profile photo', 'photo', 'hometown', 'bio', 'profile incomplete', 'percent'],
    content: 'Open Profile and finish the checklist: name, verified phone number, profile photo and hometown city. A complete profile with a photo and ID verification gets far more replies from travellers and senders.',
    link: '/profile',
  },
  {
    id: 'age',
    title: 'Who can use Kabutar',
    keywords: ['age', '18', 'minor', 'student', 'eligible', 'who can use'],
    content: 'You must be at least 18 years old and able to enter a legal agreement under Indian law to use Kabutar.',
  },
  {
    id: 'fees',
    title: 'Does Kabutar charge a fee',
    keywords: ['fee', 'commission', 'charge', 'free', 'subscription', 'kabutar charge', 'platform fee', 'paisa lagta'],
    content: 'Kabutar does not charge a platform fee right now, and posting trips and parcel requests is free. The only money involved is the price the sender and traveller agree between themselves.',
  },
  {
    id: 'india-only',
    title: 'Sending parcels abroad or within a city',
    keywords: ['international', 'abroad', 'outside india', 'country', 'dubai', 'usa', 'uk', 'within city', 'same city', 'local delivery'],
    content: 'Kabutar is for parcels between cities in India, carried by people already making that trip. It does not do international or same-city delivery.',
  },

  // ── Sending ─────────────────────────────────────────────────────────────────
  {
    id: 'send-parcel',
    title: 'How to send a parcel',
    keywords: ['send', 'post parcel', 'parcel request', 'sender', 'ship', 'courier', 'deliver my', 'bhejna'],
    content: 'Tap Post, choose Send a parcel, add the pickup and destination cities, what you are sending, its approximate weight and an optional price and "needed by" date. Travellers on that route see your request and get an alert. You can also open any trip and tap Request to send. You do not need ID verification to send a parcel.',
    link: '/parcels',
  },
  {
    id: 'request-limit',
    title: 'Limit of 5 open requests',
    keywords: ['5 open', 'five', 'limit', 'too many requests', 'cannot post parcel', 'cant post parcel'],
    content: 'You can have up to 5 open parcel requests at a time. Delete or finish one in My parcels before posting another.',
    link: '/my-parcels',
  },
  {
    id: 'no-travellers',
    title: 'No travellers on my route',
    keywords: ['no traveller', 'no travellers', 'nobody', 'no one', 'no trips', 'koi nahi', 'nahi mil', 'not finding', 'cant find', 'no match', 'not found', 'no result', 'empty'],
    content: 'Post a parcel request anyway: travellers with a trip on that route are alerted, and new travellers see it when they post. You can also follow the route in Profile, under Route alerts, to be told as soon as someone posts a trip. Nearby cities sometimes have more trips.',
    link: '/parcels',
  },
  {
    id: 'city-not-available',
    title: 'My city is not available',
    keywords: ['city not', 'not available', 'my city', 'service area', 'launch city', 'cities', 'not allowed city', 'which cities'],
    content: 'You can post trips and parcels between any cities or towns in India. If your town is not in the suggestions, type its name and choose "Use" to add it as typed. If nobody is on your route yet, set a route alert to be told when someone posts it.',
  },
  {
    id: 'packing',
    title: 'Packing and fragile items',
    keywords: ['pack', 'packing', 'fragile', 'glass', 'box', 'seal', 'sealed', 'breakable'],
    content: 'The sender must pack the parcel securely and describe its contents and weight accurately. Travellers should not open a sealed parcel, but they can ask what is inside and refuse anything they are not comfortable carrying. Avoid sending fragile or high-value items.',
  },
  {
    id: 'food-medicine',
    title: 'Food, sweets and medicines',
    keywords: ['food', 'sweets', 'mithai', 'pickle', 'achaar', 'medicine', 'tablets', 'perishable', 'homemade'],
    content: 'Packed food and sweets can be sent if the traveller agrees and it is sealed well; avoid perishable food on long journeys. Unlicensed pharmaceutical products are not allowed. Only send medicines that are legal and labelled, and tell the traveller exactly what they are.',
  },
  {
    id: 'documents',
    title: 'Sending documents',
    keywords: ['documents', 'papers', 'certificate', 'passport', 'file', 'envelope'],
    content: 'Documents are one of the most common parcels on Kabutar. Put them in a sealed envelope, choose Documents as the item type, and keep copies of anything important. Avoid sending original passports or cash.',
  },

  // ── Travelling ──────────────────────────────────────────────────────────────
  {
    id: 'post-trip',
    title: 'How to earn by carrying parcels',
    keywords: ['travel', 'traveller', 'post trip', 'post a trip', 'earn', 'carry', 'income', 'journey', 'kamai', 'trip post'],
    content: 'Tap Post, choose I am travelling, add your route, travel dates, transport (train, flight, bus or car), how many kg you can carry and your price per kg. Your ID must be verified before you can post a trip. Senders on your route can then send you booking requests, and you get alerts when a matching parcel is posted.',
    link: '/trips',
  },
  {
    id: 'edit-trip',
    title: 'Editing, marking full or deleting a trip',
    keywords: ['edit trip', 'change trip', 'delete trip', 'mark full', 'trip full', 'change date', 'date changed', 'cancel trip', 'remove trip'],
    content: 'Open Trips, then My trips. Tap Edit to change dates, weight or price, Full to stop new requests, or the bin to delete it. If you already agreed deals on the trip, tell those senders in chat first and cancel the deals before pickup if you can no longer carry them.',
    link: '/trips',
  },
  {
    id: 'weight-mismatch',
    title: 'Parcel heavier or different than described',
    keywords: ['heavier', 'more weight', 'weight more', 'overweight', 'different item', 'not as described', 'bigger', 'extra kg'],
    content: 'You can refuse a parcel at pickup if it is heavier or different from what was agreed, or agree a new price in chat before you take it. Senders should always describe weight and contents accurately.',
  },

  // ── Verification ────────────────────────────────────────────────────────────
  {
    id: 'kyc',
    title: 'ID verification (KYC)',
    keywords: ['kyc', 'verify', 'verification', 'id', 'aadhaar', 'identity', 'verified', 'tick', 'document upload', 'selfie', 'blue tick'],
    content: 'Open Profile, then Identity verification, and upload a government ID and a selfie. The Kabutar team reviews it and you get a notification when it is approved or if anything needs re-uploading. Verified users get a verified badge. ID verification is required to post trips, not to send parcels.',
    link: '/kyc',
  },
  {
    id: 'kyc-rejected',
    title: 'ID verification pending or rejected',
    keywords: ['kyc pending', 'kyc rejected', 'rejected', 'not approved', 'under review', 'how long', 'verification pending', 'action required'],
    content: 'Reviews are done by the Kabutar team, so they can take a little time; you get a notification either way. If it was not approved, upload again with a clear, uncropped photo of the full ID, a well-lit selfie, and the same name as on your profile. Until it is approved you cannot post trips, but you can still send parcels.',
    link: '/kyc',
  },
  {
    id: 'change-phone',
    title: 'Changing or verifying my phone number',
    keywords: ['change phone', 'phone number', 'new number', 'mobile number', 'already registered', 'number change'],
    content: 'Open Profile, then Phone number, and verify it with an OTP. One phone number can only belong to one account; if it says the number is already registered, sign in with that number instead or email kabutar.support@gmail.com.',
    link: '/profile',
  },
  {
    id: 'email-registered',
    title: 'Email or account already registered',
    keywords: ['email already', 'already registered', 'duplicate account', 'two accounts', 'another account', 'google account'],
    content: 'Each email and phone number can only be used by one account. Sign in with the phone number or Google account you used the first time. If you cannot get in, email kabutar.support@gmail.com.',
  },

  // ── Deals and prices ────────────────────────────────────────────────────────
  {
    id: 'price',
    title: 'Prices and fair price suggestion',
    keywords: ['price', 'cost', 'how much', 'rate', 'fair', 'cheap', 'expensive', 'per kg', 'kitna'],
    content: 'Travellers set a price per kg on their trip, and senders can offer a total price on their request. The final price is agreed in chat: either person can send an offer, and the other can accept or reply with a different price. When posting a parcel, Kabutar shows a fair price range based on real agreed deals on that route, when there is enough data.',
  },
  {
    id: 'payment',
    title: 'Paying the traveller',
    keywords: ['pay', 'payment', 'upi', 'cash', 'paid', 'advance', 'refund', 'escrow', 'money back'],
    content: 'Kabutar does not take payments inside the app yet. The sender and traveller agree in chat how and when to pay, and any payment is between them. For safety, avoid paying the full amount before pickup, keep the agreed price in the chat, and never share OTPs, bank details or card numbers.',
  },
  {
    id: 'request-to-send',
    title: 'Booking requests and offers',
    keywords: ['request', 'book', 'booking', 'offer', 'accept', 'counter', 'deal', 'negotiate'],
    content: 'Open a trip and tap Request to send, pick your parcel on that route and set a price. The traveller gets it in chat and can accept it or reply with a different price. When an offer is accepted, the deal is agreed and the parcel is assigned to that traveller and trip.',
  },
  {
    id: 'change-price',
    title: 'Changing the price after agreeing',
    keywords: ['change price', 'new price', 'increase price', 'more money', 'asking extra', 'extra money', 'price change'],
    content: 'Before pickup, either person can send a new offer in chat and the other can accept it. You never have to accept a higher price; if someone pressures you for more money, you can cancel the deal before pickup and report them.',
  },
  {
    id: 'cancel',
    title: 'Cancelling a deal or request',
    keywords: ['cancel', 'cancellation', 'back out', 'withdraw', 'delete request', 'cancel deal'],
    content: 'Before pickup, either the sender or the traveller can cancel an agreed deal from the deal card; the parcel goes back to open so other travellers can carry it. After pickup a deal cannot be cancelled in the app; contact support if something goes wrong. A sender can delete an open request from My parcels.',
    link: '/my-parcels',
  },

  // ── Handover ────────────────────────────────────────────────────────────────
  {
    id: 'pickup-code',
    title: 'Pickup code',
    keywords: ['pickup', 'pick up', 'pickup code', 'handover', 'handed over', 'hand over', 'meet', 'collect'],
    content: 'When the sender and traveller meet, the traveller taps Verify pickup code. A one-time code reaches the sender; the sender reads it out and the traveller enters it. That confirms the traveller has the parcel.',
    link: '/my-parcels',
  },
  {
    id: 'delivery-code',
    title: 'Delivery code and completing an order',
    keywords: ['delivery code', 'deliver', 'receiver', 'complete', 'received', 'drop', 'confirm receipt'],
    content: 'At the destination, the traveller taps Verify delivery code. The code goes to the sender, who gives it to the person receiving the parcel; the receiver reads it out and the traveller enters it, which completes the order. If the traveller marks it delivered another way, the sender confirms receipt in My parcels. Both people can then rate each other.',
    link: '/my-parcels',
  },
  {
    id: 'code-problems',
    title: 'Code expired, wrong or not received',
    keywords: ['code expired', 'expired', 'wrong code', 'invalid code', 'code not', 'code nahi', 'otp expired', 'attempts', 'resend code'],
    content: 'Pickup and delivery codes are valid for 10 minutes, and 5 wrong tries cancel a code. The traveller can ask for a new one after about 30 seconds. The sender sees the current code in the deal card (tap Show code) and in their notifications, so check there if it did not arrive.',
    link: '/my-parcels',
  },
  {
    id: 'receiver-unavailable',
    title: 'Receiver not available at delivery',
    keywords: ['receiver not', 'nobody to receive', 'not available', 'reschedule', 'late', 'delay', 'train late'],
    content: 'Message each other in the chat and agree a new time or place. The sender can share the delivery code with someone else who will receive the parcel. If plans change a lot, keep everything in the chat so there is a record.',
  },
  {
    id: 'no-show',
    title: 'The other person did not turn up',
    keywords: ['no show', 'did not come', 'not come', 'didnt come', 'not coming', 'not turn up', 'not responding', 'no reply', 'ghosted', 'not answering', 'jawab nahi'],
    content: 'Message them in the chat first. If they do not reply before pickup, cancel the deal from the deal card so the parcel opens to other travellers. You can report them from their profile, and rate them after a completed delivery.',
  },
  {
    id: 'trip-status',
    title: 'Tracking a parcel on the way',
    keywords: ['track', 'tracking', 'where is', 'location', 'on the way', 'reached', 'departed', 'live', 'kahan hai'],
    content: 'After pickup, the traveller shares trip status in the app: departed, reached the destination city, and out for delivery. The sender gets a notification at each step and sees the timeline in My parcels and the chat.',
    link: '/my-parcels',
  },
  {
    id: 'lost-damaged',
    title: 'Parcel lost, damaged or delayed',
    keywords: ['lost', 'damaged', 'broken', 'stolen', 'missing', 'not delivered', 'theft', 'kho gaya', 'toot'],
    content: 'Contact the traveller in the chat first, then email kabutar.support@gmail.com with the route, both names and photos. Kabutar is a platform that connects people, so under the Terms it is not liable for loss, damage or delay in transit, and there is no parcel insurance yet. The team can review the account and act on misuse.',
  },

  // ── Safety and rules ────────────────────────────────────────────────────────
  {
    id: 'prohibited',
    title: 'What you cannot send',
    keywords: ['prohibited', 'banned', 'allowed', 'not allowed', 'illegal', 'liquid', 'cash', 'drugs', 'weapon', 'battery', 'animal', 'pet', 'can i send', 'kya bhej'],
    content: 'Not allowed: drugs or controlled substances, weapons, ammunition or explosives, cash, counterfeit currency, stolen goods, live animals, hazardous, flammable or toxic materials (including most liquids that could leak), unlicensed medicines, and anything banned under Indian law. Breaking this can lead to account suspension and a report to the authorities. Travellers can refuse any parcel.',
  },
  {
    id: 'safety',
    title: 'Staying safe',
    keywords: ['safe', 'safety', 'trust', 'scam', 'fraud', 'fake', 'risk', 'secure', 'insurance', 'genuine'],
    content: 'Check for the verified badge and reviews, keep conversations in the in-app chat, meet in a public place such as a station, take photos at pickup, and only confirm handovers with the in-app codes. Avoid paying in full before pickup, and never share OTPs or bank details. You can block or report anyone from their profile or chat.',
  },
  {
    id: 'block-report',
    title: 'Blocking or reporting someone',
    keywords: ['block', 'report', 'abuse', 'harass', 'spam', 'unblock', 'misbehave'],
    content: 'Open the person\'s profile or chat and choose Block or Report. Blocked users cannot message you and their trips and requests are hidden from you. Manage blocked users in Profile, under Privacy.',
    link: '/profile',
  },
  {
    id: 'chat-problems',
    title: 'Messages not sending',
    keywords: ['message not', 'chat not', 'cannot message', 'cant message', 'chat problem', 'messages not'],
    content: 'Check your internet and reopen the chat. If one of you has blocked the other, messages cannot be sent. You need to be logged in to chat.',
    link: '/messages',
  },
  {
    id: 'reviews',
    title: 'Ratings and reviews',
    keywords: ['review', 'rating', 'rate', 'stars', 'feedback', 'unfair rating', 'bad review'],
    content: 'After a delivery is completed, the sender and traveller can rate each other, and reviews only come from completed deliveries. If you think a review breaks the rules or is fake, email kabutar.support@gmail.com.',
  },

  // ── Account and extras ──────────────────────────────────────────────────────
  {
    id: 'work-badge',
    title: 'Workplace or college badge',
    keywords: ['workplace', 'office', 'work email', 'office email', 'company badge', 'college badge', 'college email', 'works at', 'studies at', 'employer'],
    content: 'Optional: open Profile, then Workplace or college badge, enter your work or college email and type the 6-digit code we email you. Your profile then shows a badge like "Works at Infosys" or "Studies at IIT Delhi", which helps people trust you. Only the organisation name is shown, never your email. Personal addresses like Gmail do not count.',
    link: '/profile',
  },
  {
    id: 'share-card',
    title: 'Sharing your trip or request',
    keywords: ['share', 'whatsapp status', 'instagram', 'story', 'status', 'promote', 'more requests', 'get more'],
    content: 'Tap the share button on your trip or parcel request (or Share your trip right after posting) to get a ready-made image for WhatsApp Status or Instagram Stories with a link back to Kabutar. Friends and contacts on the same route can then find you.',
  },
  {
    id: 'referral',
    title: 'Refer a friend and reward points',
    keywords: ['refer', 'referral', 'invite', 'points', 'reward', 'friend', 'referral code'],
    content: 'Open Profile, then Refer a friend, and share your link. You earn reward points when a friend you invited completes their first delivery, and they get welcome points too. Points have no cash value; see them on the Refer a friend screen.',
    link: '/refer',
  },
  {
    id: 'alerts',
    title: 'Notifications and route alerts',
    keywords: ['notification', 'alert', 'route alert', 'notify', 'push', 'mute', 'not getting notifications', 'notification nahi'],
    content: 'Kabutar alerts you about messages, deal updates and handover codes, and when a new trip or parcel matches yours. Choose what you get in Profile, under Notifications and Route alerts. If none arrive, allow notifications for Kabutar in your phone settings and turn off battery saving for the app.',
    link: '/profile',
  },
  {
    id: 'account',
    title: 'Changing details or deleting the account',
    keywords: ['account', 'delete account', 'remove account', 'deactivate', 'change name', 'edit profile', 'deleted by mistake'],
    content: 'Edit your name, hometown, bio and photo in Profile, under Personal information. To delete your account, open Profile and tap Delete account; it is deleted after 3 days, and logging back in during those 3 days cancels the deletion.',
    link: '/profile',
  },
  {
    id: 'contact',
    title: 'Contacting the Kabutar team',
    keywords: ['contact', 'support', 'help', 'email', 'complaint', 'team', 'human', 'customer care', 'call', 'helpline'],
    content: 'Email kabutar.support@gmail.com with your registered phone number and what happened. For a problem with a delivery, include the route and the other person\'s name.',
  },
];

// Paths the assistant may link to (anything else is removed from replies)
const SAFE_LINKS = ['/app', '/explore', '/trips', '/parcels', '/my-parcels', '/messages', '/profile', '/kyc', '/refer', '/notifications', '/privacy', '/terms'];

module.exports = { KNOWLEDGE, SAFE_LINKS };
