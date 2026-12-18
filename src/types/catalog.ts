export type Platform = 'xbox' | 'playstation' | 'nintendo' | 'pc' | 'giftcard';

export type CompatiblePlatform = 'Xbox Series X|S' | 'Xbox One' | 'Xbox 360' | 'PC';

export type RateMode = 'bcv-auto' | 'binance-p2p' | 'manual';

export type BinancePriceType = 'ask' | 'bid' | 'avg';

export type GamePriceMode = 'auto-tr' | 'manual';

export type TurkeyCostMode = 'per-lira' | 'giftcard-pack';

export type PriceRounding = 'none' | 'dot99' | 'whole';

export interface TurkeyPricingConfig {
  enabled: boolean;
  costMode: TurkeyCostMode;
  smallCardsEnabled: boolean;
  card50Usd: number;
  card100Usd: number;
  card300Usd: number;
  card500Usd: number;
  card1000Usd: number;
  card1500Usd: number;
  card3000Usd: number;
  card5000Usd: number;
  minMarginUsd: number;
  maxMarginUsd: number;
  competitiveCapEnabled: boolean;
  competitiveUndercutPct: number;
  rounding: PriceRounding;
  showDiscountBadge: boolean;
  showGiftGameBadge: boolean;
  minOrderEnabled: boolean;
  minOrderUsd: number;
  minOrderDiscountPct: number;
  autoPublishDeals: boolean;
  dealsMinDiscount: number;
  dealsMaxCount: number;
}

export interface Game {
  id: string;
  name: string;
  priceUsd: number;
  coverUrl: string;
  platform: Platform;
  compatiblePlatforms?: CompatiblePlatform[];
  deliveryMethod: string;
  available: boolean;
  featured: boolean;
  priceMode: GamePriceMode;
  xboxProductId: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  createdAt: number;
  updatedAt: number;
}

export type GameInput = Omit<Game, 'id' | 'createdAt' | 'updatedAt'>;

export interface StoreSettings {
  storeName: string;
  tagline: string;
  whatsappNumber: string;
  localCurrencySymbol: string;
  localCurrencyCode: string;
  exchangeRate: number;
  localDecimals: 0 | 2;
  defaultDeliveryMethod: string;
  rateMode: RateMode;
  binancePriceType: BinancePriceType;
  showRateBadge: boolean;
  turkeyPricing: TurkeyPricingConfig;
  updatedAt: number;
}

export interface CartItem {
  game: Game;
  quantity: number;
  includesGiftGame?: boolean;
}

export interface GameReview {
  id: string;
  gameId: string;
  author: string;
  rating: number;
  comment: string;
  createdAt: number;
}

export interface GameOfficialMeta {
  avgRating: number;
  ratingCount: number;
  summary: string;
  publisher: string;
  releaseYear: number;
  compatiblePlatforms?: CompatiblePlatform[];
  optimizedXs?: boolean;
}

export type OrderStatus = 'pendiente' | 'confirmada' | 'completada' | 'cancelada';

export interface OrderItem {
  gameId: string;
  name: string;
  coverUrl: string;
  platform: Platform;
  quantity: number;
  unitPriceUsd: number;
  subtotalUsd: number;
  includesGiftGame?: boolean;
}

export interface StoreOrder {
  orderCode: string;
  status: OrderStatus;
  customerName: string;
  customerNote: string;
  items: OrderItem[];
  subtotalUsd: number;
  discountPct: number;
  discountUsd: number;
  totalUsd: number;
  totalLocal: number;
  localCurrencyCode: string;
  exchangeRate: number;
  rateMode: RateMode;
  deliveryMethod: string;
  createdAt: number;
  updatedAt: number;
}

export interface PlatformMeta {
  id: Platform;
  label: string;
  shortLabel: string;
  badgeClass: string;
  pillActiveClass: string;
  accentHex: string;
}

export const PLATFORM_ORDER: Platform[] = [
  'xbox',
  'playstation',
  'nintendo',
  'pc',
  'giftcard',
];

export const PLATFORM_META: Record<Platform, PlatformMeta> = {
  xbox: {
    id: 'xbox',
    label: 'Xbox Series / One',
    shortLabel: 'XBOX',
    badgeClass: 'bg-[#107C10]/95 text-white border border-emerald-400/30',
    pillActiveClass: 'bg-[#107C10] text-white border-[#22C55E]/50 shadow-lg shadow-emerald-950/50',
    accentHex: '#107C10',
  },
  playstation: {
    id: 'playstation',
    label: 'PlayStation',
    shortLabel: 'PS4 / PS5',
    badgeClass: 'bg-[#0070D1]/95 text-white border border-sky-400/30',
    pillActiveClass: 'bg-[#0070D1] text-white border-sky-400/50 shadow-lg shadow-blue-950/50',
    accentHex: '#0070D1',
  },
  nintendo: {
    id: 'nintendo',
    label: 'Nintendo Switch',
    shortLabel: 'NINTENDO',
    badgeClass: 'bg-rose-600/95 text-white border border-rose-400/30',
    pillActiveClass: 'bg-rose-600 text-white border-rose-400/50 shadow-lg shadow-rose-950/50',
    accentHex: '#E11D48',
  },
  pc: {
    id: 'pc',
    label: 'PC / Steam',
    shortLabel: 'PC',
    badgeClass: 'bg-indigo-600/95 text-white border border-indigo-400/30',
    pillActiveClass: 'bg-indigo-600 text-white border-indigo-400/50 shadow-lg shadow-indigo-950/50',
    accentHex: '#4F46E5',
  },
  giftcard: {
    id: 'giftcard',
    label: 'Giftcards & Recargas',
    shortLabel: 'GIFTCARD',
    badgeClass: 'bg-amber-500/95 text-slate-950 font-bold border border-amber-300/40',
    pillActiveClass: 'bg-amber-500 text-slate-950 font-semibold border-amber-300/50 shadow-lg shadow-amber-950/40',
    accentHex: '#F59E0B',
  },
};
