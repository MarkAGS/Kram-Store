import { CompatiblePlatform } from '../types/catalog';

const K_XBOX_LIVE = 'CATALOGO_XBOX_LIVE_PRICES_V1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export interface XboxLivePriceEntry {
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  title: string;
  coverUrl?: string;
  compatiblePlatforms?: CompatiblePlatform[];
  optimizedXs?: boolean;
}

export interface XboxLiveSyncState {
  syncedAt: string;
  updatedCount: number;
  loading: boolean;
  available: boolean;
  error: string | null;
}

export interface XboxSearchResult {
  xboxProductId: string;
  title: string;
  coverUrl?: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  compatiblePlatforms?: CompatiblePlatform[];
  optimizedXs?: boolean;
}

interface StoredXboxCache {
  syncedAt: string;
  prices: Record<string, XboxLivePriceEntry>;
}

function getApiBase(): string {
  const configured = import.meta.env.VITE_XBOX_API_BASE?.trim() ?? '';
  return configured.replace(/\/+$/, '');
}

export function readCachedXboxLivePrices(): StoredXboxCache {
  try {
    const raw = localStorage.getItem(K_XBOX_LIVE);
    if (!raw) return { syncedAt: '', prices: {} };
    const parsed = JSON.parse(raw) as Partial<StoredXboxCache>;
    return {
      syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : '',
      prices: parsed.prices && typeof parsed.prices === 'object' ? parsed.prices : {},
    };
  } catch {
    return { syncedAt: '', prices: {} };
  }
}

function saveXboxLiveCache(payload: StoredXboxCache): void {
  try {
    localStorage.setItem(K_XBOX_LIVE, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function getMissingIdsIfTimestampFresh(
  syncedAt: string,
  requestedIds: string[],
  cachedPrices: Record<string, XboxLivePriceEntry>
): string[] | null {
  if (!syncedAt) return null;
  const ageMs = Date.now() - new Date(syncedAt).getTime();
  if (Number.isNaN(ageMs) || ageMs < 0 || ageMs >= CACHE_TTL_MS) return null;
  return requestedIds.filter((id) => !cachedPrices[id]);
}

export async function syncXboxLivePrices(
  productIds: string[],
  force = false
): Promise<{
  prices: Record<string, XboxLivePriceEntry>;
  state: XboxLiveSyncState;
}> {
  const uniqueIds = Array.from(
    new Set(
      productIds
        .map((id) => String(id || '').trim().toUpperCase())
        .filter((id) => /^[A-Z0-9]{10,20}$/.test(id))
    )
  );

  const cached = readCachedXboxLivePrices();
  if (uniqueIds.length === 0) {
    return {
      prices: cached.prices,
      state: {
        syncedAt: cached.syncedAt,
        updatedCount: Object.keys(cached.prices).length,
        loading: false,
        available: true,
        error: null,
      },
    };
  }

  let idsToFetch = uniqueIds;
  if (!force) {
    const missing = getMissingIdsIfTimestampFresh(cached.syncedAt, uniqueIds, cached.prices);
    if (missing !== null) {
      if (missing.length === 0) {
        return {
          prices: cached.prices,
          state: {
            syncedAt: cached.syncedAt,
            updatedCount: Object.keys(cached.prices).length,
            loading: false,
            available: true,
            error: null,
          },
        };
      }
      idsToFetch = missing;
    }
  }

  if (window.location.protocol === 'file:') {
    return {
      prices: cached.prices,
      state: {
        syncedAt: cached.syncedAt,
        updatedCount: Object.keys(cached.prices).length,
        loading: false,
        available: false,
        error: null,
      },
    };
  }

  try {
    const apiBase = getApiBase();
    const fetchedPrices: Record<string, XboxLivePriceEntry> = {};
    let syncedAt = '';
    const batchSize = 60;
    const batches: string[][] = [];
    for (let i = 0; i < idsToFetch.length; i += batchSize) {
      batches.push(idsToFetch.slice(i, i + batchSize));
    }

    const concurrency = 3;
    for (let i = 0; i < batches.length; i += concurrency) {
      const slice = batches.slice(i, i + concurrency);
      const results = await Promise.all(
        slice.map(async (batchIds) => {
          const res = await fetch(
            `${apiBase}/api/xbox-prices?ids=${encodeURIComponent(batchIds.join(','))}`,
            { cache: 'no-store' }
          );
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const contentType = res.headers.get('content-type') || '';
          if (!contentType.includes('application/json')) {
            throw new Error('Respuesta no JSON del servidor');
          }
          return (await res.json()) as {
            syncedAt?: string;
            prices?: Record<string, XboxLivePriceEntry>;
          };
        })
      );

      for (const data of results) {
        if (data.syncedAt) {
          syncedAt = data.syncedAt;
        }
        if (data.prices && typeof data.prices === 'object') {
          Object.assign(fetchedPrices, data.prices);
        }
      }
    }

    const mergedPrices: Record<string, XboxLivePriceEntry> = {
      ...cached.prices,
      ...fetchedPrices,
    };
    const finalSyncedAt = syncedAt || cached.syncedAt || new Date().toISOString();

    saveXboxLiveCache({ syncedAt: finalSyncedAt, prices: mergedPrices });

    return {
      prices: mergedPrices,
      state: {
        syncedAt: finalSyncedAt,
        updatedCount: Object.keys(mergedPrices).length,
        loading: false,
        available: true,
        error: null,
      },
    };
  } catch (err) {
    return {
      prices: cached.prices,
      state: {
        syncedAt: cached.syncedAt,
        updatedCount: Object.keys(cached.prices).length,
        loading: false,
        available: false,
        error: err instanceof Error ? err.message : 'No disponible',
      },
    };
  }
}

const LIVE_SEARCH_CACHE = new Map<string, { ts: number; results: XboxSearchResult[] }>();
const LIVE_SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;

export async function searchXboxTurkeyGames(
  query: string,
  options?: { storefrontOnly?: boolean }
): Promise<XboxSearchResult[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  const storefrontOnly = Boolean(options?.storefrontOnly);
  const cacheKey = `${storefrontOnly ? 'sf:' : 'adm:'}${clean.toLowerCase()}`;
  const cached = LIVE_SEARCH_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < LIVE_SEARCH_CACHE_TTL_MS) {
    return cached.results;
  }

  const apiBase = getApiBase();
  const params = new URLSearchParams({ q: clean });
  if (storefrontOnly) params.set('storefrontOnly', '1');
  const res = await fetch(`${apiBase}/api/xbox-search?${params.toString()}`, {
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error('No se pudo consultar el catálogo de Xbox Store Turquía.');
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('El buscador en vivo requiere el servidor activo o un backend /api.');
  }

  const data = (await res.json()) as { results?: XboxSearchResult[] };
  const results = Array.isArray(data.results) ? data.results : [];
  LIVE_SEARCH_CACHE.set(cacheKey, { ts: Date.now(), results });
  return results;
}

export async function fetchXboxProductById(
  productId: string
): Promise<XboxSearchResult | null> {
  const cleanId = productId.trim().toUpperCase();
  if (!/^[A-Z0-9]{10,20}$/.test(cleanId)) {
    throw new Error('Ingresa un Xbox Store ID válido (ej. BX3M8L83BBRW).');
  }

  const apiBase = getApiBase();
  const res = await fetch(
    `${apiBase}/api/xbox-prices?ids=${encodeURIComponent(cleanId)}`,
    { cache: 'no-store' }
  );

  if (!res.ok) {
    throw new Error('No se pudo consultar el juego en Xbox Store.');
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('La consulta por ID requiere el servidor activo o un backend /api.');
  }

  const data = (await res.json()) as {
    prices?: Record<string, XboxLivePriceEntry>;
  };
  const entry = data.prices?.[cleanId];
  if (!entry) return null;

  return {
    xboxProductId: cleanId,
    title: entry.title || '',
    coverUrl: entry.coverUrl || '',
    priceTry: entry.priceTry ?? 0,
    msrpTry: entry.msrpTry ?? 0,
    refPriceUsd: entry.refPriceUsd ?? 0,
    compatiblePlatforms: entry.compatiblePlatforms,
    optimizedXs: entry.optimizedXs,
  };
}
