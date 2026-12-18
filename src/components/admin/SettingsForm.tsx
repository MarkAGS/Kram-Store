import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Coins, Eye, EyeOff, RefreshCw, Save, Sparkles } from 'lucide-react';
import {
  BcvRateState,
  formatBcvUpdatedTime,
  formatBs,
  formatShortEsDate,
  getVenezuelaTodayInfo,
  hasActiveNextBcvRate,
} from '../../services/bcvService';
import {
  BINANCE_PRICE_TYPE_LABELS,
  BinanceP2pState,
  pickBinanceRate,
} from '../../services/binanceP2pService';
import { saveSettings } from '../../services/catalogService';
import { BinancePriceType, RateMode, StoreSettings } from '../../types/catalog';
import { formatLocalAmount, sanitizePhoneDigits } from '../../utils/formatters';

interface SettingsFormProps {
  settings: StoreSettings;
  bcvState: BcvRateState;
  onRefreshBcv: () => Promise<unknown>;
  binanceState: BinanceP2pState;
  onRefreshBinance: () => Promise<unknown>;
  section?: 'all' | 'store' | 'rates';
}

const BCV_SOURCE_LABELS: Record<BcvRateState['source'], string> = {
  dolarapi: 'DolarApi Venezuela (Oficial BCV)',
  'er-api': 'Open Exchange Rates (Respaldo VES)',
  history: 'Histórico BCV',
  cache: 'Caché local del navegador',
  none: 'Sin conexión — usando respaldo',
};

const BINANCE_SOURCE_LABELS: Record<BinanceP2pState['source'], string> = {
  criptoya: 'CriptoYa — Binance P2P (USDT/VES)',
  'dolarapi-paralelo': 'DolarApi Paralelo (Respaldo VES)',
  cache: 'Caché local del navegador',
  none: 'Sin conexión — usando respaldo',
};

const BINANCE_PRICE_OPTIONS: BinancePriceType[] = ['ask', 'bid', 'avg'];

export function SettingsForm({
  settings,
  bcvState,
  onRefreshBcv,
  binanceState,
  onRefreshBinance,
  section = 'all',
}: SettingsFormProps) {
  const showStoreSection = section === 'all' || section === 'store';
  const showRatesSection = section === 'all' || section === 'rates';
  const [storeName, setStoreName] = useState(settings.storeName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [rateMode, setRateMode] = useState<RateMode>(settings.rateMode);
  const [binancePriceType, setBinancePriceType] = useState<BinancePriceType>(
    settings.binancePriceType
  );
  const [showRateBadge, setShowRateBadge] = useState<boolean>(settings.showRateBadge);
  const [localCurrencySymbol, setLocalCurrencySymbol] = useState(settings.localCurrencySymbol);
  const [localCurrencyCode, setLocalCurrencyCode] = useState(settings.localCurrencyCode);
  const [exchangeRate, setExchangeRate] = useState(String(settings.exchangeRate));
  const [localDecimals, setLocalDecimals] = useState<0 | 2>(settings.localDecimals);
  const [defaultDeliveryMethod, setDefaultDeliveryMethod] = useState(
    settings.defaultDeliveryMethod
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStoreName(settings.storeName);
    setTagline(settings.tagline);
    setWhatsappNumber(settings.whatsappNumber);
    setRateMode(settings.rateMode);
    setBinancePriceType(settings.binancePriceType);
    setShowRateBadge(settings.showRateBadge);
    setLocalCurrencySymbol(settings.localCurrencySymbol);
    setLocalCurrencyCode(settings.localCurrencyCode);
    setExchangeRate(String(settings.exchangeRate));
    setLocalDecimals(settings.localDecimals);
    setDefaultDeliveryMethod(settings.defaultDeliveryMethod);
  }, [settings]);

  const parsedRate = Number.parseFloat(exchangeRate);
  const safeManualRate = Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 1;
  const liveBinanceRate = pickBinanceRate(binanceState, binancePriceType);

  let activePreviewRate = safeManualRate;
  if (rateMode === 'bcv-auto' && bcvState.rate > 0) {
    activePreviewRate = bcvState.rate;
  } else if (rateMode === 'binance-p2p' && liveBinanceRate > 0) {
    activePreviewRate = liveBinanceRate;
  }

  const isVesMode = rateMode === 'bcv-auto' || rateMode === 'binance-p2p';
  const previewSettings: StoreSettings = {
    storeName,
    tagline,
    whatsappNumber,
    rateMode,
    binancePriceType,
    showRateBadge,
    turkeyPricing: settings.turkeyPricing,
    localCurrencySymbol: isVesMode ? 'Bs.' : localCurrencySymbol || '$',
    localCurrencyCode: isVesMode ? 'VES' : localCurrencyCode || 'LOCAL',
    exchangeRate: activePreviewRate,
    localDecimals: isVesMode ? 2 : localDecimals,
    defaultDeliveryMethod,
    updatedAt: Date.now(),
  };

  const veInfo = getVenezuelaTodayInfo();
  const hasNext = hasActiveNextBcvRate(bcvState.nextRate, bcvState.nextDate);
  const bcvUpdatedLabel =
    formatBcvUpdatedTime(bcvState.updatedAt) ||
    (bcvState.date ? `Fecha: ${bcvState.date}` : 'Pendiente de consulta');
  const binanceUpdatedLabel =
    formatBcvUpdatedTime(binanceState.updatedAt) || 'Pendiente de consulta';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    if (!storeName.trim()) {
      setError('El nombre de la tienda es obligatorio.');
      return;
    }

    if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
      setError('La tasa de cambio (o tasa de respaldo) debe ser un número mayor a 0.');
      return;
    }

    setSaving(true);
    try {
      await saveSettings({
        storeName: storeName.trim(),
        tagline: tagline.trim(),
        whatsappNumber: whatsappNumber.trim(),
        rateMode,
        binancePriceType,
        showRateBadge,
        turkeyPricing: settings.turkeyPricing,
        localCurrencySymbol: isVesMode ? 'Bs.' : localCurrencySymbol.trim() || 'Bs.',
        localCurrencyCode: isVesMode
          ? 'VES'
          : localCurrencyCode.trim().toUpperCase() || 'VES',
        exchangeRate: parsedRate,
        localDecimals: isVesMode ? 2 : localDecimals,
        defaultDeliveryMethod: defaultDeliveryMethod.trim(),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la configuración.');
    } finally {
      setSaving(false);
    }
  };

  const cleanPhone = sanitizePhoneDigits(whatsappNumber);

  return (
    <form
      onSubmit={handleSubmit}
      className={showRatesSection ? 'grid gap-6 lg:grid-cols-[1fr_340px]' : 'max-w-3xl'}
    >
      <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#13181F] p-5 sm:p-6">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            {section === 'rates'
              ? 'Tasa de Cambio y Moneda Local'
              : section === 'store'
                ? 'Datos Generales de la Tienda'
                : 'Configuración de la Tienda y Tasa de Cambio'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {section === 'rates'
              ? 'Elige entre Tasa Oficial BCV (formato MASTECH), Binance P2P USDT/VES en tiempo real o tasa manual.'
              : section === 'store'
                ? 'Personaliza el nombre público, enlace de WhatsApp, subtítulo del banner y método de entrega por defecto.'
                : 'Elige entre Tasa Oficial BCV (formato MASTECH), Binance P2P USDT/VES en tiempo real o tasa manual.'}
          </p>
        </div>

        {showStoreSection && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="store-name" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Nombre de tu tienda *
                </label>
                <input
                  id="store-name"
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="store-whatsapp" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  WhatsApp (con código de país)
                </label>
                <input
                  id="store-whatsapp"
                  type="text"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="Ej: 584121234567"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Enlace: <span className="text-emerald-400">wa.me/{cleanPhone || 'tu-numero'}</span>
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="store-tagline" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Descripción / Subtítulo del banner
              </label>
              <input
                id="store-tagline"
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="store-method" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Método de entrega por defecto
              </label>
              <input
                id="store-method"
                type="text"
                value={defaultDeliveryMethod}
                onChange={(e) => setDefaultDeliveryMethod(e.target.value)}
                placeholder="Giftcard / Recarga"
                className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
          </div>
        )}

        {showRatesSection && (
          <div className={`space-y-4 ${showStoreSection ? 'border-t border-white/10 pt-4' : ''}`}>
            <h3 className="font-display text-sm font-bold text-emerald-400">
              Modo de Tasa de Cambio
            </h3>

          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setRateMode('bcv-auto')}
              className={`rounded-xl border p-3.5 text-left transition ${
                rateMode === 'bcv-auto'
                  ? 'border-sky-400/60 bg-sky-500/15 shadow-lg shadow-sky-950/30'
                  : 'border-white/10 bg-[#0B0E11] hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-white">
                  Tasa BCV Diaria
                </span>
                <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300 uppercase">
                  MASTECH
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Sincronización automática diaria en horario BCV Venezuela.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setRateMode('binance-p2p')}
              className={`rounded-xl border p-3.5 text-left transition ${
                rateMode === 'binance-p2p'
                  ? 'border-amber-400/60 bg-amber-500/15 shadow-lg shadow-amber-950/30'
                  : 'border-white/10 bg-[#0B0E11] hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-white">
                  Binance P2P (USDT)
                </span>
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 uppercase">
                  LIVE
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Cotización USDT/VES en vivo (Compra Ask, Venta Bid o Promedio).
              </p>
            </button>

            <button
              type="button"
              onClick={() => setRateMode('manual')}
              className={`rounded-xl border p-3.5 text-left transition ${
                rateMode === 'manual'
                  ? 'border-emerald-500/60 bg-[#107C10]/20 shadow-lg shadow-emerald-950/30'
                  : 'border-white/10 bg-[#0B0E11] hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-white">
                  Tasa Manual
                </span>
                <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-300 uppercase">
                  FIJA
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Define manualmente tu moneda local, símbolo y tasa fija.
              </p>
            </button>
          </div>

          {rateMode === 'bcv-auto' && (
            <div className="space-y-4 rounded-xl border border-sky-400/25 bg-sky-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-sky-400" />
                    <span className="text-xs font-bold tracking-wider text-sky-300 uppercase">
                      Estado BCV en vivo
                    </span>
                  </div>
                  <div className="mt-1 font-display text-2xl font-bold text-white">
                    {bcvState.rate > 0 ? formatBs(bcvState.rate) : 'No disponible'}
                  </div>
                  <div className="mt-1 space-y-0.5 text-[11px] text-slate-300">
                    <div>
                      {bcvUpdatedLabel} • Fuente:{' '}
                      <span className="text-sky-300">{BCV_SOURCE_LABELS[bcvState.source]}</span>
                    </div>
                    {hasNext && (
                      <div className="font-semibold text-amber-300">
                        Próxima ({formatShortEsDate(bcvState.nextDate)}):{' '}
                        {formatBs(bcvState.nextRate)}
                      </div>
                    )}
                    {!hasNext && veInfo.isWeekend && bcvState.rate > 0 && (
                      <div className="text-sky-300">
                        Fin de semana (Lun–Vie · vigente tasa del viernes)
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void onRefreshBcv()}
                  disabled={bcvState.loading}
                  className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3.5 py-2 text-xs font-bold text-sky-100 transition hover:bg-sky-500/30 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${bcvState.loading ? 'animate-spin' : ''}`}
                  />
                  <span>{bcvState.loading ? 'Consultando...' : 'Actualizar BCV ahora'}</span>
                </button>
              </div>

              {bcvState.error && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  {bcvState.error}
                </div>
              )}

              <div>
                <label
                  htmlFor="fallback-rate-bcv"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  Tasa de respaldo offline (Bs. / USD)
                </label>
                <input
                  id="fallback-rate-bcv"
                  type="number"
                  step="any"
                  min="0.0001"
                  required
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  className="w-full max-w-xs rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Solo se usa si tanto DolarApi como el respaldo de red fallan al mismo tiempo.
                </p>
              </div>
            </div>
          )}

          {rateMode === 'binance-p2p' && (
            <div className="space-y-4 rounded-xl border border-amber-400/30 bg-amber-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Coins className="h-4 w-4 text-amber-400" />
                    <span className="text-xs font-bold tracking-wider text-amber-300 uppercase">
                      Estado Binance P2P en vivo
                    </span>
                  </div>
                  <div className="mt-1 font-display text-2xl font-bold text-white">
                    {liveBinanceRate > 0 ? formatBs(liveBinanceRate) : 'No disponible'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-300">
                    {binanceUpdatedLabel} • Fuente:{' '}
                    <span className="text-amber-300">
                      {BINANCE_SOURCE_LABELS[binanceState.source]}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void onRefreshBinance()}
                  disabled={binanceState.loading}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/20 px-3.5 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-500/30 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${binanceState.loading ? 'animate-spin' : ''}`}
                  />
                  <span>{binanceState.loading ? 'Consultando...' : 'Actualizar P2P ahora'}</span>
                </button>
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold text-slate-300">
                  Referencia de precio P2P a aplicar:
                </span>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {BINANCE_PRICE_OPTIONS.map((opt) => {
                    const optRate = pickBinanceRate(binanceState, opt);
                    const isSelected = binancePriceType === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setBinancePriceType(opt)}
                        className={`rounded-xl border px-3 py-2.5 text-left transition ${
                          isSelected
                            ? 'border-amber-400/60 bg-amber-500/20 text-white'
                            : 'border-white/10 bg-[#0B0E11] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <div className="text-[11px] font-semibold text-amber-300">
                          {BINANCE_PRICE_TYPE_LABELS[opt]}
                        </div>
                        <div className="mt-0.5 font-display text-sm font-bold text-white">
                          {optRate > 0 ? formatBs(optRate) : '—'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {binanceState.error && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  {binanceState.error}
                </div>
              )}

              <div>
                <label
                  htmlFor="fallback-rate-p2p"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  Tasa de respaldo offline (Bs. / USD)
                </label>
                <input
                  id="fallback-rate-p2p"
                  type="number"
                  step="any"
                  min="0.0001"
                  required
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  className="w-full max-w-xs rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>
          )}

          {rateMode === 'manual' && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="currency-symbol" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Símbolo *
                </label>
                <input
                  id="currency-symbol"
                  type="text"
                  required
                  value={localCurrencySymbol}
                  onChange={(e) => setLocalCurrencySymbol(e.target.value)}
                  placeholder="Bs. / COP / MXN"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="currency-code" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Código *
                </label>
                <input
                  id="currency-code"
                  type="text"
                  required
                  value={localCurrencyCode}
                  onChange={(e) => setLocalCurrencyCode(e.target.value)}
                  placeholder="VES / COP / MXN"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white uppercase focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="exchange-rate" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Tasa (1 USD =) *
                </label>
                <input
                  id="exchange-rate"
                  type="number"
                  step="any"
                  min="0.0001"
                  required
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  className="w-full rounded-xl border border-emerald-500/40 bg-[#0B0E11] px-3.5 py-2.5 text-sm font-bold text-emerald-300 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="currency-decimals" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Decimales
                </label>
                <select
                  id="currency-decimals"
                  value={localDecimals}
                  onChange={(e) => setLocalDecimals(Number(e.target.value) === 0 ? 0 : 2)}
                  className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-emerald-500/60 focus:outline-none"
                >
                  <option value={2}>2 decimales (ej. 50.00)</option>
                  <option value={0}>Sin decimales (ej. 4,200)</option>
                </select>
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-[#0B0E11] p-3.5 transition hover:border-white/20">
            <input
              type="checkbox"
              checked={showRateBadge}
              onChange={(e) => setShowRateBadge(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#107C10]"
            />
            <div className="flex-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                {showRateBadge ? (
                  <Eye className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                )}
                <span>Mostrar etiqueta de tasa en la tienda pública y WhatsApp</span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Si la desactivas, tus clientes verán solo los precios finales en USD y Bs. sin mostrar el nombre ni el valor de la tasa usada.
              </p>
            </div>
          </label>
        </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#107C10] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Guardando...' : 'Guardar configuración'}</span>
          </button>

          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>¡Configuración guardada!</span>
            </span>
          )}
        </div>
      </div>

      {showRatesSection && (
        <aside className="h-fit space-y-4 rounded-2xl border border-white/[0.08] bg-[#13181F] p-5">
          <h3 className="font-display text-sm font-bold text-white">Vista previa en vivo</h3>
          <p className="text-xs text-slate-400">
            {rateMode === 'bcv-auto'
              ? `Conversión BCV usando ${formatBs(activePreviewRate)}:`
              : rateMode === 'binance-p2p'
                ? `Conversión Binance P2P (${BINANCE_PRICE_TYPE_LABELS[binancePriceType]}) usando ${formatBs(activePreviewRate)}:`
                : 'Así verán tus clientes la conversión con tu tasa manual:'}
          </p>

          <div className="space-y-2.5 rounded-xl border border-white/5 bg-[#0B0E11] p-4">
            {[10, 30, 60].map((usd) => (
              <div
                key={usd}
                className="flex items-center justify-between border-b border-white/5 pb-2 last:border-none last:pb-0"
              >
                <span className="font-display text-sm font-bold text-white">${usd}.00 USD</span>
                <span className="text-sm font-semibold text-emerald-400">
                  {formatLocalAmount(usd * activePreviewRate, previewSettings)}
                </span>
              </div>
            ))}
          </div>
        </aside>
      )}
    </form>
  );
}
