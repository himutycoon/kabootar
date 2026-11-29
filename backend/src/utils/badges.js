// Profile badges, worked out from real data every time. Nothing is stored and nothing is
// handed out by hand: a badge exists only because the numbers behind it are true.

const TIER_NAMES = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' };

// Milestone ladders: each step reached earns a tier
const LADDERS = {
  deliveries: { steps: [1, 5, 10, 25, 50], tiers: ['bronze', 'bronze', 'silver', 'silver', 'gold'] },
  trips:      { steps: [5, 15, 30],        tiers: ['bronze', 'silver', 'gold'] },
  referrals:  { steps: [1, 5, 10],         tiers: ['bronze', 'silver', 'gold'] },
};

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Which step is reached for a count, and what comes next
function climb(ladder, count) {
  const n = Number.isFinite(count) ? count : 0;
  let level = -1;
  ladder.steps.forEach((s, i) => { if (n >= s) level = i; });
  const next = level + 1 < ladder.steps.length ? ladder.steps[level + 1] : null;
  return { n, level, step: level >= 0 ? ladder.steps[level] : null, tier: level >= 0 ? ladder.tiers[level] : null, next };
}

// user: { kycStatus, isPhoneVerified, rating, totalRatings, tripsCompleted }
// stats (optional, only known on a full profile): { tripsPosted, qualifiedReferrals }
function computeBadges(user = {}, stats = {}) {
  const badges = [];

  badges.push({
    id: 'id_verified', icon: 'shield', tier: null, priority: 1,
    label: 'ID verified',
    description: 'Government ID and selfie checked by the Kabutar team.',
    earned: user.kycStatus === 'verified',
    progress: null,
  });

  const d = climb(LADDERS.deliveries, user.tripsCompleted);
  badges.push({
    id: 'deliveries', icon: 'package', priority: 2,
    label: d.step === null ? 'First delivery' : d.step === 1 ? 'First delivery' : `${d.step} deliveries`,
    tier: d.tier,
    description: 'Parcels you have carried and completed.',
    earned: d.step !== null,
    progress: d.next === null ? null : {
      current: d.n, target: d.next,
      text: d.step === null ? 'Complete your first delivery' : `${plural(d.next - d.n, 'more delivery', 'more deliveries')} to reach ${d.next}`,
    },
  });

  const reviews = Number(user.totalRatings) || 0;
  const rating = Number(user.rating) || 0;
  const topRated = rating >= 4.5 && reviews >= 5;
  badges.push({
    id: 'top_rated', icon: 'star', tier: null, priority: 3,
    label: 'Top rated',
    description: 'An average rating of 4.5 or more from at least 5 reviews.',
    earned: topRated,
    progress: topRated ? null : (reviews < 5
      ? { current: reviews, target: 5, text: `${plural(5 - reviews, 'more review', 'more reviews')} needed` }
      : { current: rating, target: 4.5, text: `Needs an average of 4.5 (now ${rating.toFixed(1)})` }),
  });

  const t = climb(LADDERS.trips, stats.tripsPosted);
  badges.push({
    id: 'frequent_traveller', icon: 'route', priority: 4,
    label: t.step === null ? 'Frequent traveller' : `${t.step} trips posted`,
    tier: t.tier,
    description: 'Trips you have posted for senders to find.',
    earned: t.step !== null,
    progress: t.next === null ? null : { current: t.n, target: t.next, text: `${plural(t.next - t.n, 'more trip', 'more trips')} to reach ${t.next}` },
  });

  const r = climb(LADDERS.referrals, stats.qualifiedReferrals);
  badges.push({
    id: 'community_builder', icon: 'users', priority: 5,
    label: r.step === null ? 'Community builder' : r.step === 1 ? 'First friend joined' : `${r.step} friends joined`,
    tier: r.tier,
    description: 'Friends who joined with your code and completed their first delivery.',
    earned: r.step !== null,
    progress: r.next === null ? null : { current: r.n, target: r.next, text: `${plural(r.next - r.n, 'more friend', 'more friends')} to reach ${r.next}` },
  });

  badges.push({
    id: 'phone_verified', icon: 'phone', tier: null, priority: 6, compact: false,
    label: 'Phone verified',
    description: 'Phone number confirmed with a one-time code.',
    earned: !!user.isPhoneVerified,
    progress: null,
  });

  return badges.map(b => ({ ...b, tierName: b.tier ? TIER_NAMES[b.tier] : null }));
}

// The few most meaningful earned badges, in a small shape for cards and chat
function topBadges(badges, limit = 3) {
  return badges
    .filter(b => b.earned && b.compact !== false)
    .sort((a, b) => a.priority - b.priority)
    .slice(0, limit)
    .map(({ id, label, icon, tier }) => ({ id, label, icon, tier }));
}

module.exports = { computeBadges, topBadges, LADDERS };
