import { Game, StoreSettings } from '../types/catalog';
import {
  calculateGamePricing,
  DEFAULT_TURKEY_PRICING,
  GiftGameCandidate,
} from '../utils/pricingEngine';
import { XBOX_COVERS } from './coverAssets';
import xboxGiftDatabase from './xboxGiftDatabase.json';
import xboxPublicExpansion from './xboxPublicExpansion.json';
import xboxTurkeyPrices from './xboxTurkeyPrices.json';

interface SyncedPriceRecord {
  xboxProductId: string;
  matchedTitle: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
}

interface TopXboxRecord {
  slug: string;
  xboxProductId: string;
  name: string;
  coverUrl: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  ratingCount: number;
  consoleLabel: string;
  featured: boolean;
}

interface ReserveXboxRecord {
  xboxProductId: string;
  name: string;
  coverUrl: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  ratingCount: number;
  consoleLabel: string;
}

const SYNCED_ITEMS = xboxTurkeyPrices.items as Record<string, SyncedPriceRecord>;
const TOP_EXPANSION_ITEMS = (xboxPublicExpansion.items || []) as TopXboxRecord[];
const RESERVE_ITEMS = (xboxGiftDatabase.items || []) as ReserveXboxRecord[];

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'VaultPlay Digital',
  tagline: 'Juegos digitales para Xbox Series X|S, Xbox One y Xbox 360 mediante Giftcards y Recargas',
  whatsappNumber: '584120000000',
  localCurrencySymbol: 'Bs.',
  localCurrencyCode: 'VES',
  exchangeRate: 50,
  localDecimals: 2,
  defaultDeliveryMethod: 'Giftcard / Recarga',
  rateMode: 'bcv-auto',
  binancePriceType: 'ask',
  showRateBadge: true,
  turkeyPricing: { ...DEFAULT_TURKEY_PRICING },
  updatedAt: 1765700000000,
};

interface SeedEntry {
  slug: keyof typeof XBOX_COVERS;
  name: string;
  priceUsd: number;
  featured: boolean;
}

const XBOX_SEED_LIST: SeedEntry[] = [
  { slug: 'cod-mw4', name: 'Call of Duty: Modern Warfare IV', priceUsd: 54.99, featured: true },
  { slug: 'battlefield-6', name: 'Battlefield 6', priceUsd: 49.99, featured: true },
  { slug: 'gears-of-war-e-day', name: 'Gears of War: E-Day', priceUsd: 49.99, featured: true },
  { slug: 'cronos-the-new-dawn', name: 'Cronos: The New Dawn', priceUsd: 44.99, featured: true },
  { slug: 'ff7-rebirth', name: 'Final Fantasy VII Rebirth', priceUsd: 44.99, featured: true },
  { slug: 'ac-black-flag-resynced', name: "Assassin's Creed Black Flag Resynced", priceUsd: 39.99, featured: true },
  { slug: 'gta-v', name: 'Grand Theft Auto V', priceUsd: 19.99, featured: true },
  { slug: 'rdr2', name: 'Red Dead Redemption 2', priceUsd: 24.99, featured: true },
  { slug: 'forza-horizon-5', name: 'Forza Horizon 5', priceUsd: 29.99, featured: true },
  { slug: 'cyberpunk-2077', name: 'Cyberpunk 2077', priceUsd: 29.99, featured: true },
  { slug: 'street-fighter-6', name: 'Street Fighter 6', priceUsd: 29.99, featured: false },
  { slug: 'mk-trilogy-bundle', name: 'Mortal Kombat Bundle (MK XL + MK 1 Definitive + MK 11 Ultimate)', priceUsd: 34.99, featured: true },
  { slug: 'dead-space', name: 'Dead Space (Remake)', priceUsd: 19.99, featured: false },
  { slug: 'ac-valhalla', name: "Assassin's Creed Valhalla", priceUsd: 19.99, featured: false },
  { slug: 'far-cry-6', name: 'Far Cry 6', priceUsd: 19.99, featured: false },
  { slug: 'far-cry-5', name: 'Far Cry 5', priceUsd: 12.99, featured: false },
  { slug: 'far-cry-4', name: 'Far Cry 4', priceUsd: 9.99, featured: false },
  { slug: 'far-cry-3', name: 'Far Cry 3 (Xbox 360 / Retrocompatible)', priceUsd: 7.99, featured: false },
  { slug: 'gta-trilogy', name: 'Grand Theft Auto: The Trilogy — The Definitive Edition', priceUsd: 24.99, featured: false },
  { slug: 'gta-iv', name: 'Grand Theft Auto IV', priceUsd: 11.99, featured: false },
  { slug: 'mafia-trilogy', name: 'Mafia: Trilogy', priceUsd: 19.99, featured: false },
  { slug: 'tomb-raider-trilogy', name: 'Tomb Raider: Definitive Survivor Trilogy', priceUsd: 19.99, featured: false },
  { slug: 'tomb-raider-definitive', name: 'Tomb Raider: Definitive Edition', priceUsd: 8.99, featured: false },
  { slug: 'ac-triple-pack', name: "Assassin's Creed Triple Pack (Black Flag, Unity, Syndicate)", priceUsd: 22.99, featured: false },
  { slug: 'ac-ezio-collection', name: "Assassin's Creed: The Ezio Collection", priceUsd: 14.99, featured: false },
  { slug: 'mk11-ultimate', name: 'Mortal Kombat 11 Ultimate', priceUsd: 14.99, featured: false },
  { slug: 'ultimate-fighter-bundle', name: 'Ultimate Fighter Bundle (MK 11 Ultimate + Injustice 2 Legendary)', priceUsd: 18.99, featured: false },
  { slug: 'tekken-7-originals', name: 'Tekken 7 — Originals Edition', priceUsd: 14.99, featured: false },
  { slug: 'cod-mw-remastered', name: 'Call of Duty: Modern Warfare Remastered', priceUsd: 17.99, featured: false },
  { slug: 'resident-evil-2', name: 'Resident Evil 2 (Remake)', priceUsd: 14.99, featured: false },
  { slug: 'resident-evil-3', name: 'Resident Evil 3 (Remake)', priceUsd: 14.99, featured: false },
  { slug: 'resident-evil-7', name: 'Resident Evil 7: Biohazard', priceUsd: 12.99, featured: false },
  { slug: 're-revelations-bundle', name: 'Resident Evil Revelations 1 & 2 Bundle', priceUsd: 11.99, featured: false },
  { slug: 'dark-souls-remastered', name: 'Dark Souls: Remastered', priceUsd: 19.99, featured: false },
  { slug: 'nier-automata', name: 'NieR:Automata Become As Gods Edition', priceUsd: 17.99, featured: false },
  { slug: 'mgsv-definitive', name: 'Metal Gear Solid V: The Definitive Experience', priceUsd: 12.99, featured: false },
  { slug: 'sifu', name: 'Sifu', priceUsd: 16.99, featured: false },
  { slug: 'payday-3', name: 'PAYDAY 3', priceUsd: 17.99, featured: false },
  { slug: 'monster-hunter-world', name: 'Monster Hunter: World', priceUsd: 12.99, featured: false },
  { slug: 'nfs-heat', name: 'Need for Speed Heat', priceUsd: 12.99, featured: false },
  { slug: 'nfs-payback', name: 'Need for Speed Payback', priceUsd: 8.99, featured: false },
  { slug: 'just-cause-3-xxl', name: 'Just Cause 3: XXL Edition', priceUsd: 8.99, featured: false },
  { slug: 'alien-isolation', name: 'Alien: Isolation', priceUsd: 10.99, featured: false },
  { slug: 'sniper-elite-3', name: 'Sniper Elite III: Afrika', priceUsd: 9.99, featured: false },
];

const BASE_TIMESTAMP = 1765745000000;

const BASE_XBOX_GAMES: Game[] = XBOX_SEED_LIST.map((item, idx) => {
  const ts = BASE_TIMESTAMP - idx * 60_000;
  const synced = SYNCED_ITEMS[item.slug];
  const hasTry = Boolean(synced && synced.priceTry > 0);
  const priceMode = hasTry ? 'auto-tr' : 'manual';
  const priceTry = synced?.priceTry ?? 0;
  const msrpTry = synced?.msrpTry ?? 0;
  const refPriceUsd = synced?.refPriceUsd ?? 0;

  const computed = calculateGamePricing(
    {
      priceUsd: item.priceUsd,
      priceMode,
      priceTry,
      msrpTry,
      refPriceUsd,
    },
    DEFAULT_TURKEY_PRICING
  );

  return {
    id: `xbox-${item.slug}`,
    name: item.name,
    priceUsd: hasTry ? computed.finalPriceUsd : item.priceUsd,
    coverUrl: XBOX_COVERS[item.slug],
    platform: 'xbox',
    deliveryMethod: 'Giftcard / Recarga',
    available: true,
    featured: item.featured,
    priceMode,
    xboxProductId: synced?.xboxProductId ?? '',
    priceTry,
    msrpTry,
    refPriceUsd,
    createdAt: ts,
    updatedAt: ts,
  };
});

const TOP_EXPANDED_XBOX_GAMES: Game[] = TOP_EXPANSION_ITEMS.map((item, idx) => {
  const ts = BASE_TIMESTAMP - (XBOX_SEED_LIST.length + idx) * 60_000;
  const computed = calculateGamePricing(
    {
      priceUsd: item.refPriceUsd > 0 ? item.refPriceUsd : 19.99,
      priceMode: 'auto-tr',
      priceTry: item.priceTry,
      msrpTry: item.msrpTry,
      refPriceUsd: item.refPriceUsd,
    },
    DEFAULT_TURKEY_PRICING
  );

  return {
    id: `xbox-${item.slug}`,
    name: item.name,
    priceUsd: computed.finalPriceUsd,
    coverUrl: item.coverUrl,
    platform: 'xbox',
    deliveryMethod: 'Giftcard / Recarga',
    available: true,
    featured: Boolean(item.featured),
    priceMode: 'auto-tr',
    xboxProductId: item.xboxProductId,
    priceTry: item.priceTry,
    msrpTry: item.msrpTry,
    refPriceUsd: item.refPriceUsd,
    createdAt: ts,
    updatedAt: ts,
  };
});

export const SEED_GAMES: Game[] = [...BASE_XBOX_GAMES, ...TOP_EXPANDED_XBOX_GAMES];

export const XBOX_GIFT_RESERVE_POOL: GiftGameCandidate[] = RESERVE_ITEMS.map((item) => ({
  id: `reserve-${item.xboxProductId.toLowerCase()}`,
  name: item.name,
  priceTry: item.priceTry,
  msrpTry: item.msrpTry,
  refPriceUsd: item.refPriceUsd,
  coverUrl: item.coverUrl,
  available: true,
  platform: 'xbox',
  xboxProductId: item.xboxProductId,
  ratingCount: item.ratingCount,
  consoleLabel: item.consoleLabel,
  fromReserve: true,
}));
