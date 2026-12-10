// Indian Railways train number → name lookup.
// Data: DataMeet railways dataset (github.com/datameet/railways), compacted to
// { "12301": [name, fromCode, fromName, toCode, toName] } in data/trains.json.
// It is a few years old, so newer trains may be missing; the traveller then
// types the train name themselves.
let table = null;
const load = () => (table ||= require('../data/trains.json'));

// "12301", " 12301 ", "2301" (old 4-digit) → "12301" / "02301"; anything else → ''
function normalizeTrainNumber(v) {
  const d = String(v ?? '').replace(/\D/g, '');
  return d.length >= 4 && d.length <= 5 ? d.padStart(5, '0') : '';
}

function lookupTrain(number) {
  const no = normalizeTrainNumber(number);
  const row = no && load()[no];
  if (!row) return null;
  const [name, fromCode, fromName, toCode, toName] = row;
  return { number: no, name, fromCode, fromName, toCode, toName };
}

// A train name typed by the traveller (only used when the number isn't in our list)
function cleanTrainName(v) {
  return String(v ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
}

// For a train trip: the number is required; the name comes from our list, else from
// what the traveller typed (may be empty). Returns { trainNumber, trainName } or { error }.
function resolveTrain({ trainNumber, trainName }) {
  const no = normalizeTrainNumber(trainNumber);
  if (!no) return { error: 'Enter your 5-digit train number' };
  const known = lookupTrain(no);
  // Unknown number and no name typed: still allowed (older app builds have no name
  // field); the card then shows just the number
  return { trainNumber: no, trainName: known?.name || cleanTrainName(trainName) };
}

module.exports = { normalizeTrainNumber, lookupTrain, resolveTrain, cleanTrainName };
