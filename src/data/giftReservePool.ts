import xboxGiftDatabase from './xboxGiftDatabase.json';
import { GiftGameCandidate } from '../utils/pricingEngine';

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

const RESERVE_ITEMS = (xboxGiftDatabase.items || []) as ReserveXboxRecord[];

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
