import toast from 'react-hot-toast';
import api from './api';

const KEY = 'kabutar_ref';

export function storeRefCode(code) {
  try { localStorage.setItem(KEY, String(code || '').trim().toUpperCase()); } catch { /* storage unavailable */ }
}
const readRefCode = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const clearRefCode = () => { try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ } };

// After signing in: use a code saved from a share link. The server only accepts it for a new account,
// so for everyone else this quietly does nothing.
export async function redeemStoredReferral() {
  const code = readRefCode();
  if (!code) return;
  clearRefCode();
  try {
    const { data } = await api.post('/referrals/apply', { code });
    toast.success(`You joined with ${data.referrerName}'s code. You earn welcome points after your first delivery.`);
  } catch { /* not a new account, or the code is not usable: nothing to tell */ }
}

// Two invitations: one for someone who travels, one for someone who needs to send a parcel
export function inviteText(kind, code, url) {
  return kind === 'traveller'
    ? `Know a trip you're about to take? Carry a parcel along the way and earn on Kabutar. Join with my code ${code}: ${url}`
    : `Need to send a parcel? Kabutar connects you with travellers already heading your way. Join with my code ${code}: ${url}`;
}

export async function shareInvite(kind, code, url) {
  const text = inviteText(kind, code, url);
  if (navigator.share) {
    try { await navigator.share({ title: 'Kabutar', text }); return; } catch (err) { if (err?.name === 'AbortError') return; }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

export async function copyText(text, done = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast.success(done); }
  catch { toast.error("Couldn't copy. Press and hold the text to copy it."); }
}
