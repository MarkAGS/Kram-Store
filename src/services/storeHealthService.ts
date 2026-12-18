import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { CompatiblePlatform } from '../types/catalog';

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
    // ignore
  }
}

export async function saveHealthReportToCloud(report: StoreHealthReport): Promise<void> {
  writeLocalCachedHealth(report);
  if (!isFirebaseConfigured || !db) return;
  try {
    await setDoc(doc(db, 'system', 'health'), {
      ranAt: report.ranAt,
      durationMs: report.durationMs,
      status: report.status,
      summary: report.summary,
      alerts: report.alerts.slice(0, 100),
      newPromos: report.newPromos.slice(0, 50),
      updatedAt: report.updatedAt || Date.now(),
    });
  } catch {
    // Non-blocking if rules are not yet deployed
  }
}

export async function fetchLatestStoreHealth(): Promise<StoreHealthReport | null> {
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

  return readLocalCachedHealth();
}

export async function triggerLocalStoreMaintenance(options: {
  applyUpdates?: boolean;
  autoAddPromos?: boolean;
}): Promise<StoreHealthReport> {
  const params = new URLSearchParams();
  if (options.applyUpdates) params.set('apply', '1');
  if (options.autoAddPromos) params.set('autoAddPromos', '1');

  const res = await fetch(`/api/store-health-run?${params.toString()}`, {
    method: 'POST',
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`No se pudo ejecutar el motor (HTTP ${res.status}).`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'El motor en vivo desde el navegador requiere el servidor local activo (`npm run dev`).'
    );
  }

  const data = (await res.json()) as { report?: StoreHealthReport; error?: string };
  if (!data.report) {
    throw new Error(data.error || 'El motor no devolvió un reporte válido.');
  }

  await saveHealthReportToCloud(data.report);
  return data.report;
}
