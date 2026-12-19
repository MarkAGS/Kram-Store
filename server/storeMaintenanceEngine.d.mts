export interface StoreCatalogAuditItem {
  id?: string;
  xboxProductId?: string;
  name?: string;
  priceTry?: number;
  msrpTry?: number;
  refPriceUsd?: number;
  coverUrl?: string;
  compatiblePlatforms?: string[];
}

export interface StorePriceSyncPatch {
  gameId: string;
  xboxProductId: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  compatiblePlatforms: string[];
}

export interface StoreMaintenanceOptions {
  applyUpdates?: boolean;
  autoAddPromos?: boolean;
  verifyCovers?: boolean;
  persistLocalFiles?: boolean;
  catalogItems?: StoreCatalogAuditItem[] | null;
  rootDir?: string;
}

export interface StoreMaintenanceDetailedResult {
  report: Record<string, unknown>;
  priceUpdates: StorePriceSyncPatch[];
  executionMode: 'cloud' | 'local';
}

export function runStoreMaintenanceDetailed(
  options?: StoreMaintenanceOptions
): Promise<StoreMaintenanceDetailedResult>;

export function runStoreMaintenance(
  options?: StoreMaintenanceOptions
): Promise<Record<string, unknown>>;

export function readLatestStoreHealthReport(
  rootDir?: string
): Record<string, unknown> | null;
