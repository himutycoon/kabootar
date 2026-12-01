// Share cards: a 1080x1920 image of a trip or parcel request for WhatsApp Status and Instagram
// Stories, drawn on a canvas in the app (no server work, works offline). Only same-origin images
// are drawn so the canvas can be exported.
import { workLabel } from './workLabel';

const W = 1080, H = 1920;
const ORANGE = '#FF6B0A', DARK = '#0F172A', MUTED = '#64748B';
const SITE = 'https://www.kabutar.in';
const MODE = { train: 'Train', flight: 'Flight', bus: 'Bus', car: 'Car' };

const loadImage = (src) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : '');

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Shrink a line until it fits the width
function fitText(ctx, text, maxW, weight, size, min = 40) {
  let s = size;
  do { ctx.font = `${weight} ${s}px Sora, Inter, sans-serif`; s -= 4; } while (ctx.measureText(text).width > maxW && s > min);
  return text;
}

function chip(ctx, x, y, label, value) {
  ctx.font = '600 30px Sora, Inter, sans-serif';
  ctx.fillStyle = MUTED;
  ctx.fillText(label, x, y);
  ctx.font = '700 54px Sora, Inter, sans-serif';
  ctx.fillStyle = DARK;
  ctx.fillText(value, x, y + 66);
}

async function baseCard({ eyebrow, from, to, chips, person, cta, link }) {
  await Promise.all([document.fonts?.load?.('700 60px Sora'), document.fonts?.load?.('600 30px Sora')].filter(Boolean)).catch(() => {});
  const [logo, mascot] = await Promise.all([loadImage('/brand/wordmark.png'), loadImage('/landing/mascot-640.webp')]);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Warm background with soft glows
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#FF8A2B'); bg.addColorStop(0.55, '#FF6B0A'); bg.addColorStop(1, '#F24E0A');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, a] of [[900, 260, 420, 0.18], [120, 1500, 520, 0.12]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  // Header
  // Logo on a white chip so the orange K stays visible
  const lh = 70, lw = logo ? (logo.width / logo.height) * lh : 300;
  roundRect(ctx, 80, 112, lw + 64, lh + 44, (lh + 44) / 2); ctx.fillStyle = '#fff'; ctx.fill();
  if (logo) ctx.drawImage(logo, 112, 134, lw, lh);
  else { ctx.fillStyle = DARK; ctx.font = '800 64px Sora, sans-serif'; ctx.fillText('Kabutar', 112, 194); }
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 40px Sora, Inter, sans-serif';
  ctx.fillText(eyebrow, 80, 330);

  // White card
  const cx = 60, cy = 400, cw = W - 120, ch = 1040;
  ctx.save();
  ctx.shadowColor = 'rgba(120,40,0,0.28)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24;
  roundRect(ctx, cx, cy, cw, ch, 56); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();

  // Route: from, dashed line with dots, to
  const left = cx + 80, maxW = cw - 160;
  ctx.fillStyle = MUTED; ctx.font = '600 32px Sora, Inter, sans-serif';
  ctx.fillText('FROM', left, cy + 120);
  ctx.fillStyle = DARK; fitText(ctx, from, maxW, 800, 104); ctx.fillText(from, left, cy + 230);
  ctx.strokeStyle = ORANGE; ctx.lineWidth = 6; ctx.setLineDash([16, 18]);
  ctx.beginPath(); ctx.moveTo(left + 18, cy + 270); ctx.lineTo(left + 18, cy + 380); ctx.stroke(); ctx.setLineDash([]);
  for (const y of [cy + 262, cy + 392]) { ctx.beginPath(); ctx.arc(left + 18, y, 14, 0, Math.PI * 2); ctx.fillStyle = ORANGE; ctx.fill(); }
  ctx.fillStyle = MUTED; ctx.font = '600 32px Sora, Inter, sans-serif';
  ctx.fillText('TO', left, cy + 460);
  ctx.fillStyle = DARK; fitText(ctx, to, maxW, 800, 104); ctx.fillText(to, left, cy + 570);

  // Detail chips
  ctx.fillStyle = '#F1F5F9'; ctx.fillRect(left, cy + 640, maxW, 3);
  chips.slice(0, 3).forEach((c, i) => chip(ctx, left + i * (maxW / 3), cy + 720, c[0], c[1]));

  // Person
  ctx.fillStyle = '#F1F5F9'; ctx.fillRect(left, cy + 850, maxW, 3);
  ctx.beginPath(); ctx.arc(left + 50, cy + 950, 50, 0, Math.PI * 2); ctx.fillStyle = '#FFEDD5'; ctx.fill();
  ctx.fillStyle = '#C2410C'; ctx.font = '700 48px Sora, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText((person.name || 'K')[0].toUpperCase(), left + 50, cy + 967); ctx.textAlign = 'left';
  ctx.fillStyle = DARK; fitText(ctx, person.name, maxW - 140, 700, 48); ctx.fillText(person.name, left + 130, cy + 935);
  ctx.fillStyle = MUTED; ctx.font = '500 32px Sora, Inter, sans-serif';
  ctx.fillText(person.line.slice(0, 48), left + 130, cy + 990);

  // Mascot and call to action
  if (mascot) { const mw = 420; ctx.drawImage(mascot, W - mw - 10, 1470, mw, (mascot.height / mascot.width) * mw); }
  ctx.fillStyle = '#fff';
  cta.forEach((line, i) => { fitText(ctx, line, 560, 800, 64); ctx.fillText(line, 80, 1570 + i * 78); });
  roundRect(ctx, 80, 1730, 400, 96, 48); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.fillStyle = ORANGE; ctx.font = '700 40px Sora, Inter, sans-serif';
  ctx.fillText(link, 124, 1792);

  // JPEG keeps the file small (~200 KB instead of ~1.1 MB PNG) so WhatsApp and the native share sheet take it quickly
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
}

const personLine = (u) => [u?.kycStatus === 'verified' && 'ID verified', workLabel(u?.work), u?.totalRatings ? `${Number(u.rating).toFixed(1)} stars` : ''].filter(Boolean).join(' · ') || 'On Kabutar';

export function tripShare(trip) {
  const u = trip.userId && typeof trip.userId === 'object' ? trip.userId : {};
  const next = (trip.dates || []).map(d => new Date(d)).filter(d => d >= new Date(new Date().setHours(0, 0, 0, 0))).sort((a, b) => a - b)[0];
  const url = `${SITE}/trips?from=${encodeURIComponent(trip.fromCity)}&to=${encodeURIComponent(trip.toCity)}`;
  return {
    url,
    title: `${trip.fromCity} to ${trip.toCity} on Kabutar`,
    text: `I'm travelling ${trip.fromCity} → ${trip.toCity}${next ? ` on ${fmtDate(next)}` : ''} and can carry ${trip.availableWeight} kg. Send your parcel with me on Kabutar:`,
    render: () => baseCard({
      eyebrow: `${MODE[trip.transportMode] || 'Travelling'}${next ? ` · ${fmtDate(next)}` : ''}`,
      from: trip.fromCity, to: trip.toCity,
      chips: [['SPACE', `${trip.availableWeight} kg`], ['PRICE', `₹${trip.pricePerKg}/kg`], ['MODE', MODE[trip.transportMode] || 'Trip']],
      person: { name: u.name || 'A Kabutar traveller', line: personLine(u) },
      cta: ['Send your', 'parcel with me'],
      link: 'kabutar.in',
    }),
  };
}

export function parcelShare(parcel) {
  const u = parcel.userId && typeof parcel.userId === 'object' ? parcel.userId : {};
  const url = `${SITE}/parcels?from=${encodeURIComponent(parcel.fromCity)}&to=${encodeURIComponent(parcel.toCity)}`;
  const item = { documents: 'Documents', electronics: 'Electronics', clothes: 'Clothes', others: 'Parcel' }[parcel.itemType] || 'Parcel';
  return {
    url,
    title: `Parcel ${parcel.fromCity} to ${parcel.toCity} on Kabutar`,
    text: `Anyone travelling ${parcel.fromCity} → ${parcel.toCity}${parcel.neededBy ? ` by ${fmtDate(parcel.neededBy)}` : ''}? I need ${parcel.weight} kg carried. Earn by carrying it on Kabutar:`,
    render: () => baseCard({
      eyebrow: `Looking for a traveller${parcel.neededBy ? ` · by ${fmtDate(parcel.neededBy)}` : ''}`,
      from: parcel.fromCity, to: parcel.toCity,
      chips: [['WEIGHT', `${parcel.weight} kg`], ['ITEM', item], ['OFFER', parcel.offeredPrice ? `₹${parcel.offeredPrice}` : 'Open']],
      person: { name: u.name || 'A Kabutar sender', line: personLine(u) },
      cta: ['Going this way?', 'Carry & earn'],
      link: 'kabutar.in',
    }),
  };
}

const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1]);
  r.onerror = reject;
  r.readAsDataURL(blob);
});

// Share the image with text and link: native share sheet in the app, Web Share on phones,
// download plus WhatsApp text on desktop. Returns 'shared' | 'downloaded' | 'cancelled'.
const isCancel = (e) => /cancel|abort|dismiss/i.test(String(e?.message || e?.name || e));

export async function shareImage({ blob, text, url, title }) {
  const message = `${text} ${url}`;
  const { Capacitor } = await import('@capacitor/core');
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    try {
      const file = await Filesystem.writeFile({ path: `kabutar-share-${Date.now()}.jpg`, data: await blobToBase64(blob), directory: Directory.Cache });
      await Share.share({ title, text: message, files: [file.uri], dialogTitle: 'Share on WhatsApp or Instagram' });
      return 'shared';
    } catch (e) {
      if (isCancel(e)) return 'cancelled';
      console.warn('[share] image share failed, sharing text only:', e?.message || e);
      // Image share failed (file or provider problem): still share the text and link
      try { await Share.share({ title, text, url, dialogTitle: 'Share on WhatsApp' }); return 'shared'; }
      catch (e2) { if (isCancel(e2)) return 'cancelled'; throw e2; }
    }
  }
  const fileObj = new File([blob], 'kabutar.jpg', { type: blob.type || 'image/jpeg' });
  if (navigator.canShare?.({ files: [fileObj] })) {
    try { await navigator.share({ files: [fileObj], title, text: message }); return 'shared'; }
    catch (e) {
      if (isCancel(e)) return 'cancelled';
      try { await navigator.share({ title, text: message }); return 'shared'; } catch (e2) { if (isCancel(e2)) return 'cancelled'; }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'kabutar-share.jpg';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  return 'downloaded';
}
