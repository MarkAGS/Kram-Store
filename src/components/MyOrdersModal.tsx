import { FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Gift,
  MessageCircle,
  PackageCheck,
  Receipt,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import {
  getOrderByCode,
  readCustomerRecentOrders,
  refreshCustomerOrders,
} from '../services/orderService';
import {
  Game,
  OrderStatus,
  StoreOrder,
  StoreSettings,
} from '../types/catalog';
import {
  buildWhatsAppUrl,
  formatLocalAmount,
  formatLocalPrice,
  formatUsd,
} from '../utils/formatters';

interface MyOrdersModalProps {
  settings: StoreSettings;
  games: Game[];
  onClose: () => void;
}

const STATUS_BADGES: Record<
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

function formatDate(ts: number): string {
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

export function MyOrdersModal({ settings, games, onClose }: MyOrdersModalProps) {
  const [orders, setOrders] = useState<StoreOrder[]>(() => readCustomerRecentOrders());
  const [lookupCode, setLookupCode] = useState('');
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const coverMap = new Map<string, string>();
  games.forEach((g) => coverMap.set(g.id, g.coverUrl));

  useEffect(() => {
    let active = true;
    void refreshCustomerOrders().then((fresh) => {
      if (active) setOrders(fresh);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    const clean = lookupCode.trim().replace(/^#/, '').toUpperCase();
    if (clean.length < 6) {
      setLookupError('Ingresa tu código de orden (ej. KS-261215-ABCD).');
      return;
    }

    setSearching(true);
    try {
      const found = await getOrderByCode(clean);
      if (!found) {
        setLookupError(`No se encontró ninguna orden con código #${clean}.`);
      } else {
        setOrders((prev) => [
          found,
          ...prev.filter((o) => o.orderCode !== found.orderCode),
        ]);
        setLookupCode('');
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="my-orders-title"
        className="animate-sheet-up relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl rounded-b-none border border-white/10 bg-[#13181F] p-4 pb-6 shadow-2xl sm:animate-none sm:rounded-2xl sm:p-6"
      >
        <div
          className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/20 sm:hidden"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <Receipt className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 id="my-orders-title" className="font-display text-lg font-bold text-white">
                Mis Pedidos
              </h2>
              <p className="text-[11px] text-slate-400">
                Consulta tus órdenes recientes o busca con tu código #KS-...
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Mis Pedidos"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleLookup} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="order-lookup-code"
              name="orderCode"
              type="text"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder="Buscar código (ej. KS-261215-ABCD)"
              className="w-full rounded-xl border border-white/10 bg-[#0B0E11] py-2 pr-3 pl-9 text-xs text-white uppercase placeholder:normal-case placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="rounded-xl bg-[#107C10] px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:opacity-60"
          >
            {searching ? 'Buscando...' : 'Buscar'}
          </button>
        </form>

        {lookupError && (
          <div className="mt-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {lookupError}
          </div>
        )}

        <div className="mt-4 space-y-3">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0B0E11] px-5 py-10 text-center text-xs text-slate-400">
              Aún no tienes órdenes guardadas en este navegador. Al generar un pedido desde tu carrito aparecerá aquí automáticamente.
            </div>
          ) : (
            orders.map((order) => {
              const meta = STATUS_BADGES[order.status];
              const StatusIcon = meta.Icon;
              const waFollowUp = buildWhatsAppUrl(
                settings.whatsappNumber,
                `Hola *${settings.storeName}*, consulto sobre mi orden *#${order.orderCode}* (${order.items.length} ${order.items.length === 1 ? 'juego' : 'juegos'} — ${formatUsd(order.totalUsd)} USD).`
              );

              return (
                <article
                  key={order.orderCode}
                  className="space-y-3 rounded-2xl border border-white/10 bg-[#0B0E11] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-white">
                        #{order.orderCode}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        <span>{meta.label}</span>
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {formatDate(order.createdAt)}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {order.items.map((item, idx) => {
                      const thumb = coverMap.get(item.gameId) || item.coverUrl;
                      return (
                        <div
                          key={`${item.gameId}-${idx}`}
                          className="flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <img
                              src={thumb}
                              alt={item.name}
                              className="h-10 w-8 shrink-0 rounded object-cover"
                            />
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-white">
                                {item.name}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                <span>x{item.quantity}</span>
                                {item.includesGiftGame && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                                    <Gift className="h-3 w-3" />
                                    <span>+ Regalo</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 font-semibold text-slate-200">
                            {formatUsd(item.subtotalUsd)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-1 border-t border-white/10 pt-2.5 text-xs">
                    {order.discountUsd > 0 && (
                      <div className="flex justify-between text-emerald-300">
                        <span>Descuento consumo mínimo (-{order.discountPct}%):</span>
                        <span>-{formatUsd(order.discountUsd)} USD</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between font-bold text-white">
                      <span>Total del pedido:</span>
                      <div className="text-right">
                        <span>{formatUsd(order.totalUsd)} USD</span>
                        <span className="ml-2 text-[11px] font-semibold text-emerald-400">
                          ({order.totalLocal > 0
                            ? formatLocalAmount(order.totalLocal, settings)
                            : formatLocalPrice(order.totalUsd, settings)})
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <a
                      href={waFollowUp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-[#107C10]/20 px-3 py-1.5 text-[11px] font-bold text-emerald-300 transition hover:bg-[#107C10]/35"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Consultar por WhatsApp</span>
                    </a>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
