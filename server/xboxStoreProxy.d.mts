export interface XboxProxyPriceEntry {
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  title: string;
  coverUrl: string;
  productKind: string;
  compatiblePlatforms?: string[];
  optimizedXs?: boolean;
}

export interface XboxProxySearchResult {
  xboxProductId: string;
  title: string;
  coverUrl: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  compatiblePlatforms?: string[];
  optimizedXs?: boolean;
}

export interface XboxProxyDealItem {
  xboxProductId: string;
  title: string;
  coverUrl: string;
  priceTry: number;
  msrpTry: number;
  discountPercent: number;
  refPriceUsd: number;
  compatiblePlatforms?: string[];
  optimizedXs?: boolean;
}

export function fetchXboxPricesByIds(bigIds: string[]): Promise<{
  syncedAt: string;
  prices: Record<string, XboxProxyPriceEntry>;
}>;

export function searchXboxStoreTurkey(
  query: string,
  options?: { storefrontOnly?: boolean }
): Promise<{
  query: string;
  results: XboxProxySearchResult[];
}>;

export function fetchXboxTurkeyDeals(options?: {
  minDiscount?: number;
  limit?: number;
}): Promise<{
  syncedAt: string;
  totalScanned: number;
  deals: XboxProxyDealItem[];
}>;
