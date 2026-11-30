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
  otp: 'code', cost: 'price', paisa: 'price', rate: 'price', fees: 'fee', charges: 'charge',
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

const NOT_CITY = /\b(how|what|my|your|delete|send|post|pay|get|do|make|cancel|change|verify|become|use|contact|earn|carry|account|code|money|price|app|i|can|it|this|that|work|works|me|you|login|kabutar|deliver|reach)\b/;
const FILLER = /\b(from|any|anyone|trips?|travell?ers?|parcels?|requests?|show|find|list|latest|recent|active|available|upcoming|open|all|is|are|there|going|me|for|a|the|someone|who|people|please|today|tomorrow|kal|aaj|this|week|next|on|by|ke|ki|ka|liye|jaa|ja|raha|rahe|koi|hai)\b/g;
const cleanCity = (s) => s.replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
const looksLikeCity = (s) => s && s.length >= 3 && s.split(' ').length <= 3 && !NOT_CITY.test(s);

function whenFrom(q) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (/\b(tomorrow|kal)\b/.test(q)) d.setDate(d.getDate() + 1);
  else if (!/\b(today|aaj)\b/.test(q)) return undefined;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Live listing questions:
//   "trips from delhi to patna", "delhi se patna parcel"      -> both cities
//   "travellers going to pune", "parcels from jaipur"          -> one city
//   "show latest trips", "any open parcel requests today"      -> browse everything
function routeQuery(question) {
  const q = normalize(question);
  const wantsParcels = /\b(parcel|parcels|package|request|requests|samaan)\b/.test(q) && !/\b(trip|trips|traveller|travellers|going|jaa|ja raha|send|sending|bhej|bhejna|courier)\b/.test(q);
  const kind = wantsParcels ? 'parcels' : 'trips';
  const date = kind === 'trips' ? whenFrom(q) : undefined;
  // Needs a listing word so "how to delete my account" is not read as a route
  if (!/\b(from|se|trips?|travell?ers?|parcels?|requests?|going|jaa|ja raha|anyone)\b/.test(q)) return null;
  // Both cities. Prefer the words after the last "from".
  const tail = q.includes(' from ') || q.startsWith('from ') ? q.slice(q.lastIndexOf('from ') + 5) : q;
  const both = tail.match(/([a-z][a-z ]{1,30}?)\s+(?:to|se)\s+([a-z][a-z ]{1,30}?)(?:\s+(?:on|by|this|next|tomorrow|today|kal|aaj|ke|ki|trip|trips|parcel|parcels|traveller|travellers)\b.*)?$/);
  if (both) {
    const from = cleanCity(both[1]), to = cleanCity(both[2]);
    if (looksLikeCity(from) && looksLikeCity(to)) return { kind, from, to, date };
  }
  // A question about how something works, not a request to list ("can i send parcel to dubai")
  if (/\b(my|mera|meri|mere|how|kaise|why|what|kya|can|should|does|is it)\b/.test(q) && !/\b(any|anyone|show|find|list|koi)\b/.test(q)) return null;
  // One city: "to pune" / "for pune" / "from jaipur"
  const toOnly = q.match(/\b(?:to|for|towards)\s+([a-z][a-z ]{1,30}?)(?:\s+(?:on|by|this|next|tomorrow|today|kal|aaj)\b.*)?$/);
  if (toOnly && looksLikeCity(cleanCity(toOnly[1]))) return { kind, from: '', to: cleanCity(toOnly[1]), date };
  const fromOnly = q.match(/\bfrom\s+([a-z][a-z ]{1,30}?)(?:\s+(?:on|by|this|next|tomorrow|today|kal|aaj)\b.*)?$/);
  if (fromOnly && looksLikeCity(cleanCity(fromOnly[1]))) return { kind, from: cleanCity(fromOnly[1]), to: '', date };
  // No city: browse when asked to show/list
  if (/\b(show|list|latest|recent|active|available|upcoming|open|new|all|any|koi|kaun)\b/.test(q) && !cleanCity(q).replace(/\bnew\b/g, '').trim()) return { kind, from: '', to: '', date, browse: true };
  return null;
}

// "my parcels", "where is my parcel", "status of my trip", "meri parcel kahan hai"
function wantsMyActivity(question) {
  const q = normalize(question);
  return /\b(my|mera|meri|mere)\b/.test(q)
    && /\b(parcels?|trips?|requests?|deals?|deliver(y|ies)|orders?|bookings?|activity|status|points)\b/.test(q)
    && !/\b(how|kaise|delete|edit|change|cancel|post|add|damaged|lost|broken|stolen|missing|code|expired|wrong|heavier|limit)\b/.test(q);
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

  if (wantsMyActivity(question)) return { reply: '', unsure: false, source: 'my-activity', mine: true };
  const route = routeQuery(question);
  if (route) return { reply: '', unsure: false, source: 'search', search: route };

  const best = bestEntry(question, extraEntries);
  if (best && best.score >= 3) {
    const e = best.entry;
    return { reply: e.content + (e.link ? `\n\n[Open](${e.link})` : ''), unsure: false, source: e.id, confident: best.score >= 6 };
  }
  return { reply: '', unsure: true, source: 'none' };
}

module.exports = { answerLocally, routeQuery, wantsMyActivity, bestEntry, tokens };
