// Turns a verified work or college email into a public badge: "Works at Infosys",
// "Studies at IIT Delhi". Free mail providers never count; only the domain is ever shown.

const FREE_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'yahoo.in', 'ymail.com', 'rocketmail.com',
  'outlook.com', 'outlook.in', 'hotmail.com', 'hotmail.co.in', 'live.com', 'live.in', 'msn.com',
  'icloud.com', 'me.com', 'mac.com', 'aol.com', 'protonmail.com', 'proton.me', 'pm.me', 'zoho.com', 'zohomail.in',
  'rediffmail.com', 'rediff.com', 'gmx.com', 'gmx.net', 'mail.com', 'yandex.com', 'yandex.ru', 'tutanota.com',
  'fastmail.com', 'hey.com', 'inbox.com', 'mailinator.com', 'tempmail.com', '10minutemail.com', 'guerrillamail.com',
  'sify.com', 'indiatimes.com', 'in.com', 'vsnl.net',
]);

// Well-known organisations, so the badge reads properly ("TCS", not "Tcs")
const KNOWN = {
  'tcs.com': 'TCS', 'infosys.com': 'Infosys', 'wipro.com': 'Wipro', 'hcl.com': 'HCLTech', 'hcltech.com': 'HCLTech',
  'techmahindra.com': 'Tech Mahindra', 'accenture.com': 'Accenture', 'cognizant.com': 'Cognizant', 'capgemini.com': 'Capgemini',
  'ibm.com': 'IBM', 'deloitte.com': 'Deloitte', 'pwc.com': 'PwC', 'ey.com': 'EY', 'kpmg.com': 'KPMG',
  'google.com': 'Google', 'microsoft.com': 'Microsoft', 'amazon.com': 'Amazon', 'amazon.in': 'Amazon', 'flipkart.com': 'Flipkart',
  'zomato.com': 'Zomato', 'swiggy.in': 'Swiggy', 'paytm.com': 'Paytm', 'phonepe.com': 'PhonePe', 'razorpay.com': 'Razorpay',
  'olacabs.com': 'Ola', 'uber.com': 'Uber', 'reliance.com': 'Reliance', 'ril.com': 'Reliance', 'jio.com': 'Jio',
  'airtel.com': 'Airtel', 'hdfcbank.com': 'HDFC Bank', 'icicibank.com': 'ICICI Bank', 'sbi.co.in': 'SBI', 'axisbank.com': 'Axis Bank',
  'kotak.com': 'Kotak', 'lntinfotech.com': 'LTIMindtree', 'ltimindtree.com': 'LTIMindtree', 'larsentoubro.com': 'L&T', 'tatasteel.com': 'Tata Steel',
  'tatamotors.com': 'Tata Motors', 'mahindra.com': 'Mahindra', 'bajajfinserv.in': 'Bajaj Finserv', 'byjus.com': "BYJU'S",
  'iitd.ac.in': 'IIT Delhi', 'iitb.ac.in': 'IIT Bombay', 'iitm.ac.in': 'IIT Madras', 'iitk.ac.in': 'IIT Kanpur', 'iitkgp.ac.in': 'IIT Kharagpur',
  'iitr.ac.in': 'IIT Roorkee', 'iitg.ac.in': 'IIT Guwahati', 'iith.ac.in': 'IIT Hyderabad', 'iitp.ac.in': 'IIT Patna', 'iitbhu.ac.in': 'IIT BHU',
  'nitt.edu': 'NIT Trichy', 'nitw.ac.in': 'NIT Warangal', 'nitk.edu.in': 'NIT Surathkal', 'nitp.ac.in': 'NIT Patna',
  'bits-pilani.ac.in': 'BITS Pilani', 'pilani.bits-pilani.ac.in': 'BITS Pilani', 'du.ac.in': 'Delhi University', 'jnu.ac.in': 'JNU',
  'amity.edu': 'Amity University', 'chitkara.edu.in': 'Chitkara University', 'lpu.co.in': 'LPU', 'lpu.in': 'LPU', 'vit.ac.in': 'VIT',
  'manipal.edu': 'Manipal', 'srmist.edu.in': 'SRM', 'iisc.ac.in': 'IISc Bengaluru', 'iima.ac.in': 'IIM Ahmedabad', 'iimb.ac.in': 'IIM Bangalore',
  'aiims.edu': 'AIIMS', 'bhu.ac.in': 'BHU', 'amu.ac.in': 'AMU', 'jmi.ac.in': 'Jamia Millia Islamia', 'patnauniversity.ac.in': 'Patna University',
};

const EDU = /\.(ac\.in|edu|edu\.in|ac\.uk|edu\.au)$/;
const SECOND_LEVEL = /\.(co|com|org|net|gov|nic|res|ac|edu)\.[a-z]{2}$/;

function parseEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (!/^[^\s@]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) || email.length > 120) return null;
  return { email, domain: email.split('@')[1] };
}

// { org, kind: 'work' | 'education' } or null for a personal address
function orgFromDomain(domain) {
  const d = String(domain || '').toLowerCase();
  if (!d || FREE_DOMAINS.has(d)) return null;
  const kind = EDU.test(d) ? 'education' : 'work';
  // A known name for the domain or its parent ("mail.tcs.com" -> TCS)
  const parts = d.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const tail = parts.slice(i).join('.');
    if (KNOWN[tail]) return { org: KNOWN[tail], kind };
  }
  // Otherwise the registrable name: "acme.co.in" -> "Acme", "cs.someuni.ac.in" -> "Someuni"
  const core = SECOND_LEVEL.test(d) ? parts[parts.length - 3] : parts[parts.length - 2];
  if (!core || core.length < 2) return null;
  const org = core.length <= 4 ? core.toUpperCase() : core.charAt(0).toUpperCase() + core.slice(1);
  return { org, kind };
}

module.exports = { parseEmail, orgFromDomain, FREE_DOMAINS };
