import { CreditCard, MessageCircle, RefreshCw, Sparkles } from 'lucide-react';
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

interface HeroBannerProps {
  settings: StoreSettings;
  bcvState: BcvRateState;
  onRefreshBcv: () => Promise<unknown>;
  binanceState: BinanceP2pState;
  onRefreshBinance: () => Promise<unknown>;
  totalGames: number;
}

export function HeroBanner({
  settings,
  bcvState,
  onRefreshBcv,
  binanceState,
  onRefreshBinance,
  totalGames,
}: HeroBannerProps) {
  const showBadge = settings.showRateBadge;
  const isBcvAuto = settings.rateMode === 'bcv-auto';
  const isBinanceP2p = settings.rateMode === 'binance-p2p';

  const veInfo = getVenezuelaTodayInfo();
  const hasNext = hasActiveNextBcvRate(bcvState.nextRate, bcvState.nextDate);
  const bcvUpdatedLabel =
    formatBcvUpdatedTime(bcvState.updatedAt) ||
    (bcvState.date ? `Fecha: ${bcvState.date}` : '');
  const binanceUpdatedLabel = formatBcvUpdatedTime(binanceState.updatedAt);

  return (
    <section className="relative hidden overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#0F1B14] via-[#0B0E11] to-[#0E1624] md:block">
      <div className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-[#107C10]/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />

      <div className="relative mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:py-7">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Catálogo Xbox Series X|S, One &amp; 360 • {totalGames} más populares</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Juegos digitales mediante{' '}
            <span className="bg-gradient-to-r from-emerald-400 to-green-300 bg-clip-text text-transparent">
              Giftcards y Recargas
            </span>
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">{settings.tagline}</p>
        </div>

        <div className="flex flex-col gap-2.5 sm:items-end">
          {showBadge && isBcvAuto && (
            <div className="w-full rounded-2xl border border-sky-400/30 bg-[#13181F]/95 px-4 py-2.5 shadow-lg sm:w-auto">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-sky-300 uppercase">
                    Tasa BCV
                  </span>
                  <span className="font-display text-sm font-bold text-white">
                    {bcvState.loading && bcvState.rate <= 0
                      ? 'Consultando...'
                      : `BCV del día: ${formatBs(settings.exchangeRate)}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshBcv()}
                  disabled={bcvState.loading}
                  title="Actualizar tasa BCV"
                  aria-label="Actualizar tasa BCV"
                  className="rounded-lg p-1 text-sky-300 transition hover:bg-sky-500/20 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${bcvState.loading ? 'animate-spin' : ''}`}
                  />
                </button>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                {bcvUpdatedLabel && <span>{bcvUpdatedLabel}</span>}
                {hasNext ? (
                  <span className="font-semibold text-amber-300">
                    Próx. {formatShortEsDate(bcvState.nextDate)}: {formatBs(bcvState.nextRate)}
                  </span>
                ) : veInfo.isWeekend && settings.exchangeRate > 0 ? (
                  <span className="text-sky-300/90">Lun–Vie · Vigente del viernes</span>
                ) : null}
              </div>
            </div>
          )}

          {showBadge && isBinanceP2p && (
            <div className="w-full rounded-2xl border border-amber-400/35 bg-[#13181F]/95 px-4 py-2.5 shadow-lg sm:w-auto">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                    Binance P2P
                  </span>
                  <span className="font-display text-sm font-bold text-white">
                    {binanceState.loading && binanceState.ask <= 0
                      ? 'Consultando...'
                      : `USDT/VES: ${formatBs(settings.exchangeRate)}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshBinance()}
                  disabled={binanceState.loading}
                  title="Actualizar tasa Binance P2P"
                  aria-label="Actualizar tasa Binance P2P"
                  className="rounded-lg p-1 text-amber-300 transition hover:bg-amber-500/20 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${binanceState.loading ? 'animate-spin' : ''}`}
                  />
                </button>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                <span className="text-amber-300/90">
                  {BINANCE_PRICE_TYPE_LABELS[settings.binancePriceType]}
                </span>
                {binanceUpdatedLabel && <span>{binanceUpdatedLabel}</span>}
                {binanceState.ask > 0 && binanceState.bid > 0 && (
                  <span>
                    Compra: {formatBs(binanceState.ask)} · Venta: {formatBs(binanceState.bid)}
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#13181F]/90 px-3 py-1.5 text-xs text-slate-200">
              <CreditCard className="h-3.5 w-3.5 text-emerald-400" />
              <span>{settings.defaultDeliveryMethod || 'Giftcard / Recarga'}</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#13181F]/90 px-3 py-1.5 text-xs text-slate-200">
              <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
              <span>Pedido rápido por WhatsApp</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
