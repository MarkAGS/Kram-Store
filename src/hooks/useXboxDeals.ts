import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchXboxDeals,
  readCachedXboxDeals,
  XboxDealItem,
  XboxDealsState,
} from '../services/xboxDealsService';

const AUTO_REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function useXboxDeals(
  enabled: boolean,
  minDiscount: number,
  limit: number
) {
  const initial = useMemo(
    () => readCachedXboxDeals(minDiscount, limit),
    [minDiscount, limit]
  );
  const [deals, setDeals] = useState<XboxDealItem[]>(initial.deals);
  const [dealsState, setDealsState] = useState<XboxDealsState>({
    syncedAt: initial.syncedAt,
    loading: false,
    error: null,
  });

  const runSync = useCallback(
    async (force: boolean) => {
      setDealsState((prev) => ({ ...prev, loading: true, error: null }));
      const res = await fetchXboxDeals(minDiscount, limit, force);
      setDeals(res.deals);
      setDealsState(res.state);
    },
    [minDiscount, limit]
  );

  const refreshDeals = useCallback(() => runSync(true), [runSync]);

  useEffect(() => {
    if (!enabled) return;

    void runSync(false);

    const intervalId = window.setInterval(() => {
      void runSync(false);
    }, AUTO_REFRESH_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runSync(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, runSync]);

  return { deals, dealsState, refreshDeals };
}
