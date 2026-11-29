import { useCallback, useEffect, useState } from 'react';
import api from '../lib/api';
import { getSocket } from '../lib/socket';
import { readCache, saveCache } from '../lib/offlineCache';

const EVENTS = ['offer_updated', 'parcel_updated', 'parcel_completed', 'delivery_confirmed', 'parcel_in_progress'];

// Orders underway for the signed-in user (carrying and sending). Shows the last saved view at once,
// refreshes behind it, and reloads whenever a deal or a handover step changes.
export default function useActiveDeliveries(enabled = true) {
  const [data, setData] = useState(() => (enabled ? readCache('active_deliveries')?.data || null : null));

  const reload = useCallback(() => api.get('/parcels/active')
    .then(r => { setData(r.data); saveCache('active_deliveries', r.data); })
    .catch(() => {}), []);

  useEffect(() => {
    if (!enabled) return undefined;
    reload();
    const socket = getSocket();
    EVENTS.forEach(e => socket.on(e, reload));
    return () => EVENTS.forEach(e => socket.off(e, reload));
  }, [enabled, reload]);

  return { data, reload };
}
