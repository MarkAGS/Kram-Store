import fs from 'node:fs';
import path from 'node:path';
import {
  extractBestCoverUrl,
  extractPurchasePrice,
  extractXboxCompatibility,
} from '../server/xboxStoreProxy.mjs';

const OUT_CATALOG_PATH = path.resolve('public/data/xbox-catalog.json');
const GIFT_DB_PATH = path.resolve('src/data/xboxGiftDatabase.json');

const MAX_EXTENDED_GAMES = 2200;

// Channels queried via Xbox's official paginated Browse API (x-ms-api-version: 1.1)
// Returned order from Emerald API IS Xbox.com's official "Interés" (relevance/interest) sort!
const EMERALD_CHANNELS = [
  { id: 'DynamicChannel.GameDeals', maxPages: 60, weightKey: 'deals' },
  { id: 'DynamicChannel.TopPaidGames', maxPages: 28, weightKey: 'topPaid' },
  { id: 'DynamicChannel.BestRatedGames', maxPages: 16, weightKey: 'bestRated' },
  { id: 'DynamicChannel.NewGames', maxPages: 16, weightKey: 'newGames' },
];

const EXCLUDED_KEYWORDS = [
  'soundtrack',
  'ost',
  'artbook',
  'avatar',
  'coins',
  'tokens',
  'currency',
  'credits',
  'season pass',
  'expansion pass',
  'upgrade',
  'yükseltmesi',
  'dlc',
  'kombat pack',
  'shark card',
  'megalodon',
  'karton',
  'skin',
  'kostüm',
  'demo',
  'trial',
  'addon',
  'add-on',
  'virtual currency',
  'starter pack',
  'fc points',
  'cod points',
  'v-bucks',
  'minecoins',
  'vc ',
  'points pack',
  'pack de',
  'paquete de monedas',
  'paquete de inicio',
  'pase de temporada',
  'actualización',
  'contenido descargable',
  'beta',
  'test server',
  'companion app',
  'xbox live gold',
  'game pass',
  'silver',
  'platinum',
  'gold bar',
  'diamonds',
  'gems',
  'monedas',
  'puntos ',
  'microtransaction',
  'booster pack',
  'unlock key',
  'character pass',
  'fighter pass',
  'song pack',
  'music pack',
  'car pack',
  'weapon pack',
  'costume pack',
  'map pack',
];

const VALID_XBOX_ID_RE = /^[A-Z0-9]{10,20}$/;

function normalizeTitle(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/['’™®:.\-–—!?,/\\()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isExcludedTitle(title) {
  const lower = String(title || '').toLowerCase();
  return EXCLUDED_KEYWORDS.some((kw) => lower.includes(kw));
}

function extractRatingInfo(trProd, usProd) {
  const trUsage = (trProd?.MarketProperties?.[0]?.UsageData || []).find(
    (u) => u?.AggregateTimeSpan === 'AllTime'
  );
  const usUsage = (usProd?.MarketProperties?.[0]?.UsageData || []).find(
    (u) => u?.AggregateTimeSpan === 'AllTime'
  );
  const avgRaw = Number(trUsage?.AverageRating || usUsage?.AverageRating || 0);
  const avgRating = avgRaw > 0 ? Number(avgRaw.toFixed(1)) : 0;
  const ratingCount = Math.max(
    Number(trUsage?.RatingCount || 0),
    Number(usUsage?.RatingCount || 0)
  );
  return { avgRating, ratingCount };
}

async function runWithConcurrency(items, concurrency, worker) {
  let index = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) {
      const cur = index++;
      await worker(items[cur], cur);
    }
  });
  await Promise.all(workers);
}

async function fetchEmeraldChannelPage(channelId, encodedCT = '') {
  const body = {
    Filters: 'e30=',
    ReturnFilters: false,
    ChannelKeyToBeUsedInResponse: channelId,
    ChannelId: channelId,
  };
  if (encodedCT) {
    body.EncodedCT = encodedCT;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch('https://emerald.xboxservices.com/xboxcomfd/browse?locale=tr-TR', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'ms-cv': 'DGU1mcuYo0WMMp+F.1',
        'x-ms-api-version': '1.1',
      },
      body: JSON.stringify(body),
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const channel = data?.channels?.[channelId];
    if (!channel) return null;
    const products = Array.isArray(channel.products) ? channel.products : [];
    const ids = products
      .map((p) => String(p?.productId || '').trim().toUpperCase())
      .filter((id) => VALID_XBOX_ID_RE.test(id));
    return {
      ids,
      totalItems: Number(channel.totalItems || 0),
      encodedCT: typeof channel.encodedCT === 'string' ? channel.encodedCT : '',
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function harvestChannelIds(channelId, maxPages) {
  const collected = [];
  const seenLocal = new Set();
  let ct = '';
  let totalReported = 0;

  for (let page = 0; page < maxPages; page++) {
    const result = await fetchEmeraldChannelPage(channelId, ct);
    if (!result || result.ids.length === 0) break;
    if (page === 0) totalReported = result.totalItems;

    let addedThisPage = 0;
    for (const id of result.ids) {
      if (!seenLocal.has(id)) {
        seenLocal.add(id);
        collected.push(id);
        addedThisPage += 1;
      }
    }

    if (!result.encodedCT || result.encodedCT === ct || addedThisPage === 0) break;
    ct = result.encodedCT;
  }

  console.log(
    `[Emerald] ${channelId}: collected ${collected.length} IDs (reported total: ${totalReported})`
  );
  return collected;
}

async function fetchDisplayCatalogAll(bigIds, market) {
  const map = new Map();
  const chunks = [];
  for (let i = 0; i < bigIds.length; i += 20) {
    chunks.push(bigIds.slice(i, i + 20));
  }

  await runWithConcurrency(chunks, 8, async (chunk) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const url = `https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${encodeURIComponent(
        chunk.join(',')
      )}&market=${market}&languages=es-ES,en-US&MS-CV=DGU1mcuYo0WMMp+F.1`;
      const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return;
      const data = await res.json();
      for (const prod of data.Products || []) {
        map.set(String(prod.ProductId || '').toUpperCase(), prod);
      }
    } catch {
      clearTimeout(timer);
    }
  });

  return map;
}

function readGiftReserveIds() {
  try {
    if (!fs.existsSync(GIFT_DB_PATH)) return [];
    const raw = JSON.parse(fs.readFileSync(GIFT_DB_PATH, 'utf8'));
    return (raw.items || [])
      .map((item) => String(item?.xboxProductId || '').trim().toUpperCase())
      .filter((id) => VALID_XBOX_ID_RE.test(id));
  } catch {
    return [];
  }
}

async function main() {
  const startedAt = Date.now();
  console.log('[Extended Catalog] Harvesting paginated Xbox TR channels via Emerald API...');

  const candidateFlags = new Map();
  const markCandidate = (id, weightKey, position = 0) => {
    let entry = candidateFlags.get(id);
    if (!entry) {
      entry = {
        deals: false,
        topPaid: false,
        bestRated: false,
        newGames: false,
        reserve: false,
        dealsPos: 0,
        topPaidPos: 0,
        newGamesPos: 0,
        bestRatedPos: 0,
      };
      candidateFlags.set(id, entry);
    }
    entry[weightKey] = true;
    if (position > 0) {
      const posField = `${weightKey}Pos`;
      if (posField in entry && (entry[posField] === 0 || position < entry[posField])) {
        entry[posField] = position;
      }
    }
  };

  // Harvest all Emerald channels concurrently, preserving exact 1-based "Interés" positions
  const channelResults = await Promise.all(
    EMERALD_CHANNELS.map(async (ch) => ({
      weightKey: ch.weightKey,
      ids: await harvestChannelIds(ch.id, ch.maxPages),
    }))
  );

  for (const { weightKey, ids } of channelResults) {
    ids.forEach((id, idx) => {
      markCandidate(id, weightKey, idx + 1);
    });
  }

  // Also include previously verified reserve pool IDs
  const reserveIds = readGiftReserveIds();
  for (const id of reserveIds) {
    markCandidate(id, 'reserve', 0);
  }

  const allCandidateIds = Array.from(candidateFlags.keys());
  console.log(
    `[Extended Catalog] Total unique candidate IDs harvested: ${allCandidateIds.length} (incl. ${reserveIds.length} reserve)`
  );

  console.log('[Extended Catalog] Enriching with Microsoft DisplayCatalog (TR + US)...');
  const [trMap, usMap] = await Promise.all([
    fetchDisplayCatalogAll(allCandidateIds, 'TR'),
    fetchDisplayCatalogAll(allCandidateIds, 'US'),
  ]);

  const verified = [];
  let rejectedNonGame = 0;
  let rejectedNoConsole = 0;
  let rejectedKeyword = 0;
  let rejectedNoPrice = 0;

  for (const id of allCandidateIds) {
    const trProd = trMap.get(id);
    if (!trProd || trProd.ProductKind !== 'Game') {
      rejectedNonGame += 1;
      continue;
    }

    const usProd = usMap.get(id);
    const title = String(
      trProd?.LocalizedProperties?.[0]?.ProductTitle ||
        usProd?.LocalizedProperties?.[0]?.ProductTitle ||
        ''
    ).trim();
    if (!title || isExcludedTitle(title)) {
      rejectedKeyword += 1;
      continue;
    }

    const trPrice = extractPurchasePrice(trProd);
    if (!trPrice || trPrice.current <= 0) {
      rejectedNoPrice += 1;
      continue;
    }

    const coverUrl = extractBestCoverUrl(trProd || usProd);
    if (!coverUrl) continue;

    const { compatiblePlatforms, optimizedXs } = extractXboxCompatibility(trProd || usProd);
    const hasConsole =
      compatiblePlatforms.includes('Xbox Series X|S') ||
      compatiblePlatforms.includes('Xbox One') ||
      compatiblePlatforms.includes('Xbox 360');
    if (!hasConsole) {
      rejectedNoConsole += 1;
      continue;
    }

    const usPrice = extractPurchasePrice(usProd);
    const refPriceUsd = usPrice?.current ?? 0;
    const { avgRating, ratingCount } = extractRatingInfo(trProd, usProd);
    const discountPct =
      trPrice.msrp > trPrice.current
        ? Math.round(((trPrice.msrp - trPrice.current) / trPrice.msrp) * 100)
        : 0;

    const flags = candidateFlags.get(id);
    // Compute official Xbox "Interés" composite rank (lower = higher on xbox.com)
    // Primary channels: GameDeals (Interés) & TopPaidGames (Interés)
    const primaryRank = Math.min(
      flags.dealsPos > 0 ? flags.dealsPos : Infinity,
      flags.topPaidPos > 0 ? flags.topPaidPos : Infinity
    );
    const secondaryRank = Math.min(
      flags.newGamesPos > 0 ? 2000 + flags.newGamesPos : Infinity,
      flags.bestRatedPos > 0 ? 3000 + flags.bestRatedPos : Infinity
    );
    const rawXboxRank = Number.isFinite(primaryRank)
      ? primaryRank - (flags.dealsPos > 0 && flags.topPaidPos > 0 ? 0.25 : 0)
      : Number.isFinite(secondaryRank)
        ? secondaryRank
        : 10000;

    const popularityScore =
      ratingCount +
      avgRating * 800 +
      (flags.topPaid ? 40000 : 0) +
      (flags.deals ? 16000 : 0) +
      (flags.bestRated ? 12000 : 0) +
      (flags.newGames ? 8000 : 0) +
      (discountPct >= 20 ? discountPct * 120 : 0) +
      (refPriceUsd >= 19.99 ? 2500 : 0);

    verified.push({
      id,
      normTitle: normalizeTitle(title),
      n: title.slice(0, 150),
      c: coverUrl,
      p: trPrice.current,
      m: trPrice.msrp,
      u: refPriceUsd,
      pl: compatiblePlatforms,
      ox: optimizedXs ? 1 : 0,
      r: avgRating,
      rc: ratingCount,
      dealsPos: flags.dealsPos,
      rawXboxRank,
      discountPct,
      popularityScore,
    });
  }

  // Sort strictly by official Xbox "Interés" rank ASC, breaking ties by popularityScore DESC
  verified.sort((a, b) => {
    if (a.rawXboxRank !== b.rawXboxRank) return a.rawXboxRank - b.rawXboxRank;
    return b.popularityScore - a.popularityScore;
  });

  const seenTitles = new Set();
  const deduped = [];
  for (const item of verified) {
    if (!item.normTitle || seenTitles.has(item.normTitle)) continue;
    seenTitles.add(item.normTitle);
    deduped.push(item);
    if (deduped.length >= MAX_EXTENDED_GAMES) break;
  }

  // Assign compact 1-based deals rank among deduplicated items in GameDeals order
  const dealsSorted = deduped
    .filter((g) => g.dealsPos > 0)
    .sort((a, b) => a.dealsPos - b.dealsPos);
  const compactDealsRank = new Map();
  dealsSorted.forEach((g, idx) => {
    compactDealsRank.set(g.id, idx + 1);
  });

  const compactItems = deduped.map((g, idx) => {
    const out = {
      id: g.id,
      n: g.n,
      c: g.c,
      p: g.p,
      m: g.m,
      u: g.u,
      pl: g.pl,
      ir: idx + 1,
    };
    const dr = compactDealsRank.get(g.id);
    if (dr) out.dr = dr;
    if (g.ox) out.ox = 1;
    if (g.r > 0) out.r = g.r;
    if (g.rc > 0) out.rc = g.rc;
    return out;
  });

  const payload = {
    generatedAt: new Date().toISOString(),
    count: compactItems.length,
    items: compactItems,
  };

  fs.mkdirSync(path.dirname(OUT_CATALOG_PATH), { recursive: true });
  // Compact JSON (no pretty whitespace) keeps CDN transfer tiny (~130 KB gzipped)
  fs.writeFileSync(OUT_CATALOG_PATH, JSON.stringify(payload), 'utf8');

  const fileSizeKb = (fs.statSync(OUT_CATALOG_PATH).size / 1024).toFixed(1);
  const dealsCount = deduped.filter((g) => g.discountPct >= 10).length;
  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);

  console.log(`\n=== EXTENDED CATALOG SUMMARY ===`);
  console.log(`Elapsed: ${elapsedSec}s`);
  console.log(
    `Filtered out: nonGame=${rejectedNonGame}, keywords=${rejectedKeyword}, noPrice=${rejectedNoPrice}, pcOnly=${rejectedNoConsole}`
  );
  console.log(
    `Verified console games: ${verified.length} -> Deduplicated & saved: ${compactItems.length} (${dealsCount} with active discount >= 10%)`
  );
  console.log(`Output: ${OUT_CATALOG_PATH} (${fileSizeKb} KB raw)`);
}

main().catch((err) => {
  console.error('[Extended Catalog] Fatal error:', err);
  process.exit(1);
});
