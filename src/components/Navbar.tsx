import {
  Gamepad2,
  RefreshCw,
  Search,
  ShoppingCart,
  X,
} from 'lucide-react';
import {
  BcvRateState,
  formatBcvUpdatedTime,
  formatBs,
  formatShortEsDate,
  getVenezuelaTodayInfo,
  hasActiveNextBcvRate,
} from '../services/bcvService';
import {
  BINANCE_PRICE_TYPE_LABELS,
  BinanceP2pState,
} from '../services/binanceP2pService';
import { StoreSettings } from '../types/catalog';
import { formatExchangeRate } from '../utils/formatters';

interface NavbarProps {
  settings: StoreSettings;
  bcvState: BcvRateState;
  onRefreshBcv: () => Promise<unknown>;
  binanceState: BinanceP2pState;
  onRefreshBinance: () => Promise<unknown>;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  cartCount: number;
  onOpenCart: () => void;
  onResetHome: () => void;
}

export function Navbar({
  settings,
  bcvState,
  onRefreshBcv,
  binanceState,
  onRefreshBinance,
  searchQuery,
  onSearchChange,
  cartCount,
  onOpenCart,
  onResetHome,
}: NavbarProps) {
  const showBadge = settings.showRateBadge;
  const isBcvAuto = settings.rateMode === 'bcv-auto';
  const isBinanceP2p = settings.rateMode === 'binance-p2p';
  const isManual = settings.rateMode === 'manual';

  const veInfo = getVenezuelaTodayInfo();
  const hasNext = hasActiveNextBcvRate(bcvState.nextRate, bcvState.nextDate);
  const bcvUpdatedLabel =
    formatBcvUpdatedTime(bcvState.updatedAt) ||
    (bcvState.date ? `Fecha: ${bcvState.date}` : '');

  const nextSuffix = hasNext
    ? ` | Próxima (${formatShortEsDate(bcvState.nextDate)}): ${formatBs(bcvState.nextRate)}`
    : veInfo.isWeekend && bcvState.rate > 0
      ? ' | Fin de semana: vigente tasa del último día hábil'
      : '';

  const bcvTooltip = `Tasa Oficial BCV: ${
    settings.exchangeRate > 0 ? formatBs(settings.exchangeRate) : 'No disponible'
  }${bcvUpdatedLabel ? ` (${bcvUpdatedLabel})` : ''}${nextSuffix}`;

  const binanceUpdatedLabel = formatBcvUpdatedTime(binanceState.updatedAt);
  const binanceTooltip = `Binance P2P USDT/VES (${
    BINANCE_PRICE_TYPE_LABELS[settings.binancePriceType]
  }): ${formatBs(settings.exchangeRate)}${
    binanceState.ask > 0 ? ` | Compra: ${formatBs(binanceState.ask)}` : ''
  }${binanceState.bid > 0 ? ` | Venta: ${formatBs(binanceState.bid)}` : ''}${
    binanceState.avg > 0 ? ` | Promedio: ${formatBs(binanceState.avg)}` : ''
  }${binanceUpdatedLabel ? ` (${binanceUpdatedLabel})` : ''}`;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0E11]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onResetHome}
            className="group flex items-center gap-3 text-left focus:outline-none"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#107C10] to-emerald-500 text-white shadow-lg shadow-emerald-950/60 transition-transform group-hover:scale-105">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-lg font-bold tracking-tight text-white">
                {settings.storeName}
              </div>
              {showBadge && isManual && (
                <div className="text-[11px] font-medium text-emerald-400/90">
                  {formatExchangeRate(settings)}
                </div>
              )}
            </div>
          </button>

          {showBadge && isBcvAuto && (
            <div
              title={bcvTooltip}
              className="hidden items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 sm:inline-flex"
            >
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-sky-300 uppercase">
                BCV
              </span>
              <span className="font-display text-xs font-bold text-white">
                {bcvState.loading && bcvState.rate <= 0
                  ? 'Consultando...'
                  : formatBs(settings.exchangeRate)}
              </span>
              <button
                type="button"
                onClick={() => void onRefreshBcv()}
                disabled={bcvState.loading}
                title="Actualizar tasa BCV ahora"
                aria-label="Actualizar tasa BCV ahora"
                className="rounded-full p-1 text-sky-300 transition hover:bg-sky-500/20 hover:text-white disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${bcvState.loading ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          )}

          {showBadge && isBinanceP2p && (
            <div
              title={binanceTooltip}
              className="hidden items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 sm:inline-flex"
            >
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                P2P
              </span>
              <span className="font-display text-xs font-bold text-white">
                {binanceState.loading && binanceState.ask <= 0
                  ? 'Consultando...'
                  : formatBs(settings.exchangeRate)}
              </span>
              <button
                type="button"
                onClick={() => void onRefreshBinance()}
                disabled={binanceState.loading}
                title="Actualizar tasa Binance P2P ahora"
                aria-label="Actualizar tasa Binance P2P ahora"
                className="rounded-full p-1 text-amber-300 transition hover:bg-amber-500/20 hover:text-white disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${binanceState.loading ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          )}
        </div>

        <div className="order-3 w-full md:order-2 md:max-w-md md:flex-1">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar entre los juegos de Xbox..."
              aria-label="Buscar juego en el catálogo"
              className="w-full rounded-xl border border-white/10 bg-[#13181F] py-2.5 pr-9 pl-10 text-sm text-slate-100 placeholder-slate-400 transition focus:border-emerald-500/60 focus:bg-[#181F29] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Limpiar búsqueda"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="order-2 flex items-center gap-2.5 md:order-3">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Abrir carrito de pedidos"
            className="relative inline-flex items-center gap-2 rounded-xl bg-[#107C10] px-3.5 py-2 text-sm font-semibold text-white shadow-lg shadow-emerald-950/60 transition hover:bg-emerald-600 active:scale-[0.98]"
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">Carrito</span>
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-black/30 px-1.5 py-0.5 text-xs font-bold text-emerald-200">
              {cartCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
