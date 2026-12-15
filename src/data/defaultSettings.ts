import { StoreSettings } from '../types/catalog';
import { DEFAULT_TURKEY_PRICING } from '../utils/pricingEngine';

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Kram Store',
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

export const DEFAULT_COVER_URL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 400'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%230F2416'/%3E%3Cstop offset='100%25' stop-color='%230B0E11'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='300' height='400' fill='url(%23g)'/%3E%3Ccircle cx='150' cy='180' r='44' fill='%23107C10' fill-opacity='0.28' stroke='%2322C55E' stroke-width='3'/%3E%3Cpath d='M132 162l36 36m0-36l-36 36' stroke='%2322C55E' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E";

export function resolveCoverUrl(url: unknown): string {
  if (typeof url !== 'string' || !url.trim()) {
    return DEFAULT_COVER_URL;
  }
  const clean = url.trim();
  if (clean.startsWith('/covers/')) {
    return DEFAULT_COVER_URL;
  }
  return clean;
}
