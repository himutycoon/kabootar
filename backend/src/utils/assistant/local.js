// The free answer engine (no AI, no per-message cost), modelled on the CareBy assistant:
// it finds the best written answer, runs route searches it can recognise ("trips from Delhi to
// Patna"), and says plainly when it has nothing, so the question lands in the admin inbox.
const { KNOWLEDGE } = require('./knowledge');

const STOP = new Set((
  'a an the is are was were be been am do does did you i to of for and or in on at it its can could would should will me my we our us your ' +
  'have has had what whats how with please pls plz get there any need want u im this that these those from by as so if just also ' +
  'hi hello hey thanks thank ok okay yes no tell know about like some much many more which who why where when kya hai kaise mujhe ' +
  'main mera meri ko ka ki ke se'
).split(' '));

const SYNONYMS = {
  shipping: 'send', ship: 'send', courier: 'send', bhejna: 'send', bhej: 'send',
  otp: 'code', cost: 'price', charges: 'price', charge: 'price', fees: 'price', fee: 'price', paisa: 'price', rate: 'price',
  aadhar: 'aadhaar', verification: 'verify', verified: 'verify', kyc: 'verify',
  cancelled: 'cancel', cancellation: 'cancel', refund: 'payment', upi: 'payment', pay: 'payment',
  tracking: 'track', status: 'track', contact: 'support', helpline: 'support', complaint: 'support',
  invite: 'refer', referral: 'refer',
};

const normalize = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const stem = (w) => (w.length > 5 && w.endsWith('ing') ? w.slice(0, -3) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const tokens = (s) => normalize(s).split(' ').map(w => SYNONYMS[w] || w).filter(w => w && !STOP.has(w)).map(stem);

// How well an entry fits the question: keyword phrases count most, then title, then body
function score(entry, qTokens, qText) {
  let s = 0;
  const credited = new Set(); // each word in the question counts once, however many synonyms point at it
  for (const k of entry.keywords) {
    const kn = normalize(k);
    if (kn.includes(' ')) { if (qText.includes(` ${kn} `)) s += 3; continue; }
    const t = stem(SYNONYMS[kn] || kn);
    if (qTokens.includes(t) && !credited.has(t)) { credited.add(t); s += 3; }
  }
  const title = new Set(tokens(entry.title));
  const body = new Set(tokens(entry.content));
  for (const t of qTokens) {
    if (title.has(t)) s += 2;
    else if (body.has(t)) s += 0.5;
  }
  return s;
}

function bestEntry(question, extra = []) {
  const qText = ` ${normalize(question)} `;
  const qTokens = tokens(question);
  if (!qTokens.length) return null;
  let best = null;
  for (const e of [...extra, ...KNOWLEDGE]) {
    const s = score(e, qTokens, qText);
    if (!best || s > best.score) best = { entry: e, score: s };
  }
  return best;
}

// "trips from delhi to patna", "delhi se patna parcel", "anyone going to pune"
function routeQuery(question) {
  const q = normalize(question);
  const kind = /\b(parcel|parcels|package|request|requests|samaan)\b/.test(q) && !/\b(trip|trips|traveller|travellers|going|jaa|ja raha|send|sending|bhej|bhejna|courier)\b/.test(q) ? 'parcels' : 'trips';
  // Needs a route word so "how to delete my account" is not read as a route
  if (!/\b(from|se|trips?|travell?ers?|parcels?|going|jaa|ja raha|anyone)\b/.test(q)) return null;
  // Prefer the words after the last "from"
  const tail = q.includes(' from ') || q.startsWith('from ') ? q.slice(q.lastIndexOf('from ') + 5) : q;
  const m = tail.match(/([a-z][a-z ]{1,30}?)\s+(?:to|se)\s+([a-z][a-z ]{1,30}?)(?:\s+(?:on|by|this|next|tomorrow|today|kal|ke|ki|trip|trips|parcel|parcels|traveller|travellers)\b.*)?$/);
  if (!m) return null;
  const clean = (s) => s.replace(/\b(from|any|anyone|trips?|travell?ers?|parcels?|show|find|is|are|there|going|me|for|a|the|someone|who|people)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const from = clean(m[1]), to = clean(m[2]);
  const NOT_CITY = /\b(how|what|my|your|delete|send|post|pay|get|do|make|cancel|change|verify|become|use|contact|earn|carry|account|code|money|price|app|i|can)\b/;
  if (!from || !to || from.length < 3 || to.length < 3 || NOT_CITY.test(from) || NOT_CITY.test(to)) return null;
  if (from.split(' ').length > 3 || to.split(' ').length > 3) return null;
  return { kind, from, to };
}

const GREETING = /^(hi+|hello+|hey+|namaste|hii+|good (morning|afternoon|evening))\b/;
const THANKS = /^(thanks?|thank you|thx|ok(ay)?|great|cool|dhanyavad|shukriya)\b/;

// Returns { reply, unsure, source, search? } - search asks the route to run a live search
function answerLocally(question, extraEntries = []) {
  const q = normalize(question);
  if (GREETING.test(q) && q.split(' ').length <= 4) {
    return { reply: "Hi, I'm Kabu! I can help with sending a parcel, posting a trip, pickup and delivery codes, ID verification, or finding travellers on a route. What would you like to know?", unsure: false, source: 'greeting' };
  }
  if (THANKS.test(q) && q.split(' ').length <= 4) return { reply: 'Happy to help. Anything else?', unsure: false, source: 'thanks' };

  const route = routeQuery(question);
  if (route) return { reply: '', unsure: false, source: 'search', search: route };

  const best = bestEntry(question, extraEntries);
  if (best && best.score >= 3) {
    const e = best.entry;
    return { reply: e.content + (e.link ? `\n\n[Open](${e.link})` : ''), unsure: false, source: e.id, confident: best.score >= 6 };
  }
  return { reply: '', unsure: true, source: 'none' };
}

module.exports = { answerLocally, routeQuery, bestEntry, tokens };
