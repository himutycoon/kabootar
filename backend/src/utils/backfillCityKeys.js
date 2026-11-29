const Trip = require('../models/Trip');
const Parcel = require('../models/Parcel');
const { cityKey } = require('./cityKey');

// Older trips and parcels were saved before city keys existed. Without a key they would vanish
// from search, so fill them in at startup. Safe to run any number of times.
async function backfillOne(Model) {
  let done = 0;
  for (;;) {
    const docs = await Model.find({ $or: [{ fromKey: { $in: [null, ''] } }, { toKey: { $in: [null, ''] } }] })
      .select('fromCity toCity').limit(500).lean();
    if (!docs.length) break;
    await Model.bulkWrite(docs.map(d => ({
      updateOne: { filter: { _id: d._id }, update: { $set: { fromKey: cityKey(d.fromCity) || '-', toKey: cityKey(d.toCity) || '-' } } },
    })));
    done += docs.length;
  }
  return done;
}

async function backfillCityKeys() {
  const [t, p] = [await backfillOne(Trip), await backfillOne(Parcel)];
  if (t || p) console.log(`[cityKeys] filled ${t} trips and ${p} parcels`);
  return { trips: t, parcels: p };
}

module.exports = { backfillCityKeys };
