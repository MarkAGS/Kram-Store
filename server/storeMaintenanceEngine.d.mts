export interface StoreMaintenanceOptions {
  applyUpdates?: boolean;
  autoAddPromos?: boolean;
  verifyCovers?: boolean;
  rootDir?: string;
}

export function runStoreMaintenance(
  options?: StoreMaintenanceOptions
): Promise<Record<string, unknown>>;

export function readLatestStoreHealthReport(
  rootDir?: string
): Record<string, unknown> | null;
