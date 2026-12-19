import { CompatiblePlatform, Game, GameOfficialMeta } from '../types/catalog';
import { XboxSearchResult } from './xboxLiveSyncService';

export const EXTENDED_GAME_ID_PREFIX = 'ext-';
export const LIVE_SEARCH_GAME_ID_PREFIX = 'live-';

const BASE_EXTENDED_TS = 1700000000000;

interface CompactExtendedCatalogItem {
  id: string;
  n: string;
  c: string;
  p: number;
  m: number;
  u: number;
  pl?: CompatiblePlatform[];
  ir?: number;
  dr?: number;
  ox?: number;
  r?: number;
  rc?: number;
}

export interface XboxInterestRank {
  interestRank: number;
  dealsRank?: number;
}

interface ExtendedCatalogPayload {
  generatedAt?: string;
  count?: number;
  items?: CompactExtendedCatalogItem[];
}

export interface LoadedExtendedCatalog {
  generatedAt: string;
  games: Game[];
  metaByXboxId: Record<string, GameOfficialMeta>;
  rankByXboxId: Record<string, XboxInterestRank>;
  rankByNormTitle: Record<string, XboxInterestRank>;
}

export function isExtendedCatalogGameId(gameId: string): boolean {
  return gameId.startsWith(EXTENDED_GAME_ID_PREFIX);
}

export function isLiveSearchGameId(gameId: string): boolean {
  return gameId.startsWith(LIVE_SEARCH_GAME_ID_PREFIX);
}

export function normalizeCatalogTitle(title: string): string {
  return String(title || '')
    .toLowerCase()
    .replace(/['’™®:.\-–—!?,/\\()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

let cachedPromise: Promise<LoadedExtendedCatalog> | null = null;

export function fetchExtendedXboxCatalog(
  defaultDeliveryMethod: string
): Promise<LoadedExtendedCatalog> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async () => {
    try {
      const res = await fetch('/data/xbox-catalog.json');
      if (!res.ok) {
        return {
          generatedAt: '',
          games: [],
          metaByXboxId: {},
          rankByXboxId: {},
          rankByNormTitle: {},
        };
      }
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return {
          generatedAt: '',
          games: [],
          metaByXboxId: {},
          rankByXboxId: {},
          rankByNormTitle: {},
        };
      }

      const payload = (await res.json()) as ExtendedCatalogPayload;
      const rawItems = Array.isArray(payload.items) ? payload.items : [];
      const delivery = defaultDeliveryMethod || 'Giftcard / Recarga';

      const games: Game[] = [];
      const metaByXboxId: Record<string, GameOfficialMeta> = {};
      const rankByXboxId: Record<string, XboxInterestRank> = {};
      const rankByNormTitle: Record<string, XboxInterestRank> = {};

      for (let idx = 0; idx < rawItems.length; idx++) {
        const item = rawItems[idx];
        if (!item?.id || !item.n || !item.c || !(item.p > 0)) continue;
        const xid = String(item.id).trim().toUpperCase();
        const ts = BASE_EXTENDED_TS - idx * 1000;
        const platforms =
          Array.isArray(item.pl) && item.pl.length > 0
            ? item.pl
            : (['Xbox One', 'Xbox Series X|S'] as CompatiblePlatform[]);

        const rankEntry: XboxInterestRank = {
          interestRank: typeof item.ir === 'number' && item.ir > 0 ? item.ir : idx + 1,
          ...(typeof item.dr === 'number' && item.dr > 0 ? { dealsRank: item.dr } : {}),
        };
        rankByXboxId[xid] = rankEntry;
        const norm = normalizeCatalogTitle(item.n);
        if (norm && !rankByNormTitle[norm]) {
          rankByNormTitle[norm] = rankEntry;
        }

        games.push({
          id: `${EXTENDED_GAME_ID_PREFIX}${xid}`,
          name: item.n,
          priceUsd: item.u > 0 ? item.u : 19.99,
          coverUrl: item.c,
          platform: 'xbox',
          compatiblePlatforms: platforms,
          deliveryMethod: delivery,
          available: true,
          featured: false,
          priceMode: 'auto-tr',
          xboxProductId: xid,
          priceTry: item.p,
          msrpTry: item.m >= item.p ? item.m : item.p,
          refPriceUsd: item.u > 0 ? item.u : 0,
          createdAt: ts,
          updatedAt: ts,
        });

        metaByXboxId[xid] = {
          avgRating: typeof item.r === 'number' && item.r > 0 ? item.r : 0,
          ratingCount: typeof item.rc === 'number' && item.rc > 0 ? item.rc : 0,
          summary: '',
          publisher: '',
          releaseYear: 0,
          compatiblePlatforms: platforms,
          optimizedXs: Boolean(item.ox),
        };
      }

      return {
        generatedAt: typeof payload.generatedAt === 'string' ? payload.generatedAt : '',
        games,
        metaByXboxId,
        rankByXboxId,
        rankByNormTitle,
      };
    } catch {
      return {
        generatedAt: '',
        games: [],
        metaByXboxId: {},
        rankByXboxId: {},
        rankByNormTitle: {},
      };
    }
  })();

  return cachedPromise;
}

export function searchResultToGame(
  result: XboxSearchResult,
  defaultDeliveryMethod: string,
  indexOffset = 0
): Game {
  const xid = result.xboxProductId.trim().toUpperCase();
  const now = Date.now() - indexOffset * 1000;
  return {
    id: `${LIVE_SEARCH_GAME_ID_PREFIX}${xid}`,
    name: result.title,
    priceUsd: result.refPriceUsd > 0 ? result.refPriceUsd : 19.99,
    coverUrl: result.coverUrl || '',
    platform: 'xbox',
    compatiblePlatforms:
      result.compatiblePlatforms && result.compatiblePlatforms.length > 0
        ? result.compatiblePlatforms
        : ['Xbox One', 'Xbox Series X|S'],
    deliveryMethod: defaultDeliveryMethod || 'Giftcard / Recarga',
    available: true,
    featured: false,
    priceMode: 'auto-tr',
    xboxProductId: xid,
    priceTry: result.priceTry,
    msrpTry: result.msrpTry >= result.priceTry ? result.msrpTry : result.priceTry,
    refPriceUsd: result.refPriceUsd > 0 ? result.refPriceUsd : 0,
    createdAt: now,
    updatedAt: now,
  };
}
