import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  readCachedXboxLivePrices,
  syncXboxLivePrices,
  XboxLivePriceEntry,
  XboxLiveSyncState,
} from '../services/xboxLiveSyncService';
import { Game } from '../types/catalog';

const AUTO_SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function useXboxLivePrices(games: Game[], enabled: boolean) {
  const initialCache = useMemo(() => readCachedXboxLivePrices(), []);
  const [livePrices, setLivePrices] = useState<Record<string, XboxLivePriceEntry>>(
    initialCache.prices
  );
  const [liveSyncState, setLiveSyncState] = useState<XboxLiveSyncState>({
    syncedAt: initialCache.syncedAt,
    updatedCount: Object.keys(initialCache.prices).length,
    loading: false,
    available: true,
    error: null,
  });

  const productIds = useMemo(
    () =>
      Array.from(
        new Set(
          games
            .map((g) => g.xboxProductId?.trim().toUpperCase())
            .filter((id): id is string => Boolean(id))
        )
      ),
    [games]
  );

  const idsKey = productIds.join(',');
  const latestIdsRef = useRef<string[]>(productIds);
  latestIdsRef.current = productIds;

  const runSync = useCallback(async (force: boolean) => {
    const ids = latestIdsRef.current;
    if (ids.length === 0) return;
    setLiveSyncState((prev) => ({ ...prev, loading: true, error: null }));
    const { prices, state } = await syncXboxLivePrices(ids, force);
    setLivePrices(prices);
    setLiveSyncState(state);
  }, []);

  const refreshXboxPrices = useCallback(() => runSync(true), [runSync]);

  useEffect(() => {
    if (!enabled || !idsKey) return;

    void runSync(false);

    const intervalId = window.setInterval(() => {
      void runSync(false);
    }, AUTO_SYNC_INTERVAL_MS);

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
  }, [enabled, idsKey, runSync]);

  return { livePrices, liveSyncState, refreshXboxPrices };
}
