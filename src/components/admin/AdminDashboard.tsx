import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Edit3,
  ExternalLink,
  Flame,
  Gamepad2,
  Gift,
  LogOut,
  MessageSquare,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { BcvRateState, formatBcvUpdatedTime } from '../../services/bcvService';
import { BinanceP2pState } from '../../services/binanceP2pService';
import { AuthState, logoutAdmin } from '../../services/authService';
import { XboxDealItem, XboxDealsState } from '../../services/xboxDealsService';
import { XboxLiveSyncState } from '../../services/xboxLiveSyncService';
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
  GameReview,
  PLATFORM_META,
  StoreOrder,
  StoreSettings,
} from '../../types/catalog';
import { formatLocalPrice, formatUsd } from '../../utils/formatters';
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

interface AdminDashboardProps {
  authState: AuthState;
  resolvedEntries: ResolvedGameEntry[];
  rawGames: Game[];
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

export function AdminDashboard({
  authState,
  resolvedEntries,
  rawGames,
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
  const [activeTab, setActiveTab] = useState<
    'games' | 'orders' | 'giftdb' | 'deals' | 'reviews' | 'turkey' | 'settings' | 'security'
  >('games');
  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'pendiente').length,
    [orders]
  );
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [reservePool, setReservePool] = useState<GiftGameCandidate[]>([]);

  useEffect(() => {
    let active = true;
    void import('../../data/giftReservePool').then((mod) => {
      if (active) setReservePool(mod.XBOX_GIFT_RESERVE_POOL);
    });
    return () => {
      active = false;
    };
  }, []);
  const [seedingCloud, setSeedingCloud] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);

  const handleSeedCloudCatalog = async () => {
    if (
      !window.confirm(
        `¿Cargar los ${338} juegos iniciales de Xbox y la configuración actual en Firebase Firestore?`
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

  const gameNameMap = useMemo(() => {
    const map = new Map<string, string>();
    resolvedEntries.forEach(({ game }) => map.set(game.id, game.name));
    return map;
  }, [resolvedEntries]);

  const handleDeleteReview = async (review: GameReview) => {
    if (!window.confirm(`¿Eliminar la reseña de "${review.author}"?`)) return;
    setDeletingReviewId(review.id);
    try {
      await deleteGameReview(review.id);
    } finally {
      setDeletingReviewId(null);
    }
  };
  const [search, setSearch] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<
    'all' | 'auto-tr' | 'deals' | 'gift' | 'manual'
  >('all');
  const [visibleCount, setVisibleCount] = useState(60);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    setVisibleCount(60);
  }, [search, catalogFilter]);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resolvedEntries.filter(({ game, pricing }) => {
      if (catalogFilter === 'auto-tr' && !pricing.isAutoCalculated) return false;
      if (catalogFilter === 'deals' && pricing.discountPercent < 10) return false;
      if (catalogFilter === 'gift' && !pricing.suggestedGiftGame) return false;
      if (catalogFilter === 'manual' && pricing.isAutoCalculated) return false;
      if (q && !game.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [resolvedEntries, search, catalogFilter]);

  const stats = useMemo(() => {
    const availableCount = resolvedEntries.filter((e) => e.game.available).length;
    const autoTrCount = resolvedEntries.filter((e) => e.pricing.isAutoCalculated).length;
    const withGiftCount = resolvedEntries.filter((e) => Boolean(e.pricing.suggestedGiftGame)).length;
    return {
      total: resolvedEntries.length,
      available: availableCount,
      autoTr: autoTrCount,
      withGift: withGiftCount,
    };
  }, [resolvedEntries]);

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

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#13181F] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
              Panel de Administración
            </h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isFirebaseConfigured
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
              }`}
            >
              {isFirebaseConfigured ? 'Firebase Conectado' : 'Modo Demo Local'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Sesión iniciada como <span className="font-medium text-slate-200">{authState.email}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void onRefreshXboxPrices()}
            disabled={liveSyncState.loading}
            title={
              liveSyncState.syncedAt
                ? `Última sincronización: ${formatBcvUpdatedTime(liveSyncState.syncedAt)}`
                : 'Sincronizar ofertas de Xbox Turquía'
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${liveSyncState.loading ? 'animate-spin' : ''}`}
            />
            <span>
              {liveSyncState.loading ? 'Sincronizando Xbox...' : 'Sincronizar Xbox ahora'}
            </span>
          </button>

          {isFirebaseConfigured ? (
            <button
              type="button"
              disabled={seedingCloud}
              onClick={() => void handleSeedCloudCatalog()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-60"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              <span>
                {seedingCloud ? 'Cargando en Firebase...' : 'Cargar catálogo base en Firebase'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('¿Restaurar los juegos y configuración demo iniciales?')) {
                  resetDemoData();
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0E11] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Restaurar demo</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void logoutAdmin()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#181F29] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>

      {seedMessage && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300">
          {seedMessage}
        </div>
      )}

      {seedError && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-300">
          {seedError}
        </div>
      )}

      {isFirebaseConfigured && resolvedEntries.length === 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Tu base de datos Firestore está vacía
            </h2>
            <p className="mt-1 text-xs text-emerald-100/80">
              Carga automáticamente los 338 juegos iniciales de Xbox (Series X|S, One &amp; 360) junto con tu configuración base en 1 clic.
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
              {seedingCloud ? 'Cargando en Firebase...' : 'Cargar 338 juegos en Firebase'}
            </span>
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('games')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
            activeTab === 'games'
              ? 'border-emerald-500/50 bg-[#107C10] text-white shadow-lg shadow-emerald-950/50'
              : 'border-white/10 bg-[#13181F] text-slate-300 hover:bg-[#181F29] hover:text-white'
          }`}
        >
          <Gamepad2 className="h-4 w-4" />
          <span>Juegos del Catálogo ({resolvedEntries.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
            activeTab === 'orders'
              ? 'border-emerald-500/50 bg-[#107C10] text-white shadow-lg shadow-emerald-950/50'
              : 'border-white/10 bg-[#13181F] text-slate-300 hover:bg-[#181F29] hover:text-white'
          }`}
        >
          <Receipt className="h-4 w-4" />
          <span>Órdenes ({orders.length})</span>
          {pendingOrdersCount > 0 && (
            <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
              {pendingOrdersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('giftdb')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
            activeTab === 'giftdb'
              ? 'border-amber-400/60 bg-amber-500 text-slate-950 shadow-lg shadow-amber-950/40'
              : 'border-white/10 bg-[#13181F] text-slate-300 hover:bg-[#181F29] hover:text-white'
          }`}
        >
          <Gift className="h-4 w-4" />
          <span>Base de Regalos ({reservePool.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('deals')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
            activeTab === 'deals'
              ? 'border-emerald-500/50 bg-[#107C10] text-white shadow-lg shadow-emerald-950/50'
              : 'border-white/10 bg-[#13181F] text-slate-300 hover:bg-[#181F29] hover:text-white'
          }`}
        >
          <Flame className="h-4 w-4" />
          <span>Ofertas Xbox ({deals.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reviews')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
            activeTab === 'reviews'
              ? 'border-emerald-500/50 bg-[#107C10] text-white shadow-lg shadow-emerald-950/50'
              : 'border-white/10 bg-[#13181F] text-slate-300 hover:bg-[#181F29] hover:text-white'
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          <span>Reseñas ({reviews.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('turkey')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
            activeTab === 'turkey'
              ? 'border-emerald-500/50 bg-[#107C10] text-white shadow-lg shadow-emerald-950/50'
              : 'border-white/10 bg-[#13181F] text-slate-300 hover:bg-[#181F29] hover:text-white'
          }`}
        >
          <Calculator className="h-4 w-4" />
          <span>Motor Precios Turquía (TRY)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
            activeTab === 'settings'
              ? 'border-emerald-500/50 bg-[#107C10] text-white shadow-lg shadow-emerald-950/50'
              : 'border-white/10 bg-[#13181F] text-slate-300 hover:bg-[#181F29] hover:text-white'
          }`}
        >
          <Settings className="h-4 w-4" />
          <span>Configuración y Tasa de Cambio</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
            activeTab === 'security'
              ? 'border-emerald-500/50 bg-[#107C10] text-white shadow-lg shadow-emerald-950/50'
              : 'border-white/10 bg-[#13181F] text-slate-300 hover:bg-[#181F29] hover:text-white'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          <span>Seguridad</span>
        </button>
      </div>

      {activeTab === 'orders' ? (
        <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Cargando órdenes y estadísticas...</div>}>
          <OrdersTab
            orders={orders}
            games={rawGames}
            settings={settings}
            reservePool={reservePool}
          />
        </Suspense>
      ) : activeTab === 'settings' ? (
        <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Cargando configuración...</div>}>
          <SettingsForm
            settings={rawSettings}
            bcvState={bcvState}
            onRefreshBcv={onRefreshBcv}
            binanceState={binanceState}
            onRefreshBinance={onRefreshBinance}
          />
        </Suspense>
      ) : activeTab === 'security' ? (
        <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Cargando seguridad...</div>}>
          <AdminSecurityPanel
            authState={authState}
            isFirebaseConfigured={isFirebaseConfigured}
          />
        </Suspense>
      ) : activeTab === 'giftdb' ? (
        <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Cargando base de regalos...</div>}>
          <XboxGiftDatabaseTab
            reserveGames={reservePool}
            existingXboxIds={existingXboxIds}
            rawSettings={rawSettings}
            effectiveSettings={settings}
          />
        </Suspense>
      ) : activeTab === 'deals' ? (
        <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Cargando ofertas Xbox...</div>}>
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
      ) : activeTab === 'reviews' ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#13181F] p-5">
            <h2 className="font-display text-lg font-bold text-white">
              Reseñas de Compradores ({reviews.length})
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Moderación de reseñas publicadas en la tienda. Las calificaciones generales oficiales provienen directamente de Xbox Store.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#13181F]">
            {reviews.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Aún no hay reseñas de compradores publicadas.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-white">
                          {rev.author}
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          <span>{rev.rating}/5</span>
                        </span>
                        <span className="text-xs font-medium text-emerald-400">
                          {gameNameMap.get(rev.gameId) ?? rev.gameId}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{rev.comment}</p>
                    </div>

                    <button
                      type="button"
                      disabled={deletingReviewId === rev.id}
                      onClick={() => void handleDeleteReview(rev)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-[#181F29] px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:border-red-500/40 hover:bg-red-500/15 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'turkey' ? (
        <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Cargando motor de precios...</div>}>
          <TurkeyPricingForm
            settings={rawSettings}
            effectiveSettings={settings}
            liveSyncState={liveSyncState}
            onRefreshXboxPrices={onRefreshXboxPrices}
            giftPool={giftPool}
          />
        </Suspense>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-[#13181F] p-4">
              <div className="text-xs text-slate-400">Total juegos</div>
              <div className="mt-1 font-display text-2xl font-bold text-white">{stats.total}</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#13181F] p-4">
              <div className="text-xs text-slate-400">Disponibles</div>
              <div className="mt-1 font-display text-2xl font-bold text-emerald-400">
                {stats.available}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#13181F] p-4">
              <div className="text-xs text-slate-400">Precio Auto Turquía</div>
              <div className="mt-1 font-display text-2xl font-bold text-amber-300">
                {stats.autoTr}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#13181F] p-4">
              <div className="text-xs text-slate-400">Con regalo sugerido</div>
              <div className="mt-1 font-display text-2xl font-bold text-amber-300">
                {stats.withGift}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap gap-2.5">
              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filtrar juego Xbox por nombre..."
                  className="w-full rounded-xl border border-white/10 bg-[#13181F] py-2.5 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none sm:text-sm"
                />
              </div>

              <select
                value={catalogFilter}
                onChange={(e) =>
                  setCatalogFilter(
                    e.target.value as 'all' | 'auto-tr' | 'deals' | 'gift' | 'manual'
                  )
                }
                aria-label="Filtrar catálogo Xbox en administración"
                className="rounded-xl border border-white/10 bg-[#13181F] px-3 py-2.5 text-xs font-medium text-slate-200 focus:border-emerald-500/60 focus:outline-none sm:text-sm"
              >
                <option value="all">Todos los juegos Xbox</option>
                <option value="auto-tr">Precio Auto Turquía (TRY)</option>
                <option value="deals">En oferta (-%)</option>
                <option value="gift">Con juego de regalo</option>
                <option value="manual">Precio Manual</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#107C10] px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo Juego</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#13181F]">
            {filteredEntries.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                No hay juegos que coincidan con tu filtro.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {filteredEntries.slice(0, visibleCount).map(({ game, resolvedGame, pricing }) => {
                  const meta = PLATFORM_META[game.platform];
                  return (
                    <div
                      key={game.id}
                      className="flex flex-col gap-3 p-4 transition hover:bg-white/[0.02] lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <img
                          src={game.coverUrl}
                          alt={game.name}
                          className="h-18 w-13.5 shrink-0 rounded-lg bg-[#0B0E11] object-cover"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${meta.badgeClass}`}
                            >
                              {meta.shortLabel}
                            </span>
                            {pricing.isAutoCalculated ? (
                              <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                                TR: {game.priceTry.toFixed(2)} ₺
                                {pricing.discountPercent >= 10 ? ` (-${pricing.discountPercent}%)` : ''}
                              </span>
                            ) : (
                              <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                                Manual
                              </span>
                            )}
                            {game.featured && (
                              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Top
                              </span>
                            )}
                          </div>

                          <h3 className="truncate font-display text-sm font-bold text-white sm:text-base">
                            {game.name}
                          </h3>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                            <span className="font-bold text-white">
                              Venta: {formatUsd(resolvedGame.priceUsd)} USD
                            </span>
                            <span className="font-semibold text-emerald-400">
                              {formatLocalPrice(resolvedGame.priceUsd, settings)}
                            </span>
                            {pricing.isAutoCalculated && (
                              <>
                                <span className="text-slate-400">
                                  • Costo: {formatUsd(pricing.baseCostUsd)} ({pricing.giftcardPack.summaryLabel})
                                </span>
                                {pricing.giftcardPack.leftoverTry > 0 && (
                                  <span className="text-slate-400">
                                    • Sobrante: {pricing.giftcardPack.leftoverTry.toFixed(2)} ₺
                                  </span>
                                )}
                                <span className="font-semibold text-emerald-300">
                                  • Ganancia: +{formatUsd(pricing.appliedMarginUsd)}
                                </span>
                              </>
                            )}
                            {game.refPriceUsd > 0 && (
                              <span className="text-sky-300/90">
                                • Ref. USA: {formatUsd(game.refPriceUsd)}
                              </span>
                            )}
                          </div>
                          {pricing.suggestedGiftGame && (
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                              <Gift className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                              <span>
                                Regalo sugerido: {pricing.suggestedGiftGame.name} (
                                {pricing.suggestedGiftGame.priceTry.toFixed(2)} ₺)
                                {pricing.suggestedGiftGame.fromReserve ? ' · Base regalos' : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                        <a
                          href={buildGgDealsSearchUrl(game.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Comparar precio en GG.deals"
                          className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0B0E11] px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 transition hover:border-sky-400/40 hover:bg-sky-500/10"
                        >
                          <span>GG.deals</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>

                        <a
                          href={buildEnebaSearchUrl(game.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Comparar precio en Eneba"
                          className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0B0E11] px-2.5 py-1.5 text-[11px] font-semibold text-purple-300 transition hover:border-purple-400/40 hover:bg-purple-500/10"
                        >
                          <span>Eneba</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>

                        <button
                          type="button"
                          onClick={() => void handleToggleAvailable(game)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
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
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#181F29] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          disabled={deletingId === game.id}
                          onClick={() => void handleDeleteGame(game)}
                          aria-label={`Eliminar ${game.name}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#181F29] px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:border-red-500/40 hover:bg-red-500/15 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {filteredEntries.length > visibleCount && (
            <div className="flex flex-wrap items-center justify-center gap-3">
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

      {modalOpen && (
        <Suspense fallback={null}>
          <GameFormModal
            initialGame={editingGame}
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
