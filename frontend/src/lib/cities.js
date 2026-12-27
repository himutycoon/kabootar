import { cityKey } from './cityKey.js';
import { CITY_ROWS } from './indiaCities.js';

// Indian cities for city autocomplete — expanded list
export const INDIAN_CITIES = [
  // Metro / major
  "Ahmedabad","Amritsar","Aurangabad","Bangalore","Bhopal",
  "Bhubaneswar","Chandigarh","Chennai","Coimbatore","Delhi",
  "Faridabad","Ghaziabad","Goa","Gurgaon","Guwahati",
  "Hyderabad","Indore","Jaipur","Jalandhar","Jammu",
  "Jodhpur","Kanpur","Kochi","Kolkata","Kozhikode",
  "Lucknow","Ludhiana","Madurai","Mangalore","Meerut",
  "Mumbai","Mysore","Nagpur","Nashik","Noida",
  "Patna","Prayagraj","Pune","Raipur","Rajkot",
  "Ranchi","Srinagar","Surat","Thane","Thiruvananthapuram",
  "Tiruchirappalli","Udaipur","Vadodara","Varanasi",
  "Vijayawada","Visakhapatnam","Agra","Dehradun",
  // Bihar
  "Darbhanga","Muzaffarpur","Gaya","Bhagalpur","Hajipur",
  "Begusarai","Samastipur","Sitamarhi","Madhubani","Motihari",
  "Purnia","Siwan","Chapra","Munger","Nalanda",
  "Nawada","Buxar","Arrah","Supaul","Katihar","Araria",
  "Jehanabad","Kishanganj","Forbesganj",
  // Jharkhand
  "Jamshedpur","Dhanbad","Bokaro",
  // Uttar Pradesh
  "Agra","Aligarh","Bareilly","Gorakhpur","Mathura",
  // Rajasthan
  "Ajmer","Bikaner","Kota",
  // MP / Chhattisgarh
  "Gwalior","Jabalpur","Bilaspur","Bhilai",
  // Gujarat
  "Anand","Gandhinagar","Junagadh","Mehsana",
  // Punjab / Haryana
  "Ambala","Hisar","Karnal","Patiala","Rohtak",
  // Karnataka
  "Belgaum","Gulbarga","Hubli","Mangalore","Mysore",
  // AP / Telangana
  "Guntur","Kakinada","Nellore","Tirupati","Warangal",
  // Maharashtra
  "Kolhapur","Latur","Nanded","Solapur",
  // TN / Kerala
  "Salem","Tiruvallur","Palakkad","Thrissur",
  // Odisha
  "Cuttack","Rourkela",
  // WB / Assam
  "Siliguri","Asansol","Durgapur","Dibrugarh","Silchar",
  // North-East
  "Aizawl","Imphal","Itanagar","Kohima","Shillong",
  // HP / Uttarakhand
  "Haridwar","Rishikesh","Shimla","Dharamshala",
  // J&K / Ladakh
  "Leh","Kargil",
].sort();

// Merge in every city and town from the full state-by-state list, without spelling duplicates
const CITY_STATE = new Map(CITY_ROWS.map(({ city, state }) => [cityKey(city), state]));
const seenKeys = new Set();
const unique = [...INDIAN_CITIES, ...CITY_ROWS.map(r => r.city)]
  .filter((c) => { const k = cityKey(c); if (seenKeys.has(k)) return false; seenKeys.add(k); return true; })
  .sort();
INDIAN_CITIES.length = 0;
INDIAN_CITIES.push(...unique);

// Search: exact/alias match first, then names starting with the query, then a word starting with it,
// then anything containing it. "bombay" finds Mumbai, "sharif" finds Bihar Sharif.
export function filterFromList(query, list, limit = 8) {
  if (!query || !query.trim()) return [];
  const q = query.trim().toLowerCase();
  const qk = cityKey(q);
  const exact = [], starts = [], word = [], contains = [];
  for (const c of list) {
    const l = c.toLowerCase();
    if (cityKey(c) === qk) exact.push(c);
    else if (l.startsWith(q)) starts.push(c);
    else if (l.split(/[\s(-]+/).some((w) => w.startsWith(q))) word.push(c);
    else if (q.length > 2 && l.includes(q)) contains.push(c);
  }
  const byLen = (x, y) => x.length - y.length || x.localeCompare(y);
  return [...exact, ...starts.sort(byLen), ...word.sort(byLen), ...contains.sort(byLen)].slice(0, limit);
}

export function filterCities(query) {
  return filterFromList(query, INDIAN_CITIES);
}

export function isValidCity(value, list = INDIAN_CITIES) {
  if (!value) return false;
  const k = cityKey(value);
  return list.some(c => cityKey(c) === k);
}

// The listed spelling for a typed name ("bombay" → "Mumbai"), or null if it isn't listed
export function canonicalCity(value, list = INDIAN_CITIES) {
  if (!value) return null;
  const k = cityKey(value);
  return list.find(c => cityKey(c) === k) || null;
}

// "sitamarhi road" → "Sitamarhi Road", for places typed in that aren't on the list
export const tidyCityName = (s) => String(s || '').replace(/[^A-Za-z .'()-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40)
  .replace(/\b([a-z])/g, (m) => m.toUpperCase());

export const stateOf = (city) => CITY_STATE.get(cityKey(city)) || '';

// Popular cities shown when input is focused but empty
export const POPULAR_CITIES_TOP = [
  'Delhi','Mumbai','Patna','Kolkata','Lucknow',
  'Bangalore','Hyderabad','Chennai','Darbhanga','Muzaffarpur',
];

// Every listed city grouped by state, powers the admin "Add Launch City" state → city dropdowns
export const CITIES_BY_STATE = CITY_ROWS.reduce((acc, { city, state }) => {
  (acc[state] ||= []).push(city);
  return acc;
}, {});

export const INDIAN_STATES = Object.keys(CITIES_BY_STATE).sort();
