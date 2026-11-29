import { format } from 'date-fns';
import { Route, Package } from 'lucide-react';
import DealPanel from './DealPanel';
import { getTripDates } from '../lib/tripDates';

const kg = (n) => `${Math.round(n * 10) / 10} kg`;

// The orders underway, grouped by what you carry and what you send. Each card is the same
// handover card used in chat, so the pickup/delivery code steps work right here.
export default function ActiveDeliveries({ data, meId, onChanged }) {
  if (!data || data.count === 0) return null;

  return (
    <div className="space-y-5">
      {data.carrying.map((g) => {
        const date = g.trip ? getTripDates(g.trip)[0] : null;
        return (
          <div key={g.tripId || 'no-trip'}>
            <div className="px-1 mb-2">
              <div className="flex items-center gap-2">
                <Route size={15} className="text-kb-600 shrink-0" />
                <p className="text-[13px] font-semibold text-slate-800">
                  You are carrying{g.trip ? ` on ${g.trip.fromCity} → ${g.trip.toCity}` : ''}{date ? ` · ${format(date, 'd MMM')}` : ''}
                </p>
              </div>
              <p className="pl-[23px] text-[12px] text-slate-500">
                {g.availableWeight != null ? `Using ${kg(g.usedWeight)} of your ${kg(g.availableWeight)} space` : `${kg(g.usedWeight)} on this trip`}
              </p>
            </div>
            <div className="space-y-3">
              {g.parcels.map(p => <DealPanel key={p._id} variant="card" parcel={p} meId={meId} onChanged={onChanged} />)}
            </div>
          </div>
        );
      })}

      {data.sending.length > 0 && (
        <div>
          <div className="flex items-center gap-2 px-1 mb-2">
            <Package size={15} className="text-kb-600 shrink-0" />
            <p className="text-[13px] font-semibold text-slate-800">You are sending</p>
          </div>
          <div className="space-y-3">
            {data.sending.map(p => <DealPanel key={p._id} variant="card" parcel={p} meId={meId} onChanged={onChanged} />)}
          </div>
        </div>
      )}
    </div>
  );
}
