import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Gift,
  MessageCircle,
  Minus,
  Plus,
  Receipt,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { createStoreOrder } from '../services/orderService';
import { CartItem, PLATFORM_META, StoreOrder, StoreSettings } from '../types/catalog';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  calculateCartSummary,
  calculateLocalAmount,
  formatLocalAmount,
  formatUsd,
} from '../utils/formatters';
import { formatBs } from '../services/bcvService';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  settings: StoreSettings;
  onUpdateQuantity: (gameId: string, delta: number) => void;
  onRemoveItem: (gameId: string) => void;
  onClearCart: () => void;
  onOrderCreated?: (order: StoreOrder) => void;
  onOpenMyOrders?: () => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  settings,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
  onOpenMyOrders,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<{
    order: StoreOrder;
    whatsappUrl: string;
    message: string;
  } | null>(null);

  if (!isOpen) return null;

  const summary = calculateCartSummary(items, settings);
  const {
    subtotalUsd,
    minOrderUsd,
    hasMinOrderItem,
    remainingForMinUsd,
    belowMinOrder,
    discountPct,
    discountUsd,
    totalUsd,
    totalLocal,
    minProgressPct,
  } = summary;
  const remainingForMinLocal =
    remainingForMinUsd > 0 ? calculateLocalAmount(remainingForMinUsd, settings) : 0;
  const potentialDiscountPct =
    settings.turkeyPricing.minOrderDiscountPct > 0
      ? settings.turkeyPricing.minOrderDiscountPct
      : 0;
  const previewMessage = buildWhatsAppOrderMessage(items, settings, customerNote, {
    customerName,
  });

  const handleCopySummary = async (textToCopy: string) => {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleCheckoutOrder = async () => {
    setOrderError(null);
    setSubmittingOrder(true);
    try {
      const order = await createStoreOrder({
        items,
        settings,
        customerName,
        customerNote,
      });
      const message = buildWhatsAppOrderMessage(items, settings, customerNote, {
        orderCode: order.orderCode,
        customerName,
      });
      const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, message);
      setCreatedOrder({ order, whatsappUrl, message });
      onOrderCreated?.(order);
      onClearCart();
      try {
        window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
      } catch {
        // If browser blocks async popup on mobile, the confirmation screen exposes a direct <a> CTA.
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/IndexedDb|unavailable|network|offline/i.test(msg)) {
        setOrderError(
          'Hubo un problema temporal de conexión al registrar tu orden. Recarga la página e intenta de nuevo.'
        );
      } else {
        setOrderError(msg || 'No se pudo generar tu orden. Intenta de nuevo.');
      }
    } finally {
      setSubmittingOrder(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label="Carrito de pedido"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0F141B] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-lg font-bold text-white">Tu pedido</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar carrito"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {createdOrder ? (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto p-5">
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-500/35 bg-[#107C10]/15 p-4 text-center">
                <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-400" />
                <h3 className="mt-2 font-display text-lg font-bold text-white">
                  ¡Orden generada!
                </h3>
                <div className="mt-1 inline-block rounded-lg border border-white/10 bg-[#0B0E11] px-3 py-1 font-mono text-sm font-bold text-emerald-300">
                  #{createdOrder.order.orderCode}
                </div>
                <p className="mt-2 text-xs text-slate-300">
                  Guarda tu código para consultar el estado de tu compra en{' '}
                  <strong>Mis Pedidos</strong>.
                </p>
              </div>

              <div className="space-y-2 rounded-2xl border border-white/10 bg-[#13181F] p-4">
                <div className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                  Juegos incluidos ({createdOrder.order.items.length})
                </div>
                <div className="space-y-2">
                  {createdOrder.order.items.map((item, idx) => (
                    <div
                      key={`${item.gameId}-${idx}`}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate font-medium text-white">
                        {item.name} x{item.quantity}
                      </span>
                      <span className="shrink-0 font-semibold text-slate-300">
                        {formatUsd(item.subtotalUsd)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1 border-t border-white/10 pt-2.5 text-xs">
                  {createdOrder.order.discountUsd > 0 && (
                    <div className="flex justify-between text-emerald-300">
                      <span>Descuento (-{createdOrder.order.discountPct}%):</span>
                      <span>-{formatUsd(createdOrder.order.discountUsd)} USD</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-white">
                    <span>Total:</span>
                    <span>
                      {formatUsd(createdOrder.order.totalUsd)} USD ·{' '}
                      {formatLocalAmount(createdOrder.order.totalLocal, settings)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
              <a
                href={createdOrder.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#107C10] py-3 text-sm font-bold text-white shadow-lg shadow-emerald-950/60 transition hover:bg-emerald-600"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Abrir WhatsApp con mi orden</span>
              </a>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopySummary(createdOrder.message)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#181F29] py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{copied ? 'Copiado' : 'Copiar resumen'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreatedOrder(null);
                    onClose();
                    onOpenMyOrders?.();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#181F29] py-2 text-xs font-semibold text-emerald-300 transition hover:bg-white/10"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  <span>Ver Mis Pedidos</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreatedOrder(null);
                  onClose();
                }}
                className="w-full rounded-xl py-2 text-xs font-medium text-slate-400 hover:text-white"
              >
                Seguir explorando
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-[#13181F] text-slate-400">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <h3 className="font-display text-lg font-semibold text-white">
              Tu carrito está vacío
            </h3>
            <p className="max-w-xs text-sm text-slate-400">
              Agrega los juegos que te interesen del catálogo para calcular el total y enviar tu pedido por WhatsApp.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 rounded-xl bg-[#107C10] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600"
            >
              Explorar catálogo
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {items.map((item) => {
                const subtotalUsd = item.game.priceUsd * item.quantity;
                const subtotalLocal = calculateLocalAmount(subtotalUsd, settings);
                const meta = PLATFORM_META[item.game.platform];

                return (
                  <div
                    key={item.game.id}
                    className="flex gap-3 rounded-2xl border border-white/10 bg-[#13181F] p-3"
                  >
                    <img
                      src={item.game.coverUrl}
                      alt={item.game.name}
                      className="h-20 w-15 shrink-0 rounded-xl object-cover"
                    />
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${meta.badgeClass}`}
                          >
                            {meta.shortLabel}
                          </span>
                          <h3 className="mt-1 truncate text-sm font-semibold text-white">
                            {item.game.name}
                          </h3>
                          {item.includesGiftGame && (
                            <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300">
                              <Gift className="h-3 w-3 shrink-0" />
                              <span>+ Incluye juego de regalo</span>
                            </span>
                          )}
                          {minOrderUsd > 0 && item.game.priceUsd < minOrderUsd && (
                            <span className="mt-0.5 block text-[10px] font-medium text-amber-300/90">
                              Consumo mín. {formatUsd(minOrderUsd)} USD
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.game.id)}
                          aria-label={`Eliminar ${item.game.name}`}
                          className="rounded-lg p-1 text-slate-400 transition hover:bg-red-500/15 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-2 flex items-end justify-between gap-2">
                        <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0E11] p-0.5">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.game.id, -1)}
                            aria-label="Disminuir cantidad"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-5 text-center text-xs font-bold text-white">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.game.id, 1)}
                            aria-label="Aumentar cantidad"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="text-right">
                          <div className="font-display text-sm font-bold text-white">
                            {formatUsd(subtotalUsd)} USD
                          </div>
                          <div className="text-[11px] font-medium text-emerald-400">
                            {formatLocalAmount(subtotalLocal, settings)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="space-y-3 pt-2">
                <div>
                  <label
                    htmlFor="cart-customer-name"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Tu nombre o Gamertag (opcional)
                  </label>
                  <input
                    id="cart-customer-name"
                    name="customerName"
                    type="text"
                    maxLength={60}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej: Carlos / Gamertag"
                    className="w-full rounded-xl border border-white/10 bg-[#13181F] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cart-note"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Consulta o detalle adicional (opcional)
                  </label>
                  <textarea
                    id="cart-note"
                    name="customerNote"
                    rows={2}
                    maxLength={300}
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Ej: Quiero pagar por Pago Móvil / Binance..."
                    className="w-full rounded-xl border border-white/10 bg-[#13181F] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-white/10 bg-[#13181F] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <div className="space-y-1.5 rounded-xl border border-white/5 bg-[#0B0E11] p-3.5">
                {settings.showRateBadge && (
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      {settings.rateMode === 'bcv-auto'
                        ? 'Tasa BCV del día'
                        : settings.rateMode === 'binance-p2p'
                          ? 'Tasa Binance P2P'
                          : 'Tasa aplicada'}
                    </span>
                    <span
                      className={`font-semibold ${
                        settings.rateMode === 'binance-p2p'
                          ? 'text-amber-300'
                          : 'text-sky-300'
                      }`}
                    >
                      {settings.rateMode === 'bcv-auto' ||
                      settings.rateMode === 'binance-p2p'
                        ? formatBs(settings.exchangeRate)
                        : `1 USD = ${formatLocalAmount(settings.exchangeRate, settings)}`}
                    </span>
                  </div>
                )}
                {discountUsd > 0 && (
                  <>
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Subtotal</span>
                      <span>{formatUsd(subtotalUsd)} USD</span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="h-3 w-3" />
                        <span>Descuento consumo mín. (-{discountPct}%)</span>
                      </span>
                      <span>-{formatUsd(discountUsd)} USD</span>
                    </div>
                  </>
                )}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-sm font-semibold text-slate-200">Total en USD</span>
                  <span className="font-display text-xl font-bold text-white">
                    {formatUsd(totalUsd)} USD
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-slate-200">
                    Total en {settings.localCurrencyCode}
                  </span>
                  <span className="font-display text-lg font-bold text-emerald-400">
                    {formatLocalAmount(totalLocal, settings)}
                  </span>
                </div>
              </div>

              {belowMinOrder ? (
                <div className="space-y-2 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs">
                  <div className="flex items-center justify-between font-bold text-amber-200">
                    <span>Consumo mínimo: {formatUsd(minOrderUsd)} USD</span>
                    <span>{minProgressPct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all"
                      style={{ width: `${minProgressPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-100/90">
                    Te faltan{' '}
                    <span className="font-bold text-white">
                      {formatUsd(remainingForMinUsd)} USD
                    </span>{' '}
                    ({formatLocalAmount(remainingForMinLocal, settings)}) para completar el consumo
                    mínimo
                    {potentialDiscountPct > 0
                      ? ` y obtener ${potentialDiscountPct}% de descuento`
                      : ''}
                    . Agrega otro juego del catálogo.
                  </p>
                </div>
              ) : hasMinOrderItem ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>
                    {discountUsd > 0
                      ? `¡Consumo mínimo alcanzado! Aplicamos ${discountPct}% de descuento.`
                      : 'Consumo mínimo alcanzado — ¡Listo para generar tu orden!'}
                  </span>
                </div>
              ) : null}

              {orderError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {orderError}
                </div>
              )}

              {belowMinOrder ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled
                    className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/15 py-3 text-xs font-bold text-amber-200/80"
                  >
                    <span>
                      Agrega {formatUsd(remainingForMinUsd)} USD más para continuar
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex w-full items-center justify-center rounded-xl bg-[#107C10] py-2.5 text-xs font-bold text-white transition hover:bg-emerald-600"
                  >
                    Seguir agregando juegos
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={submittingOrder}
                  onClick={() => void handleCheckoutOrder()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#107C10] py-3 text-sm font-bold text-white shadow-lg shadow-emerald-950/60 transition hover:bg-emerald-600 disabled:opacity-60"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>
                    {submittingOrder
                      ? 'Generando orden...'
                      : 'Generar orden y enviar por WhatsApp'}
                  </span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopySummary(previewMessage)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#181F29] py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar resumen</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClearCart}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#181F29] py-2 text-xs font-semibold text-slate-300 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Vaciar carrito</span>
                </button>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
