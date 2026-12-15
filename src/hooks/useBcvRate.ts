import { useCallback, useEffect, useState } from 'react';
import {
  BcvRateState,
  readCachedBcvState,
  syncBcvRates,
} from '../services/bcvService';

const AUTO_REFRESH_INTERVAL_MS = 30 * 60 * 1000;

export function useBcvRate(enabled: boolean) {
  const [bcvState, setBcvState] = useState<BcvRateState>(() => readCachedBcvState());

  const runSync = useCallback(async (force: boolean) => {
    setBcvState((prev) => ({ ...prev, loading: true, error: null }));
    const next = await syncBcvRates(force);
    setBcvState(next);
    return next;
  }, []);

  const refreshBcv = useCallback(() => runSync(true), [runSync]);

  useEffect(() => {
    if (!enabled) return;

    void runSync(false);

    const intervalId = window.setInterval(() => {
      void runSync(false);
    }, AUTO_REFRESH_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runSync(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled, runSync]);

  return { bcvState, refreshBcv };
}
