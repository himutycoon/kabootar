const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./helpers');
const { computeBadges, topBadges } = load('src/utils/badges.js');

const by = (list, id) => list.find(b => b.id === id);

test('a brand-new user has no badges and a clear first goal', () => {
  const b = computeBadges({});
  assert.equal(b.filter(x => x.earned).length, 0);
  assert.equal(by(b, 'deliveries').progress.text, 'Complete your first delivery');
  assert.deepEqual(topBadges(b), []);
});

test('verification badges follow the real status', () => {
  const b = computeBadges({ kycStatus: 'verified', isPhoneVerified: true });
  assert.ok(by(b, 'id_verified').earned && by(b, 'phone_verified').earned);
  assert.equal(computeBadges({ kycStatus: 'pending' }).find(x => x.id === 'id_verified').earned, false);
  assert.equal(computeBadges({ kycStatus: 'rejected' }).find(x => x.id === 'id_verified').earned, false);
});

test('delivery milestones climb 1, 5, 10, 25, 50 with tiers and progress', () => {
  const at = (n) => by(computeBadges({ tripsCompleted: n }), 'deliveries');
  assert.deepEqual([at(1).label, at(1).tier], ['First delivery', 'bronze']);
  assert.deepEqual([at(4).label, at(4).tier, at(4).progress.text], ['First delivery', 'bronze', '1 more delivery to reach 5']);
  assert.deepEqual([at(5).label, at(5).tier], ['5 deliveries', 'bronze']);
  assert.deepEqual([at(10).label, at(10).tier], ['10 deliveries', 'silver']);
  assert.deepEqual([at(30).label, at(30).tier, at(30).progress.target], ['25 deliveries', 'silver', 50]);
  assert.deepEqual([at(50).tier, at(50).progress], ['gold', null]);
  assert.equal(at(0).earned, false);
});

test('top rated needs both a high average and enough reviews', () => {
  const tr = (rating, totalRatings) => by(computeBadges({ rating, totalRatings }), 'top_rated');
  assert.equal(tr(5, 4).earned, false);
  assert.equal(tr(5, 4).progress.text, '1 more review needed');
  assert.equal(tr(4.4, 20).earned, false);
  assert.match(tr(4.4, 20).progress.text, /Needs an average of 4\.5 \(now 4\.4\)/);
  assert.equal(tr(4.5, 5).earned, true);
});

test('trips and referrals only count when the numbers are known', () => {
  const none = computeBadges({}, {});
  assert.equal(by(none, 'frequent_traveller').earned, false);
  assert.equal(by(none, 'community_builder').earned, false);
  const full = computeBadges({}, { tripsPosted: 16, qualifiedReferrals: 5 });
  assert.deepEqual([by(full, 'frequent_traveller').label, by(full, 'frequent_traveller').tier], ['15 trips posted', 'silver']);
  assert.deepEqual([by(full, 'community_builder').label, by(full, 'community_builder').tier], ['5 friends joined', 'silver']);
});

test('the compact list is the three most meaningful earned badges, without phone verified', () => {
  const all = computeBadges({ kycStatus: 'verified', isPhoneVerified: true, tripsCompleted: 12, rating: 4.8, totalRatings: 9 }, { tripsPosted: 6 });
  const top = topBadges(all);
  assert.deepEqual(top.map(b => b.id), ['id_verified', 'deliveries', 'top_rated']);
  assert.deepEqual(Object.keys(top[0]).sort(), ['icon', 'id', 'label', 'tier']);
  assert.equal(topBadges(all, 2).length, 2);
  assert.ok(!topBadges(all, 10).some(b => b.id === 'phone_verified'));
});
