import { useCallback, useEffect, useState } from 'react';
import {
  BinanceP2pState,
  fetchBinanceP2pRate,
  readCachedBinanceState,
} from '../services/binanceP2pService';

const AUTO_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

export function useBinanceP2pRate(enabled: boolean) {
  const [binanceState, setBinanceState] = useState<BinanceP2pState>(() =>
    readCachedBinanceState()
  );

  const runSync = useCallback(async (force: boolean) => {
    setBinanceState((prev) => ({ ...prev, loading: true, error: null }));
    const next = await fetchBinanceP2pRate(force);
    setBinanceState(next);
    return next;
  }, []);

  const refreshBinance = useCallback(() => runSync(true), [runSync]);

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

  return { binanceState, refreshBinance };
}
