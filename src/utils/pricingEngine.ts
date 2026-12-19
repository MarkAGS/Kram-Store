import { Game, TurkeyPricingConfig } from '../types/catalog';

export type GiftcardProvider = 'Coinsbee' | 'Turgame';

export interface GiftcardLineItem {
  tryAmount: number;
  qty: number;
  provider: GiftcardProvider;
  unitUsd: number;
  subtotalUsd: number;
}

export interface GiftcardPackResult {
  totalTryReload: number;
  leftoverTry: number;
  totalUsdCost: number;
  summaryLabel: string;
  providers: GiftcardProvider[];
  breakdown: GiftcardLineItem[];
}

export interface SuggestedGiftGame {
  id: string;
  name: string;
  priceTry: number;
  coverUrl: string;
  remainingAfterGiftTry: number;
  fromReserve?: boolean;
  consoleLabel?: string;
}

export interface GiftGameCandidate {
  id: string;
  name: string;
  priceTry: number;
  msrpTry: number;
  refPriceUsd: number;
  coverUrl: string;
  available: boolean;
  platform?: string;
  xboxProductId?: string;
  ratingCount?: number;
  consoleLabel?: string;
  fromReserve?: boolean;
}

export interface GamePricingBreakdown {
  finalPriceUsd: number;
  isAutoCalculated: boolean;
  baseCostUsd: number;
  proportionalCostUsd: number;
  giftcardPack: GiftcardPackResult;
  appliedMarginUsd: number;
  discountPercent: number;
  cappedByCompetitive: boolean;
  savingsVsRefUsd: number;
  suggestedGiftGame: SuggestedGiftGame | null;
}

export interface ResolvedGameEntry {
  game: Game;
  resolvedGame: Game;
  pricing: GamePricingBreakdown;
}

export const DEFAULT_TURKEY_PRICING: TurkeyPricingConfig = {
  enabled: true,
  costMode: 'giftcard-pack',
  smallCardsEnabled: true,
  card50Usd: 1.04,
  card100Usd: 2.09,
  card300Usd: 5.79,
  card500Usd: 9.68,
  card1000Usd: 19.35,
  card1500Usd: 29.03,
  card3000Usd: 58.06,
  card5000Usd: 96.77,
  minMarginUsd: 5,
  maxMarginUsd: 10,
  competitiveCapEnabled: true,
  competitiveUndercutPct: 10,
  rounding: 'dot99',
  showDiscountBadge: true,
  showGiftGameBadge: true,
  minOrderEnabled: false,
  minOrderUsd: 10,
  minOrderDiscountPct: 10,
  autoPublishDeals: false,
  dealsMinDiscount: 30,
  dealsMaxCount: 25,
};

const MIN_LEFTOVER_FOR_GIFT_TRY = 15;
// Strong preference for using the fewest giftcards possible (so e.g. 1749 TL uses 1x1500 + 1x300 = 2 cards instead of 4),
// plus a slight tie-breaker toward keeping a single provider when card counts are equal.
const CARD_COUNT_TIEBREAK_PENALTY_USD = 1.15;
const MIXED_PROVIDER_PENALTY_USD = 0.20;
const DP_UNIT_TRY = 50;

interface DenomSpec {
  tryAmount: number;
  units: number;
  unitUsd: number;
  provider: GiftcardProvider;
  unitLabel: 'TRY' | 'TL';
}

interface DpState {
  cost: number;
  cardCount: number;
  hasCoinsbee: boolean;
  hasTurgame: boolean;
  score: number;
  counts: number[];
}

const OPTIMAL_GIFTCARDS_CACHE = new Map<string, GiftcardPackResult>();
const MAX_GIFTCARDS_CACHE_SIZE = 4000;

function computeOptimalGiftcardsUncached(
  priceTry: number,
  config: TurkeyPricingConfig
): GiftcardPackResult {
  if (!Number.isFinite(priceTry) || priceTry <= 0) {
    return {
      totalTryReload: 0,
      leftoverTry: 0,
      totalUsdCost: 0,
      summaryLabel: '0 TL',
      providers: [],
      breakdown: [],
    };
  }

  const candidateDenoms: DenomSpec[] = [
    { tryAmount: 50, units: 1, unitUsd: config.card50Usd, provider: 'Coinsbee', unitLabel: 'TRY' },
    { tryAmount: 100, units: 2, unitUsd: config.card100Usd, provider: 'Coinsbee', unitLabel: 'TRY' },
    { tryAmount: 300, units: 6, unitUsd: config.card300Usd, provider: 'Turgame', unitLabel: 'TL' },
    { tryAmount: 500, units: 10, unitUsd: config.card500Usd, provider: 'Turgame', unitLabel: 'TL' },
    { tryAmount: 1000, units: 20, unitUsd: config.card1000Usd, provider: 'Turgame', unitLabel: 'TL' },
    { tryAmount: 1500, units: 30, unitUsd: config.card1500Usd, provider: 'Turgame', unitLabel: 'TL' },
    { tryAmount: 3000, units: 60, unitUsd: config.card3000Usd, provider: 'Turgame', unitLabel: 'TL' },
    { tryAmount: 5000, units: 100, unitUsd: config.card5000Usd, provider: 'Turgame', unitLabel: 'TL' },
  ];
  const allDenoms = candidateDenoms.filter((d) => {
    if (!Number.isFinite(d.unitUsd) || d.unitUsd <= 0) return false;
    if (config.smallCardsEnabled === false && d.tryAmount < 300) return false;
    return true;
  });

  if (allDenoms.length === 0) {
    return {
      totalTryReload: 0,
      leftoverTry: 0,
      totalUsdCost: 0,
      summaryLabel: '—',
      providers: [],
      breakdown: [],
    };
  }

  // Handle unusually large totals in O(1) by pre-allocating 5000 TL cards above 15000 TRY
  let pre5000Count = 0;
  let remainingTry = priceTry;
  const maxDenom = allDenoms[allDenoms.length - 1];
  if (remainingTry > 15000 && maxDenom.tryAmount === 5000) {
    pre5000Count = Math.floor((remainingTry - 10000) / 5000);
    remainingTry -= pre5000Count * 5000;
  }

  const targetUnits = Math.max(1, Math.ceil(remainingTry / DP_UNIT_TRY));
  const maxDenomUnits = allDenoms.reduce((m, d) => Math.max(m, d.units), 1);
  const maxUnits = targetUnits + maxDenomUnits;

  const dp: (DpState | null)[] = new Array(maxUnits + 1).fill(null);
  dp[0] = {
    cost: 0,
    cardCount: 0,
    hasCoinsbee: false,
    hasTurgame: false,
    score: 0,
    counts: new Array(allDenoms.length).fill(0),
  };

  for (let u = 0; u < maxUnits; u++) {
    const cur = dp[u];
    if (!cur) continue;

    for (let i = 0; i < allDenoms.length; i++) {
      const denom = allDenoms[i];
      const nextU = u + denom.units;
      if (nextU > maxUnits) continue;

      const nextCost = cur.cost + denom.unitUsd;
      const nextCardCount = cur.cardCount + 1;
      const nextCoinsbee = cur.hasCoinsbee || denom.provider === 'Coinsbee';
      const nextTurgame = cur.hasTurgame || denom.provider === 'Turgame';
      const mixedPenalty = nextCoinsbee && nextTurgame ? MIXED_PROVIDER_PENALTY_USD : 0;
      const nextScore =
        nextCost + nextCardCount * CARD_COUNT_TIEBREAK_PENALTY_USD + mixedPenalty;
      const prevBest = dp[nextU];

      if (
        !prevBest ||
        nextScore < prevBest.score - 0.0001 ||
        (Math.abs(nextScore - prevBest.score) <= 0.0001 && nextCardCount < prevBest.cardCount)
      ) {
        const nextCounts = [...cur.counts];
        nextCounts[i] += 1;
        dp[nextU] = {
          cost: nextCost,
          cardCount: nextCardCount,
          hasCoinsbee: nextCoinsbee,
          hasTurgame: nextTurgame,
          score: nextScore,
          counts: nextCounts,
        };
      }
    }
  }

  let bestState: DpState | null = null;
  let bestUnits = 0;
  for (let u = targetUnits; u <= maxUnits; u++) {
    const candidate = dp[u];
    if (!candidate) continue;

    if (
      !bestState ||
      candidate.score < bestState.score - 0.0001 ||
      (Math.abs(candidate.score - bestState.score) <= 0.0001 &&
        (candidate.cardCount < bestState.cardCount ||
          (candidate.cardCount === bestState.cardCount && u < bestUnits)))
    ) {
      bestState = candidate;
      bestUnits = u;
    }
  }

  if (!bestState) {
    return {
      totalTryReload: 0,
      leftoverTry: 0,
      totalUsdCost: 0,
      summaryLabel: '—',
      providers: [],
      breakdown: [],
    };
  }

  const counts = [...bestState.counts];
  if (pre5000Count > 0) {
    const idx5000 = allDenoms.findIndex((d) => d.tryAmount === 5000);
    if (idx5000 >= 0) {
      counts[idx5000] += pre5000Count;
    }
  }

  const breakdown: GiftcardLineItem[] = [];
  const labelParts: string[] = [];
  const providerSet = new Set<GiftcardProvider>();
  let totalTryReload = 0;
  let totalUsdCost = 0;

  for (let i = allDenoms.length - 1; i >= 0; i--) {
    const qty = counts[i];
    if (qty <= 0) continue;
    const denom = allDenoms[i];
    const subtotalUsd = Number((qty * denom.unitUsd).toFixed(2));
    totalTryReload += qty * denom.tryAmount;
    totalUsdCost += qty * denom.unitUsd;
    providerSet.add(denom.provider);
    breakdown.push({
      tryAmount: denom.tryAmount,
      qty,
      provider: denom.provider,
      unitUsd: denom.unitUsd,
      subtotalUsd,
    });
    labelParts.push(`${qty}×${denom.tryAmount} ${denom.unitLabel}`);
  }

  const providers = Array.from(providerSet);
  const providerTag = providers.length > 0 ? ` (${providers.join(' + ')})` : '';

  return {
    totalTryReload,
    leftoverTry: Number(Math.max(0, totalTryReload - priceTry).toFixed(2)),
    totalUsdCost: Number(totalUsdCost.toFixed(2)),
    summaryLabel: `${labelParts.join(' + ')}${providerTag}`,
    providers,
    breakdown,
  };
}

export function computeOptimalGiftcards(
  priceTry: number,
  config: TurkeyPricingConfig
): GiftcardPackResult {
  if (!Number.isFinite(priceTry) || priceTry <= 0) {
    return computeOptimalGiftcardsUncached(priceTry, config);
  }

  const key = `${priceTry}|${config.smallCardsEnabled === false ? 0 : 1}|${config.card50Usd}|${config.card100Usd}|${config.card300Usd}|${config.card500Usd}|${config.card1000Usd}|${config.card1500Usd}|${config.card3000Usd}|${config.card5000Usd}`;
  const cached = OPTIMAL_GIFTCARDS_CACHE.get(key);
  if (cached) {
    return cached;
  }

  const computed = computeOptimalGiftcardsUncached(priceTry, config);
  if (OPTIMAL_GIFTCARDS_CACHE.size >= MAX_GIFTCARDS_CACHE_SIZE) {
    const firstKey = OPTIMAL_GIFTCARDS_CACHE.keys().next().value;
    if (firstKey !== undefined) {
      OPTIMAL_GIFTCARDS_CACHE.delete(firstKey);
    }
  }
  OPTIMAL_GIFTCARDS_CACHE.set(key, computed);
  return computed;
}

export function findSuggestedGiftGame(
  game: { id?: string; xboxProductId?: string },
  leftoverTry: number,
  pool: GiftGameCandidate[]
): SuggestedGiftGame | null {
  if (leftoverTry < MIN_LEFTOVER_FOR_GIFT_TRY || pool.length === 0) {
    return null;
  }

  const currentId = game.id ?? '';
  const currentXboxId = (game.xboxProductId ?? '').trim().toUpperCase();

  const matches = pool.filter((candidate) => {
    if (!candidate.available || candidate.priceTry <= 0) return false;
    if (candidate.priceTry > leftoverTry) return false;
    if (currentId && candidate.id === currentId) return false;
    const candXboxId = (candidate.xboxProductId ?? '').trim().toUpperCase();
    if (currentXboxId && candXboxId && candXboxId === currentXboxId) return false;
    return true;
  });

  if (matches.length === 0) {
    return null;
  }

  // Maximize leftover balance usage (within 8 TRY / 15% of best fit), preferring popular Xbox One/Series games
  const maxFitPrice = matches.reduce((max, m) => Math.max(max, m.priceTry), 0);
  const threshold = Math.max(0, maxFitPrice - Math.max(8, maxFitPrice * 0.15));
  const topBand = matches.filter((m) => m.priceTry >= threshold);

  topBand.sort((a, b) => {
    const popA = a.ratingCount ?? 0;
    const popB = b.ratingCount ?? 0;
    if (popB !== popA) return popB - popA;
    if (b.priceTry !== a.priceTry) return b.priceTry - a.priceTry;
    if (b.refPriceUsd !== a.refPriceUsd) return b.refPriceUsd - a.refPriceUsd;
    return a.name.localeCompare(b.name, 'es');
  });

  const best = topBand[0];
  return {
    id: best.id,
    name: best.name,
    priceTry: best.priceTry,
    coverUrl: best.coverUrl,
    remainingAfterGiftTry: Number(Math.max(0, leftoverTry - best.priceTry).toFixed(2)),
    fromReserve: best.fromReserve,
    consoleLabel: best.consoleLabel,
  };
}

function applyCommercialRounding(amount: number, rounding: TurkeyPricingConfig['rounding']): number {
  const safe = Math.max(0, amount);
  if (rounding === 'whole') {
    return Math.ceil(safe);
  }
  if (rounding === 'dot99') {
    const roundedCents = Math.round(safe * 100);
    if (roundedCents % 100 === 99) {
      return Number((roundedCents / 100).toFixed(2));
    }
    return Number(Math.max(0.99, Math.ceil(safe) - 0.01).toFixed(2));
  }
  return Number(safe.toFixed(2));
}

type GiftGameFinder = (
  game: { id?: string; xboxProductId?: string },
  leftoverTry: number
) => SuggestedGiftGame | null;

function createGiftGameFinder(pool: GiftGameCandidate[]): GiftGameFinder {
  const validSorted = pool
    .filter((c) => c.available && c.priceTry > 0)
    .sort((a, b) => a.priceTry - b.priceTry);

  if (validSorted.length === 0) {
    return () => null;
  }

  const bandCache = new Map<number, GiftGameCandidate[]>();

  const findBestBand = (leftoverTry: number): GiftGameCandidate[] => {
    const key = Math.round(leftoverTry * 100);
    const cached = bandCache.get(key);
    if (cached !== undefined) return cached;

    // Binary search last index with priceTry <= leftoverTry
    let lo = 0;
    let hi = validSorted.length - 1;
    let endIdx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      if (validSorted[mid].priceTry <= leftoverTry) {
        endIdx = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    if (endIdx < 0) {
      bandCache.set(key, []);
      return [];
    }

    const maxFitPrice = validSorted[endIdx].priceTry;
    const threshold = Math.max(0, maxFitPrice - Math.max(8, maxFitPrice * 0.15));
    const band: GiftGameCandidate[] = [];
    for (let i = endIdx; i >= 0 && validSorted[i].priceTry >= threshold; i--) {
      band.push(validSorted[i]);
    }

    band.sort((a, b) => {
      const popA = a.ratingCount ?? 0;
      const popB = b.ratingCount ?? 0;
      if (popB !== popA) return popB - popA;
      if (b.priceTry !== a.priceTry) return b.priceTry - a.priceTry;
      if (b.refPriceUsd !== a.refPriceUsd) return b.refPriceUsd - a.refPriceUsd;
      return a.name.localeCompare(b.name, 'es');
    });

    const top = band.slice(0, 3);
    bandCache.set(key, top);
    return top;
  };

  return (game, leftoverTry) => {
    if (leftoverTry < MIN_LEFTOVER_FOR_GIFT_TRY) return null;
    const top = findBestBand(leftoverTry);
    if (top.length === 0) return null;

    const currentId = game.id ?? '';
    const currentXboxId = (game.xboxProductId ?? '').trim().toUpperCase();
    const first = top[0];
    const firstXboxId = (first.xboxProductId ?? '').trim().toUpperCase();
    const isSelf =
      (currentId && first.id === currentId) ||
      Boolean(currentXboxId && firstXboxId && firstXboxId === currentXboxId);

    if (isSelf) {
      return findSuggestedGiftGame(game, leftoverTry, validSorted);
    }

    return {
      id: first.id,
      name: first.name,
      priceTry: first.priceTry,
      coverUrl: first.coverUrl,
      remainingAfterGiftTry: Number(Math.max(0, leftoverTry - first.priceTry).toFixed(2)),
      fromReserve: first.fromReserve,
      consoleLabel: first.consoleLabel,
    };
  };
}

export function calculateGamePricing(
  game: Pick<Game, 'priceUsd' | 'priceMode' | 'priceTry' | 'msrpTry' | 'refPriceUsd'> & {
    id?: string;
    xboxProductId?: string;
  },
  config: TurkeyPricingConfig,
  giftPool: GiftGameCandidate[] = [],
  giftFinder?: GiftGameFinder
): GamePricingBreakdown {
  const discountPercent =
    game.msrpTry > game.priceTry && game.priceTry > 0
      ? Math.round(((game.msrpTry - game.priceTry) / game.msrpTry) * 100)
      : 0;

  const emptyPack: GiftcardPackResult = {
    totalTryReload: 0,
    leftoverTry: 0,
    totalUsdCost: 0,
    summaryLabel: '—',
    providers: [],
    breakdown: [],
  };

  if (!config.enabled || game.priceMode !== 'auto-tr' || game.priceTry <= 0) {
    const manualPrice = Number(Math.max(0, game.priceUsd).toFixed(2));
    const pack = game.priceTry > 0 ? computeOptimalGiftcards(game.priceTry, config) : emptyPack;
    return {
      finalPriceUsd: manualPrice,
      isAutoCalculated: false,
      baseCostUsd: 0,
      proportionalCostUsd: 0,
      giftcardPack: pack,
      appliedMarginUsd: 0,
      discountPercent,
      cappedByCompetitive: false,
      savingsVsRefUsd:
        game.refPriceUsd > manualPrice
          ? Number((game.refPriceUsd - manualPrice).toFixed(2))
          : 0,
      suggestedGiftGame: null,
    };
  }

  const useComboShared300 =
    config.smallCardsEnabled === false &&
    config.minOrderEnabled &&
    config.minOrderUsd > 0 &&
    game.priceTry > 0 &&
    game.priceTry < 300;
  const comboLiraRateUsd =
    config.card300Usd > 0 ? config.card300Usd / 300 : config.card1000Usd / 1000;
  const proportionalCostUsd = Number(
    (game.priceTry * (useComboShared300 ? comboLiraRateUsd : config.card1000Usd / 1000)).toFixed(2)
  );
  const giftcardPack = computeOptimalGiftcards(game.priceTry, config);
  const baseCostUsd =
    useComboShared300 || config.costMode !== 'giftcard-pack'
      ? proportionalCostUsd
      : giftcardPack.totalUsdCost;

  const minMargin = Math.max(0, config.minMarginUsd);
  const maxMargin = Math.max(minMargin, config.maxMarginUsd);
  const scale = Math.min(1, Math.max(0, (baseCostUsd - 6) / 24));
  const targetMargin = minMargin + scale * (maxMargin - minMargin);

  let rawSell = baseCostUsd + targetMargin;
  const floorPrice = baseCostUsd + minMargin;
  let cappedByCompetitive = false;

  if (config.competitiveCapEnabled && game.refPriceUsd > 0) {
    const competitiveTarget =
      game.refPriceUsd * (1 - Math.max(0, config.competitiveUndercutPct) / 100);
    if (rawSell > competitiveTarget) {
      rawSell = Math.max(floorPrice, competitiveTarget);
      cappedByCompetitive = true;
    }
  }

  const finalPriceUsd = applyCommercialRounding(rawSell, config.rounding);
  const appliedMarginUsd = Number((finalPriceUsd - baseCostUsd).toFixed(2));
  const savingsVsRefUsd =
    game.refPriceUsd > finalPriceUsd
      ? Number((game.refPriceUsd - finalPriceUsd).toFixed(2))
      : 0;

  const suggestedGiftGame = giftFinder
    ? giftFinder(game, giftcardPack.leftoverTry)
    : findSuggestedGiftGame(game, giftcardPack.leftoverTry, giftPool);

  return {
    finalPriceUsd,
    isAutoCalculated: true,
    baseCostUsd,
    proportionalCostUsd,
    giftcardPack,
    appliedMarginUsd,
    discountPercent,
    cappedByCompetitive,
    savingsVsRefUsd,
    suggestedGiftGame,
  };
}

export function resolveCatalogGames(
  games: Game[],
  config: TurkeyPricingConfig,
  extraGiftPool: GiftGameCandidate[] = []
): ResolvedGameEntry[] {
  const seenIds = new Set<string>();
  const seenXboxIds = new Set<string>();
  const giftPool: GiftGameCandidate[] = [];

  for (const g of games) {
    if (!g.available || g.platform !== 'xbox' || g.priceTry <= 0) continue;
    seenIds.add(g.id);
    const xid = (g.xboxProductId ?? '').trim().toUpperCase();
    if (xid) seenXboxIds.add(xid);
    giftPool.push({
      id: g.id,
      name: g.name,
      priceTry: g.priceTry,
      msrpTry: g.msrpTry,
      refPriceUsd: g.refPriceUsd,
      coverUrl: g.coverUrl,
      available: g.available,
      platform: g.platform,
      xboxProductId: g.xboxProductId,
      fromReserve: false,
    });
  }

  for (const extra of extraGiftPool) {
    if (!extra.available || extra.priceTry <= 0) continue;
    const xid = (extra.xboxProductId ?? '').trim().toUpperCase();
    if (seenIds.has(extra.id) || (xid && seenXboxIds.has(xid))) continue;
    seenIds.add(extra.id);
    if (xid) seenXboxIds.add(xid);
    giftPool.push({ ...extra, fromReserve: true });
  }

  const giftFinder =
    config.enabled && config.costMode === 'giftcard-pack'
      ? createGiftGameFinder(giftPool)
      : () => null;

  return games.map((game) => {
    const pricing = calculateGamePricing(game, config, giftPool, giftFinder);
    return {
      game,
      resolvedGame: {
        ...game,
        priceUsd: pricing.finalPriceUsd,
      },
      pricing,
    };
  });
}

export function buildGgDealsSearchUrl(gameName: string): string {
  return `https://gg.deals/games/?title=${encodeURIComponent(gameName)}&platform=4`;
}

export function buildEnebaSearchUrl(gameName: string): string {
  return `https://www.eneba.com/store/all?text=${encodeURIComponent(`${gameName} xbox`)}`;
}
