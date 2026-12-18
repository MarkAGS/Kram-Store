import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Flame,
  Gift,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { formatBcvUpdatedTime } from '../../services/bcvService';
import { createGame, saveSettings } from '../../services/catalogService';
import { XboxDealItem, XboxDealsState } from '../../services/xboxDealsService';
import { StoreSettings } from '../../types/catalog';
import { formatLocalPrice, formatUsd } from '../../utils/formatters';
import { getCoverPlatformBadge } from '../../utils/platformCompatibility';
import {
  buildEnebaSearchUrl,
  buildGgDealsSearchUrl,
  calculateGamePricing,
  GiftGameCandidate,
} from '../../utils/pricingEngine';

interface XboxDealsInboxProps {
  deals: XboxDealItem[];
  dealsState: XboxDealsState;
  onRefreshDeals: () => Promise<unknown>;
  existingXboxIds: Set<string>;
  rawSettings: StoreSettings;
  effectiveSettings: StoreSettings;
  giftPool?: GiftGameCandidate[];
}

export function XboxDealsInbox({
  deals,
  dealsState,
  onRefreshDeals,
  existingXboxIds,
  rawSettings,
  effectiveSettings,
  giftPool = [],
}: XboxDealsInboxProps) {
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importingAll, setImportingAll] = useState(false);
  const [togglingAuto, setTogglingAuto] = useState(false);

  const tp = rawSettings.turkeyPricing;
  const newDeals = deals.filter(
    (d) => !existingXboxIds.has(d.xboxProductId.toUpperCase())
  );

  const updateTurkeySetting = async (
    patch: Partial<StoreSettings['turkeyPricing']>
  ) => {
    setTogglingAuto(true);
    try {
      await saveSettings({
        storeName: rawSettings.storeName,
        tagline: rawSettings.tagline,
        whatsappNumber: rawSettings.whatsappNumber,
        localCurrencySymbol: rawSettings.localCurrencySymbol,
        localCurrencyCode: rawSettings.localCurrencyCode,
        exchangeRate: rawSettings.exchangeRate,
        localDecimals: rawSettings.localDecimals,
        defaultDeliveryMethod: rawSettings.defaultDeliveryMethod,
        rateMode: rawSettings.rateMode,
        binancePriceType: rawSettings.binancePriceType,
        showRateBadge: rawSettings.showRateBadge,
        turkeyPricing: {
          ...rawSettings.turkeyPricing,
          ...patch,
        },
      });
    } finally {
      setTogglingAuto(false);
    }
  };

  const handleImportDeal = async (deal: XboxDealItem) => {
    setImportingId(deal.xboxProductId);
    try {
      const pricing = calculateGamePricing(
        {
          priceUsd: deal.refPriceUsd > 0 ? deal.refPriceUsd : 19.99,
          priceMode: 'auto-tr',
          priceTry: deal.priceTry,
          msrpTry: deal.msrpTry,
          refPriceUsd: deal.refPriceUsd,
        },
        tp
      );

      await createGame({
        name: deal.title,
        priceUsd: pricing.finalPriceUsd,
        coverUrl: deal.coverUrl,
        platform: 'xbox',
        compatiblePlatforms: deal.compatiblePlatforms,
        deliveryMethod: rawSettings.defaultDeliveryMethod || 'Giftcard / Recarga',
        available: true,
        featured: deal.discountPercent >= 60,
        priceMode: 'auto-tr',
        xboxProductId: deal.xboxProductId,
        priceTry: deal.priceTry,
        msrpTry: deal.msrpTry,
        refPriceUsd: deal.refPriceUsd,
      });
    } finally {
      setImportingId(null);
    }
  };

  const handleImportAllNew = async () => {
    if (newDeals.length === 0) return;
    setImportingAll(true);
    try {
      for (const deal of newDeals) {
        await handleImportDeal(deal);
      }
    } finally {
      setImportingAll(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-emerald-500/25 bg-[#13181F] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-emerald-400" />
              <h2 className="font-display text-lg font-bold text-white">
                Ofertas Automáticas de Xbox Store Turquía
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Detecta juegos completos con descuento ≥ {tp.dealsMinDiscount}% (descarta DLCs y monedas) y obtiene su carátula HD oficial + precio calculado automáticamente.
              {dealsState.syncedAt
                ? ` • ${formatBcvUpdatedTime(dealsState.syncedAt)}`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void onRefreshDeals()}
              disabled={dealsState.loading}
              className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${dealsState.loading ? 'animate-spin' : ''}`}
              />
              <span>{dealsState.loading ? 'Buscando ofertas...' : 'Actualizar ofertas ahora'}</span>
            </button>

            {newDeals.length > 0 && (
              <button
                type="button"
                onClick={() => void handleImportAllNew()}
                disabled={importingAll}
                className="inline-flex items-center gap-2 rounded-xl bg-[#107C10] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600 disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {importingAll
                    ? 'Guardando...'
                    : `Guardar ${newDeals.length} nuevas en mi catálogo`}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-white">
            <input
              type="checkbox"
              disabled={togglingAuto}
              checked={tp.autoPublishDeals}
              onChange={(e) =>
                void updateTurkeySetting({ autoPublishDeals: e.target.checked })
              }
              className="h-4 w-4 rounded accent-[#107C10]"
            />
            <span>
              Publicar ofertas nuevas automáticamente en la tienda pública (sin aprobación manual)
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
            <label className="inline-flex items-center gap-1.5">
              <span>Desc. mín:</span>
              <select
                value={tp.dealsMinDiscount}
                disabled={togglingAuto}
                onChange={(e) =>
                  void updateTurkeySetting({ dealsMinDiscount: Number(e.target.value) })
                }
                className="rounded-lg border border-white/10 bg-[#0B0E11] px-2 py-1 text-xs font-bold text-emerald-300 focus:outline-none"
              >
                <option value={20}>20%</option>
                <option value={30}>30%</option>
                <option value={40}>40%</option>
                <option value={50}>50%</option>
                <option value={60}>60%</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5">
              <span>Tope:</span>
              <select
                value={tp.dealsMaxCount}
                disabled={togglingAuto}
                onChange={(e) =>
                  void updateTurkeySetting({ dealsMaxCount: Number(e.target.value) })
                }
                className="rounded-lg border border-white/10 bg-[#0B0E11] px-2 py-1 text-xs font-bold text-white focus:outline-none"
              >
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={35}>35</option>
                <option value={50}>50</option>
              </select>
            </label>
          </div>
        </div>

        {dealsState.error && (
          <p className="mt-3 text-xs text-amber-300">
            Nota: {dealsState.error}
          </p>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#13181F]">
        {deals.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            {dealsState.loading
              ? 'Consultando ofertas activas de Xbox Store Turquía...'
              : 'No se encontraron ofertas con el porcentaje mínimo actual. Prueba bajar el filtro o pulsar "Actualizar ofertas ahora".'}
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {deals.map((deal) => {
              const alreadySaved = existingXboxIds.has(
                deal.xboxProductId.toUpperCase()
              );
              const pricing = calculateGamePricing(
                {
                  id: deal.xboxProductId,
                  xboxProductId: deal.xboxProductId,
                  priceUsd: deal.refPriceUsd > 0 ? deal.refPriceUsd : 19.99,
                  priceMode: 'auto-tr',
                  priceTry: deal.priceTry,
                  msrpTry: deal.msrpTry,
                  refPriceUsd: deal.refPriceUsd,
                },
                tp,
                giftPool
              );

              return (
                <div
                  key={deal.xboxProductId}
                  className="flex flex-col gap-3 p-4 transition hover:bg-white/[0.02] lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <img
                      src={deal.coverUrl}
                      alt={deal.title}
                      loading="lazy"
                      className="h-18 w-13.5 shrink-0 rounded-lg bg-[#0B0E11] object-cover"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#107C10] px-2 py-0.5 text-[10px] font-extrabold text-white">
                          -{deal.discountPercent}%
                        </span>
                        {deal.compatiblePlatforms && deal.compatiblePlatforms.length > 0 && (() => {
                          const badge = getCoverPlatformBadge(deal.compatiblePlatforms);
                          return (
                            <span
                              title={badge.tooltip}
                              className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${badge.badgeClass}`}
                            >
                              {badge.label}
                            </span>
                          );
                        })()}
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                          TR: {deal.priceTry.toFixed(2)} ₺
                        </span>
                        {alreadySaved ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>En tu catálogo</span>
                          </span>
                        ) : tp.autoPublishDeals ? (
                          <span className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                            <Sparkles className="h-3 w-3" />
                            <span>Publicada automático</span>
                          </span>
                        ) : (
                          <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                            Pendiente de aprobar
                          </span>
                        )}
                      </div>

                      <h3 className="truncate font-display text-sm font-bold text-white sm:text-base">
                        {deal.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                        <span className="font-bold text-white">
                          Venta: {formatUsd(pricing.finalPriceUsd)} USD
                        </span>
                        <span className="font-semibold text-emerald-400">
                          {formatLocalPrice(pricing.finalPriceUsd, effectiveSettings)}
                        </span>
                        <span className="text-slate-400">
                          • Costo: {formatUsd(pricing.baseCostUsd)} (
                          {pricing.giftcardPack.summaryLabel})
                        </span>
                        {pricing.giftcardPack.leftoverTry > 0 && (
                          <span className="text-slate-400">
                            • Sobrante: {pricing.giftcardPack.leftoverTry.toFixed(2)} ₺
                          </span>
                        )}
                        <span className="font-semibold text-emerald-300">
                          • Ganancia: +{formatUsd(pricing.appliedMarginUsd)}
                        </span>
                        {deal.refPriceUsd > 0 && (
                          <span className="text-sky-300/90">
                            • Ref. USA: {formatUsd(deal.refPriceUsd)}
                          </span>
                        )}
                      </div>
                      {pricing.suggestedGiftGame && (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                          <Gift className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                          <span>
                            Regalo sugerido: {pricing.suggestedGiftGame.name} (
                            {pricing.suggestedGiftGame.priceTry.toFixed(2)} ₺)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    <a
                      href={buildGgDealsSearchUrl(deal.title)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0B0E11] px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 transition hover:border-sky-400/40 hover:bg-sky-500/10"
                    >
                      <span>GG.deals</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>

                    <a
                      href={buildEnebaSearchUrl(deal.title)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0B0E11] px-2.5 py-1.5 text-[11px] font-semibold text-purple-300 transition hover:border-purple-400/40 hover:bg-purple-500/10"
                    >
                      <span>Eneba</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>

                    {!alreadySaved && (
                      <button
                        type="button"
                        disabled={importingId === deal.xboxProductId}
                        onClick={() => void handleImportDeal(deal)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#107C10] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:opacity-60"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>
                          {importingId === deal.xboxProductId
                            ? 'Agregando...'
                            : 'Agregar a mi catálogo'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
