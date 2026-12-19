import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  CheckCircle2,
  Coins,
  Database,
  Edit3,
  ExternalLink,
  Flame,
  Gamepad2,
  Gift,
  LayoutGrid,
  LayoutList,
  LogOut,
  MessageSquare,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  BcvRateState,
  formatBcvUpdatedTime,
  formatBs,
} from '../../services/bcvService';
import { BinanceP2pState } from '../../services/binanceP2pService';
import { AuthState, logoutAdmin } from '../../services/authService';
import { XboxDealItem, XboxDealsState } from '../../services/xboxDealsService';
import {
  XboxLivePriceEntry,
  XboxLiveSyncState,
} from '../../services/xboxLiveSyncService';
import {
  createGame,
  deleteGame,
  resetDemoData,
  seedFirestoreCatalog,
  updateGame,
} from '../../services/catalogService';
import { deleteGameReview } from '../../services/reviewService';
import {
  Game,
  GameInput,
  GameOfficialMeta,
  GameReview,
  StoreOrder,
  StoreSettings,
} from '../../types/catalog';
import { formatLocalPrice, formatUsd } from '../../utils/formatters';
import {
  getCoverPlatformBadge,
  resolveGameCompatiblePlatforms,
} from '../../utils/platformCompatibility';
import {
  buildEnebaSearchUrl,
  buildGgDealsSearchUrl,
  GiftGameCandidate,
  ResolvedGameEntry,
} from '../../utils/pricingEngine';

const AdminSecurityPanel = lazy(() =>
  import('./AdminSecurityPanel').then((m) => ({ default: m.AdminSecurityPanel }))
);
const GameFormModal = lazy(() =>
  import('./GameFormModal').then((m) => ({ default: m.GameFormModal }))
);
const SettingsForm = lazy(() =>
  import('./SettingsForm').then((m) => ({ default: m.SettingsForm }))
);
const TurkeyPricingForm = lazy(() =>
  import('./TurkeyPricingForm').then((m) => ({ default: m.TurkeyPricingForm }))
);
const OrdersTab = lazy(() =>
  import('./OrdersTab').then((m) => ({ default: m.OrdersTab }))
);
const XboxDealsInbox = lazy(() =>
  import('./XboxDealsInbox').then((m) => ({ default: m.XboxDealsInbox }))
);
const XboxGiftDatabaseTab = lazy(() =>
  import('./XboxGiftDatabaseTab').then((m) => ({ default: m.XboxGiftDatabaseTab }))
);
const StoreHealthTab = lazy(() =>
  import('./StoreHealthTab').then((m) => ({ default: m.StoreHealthTab }))
);

type MainSection = 'catalog' | 'sales' | 'pricing' | 'config';
type CatalogSubTab = 'inventory' | 'deals' | 'giftdb';
type SalesSubTab = 'orders' | 'reviews';
type PricingSubTab = 'rates' | 'turkey';
type ConfigSubTab = 'store' | 'health' | 'security' | 'database';

type CatalogFilter = 'all' | 'auto-tr' | 'deals' | 'gift' | 'manual' | 'unavailable';
type CompatFilter = 'all' | 'xs-only' | 'one-xs' | 'x360' | 'pc';

interface AdminDashboardProps {
  authState: AuthState;
  resolvedEntries: ResolvedGameEntry[];
  rawGames: Game[];
  officialMetaMap?: Record<string, GameOfficialMeta>;
  livePrices?: Record<string, XboxLivePriceEntry>;
  orders: StoreOrder[];
  existingXboxIds: Set<string>;
  deals: XboxDealItem[];
  dealsState: XboxDealsState;
  onRefreshDeals: () => Promise<unknown>;
  reviews: GameReview[];
  settings: StoreSettings;
  rawSettings: StoreSettings;
  bcvState: BcvRateState;
  onRefreshBcv: () => Promise<unknown>;
  binanceState: BinanceP2pState;
  onRefreshBinance: () => Promise<unknown>;
  liveSyncState: XboxLiveSyncState;
  onRefreshXboxPrices: () => Promise<unknown>;
  isFirebaseConfigured?: boolean;
}

const SECTION_META: Record<MainSection, { title: string; subtitle: string }> = {
  catalog: {
    title: 'Catálogo',
    subtitle: 'Inventario publicado, ofertas Xbox Turquía y base de regalos',
  },
  sales: {
    title: 'Ventas y Clientes',
    subtitle: 'Órdenes recibidas, ganancia estimada y reseñas de compradores',
  },
  pricing: {
    title: 'Precios y Tasas',
    subtitle: 'Tasa de cambio (BCV / P2P) y motor automático de giftcards Turquía',
  },
  config: {
    title: 'Configuración',
    subtitle: 'Datos de la tienda, seguridad de acceso y respaldo del catálogo',
  },
};

export function AdminDashboard({
  authState,
  resolvedEntries,
  rawGames,
  officialMetaMap = {},
  livePrices = {},
  orders,
  existingXboxIds,
  deals,
  dealsState,
  onRefreshDeals,
  reviews,
  settings,
  rawSettings,
  bcvState,
  onRefreshBcv,
  binanceState,
  onRefreshBinance,
  liveSyncState,
  onRefreshXboxPrices,
  isFirebaseConfigured = false,
}: AdminDashboardProps) {
  const [activeSection, setActiveSection] = useState<MainSection>('catalog');
  const [catalogSubTab, setCatalogSubTab] = useState<CatalogSubTab>('inventory');
  const [salesSubTab, setSalesSubTab] = useState<SalesSubTab>('orders');
  const [pricingSubTab, setPricingSubTab] = useState<PricingSubTab>('rates');
  const [configSubTab, setConfigSubTab] = useState<ConfigSubTab>('store');

  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [reviewSearch, setReviewSearch] = useState('');
  const [reservePool, setReservePool] = useState<GiftGameCandidate[]>([]);
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>('all');
  const [compatFilter, setCompatFilter] = useState<CompatFilter>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [visibleCount, setVisibleCount] = useState(60);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void import('../../data/giftReservePool').then((mod) => {
      if (active) setReservePool(mod.XBOX_GIFT_RESERVE_POOL);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setVisibleCount(60);
  }, [search, catalogFilter, compatFilter]);

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'pendiente').length,
    [orders]
  );

  const gameLookupMap = useMemo(() => {
    const map = new Map<string, Game>();
    resolvedEntries.forEach(({ game }) => map.set(game.id, game));
    return map;
  }, [resolvedEntries]);

  const enrichedEntries = useMemo(() => {
    return resolvedEntries.map((entry) => {
      const xid = entry.game.xboxProductId?.trim().toUpperCase() ?? '';
      const officialMeta = xid ? officialMetaMap[xid] : undefined;
      const liveEntry = xid ? livePrices[xid] : undefined;
      const compatiblePlatforms = resolveGameCompatiblePlatforms(
        entry.game,
        officialMeta,
        liveEntry?.compatiblePlatforms
      );
      return {
        ...entry,
        officialMeta,
        compatiblePlatforms,
      };
    });
  }, [resolvedEntries, officialMetaMap, livePrices]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedEntries.filter(({ game, pricing, compatiblePlatforms }) => {
      if (catalogFilter === 'auto-tr' && !pricing.isAutoCalculated) return false;
      if (catalogFilter === 'deals' && pricing.discountPercent < 10) return false;
      if (catalogFilter === 'gift' && !pricing.suggestedGiftGame) return false;
      if (catalogFilter === 'manual' && pricing.isAutoCalculated) return false;
      if (catalogFilter === 'unavailable' && game.available) return false;

      if (compatFilter === 'xs-only') {
        const isXsOnly =
          compatiblePlatforms.includes('Xbox Series X|S') &&
          !compatiblePlatforms.includes('Xbox One') &&
          !compatiblePlatforms.includes('Xbox 360');
        if (!isXsOnly) return false;
      } else if (compatFilter === 'one-xs') {
        if (
          !(
            compatiblePlatforms.includes('Xbox One') &&
            compatiblePlatforms.includes('Xbox Series X|S')
          )
        ) {
          return false;
        }
      } else if (compatFilter === 'x360') {
        if (!compatiblePlatforms.includes('Xbox 360')) return false;
      } else if (compatFilter === 'pc') {
        if (!compatiblePlatforms.includes('PC')) return false;
      }

      if (q) {
        const matchesName = game.name.toLowerCase().includes(q);
        const matchesId = (game.xboxProductId ?? '').toLowerCase().includes(q);
        if (!matchesName && !matchesId) return false;
      }
      return true;
    });
  }, [enrichedEntries, search, catalogFilter, compatFilter]);

  const stats = useMemo(() => {
    const availableCount = resolvedEntries.filter((e) => e.game.available).length;
    const unavailableCount = resolvedEntries.length - availableCount;
    const autoTrCount = resolvedEntries.filter((e) => e.pricing.isAutoCalculated).length;
    const dealsCount = resolvedEntries.filter((e) => e.pricing.discountPercent >= 10).length;
    const withGiftCount = resolvedEntries.filter((e) => Boolean(e.pricing.suggestedGiftGame)).length;
    return {
      total: resolvedEntries.length,
      available: availableCount,
      unavailable: unavailableCount,
      autoTr: autoTrCount,
      autoTrPct:
        resolvedEntries.length > 0
          ? Math.round((autoTrCount / resolvedEntries.length) * 100)
          : 0,
      deals: dealsCount,
      withGift: withGiftCount,
    };
  }, [resolvedEntries]);

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    if (!q) return reviews;
    return reviews.filter((rev) => {
      const gameName = gameLookupMap.get(rev.gameId)?.name ?? rev.gameId;
      return (
        rev.author.toLowerCase().includes(q) ||
        rev.comment.toLowerCase().includes(q) ||
        gameName.toLowerCase().includes(q)
      );
    });
  }, [reviews, reviewSearch, gameLookupMap]);

  const avgReviewRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    const total = reviews.reduce((acc, r) => acc + r.rating, 0);
    return Number((total / reviews.length).toFixed(1));
  }, [reviews]);

  const giftPool: GiftGameCandidate[] = useMemo(() => {
    const catalogCandidates: GiftGameCandidate[] = resolvedEntries
      .map((e) => e.game)
      .filter((g) => g.available && g.platform === 'xbox' && g.priceTry > 0)
      .map((g) => ({
        id: g.id,
        name: g.name,
        priceTry: g.priceTry,
        msrpTry: g.msrpTry,
        refPriceUsd: g.refPriceUsd,
        coverUrl: g.coverUrl,
        available: g.available,
        platform: g.platform,
        xboxProductId: g.xboxProductId,
        fromReserve: false,
      }));
    return [...catalogCandidates, ...reservePool];
  }, [resolvedEntries, reservePool]);

  const handleSeedCloudCatalog = async () => {
    if (
      !window.confirm(
        '¿Cargar el catálogo base actualizado de juegos Xbox (345 títulos) y la configuración actual en Firebase Firestore?'
      )
    ) {
      return;
    }
    setSeedingCloud(true);
    setSeedMessage(null);
    setSeedError(null);
    try {
      const count = await seedFirestoreCatalog(rawSettings);
      setSeedMessage(`¡${count} juegos y configuración sincronizados en Firebase!`);
    } catch (err) {
      setSeedError(
        err instanceof Error ? err.message : 'No se pudo cargar el catálogo en Firebase.'
      );
    } finally {
      setSeedingCloud(false);
    }
  };

  const handleDeleteReview = async (review: GameReview) => {
    if (!window.confirm(`¿Eliminar la reseña de "${review.author}"?`)) return;
    setDeletingReviewId(review.id);
    try {
      await deleteGameReview(review.id);
    } finally {
      setDeletingReviewId(null);
    }
  };

  const handleOpenCreate = () => {
    setEditingGame(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (game: Game) => {
    setEditingGame(game);
    setModalOpen(true);
  };

  const handleSaveGame = async (data: GameInput) => {
    if (editingGame) {
      await updateGame(editingGame.id, data);
    } else {
      await createGame(data);
    }
  };

  const handleToggleAvailable = async (game: Game) => {
    await updateGame(game.id, { available: !game.available });
  };

  const handleDeleteGame = async (game: Game) => {
    if (!window.confirm(`¿Eliminar "${game.name}" del catálogo?`)) return;
    setDeletingId(game.id);
    try {
      await deleteGame(game.id);
    } finally {
      setDeletingId(null);
    }
  };

  const mainNav: {
    id: MainSection;
    label: string;
    shortLabel: string;
    icon: typeof Gamepad2;
    badge?: number;
    badgeTone?: 'amber' | 'emerald' | 'neutral';
    statusDot?: boolean;
  }[] = [
    {
      id: 'catalog',
      label: 'Catálogo',
      shortLabel: 'Catálogo',
      icon: Gamepad2,
      badge: resolvedEntries.length,
      badgeTone: 'neutral',
    },
    {
      id: 'sales',
      label: 'Ventas y Clientes',
      shortLabel: 'Ventas',
      icon: Receipt,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : orders.length,
      badgeTone: pendingOrdersCount > 0 ? 'amber' : 'neutral',
    },
    {
      id: 'pricing',
      label: 'Precios y Tasas',
      shortLabel: 'Precios',
      icon: Calculator,
      statusDot: rawSettings.turkeyPricing.enabled,
    },
    {
      id: 'config',
      label: 'Configuración',
      shortLabel: 'Config',
      icon: Settings,
    },
  ];

  const isBcvAuto = settings.rateMode === 'bcv-auto';
  const isBinanceP2p = settings.rateMode === 'binance-p2p';
  const currentHeader = SECTION_META[activeSection];
  const adminInitial = (authState.email || 'A').charAt(0).toUpperCase();
  const editingOfficialMeta = editingGame?.xboxProductId
    ? officialMetaMap[editingGame.xboxProductId.trim().toUpperCase()]
    : undefined;

  return (
    <div className="flex min-h-screen bg-[#0B0E11]">
      {/* Desktop persistent left sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#0E1319] lg:flex">
        <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-white/[0.08] px-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#107C10] to-emerald-500 text-white shadow-lg shadow-emerald-950/60">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-bold text-white">
              {settings.storeName}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isFirebaseConfigured ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span className={isFirebaseConfigured ? 'text-emerald-400' : 'text-amber-300'}>
                {isFirebaseConfigured ? 'Firebase Activo' : 'Modo Local'}
              </span>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4" aria-label="Menú principal">
          <div className="mb-2 px-2.5 text-[10px] font-bold tracking-widest text-slate-500 uppercase">
            Panel Principal
          </div>
          {mainNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`group flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                  isActive
                    ? 'bg-[#107C10] text-white shadow-md shadow-emerald-950/50'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-emerald-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      isActive
                        ? 'bg-black/25 text-white'
                        : item.badgeTone === 'amber'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/[0.06] text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
                {item.statusDot !== undefined && (
                  <span
                    title={item.statusDot ? 'Motor Turquía activo' : 'Motor Turquía desactivado'}
                    className={`h-2 w-2 rounded-full ${
                      item.statusDot
                        ? isActive
                          ? 'bg-white'
                          : 'bg-emerald-400'
                        : 'bg-slate-600'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-2.5 border-t border-white/[0.08] p-3">
          {(isBcvAuto || isBinanceP2p) && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#13181F] px-3 py-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  {isBcvAuto ? 'Tasa BCV' : 'Binance P2P'}
                </div>
                <div className="font-display text-xs font-bold text-white">
                  {formatBs(settings.exchangeRate)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void (isBcvAuto ? onRefreshBcv() : onRefreshBinance())}
                disabled={isBcvAuto ? bcvState.loading : binanceState.loading}
                aria-label="Actualizar tasa de cambio"
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    (isBcvAuto ? bcvState.loading : binanceState.loading) ? 'animate-spin' : ''
                  }`}
                />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#13181F] p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 font-display text-xs font-bold text-emerald-300">
                {adminInitial}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold text-white">
                  {authState.email || 'Administrador'}
                </div>
                <div className="text-[10px] text-slate-500">Sesión privada</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logoutAdmin()}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-500/15 hover:text-red-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Unified Sticky Workspace Header */}
        <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0E11]/90 backdrop-blur-xl">
          <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-2.5 px-3.5 sm:h-16 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#107C10] to-emerald-500 text-white shadow-md shadow-emerald-950/60 lg:hidden">
                <Gamepad2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-bold text-white sm:text-lg">
                  {currentHeader.title}
                </h1>
                <p className="hidden truncate text-[11px] text-slate-400 md:block">
                  {currentHeader.subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {(isBcvAuto || isBinanceP2p) && (
                <button
                  type="button"
                  onClick={() => void (isBcvAuto ? onRefreshBcv() : onRefreshBinance())}
                  disabled={isBcvAuto ? bcvState.loading : binanceState.loading}
                  title="Actualizar tasa de cambio"
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition sm:px-2.5 lg:hidden ${
                    isBcvAuto
                      ? 'border-sky-400/30 bg-sky-500/10 text-sky-200'
                      : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  <span className="uppercase">{isBcvAuto ? 'BCV' : 'P2P'}</span>
                  <span className="font-display text-white">
                    {settings.exchangeRate.toFixed(2)}
                  </span>
                  <RefreshCw
                    className={`h-3 w-3 ${
                      (isBcvAuto ? bcvState.loading : binanceState.loading) ? 'animate-spin' : ''
                    }`}
                  />
                </button>
              )}

              <button
                type="button"
                onClick={() => void onRefreshXboxPrices()}
                disabled={liveSyncState.loading}
                title={
                  liveSyncState.syncedAt
                    ? `Última sincronización: ${formatBcvUpdatedTime(liveSyncState.syncedAt)}`
                    : 'Sincronizar ofertas de Xbox Turquía'
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-60 sm:px-3"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${liveSyncState.loading ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">
                  {liveSyncState.loading ? 'Sincronizando...' : 'Sync Xbox'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleOpenCreate}
                aria-label="Nuevo juego"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#107C10] p-2 text-xs font-bold text-white shadow-md shadow-emerald-950/50 transition hover:bg-emerald-600 sm:px-3.5"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Nuevo Juego</span>
              </button>

              <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir tienda pública"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#13181F] p-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:bg-[#181F29] hover:text-white sm:px-3"
              >
                <span className="hidden md:inline">Tienda</span>
                <ExternalLink className="h-3.5 w-3.5 text-emerald-400" />
              </a>

              <button
                type="button"
                onClick={() => void logoutAdmin()}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-[#13181F] p-2 text-slate-300 transition hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-300 lg:hidden"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace Content (extra bottom padding on mobile for fixed bottom nav) */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-5 px-3.5 py-4 pb-24 sm:px-6 sm:py-6 lg:pb-8">
          {seedMessage && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {seedMessage}
              </span>
              <button
                type="button"
                onClick={() => setSeedMessage(null)}
                className="text-emerald-200 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {seedError && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-300">
              <span>{seedError}</span>
              <button
                type="button"
                onClick={() => setSeedError(null)}
                className="text-red-200 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {isFirebaseConfigured && resolvedEntries.length === 0 && (
            <div className="flex flex-col gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Tu base de datos Firestore está vacía
                </h2>
                <p className="mt-1 text-xs text-emerald-100/80">
                  Carga automáticamente los 345 juegos iniciales de Xbox junto con tu configuración base en 1 clic.
                </p>
              </div>
              <button
                type="button"
                disabled={seedingCloud}
                onClick={() => void handleSeedCloudCatalog()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#107C10] px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600 disabled:opacity-60"
              >
                <UploadCloud className="h-4 w-4" />
                <span>
                  {seedingCloud ? 'Cargando en Firebase...' : 'Cargar 345 juegos en Firebase'}
                </span>
              </button>
            </div>
          )}

          {/* ==================== 1. CATÁLOGO ==================== */}
          {activeSection === 'catalog' && (
            <div className="space-y-5">
              {/* Sub-navigation bar */}
              <div className="inline-flex w-full overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#13181F] p-1 sm:w-auto">
                {(
                  [
                    {
                      id: 'inventory',
                      label: 'Mi Catálogo',
                      count: resolvedEntries.length,
                      icon: Gamepad2,
                    },
                    {
                      id: 'deals',
                      label: 'Ofertas Xbox',
                      count: deals.length,
                      icon: Flame,
                    },
                    {
                      id: 'giftdb',
                      label: 'Base de Regalos',
                      count: reservePool.length,
                      icon: Gift,
                    },
                  ] as const
                ).map((sub) => {
                  const Icon = sub.icon;
                  const active = catalogSubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setCatalogSubTab(sub.id)}
                      className={`inline-flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition sm:flex-none sm:px-4 ${
                        active
                          ? 'bg-[#107C10] text-white shadow-sm shadow-emerald-950/50'
                          : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{sub.label}</span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          active ? 'bg-black/25 text-white' : 'bg-white/[0.07] text-slate-400'
                        }`}
                      >
                        {sub.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {catalogSubTab === 'deals' ? (
                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs text-slate-400">
                      Cargando ofertas Xbox...
                    </div>
                  }
                >
                  <XboxDealsInbox
                    deals={deals}
                    dealsState={dealsState}
                    onRefreshDeals={onRefreshDeals}
                    existingXboxIds={existingXboxIds}
                    rawSettings={rawSettings}
                    effectiveSettings={settings}
                    giftPool={giftPool}
                  />
                </Suspense>
              ) : catalogSubTab === 'giftdb' ? (
                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs text-slate-400">
                      Cargando base de regalos...
                    </div>
                  }
                >
                  <XboxGiftDatabaseTab
                    reserveGames={reservePool}
                    existingXboxIds={existingXboxIds}
                    rawSettings={rawSettings}
                    effectiveSettings={settings}
                  />
                </Suspense>
              ) : (
                <div className="space-y-4">
                  {/* KPI Strip */}
                  <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-3.5 sm:p-4">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>Catálogo total</span>
                        <Gamepad2 className="h-4 w-4 text-emerald-400" />
                      </div>
                      <div className="mt-1.5 font-display text-xl font-bold text-white sm:text-2xl">
                        {stats.total}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px]">
                        <span className="font-semibold text-emerald-400">
                          {stats.available} activos
                        </span>
                        {stats.unavailable > 0 && (
                          <span className="text-red-300">· {stats.unavailable} agotados</span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-3.5 sm:p-4">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>Precio Auto TR</span>
                        <Calculator className="h-4 w-4 text-sky-400" />
                      </div>
                      <div className="mt-1.5 font-display text-xl font-bold text-white sm:text-2xl">
                        {stats.autoTr}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {stats.autoTrPct}% sync · {stats.deals} ofertas
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setCatalogSubTab('giftdb')}
                      className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-3.5 text-left transition hover:border-amber-400/35 sm:p-4"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>Con regalo</span>
                        <Gift className="h-4 w-4 text-amber-400" />
                      </div>
                      <div className="mt-1.5 font-display text-xl font-bold text-amber-300 sm:text-2xl">
                        {stats.withGift}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {reservePool.length} en reserva →
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection('sales');
                        setSalesSubTab('orders');
                      }}
                      className={`rounded-2xl border p-3.5 text-left transition sm:p-4 ${
                        pendingOrdersCount > 0
                          ? 'border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/15'
                          : 'border-white/[0.08] bg-[#13181F] hover:border-emerald-500/30'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-slate-300">
                        <span>Pendientes</span>
                        <Receipt
                          className={`h-4 w-4 ${
                            pendingOrdersCount > 0 ? 'text-amber-300' : 'text-emerald-400'
                          }`}
                        />
                      </div>
                      <div
                        className={`mt-1.5 font-display text-xl font-bold sm:text-2xl ${
                          pendingOrdersCount > 0 ? 'text-amber-300' : 'text-white'
                        }`}
                      >
                        {pendingOrdersCount}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {orders.length} órdenes →
                      </div>
                    </button>
                  </div>

                  {/* Toolbar */}
                  <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#13181F] p-3.5 sm:p-4">
                    <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="relative flex-1 lg:max-w-md">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="search"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Buscar título o Xbox Store ID..."
                          className="w-full rounded-xl border border-white/10 bg-[#0B0E11] py-2.5 pr-3 pl-10 text-xs text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none sm:text-sm"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={compatFilter}
                          onChange={(e) => setCompatFilter(e.target.value as CompatFilter)}
                          aria-label="Filtrar por plataforma compatible"
                          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0B0E11] px-3 py-2 text-xs font-semibold text-slate-200 focus:border-emerald-500/60 focus:outline-none sm:flex-none"
                        >
                          <option value="all">Todas las plataformas</option>
                          <option value="xs-only">Solo Xbox Series X|S</option>
                          <option value="one-xs">Xbox One + Series X|S</option>
                          <option value="x360">Xbox 360 (Retrocompatible)</option>
                          <option value="pc">Incluye PC (Play Anywhere)</option>
                        </select>

                        <div className="inline-flex shrink-0 rounded-xl border border-white/10 bg-[#0B0E11] p-1">
                          <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            aria-label="Vista en lista"
                            title="Vista en lista"
                            className={`rounded-lg p-1.5 transition ${
                              viewMode === 'list'
                                ? 'bg-[#107C10] text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            <LayoutList className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            aria-label="Vista en cuadrícula"
                            title="Vista en tarjetas"
                            className={`rounded-lg p-1.5 transition ${
                              viewMode === 'grid'
                                ? 'bg-[#107C10] text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            <LayoutGrid className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                      <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                        {(
                          [
                            { id: 'all', label: 'Todos' },
                            { id: 'auto-tr', label: 'Auto TR' },
                            { id: 'deals', label: 'En oferta' },
                            { id: 'gift', label: 'Con regalo' },
                            { id: 'manual', label: 'Manual' },
                            { id: 'unavailable', label: 'Agotados' },
                          ] as { id: CatalogFilter; label: string }[]
                        ).map((pill) => (
                          <button
                            key={pill.id}
                            type="button"
                            onClick={() => setCatalogFilter(pill.id)}
                            className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                              catalogFilter === pill.id
                                ? 'border-emerald-400/50 bg-[#107C10] text-white'
                                : 'border-white/10 bg-[#0B0E11] text-slate-300 hover:border-white/20 hover:text-white'
                            }`}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>

                      <span className="text-[11px] font-medium text-slate-400">
                        <strong className="text-slate-200">
                          {Math.min(visibleCount, filteredEntries.length)}
                        </strong>{' '}
                        de <strong className="text-slate-200">{filteredEntries.length}</strong> juegos
                      </span>
                    </div>
                  </div>

                  {/* Inventory List / Grid */}
                  {filteredEntries.length === 0 ? (
                    <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-12 text-center">
                      <p className="text-sm font-medium text-slate-300">
                        No hay juegos que coincidan con los filtros seleccionados.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setCatalogFilter('all');
                          setCompatFilter('all');
                        }}
                        className="mt-3 rounded-xl border border-white/10 bg-[#0B0E11] px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-white/10"
                      >
                        Limpiar filtros
                      </button>
                    </div>
                  ) : viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {filteredEntries
                        .slice(0, visibleCount)
                        .map(({ game, resolvedGame, pricing, compatiblePlatforms }) => {
                          const coverBadge = getCoverPlatformBadge(compatiblePlatforms);
                          return (
                            <article
                              key={game.id}
                              className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#13181F] transition hover:border-emerald-500/35"
                            >
                              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0B0E11]">
                                <img
                                  src={game.coverUrl}
                                  alt={game.name}
                                  loading="lazy"
                                  className={`h-full w-full object-cover ${
                                    !game.available ? 'opacity-45 grayscale' : ''
                                  }`}
                                />
                                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#13181F] to-transparent" />
                                <span
                                  title={coverBadge.tooltip}
                                  className={`absolute top-2 left-2 rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase backdrop-blur-sm ${coverBadge.badgeClass}`}
                                >
                                  {coverBadge.label}
                                </span>
                                {pricing.discountPercent >= 10 && (
                                  <span className="absolute top-2 right-2 rounded-lg bg-[#107C10] px-2 py-0.5 text-[10px] font-extrabold text-white">
                                    -{pricing.discountPercent}%
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                                <div className="space-y-1.5">
                                  <h3 className="line-clamp-2 font-display text-sm font-bold text-white">
                                    {game.name}
                                  </h3>
                                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                    {pricing.isAutoCalculated ? (
                                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono font-semibold text-amber-300">
                                        {game.priceTry.toFixed(2)} ₺
                                      </span>
                                    ) : (
                                      <span className="rounded bg-white/10 px-1.5 py-0.5 font-semibold text-slate-300">
                                        Manual
                                      </span>
                                    )}
                                    {game.featured && (
                                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-300">
                                        <Sparkles className="h-2.5 w-2.5" />
                                        Top
                                      </span>
                                    )}
                                    {pricing.suggestedGiftGame && (
                                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-200">
                                        <Gift className="h-2.5 w-2.5" />
                                        Regalo
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="space-y-2.5">
                                  <div className="flex items-end justify-between rounded-xl border border-white/[0.06] bg-[#0B0E11] px-3 py-2">
                                    <div>
                                      <div className="font-display text-base font-bold text-white">
                                        {formatUsd(resolvedGame.priceUsd)}
                                      </div>
                                      <div className="text-[11px] font-semibold text-emerald-400">
                                        {formatLocalPrice(resolvedGame.priceUsd, settings)}
                                      </div>
                                    </div>
                                    {pricing.isAutoCalculated && (
                                      <div className="text-right text-[11px]">
                                        <div className="text-slate-400">
                                          Costo {formatUsd(pricing.baseCostUsd)}
                                        </div>
                                        <div className="font-bold text-emerald-300">
                                          +{formatUsd(pricing.appliedMarginUsd)}
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleAvailable(game)}
                                      className={`flex-1 rounded-xl border py-1.5 text-[11px] font-bold transition ${
                                        game.available
                                          ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                          : 'border-red-500/30 bg-red-500/15 text-red-300 hover:bg-red-500/25'
                                      }`}
                                    >
                                      {game.available ? 'Disponible' : 'Agotado'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEdit(game)}
                                      aria-label={`Editar ${game.name}`}
                                      className="rounded-xl border border-white/10 bg-[#181F29] p-2 text-slate-200 transition hover:bg-white/10"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingId === game.id}
                                      onClick={() => void handleDeleteGame(game)}
                                      aria-label={`Eliminar ${game.name}`}
                                      className="rounded-xl border border-white/10 bg-[#181F29] p-2 text-red-300 transition hover:border-red-500/40 hover:bg-red-500/15 disabled:opacity-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#13181F]">
                      <div className="hidden border-b border-white/[0.08] bg-[#0F141B] px-4 py-2.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase xl:grid xl:grid-cols-[minmax(0,1fr)_165px_230px_250px] xl:gap-4">
                        <div>Juego y compatibilidad</div>
                        <div>Precio venta</div>
                        <div>Costo TR y margen</div>
                        <div className="text-right">Estado y acciones</div>
                      </div>

                      <div className="divide-y divide-white/[0.06]">
                        {filteredEntries
                          .slice(0, visibleCount)
                          .map(({ game, resolvedGame, pricing, compatiblePlatforms }) => {
                            const coverBadge = getCoverPlatformBadge(compatiblePlatforms);
                            return (
                              <div
                                key={game.id}
                                className="grid gap-3 p-3.5 transition hover:bg-white/[0.025] sm:p-4 xl:grid-cols-[minmax(0,1fr)_165px_230px_250px] xl:items-center xl:gap-4"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <img
                                    src={game.coverUrl}
                                    alt={game.name}
                                    loading="lazy"
                                    className={`h-16 w-12 shrink-0 rounded-lg bg-[#0B0E11] object-cover ${
                                      !game.available ? 'opacity-50 grayscale' : ''
                                    }`}
                                  />
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span
                                        title={coverBadge.tooltip}
                                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${coverBadge.badgeClass}`}
                                      >
                                        {coverBadge.label}
                                      </span>
                                      {pricing.isAutoCalculated ? (
                                        <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                                          {game.priceTry.toFixed(2)} ₺
                                          {pricing.discountPercent >= 10
                                            ? ` (-${pricing.discountPercent}%)`
                                            : ''}
                                        </span>
                                      ) : (
                                        <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                                          Manual
                                        </span>
                                      )}
                                      {game.featured && (
                                        <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                          <Sparkles className="h-2.5 w-2.5" />
                                          Top
                                        </span>
                                      )}
                                    </div>

                                    <h3 className="truncate font-display text-sm font-bold text-white">
                                      {game.name}
                                    </h3>

                                    {pricing.suggestedGiftGame && (
                                      <div className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                        <Gift className="h-3 w-3 shrink-0 text-amber-300" />
                                        <span className="truncate">
                                          Regalo: {pricing.suggestedGiftGame.name} (
                                          {pricing.suggestedGiftGame.priceTry.toFixed(2)} ₺)
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-baseline justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#0B0E11]/70 px-3 py-2 xl:block xl:border-0 xl:bg-transparent xl:p-0">
                                  <div className="font-display text-base font-bold text-white">
                                    {formatUsd(resolvedGame.priceUsd)}{' '}
                                    <span className="text-[10px] font-semibold text-slate-400">
                                      USD
                                    </span>
                                  </div>
                                  <div className="text-xs font-semibold text-emerald-400">
                                    {formatLocalPrice(resolvedGame.priceUsd, settings)}
                                  </div>
                                  {game.refPriceUsd > 0 && (
                                    <div className="hidden text-[11px] text-sky-300/85 xl:block">
                                      Ref. USA: {formatUsd(game.refPriceUsd)}
                                    </div>
                                  )}
                                </div>

                                <div className="text-xs">
                                  {pricing.isAutoCalculated ? (
                                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-white/[0.06] bg-[#0B0E11]/70 px-3 py-2 xl:block xl:space-y-0.5 xl:border-0 xl:bg-transparent xl:p-0">
                                      <div className="text-slate-300">
                                        Costo:{' '}
                                        <strong className="text-white">
                                          {formatUsd(pricing.baseCostUsd)}
                                        </strong>{' '}
                                        <span className="text-[11px] text-slate-400">
                                          ({pricing.giftcardPack.summaryLabel})
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2 text-[11px]">
                                        <span className="font-bold text-emerald-300">
                                          Ganancia +{formatUsd(pricing.appliedMarginUsd)}
                                        </span>
                                        {pricing.giftcardPack.leftoverTry > 0 && (
                                          <span className="text-slate-500">
                                            · Sobr. {pricing.giftcardPack.leftoverTry.toFixed(0)} ₺
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-slate-500">
                                      Precio fijo manual
                                      {game.refPriceUsd > 0
                                        ? ` · USA ${formatUsd(game.refPriceUsd)}`
                                        : ''}
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-1.5 xl:justify-end">
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleAvailable(game)}
                                    className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                                      game.available
                                        ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                        : 'border-red-500/30 bg-red-500/15 text-red-300 hover:bg-red-500/25'
                                    }`}
                                  >
                                    {game.available ? 'Disponible' : 'Agotado'}
                                  </button>

                                  <div className="flex items-center gap-1.5">
                                    <a
                                      href={buildGgDealsSearchUrl(game.name)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Comparar en GG.deals"
                                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0B0E11] px-2 py-1.5 text-[10px] font-semibold text-sky-300 transition hover:border-sky-400/40 hover:bg-sky-500/10"
                                    >
                                      <span>GG</span>
                                      <ExternalLink className="h-3 w-3" />
                                    </a>

                                    <a
                                      href={buildEnebaSearchUrl(game.name)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Comparar en Eneba"
                                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0B0E11] px-2 py-1.5 text-[10px] font-semibold text-purple-300 transition hover:border-purple-400/40 hover:bg-purple-500/10"
                                    >
                                      <span>EN</span>
                                      <ExternalLink className="h-3 w-3" />
                                    </a>

                                    <button
                                      type="button"
                                      onClick={() => handleOpenEdit(game)}
                                      aria-label={`Editar ${game.name}`}
                                      title="Editar juego"
                                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#181F29] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                      <span className="sm:hidden xl:inline">Editar</span>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={deletingId === game.id}
                                      onClick={() => void handleDeleteGame(game)}
                                      aria-label={`Eliminar ${game.name}`}
                                      title="Eliminar juego"
                                      className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-[#181F29] p-1.5 text-red-300 transition hover:border-red-500/40 hover:bg-red-500/15 disabled:opacity-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {filteredEntries.length > visibleCount && (
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((prev) => prev + 60)}
                        className="rounded-xl bg-[#107C10] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600"
                      >
                        Mostrar 60 más ({filteredEntries.length - visibleCount} restantes)
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibleCount(filteredEntries.length)}
                        className="rounded-xl border border-white/10 bg-[#13181F] px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
                      >
                        Ver todos ({filteredEntries.length})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==================== 2. VENTAS Y CLIENTES ==================== */}
          {activeSection === 'sales' && (
            <div className="space-y-5">
              <div className="inline-flex w-full rounded-2xl border border-white/[0.08] bg-[#13181F] p-1 sm:w-auto">
                <button
                  type="button"
                  onClick={() => setSalesSubTab('orders')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition sm:flex-none ${
                    salesSubTab === 'orders'
                      ? 'bg-[#107C10] text-white shadow-sm shadow-emerald-950/50'
                      : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <Receipt className="h-3.5 w-3.5" />
                  <span>Órdenes</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      salesSubTab === 'orders'
                        ? 'bg-black/25 text-white'
                        : pendingOrdersCount > 0
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-white/[0.07] text-slate-400'
                    }`}
                  >
                    {pendingOrdersCount > 0 ? `${pendingOrdersCount} pend.` : orders.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSalesSubTab('reviews')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition sm:flex-none ${
                    salesSubTab === 'reviews'
                      ? 'bg-[#107C10] text-white shadow-sm shadow-emerald-950/50'
                      : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Reseñas</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      salesSubTab === 'reviews'
                        ? 'bg-black/25 text-white'
                        : 'bg-white/[0.07] text-slate-400'
                    }`}
                  >
                    {reviews.length}
                  </span>
                </button>
              </div>

              {salesSubTab === 'orders' ? (
                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs text-slate-400">
                      Cargando órdenes y estadísticas...
                    </div>
                  }
                >
                  <OrdersTab
                    orders={orders}
                    games={rawGames}
                    settings={settings}
                    reservePool={reservePool}
                  />
                </Suspense>
              ) : (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-4">
                      <div className="text-xs text-slate-400">Reseñas totales</div>
                      <div className="mt-1 font-display text-2xl font-bold text-white">
                        {reviews.length}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-4">
                      <div className="text-xs text-slate-400">Promedio de clientes</div>
                      <div className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-amber-300">
                        <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                        <span>{avgReviewRating > 0 ? `${avgReviewRating} / 5` : '—'}</span>
                      </div>
                    </div>
                    <div className="flex items-center rounded-2xl border border-white/[0.08] bg-[#13181F] p-4">
                      <div className="relative w-full">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="search"
                          value={reviewSearch}
                          onChange={(e) => setReviewSearch(e.target.value)}
                          placeholder="Buscar autor, juego o texto..."
                          className="w-full rounded-xl border border-white/10 bg-[#0B0E11] py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#13181F]">
                    {filteredReviews.length === 0 ? (
                      <div className="p-12 text-center text-sm text-slate-400">
                        {reviews.length === 0
                          ? 'Aún no hay reseñas de compradores publicadas.'
                          : 'No hay reseñas que coincidan con tu búsqueda.'}
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.06]">
                        {filteredReviews.map((rev) => {
                          const targetGame = gameLookupMap.get(rev.gameId);
                          return (
                            <div
                              key={rev.id}
                              className="flex flex-col gap-3 p-4 transition hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="flex min-w-0 items-start gap-3">
                                {targetGame?.coverUrl && (
                                  <img
                                    src={targetGame.coverUrl}
                                    alt={targetGame.name}
                                    className="h-12 w-9 shrink-0 rounded-lg bg-[#0B0E11] object-cover"
                                  />
                                )}
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-display text-sm font-bold text-white">
                                      {rev.author}
                                    </span>
                                    <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                      <span>{rev.rating}/5</span>
                                    </span>
                                    <span className="truncate text-xs font-medium text-emerald-400">
                                      {targetGame?.name ?? rev.gameId}
                                    </span>
                                  </div>
                                  <p className="text-xs leading-relaxed text-slate-300">
                                    {rev.comment}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={deletingReviewId === rev.id}
                                onClick={() => void handleDeleteReview(rev)}
                                className="inline-flex shrink-0 items-center gap-1.5 self-end rounded-xl border border-white/10 bg-[#181F29] px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:border-red-500/40 hover:bg-red-500/15 disabled:opacity-50 sm:self-center"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== 3. PRECIOS Y TASAS ==================== */}
          {activeSection === 'pricing' && (
            <div className="space-y-5">
              <div className="inline-flex w-full rounded-2xl border border-white/[0.08] bg-[#13181F] p-1 sm:w-auto">
                <button
                  type="button"
                  onClick={() => setPricingSubTab('rates')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition sm:flex-none ${
                    pricingSubTab === 'rates'
                      ? 'bg-[#107C10] text-white shadow-sm shadow-emerald-950/50'
                      : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <Coins className="h-3.5 w-3.5" />
                  <span>Tasa de Cambio</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPricingSubTab('turkey')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition sm:flex-none ${
                    pricingSubTab === 'turkey'
                      ? 'bg-[#107C10] text-white shadow-sm shadow-emerald-950/50'
                      : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>Motor Turquía (TRY)</span>
                </button>
              </div>

              {pricingSubTab === 'rates' ? (
                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs text-slate-400">
                      Cargando configuración de tasas...
                    </div>
                  }
                >
                  <SettingsForm
                    section="rates"
                    settings={rawSettings}
                    bcvState={bcvState}
                    onRefreshBcv={onRefreshBcv}
                    binanceState={binanceState}
                    onRefreshBinance={onRefreshBinance}
                  />
                </Suspense>
              ) : (
                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs text-slate-400">
                      Cargando motor de precios...
                    </div>
                  }
                >
                  <TurkeyPricingForm
                    settings={rawSettings}
                    effectiveSettings={settings}
                    liveSyncState={liveSyncState}
                    onRefreshXboxPrices={onRefreshXboxPrices}
                    giftPool={giftPool}
                  />
                </Suspense>
              )}
            </div>
          )}

          {/* ==================== 4. CONFIGURACIÓN ==================== */}
          {activeSection === 'config' && (
            <div className="space-y-5">
              <div className="inline-flex w-full overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#13181F] p-1 sm:w-auto">
                {(
                  [
                    { id: 'store', label: 'Datos de Tienda', icon: Store },
                    { id: 'health', label: 'Salud y Motor', icon: Activity },
                    { id: 'security', label: 'Seguridad', icon: ShieldCheck },
                    { id: 'database', label: 'Base de Datos', icon: Database },
                  ] as const
                ).map((sub) => {
                  const Icon = sub.icon;
                  const active = configSubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setConfigSubTab(sub.id)}
                      className={`inline-flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition sm:flex-none sm:px-4 ${
                        active
                          ? 'bg-[#107C10] text-white shadow-sm shadow-emerald-950/50'
                          : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>

              {configSubTab === 'store' ? (
                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs text-slate-400">
                      Cargando datos de la tienda...
                    </div>
                  }
                >
                  <SettingsForm
                    section="store"
                    settings={rawSettings}
                    bcvState={bcvState}
                    onRefreshBcv={onRefreshBcv}
                    binanceState={binanceState}
                    onRefreshBinance={onRefreshBinance}
                  />
                </Suspense>
              ) : configSubTab === 'health' ? (
                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs text-slate-400">
                      Cargando motor de verificación...
                    </div>
                  }
                >
                  <StoreHealthTab
                    rawGames={rawGames}
                    existingXboxIds={existingXboxIds}
                    rawSettings={rawSettings}
                    effectiveSettings={settings}
                    isFirebaseConfigured={isFirebaseConfigured}
                  />
                </Suspense>
              ) : configSubTab === 'security' ? (
                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs text-slate-400">
                      Cargando seguridad...
                    </div>
                  }
                >
                  <AdminSecurityPanel
                    authState={authState}
                    isFirebaseConfigured={isFirebaseConfigured}
                  />
                </Suspense>
              ) : (
                <div className="max-w-3xl space-y-4">
                  <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Database className="h-5 w-5 text-sky-400" />
                          <h2 className="font-display text-lg font-bold text-white">
                            Sincronización y Respaldo del Catálogo
                          </h2>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          {isFirebaseConfigured
                            ? 'Tu tienda está conectada a Firebase Firestore en tiempo real.'
                            : 'Estás usando almacenamiento local (Modo Demo).'}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          isFirebaseConfigured
                            ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {isFirebaseConfigured ? 'Firebase Activo' : 'Modo Local'}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-white/[0.06] bg-[#0B0E11] p-3">
                        <div className="text-[11px] text-slate-400">Juegos publicados</div>
                        <div className="mt-0.5 font-display text-xl font-bold text-white">
                          {resolvedEntries.length}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/[0.06] bg-[#0B0E11] p-3">
                        <div className="text-[11px] text-slate-400">Reserva regalos</div>
                        <div className="mt-0.5 font-display text-xl font-bold text-amber-300">
                          {reservePool.length}
                        </div>
                      </div>
                      <div className="col-span-2 rounded-xl border border-white/[0.06] bg-[#0B0E11] p-3 sm:col-span-1">
                        <div className="text-[11px] text-slate-400">Órdenes guardadas</div>
                        <div className="mt-0.5 font-display text-xl font-bold text-emerald-400">
                          {orders.length}
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-4">
                      {isFirebaseConfigured ? (
                        <button
                          type="button"
                          disabled={seedingCloud}
                          onClick={() => void handleSeedCloudCatalog()}
                          className="inline-flex items-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-4 py-2.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/25 disabled:opacity-60"
                        >
                          <UploadCloud className="h-4 w-4" />
                          <span>
                            {seedingCloud
                              ? 'Cargando catálogo base...'
                              : 'Cargar / actualizar catálogo base en Firebase'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm('¿Restaurar los juegos y configuración demo iniciales?')
                            ) {
                              resetDemoData();
                            }
                          }}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0E11] px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/10"
                        >
                          <RefreshCw className="h-4 w-4" />
                          <span>Restaurar datos demo iniciales</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar (4 main items, zero horizontal scroll) */}
      <nav
        aria-label="Navegación móvil administrador"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0E1319]/95 px-2 py-1.5 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {mainNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const showPendingDot = item.id === 'sales' && pendingOrdersCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                  isActive
                    ? 'bg-[#107C10]/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {showPendingDot && (
                    <span className="absolute -top-1 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-extrabold text-slate-950">
                      {pendingOrdersCount}
                    </span>
                  )}
                </div>
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {modalOpen && (
        <Suspense fallback={null}>
          <GameFormModal
            initialGame={editingGame}
            initialOfficialMeta={editingOfficialMeta}
            settings={settings}
            giftPool={giftPool}
            onClose={() => setModalOpen(false)}
            onSubmit={handleSaveGame}
          />
        </Suspense>
      )}
    </div>
  );
}
