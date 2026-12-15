export interface XboxProxyPriceEntry {
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  title: string;
}

export interface XboxProxySearchResult {
  xboxProductId: string;
  title: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
}

export function fetchXboxPricesByIds(bigIds: string[]): Promise<{
  syncedAt: string;
  prices: Record<string, XboxProxyPriceEntry>;
}>;

export function searchXboxStoreTurkey(query: string): Promise<{
  query: string;
  results: XboxProxySearchResult[];
}>;
