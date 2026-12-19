import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Gamepad2,
  Globe,
  Loader2,
  MessageCircle,
  Search,
  SearchX,
  ShoppingCart,
  X,
} from 'lucide-react';
import { GameCard } from './components/GameCard';
import { HeroBanner } from './components/HeroBanner';
import { Navbar } from './components/Navbar';
import {
  ConsoleCompatFilter,
  PlatformFilter,
  PlatformFilterBar,
  PriceRangeFilter,
  SortOption,
} from './components/PlatformFilterBar';
import { useBcvRate } from './hooks/useBcvRate';
import { useBinanceP2pRate } from './hooks/useBinanceP2pRate';
import { useXboxDeals } from './hooks/useXboxDeals';
import { useXboxLivePrices } from './hooks/useXboxLivePrices';
import { pickBinanceRate } from './services/binanceP2pService';
import {
  getInitialSettings,
  hasCachedSettings,
  subscribeGames,
  subscribeSettings,
} from './services/catalogService';
import {
  fetchExtendedXboxCatalog,
  isExtendedCatalogGameId,
  normalizeCatalogTitle,
  searchResultToGame,
  XboxInterestRank,
} from './services/extendedCatalogService';
import { subscribeReviews } from './services/reviewService';
import { dealToGame } from './services/xboxDealsService';
import {
  fetchXboxProductById,
  searchXboxTurkeyGames,
} from './services/xboxLiveSyncService';
import {
  CartItem,
  CompatiblePlatform,
  Game,
  GameOfficialMeta,
  GameReview,
  StoreSettings,
} from './types/catalog';
import {
  calculateGamePricing,
  GiftGameCandidate,
  resolveCatalogGames,
  ResolvedGameEntry,
} from './utils/pricingEngine';
import { buildWhatsAppUrl, calculateCartSummary, formatUsd } from './utils/formatters';
import { resolveGameCompatiblePlatforms } from './utils/platformCompatibility';

const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const GameReviewsModal = lazy(() =>
  import('./components/GameReviewsModal').then((m) => ({ default: m.GameReviewsModal }))
);

const CART_STORAGE_KEY = 'catalogo_cart_v1';

interface StoredCartEntry {
  gameId: string;
  quantity: number;
  snapshot: Game;
}

function readStoredCart(): StoredCartEntry[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function App() {
  const [games, setGames] = useState<Game[]>([]);
  const [extendedGames, setExtendedGames] = useState<Game[]>([]);
  const [extendedMetaMap, setExtendedMetaMap] = useState<Record<string, GameOfficialMeta>>({});
  const [xboxRankById, setXboxRankById] = useState<Record<string, XboxInterestRank>>({});
  const [xboxRankByTitle, setXboxRankByTitle] = useState<Record<string, XboxInterestRank>>({});
  const [verifiedExtendedPrices, setVerifiedExtendedPrices] = useState<
    Record<
      string,
      {
        priceTry: number;
        msrpTry: number;
        refPriceUsd: number;
        compatiblePlatforms?: CompatiblePlatform[];
        verifiedAt: number;
      }
    >
  >({});
  const [unavailableExtendedIds, setUnavailableExtendedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [verifyingGameId, setVerifyingGameId] = useState<string | null>(null);
  const [priceToast, setPriceToast] = useState<{
    message: string;
    tone: 'info' | 'warning';
  } | null>(null);
  const [liveSearchGames, setLiveSearchGames] = useState<Game[]>([]);
  const [liveSearchLoading, setLiveSearchLoading] = useState(false);
  const [liveSearchError, setLiveSearchError] = useState<string | null>(null);
  const [liveSearchExecutedQuery, setLiveSearchExecutedQuery] = useState('');
  const [reviews, setReviews] = useState<GameReview[]>([]);
  const [officialMetaMap, setOfficialMetaMap] = useState<Record<string, GameOfficialMeta>>({});
  const [giftReservePool, setGiftReservePool] = useState<GiftGameCandidate[]>([]);
  const [loadingGames, setLoadingGames] = useState(true);
  const [settings, setSettings] = useState<StoreSettings>(() => getInitialSettings());
  const [settingsReady, setSettingsReady] = useState<boolean>(() => hasCachedSettings());
  const { bcvState, refreshBcv } = useBcvRate(
    settingsReady && settings.rateMode === 'bcv-auto'
  );
  const { binanceState, refreshBinance } = useBinanceP2pRate(
    settingsReady && settings.rateMode === 'binance-p2p'
  );

  const effectiveSettings: StoreSettings = useMemo(() => {
    if (settings.rateMode === 'bcv-auto') {
      return {
        ...settings,
        showRateBadge: settingsReady && settings.showRateBadge,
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
        showRateBadge: settingsReady && settings.showRateBadge,
        localCurrencySymbol: 'Bs.',
        localCurrencyCode: 'VES',
        localDecimals: 2,
        exchangeRate: p2pRate > 0 ? p2pRate : settings.exchangeRate,
      };
    }
    return {
      ...settings,
      showRateBadge: settingsReady && settings.showRateBadge,
    };
  }, [settings, settingsReady, bcvState.rate, binanceState]);

  const { livePrices } = useXboxLivePrices(
    games,
    effectiveSettings.turkeyPricing.enabled
  );

  const shouldFetchDeals =
    effectiveSettings.turkeyPricing.enabled &&
    effectiveSettings.turkeyPricing.autoPublishDeals;

  const { deals } = useXboxDeals(
    shouldFetchDeals,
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

  const existingNormalizedTitles = useMemo(() => {
    const set = new Set<string>();
    games.forEach((g) => {
      const norm = normalizeCatalogTitle(g.name);
      if (norm) set.add(norm);
    });
    return set;
  }, [games]);

  const mergedMetaMap = useMemo(
    () => ({ ...extendedMetaMap, ...officialMetaMap }),
    [extendedMetaMap, officialMetaMap]
  );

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

  const mergedExtendedGames = useMemo(() => {
    if (extendedGames.length === 0) return [];
    const delivery = effectiveSettings.defaultDeliveryMethod || 'Giftcard / Recarga';
    const result: Game[] = [];
    for (const ext of extendedGames) {
      const xid = ext.xboxProductId?.trim().toUpperCase() ?? '';
      if (xid && existingXboxIds.has(xid)) continue;
      const normTitle = normalizeCatalogTitle(ext.name);
      if (normTitle && existingNormalizedTitles.has(normTitle)) continue;

      const verified = xid ? verifiedExtendedPrices[xid] : undefined;
      const isUnavailable = xid ? unavailableExtendedIds.has(xid) : false;

      if (verified || isUnavailable || ext.deliveryMethod !== delivery) {
        result.push({
          ...ext,
          deliveryMethod: delivery,
          available: !isUnavailable,
          priceTry: verified ? verified.priceTry : ext.priceTry,
          msrpTry: verified && verified.msrpTry > 0 ? verified.msrpTry : ext.msrpTry,
          refPriceUsd: verified && verified.refPriceUsd > 0 ? verified.refPriceUsd : ext.refPriceUsd,
          compatiblePlatforms:
            verified?.compatiblePlatforms && verified.compatiblePlatforms.length > 0
              ? verified.compatiblePlatforms
              : ext.compatiblePlatforms,
        });
      } else {
        result.push(ext);
      }
    }
    return result;
  }, [
    extendedGames,
    existingXboxIds,
    existingNormalizedTitles,
    verifiedExtendedPrices,
    unavailableExtendedIds,
    effectiveSettings.defaultDeliveryMethod,
  ]);

  const storefrontSourceGames = useMemo(() => {
    const base = [...gamesWithLivePrices, ...mergedExtendedGames];
    if (!shouldFetchDeals) {
      return base;
    }

    const coveredXboxIds = new Set(existingXboxIds);
    mergedExtendedGames.forEach((g) => {
      const id = g.xboxProductId?.trim().toUpperCase();
      if (id) coveredXboxIds.add(id);
    });

    const extraAutoDeals = deals
      .filter((d) => !coveredXboxIds.has(d.xboxProductId.toUpperCase()))
      .map((d, idx) =>
        dealToGame(d, effectiveSettings.defaultDeliveryMethod, idx + 1)
      );

    return [...base, ...extraAutoDeals];
  }, [
    shouldFetchDeals,
    gamesWithLivePrices,
    mergedExtendedGames,
    deals,
    existingXboxIds,
    effectiveSettings.defaultDeliveryMethod,
  ]);

  const resolvedEntries = useMemo(
    () =>
      resolveCatalogGames(
        storefrontSourceGames,
        effectiveSettings.turkeyPricing,
        giftReservePool
      ),
    [storefrontSourceGames, effectiveSettings.turkeyPricing, giftReservePool]
  );

  const reviewsByGameId = useMemo(() => {
    const map = new Map<string, GameReview[]>();
    reviews.forEach((rev) => {
      const list = map.get(rev.gameId);
      if (list) {
        list.push(rev);
      } else {
        map.set(rev.gameId, [rev]);
      }
    });
    return map;
  }, [reviews]);

  const [selectedPlatform, setSelectedPlatform] = useState<PlatformFilter>('all');
  const [compatFilter, setCompatFilter] = useState<ConsoleCompatFilter>('all');
  const [priceRange, setPriceRange] = useState<PriceRangeFilter>('all');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [cartOpen, setCartOpen] = useState(false);
  const [cartEntries, setCartEntries] = useState<StoredCartEntry[]>(() => readStoredCart());
  const [visibleCount, setVisibleCount] = useState(60);
  const [selectedReviewGame, setSelectedReviewGame] = useState<Game | null>(null);

  useEffect(() => {
    setVisibleCount(60);
  }, [selectedPlatform, compatFilter, priceRange, onlyAvailable, deferredSearchQuery, sortBy]);

  useEffect(() => {
    let active = true;
    void import('./data/giftReservePool').then((mod) => {
      if (active) setGiftReservePool(mod.XBOX_GIFT_RESERVE_POOL);
    });
    void import('./data/xboxGameMeta.json').then((mod) => {
      if (active) setOfficialMetaMap(mod.default as Record<string, GameOfficialMeta>);
    });
    void fetchExtendedXboxCatalog(effectiveSettings.defaultDeliveryMethod).then((loaded) => {
      if (!active) return;
      if (loaded.games.length > 0) {
        setExtendedGames(loaded.games);
        setExtendedMetaMap(loaded.metaByXboxId);
        setXboxRankById(loaded.rankByXboxId);
        setXboxRankByTitle(loaded.rankByNormTitle);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!priceToast) return;
    const timer = window.setTimeout(() => setPriceToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [priceToast]);

  useEffect(() => {
    const clean = searchQuery.trim().toLowerCase();
    if (liveSearchExecutedQuery && clean !== liveSearchExecutedQuery.toLowerCase()) {
      setLiveSearchGames([]);
      setLiveSearchError(null);
      setLiveSearchExecutedQuery('');
    }
  }, [searchQuery, liveSearchExecutedQuery]);

  useEffect(() => {
    const unsubGames = subscribeGames((nextGames) => {
      setGames(nextGames);
      setLoadingGames(false);
    });
    const unsubSettings = subscribeSettings((nextSettings) => {
      setSettings(nextSettings);
      setSettingsReady(true);
    });
    const unsubReviews = subscribeReviews((nextReviews) => {
      setReviews(nextReviews);
    });

    return () => {
      unsubGames();
      unsubSettings();
      unsubReviews();
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartEntries));
  }, [cartEntries]);

  useEffect(() => {
    document.title = `${effectiveSettings.storeName} — Catálogo de Juegos Xbox`;
  }, [effectiveSettings.storeName]);

  const liveSearchResolvedEntries: ResolvedGameEntry[] = useMemo(() => {
    if (liveSearchGames.length === 0) return [];
    return liveSearchGames.map((game) => {
      const pricing = calculateGamePricing(
        game,
        effectiveSettings.turkeyPricing,
        giftReservePool
      );
      return {
        game,
        resolvedGame: {
          ...game,
          priceUsd: pricing.finalPriceUsd,
        },
        pricing,
      };
    });
  }, [liveSearchGames, effectiveSettings.turkeyPricing, giftReservePool]);

  const entryById = useMemo(() => {
    const map = new Map<string, (typeof resolvedEntries)[number]>();
    resolvedEntries.forEach((entry) => map.set(entry.resolvedGame.id, entry));
    liveSearchResolvedEntries.forEach((entry) => map.set(entry.resolvedGame.id, entry));
    return map;
  }, [resolvedEntries, liveSearchResolvedEntries]);

  const giftGameIds = useMemo(() => {
    const set = new Set<string>();
    const tp = effectiveSettings.turkeyPricing;
    if (!tp.enabled || tp.costMode !== 'giftcard-pack' || !tp.showGiftGameBadge) {
      return set;
    }
    resolvedEntries.forEach(({ resolvedGame, pricing }) => {
      if (pricing.suggestedGiftGame) {
        set.add(resolvedGame.id);
      }
    });
    return set;
  }, [resolvedEntries, effectiveSettings.turkeyPricing]);

  const cartItems: CartItem[] = useMemo(() => {
    return cartEntries
      .map((entry) => {
        const liveGame = entryById.get(entry.gameId)?.resolvedGame ?? entry.snapshot;
        return {
          game: liveGame,
          quantity: entry.quantity,
          includesGiftGame: giftGameIds.has(liveGame.id),
        };
      })
      .filter((item) => item.quantity > 0);
  }, [cartEntries, entryById, giftGameIds]);

  const cartQuantityMap = useMemo(() => {
    const map = new Map<string, number>();
    cartItems.forEach((item) => map.set(item.game.id, item.quantity));
    return map;
  }, [cartItems]);

  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSummary = useMemo(
    () => calculateCartSummary(cartItems, effectiveSettings),
    [cartItems, effectiveSettings]
  );

  const activeMinOrderUsd =
    effectiveSettings.turkeyPricing.minOrderEnabled &&
    effectiveSettings.turkeyPricing.minOrderUsd > 0
      ? effectiveSettings.turkeyPricing.minOrderUsd
      : 0;

  const activeMinOrderDiscountPct =
    activeMinOrderUsd > 0 && effectiveSettings.turkeyPricing.minOrderDiscountPct > 0
      ? effectiveSettings.turkeyPricing.minOrderDiscountPct
      : 0;

  const directWhatsappUrl = useMemo(
    () =>
      buildWhatsAppUrl(
        effectiveSettings.whatsappNumber,
        `Hola *${effectiveSettings.storeName}*, tengo una consulta sobre el catálogo de juegos Xbox.`
      ),
    [effectiveSettings.whatsappNumber, effectiveSettings.storeName]
  );

  const appendToCart = useCallback((game: Game) => {
    setCartEntries((prev) => {
      const existing = prev.find((e) => e.gameId === game.id);
      if (existing) {
        return prev.map((e) =>
          e.gameId === game.id ? { ...e, quantity: e.quantity + 1, snapshot: game } : e
        );
      }
      return [...prev, { gameId: game.id, quantity: 1, snapshot: game }];
    });
  }, []);

  const handleAddToCart = useCallback(
    (game: Game) => {
      const xid = game.xboxProductId?.trim().toUpperCase() ?? '';
      if (!isExtendedCatalogGameId(game.id) || !xid) {
        appendToCart(game);
        return;
      }

      const cached = verifiedExtendedPrices[xid];
      if (cached && Date.now() - cached.verifiedAt < 30 * 60 * 1000) {
        appendToCart(game);
        return;
      }

      if (verifyingGameId === game.id) return;
      setVerifyingGameId(game.id);

      void fetchXboxProductById(xid)
        .then((live) => {
          if (!live || live.priceTry <= 0) {
            setUnavailableExtendedIds((prev) => {
              const next = new Set(prev);
              next.add(xid);
              return next;
            });
            setPriceToast({
              tone: 'warning',
              message: `"${game.name}" ya no tiene precio activo en Xbox Store Turquía.`,
            });
            return;
          }

          setVerifiedExtendedPrices((prev) => ({
            ...prev,
            [xid]: {
              priceTry: live.priceTry,
              msrpTry: live.msrpTry,
              refPriceUsd: live.refPriceUsd,
              compatiblePlatforms: live.compatiblePlatforms,
              verifiedAt: Date.now(),
            },
          }));

          const freshPricing = calculateGamePricing(
            {
              priceUsd: game.priceUsd,
              priceMode: 'auto-tr',
              priceTry: live.priceTry,
              msrpTry: live.msrpTry,
              refPriceUsd: live.refPriceUsd,
            },
            effectiveSettings.turkeyPricing,
            giftReservePool
          );

          const verifiedGame: Game = {
            ...game,
            priceTry: live.priceTry,
            msrpTry: live.msrpTry > 0 ? live.msrpTry : game.msrpTry,
            refPriceUsd: live.refPriceUsd > 0 ? live.refPriceUsd : game.refPriceUsd,
            priceUsd: freshPricing.finalPriceUsd,
            compatiblePlatforms:
              live.compatiblePlatforms && live.compatiblePlatforms.length > 0
                ? live.compatiblePlatforms
                : game.compatiblePlatforms,
          };

          appendToCart(verifiedGame);

          if (Math.abs(verifiedGame.priceUsd - game.priceUsd) >= 0.01) {
            setPriceToast({
              tone: 'info',
              message: `Precio actualizado en vivo desde Xbox Store: ${game.name} → ${formatUsd(verifiedGame.priceUsd)} USD`,
            });
          }
        })
        .catch(() => {
          // Graceful fallback: never block a purchase on transient API hiccups
          appendToCart(game);
        })
        .finally(() => {
          setVerifyingGameId((current) => (current === game.id ? null : current));
        });
    },
    [
      appendToCart,
      verifiedExtendedPrices,
      verifyingGameId,
      effectiveSettings.turkeyPricing,
      giftReservePool,
    ]
  );

  const handleLiveXboxSearch = useCallback(async () => {
    const clean = searchQuery.trim();
    if (clean.length < 3 || liveSearchLoading) return;

    setLiveSearchLoading(true);
    setLiveSearchError(null);
    setLiveSearchExecutedQuery(clean);

    try {
      const results = await searchXboxTurkeyGames(clean, { storefrontOnly: true });
      const mapped = results
        .filter((r) => r.priceTry > 0 && Boolean(r.coverUrl))
        .map((r, idx) =>
          searchResultToGame(r, effectiveSettings.defaultDeliveryMethod, idx + 1)
        );
      setLiveSearchGames(mapped);
    } catch (err) {
      setLiveSearchGames([]);
      setLiveSearchError(
        err instanceof Error
          ? err.message
          : 'No se pudo consultar Xbox Store Turquía en este momento.'
      );
    } finally {
      setLiveSearchLoading(false);
    }
  }, [searchQuery, liveSearchLoading, effectiveSettings.defaultDeliveryMethod]);

  const handleUpdateCartQty = useCallback((gameId: string, delta: number) => {
    setCartEntries((prev) =>
      prev
        .map((e) =>
          e.gameId === gameId ? { ...e, quantity: e.quantity + delta } : e
        )
        .filter((e) => e.quantity > 0)
    );
  }, []);

  const handleRemoveCartItem = useCallback((gameId: string) => {
    setCartEntries((prev) => prev.filter((e) => e.gameId !== gameId));
  }, []);

  const handleClearCart = useCallback(() => {
    setCartEntries([]);
  }, []);

  const handleSelectPlatform = useCallback((nextPlatform: PlatformFilter) => {
    setSelectedPlatform(nextPlatform);
    setSortBy('featured');
  }, []);

  const handleResetFilters = useCallback(() => {
    setCompatFilter('all');
    setPriceRange('all');
    setOnlyAvailable(false);
  }, []);

  const handleResetHome = useCallback(() => {
    setSearchQuery('');
    setSelectedPlatform('all');
    setCompatFilter('all');
    setPriceRange('all');
    setOnlyAvailable(false);
    setSortBy('featured');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const countsByPlatform = useMemo(() => {
    const counts: Record<PlatformFilter, number> = {
      all: resolvedEntries.length,
      deals: 0,
      featured: 0,
      gift: 0,
    };
    resolvedEntries.forEach(({ resolvedGame, pricing }) => {
      if (pricing.discountPercent >= 10) {
        counts.deals += 1;
      }
      if (resolvedGame.featured) {
        counts.featured += 1;
      }
      if (giftGameIds.has(resolvedGame.id)) {
        counts.gift += 1;
      }
    });
    return counts;
  }, [resolvedEntries, giftGameIds]);

  const visibleEntries = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();

    const getEntryMeta = (game: Game) => {
      const xid = game.xboxProductId?.trim().toUpperCase() ?? '';
      return {
        meta: xid ? mergedMetaMap[xid] : undefined,
        live: xid ? livePrices[xid] : undefined,
      };
    };

    const getEffectiveRating = (game: Game, meta?: GameOfficialMeta) => {
      const revs = reviewsByGameId.get(game.id);
      if (revs && revs.length > 0) {
        return revs.reduce((sum, r) => sum + r.rating, 0) / revs.length;
      }
      return meta?.avgRating ?? 0;
    };

    const getXboxRank = (game: Game): number => {
      const xid = game.xboxProductId?.trim().toUpperCase() ?? '';
      const rankEntry =
        (xid ? xboxRankById[xid] : undefined) ??
        xboxRankByTitle[normalizeCatalogTitle(game.name)];
      if (!rankEntry) return Number.POSITIVE_INFINITY;
      if (selectedPlatform === 'deals') {
        if (typeof rankEntry.dealsRank === 'number' && rankEntry.dealsRank > 0) {
          return rankEntry.dealsRank;
        }
        return 50_000 + rankEntry.interestRank;
      }
      return rankEntry.interestRank;
    };

    const getInterestScore = (
      entry: (typeof resolvedEntries)[number],
      meta?: GameOfficialMeta
    ) => {
      const g = entry.resolvedGame;
      const rating = getEffectiveRating(g, meta);
      const ratingCount = meta?.ratingCount ?? 0;
      let score = 0;
      if (g.available) score += 1_000_000;
      if (g.featured) score += 220_000;
      if (rating >= 4.0) score += 45_000;
      score += rating * 12_000;
      score += Math.log10(Math.max(1, ratingCount)) * 12_000;
      if (entry.pricing.discountPercent >= 10) {
        score += 18_000 + entry.pricing.discountPercent * 250;
      }
      if (giftGameIds.has(g.id)) score += 6_000;
      return score;
    };

    const filtered = resolvedEntries.filter(({ resolvedGame, pricing }) => {
      if (selectedPlatform === 'deals' && pricing.discountPercent < 10) {
        return false;
      }
      if (selectedPlatform === 'featured' && !resolvedGame.featured) {
        return false;
      }
      if (selectedPlatform === 'gift' && !giftGameIds.has(resolvedGame.id)) {
        return false;
      }
      if (onlyAvailable && !resolvedGame.available) {
        return false;
      }
      if (priceRange === 'under-10' && resolvedGame.priceUsd > 10) {
        return false;
      }
      if (
        priceRange === '10-25' &&
        (resolvedGame.priceUsd < 10 || resolvedGame.priceUsd > 25)
      ) {
        return false;
      }
      if (
        priceRange === '25-45' &&
        (resolvedGame.priceUsd < 25 || resolvedGame.priceUsd > 45)
      ) {
        return false;
      }
      if (priceRange === 'over-45' && resolvedGame.priceUsd <= 45) {
        return false;
      }
      if (compatFilter !== 'all') {
        const { meta, live } = getEntryMeta(resolvedGame);
        const platforms = resolveGameCompatiblePlatforms(
          resolvedGame,
          meta,
          live?.compatiblePlatforms
        );
        if (compatFilter === 'xs-only') {
          const isXsOnly =
            platforms.includes('Xbox Series X|S') &&
            !platforms.includes('Xbox One') &&
            !platforms.includes('Xbox 360');
          if (!isXsOnly) return false;
        } else if (compatFilter === 'one-xs') {
          if (
            !(platforms.includes('Xbox One') && platforms.includes('Xbox Series X|S'))
          ) {
            return false;
          }
        } else if (compatFilter === 'x360') {
          if (!platforms.includes('Xbox 360')) return false;
        } else if (compatFilter === 'pc') {
          if (!platforms.includes('PC')) return false;
        }
      }
      if (q && !resolvedGame.name.toLowerCase().includes(q)) return false;
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      const metaA = getEntryMeta(a.resolvedGame).meta;
      const metaB = getEntryMeta(b.resolvedGame).meta;
      switch (sortBy) {
        case 'featured': {
          // Match Xbox.com official "Interés" order: available first, then official Xbox rank ASC
          if (a.resolvedGame.available !== b.resolvedGame.available) {
            return a.resolvedGame.available ? -1 : 1;
          }
          const rankA = getXboxRank(a.resolvedGame);
          const rankB = getXboxRank(b.resolvedGame);
          if (rankA !== rankB) return rankA - rankB;
          const diff = getInterestScore(b, metaB) - getInterestScore(a, metaA);
          if (diff !== 0) return diff;
          return b.resolvedGame.createdAt - a.resolvedGame.createdAt;
        }
        case 'discount-desc': {
          const diff = b.pricing.discountPercent - a.pricing.discountPercent;
          if (diff !== 0) return diff;
          return getInterestScore(b, metaB) - getInterestScore(a, metaA);
        }
        case 'rating-desc': {
          const rDiff =
            getEffectiveRating(b.resolvedGame, metaB) -
            getEffectiveRating(a.resolvedGame, metaA);
          if (rDiff !== 0) return rDiff;
          return (metaB?.ratingCount ?? 0) - (metaA?.ratingCount ?? 0);
        }
        case 'price-asc':
          return a.resolvedGame.priceUsd - b.resolvedGame.priceUsd;
        case 'price-desc':
          return b.resolvedGame.priceUsd - a.resolvedGame.priceUsd;
        case 'name-asc':
          return a.resolvedGame.name.localeCompare(b.resolvedGame.name, 'es');
        case 'newest':
        default:
          return b.resolvedGame.createdAt - a.resolvedGame.createdAt;
      }
    });
    return sorted;
  }, [
    resolvedEntries,
    selectedPlatform,
    compatFilter,
    priceRange,
    onlyAvailable,
    deferredSearchQuery,
    sortBy,
    giftGameIds,
    mergedMetaMap,
    xboxRankById,
    xboxRankByTitle,
    livePrices,
    reviewsByGameId,
  ]);

  const dedupedLiveSearchEntries = useMemo(() => {
    if (liveSearchResolvedEntries.length === 0) return [];
    const visibleIds = new Set(
      visibleEntries
        .map((e) => e.resolvedGame.xboxProductId?.trim().toUpperCase())
        .filter((id): id is string => Boolean(id))
    );
    return liveSearchResolvedEntries.filter((entry) => {
      const xid = entry.resolvedGame.xboxProductId?.trim().toUpperCase();
      return !xid || !visibleIds.has(xid);
    });
  }, [liveSearchResolvedEntries, visibleEntries]);

  const canTriggerLiveXboxSearch =
    searchQuery.trim().length >= 3 &&
    liveSearchExecutedQuery.toLowerCase() !== searchQuery.trim().toLowerCase();

  const activeModalEntry = selectedReviewGame
    ? entryById.get(selectedReviewGame.id)
    : undefined;
  const activeModalGame = activeModalEntry?.resolvedGame ?? selectedReviewGame;
  const activeModalXboxId = activeModalGame?.xboxProductId?.trim().toUpperCase() ?? '';
  const activeModalLive = activeModalXboxId ? livePrices[activeModalXboxId] : undefined;
  const activeModalMeta = activeModalXboxId ? mergedMetaMap[activeModalXboxId] : undefined;
  const activeModalPlatforms = activeModalGame
    ? resolveGameCompatiblePlatforms(
        activeModalGame,
        activeModalMeta,
        activeModalLive?.compatiblePlatforms
      )
    : [];
  const activeModalOptimizedXs = Boolean(
    activeModalLive?.optimizedXs || activeModalMeta?.optimizedXs
  );
  const activeModalReviews = activeModalGame
    ? reviewsByGameId.get(activeModalGame.id) ?? []
    : [];

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0E11] text-slate-100">
      <Navbar
        settings={effectiveSettings}
        bcvState={bcvState}
        onRefreshBcv={refreshBcv}
        binanceState={binanceState}
        onRefreshBinance={refreshBinance}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        cartCount={totalCartCount}
        totalGames={resolvedEntries.length}
        onOpenCart={() => setCartOpen(true)}
        onResetHome={handleResetHome}
      />

      <main className="flex-1">
        <HeroBanner
          settings={effectiveSettings}
          bcvState={bcvState}
          onRefreshBcv={refreshBcv}
          binanceState={binanceState}
          onRefreshBinance={refreshBinance}
          totalGames={resolvedEntries.length}
        />

        <section className="mx-auto max-w-7xl space-y-4 px-3 py-4 sm:space-y-6 sm:px-6 sm:py-8">
          <PlatformFilterBar
            selectedPlatform={selectedPlatform}
            onSelectPlatform={handleSelectPlatform}
            countsByPlatform={countsByPlatform}
            compatFilter={compatFilter}
            onCompatFilterChange={setCompatFilter}
            priceRange={priceRange}
            onPriceRangeChange={setPriceRange}
            onlyAvailable={onlyAvailable}
            onOnlyAvailableChange={setOnlyAvailable}
            sortBy={sortBy}
            onSortChange={setSortBy}
            onResetFilters={handleResetFilters}
            visibleCount={visibleEntries.length}
          />

          {loadingGames || !settingsReady ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[3/4] animate-pulse rounded-2xl border border-white/5 bg-[#13181F]"
                />
              ))}
            </div>
          ) : visibleEntries.length === 0 ? (
            <div className="space-y-5">
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#13181F] px-6 py-12 text-center">
                <SearchX className="h-10 w-10 text-slate-500" />
                <h2 className="font-display text-lg font-bold text-white">
                  No se encontraron juegos en el catálogo
                </h2>
                <p className="max-w-md text-sm text-slate-400">
                  {searchQuery
                    ? `No hay resultados para "${searchQuery}" en esta vista.`
                    : 'Aún no hay juegos publicados en esta categoría.'}
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
                  {canTriggerLiveXboxSearch && (
                    <button
                      type="button"
                      disabled={liveSearchLoading}
                      onClick={() => void handleLiveXboxSearch()}
                      className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-sky-950/50 transition hover:bg-sky-500 disabled:opacity-60 sm:text-sm"
                    >
                      {liveSearchLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Globe className="h-4 w-4" />
                      )}
                      <span>
                        {liveSearchLoading
                          ? 'Buscando en Xbox Store...'
                          : `Buscar "${searchQuery.trim()}" en toda la Xbox Store`}
                      </span>
                    </button>
                  )}
                  {(searchQuery ||
                    selectedPlatform !== 'all' ||
                    compatFilter !== 'all' ||
                    priceRange !== 'all' ||
                    onlyAvailable) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedPlatform('all');
                        handleResetFilters();
                      }}
                      className="rounded-xl bg-[#107C10] px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-600 sm:text-sm"
                    >
                      Ver todo el catálogo
                    </button>
                  )}
                </div>
                {liveSearchError && (
                  <p className="text-xs font-medium text-red-300">{liveSearchError}</p>
                )}
                {!liveSearchLoading &&
                  liveSearchExecutedQuery &&
                  dedupedLiveSearchEntries.length === 0 &&
                  !liveSearchError && (
                    <p className="text-xs text-slate-400">
                      Tampoco se encontraron juegos de consola Xbox activos en Turquía para "
                      {liveSearchExecutedQuery}".
                    </p>
                  )}
              </div>

              {dedupedLiveSearchEntries.length > 0 && (
                <div className="space-y-3 rounded-2xl border border-sky-500/25 bg-[#13181F]/80 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-sky-400" />
                      <h3 className="font-display text-sm font-bold text-white sm:text-base">
                        Resultados en vivo · Xbox Store Turquía ({dedupedLiveSearchEntries.length})
                      </h3>
                    </div>
                    <span className="text-[11px] text-sky-300">
                      Precio calculado en vivo · Pedido listo por WhatsApp
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5">
                    {dedupedLiveSearchEntries.map(({ resolvedGame, pricing }) => (
                      <GameCard
                        key={resolvedGame.id}
                        game={resolvedGame}
                        settings={effectiveSettings}
                        discountPercent={
                          effectiveSettings.turkeyPricing.showDiscountBadge
                            ? pricing.discountPercent
                            : 0
                        }
                        hasGiftGame={Boolean(pricing.suggestedGiftGame)}
                        minOrderUsd={activeMinOrderUsd}
                        minOrderDiscountPct={activeMinOrderDiscountPct}
                        compatiblePlatforms={resolvedGame.compatiblePlatforms}
                        isLiveResult
                        onOpenReviews={setSelectedReviewGame}
                        cartQuantity={cartQuantityMap.get(resolvedGame.id) ?? 0}
                        onAdd={handleAddToCart}
                        onUpdateQuantity={handleUpdateCartQty}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5">
                {visibleEntries.slice(0, visibleCount).map(({ resolvedGame, pricing }, idx) => {
                  const xid = resolvedGame.xboxProductId?.trim().toUpperCase() ?? '';
                  const officialMeta = xid ? mergedMetaMap[xid] : undefined;
                  const liveEntry = xid ? livePrices[xid] : undefined;
                  const compatiblePlatforms = resolveGameCompatiblePlatforms(
                    resolvedGame,
                    officialMeta,
                    liveEntry?.compatiblePlatforms
                  );
                  const gameReviews = reviewsByGameId.get(resolvedGame.id) ?? [];
                  const customerAvg =
                    gameReviews.length > 0
                      ? gameReviews.reduce((s, r) => s + r.rating, 0) / gameReviews.length
                      : 0;

                  return (
                    <GameCard
                      key={resolvedGame.id}
                      game={resolvedGame}
                      settings={effectiveSettings}
                      priority={idx < 4}
                      discountPercent={
                        effectiveSettings.turkeyPricing.showDiscountBadge
                          ? pricing.discountPercent
                          : 0
                      }
                      hasGiftGame={giftGameIds.has(resolvedGame.id)}
                      minOrderUsd={activeMinOrderUsd}
                      minOrderDiscountPct={activeMinOrderDiscountPct}
                      officialMeta={officialMeta}
                      compatiblePlatforms={compatiblePlatforms}
                      customerReviewCount={gameReviews.length}
                      customerAvgRating={customerAvg}
                      verifyingPrice={verifyingGameId === resolvedGame.id}
                      onOpenReviews={setSelectedReviewGame}
                      cartQuantity={cartQuantityMap.get(resolvedGame.id) ?? 0}
                      onAdd={handleAddToCart}
                      onUpdateQuantity={handleUpdateCartQty}
                    />
                  );
                })}
              </div>

              {visibleCount < visibleEntries.length && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 60)}
                    className="rounded-xl bg-[#107C10] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600 sm:text-sm"
                  >
                    Mostrar 60 más ({visibleEntries.length - visibleCount} restantes)
                  </button>
                  {visibleEntries.length <= 240 ? (
                    <button
                      type="button"
                      onClick={() => setVisibleCount(visibleEntries.length)}
                      className="rounded-xl border border-white/10 bg-[#13181F] px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white sm:text-sm"
                    >
                      Ver todos ({visibleEntries.length})
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleCount((prev) => Math.min(visibleEntries.length, prev + 180))
                      }
                      className="rounded-xl border border-white/10 bg-[#13181F] px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white sm:text-sm"
                    >
                      Mostrar 180 más
                    </button>
                  )}
                </div>
              )}

              {searchQuery.trim().length >= 3 && (
                <div className="space-y-4 pt-2">
                  {canTriggerLiveXboxSearch && (
                    <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-sky-500/25 bg-[#13181F] px-4 py-3.5 sm:flex-row sm:px-5">
                      <div className="flex items-center gap-2.5 text-center sm:text-left">
                        <Search className="hidden h-4 w-4 shrink-0 text-sky-400 sm:block" />
                        <p className="text-xs text-slate-300 sm:text-sm">
                          ¿Buscas otra edición o un juego que no aparece arriba? Consulta toda la{' '}
                          <strong className="text-white">Xbox Store Turquía</strong> en vivo.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={liveSearchLoading}
                        onClick={() => void handleLiveXboxSearch()}
                        className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-sky-500 disabled:opacity-60"
                      >
                        {liveSearchLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Globe className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {liveSearchLoading
                            ? 'Buscando...'
                            : `Buscar "${searchQuery.trim()}" en Xbox Store`}
                        </span>
                      </button>
                    </div>
                  )}

                  {liveSearchError && (
                    <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
                      {liveSearchError}
                    </div>
                  )}

                  {!liveSearchLoading &&
                    liveSearchExecutedQuery &&
                    dedupedLiveSearchEntries.length === 0 &&
                    !liveSearchError && (
                      <div className="rounded-xl border border-white/10 bg-[#13181F] px-4 py-3 text-center text-xs text-slate-400">
                        Todos los juegos activos encontrados en Xbox Store para "
                        {liveSearchExecutedQuery}" ya aparecen arriba en el catálogo.
                      </div>
                    )}

                  {dedupedLiveSearchEntries.length > 0 && (
                    <div className="space-y-3 rounded-2xl border border-sky-500/25 bg-[#13181F]/80 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Globe className="h-4 w-4 text-sky-400" />
                          <h3 className="font-display text-sm font-bold text-white sm:text-base">
                            Más resultados en vivo · Xbox Store Turquía (
                            {dedupedLiveSearchEntries.length})
                          </h3>
                        </div>
                        <span className="text-[11px] text-sky-300">
                          Precio calculado en vivo · Pedido listo por WhatsApp
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5">
                        {dedupedLiveSearchEntries.map(({ resolvedGame, pricing }) => (
                          <GameCard
                            key={resolvedGame.id}
                            game={resolvedGame}
                            settings={effectiveSettings}
                            discountPercent={
                              effectiveSettings.turkeyPricing.showDiscountBadge
                                ? pricing.discountPercent
                                : 0
                            }
                            hasGiftGame={Boolean(pricing.suggestedGiftGame)}
                            minOrderUsd={activeMinOrderUsd}
                            minOrderDiscountPct={activeMinOrderDiscountPct}
                            compatiblePlatforms={resolvedGame.compatiblePlatforms}
                            isLiveResult
                            onOpenReviews={setSelectedReviewGame}
                            cartQuantity={cartQuantityMap.get(resolvedGame.id) ?? 0}
                            onAdd={handleAddToCart}
                            onUpdateQuantity={handleUpdateCartQty}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <footer
        className={`border-t border-white/10 bg-[#0B0E11] py-6 ${
          totalCartCount > 0 ? 'pb-24 md:pb-6' : ''
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-4 w-4 text-emerald-500" />
            <span>
              {effectiveSettings.storeName} • Catálogo digital de juegos Xbox mediante{' '}
              {effectiveSettings.defaultDeliveryMethod}
            </span>
          </div>
          <span>Entrega digital rápida por WhatsApp</span>
        </div>
      </footer>

      {priceToast && (
        <div className="fixed inset-x-3 top-18 z-50 mx-auto max-w-lg sm:inset-x-auto sm:right-5 sm:left-auto">
          <div
            className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium shadow-2xl shadow-black/70 backdrop-blur-md sm:text-sm ${
              priceToast.tone === 'warning'
                ? 'border-amber-400/40 bg-amber-950/95 text-amber-100'
                : 'border-emerald-400/40 bg-[#13181F]/95 text-emerald-100'
            }`}
          >
            {priceToast.tone === 'warning' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span className="flex-1">{priceToast.message}</span>
            <button
              type="button"
              onClick={() => setPriceToast(null)}
              aria-label="Cerrar aviso"
              className="rounded-lg p-0.5 opacity-70 transition hover:bg-white/10 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {!cartOpen && !activeModalGame && (
        <a
          href={directWhatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Contactar por WhatsApp"
          title="Escríbenos por WhatsApp"
          className={`fixed right-4 z-30 inline-flex items-center gap-2 rounded-full border border-emerald-300/40 bg-[#25D366] text-slate-950 font-bold shadow-xl shadow-black/50 transition hover:scale-105 hover:bg-[#20BD5A] active:scale-95 h-12 w-12 justify-center sm:h-auto sm:w-auto sm:px-4 sm:py-3 md:right-5 ${
            totalCartCount > 0 ? 'bottom-20 md:bottom-5' : 'bottom-4 md:bottom-5'
          }`}
        >
          <MessageCircle className="h-5 w-5 shrink-0" />
          <span className="hidden text-sm sm:inline">WhatsApp</span>
        </a>
      )}

      {totalCartCount > 0 && !cartOpen && !activeModalGame && (
        <div className="fixed inset-x-3 bottom-3 z-30 md:hidden">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl border border-emerald-400/40 bg-[#107C10]/95 px-4 py-3 text-white shadow-2xl shadow-black/70 backdrop-blur-md transition active:scale-[0.99]"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/25">
                <ShoppingCart className="h-4 w-4 text-emerald-200" />
              </div>
              <div className="text-left">
                <div className="text-xs font-bold text-white">
                  {totalCartCount} {totalCartCount === 1 ? 'juego' : 'juegos'}
                  {cartSummary.discountUsd > 0 && (
                    <span className="ml-1.5 rounded bg-black/25 px-1.5 py-0.5 text-[10px] text-emerald-200">
                      -{cartSummary.discountPct}%
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-medium text-emerald-100">
                  Total {formatUsd(cartSummary.totalUsd)} USD
                  {cartSummary.remainingForMinUsd > 0 && (
                    <span className="ml-1.5 font-bold text-amber-300">
                      · Faltan {formatUsd(cartSummary.remainingForMinUsd)} mín.
                    </span>
                  )}
                </div>
              </div>
            </div>
            <span className="rounded-xl bg-black/30 px-3 py-1.5 text-xs font-bold text-white">
              Ver pedido →
            </span>
          </button>
        </div>
      )}

      {cartOpen && (
        <Suspense fallback={null}>
          <CartDrawer
            isOpen={cartOpen}
            onClose={() => setCartOpen(false)}
            items={cartItems}
            settings={effectiveSettings}
            onUpdateQuantity={handleUpdateCartQty}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
          />
        </Suspense>
      )}

      {activeModalGame && (
        <Suspense fallback={null}>
          <GameReviewsModal
            game={activeModalGame}
            settings={effectiveSettings}
            officialMeta={activeModalMeta}
            compatiblePlatforms={activeModalPlatforms}
            optimizedXs={activeModalOptimizedXs}
            reviews={activeModalReviews}
            discountPercent={
              effectiveSettings.turkeyPricing.showDiscountBadge
                ? activeModalEntry?.pricing.discountPercent ?? 0
                : 0
            }
            hasGiftGame={giftGameIds.has(activeModalGame.id)}
            minOrderUsd={activeMinOrderUsd}
            minOrderDiscountPct={activeMinOrderDiscountPct}
            cartQuantity={cartQuantityMap.get(activeModalGame.id) ?? 0}
            onAdd={handleAddToCart}
            onUpdateQuantity={handleUpdateCartQty}
            onClose={() => setSelectedReviewGame(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
