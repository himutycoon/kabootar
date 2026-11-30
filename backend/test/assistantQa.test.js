// Kabu's question set: real-style questions (English, Hindi, Hinglish, typos) and the answer each
// must get from the free engine. Add a line here whenever a question is answered wrongly.
const test = require('node:test');
const assert = require('node:assert');
const { answerLocally } = require('../src/utils/assistant/local');

const FAQ = [
  // getting started / new users
  ['what is kabutar', 'what-is-kabutar'],
  ['how does this app work', 'what-is-kabutar'],
  ['is kabutar a courier company', 'what-is-kabutar'],
  ['how do i sign up', 'signup'],
  ['i am a new user how to start', 'signup'],
  ['how to create account', 'signup'],
  ['otp not received', 'login-otp'],
  ['login otp nahi aa raha', 'login-otp'],
  ['i cant login', 'login-otp'],
  ['app is very slow', 'app-slow'],
  ['it says server is waking up', 'app-slow'],
  ['app not loading', 'app-slow'],
  ['how to complete my profile', 'complete-profile'],
  ['do i need to be 18', 'age'],
  ['does kabutar charge any fee', 'fees'],
  ['is it free', 'fees'],
  ['kabutar commission kitna hai', 'fees'],
  ['can i send parcel to dubai', 'india-only'],
  ['same city delivery possible?', 'india-only'],
  // sending
  ['how to send a parcel', 'send-parcel'],
  ['parcel kaise bhejna hai', 'send-parcel'],
  ['i cant post parcel it says limit', 'request-limit'],
  ['no travellers found for my route', 'no-travellers'],
  ['koi traveller nahi mil raha', 'no-travellers'],
  ['my city is not available', 'city-not-available'],
  ['which cities do you serve', 'city-not-available'],
  ['how should i pack fragile items', 'packing'],
  ['can i send homemade sweets', 'food-medicine'],
  ['can i send medicine', 'food-medicine'],
  ['can i send documents', 'documents'],
  // travelling
  ['how can i earn money by travelling', 'post-trip'],
  ['how to post a trip', 'post-trip'],
  ['my train date changed how to edit trip', 'edit-trip'],
  ['how to mark trip full', 'edit-trip'],
  ['the parcel is heavier than described', 'weight-mismatch'],
  // verification
  ['how do i get verified', 'kyc'],
  ['how to do kyc', 'kyc'],
  ['what is the blue tick', 'kyc'],
  ['my kyc was rejected', 'kyc-rejected'],
  ['kyc pending for long how long', 'kyc-rejected'],
  ['how to change my phone number', 'change-phone'],
  ['it says email already registered', 'email-registered'],
  // deals and prices
  ['how much does it cost to send 2 kg', 'price'],
  ['what is a fair price', 'price'],
  ['how do i pay the traveller', 'payment'],
  ['should i pay in advance', 'payment'],
  ['how do i make an offer', 'request-to-send'],
  ['traveller is asking extra money', 'change-price'],
  ['how do i cancel a deal', 'cancel'],
  // handover
  ['how does the pickup code work', 'pickup-code'],
  ['how is the parcel handed over', 'pickup-code'],
  ['how does delivery code work', 'delivery-code'],
  ['code expired what to do', 'code-problems'],
  ['wrong code entered', 'code-problems'],
  ['receiver not available at delivery', 'receiver-unavailable'],
  ['traveller is not responding', 'no-show'],
  ['sender did not come for pickup', 'no-show'],
  ['how can i track my parcel', 'trip-status'],
  ['my parcel is damaged', 'lost-damaged'],
  ['parcel lost what now', 'lost-damaged'],
  // safety and rules
  ['can I send liquids', 'prohibited'],
  ['can i send cash', 'prohibited'],
  ['can i send my pet', 'prohibited'],
  ['is it safe', 'safety'],
  ['how to avoid scam', 'safety'],
  ['how to block someone', 'block-report'],
  ['report a user', 'block-report'],
  ['messages not sending', 'chat-problems'],
  ['someone gave me unfair rating', 'reviews'],
  // account
  ['how does referral work', 'referral'],
  ['not getting notifications', 'alerts'],
  ['how to delete my account', 'account'],
  ['i deleted my account by mistake', 'account'],
  ['how to contact support', 'contact'],
  ['how do i add my workplace badge', 'work-badge'],
  ['verify my office email', 'work-badge'],
  ['how to share my trip on whatsapp status', 'share-card'],
  ['customer care number', 'contact'],
];

test('Kabu answers each FAQ with the right topic', () => {
  const wrong = [];
  for (const [q, want] of FAQ) {
    const r = answerLocally(q);
    if (r.source !== want) wrong.push(`"${q}" -> ${r.source} (want ${want})`);
  }
  assert.deepEqual(wrong, [], `\n${wrong.join('\n')}`);
});

test('Kabu recognises live listing questions', () => {
  const s = (q) => answerLocally(q).search;
  assert.deepEqual(s('trips from delhi to patna'), { kind: 'trips', from: 'delhi', to: 'patna', date: undefined });
  assert.deepEqual(s('delhi se patna parcel'), { kind: 'parcels', from: 'delhi', to: 'patna', date: undefined });
  assert.equal(s('anyone going to pune tomorrow').to, 'pune');
  assert.ok(s('anyone going to pune tomorrow').date, 'tomorrow becomes a date');
  assert.deepEqual([s('parcel requests from jaipur').kind, s('parcel requests from jaipur').from], ['parcels', 'jaipur']);
  assert.equal(s('show latest trips').browse, true);
  assert.equal(s('any open parcel requests').kind, 'parcels');
  assert.equal(s('any open parcel requests').browse, true);
  assert.equal(s('how to send parcel from delhi to patna').kind, 'trips', 'a sender wants travellers');
  for (const q of ['how to delete my account', 'how do trips work', 'what is kabutar', 'how to post a trip']) {
    assert.equal(s(q), undefined, `"${q}" is not a listing question`);
  }
});

test("Kabu recognises questions about the person's own activity", () => {
  for (const q of ['where is my parcel', 'my trips', 'show my parcels', 'meri parcel ka status', 'status of my delivery']) {
    assert.equal(answerLocally(q).mine, true, q);
  }
  for (const q of ['how to delete my account', 'how do i cancel my trip', 'how to edit my trip']) {
    assert.notEqual(answerLocally(q).mine, true, q);
  }
});

test('Kabu says when it does not know', () => {
  for (const q of ['what is the weather in goa', 'write me a poem', 'who won the cricket match']) {
    assert.equal(answerLocally(q).unsure, true, q);
  }
});
