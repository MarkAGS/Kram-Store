import { useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { CartItem, PLATFORM_META, StoreSettings } from '../types/catalog';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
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
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  settings,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const [customerNote, setCustomerNote] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const totalUsd = items.reduce((sum, item) => sum + item.game.priceUsd * item.quantity, 0);
  const totalLocal = calculateLocalAmount(totalUsd, settings);
  const message = buildWhatsAppOrderMessage(items, settings, customerNote);
  const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, message);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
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

        {items.length === 0 ? (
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

              <div className="pt-2">
                <label
                  htmlFor="cart-note"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Tu Gamertag, ID o consulta adicional (opcional)
                </label>
                <textarea
                  id="cart-note"
                  name="customerNote"
                  rows={2}
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="Ej: Mi Gamertag es PlayerOne, quiero recarga Xbox..."
                  className="w-full rounded-xl border border-white/10 bg-[#13181F] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
                />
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

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#107C10] py-3 text-sm font-bold text-white shadow-lg shadow-emerald-950/60 transition hover:bg-emerald-600"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Enviar pedido por WhatsApp</span>
              </a>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopySummary}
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
