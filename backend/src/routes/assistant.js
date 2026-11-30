// In-app assistant ("Ask Kabutar"): answers questions about the app and looks up live trips,
// parcel requests and the person's own activity. The free engine answers first; Claude handles
// the rest when ANTHROPIC_API_KEY is set. Every question is logged for the admin inbox.
const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const router = express.Router();
const AssistantQuestion = require('../models/AssistantQuestion');
const AssistantAnswer = require('../models/AssistantAnswer');
const { optionalAuth } = require('../middleware/auth');
const { adminOnly } = require('../middleware/admin');
const { answerLocally } = require('../utils/assistant/local');
const { SAFE_LINKS } = require('../utils/assistant/knowledge');
const data = require('../utils/assistant/data');
const { cached, clearCache } = require('../utils/ttlCache');

const AI_PER_USER_PER_DAY = 60;
const GUEST_QUESTIONS = 3; // questions a guest can ask before Kabu asks them to log in

const limiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: (req) => (req.user ? 40 : 15),
  keyGenerator: (req) => (req.user ? `asst:${req.user._id}` : `asst:${ipKeyGenerator(req.ip)}`),
  message: { message: 'You are asking a lot of questions. Please wait a few minutes and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Admin-taught answers, shaped like knowledge entries
const taughtEntries = () => cached('assistant:taught', 60 * 1000, async () =>
  (await AssistantAnswer.find().sort({ updatedAt: -1 }).limit(200).lean())
    .map(a => ({ id: `taught:${a._id}`, title: a.title, keywords: a.keywords || [], content: a.content })));

// Only links to real app screens survive; anything else becomes plain text
function cleanLinks(text) {
  return String(text || '').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, label, href) => {
    const path = href.replace(/^https?:\/\/[^/]+/i, '') || '/';
    const base = path.split(/[?#]/)[0];
    return SAFE_LINKS.includes(base) ? `[${label}](${path})` : label;
  });
}

const fmtDate = (s) => (s ? new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');

const title = (s) => String(s || '').replace(/\b[a-z]/g, c => c.toUpperCase());
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// "from Delhi to Patna" / "to Pune" / "from Jaipur" / "" (anywhere)
const routeWords = (from, to) => [from && `from ${title(from)}`, to && `to ${title(to)}`].filter(Boolean).join(' ');

async function answerSearch({ kind, from, to, date }, user) {
  const where = routeWords(from, to);
  if (kind === 'parcels') {
    const cards = await data.searchParcels({ from, to }, user);
    if (!cards.length) {
      return { reply: where
        ? `No open parcel requests ${where} right now. Follow the route in Profile > Route alerts to hear about new ones.`
        : 'There are no open parcel requests right now. Check back soon, or follow a route in Profile > Route alerts.', cards };
    }
    return { reply: `${where ? `Open parcel requests ${where}` : 'The newest open parcel requests on Kabutar'}: ${plural(cards.length, 'request')}. Tap one to see it and chat with the sender.`, cards };
  }
  const cards = await data.searchTrips({ from, to, date }, user);
  const day = date ? ` on ${fmtDate(date)}` : '';
  if (!cards.length) {
    return { reply: where
      ? `No upcoming trips ${where}${day} yet. Post a parcel request and travellers on that route will be alerted. [Send a parcel](/parcels)`
      : `No upcoming trips${day} right now. Post a parcel request and travellers will be alerted when they post. [Send a parcel](/parcels)`, cards };
  }
  const prices = cards.map(c => c.pricePerKg).filter(Boolean);
  const lo = Math.min(...prices), hi = Math.max(...prices);
  const range = !prices.length ? '' : lo === hi ? ` ₹${lo} per kg.` : ` Prices from ₹${lo} to ₹${hi} per kg.`;
  const lead = where ? `${plural(cards.length, 'upcoming trip')} ${where}${day}` : `The soonest ${plural(cards.length, 'upcoming trip')} on Kabutar${day}`;
  return { reply: `${lead}, the first on ${fmtDate(cards[0].date)}.${range} Tap one to send a request.`, cards };
}

// The signed-in person's own parcels and trips, summarised without AI
async function answerMine(user) {
  if (!user) return { reply: 'Log in first and I can show your parcels, trips and deals. Tap Log in at the top of the screen.', cards: [] };
  const me = await data.myActivity(user);
  const live = me.parcels.filter(p => !/completed/.test(p.status));
  const lines = live.slice(0, 5).map(p => {
    const who = p.otherPerson ? ` with ${p.otherPerson}` : '';
    const step = p.lastTripStatus ? `, latest update: ${p.lastTripStatus.replace(/_/g, ' ')}` : '';
    return `• ${p.route} (${p.role}${who}): ${p.status}${step}`;
  });
  const trips = me.upcomingTrips.slice(0, 3).map(t => `• Trip ${t.route} on ${fmtDate(t.dates[0])}, ${t.kgSpace} kg at ₹${t.pricePerKg}/kg`);
  if (!lines.length && !trips.length) {
    return { reply: `You have no active parcels or upcoming trips right now.${me.idVerification !== 'verified' ? ' Verify your ID to post trips.' : ''} [Send a parcel](/parcels) or [post a trip](/trips).`, cards: [] };
  }
  const parts = [];
  if (lines.length) parts.push(`Your active parcels:\n${lines.join('\n')}`);
  if (trips.length) parts.push(`Your upcoming trips:\n${trips.join('\n')}`);
  parts.push('[Open My parcels](/my-parcels)');
  return { reply: parts.join('\n\n'), cards: [] };
}

// POST /api/assistant/chat { messages: [{ role, content }], page }
router.post('/chat', optionalAuth, limiter, async (req, res) => {
  const raw = req.body?.messages;
  if (!Array.isArray(raw) || !raw.length || raw.length > 40) return res.status(400).json({ message: 'bad request' });
  const history = raw.slice(-12)
    .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.content ?? '').slice(0, 1000).trim() }))
    .filter(m => m.content);
  // The conversation must start with the person and alternate
  while (history.length && history[0].role !== 'user') history.shift();
  const merged = history.reduce((acc, m) => {
    const last = acc[acc.length - 1];
    if (last && last.role === m.role) last.content += `\n${m.content}`; else acc.push({ ...m });
    return acc;
  }, []);
  const question = [...merged].reverse().find(m => m.role === 'user')?.content || '';
  if (!question || merged[merged.length - 1].role !== 'user') return res.status(400).json({ message: 'bad request' });
  const page = String(req.body?.page || '').slice(0, 60);
  const user = req.user || null;

  let out = { reply: '', cards: [], unsure: true, source: 'none' };
  try {
    const taught = await taughtEntries().catch(() => []);
    const local = answerLocally(question, taught);
    const { aiConfigured, runAssistant } = require('../utils/assistant/ai');

    // Guests get a taste: after GUEST_QUESTIONS questions Kabu asks them to log in, and only the
    // free engine answers until they do
    const guestTurns = user ? 0 : merged.filter(m => m.role === 'user').length;
    const loginNudge = !user && guestTurns > GUEST_QUESTIONS;
    let aiAllowed = aiConfigured() && !loginNudge;
    if (aiAllowed && user) {
      const used = await AssistantQuestion.countDocuments({ userId: user._id, source: 'ai', createdAt: { $gte: new Date(Date.now() - 86400000) } });
      aiAllowed = used < AI_PER_USER_PER_DAY;
    }

    // Live lookups run free on the first question; follow-ups go to the AI when it is on (it has the context)
    if (local.mine && !(aiAllowed && merged.length > 1)) {
      out = { ...(await answerMine(user)), unsure: false, source: 'my-activity' };
    } else if (local.source === 'search' && !(aiAllowed && merged.length > 1)) {
      out = { ...(await answerSearch(local.search, user)), unsure: false, source: 'search' };
    } else if (!local.unsure && (local.confident || !aiAllowed || ['greeting', 'thanks'].includes(local.source)) && merged.length === 1) {
      out = { reply: local.reply, cards: [], unsure: false, source: local.source };
    } else if (aiAllowed) {
      try {
        out = { ...(await runAssistant({ history: merged, user, page, extraKnowledge: taught })), source: 'ai' };
      } catch (err) {
        console.error('[assistant] AI failed:', err.status || '', err.message);
        out = local.unsure ? { reply: '', cards: [], unsure: true, source: 'error' } : { reply: local.reply, cards: [], unsure: false, source: local.source };
      }
    } else if (!local.unsure) {
      out = { reply: local.reply, cards: [], unsure: false, source: local.source };
    }

    if (!out.reply) {
      out.reply = "I'm not sure about that yet. I've passed your question to the Kabutar team. For anything urgent, email kabutar.support@gmail.com.";
      out.unsure = true;
    }
    out.reply = cleanLinks(out.reply);

    const log = await AssistantQuestion.create({
      userId: user?._id || null, question: question.slice(0, 1000), reply: out.reply.slice(0, 2000),
      answered: !out.unsure, source: out.source, page,
    }).catch(() => null);

    res.json({ reply: out.reply, cards: out.cards || [], unsure: out.unsure, id: log?._id || null, loginNudge: !user && guestTurns >= GUEST_QUESTIONS });
  } catch (err) {
    console.error('[assistant] failed:', err.message);
    res.status(500).json({ message: 'The assistant could not answer right now. Please try again.' });
  }
});

// POST /api/assistant/feedback { id, helpful }
router.post('/feedback', optionalAuth, async (req, res) => {
  try {
    const { id, helpful } = req.body || {};
    if (!id || typeof helpful !== 'boolean') return res.status(400).json({ message: 'bad request' });
    const q = await AssistantQuestion.findById(id).catch(() => null);
    if (!q) return res.status(404).json({ message: 'Not found' });
    if (q.userId && String(q.userId) !== String(req.user?._id)) return res.status(403).json({ message: 'Not yours' });
    q.helpful = helpful;
    await q.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Admin inbox ───────────────────────────────────────────────────────────────

// GET /api/assistant/admin/questions?filter=unanswered|unhelpful|all
router.get('/admin/questions', adminOnly, async (req, res) => {
  try {
    const filter = req.query.filter || 'unanswered';
    const q = filter === 'all' ? {} : filter === 'unhelpful' ? { helpful: false, resolved: false } : { answered: false, resolved: false };
    const since = new Date(Date.now() - 7 * 86400000);
    const [questions, total, unanswered, unhelpful, ai] = await Promise.all([
      AssistantQuestion.find(q).populate('userId', 'name').sort({ createdAt: -1 }).limit(100).lean(),
      AssistantQuestion.countDocuments({ createdAt: { $gte: since } }),
      AssistantQuestion.countDocuments({ answered: false, resolved: false }),
      AssistantQuestion.countDocuments({ helpful: false, resolved: false }),
      AssistantQuestion.countDocuments({ source: 'ai', createdAt: { $gte: since } }),
    ]);
    const { aiConfigured } = require('../utils/assistant/ai');
    res.json({ questions, stats: { last7Days: total, unanswered, unhelpful, aiLast7Days: ai, aiEnabled: aiConfigured() } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PATCH /api/assistant/admin/questions/:id/resolve
router.patch('/admin/questions/:id/resolve', adminOnly, async (req, res) => {
  try {
    await AssistantQuestion.updateOne({ _id: req.params.id }, { resolved: true });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET/POST/DELETE /api/assistant/admin/answers — answers taught to the assistant
router.get('/admin/answers', adminOnly, async (_req, res) => {
  try {
    res.json({ answers: await AssistantAnswer.find().sort({ updatedAt: -1 }).limit(200).lean() });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/admin/answers', adminOnly, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const content = String(req.body?.content || '').trim();
    const keywords = String(req.body?.keywords || '').split(',').map(k => k.trim().toLowerCase()).filter(Boolean).slice(0, 15);
    if (!title || !content) return res.status(400).json({ message: 'A title and an answer are required' });
    const answer = await AssistantAnswer.create({ title, content, keywords, createdBy: req.user._id });
    if (req.body?.questionId) await AssistantQuestion.updateOne({ _id: req.body.questionId }, { resolved: true }).catch(() => {});
    clearCache('assistant:taught');
    res.status(201).json({ answer });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete('/admin/answers/:id', adminOnly, async (req, res) => {
  try {
    await AssistantAnswer.deleteOne({ _id: req.params.id });
    clearCache('assistant:taught');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
