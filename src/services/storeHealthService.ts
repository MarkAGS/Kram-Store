import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { auth } from '../lib/firebaseAuth';
import { CompatiblePlatform, Game, StoreSettings } from '../types/catalog';
import { calculateGamePricing } from '../utils/pricingEngine';
import { batchSyncGamePrices, createGame, GamePriceSyncUpdate } from './catalogService';

export interface StoreHealthAlert {
  severity: 'error' | 'warning' | 'info';
  category: 'pricing' | 'cover' | 'rates' | 'system';
  title: string;
  detail: string;
}

export interface DetectedPromoItem {
  xboxProductId: string;
  name: string;
  coverUrl: string;
  priceTry: number;
  msrpTry: number;
  discountPct: number;
  refPriceUsd: number;
  compatiblePlatforms: CompatiblePlatform[];
  optimizedXs?: boolean;
  region: 'TR+US' | 'TR' | 'US';
}

export interface StoreHealthSummary {
  totalGames: number;
  syncedPrices: number;
  priceChanges: number;
  activeOffers: number;
  newPromosDetected: number;
  newPromosImported: number;
  checkedCovers: number;
  brokenCovers: number;
  unavailableInTr: number;
  bcvOk: boolean;
  bcvRate: number;
  binanceOk: boolean;
  binanceRate: number;
  appliedToLocalFiles: boolean;
  appliedToCloudCount?: number;
  executionMode?: 'cloud' | 'local';
}

export interface StoreHealthReport {
  ranAt: string;
  durationMs: number;
  status: 'ok' | 'warning' | 'error';
  summary: StoreHealthSummary;
  alerts: StoreHealthAlert[];
  newPromos: DetectedPromoItem[];
  updatedAt: number;
}

export interface StorePriceSyncPatch {
  gameId: string;
  xboxProductId: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  compatiblePlatforms: CompatiblePlatform[];
}

export interface StoreMaintenanceRunResult {
  report: StoreHealthReport;
  executionMode: 'cloud' | 'local';
  appliedToCloudCount: number;
  importedToCloudCount: number;
  savedToCloud: boolean;
  cloudError?: string;
}

const LOCAL_HEALTH_KEY = 'catalogo_store_health_v1';

function readLocalCachedHealth(): StoreHealthReport | null {
  try {
    const raw = localStorage.getItem(LOCAL_HEALTH_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoreHealthReport;
  } catch {
    return null;
  }
}

function writeLocalCachedHealth(report: StoreHealthReport): void {
  try {
    localStorage.setItem(LOCAL_HEALTH_KEY, JSON.stringify(report));
  } catch {
    // ignore storage quota errors
  }
}

export async function saveHealthReportToCloud(
  report: StoreHealthReport
): Promise<{ savedToCloud: boolean; cloudError?: string }> {
  writeLocalCachedHealth(report);
  if (!isFirebaseConfigured || !db) {
    return { savedToCloud: false };
  }
  try {
    await setDoc(doc(db, 'system', 'health'), {
      ranAt: report.ranAt,
      durationMs: Math.max(0, Math.min(600_000, Number(report.durationMs) || 0)),
      status: report.status,
      summary: report.summary,
      alerts: report.alerts.slice(0, 100),
      newPromos: report.newPromos.slice(0, 50),
      updatedAt: report.updatedAt || Date.now(),
    });
    return { savedToCloud: true };
  } catch (err) {
    const code = (err as { code?: string })?.code;
    return {
      savedToCloud: false,
      cloudError:
        code === 'permission-denied'
          ? 'El reporte se guardó en este navegador, pero Firestore bloqueó `system/health` (despliega `firestore.rules` para guardarlo en la nube).'
          : err instanceof Error
            ? err.message
            : 'No se pudo guardar el reporte en Firestore.',
    };
  }
}

export async function fetchLatestStoreHealth(): Promise<StoreHealthReport | null> {
  if (import.meta.env.DEV) {
    try {
      const res = await fetch('/api/store-health', { cache: 'no-store' });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = (await res.json()) as { report?: StoreHealthReport | null };
        if (data.report) {
          writeLocalCachedHealth(data.report);
          return data.report;
        }
      }
    } catch {
      // fallback to cloud/cache
    }
  }

  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'system', 'health'));
      if (snap.exists()) {
        const cloud = snap.data() as StoreHealthReport;
        writeLocalCachedHealth(cloud);
        return cloud;
      }
    } catch {
      // fallback to local cache
    }
  }

  const cached = readLocalCachedHealth();
  if (cached) return cached;

  try {
    const bundled = (await import('../data/storeHealthReport.json')).default as StoreHealthReport;
    if (bundled && typeof bundled.ranAt === 'string' && bundled.summary) {
      return bundled;
    }
  } catch {
    // no bundled snapshot
  }

  return null;
}

export interface TriggerStoreMaintenanceOptions {
  applyUpdates?: boolean;
  autoAddPromos?: boolean;
  catalogGames?: Game[];
  rawSettings?: StoreSettings;
}

export async function triggerStoreMaintenance(
  options: TriggerStoreMaintenanceOptions
): Promise<StoreMaintenanceRunResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (isFirebaseConfigured) {
    const currentUser = auth?.currentUser;
    if (!currentUser) {
      throw new Error(
        'Tu sesión de administrador no está activa. Recarga la página e inicia sesión nuevamente.'
      );
    }
    const idToken = await currentUser.getIdToken();
    headers.Authorization = `Bearer ${idToken}`;
  }

  const catalogGames = options.catalogGames ?? [];
  const catalogItems = catalogGames.map((g) => ({
    id: g.id,
    xboxProductId: g.xboxProductId ?? '',
    name: g.name,
    priceTry: g.priceTry ?? 0,
    msrpTry: g.msrpTry ?? 0,
    refPriceUsd: g.refPriceUsd ?? 0,
    // Omit base64 data URLs to keep the serverless payload small and fast
    coverUrl: /^https?:\/\//i.test(g.coverUrl) ? g.coverUrl : '',
    compatiblePlatforms: g.compatiblePlatforms ?? [],
  }));

  const res = await fetch('/api/store-health-run', {
    method: 'POST',
    cache: 'no-store',
    headers,
    body: JSON.stringify({
      applyUpdates: Boolean(options.applyUpdates),
      autoAddPromos: Boolean(options.autoAddPromos),
      verifyCovers: true,
      catalogItems,
    }),
  });

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!res.ok) {
    if (isJson) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      if (errData.error) {
        throw new Error(errData.error);
      }
    }
    throw new Error(`No se pudo ejecutar el motor (HTTP ${res.status}).`);
  }

  if (!isJson) {
    throw new Error('El servidor no devolvió una respuesta JSON válida al ejecutar el motor.');
  }

  const data = (await res.json()) as {
    report?: StoreHealthReport;
    priceUpdates?: StorePriceSyncPatch[];
    executionMode?: 'cloud' | 'local';
    error?: string;
  };

  if (!data.report) {
    throw new Error(data.error || 'El motor no devolvió un reporte válido.');
  }

  const executionMode: 'cloud' | 'local' =
    data.executionMode === 'local' ? 'local' : 'cloud';
  const report: StoreHealthReport = {
    ...data.report,
    summary: {
      ...data.report.summary,
      executionMode,
    },
  };

  let appliedToCloudCount = 0;
  let importedToCloudCount = 0;
  const syncErrors: string[] = [];

  if (options.applyUpdates && Array.isArray(data.priceUpdates) && data.priceUpdates.length > 0) {
    const gameById = new Map(catalogGames.map((g) => [g.id, g]));
    const syncBatch: GamePriceSyncUpdate[] = [];

    for (const patch of data.priceUpdates) {
      const existing = gameById.get(patch.gameId);
      if (!existing) continue;

      let nextPriceUsd: number | undefined;
      if (existing.priceMode === 'auto-tr' && options.rawSettings) {
        const pricing = calculateGamePricing(
          {
            priceUsd: existing.priceUsd,
            priceMode: 'auto-tr',
            priceTry: patch.priceTry,
            msrpTry: patch.msrpTry,
            refPriceUsd: patch.refPriceUsd,
          },
          options.rawSettings.turkeyPricing
        );
        if (Math.abs(existing.priceUsd - pricing.finalPriceUsd) >= 0.01) {
          nextPriceUsd = pricing.finalPriceUsd;
        }
      }

      syncBatch.push({
        id: existing.id,
        priceTry: patch.priceTry,
        msrpTry: patch.msrpTry,
        refPriceUsd: patch.refPriceUsd,
        priceUsd: nextPriceUsd,
        compatiblePlatforms: patch.compatiblePlatforms,
      });
    }

    if (syncBatch.length > 0) {
      try {
        const { updatedCount } = await batchSyncGamePrices(syncBatch);
        appliedToCloudCount = updatedCount;
        report.summary.appliedToCloudCount = updatedCount;
      } catch (err) {
        syncErrors.push(
          err instanceof Error
            ? `No se pudieron sincronizar precios en Firestore: ${err.message}`
            : 'No se pudieron sincronizar precios en Firestore.'
        );
      }
    }
  }

  if (
    options.applyUpdates &&
    options.autoAddPromos &&
    options.rawSettings &&
    report.newPromos.length > 0
  ) {
    const existingXboxIds = new Set(
      catalogGames
        .map((g) => (g.xboxProductId ?? '').trim().toUpperCase())
        .filter(Boolean)
    );
    const pendingPromos = report.newPromos.filter(
      (promo) => !existingXboxIds.has(promo.xboxProductId.toUpperCase())
    );

    for (const promo of pendingPromos) {
      try {
        const pricing = calculateGamePricing(
          {
            priceUsd: promo.refPriceUsd > 0 ? promo.refPriceUsd : 19.99,
            priceMode: 'auto-tr',
            priceTry: promo.priceTry,
            msrpTry: promo.msrpTry,
            refPriceUsd: promo.refPriceUsd,
          },
          options.rawSettings.turkeyPricing
        );
        await createGame({
          name: promo.name,
          priceUsd: pricing.finalPriceUsd,
          coverUrl: promo.coverUrl,
          platform: 'xbox',
          compatiblePlatforms: promo.compatiblePlatforms,
          deliveryMethod: options.rawSettings.defaultDeliveryMethod || 'Giftcard / Recarga',
          available: true,
          featured: promo.discountPct >= 50,
          priceMode: 'auto-tr',
          xboxProductId: promo.xboxProductId,
          priceTry: promo.priceTry,
          msrpTry: promo.msrpTry,
          refPriceUsd: promo.refPriceUsd,
        });
        importedToCloudCount += 1;
      } catch {
        // Continue importing remaining promos
      }
    }

    if (importedToCloudCount > 0) {
      report.summary.newPromosImported = importedToCloudCount;
    }
  }

  const cloudSave = await saveHealthReportToCloud(report);
  const combinedCloudError = [cloudSave.cloudError, ...syncErrors].filter(Boolean).join(' ');

  return {
    report,
    executionMode,
    appliedToCloudCount,
    importedToCloudCount,
    savedToCloud: cloudSave.savedToCloud,
    cloudError: combinedCloudError || undefined,
  };
}
