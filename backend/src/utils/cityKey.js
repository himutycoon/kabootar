// One way to compare city names everywhere: search, matching, route alerts, service cities.
// "New Delhi", "delhi", "Delhi " and "Delhi Junction" are all the same place; "Bangalore" is "Bengaluru".

const ALIASES = {
  'new delhi': 'delhi', 'bombay': 'mumbai', 'bangalore': 'bengaluru', 'calcutta': 'kolkata', 'madras': 'chennai',
  'poona': 'pune', 'gurgaon': 'gurugram', 'banaras': 'varanasi', 'benares': 'varanasi', 'cochin': 'kochi',
  'trivandrum': 'thiruvananthapuram', 'mysore': 'mysuru', 'baroda': 'vadodara', 'allahabad': 'prayagraj',
  'vizag': 'visakhapatnam', 'pondicherry': 'puducherry', 'simla': 'shimla', 'mangalore': 'mangaluru',
};
// Words that name a railway/air facility, not a different city
const FACILITY = /\b(junction|jn|station|railway|central|cantt|cantonment|terminus|airport)\b/g;

function cityKey(raw) {
  const s = String(raw ?? '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(FACILITY, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return ALIASES[s] || s;
}

module.exports = { cityKey };
