import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Gift,
  PackageCheck,
  Receipt,
  Search,
  Trash2,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { deleteOrder, updateOrderStatus } from '../../services/orderService';
import { Game, OrderStatus, StoreOrder, StoreSettings } from '../../types/catalog';
import { formatLocalPrice, formatUsd } from '../../utils/formatters';
import {
  computeOptimalGiftcards,
  findSuggestedGiftGame,
  GiftGameCandidate,
} from '../../utils/pricingEngine';

interface OrdersTabProps {
  orders: StoreOrder[];
  games: Game[];
  settings: StoreSettings;
  reservePool: GiftGameCandidate[];
}

const STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; Icon: typeof Clock }
> = {
  pendiente: {
    label: 'Pendiente',
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
    Icon: Clock,
  },
  confirmada: {
    label: 'Confirmada',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    Icon: CheckCircle2,
  },
  completada: {
    label: 'Completada',
    badgeClass: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
    Icon: PackageCheck,
  },
  cancelada: {
    label: 'Cancelada',
    badgeClass: 'border-red-400/40 bg-red-500/15 text-red-300',
    Icon: XCircle,
  },
};

function formatOrderDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('es-VE', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function OrdersTab({ orders, games, settings, reservePool }: OrdersTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyCode, setBusyCode] = useState<string | null>(null);

  const gameById = useMemo(() => {
    const map = new Map<string, Game>();
    games.forEach((g) => map.set(g.id, g));
    return map;
  }, [games]);

  const enrichedOrders = useMemo(() => {
    const tp = settings.turkeyPricing;
    const liraUsd = tp.card1000Usd > 0 ? tp.card1000Usd / 1000 : 0.01935;

    return orders.map((order) => {
      let totalTry = 0;
      const itemDetails = order.items.map((item) => {
        const liveGame = gameById.get(item.gameId);
        const unitTry = liveGame?.priceTry ?? 0;
        const lineTry = Number((unitTry * item.quantity).toFixed(2));
        totalTry += lineTry;
        return {
          ...item,
          coverUrl: liveGame?.coverUrl || item.coverUrl,
          unitTry,
          lineTry,
        };
      });

      totalTry = Number(totalTry.toFixed(2));
      const pack = computeOptimalGiftcards(totalTry, tp);
      const estimatedCostUsd =
        totalTry > 0
          ? tp.costMode === 'giftcard-pack'
            ? pack.totalUsdCost
            : Number((totalTry * liraUsd).toFixed(2))
          : 0;
      const netProfitUsd = Number((order.totalUsd - estimatedCostUsd).toFixed(2));
      const marginPct =
        order.totalUsd > 0 ? Math.round((netProfitUsd / order.totalUsd) * 100) : 0;
      const suggestedGiftGame =
        totalTry > 0 ? findSuggestedGiftGame({ id: '' }, pack.leftoverTry, reservePool) : null;

      return {
        order,
        itemDetails,
        totalTry,
        pack,
        estimatedCostUsd,
        netProfitUsd,
        marginPct,
        suggestedGiftGame,
      };
    });
  }, [orders, gameById, settings.turkeyPricing, reservePool]);

  const kpis = useMemo(() => {
    let pendingCount = 0;
    let activeCount = 0;
    let totalRevenueUsd = 0;
    let totalCostUsd = 0;
    let totalProfitUsd = 0;
    let totalDiscountUsd = 0;

    for (const entry of enrichedOrders) {
      if (entry.order.status === 'pendiente') {
        pendingCount += 1;
      }
      if (entry.order.status === 'cancelada') {
        continue;
      }
      activeCount += 1;
      totalRevenueUsd += entry.order.totalUsd;
      totalCostUsd += entry.estimatedCostUsd;
      totalProfitUsd += entry.netProfitUsd;
      totalDiscountUsd += entry.order.discountUsd;
    }

    const avgMarginPct =
      totalRevenueUsd > 0 ? Math.round((totalProfitUsd / totalRevenueUsd) * 100) : 0;

    return {
      totalCount: enrichedOrders.length,
      pendingCount,
      activeCount,
      totalRevenueUsd: Number(totalRevenueUsd.toFixed(2)),
      totalCostUsd: Number(totalCostUsd.toFixed(2)),
      totalProfitUsd: Number(totalProfitUsd.toFixed(2)),
      totalDiscountUsd: Number(totalDiscountUsd.toFixed(2)),
      avgMarginPct,
    };
  }, [enrichedOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedOrders.filter(({ order }) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.orderCode.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerNote.toLowerCase().includes(q) ||
        order.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [enrichedOrders, statusFilter, searchQuery]);

  const handleStatusChange = async (orderCode: string, status: OrderStatus) => {
    setBusyCode(orderCode);
    try {
      await updateOrderStatus(orderCode, status);
    } finally {
      setBusyCode(null);
    }
  };

  const handleDelete = async (orderCode: string) => {
    if (!window.confirm(`¿Eliminar la orden #${orderCode} de los registros?`)) return;
    setBusyCode(orderCode);
    try {
      await deleteOrder(orderCode);
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-white/10 bg-[#13181F] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Órdenes recibidas</span>
            <Receipt className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {kpis.totalCount}
          </div>
          <div className="mt-0.5 text-[11px] font-semibold text-amber-300">
            {kpis.pendingCount} pendientes
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#13181F] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Ingresos activos</span>
            <DollarSign className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {formatUsd(kpis.totalRevenueUsd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {formatLocalPrice(kpis.totalRevenueUsd, settings)}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#13181F] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Costo giftcards est.</span>
            <CreditCard className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-amber-300">
            {formatUsd(kpis.totalCostUsd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {kpis.activeCount} órdenes activas
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-[#107C10]/15 p-4">
          <div className="flex items-center justify-between text-xs text-emerald-200">
            <span>Ganancia neta est.</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-300">
            +{formatUsd(kpis.totalProfitUsd)}
          </div>
          <div className="mt-0.5 text-[11px] font-semibold text-emerald-200/80">
            Margen prom. {kpis.avgMarginPct}%
          </div>
        </div>

        <div className="col-span-2 rounded-2xl border border-white/10 bg-[#13181F] p-4 lg:col-span-1">
          <div className="text-xs text-slate-400">Descuentos aplicados</div>
          <div className="mt-1 font-display text-2xl font-bold text-slate-200">
            -{formatUsd(kpis.totalDiscountUsd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">Por consumo mínimo</div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(['all', 'pendiente', 'confirmada', 'completada', 'cancelada'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === st
                    ? 'border-emerald-400/50 bg-[#107C10] text-white'
                    : 'border-white/10 bg-[#13181F] text-slate-300 hover:bg-[#181F29]'
                }`}
              >
                {st === 'all' ? 'Todas' : STATUS_META[st].label}
              </button>
            )
          )}
        </div>

        <div className="relative min-w-[220px] sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="admin-orders-search"
            name="ordersSearch"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar #KS-, cliente o juego..."
            className="w-full rounded-xl border border-white/10 bg-[#13181F] py-2 pr-3 pl-9 text-xs text-white placeholder-slate-400 focus:border-emerald-500/60 focus:outline-none"
          />
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#13181F] p-10 text-center text-sm text-slate-400">
          {orders.length === 0
            ? 'Aún no se han generado órdenes desde la tienda.'
            : 'No hay órdenes que coincidan con este filtro.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map(
            ({
              order,
              itemDetails,
              totalTry,
              pack,
              estimatedCostUsd,
              netProfitUsd,
              marginPct,
              suggestedGiftGame,
            }) => {
              const meta = STATUS_META[order.status];
              const StatusIcon = meta.Icon;

              return (
                <article
                  key={order.orderCode}
                  className="rounded-2xl border border-white/10 bg-[#13181F] p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-white">
                          #{order.orderCode}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          <StatusIcon className="h-3 w-3" />
                          <span>{meta.label}</span>
                        </span>
                        <span className="text-xs text-slate-400">
                          {formatOrderDate(order.createdAt)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                        {order.customerName && (
                          <span>
                            Cliente:{' '}
                            <strong className="text-white">{order.customerName}</strong>
                          </span>
                        )}
                        {order.customerNote && (
                          <span className="text-slate-400">Nota: {order.customerNote}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Estado de orden ${order.orderCode}`}
                        value={order.status}
                        disabled={busyCode === order.orderCode}
                        onChange={(e) =>
                          void handleStatusChange(
                            order.orderCode,
                            e.target.value as OrderStatus
                          )
                        }
                        className="rounded-xl border border-white/15 bg-[#0B0E11] px-2.5 py-1.5 text-xs font-semibold text-white focus:border-emerald-500 focus:outline-none disabled:opacity-50"
                      >
                        <option value="pendiente">Pendiente</option>
                        <option value="confirmada">Confirmada</option>
                        <option value="completada">Completada</option>
                        <option value="cancelada">Cancelada</option>
                      </select>

                      <button
                        type="button"
                        disabled={busyCode === order.orderCode}
                        onClick={() => void handleDelete(order.orderCode)}
                        aria-label={`Eliminar orden ${order.orderCode}`}
                        className="rounded-xl border border-white/10 bg-[#181F29] p-1.5 text-slate-300 transition hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_340px]">
                    <div className="space-y-2">
                      {itemDetails.map((item, idx) => (
                        <div
                          key={`${item.gameId}-${idx}`}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-[#0B0E11] p-2.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <img
                              src={item.coverUrl}
                              alt={item.name}
                              className="h-11 w-8 shrink-0 rounded object-cover"
                            />
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-white">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                Cantidad: {item.quantity} · Venta:{' '}
                                {formatUsd(item.subtotalUsd)}
                                {item.lineTry > 0 && (
                                  <span className="ml-2 font-mono text-amber-300">
                                    ({item.lineTry.toFixed(2)} ₺)
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2 rounded-xl border border-emerald-500/20 bg-[#0B0E11] p-3.5 text-xs">
                      <div className="font-display text-xs font-bold tracking-wider text-emerald-400 uppercase">
                        Estadísticas internas (solo Admin)
                      </div>

                      <div className="flex justify-between text-slate-300">
                        <span>Subtotal pedido:</span>
                        <span>{formatUsd(order.subtotalUsd)}</span>
                      </div>
                      {order.discountUsd > 0 && (
                        <div className="flex justify-between text-amber-300">
                          <span>Descuento (-{order.discountPct}%):</span>
                          <span>-{formatUsd(order.discountUsd)}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-white">
                        <span>Cobrado al cliente:</span>
                        <span>
                          {formatUsd(order.totalUsd)} USD ·{' '}
                          {formatLocalPrice(order.totalUsd, settings)}
                        </span>
                      </div>

                      {totalTry > 0 && (
                        <>
                          <div className="border-t border-white/10 pt-2 text-[11px] text-slate-300">
                            <div>
                              Total tienda TR:{' '}
                              <strong className="font-mono text-amber-300">
                                {totalTry.toFixed(2)} ₺
                              </strong>
                            </div>
                            <div className="mt-0.5 text-slate-400">
                              Recarga óptima: {pack.summaryLabel}
                            </div>
                            <div className="mt-0.5">
                              Sobrante: {pack.leftoverTry.toFixed(2)} ₺
                            </div>
                          </div>

                          {suggestedGiftGame && (
                            <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200">
                              <Gift className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                              <span className="truncate">
                                Regalo sugerido: {suggestedGiftGame.name} (
                                {suggestedGiftGame.priceTry.toFixed(2)} ₺)
                              </span>
                            </div>
                          )}

                          <div className="flex items-baseline justify-between border-t border-white/10 pt-2">
                            <span className="text-slate-400">
                              Costo est.: {formatUsd(estimatedCostUsd)}
                            </span>
                            <span
                              className={`font-display text-sm font-bold ${
                                netProfitUsd >= 0 ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              Ganancia: {netProfitUsd >= 0 ? '+' : ''}
                              {formatUsd(netProfitUsd)} ({marginPct}%)
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            }
          )}
        </div>
      )}
    </div>
  );
}
