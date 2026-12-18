import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Gamepad2, Lock } from 'lucide-react';
import { AdminLogin } from './components/admin/AdminLogin';
import { useBcvRate } from './hooks/useBcvRate';
import { useBinanceP2pRate } from './hooks/useBinanceP2pRate';
import { useXboxDeals } from './hooks/useXboxDeals';
import { useXboxLivePrices } from './hooks/useXboxLivePrices';
import { isFirebaseConfigured } from './lib/firebase';
import { AuthState, subscribeAuth } from './services/authService';
import { pickBinanceRate } from './services/binanceP2pService';
import {
  getInitialSettings,
  subscribeGames,
  subscribeSettings,
} from './services/catalogService';
import { subscribeOrders } from './services/orderService';
import { subscribeReviews } from './services/reviewService';
import {
  Game,
  GameOfficialMeta,
  GameReview,
  StoreOrder,
  StoreSettings,
} from './types/catalog';
import { GiftGameCandidate, resolveCatalogGames } from './utils/pricingEngine';

const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

export function AdminApp() {
  const [games, setGames] = useState<Game[]>([]);
  const [reviews, setReviews] = useState<GameReview[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [giftReservePool, setGiftReservePool] = useState<GiftGameCandidate[]>([]);
  const [officialMetaMap, setOfficialMetaMap] = useState<Record<string, GameOfficialMeta>>({});
  const [settings, setSettings] = useState<StoreSettings>(() => getInitialSettings());
  const { bcvState, refreshBcv } = useBcvRate(true);
  const { binanceState, refreshBinance } = useBinanceP2pRate(true);

  const effectiveSettings: StoreSettings = useMemo(() => {
    if (settings.rateMode === 'bcv-auto') {
      return {
        ...settings,
        localCurrencySymbol: 'Bs.',
        localCurrencyCode: 'VES',
        localDecimals: 2,
        exchangeRate: bcvState.rate > 0 ? bcvState.rate : settings.exchangeRate,
      };
    }
    if (settings.rateMode === 'binance-p2p') {
      const p2pRate = pickBinanceRate(binanceState, settings.binancePriceType);
      return {
        ...settings,
        localCurrencySymbol: 'Bs.',
        localCurrencyCode: 'VES',
        localDecimals: 2,
        exchangeRate: p2pRate > 0 ? p2pRate : settings.exchangeRate,
      };
    }
    return settings;
  }, [settings, bcvState.rate, binanceState]);

  const { livePrices, liveSyncState, refreshXboxPrices } = useXboxLivePrices(
    games,
    effectiveSettings.turkeyPricing.enabled
  );

  const { deals, dealsState, refreshDeals } = useXboxDeals(
    effectiveSettings.turkeyPricing.enabled,
    effectiveSettings.turkeyPricing.dealsMinDiscount,
    effectiveSettings.turkeyPricing.dealsMaxCount
  );

  const existingXboxIds = useMemo(() => {
    const set = new Set<string>();
    games.forEach((g) => {
      const id = g.xboxProductId?.trim().toUpperCase();
      if (id) set.add(id);
    });
    return set;
  }, [games]);

  const gamesWithLivePrices = useMemo(() => {
    return games
      .filter((game) => game.platform === 'xbox')
      .map((game) => {
        const id = game.xboxProductId?.trim().toUpperCase();
        const live = id ? livePrices[id] : undefined;
        if (!live || live.priceTry <= 0) return game;
        return {
          ...game,
          priceTry: live.priceTry,
          msrpTry: live.msrpTry > 0 ? live.msrpTry : game.msrpTry,
          refPriceUsd: live.refPriceUsd > 0 ? live.refPriceUsd : game.refPriceUsd,
        };
      });
  }, [games, livePrices]);

  const adminResolvedEntries = useMemo(
    () =>
      resolveCatalogGames(
        gamesWithLivePrices,
        effectiveSettings.turkeyPricing,
        giftReservePool
      ),
    [gamesWithLivePrices, effectiveSettings.turkeyPricing, giftReservePool]
  );

  useEffect(() => {
    let active = true;
    void import('./data/giftReservePool').then((mod) => {
      if (active) setGiftReservePool(mod.XBOX_GIFT_RESERVE_POOL);
    });
    void import('./data/xboxGameMeta.json').then((mod) => {
      if (active) setOfficialMetaMap(mod.default as Record<string, GameOfficialMeta>);
    });
    return () => {
      active = false;
    };
  }, []);

  const [authState, setAuthState] = useState<AuthState>({
    uid: null,
    email: null,
    isAdmin: false,
    loading: isFirebaseConfigured,
  });

  useEffect(() => {
    const unsubGames = subscribeGames((nextGames) => {
      setGames(nextGames);
    });
    const unsubSettings = subscribeSettings((nextSettings) => {
      setSettings(nextSettings);
    });
    const unsubReviews = subscribeReviews((nextReviews) => {
      setReviews(nextReviews);
    });
    const unsubAuth = subscribeAuth((nextAuth) => {
      setAuthState(nextAuth);
    });

    return () => {
      unsubGames();
      unsubSettings();
      unsubReviews();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!authState.isAdmin) {
      setOrders([]);
      return;
    }
    return subscribeOrders((nextOrders) => {
      setOrders(nextOrders);
    });
  }, [authState.isAdmin]);

  useEffect(() => {
    document.title = `${effectiveSettings.storeName} — Panel Privado`;
  }, [effectiveSettings.storeName]);

  if (authState.loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0B0E11] text-slate-300">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#107C10] to-emerald-500 text-white shadow-lg shadow-emerald-950/60">
          <Gamepad2 className="h-6 w-6 animate-pulse" />
        </div>
        <p className="text-sm text-slate-400">Verificando sesión de administrador...</p>
      </div>
    );
  }

  if (authState.isAdmin) {
    return (
      <div className="min-h-screen bg-[#0B0E11] text-slate-100">
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
              Cargando panel de administración...
            </div>
          }
        >
          <AdminDashboard
            authState={authState}
            resolvedEntries={adminResolvedEntries}
            rawGames={gamesWithLivePrices}
            officialMetaMap={officialMetaMap}
            livePrices={livePrices}
            orders={orders}
            existingXboxIds={existingXboxIds}
            deals={deals}
            dealsState={dealsState}
            onRefreshDeals={refreshDeals}
            reviews={reviews}
            settings={effectiveSettings}
            rawSettings={settings}
            bcvState={bcvState}
            onRefreshBcv={refreshBcv}
            binanceState={binanceState}
            onRefreshBinance={refreshBinance}
            liveSyncState={liveSyncState}
            onRefreshXboxPrices={refreshXboxPrices}
            isFirebaseConfigured={isFirebaseConfigured}
          />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0E11] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0E11]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#107C10] to-emerald-500 text-white shadow-lg shadow-emerald-950/60">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
                {effectiveSettings.storeName}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                <Lock className="h-3 w-3" />
                <span>Admin</span>
              </span>
            </div>
          </div>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#13181F] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:bg-[#181F29] hover:text-white"
          >
            <span>Abrir tienda</span>
            <ExternalLink className="h-3.5 w-3.5 text-emerald-400" />
          </a>
        </div>
      </header>

      <main className="flex-1">
        <AdminLogin authState={authState} />
      </main>
    </div>
  );
}

export default AdminApp;
