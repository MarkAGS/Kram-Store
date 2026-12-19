import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_SETTINGS, resolveCoverUrl } from '../data/defaultSettings';
import { db, isFirebaseConfigured } from '../lib/firebase';
import {
  BinancePriceType,
  CompatiblePlatform,
  Game,
  GameInput,
  GamePriceMode,
  Platform,
  PriceRounding,
  RateMode,
  StoreSettings,
  TurkeyCostMode,
  TurkeyPricingConfig,
} from '../types/catalog';
import { DEFAULT_TURKEY_PRICING } from '../utils/pricingEngine';
import { normalizeCompatiblePlatforms } from '../utils/platformCompatibility';

const LOCAL_GAMES_KEY = 'catalogo_games_v7';
const LEGACY_GAMES_KEY = 'catalogo_games_v6';
const LOCAL_SETTINGS_KEY = 'catalogo_settings_v3';
const LEGACY_SETTINGS_KEY = 'catalogo_settings_v2';
const CLOUD_SETTINGS_CACHE_KEY = 'catalogo_cloud_settings_v1';
const LEGACY_MULTIPLATFORM_TAGLINE =
  'Juegos digitales para Xbox, PlayStation y más mediante Giftcards y Recargas';
const LEGACY_XBOX_NO360_TAGLINE =
  'Juegos digitales para Xbox Series X|S y Xbox One mediante Giftcards y Recargas';
const LOCAL_GAMES_EVENT = 'catalogo:local-games-updated';
const LOCAL_SETTINGS_EVENT = 'catalogo:local-settings-updated';

const VALID_PLATFORMS: Platform[] = ['xbox', 'playstation', 'nintendo', 'pc', 'giftcard'];
const VALID_RATE_MODES: RateMode[] = ['bcv-auto', 'binance-p2p', 'manual'];
const VALID_BINANCE_TYPES: BinancePriceType[] = ['ask', 'bid', 'avg'];
const VALID_PRICE_MODES: GamePriceMode[] = ['auto-tr', 'manual'];
const VALID_COST_MODES: TurkeyCostMode[] = ['per-lira', 'giftcard-pack'];
const VALID_ROUNDINGS: PriceRounding[] = ['none', 'dot99', 'whole'];

function normalizePlatform(value: unknown): Platform {
  if (typeof value === 'string' && VALID_PLATFORMS.includes(value as Platform)) {
    return value as Platform;
  }
  return 'xbox';
}

function normalizeRateMode(value: unknown): RateMode {
  if (typeof value === 'string' && VALID_RATE_MODES.includes(value as RateMode)) {
    return value as RateMode;
  }
  return 'bcv-auto';
}

function normalizeBinancePriceType(value: unknown): BinancePriceType {
  if (typeof value === 'string' && VALID_BINANCE_TYPES.includes(value as BinancePriceType)) {
    return value as BinancePriceType;
  }
  return 'ask';
}

function normalizeGamePriceMode(value: unknown): GamePriceMode {
  if (typeof value === 'string' && VALID_PRICE_MODES.includes(value as GamePriceMode)) {
    return value as GamePriceMode;
  }
  return 'manual';
}

function normalizeNonNegativeNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function normalizePositiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

export function normalizeTurkeyPricing(
  raw: Partial<TurkeyPricingConfig> | null | undefined
): TurkeyPricingConfig {
  const minMarginUsd = normalizeNonNegativeNumber(
    raw?.minMarginUsd,
    DEFAULT_TURKEY_PRICING.minMarginUsd
  );
  const rawMax = normalizeNonNegativeNumber(
    raw?.maxMarginUsd,
    DEFAULT_TURKEY_PRICING.maxMarginUsd
  );

  return {
    enabled:
      typeof raw?.enabled === 'boolean' ? raw.enabled : DEFAULT_TURKEY_PRICING.enabled,
    costMode:
      typeof raw?.costMode === 'string' && VALID_COST_MODES.includes(raw.costMode as TurkeyCostMode)
        ? (raw.costMode as TurkeyCostMode)
        : DEFAULT_TURKEY_PRICING.costMode,
    card50Usd: normalizePositiveNumber(raw?.card50Usd, DEFAULT_TURKEY_PRICING.card50Usd),
    card100Usd: normalizePositiveNumber(raw?.card100Usd, DEFAULT_TURKEY_PRICING.card100Usd),
    card300Usd: normalizePositiveNumber(raw?.card300Usd, DEFAULT_TURKEY_PRICING.card300Usd),
    card500Usd: normalizePositiveNumber(raw?.card500Usd, DEFAULT_TURKEY_PRICING.card500Usd),
    card1000Usd: normalizePositiveNumber(raw?.card1000Usd, DEFAULT_TURKEY_PRICING.card1000Usd),
    card1500Usd: normalizePositiveNumber(raw?.card1500Usd, DEFAULT_TURKEY_PRICING.card1500Usd),
    card3000Usd: normalizePositiveNumber(raw?.card3000Usd, DEFAULT_TURKEY_PRICING.card3000Usd),
    card5000Usd: normalizePositiveNumber(raw?.card5000Usd, DEFAULT_TURKEY_PRICING.card5000Usd),
    minMarginUsd,
    maxMarginUsd: Math.max(minMarginUsd, rawMax),
    competitiveCapEnabled:
      typeof raw?.competitiveCapEnabled === 'boolean'
        ? raw.competitiveCapEnabled
        : DEFAULT_TURKEY_PRICING.competitiveCapEnabled,
    competitiveUndercutPct: Math.min(
      80,
      normalizeNonNegativeNumber(
        raw?.competitiveUndercutPct,
        DEFAULT_TURKEY_PRICING.competitiveUndercutPct
      )
    ),
    rounding:
      typeof raw?.rounding === 'string' && VALID_ROUNDINGS.includes(raw.rounding as PriceRounding)
        ? (raw.rounding as PriceRounding)
        : DEFAULT_TURKEY_PRICING.rounding,
    showDiscountBadge:
      typeof raw?.showDiscountBadge === 'boolean'
        ? raw.showDiscountBadge
        : DEFAULT_TURKEY_PRICING.showDiscountBadge,
    showGiftGameBadge:
      typeof raw?.showGiftGameBadge === 'boolean'
        ? raw.showGiftGameBadge
        : DEFAULT_TURKEY_PRICING.showGiftGameBadge,
    smallCardsEnabled:
      typeof raw?.smallCardsEnabled === 'boolean'
        ? raw.smallCardsEnabled
        : DEFAULT_TURKEY_PRICING.smallCardsEnabled,
    minOrderEnabled:
      typeof raw?.minOrderEnabled === 'boolean'
        ? raw.minOrderEnabled
        : DEFAULT_TURKEY_PRICING.minOrderEnabled,
    minOrderUsd: Math.min(
      500,
      Math.max(
        0,
        normalizeNonNegativeNumber(raw?.minOrderUsd, DEFAULT_TURKEY_PRICING.minOrderUsd)
      )
    ),
    minOrderDiscountPct: Math.min(
      50,
      Math.max(
        0,
        normalizeNonNegativeNumber(
          raw?.minOrderDiscountPct,
          DEFAULT_TURKEY_PRICING.minOrderDiscountPct
        )
      )
    ),
    autoPublishDeals:
      typeof raw?.autoPublishDeals === 'boolean'
        ? raw.autoPublishDeals
        : DEFAULT_TURKEY_PRICING.autoPublishDeals,
    dealsMinDiscount: Math.min(
      95,
      normalizeNonNegativeNumber(
        raw?.dealsMinDiscount,
        DEFAULT_TURKEY_PRICING.dealsMinDiscount
      )
    ),
    dealsMaxCount: Math.min(
      60,
      Math.max(
        1,
        Math.round(
          normalizePositiveNumber(raw?.dealsMaxCount, DEFAULT_TURKEY_PRICING.dealsMaxCount)
        )
      )
    ),
  };
}

function normalizeGame(id: string, raw: Record<string, unknown>): Game {
  const priceTry = normalizeNonNegativeNumber(raw.priceTry, 0);
  const priceMode =
    raw.priceMode === 'auto-tr' || raw.priceMode === 'manual'
      ? normalizeGamePriceMode(raw.priceMode)
      : priceTry > 0
        ? 'auto-tr'
        : 'manual';

  return {
    id,
    name: typeof raw.name === 'string' ? raw.name : 'Juego sin título',
    priceUsd: normalizeNonNegativeNumber(raw.priceUsd, 0),
    coverUrl: resolveCoverUrl(raw.coverUrl),
    platform: normalizePlatform(raw.platform),
    compatiblePlatforms: normalizeCompatiblePlatforms(raw.compatiblePlatforms),
    deliveryMethod:
      typeof raw.deliveryMethod === 'string' ? raw.deliveryMethod : DEFAULT_SETTINGS.defaultDeliveryMethod,
    available: typeof raw.available === 'boolean' ? raw.available : true,
    featured: typeof raw.featured === 'boolean' ? raw.featured : false,
    priceMode,
    xboxProductId: typeof raw.xboxProductId === 'string' ? raw.xboxProductId : '',
    priceTry,
    msrpTry: normalizeNonNegativeNumber(raw.msrpTry, 0),
    refPriceUsd: normalizeNonNegativeNumber(raw.refPriceUsd, 0),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

function normalizeSettings(raw: Partial<StoreSettings> | null | undefined): StoreSettings {
  return {
    storeName:
      typeof raw?.storeName === 'string' && raw.storeName.trim()
        ? raw.storeName
        : DEFAULT_SETTINGS.storeName,
    tagline:
      typeof raw?.tagline === 'string' &&
      raw.tagline !== LEGACY_MULTIPLATFORM_TAGLINE &&
      raw.tagline !== LEGACY_XBOX_NO360_TAGLINE
        ? raw.tagline
        : DEFAULT_SETTINGS.tagline,
    whatsappNumber:
      typeof raw?.whatsappNumber === 'string'
        ? raw.whatsappNumber
        : DEFAULT_SETTINGS.whatsappNumber,
    localCurrencySymbol:
      typeof raw?.localCurrencySymbol === 'string' && raw.localCurrencySymbol.trim()
        ? raw.localCurrencySymbol
        : DEFAULT_SETTINGS.localCurrencySymbol,
    localCurrencyCode:
      typeof raw?.localCurrencyCode === 'string' && raw.localCurrencyCode.trim()
        ? raw.localCurrencyCode
        : DEFAULT_SETTINGS.localCurrencyCode,
    exchangeRate:
      typeof raw?.exchangeRate === 'number' &&
      Number.isFinite(raw.exchangeRate) &&
      raw.exchangeRate > 0
        ? raw.exchangeRate
        : DEFAULT_SETTINGS.exchangeRate,
    localDecimals: raw?.localDecimals === 0 ? 0 : 2,
    defaultDeliveryMethod:
      typeof raw?.defaultDeliveryMethod === 'string'
        ? raw.defaultDeliveryMethod
        : DEFAULT_SETTINGS.defaultDeliveryMethod,
    rateMode: normalizeRateMode(raw?.rateMode),
    binancePriceType: normalizeBinancePriceType(raw?.binancePriceType),
    showRateBadge: typeof raw?.showRateBadge === 'boolean' ? raw.showRateBadge : true,
    turkeyPricing: normalizeTurkeyPricing(raw?.turkeyPricing),
    updatedAt: typeof raw?.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

function readLocalGames(): Game[] {
  try {
    const raw = localStorage.getItem(LOCAL_GAMES_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((item) =>
        normalizeGame(String(item.id ?? crypto.randomUUID()), item as Record<string, unknown>)
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

async function ensureLocalGamesSeeded(): Promise<Game[]> {
  try {
    const existingRaw = localStorage.getItem(LOCAL_GAMES_KEY);
    if (existingRaw) {
      return readLocalGames();
    }

    const { SEED_GAMES } = await import('../data/seedData');
    let customXboxGames: Game[] = [];
    const legacyRaw = localStorage.getItem(LEGACY_GAMES_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      if (Array.isArray(legacyParsed)) {
        customXboxGames = legacyParsed
          .map((item) =>
            normalizeGame(
              String((item as Record<string, unknown>).id ?? crypto.randomUUID()),
              item as Record<string, unknown>
            )
          )
          .filter((g) => g.id.startsWith('game-') && g.platform === 'xbox');
      }
    }
    const seeded = [...customXboxGames, ...SEED_GAMES].sort(
      (a, b) => b.createdAt - a.createdAt
    );
    localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify(seeded));
    return seeded;
  } catch {
    return [];
  }
}

function writeLocalGames(games: Game[]): void {
  localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify(games));
  window.dispatchEvent(new CustomEvent(LOCAL_GAMES_EVENT));
}

function readLocalSettings(): StoreSettings {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) {
      const legacyRaw = localStorage.getItem(LEGACY_SETTINGS_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as Partial<StoreSettings>;
        const migrated = normalizeSettings({
          ...legacy,
          turkeyPricing: {
            ...DEFAULT_TURKEY_PRICING,
            ...(legacy.turkeyPricing ?? {}),
            autoPublishDeals: DEFAULT_TURKEY_PRICING.autoPublishDeals,
          },
        });
        localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(migrated));
        return migrated;
      }
      localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(DEFAULT_SETTINGS));
      return { ...DEFAULT_SETTINGS };
    }
    return normalizeSettings(JSON.parse(raw) as Partial<StoreSettings>);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function writeLocalSettings(settings: StoreSettings): void {
  localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
  window.dispatchEvent(new CustomEvent(LOCAL_SETTINGS_EVENT));
}

function readCachedCloudSettings(): StoreSettings | null {
  try {
    const raw = localStorage.getItem(CLOUD_SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoreSettings>;
    return normalizeSettings(parsed);
  } catch {
    return null;
  }
}

function writeCachedCloudSettings(settings: StoreSettings): void {
  try {
    localStorage.setItem(CLOUD_SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

export function hasCachedSettings(): boolean {
  return isFirebaseConfigured ? readCachedCloudSettings() !== null : true;
}

export function getInitialSettings(): StoreSettings {
  if (isFirebaseConfigured) {
    return readCachedCloudSettings() ?? { ...DEFAULT_SETTINGS };
  }
  return readLocalSettings();
}

export function subscribeGames(
  onChange: (games: Game[]) => void,
  onError?: (error: Error) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'games'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const games = snapshot.docs.map((docSnap) =>
          normalizeGame(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
        onChange(games);
      },
      (err) => {
        onError?.(err);
      }
    );
  }

  const initialLocal = readLocalGames();
  if (initialLocal.length > 0) {
    onChange(initialLocal);
  } else {
    void ensureLocalGamesSeeded().then((seeded) => onChange(seeded));
  }

  const handleLocalChange = () => onChange(readLocalGames());
  const handleStorage = (event: StorageEvent) => {
    if (event.key === LOCAL_GAMES_KEY) {
      const initialLocal = readLocalGames();
  if (initialLocal.length > 0) {
    onChange(initialLocal);
  } else {
    void ensureLocalGamesSeeded().then((seeded) => onChange(seeded));
  }
    }
  };

  window.addEventListener(LOCAL_GAMES_EVENT, handleLocalChange);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(LOCAL_GAMES_EVENT, handleLocalChange);
    window.removeEventListener('storage', handleStorage);
  };
}

export function subscribeSettings(
  onChange: (settings: StoreSettings) => void,
  onError?: (error: Error) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const settingsRef = doc(db, 'settings', 'store');
    let active = true;

    const emitRemote = (data: StoreSettings) => {
      writeCachedCloudSettings(data);
      if (active) {
        onChange(data);
      }
    };

    void getDoc(settingsRef)
      .then((snap) => {
        if (snap.exists()) {
          emitRemote(normalizeSettings(snap.data() as Partial<StoreSettings>));
        }
      })
      .catch(() => {
        // Real-time listener below handles initial sync/errors.
      });

    const unsub = onSnapshot(
      settingsRef,
      (docSnap) => {
        if (docSnap.exists()) {
          emitRemote(normalizeSettings(docSnap.data() as Partial<StoreSettings>));
        } else if (!docSnap.metadata.fromCache && active) {
          onChange({ ...DEFAULT_SETTINGS });
        }
      },
      (err) => {
        onError?.(err);
      }
    );

    return () => {
      active = false;
      unsub();
    };
  }

  onChange(readLocalSettings());

  const handleLocalChange = () => onChange(readLocalSettings());
  const handleStorage = (event: StorageEvent) => {
    if (event.key === LOCAL_SETTINGS_KEY) {
      onChange(readLocalSettings());
    }
  };

  window.addEventListener(LOCAL_SETTINGS_EVENT, handleLocalChange);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(LOCAL_SETTINGS_EVENT, handleLocalChange);
    window.removeEventListener('storage', handleStorage);
  };
}

export async function createGame(input: GameInput): Promise<void> {
  const now = Date.now();
  const normalizedCompat = normalizeCompatiblePlatforms(input.compatiblePlatforms);
  const basePayload = {
    name: input.name.trim(),
    priceUsd: Number(input.priceUsd),
    coverUrl: input.coverUrl.trim(),
    platform: input.platform,
    deliveryMethod: input.deliveryMethod.trim(),
    available: Boolean(input.available),
    featured: Boolean(input.featured),
    priceMode: normalizeGamePriceMode(input.priceMode),
    xboxProductId: (input.xboxProductId ?? '').trim(),
    priceTry: normalizeNonNegativeNumber(input.priceTry, 0),
    msrpTry: normalizeNonNegativeNumber(input.msrpTry, 0),
    refPriceUsd: normalizeNonNegativeNumber(input.refPriceUsd, 0),
    createdAt: now,
    updatedAt: now,
  };
  const payload =
    normalizedCompat.length > 0
      ? { ...basePayload, compatiblePlatforms: normalizedCompat }
      : basePayload;

  if (isFirebaseConfigured && db) {
    try {
      await addDoc(collection(db, 'games'), payload);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (normalizedCompat.length > 0 && code === 'permission-denied') {
        await addDoc(collection(db, 'games'), basePayload);
      } else {
        throw err;
      }
    }
    return;
  }

  const games = readLocalGames();
  const newGame: Game = {
    id: `game-${crypto.randomUUID()}`,
    ...payload,
  };
  writeLocalGames([newGame, ...games]);
}

export async function updateGame(id: string, patch: Partial<GameInput>): Promise<void> {
  const now = Date.now();
  const cleanPatch: Record<string, unknown> = { updatedAt: now };

  if (patch.name !== undefined) cleanPatch.name = patch.name.trim();
  if (patch.priceUsd !== undefined) cleanPatch.priceUsd = Number(patch.priceUsd);
  if (patch.coverUrl !== undefined) cleanPatch.coverUrl = patch.coverUrl.trim();
  if (patch.platform !== undefined) cleanPatch.platform = patch.platform;
  if (patch.compatiblePlatforms !== undefined) {
    const normalizedCompat = normalizeCompatiblePlatforms(patch.compatiblePlatforms);
    if (normalizedCompat.length > 0) {
      cleanPatch.compatiblePlatforms = normalizedCompat;
    }
  }
  if (patch.deliveryMethod !== undefined) cleanPatch.deliveryMethod = patch.deliveryMethod.trim();
  if (patch.available !== undefined) cleanPatch.available = Boolean(patch.available);
  if (patch.featured !== undefined) cleanPatch.featured = Boolean(patch.featured);
  if (patch.priceMode !== undefined) cleanPatch.priceMode = normalizeGamePriceMode(patch.priceMode);
  if (patch.xboxProductId !== undefined) cleanPatch.xboxProductId = patch.xboxProductId.trim();
  if (patch.priceTry !== undefined) cleanPatch.priceTry = normalizeNonNegativeNumber(patch.priceTry, 0);
  if (patch.msrpTry !== undefined) cleanPatch.msrpTry = normalizeNonNegativeNumber(patch.msrpTry, 0);
  if (patch.refPriceUsd !== undefined) cleanPatch.refPriceUsd = normalizeNonNegativeNumber(patch.refPriceUsd, 0);

  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, 'games', id), cleanPatch);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if ('compatiblePlatforms' in cleanPatch && code === 'permission-denied') {
        const fallbackPatch = { ...cleanPatch };
        delete fallbackPatch.compatiblePlatforms;
        await updateDoc(doc(db, 'games', id), fallbackPatch);
      } else {
        throw err;
      }
    }
    return;
  }

  const games = readLocalGames();
  const updated = games.map((game) =>
    game.id === id ? normalizeGame(id, { ...game, ...cleanPatch }) : game
  );
  writeLocalGames(updated);
}

export interface GamePriceSyncUpdate {
  id: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  priceUsd?: number;
  compatiblePlatforms?: CompatiblePlatform[];
}

export async function batchSyncGamePrices(
  updates: GamePriceSyncUpdate[]
): Promise<{ updatedCount: number }> {
  if (updates.length === 0) return { updatedCount: 0 };
  const now = Date.now();

  if (isFirebaseConfigured && db) {
    const firestoreDb = db;
    const batchSize = 80;
    let updatedCount = 0;

    for (let i = 0; i < updates.length; i += batchSize) {
      const chunk = updates.slice(i, i + batchSize);
      const patches = chunk.map((item) => {
        const patch: Record<string, unknown> = {
          priceTry: Math.min(1_000_000, normalizeNonNegativeNumber(item.priceTry, 0)),
          msrpTry: Math.min(1_000_000, normalizeNonNegativeNumber(item.msrpTry, 0)),
          refPriceUsd: Math.min(100_000, normalizeNonNegativeNumber(item.refPriceUsd, 0)),
          updatedAt: now,
        };
        if (
          typeof item.priceUsd === 'number' &&
          Number.isFinite(item.priceUsd) &&
          item.priceUsd >= 0 &&
          item.priceUsd <= 100_000
        ) {
          patch.priceUsd = item.priceUsd;
        }
        const normalizedCompat = normalizeCompatiblePlatforms(item.compatiblePlatforms);
        if (normalizedCompat.length > 0) {
          patch.compatiblePlatforms = normalizedCompat;
        }
        return { id: item.id, patch };
      });

      const commitBatch = async (includeCompat: boolean) => {
        const batch = writeBatch(firestoreDb);
        for (const entry of patches) {
          if (includeCompat) {
            batch.update(doc(firestoreDb, 'games', entry.id), entry.patch);
          } else {
            const fallbackPatch = { ...entry.patch };
            delete fallbackPatch.compatiblePlatforms;
            batch.update(doc(firestoreDb, 'games', entry.id), fallbackPatch);
          }
        }
        await batch.commit();
      };

      try {
        await commitBatch(true);
      } catch (err) {
        const code = (err as { code?: string })?.code;
        const hasCompat = patches.some((p) => 'compatiblePlatforms' in p.patch);
        if (hasCompat && code === 'permission-denied') {
          await commitBatch(false);
        } else {
          throw err;
        }
      }

      updatedCount += chunk.length;
    }

    return { updatedCount };
  }

  const updateMap = new Map(updates.map((u) => [u.id, u]));
  const games = readLocalGames();
  let updatedCount = 0;
  const next = games.map((game) => {
    const patch = updateMap.get(game.id);
    if (!patch) return game;
    updatedCount += 1;
    const normalizedCompat = normalizeCompatiblePlatforms(patch.compatiblePlatforms);
    return normalizeGame(game.id, {
      ...game,
      priceTry: normalizeNonNegativeNumber(patch.priceTry, game.priceTry ?? 0),
      msrpTry: normalizeNonNegativeNumber(patch.msrpTry, game.msrpTry ?? 0),
      refPriceUsd: normalizeNonNegativeNumber(patch.refPriceUsd, game.refPriceUsd ?? 0),
      ...(typeof patch.priceUsd === 'number' && Number.isFinite(patch.priceUsd)
        ? { priceUsd: patch.priceUsd }
        : {}),
      ...(normalizedCompat.length > 0 ? { compatiblePlatforms: normalizedCompat } : {}),
      updatedAt: now,
    });
  });
  writeLocalGames(next);
  return { updatedCount };
}

export async function deleteGame(id: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'games', id));
    return;
  }

  const games = readLocalGames();
  writeLocalGames(games.filter((game) => game.id !== id));
}

export async function saveSettings(settings: Omit<StoreSettings, 'updatedAt'>): Promise<void> {
  const payload: StoreSettings = {
    storeName: settings.storeName.trim(),
    tagline: settings.tagline.trim(),
    whatsappNumber: settings.whatsappNumber.trim(),
    localCurrencySymbol: settings.localCurrencySymbol.trim(),
    localCurrencyCode: settings.localCurrencyCode.trim().toUpperCase(),
    exchangeRate: Number(settings.exchangeRate),
    localDecimals: settings.localDecimals === 0 ? 0 : 2,
    defaultDeliveryMethod: settings.defaultDeliveryMethod.trim(),
    rateMode: normalizeRateMode(settings.rateMode),
    binancePriceType: normalizeBinancePriceType(settings.binancePriceType),
    showRateBadge: Boolean(settings.showRateBadge),
    turkeyPricing: normalizeTurkeyPricing(settings.turkeyPricing),
    updatedAt: Date.now(),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'settings', 'store'), payload);
    writeCachedCloudSettings(payload);
    return;
  }

  writeLocalSettings(payload);
}

export function resetDemoData(): void {
  if (isFirebaseConfigured) return;
  void import('../data/seedData').then(({ SEED_GAMES }) => {
    writeLocalGames([...SEED_GAMES]);
    writeLocalSettings({ ...DEFAULT_SETTINGS, updatedAt: Date.now() });
  });
}

export async function seedFirestoreCatalog(
  settingsToSave?: Omit<StoreSettings, 'updatedAt'>
): Promise<number> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase no está configurado en .env.local.');
  }

  const { SEED_GAMES } = await import('../data/seedData');

  const batchSize = 80;
  for (let i = 0; i < SEED_GAMES.length; i += batchSize) {
    const chunk = SEED_GAMES.slice(i, i + batchSize);
    const batch = writeBatch(db);
    for (const game of chunk) {
      batch.set(doc(db, 'games', game.id), {
        name: game.name.trim().slice(0, 150),
        priceUsd: Number(game.priceUsd),
        coverUrl: game.coverUrl.trim(),
        platform: game.platform,
        deliveryMethod: game.deliveryMethod.trim().slice(0, 80),
        available: Boolean(game.available),
        featured: Boolean(game.featured),
        priceMode: normalizeGamePriceMode(game.priceMode),
        xboxProductId: (game.xboxProductId ?? '').trim().slice(0, 40),
        priceTry: normalizeNonNegativeNumber(game.priceTry, 0),
        msrpTry: normalizeNonNegativeNumber(game.msrpTry, 0),
        refPriceUsd: normalizeNonNegativeNumber(game.refPriceUsd, 0),
        createdAt: game.createdAt,
        updatedAt: Date.now(),
      });
    }
    await batch.commit();
  }

  const baseSettings = settingsToSave ?? DEFAULT_SETTINGS;
  await saveSettings({
    storeName: baseSettings.storeName,
    tagline: baseSettings.tagline,
    whatsappNumber: baseSettings.whatsappNumber,
    localCurrencySymbol: baseSettings.localCurrencySymbol,
    localCurrencyCode: baseSettings.localCurrencyCode,
    exchangeRate: baseSettings.exchangeRate,
    localDecimals: baseSettings.localDecimals,
    defaultDeliveryMethod: baseSettings.defaultDeliveryMethod,
    rateMode: baseSettings.rateMode,
    binancePriceType: baseSettings.binancePriceType,
    showRateBadge: baseSettings.showRateBadge,
    turkeyPricing: baseSettings.turkeyPricing,
  });

  return SEED_GAMES.length;
}
