import { useCallback, useEffect, useState } from 'react';
import api from '../lib/api';
import { readCache, saveCache } from '../lib/offlineCache';

// My full badge list (earned and not yet, with progress). Last saved list first, then fresh.
export default function useMyBadges(enabled = true) {
  const [badges, setBadges] = useState(() => (enabled ? readCache('my_badges')?.data || null : null));
  const reload = useCallback(() => api.get('/users/me/badges')
    .then(r => { setBadges(r.data.badges); saveCache('my_badges', r.data.badges); })
    .catch(() => {}), []);
  useEffect(() => { if (enabled) reload(); }, [enabled, reload]);
  return { badges, reload };
}
