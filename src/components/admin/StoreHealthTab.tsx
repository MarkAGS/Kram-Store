import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  Flame,
  Image as ImageIcon,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import { formatBcvUpdatedTime, formatBs } from '../../services/bcvService';
import { createGame } from '../../services/catalogService';
import {
  DetectedPromoItem,
  fetchLatestStoreHealth,
  StoreHealthReport,
  triggerStoreMaintenance,
} from '../../services/storeHealthService';
import { Game, StoreSettings } from '../../types/catalog';
import { formatLocalPrice, formatUsd } from '../../utils/formatters';
import { getCoverPlatformBadge } from '../../utils/platformCompatibility';
import { calculateGamePricing } from '../../utils/pricingEngine';

interface StoreHealthTabProps {
  rawGames: Game[];
  existingXboxIds: Set<string>;
  rawSettings: StoreSettings;
  effectiveSettings: StoreSettings;
  isFirebaseConfigured?: boolean;
}

export function StoreHealthTab({
  rawGames,
  existingXboxIds,
  rawSettings,
  effectiveSettings,
  isFirebaseConfigured = false,
}: StoreHealthTabProps) {
  const [report, setReport] = useState<StoreHealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [applyUpdates, setApplyUpdates] = useState(true);
  const [autoAddPromos, setAutoAddPromos] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cloudWarning, setCloudWarning] = useState<string | null>(null);

  const isDevLocal = import.meta.env.DEV;

  useEffect(() => {
    let active = true;
    void fetchLatestStoreHealth()
      .then((rep) => {
        if (active) setReport(rep);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRunEngine = async () => {
    setError(null);
    setNotice(null);
    setCloudWarning(null);
    setRunning(true);
    try {
      const result = await triggerStoreMaintenance({
        applyUpdates,
        autoAddPromos,
        catalogGames: rawGames,
        rawSettings,
      });
      setReport(result.report);

      const parts: string[] = [];
      if (result.appliedToCloudCount > 0) {
        parts.push(
          `${result.appliedToCloudCount} juego${result.appliedToCloudCount === 1 ? '' : 's'} sincronizado${result.appliedToCloudCount === 1 ? '' : 's'} en ${isFirebaseConfigured ? 'Firestore' : 'catálogo local'}`
        );
      } else if (applyUpdates) {
        parts.push('todos los precios y plataformas ya estaban al día');
      }
      if (result.importedToCloudCount > 0) {
        parts.push(
          `${result.importedToCloudCount} promo${result.importedToCloudCount === 1 ? '' : 's'} nueva${result.importedToCloudCount === 1 ? '' : 's'} agregada${result.importedToCloudCount === 1 ? '' : 's'}`
        );
      }
      if (result.report.summary.appliedToLocalFiles) {
        parts.push('archivos JSON locales actualizados');
      }
      if (parts.length > 0) {
        setNotice(`Verificación completada: ${parts.join(' · ')}.`);
      }
      if (result.cloudError) {
        setCloudWarning(result.cloudError);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al ejecutar la verificación de la tienda.'
      );
    } finally {
      setRunning(false);
    }
  };

  const handleImportPromo = async (promo: DetectedPromoItem) => {
    setImportingId(promo.xboxProductId);
    try {
      const pricing = calculateGamePricing(
        {
          priceUsd: promo.refPriceUsd > 0 ? promo.refPriceUsd : 19.99,
          priceMode: 'auto-tr',
          priceTry: promo.priceTry,
          msrpTry: promo.msrpTry,
          refPriceUsd: promo.refPriceUsd,
        },
        rawSettings.turkeyPricing
      );
      await createGame({
        name: promo.name,
        priceUsd: pricing.finalPriceUsd,
        coverUrl: promo.coverUrl,
        platform: 'xbox',
        compatiblePlatforms: promo.compatiblePlatforms,
        deliveryMethod: rawSettings.defaultDeliveryMethod || 'Giftcard / Recarga',
        available: true,
        featured: promo.discountPct >= 50,
        priceMode: 'auto-tr',
        xboxProductId: promo.xboxProductId,
        priceTry: promo.priceTry,
        msrpTry: promo.msrpTry,
        refPriceUsd: promo.refPriceUsd,
      });
    } finally {
      setImportingId(null);
    }
  };

  const statusMeta =
    report?.status === 'ok'
      ? {
          label: 'Salud Óptima',
          badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
          Icon: CheckCircle2,
        }
      : report?.status === 'error'
        ? {
            label: 'Requiere Atención',
            badgeClass: 'border-red-500/40 bg-red-500/15 text-red-300',
            Icon: XCircle,
          }
        : {
            label: 'Con Advertencias',
            badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
            Icon: AlertTriangle,
          };

  const StatusIcon = statusMeta.Icon;

  const applyLabel = isDevLocal
    ? isFirebaseConfigured
      ? 'Sincronizar precios y plataformas en Firestore y archivos locales'
      : 'Actualizar precios y plataformas en los archivos locales'
    : 'Sincronizar precios y plataformas actualizados en Firestore';

  const autoAddLabel = isDevLocal
    ? isFirebaseConfigured
      ? 'Auto-agregar nuevas promociones al catálogo (Firestore + local)'
      : 'Auto-agregar nuevas promociones al catálogo base local'
    : 'Auto-agregar nuevas promociones detectadas al catálogo en Firestore';

  return (
    <div className="space-y-5">
      {/* Control Banner */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Activity className="h-5 w-5 text-emerald-400" />
              <h2 className="font-display text-lg font-bold text-white">
                Motor de Actualización Automática y Verificación
              </h2>
              {report && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}
                >
                  <StatusIcon className="h-3.5 w-3.5" />
                  <span>{statusMeta.label}</span>
                </span>
              )}
              {report?.summary.executionMode && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
                  <Cloud className="h-3 w-3" />
                  <span>
                    {report.summary.executionMode === 'cloud' ? 'Nube · Vercel' : 'Servidor Local'}
                  </span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Verifica precios reales en Microsoft Store (TR + USA) de tu catálogo activo, detecta nuevas promociones, comprueba carátulas y valida las APIs de BCV y Binance P2P.
            </p>
            {report && (
              <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-emerald-400" />
                  <span>
                    Última verificación: {formatBcvUpdatedTime(report.ranAt)} (
                    {(report.durationMs / 1000).toFixed(1)}s)
                  </span>
                </span>
                {typeof report.summary.appliedToCloudCount === 'number' &&
                  report.summary.appliedToCloudCount > 0 && (
                    <span className="text-emerald-300">
                      · {report.summary.appliedToCloudCount} actualizados en Firestore
                    </span>
                  )}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunEngine()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#107C10] px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600 disabled:opacity-60 sm:text-sm"
          >
            {running ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>{running ? 'Verificando tienda...' : 'Ejecutar verificación ahora'}</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-4 border-t border-white/[0.08] pt-3.5 text-xs text-slate-300">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={applyUpdates}
              onChange={(e) => setApplyUpdates(e.target.checked)}
              className="h-4 w-4 rounded accent-[#107C10]"
            />
            <span>{applyLabel}</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={autoAddPromos}
              disabled={!applyUpdates}
              onChange={(e) => setAutoAddPromos(e.target.checked)}
              className="h-4 w-4 rounded accent-amber-500 disabled:opacity-40"
            />
            <span>{autoAddLabel}</span>
          </label>
        </div>

        {notice && (
          <div className="mt-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-300">
            {notice}
          </div>
        )}

        {cloudWarning && (
          <div className="mt-3 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-200">
            {cloudWarning}
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
            {error}
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-10 text-center text-xs text-slate-400">
          Cargando último reporte de verificación...
        </div>
      ) : !report ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-10 text-center text-sm text-slate-400">
          Aún no hay un reporte guardado. Pulsa <strong>Ejecutar verificación ahora</strong> para auditar la tienda.
        </div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Precios TR verificados</span>
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-white">
                {report.summary.syncedPrices}/{report.summary.totalGames}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {report.summary.priceChanges} cambios · {report.summary.activeOffers} en oferta
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Carátulas revisadas</span>
                <ImageIcon className="h-4 w-4 text-sky-400" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-white">
                {report.summary.checkedCovers - report.summary.brokenCovers}/
                {report.summary.checkedCovers}
              </div>
              <div
                className={`mt-1 text-[11px] font-semibold ${
                  report.summary.brokenCovers > 0 ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {report.summary.brokenCovers > 0
                  ? `${report.summary.brokenCovers} con error`
                  : 'Todas responden HTTP 200'}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Nuevas promos TR+US</span>
                <Flame className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-amber-300">
                {report.summary.newPromosDetected}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {report.summary.newPromosImported > 0
                  ? `${report.summary.newPromosImported} importadas`
                  : 'Listas para importar en 1 clic'}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-4">
              <div className="text-xs text-slate-400">Estado APIs de Tasas</div>
              <div className="mt-2 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">BCV Oficial</span>
                  <span
                    className={`font-bold ${
                      report.summary.bcvOk ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {report.summary.bcvOk ? formatBs(report.summary.bcvRate) : 'Error'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Binance P2P</span>
                  <span
                    className={`font-bold ${
                      report.summary.binanceOk ? 'text-amber-300' : 'text-red-400'
                    }`}
                  >
                    {report.summary.binanceOk ? formatBs(report.summary.binanceRate) : 'Error'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Alerts */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-5">
            <h3 className="font-display text-sm font-bold text-white">
              Alertas detectadas ({report.alerts.length})
            </h3>
            {report.alerts.length === 0 ? (
              <p className="mt-2 text-xs text-emerald-300">
                Sin anomalías detectadas. Todos los juegos, carátulas muestreadas y tasas respondieron correctamente.
              </p>
            ) : (
              <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
                {report.alerts.map((alert, idx) => (
                  <div
                    key={`${alert.category}-${idx}`}
                    className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                      alert.severity === 'error'
                        ? 'border-red-500/35 bg-red-500/10 text-red-200'
                        : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    <div className="font-bold">{alert.title}</div>
                    <div className="mt-0.5 text-[11px] opacity-85">{alert.detail}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Detected New Promotions */}
          {report.newPromos.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#13181F]">
              <div className="border-b border-white/[0.08] px-5 py-3.5">
                <h3 className="font-display text-sm font-bold text-white">
                  Nuevas promociones detectadas en Xbox TR + USA ({report.newPromos.length})
                </h3>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {report.newPromos.map((promo) => {
                  const alreadyInCatalog = existingXboxIds.has(promo.xboxProductId.toUpperCase());
                  const badge = getCoverPlatformBadge(promo.compatiblePlatforms);
                  const pricing = calculateGamePricing(
                    {
                      priceUsd: promo.refPriceUsd > 0 ? promo.refPriceUsd : 19.99,
                      priceMode: 'auto-tr',
                      priceTry: promo.priceTry,
                      msrpTry: promo.msrpTry,
                      refPriceUsd: promo.refPriceUsd,
                    },
                    rawSettings.turkeyPricing
                  );

                  return (
                    <div
                      key={promo.xboxProductId}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={promo.coverUrl}
                          alt={promo.name}
                          className="h-14 w-10.5 shrink-0 rounded-lg bg-[#0B0E11] object-cover"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#107C10] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                              -{promo.discountPct}%
                            </span>
                            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                              {promo.region}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${badge.badgeClass}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <div className="truncate font-display text-sm font-bold text-white">
                            {promo.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2.5 text-xs text-slate-400">
                            <span className="font-mono text-amber-300">
                              {promo.priceTry.toFixed(2)} ₺
                            </span>
                            <span className="font-bold text-white">
                              Venta: {formatUsd(pricing.finalPriceUsd)}
                            </span>
                            <span className="text-emerald-400">
                              {formatLocalPrice(pricing.finalPriceUsd, effectiveSettings)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {alreadyInCatalog ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>En catálogo</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={importingId === promo.xboxProductId}
                          onClick={() => void handleImportPromo(promo)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#107C10] px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:opacity-60"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>
                            {importingId === promo.xboxProductId ? 'Agregando...' : 'Agregar'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Automation Info */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#13181F] p-5 text-xs text-slate-300">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Terminal className="h-4 w-4 text-emerald-400" />
          <span>Modos de ejecución y automatización</span>
        </div>
        <ul className="mt-2 list-inside list-disc space-y-1 text-slate-400">
          <li>
            <strong>En vivo desde Vercel (Nube):</strong> Protegido con tu sesión de administrador de Firebase. Audita tu catálogo actual en tiempo real, sincroniza precios y plataformas directo en Firestore y guarda el reporte en <code>system/health</code>.
          </li>
          <li>
            <strong>Prueba local desde terminal:</strong> <code>npm run verify:store</code> (solo audita) o <code>npm run sync:store</code> (audita y actualiza los JSON base del repositorio).
          </li>
          <li>
            <strong>Automático en GitHub Actions:</strong> Archivo <code>.github/workflows/store-auto-sync.yml</code> configurado con cron cada 6 horas.
          </li>
        </ul>
      </div>
    </div>
  );
}
