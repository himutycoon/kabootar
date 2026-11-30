import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Share2, Copy } from 'lucide-react';
import { Sheet } from './mobile/ui';
import { m } from './mobile/styles';
import { tripShare, parcelShare, shareImage } from '../lib/shareCard';

// Preview of the share card for a trip or parcel request, with one tap to share it
export default function ShareCardSheet({ trip, parcel, onClose }) {
  const [card] = useState(() => (trip ? tripShare(trip) : parcelShare(parcel)));
  const [image, setImage] = useState(null); // { blob, url }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    let objectUrl = null;
    card.render().then((blob) => {
      if (!live || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setImage({ blob, url: objectUrl });
    }).catch(() => toast.error('Could not create the image'));
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [card]);

  const share = async () => {
    if (!image) return;
    setBusy(true);
    try {
      const r = await shareImage({ blob: image.blob, text: card.text, url: card.url, title: card.title });
      if (r === 'downloaded') toast.success('Image saved. Add it to your WhatsApp Status or Instagram Story.');
      if (r !== 'cancelled') onClose();
    } catch { toast.error('Could not share right now'); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${card.text} ${card.url}`); toast.success('Link copied'); } catch { toast.error('Could not copy'); }
  };

  return (
    <Sheet title={trip ? 'Share your trip' : 'Share this request'} onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={copy} className={`${m.btnSecondary} px-4`} aria-label="Copy link"><Copy size={16} /></button>
          <button type="button" onClick={share} disabled={!image || busy} className={`${m.btnPrimary} flex-1`}>
            <Share2 size={16} /> {busy ? 'Opening…' : 'Share to WhatsApp, Instagram…'}
          </button>
        </div>
      }>
      <div className="flex flex-col items-center">
        <div className="w-[62%] max-w-[260px] aspect-[9/16] rounded-2xl overflow-hidden bg-orange-100 shadow-lg">
          {image ? <img src={image.url} alt="Share card preview" className="w-full h-full object-cover" />
            : <div className="w-full h-full animate-pulse bg-gradient-to-b from-orange-200 to-orange-300" />}
        </div>
        <p className="mt-3 text-[13px] text-slate-500 text-center px-4">Made for WhatsApp Status and Instagram Stories. The link opens this route on Kabutar.</p>
      </div>
    </Sheet>
  );
}
