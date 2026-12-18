import { CompatiblePlatform, Game } from '../types/catalog';

const K_XBOX_DEALS = 'CATALOGO_XBOX_DEALS_V1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export interface XboxDealItem {
  xboxProductId: string;
  title: string;
  coverUrl: string;
  priceTry: number;
  msrpTry: number;
  discountPercent: number;
  refPriceUsd: number;
  compatiblePlatforms?: CompatiblePlatform[];
  optimizedXs?: boolean;
}

export interface XboxDealsState {
  syncedAt: string;
  loading: boolean;
  error: string | null;
}

interface StoredDealsCache {
  syncedAt: string;
  minDiscount: number;
  limit: number;
  deals: XboxDealItem[];
}

function getApiBase(): string {
  const configured = import.meta.env.VITE_XBOX_API_BASE?.trim() ?? '';
  return configured.replace(/\/+$/, '');
}

export function readCachedXboxDeals(
  minDiscount: number,
  limit: number
): { syncedAt: string; deals: XboxDealItem[] } {
  try {
    const raw = localStorage.getItem(K_XBOX_DEALS);
    if (!raw) return { syncedAt: '', deals: [] };
    const parsed = JSON.parse(raw) as Partial<StoredDealsCache>;
    if (
      parsed.minDiscount !== minDiscount ||
      parsed.limit !== limit ||
      !Array.isArray(parsed.deals)
    ) {
      return { syncedAt: '', deals: [] };
    }
    return {
      syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : '',
      deals: parsed.deals,
    };
  } catch {
    return { syncedAt: '', deals: [] };
  }
}

function saveCachedXboxDeals(payload: StoredDealsCache): void {
  try {
    localStorage.setItem(K_XBOX_DEALS, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchXboxDeals(
  minDiscount: number,
  limit: number,
  force = false
): Promise<{
  deals: XboxDealItem[];
  state: XboxDealsState;
}> {
  const cached = readCachedXboxDeals(minDiscount, limit);

  if (!force && cached.syncedAt && cached.deals.length > 0) {
    const ageMs = Date.now() - new Date(cached.syncedAt).getTime();
    if (!Number.isNaN(ageMs) && ageMs >= 0 && ageMs < CACHE_TTL_MS) {
      return {
        deals: cached.deals,
        state: {
          syncedAt: cached.syncedAt,
          loading: false,
          error: null,
        },
      };
    }
  }

  if (window.location.protocol === 'file:') {
    return {
      deals: cached.deals,
      state: {
        syncedAt: cached.syncedAt,
        loading: false,
        error: null,
      },
    };
  }

  try {
    const apiBase = getApiBase();
    const res = await fetch(
      `${apiBase}/api/xbox-deals?minDiscount=${encodeURIComponent(
        String(minDiscount)
      )}&limit=${encodeURIComponent(String(limit))}`,
      { cache: 'no-store' }
    );

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('Respuesta no JSON del servidor de ofertas');
    }

    const data = (await res.json()) as {
      syncedAt?: string;
      deals?: XboxDealItem[];
    };

    const deals = Array.isArray(data.deals) ? data.deals : [];
    const syncedAt = data.syncedAt || new Date().toISOString();
    saveCachedXboxDeals({ syncedAt, minDiscount, limit, deals });

    return {
      deals,
      state: {
        syncedAt,
        loading: false,
        error: null,
      },
    };
  } catch (err) {
    return {
      deals: cached.deals,
      state: {
        syncedAt: cached.syncedAt,
        loading: false,
        error: err instanceof Error ? err.message : 'No disponible',
      },
    };
  }
}

export function dealToGame(
  deal: XboxDealItem,
  defaultDeliveryMethod: string,
  indexOffset = 0
): Game {
  const now = Date.now() - indexOffset * 1000;
  return {
    id: `deal-${deal.xboxProductId}`,
    name: deal.title,
    priceUsd: deal.refPriceUsd > 0 ? deal.refPriceUsd : 19.99,
    coverUrl: deal.coverUrl,
    platform: 'xbox',
    compatiblePlatforms: deal.compatiblePlatforms,
    deliveryMethod: defaultDeliveryMethod || 'Giftcard / Recarga',
    available: true,
    featured: deal.discountPercent >= 60,
    priceMode: 'auto-tr',
    xboxProductId: deal.xboxProductId,
    priceTry: deal.priceTry,
    msrpTry: deal.msrpTry,
    refPriceUsd: deal.refPriceUsd,
    createdAt: now,
    updatedAt: now,
  };
}
