import { FormEvent, useEffect, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  CreditCard,
  Gift,
  RefreshCw,
  Save,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { formatBcvUpdatedTime } from '../../services/bcvService';
import { saveSettings } from '../../services/catalogService';
import { XboxLiveSyncState } from '../../services/xboxLiveSyncService';
import {
  PriceRounding,
  StoreSettings,
  TurkeyCostMode,
  TurkeyPricingConfig,
} from '../../types/catalog';
import { formatLocalPrice, formatUsd } from '../../utils/formatters';
import { calculateGamePricing, GiftGameCandidate } from '../../utils/pricingEngine';

interface TurkeyPricingFormProps {
  settings: StoreSettings;
  effectiveSettings: StoreSettings;
  liveSyncState: XboxLiveSyncState;
  onRefreshXboxPrices: () => Promise<unknown>;
  giftPool?: GiftGameCandidate[];
}

const SAMPLE_TRY_GAMES = [
  { name: 'Juego ≤ 50 ₺ (ej. MK11 Ultimate)', priceTry: 39.9, msrpTry: 399, refPriceUsd: 8.99 },
  { name: 'Juego 51–70 ₺ (ej. GTA IV)', priceTry: 59, msrpTry: 59, refPriceUsd: 19.99 },
  { name: 'Cyberpunk 2077 (Oferta -70%)', priceTry: 599.7, msrpTry: 1999, refPriceUsd: 17.99 },
  { name: 'Mortal Kombat 1 (1749 ₺)', priceTry: 1749, msrpTry: 1749, refPriceUsd: 49.99 },
  { name: 'Dead Space Remake (2899.99 ₺)', priceTry: 2899.99, msrpTry: 2899.99, refPriceUsd: 69.99 },
];

type CardFieldKey =
  | 'card50Usd'
  | 'card100Usd'
  | 'card300Usd'
  | 'card500Usd'
  | 'card1000Usd'
  | 'card1500Usd'
  | 'card3000Usd'
  | 'card5000Usd';

const COINSBEE_FIELDS: { key: CardFieldKey; label: string; id: string }[] = [
  { key: 'card50Usd', label: 'Coinsbee 50 TRY (USD)', id: 'card-50' },
  { key: 'card100Usd', label: 'Coinsbee 100 TRY (USD)', id: 'card-100' },
];

const TURGAME_FIELDS: { key: CardFieldKey; label: string; id: string }[] = [
  { key: 'card300Usd', label: 'Turgame 300 TL (USD)', id: 'card-300' },
  { key: 'card500Usd', label: 'Turgame 500 TL (USD)', id: 'card-500' },
  { key: 'card1000Usd', label: 'Turgame 1000 TL (USD)', id: 'card-1000' },
  { key: 'card1500Usd', label: 'Turgame 1500 TL (USD)', id: 'card-1500' },
  { key: 'card3000Usd', label: 'Turgame 3000 TL (USD)', id: 'card-3000' },
  { key: 'card5000Usd', label: 'Turgame 5000 TL (USD)', id: 'card-5000' },
];

export function TurkeyPricingForm({
  settings,
  effectiveSettings,
  liveSyncState,
  onRefreshXboxPrices,
  giftPool = [],
}: TurkeyPricingFormProps) {
  const [config, setConfig] = useState<TurkeyPricingConfig>(settings.turkeyPricing);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setConfig(settings.turkeyPricing);
  }, [settings.turkeyPricing]);

  const liraCostUsd = config.card1000Usd > 0 ? config.card1000Usd / 1000 : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const cardValues = [
      config.card50Usd,
      config.card100Usd,
      config.card300Usd,
      config.card500Usd,
      config.card1000Usd,
      config.card1500Usd,
      config.card3000Usd,
      config.card5000Usd,
    ];
    if (cardValues.some((val) => !Number.isFinite(val) || val <= 0)) {
      setError('Todas las giftcards (50 TRY a 5000 TL) deben tener un precio mayor a 0.');
      return;
    }

    if (config.minMarginUsd < 0 || config.maxMarginUsd < config.minMarginUsd) {
      setError('El margen máximo debe ser mayor o igual al margen mínimo.');
      return;
    }

    setSaving(true);
    try {
      await saveSettings({
        storeName: settings.storeName,
        tagline: settings.tagline,
        whatsappNumber: settings.whatsappNumber,
        localCurrencySymbol: settings.localCurrencySymbol,
        localCurrencyCode: settings.localCurrencyCode,
        exchangeRate: settings.exchangeRate,
        localDecimals: settings.localDecimals,
        defaultDeliveryMethod: settings.defaultDeliveryMethod,
        rateMode: settings.rateMode,
        binancePriceType: settings.binancePriceType,
        showRateBadge: settings.showRateBadge,
        turkeyPricing: config,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el motor de precios.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-5 rounded-2xl border border-white/10 bg-[#13181F] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Motor de Precios Xbox Región Turquía (TRY)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Combina automáticamente Coinsbee (50/100 TRY) y Turgame (300–5000 TL), aplica tu ganancia de $5–$10, techo competitivo USA / GG.deals y sugiere un juego de regalo cuando el sobrante lo permite.
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => setConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="h-4 w-4 rounded accent-[#107C10]"
            />
            <span>Motor activo</span>
          </label>
        </div>

        <div className="space-y-4 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-emerald-400">
              <CreditCard className="h-4 w-4" />
              <span>Costo de Giftcards Turquía (Coinsbee + Turgame)</span>
            </h3>
            <span className="rounded-lg bg-[#0B0E11] px-2.5 py-1 text-[11px] font-semibold text-slate-300">
              Ref. 1 TL ≈ ${liraCostUsd.toFixed(5)} USD
            </span>
          </div>

          <div className="space-y-3 rounded-xl border border-amber-400/20 bg-[#0B0E11]/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold tracking-wide text-amber-300 uppercase">
              <span>Coinsbee — Montos pequeños (50 / 100 TRY)</span>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold normal-case text-amber-200">
                <input
                  type="checkbox"
                  checked={config.smallCardsEnabled}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      smallCardsEnabled: e.target.checked,
                    }))
                  }
                  className="h-3.5 w-3.5 rounded accent-amber-500"
                />
                <span>
                  {config.smallCardsEnabled
                    ? 'Habilitadas (50 / 100 TRY)'
                    : 'Desactivadas (solo ≥ 300 TL)'}
                </span>
              </label>
            </div>
            <div className={`grid gap-3 sm:grid-cols-2 ${!config.smallCardsEnabled ? 'opacity-50' : ''}`}>
              {COINSBEE_FIELDS.map((field) => (
                <div key={field.key}>
                  <label htmlFor={field.id} className="mb-1 block text-xs font-semibold text-slate-300">
                    {field.label}
                  </label>
                  <input
                    id={field.id}
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={config[field.key]}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        [field.key]: Number.parseFloat(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#13181F] px-3.5 py-2 text-sm text-white focus:border-amber-400/60 focus:outline-none"
                  />
                </div>
              ))}
            </div>
            {!config.smallCardsEnabled && (
              <p className="text-[11px] text-amber-200/90">
                Sin tarjetas de 50/100 TRY, el motor calcula con base mínima de 300 TL (o proporcional para combo si activas consumo mínimo abajo).
              </p>
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-emerald-500/20 bg-[#0B0E11]/70 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wide text-emerald-300 uppercase">
              <span>Turgame — Montos medianos y grandes (300 a 5000 TL)</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {TURGAME_FIELDS.map((field) => (
                <div key={field.key}>
                  <label htmlFor={field.id} className="mb-1 block text-xs font-semibold text-slate-300">
                    {field.label}
                  </label>
                  <input
                    id={field.id}
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={config[field.key]}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        [field.key]: Number.parseFloat(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#13181F] px-3.5 py-2 text-sm text-white focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 pt-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={() =>
                setConfig((prev) => ({ ...prev, costMode: 'giftcard-pack' as TurkeyCostMode }))
              }
              className={`rounded-xl border p-3 text-left transition ${
                config.costMode === 'giftcard-pack'
                  ? 'border-emerald-500/60 bg-[#107C10]/20'
                  : 'border-white/10 bg-[#0B0E11] hover:border-white/20'
              }`}
            >
              <div className="text-xs font-bold text-white">
                Por Giftcards exactas (Coinsbee + Turgame — Recomendado)
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Prioriza usar la menor cantidad de giftcards posible y convierte el sobrante en un juego de regalo.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setConfig((prev) => ({ ...prev, costMode: 'per-lira' as TurkeyCostMode }))}
              className={`rounded-xl border p-3 text-left transition ${
                config.costMode === 'per-lira'
                  ? 'border-amber-400/60 bg-amber-500/15'
                  : 'border-white/10 bg-[#0B0E11] hover:border-white/20'
              }`}
            >
              <div className="text-xs font-bold text-white">Por Lira proporcional</div>
              <p className="mt-1 text-[11px] text-slate-400">
                Multiplica el precio en ₺ exacto por el costo por lira de la tarjeta de 1000 TL.
              </p>
            </button>
          </div>
        </div>

        <div className="space-y-4 border-t border-white/10 pt-4">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-emerald-400">
            <TrendingUp className="h-4 w-4" />
            <span>Margen de Ganancia y Techo Competitivo</span>
          </h3>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="min-margin" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Margen mínimo (USD)
              </label>
              <input
                id="min-margin"
                type="number"
                step="0.5"
                min="0"
                required
                value={config.minMarginUsd}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    minMarginUsd: Number.parseFloat(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm font-bold text-emerald-300 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="max-margin" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Margen máximo (USD)
              </label>
              <input
                id="max-margin"
                type="number"
                step="0.5"
                min="0"
                required
                value={config.maxMarginUsd}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    maxMarginUsd: Number.parseFloat(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm font-bold text-emerald-300 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="rounding-select" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Redondeo comercial
              </label>
              <select
                id="rounding-select"
                value={config.rounding}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, rounding: e.target.value as PriceRounding }))
                }
                className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-emerald-500/60 focus:outline-none"
              >
                <option value="dot99">Terminar en .99 (ej. $16.99)</option>
                <option value="whole">Entero arriba (ej. $17.00)</option>
                <option value="none">Exacto (2 decimales)</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B0E11] p-3.5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={config.competitiveCapEnabled}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, competitiveCapEnabled: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 rounded accent-[#107C10]"
              />
              <div className="flex-1">
                <div className="text-xs font-semibold text-white">
                  Mantener precio competitivo por debajo de USA / GG.deals
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Si el juego tiene precio de referencia USA/GG.deals, limita tu precio de venta para quedar por debajo (sin bajar nunca de tu margen mínimo).
                </p>
              </div>
            </label>

            {config.competitiveCapEnabled && (
              <div className="mt-3 flex items-center gap-3 pl-7">
                <label htmlFor="undercut-pct" className="text-xs text-slate-300">
                  Descuento objetivo vs USA:
                </label>
                <input
                  id="undercut-pct"
                  type="number"
                  step="1"
                  min="0"
                  max="60"
                  value={config.competitiveUndercutPct}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      competitiveUndercutPct: Number.parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="w-20 rounded-lg border border-white/10 bg-[#13181F] px-2.5 py-1.5 text-xs font-bold text-emerald-300 focus:outline-none"
                />
                <span className="text-xs text-slate-400">% menos</span>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-200">
              <input
                type="checkbox"
                checked={config.showDiscountBadge}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, showDiscountBadge: e.target.checked }))
                }
                className="h-4 w-4 rounded accent-[#107C10]"
              />
              <span>Mostrar etiqueta de oferta (-%) en las carátulas de la tienda pública</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-amber-200">
              <input
                type="checkbox"
                checked={config.showGiftGameBadge}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, showGiftGameBadge: e.target.checked }))
                }
                className="h-4 w-4 rounded accent-amber-500"
              />
              <span>
                Mostrar etiqueta &quot;+ Juego de regalo&quot; en la tienda cuando el sobrante cubra otro juego
              </span>
            </label>
          </div>

          <div className="space-y-3 rounded-xl border border-amber-400/25 bg-[#0B0E11] p-3.5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={config.minOrderEnabled}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, minOrderEnabled: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 rounded accent-amber-500"
              />
              <div className="flex-1">
                <div className="text-xs font-semibold text-amber-200">
                  Consumo mínimo en carrito para juegos económicos
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Ideal cuando no tienes tarjetas menores a 300 TL: mantiene precios atractivos y exige al cliente alcanzar un consumo mínimo (ej. $10 USD) combinando juegos, sin mostrar detalles internos de recarga.
                </p>
              </div>
            </label>

            {config.minOrderEnabled && (
              <div className="space-y-3 pl-7">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="min-order-usd" className="mb-1 block text-xs font-semibold text-slate-300">
                      Consumo mínimo del pedido (USD)
                    </label>
                    <input
                      id="min-order-usd"
                      name="minOrderUsd"
                      type="number"
                      step="0.5"
                      min="1"
                      max="500"
                      value={config.minOrderUsd}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          minOrderUsd: Math.min(500, Math.max(0, Number.parseFloat(e.target.value) || 0)),
                        }))
                      }
                      className="w-full rounded-lg border border-amber-400/30 bg-[#13181F] px-3 py-1.5 text-xs font-bold text-amber-300 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="min-order-discount-pct" className="mb-1 block text-xs font-semibold text-slate-300">
                      Descuento al cumplir consumo mínimo (%)
                    </label>
                    <input
                      id="min-order-discount-pct"
                      name="minOrderDiscountPct"
                      type="number"
                      step="1"
                      min="0"
                      max="50"
                      value={config.minOrderDiscountPct}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          minOrderDiscountPct: Math.min(
                            50,
                            Math.max(0, Number.parseFloat(e.target.value) || 0)
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-emerald-500/30 bg-[#13181F] px-3 py-1.5 text-xs font-bold text-emerald-300 focus:outline-none"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  Visible al cliente como &quot;Disponible bajo consumo mín. de ${config.minOrderUsd} USD&quot;
                  {config.minOrderDiscountPct > 0
                    ? ` — Al completar ${formatUsd(config.minOrderUsd)}, se descuenta ${config.minOrderDiscountPct}% automático en el carrito.`
                    : '.'}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-white/10 bg-[#0B0E11] p-3.5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={config.autoPublishDeals}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, autoPublishDeals: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 rounded accent-[#107C10]"
              />
              <div className="flex-1">
                <div className="text-xs font-semibold text-white">
                  Publicar ofertas nuevas de Xbox Turquía automáticamente
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Trae juegos completos en oferta desde Xbox Turquía con su carátula HD oficial y los muestra en la pestaña &quot;Ofertas Xbox&quot; sin intervención manual.
                </p>
              </div>
            </label>

            <div className="grid gap-3 pl-7 sm:grid-cols-2">
              <div>
                <label htmlFor="deals-min-discount" className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Descuento mínimo (%)
                </label>
                <input
                  id="deals-min-discount"
                  type="number"
                  step="5"
                  min="0"
                  max="95"
                  value={config.dealsMinDiscount}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      dealsMinDiscount: Math.min(95, Math.max(0, Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#13181F] px-3 py-1.5 text-xs font-bold text-emerald-300 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="deals-max-count" className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Tope de ofertas automáticas
                </label>
                <input
                  id="deals-max-count"
                  type="number"
                  step="1"
                  min="1"
                  max="60"
                  value={config.dealsMaxCount}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      dealsMaxCount: Math.min(60, Math.max(1, Number(e.target.value) || 25)),
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-[#13181F] px-3 py-1.5 text-xs font-bold text-white focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-sky-400/25 bg-sky-500/5 p-4 text-xs text-slate-300">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-semibold text-sky-300">
                <Sparkles className="h-4 w-4" />
                <span>Sincronización Automática Xbox Store Turquía</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Se actualiza automáticamente cada 6 horas y al abrir la tienda
                {liveSyncState.syncedAt
                  ? ` • ${formatBcvUpdatedTime(liveSyncState.syncedAt)} (${liveSyncState.updatedCount} títulos en vivo)`
                  : ''}
                .
              </p>
            </div>

            <button
              type="button"
              onClick={() => void onRefreshXboxPrices()}
              disabled={liveSyncState.loading}
              className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3.5 py-2 text-xs font-bold text-sky-100 transition hover:bg-sky-500/30 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${liveSyncState.loading ? 'animate-spin' : ''}`}
              />
              <span>
                {liveSyncState.loading ? 'Sincronizando...' : 'Sincronizar Xbox Turquía ahora'}
              </span>
            </button>
          </div>
          {liveSyncState.error && (
            <p className="mt-2 text-[11px] text-amber-300">
              Nota: {liveSyncState.error} (usando caché local).
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#107C10] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Guardando...' : 'Guardar reglas de precios'}</span>
          </button>

          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>¡Precios recalculados en todo el catálogo!</span>
            </span>
          )}
        </div>
      </div>

      <aside className="h-fit space-y-4 rounded-2xl border border-white/10 bg-[#13181F] p-5">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-emerald-400" />
          <h3 className="font-display text-sm font-bold text-white">Simulador en vivo</h3>
        </div>
        <p className="text-xs text-slate-400">
          Ejemplo de cálculo con Coinsbee + Turgame, sobrante en ₺, juego de regalo sugerido y tasa activa:
        </p>

        <div className="space-y-3">
          {SAMPLE_TRY_GAMES.map((sample) => {
            const breakdown = calculateGamePricing(
              {
                priceUsd: sample.refPriceUsd,
                priceMode: 'auto-tr',
                priceTry: sample.priceTry,
                msrpTry: sample.msrpTry,
                refPriceUsd: sample.refPriceUsd,
              },
              config,
              giftPool
            );

            return (
              <div
                key={sample.name}
                className="space-y-1.5 rounded-xl border border-white/5 bg-[#0B0E11] p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{sample.name}</span>
                  <span className="shrink-0 rounded bg-white/5 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                    {sample.priceTry.toFixed(2)} ₺
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 text-[11px] text-slate-400">
                  <span>{breakdown.giftcardPack.summaryLabel}</span>
                  <span className="shrink-0 font-semibold text-slate-200">
                    {formatUsd(breakdown.baseCostUsd)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>
                    Sobrante: {breakdown.giftcardPack.leftoverTry.toFixed(2)} ₺
                  </span>
                  <span className="font-semibold text-emerald-400">
                    Ganancia: +{formatUsd(breakdown.appliedMarginUsd)}
                  </span>
                </div>
                {breakdown.suggestedGiftGame && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-200">
                    <Gift className="h-3 w-3 shrink-0 text-amber-300" />
                    <span className="truncate">
                      Regalo sugerido: {breakdown.suggestedGiftGame.name} (
                      {breakdown.suggestedGiftGame.priceTry.toFixed(2)} ₺)
                    </span>
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-2 border-t border-white/5 pt-1.5">
                  <span className="font-display text-sm font-bold text-white">
                    Venta: {formatUsd(breakdown.finalPriceUsd)} USD
                  </span>
                  <div className="flex items-center gap-2">
                    {config.minOrderEnabled &&
                      config.minOrderUsd > 0 &&
                      breakdown.finalPriceUsd < config.minOrderUsd && (
                        <span className="rounded border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                          Consumo mín. {formatUsd(config.minOrderUsd)}
                        </span>
                      )}
                    <span className="text-[11px] font-semibold text-emerald-300">
                      {formatLocalPrice(breakdown.finalPriceUsd, effectiveSettings)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </form>
  );
}
