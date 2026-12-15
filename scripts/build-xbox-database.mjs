import fs from 'node:fs';
import path from 'node:path';

const BASE_PRICES_PATH = path.resolve('src/data/xboxTurkeyPrices.json');
const SEED_DATA_PATH = path.resolve('src/data/seedData.ts');
const OUT_PUBLIC_PATH = path.resolve('src/data/xboxPublicExpansion.json');
const OUT_GIFT_DB_PATH = path.resolve('src/data/xboxGiftDatabase.json');

const BASE_CURATED_COUNT = 44;

const BROWSE_CHANNELS = [
  { url: 'https://www.xbox.com/tr-TR/games/browse/DynamicChannel.TopPaidGames', weightKey: 'topPaid' },
  { url: 'https://www.xbox.com/tr-TR/games/browse/DynamicChannel.MostPlayedGames', weightKey: 'mostPlayed' },
  { url: 'https://www.xbox.com/tr-TR/games/browse/DynamicChannel.GameDeals', weightKey: 'deals' },
  { url: 'https://www.xbox.com/tr-TR/games/browse/DynamicChannel.BestRatedGames', weightKey: 'bestRated' },
  { url: 'https://www.xbox.com/tr-TR/games/browse/DynamicChannel.NewGames', weightKey: 'newGames' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?orderby=MostPopular', weightKey: 'mostPlayed' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?orderby=TopSelling', weightKey: 'topPaid' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxSeriesXS&orderby=TopSelling', weightKey: 'topPaid' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxOne&orderby=TopSelling', weightKey: 'topPaid' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=Xbox360&orderby=TopSelling', weightKey: 'topPaid' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxSeriesXS&orderby=MostPopular', weightKey: 'mostPlayed' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxOne&orderby=MostPopular', weightKey: 'mostPlayed' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=Xbox360&orderby=MostPopular', weightKey: 'mostPlayed' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxSeriesXS&orderby=UserRating+Desc', weightKey: 'bestRated' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxOne&orderby=UserRating+Desc', weightKey: 'bestRated' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=Xbox360&orderby=UserRating+Desc', weightKey: 'bestRated' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxSeriesXS&orderby=ReleaseDate+Desc', weightKey: 'newGames' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxOne&orderby=ReleaseDate+Desc', weightKey: 'newGames' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxSeriesXS&orderby=Price+Asc', weightKey: 'lowPrice' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxOne&orderby=Price+Asc', weightKey: 'lowPrice' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=Xbox360&orderby=Price+Asc', weightKey: 'lowPrice' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxSeriesXS&orderby=Price+Desc', weightKey: 'general' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxOne&orderby=Price+Desc', weightKey: 'general' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=Xbox360&orderby=Price+Desc', weightKey: 'general' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxSeriesXS&orderby=Title+Asc', weightKey: 'general' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxSeriesXS&orderby=Title+Desc', weightKey: 'general' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxOne&orderby=Title+Asc', weightKey: 'general' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=XboxOne&orderby=Title+Desc', weightKey: 'general' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=Xbox360&orderby=Title+Asc', weightKey: 'general' },
  { url: 'https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=Xbox360&orderby=Title+Desc', weightKey: 'general' },
];

const GENRES = [
  'action+%26+adventure',
  'shooter',
  'role+playing',
  'racing+%26+flying',
  'fighting',
  'sports',
  'indie',
  'platformer',
  'strategy',
  'simulation',
  'family+%26+kids',
  'puzzle+%26+trivia',
  'card+%26+board',
  'classics',
  'music',
  'other',
];

for (const genre of GENRES) {
  BROWSE_CHANNELS.push({
    url: `https://www.xbox.com/tr-TR/games/all-games/console?Genre=${genre}&orderby=TopSelling`,
    weightKey: 'genreTop',
  });
  BROWSE_CHANNELS.push({
    url: `https://www.xbox.com/tr-TR/games/all-games/console?Genre=${genre}&orderby=MostPopular`,
    weightKey: 'mostPlayed',
  });
  BROWSE_CHANNELS.push({
    url: `https://www.xbox.com/tr-TR/games/all-games/console?Genre=${genre}&orderby=Price+Asc`,
    weightKey: 'lowPrice',
  });
}

const X360_GENRES = [
  'action+%26+adventure',
  'shooter',
  'role+playing',
  'racing+%26+flying',
  'fighting',
  'sports',
];

for (const genre of X360_GENRES) {
  BROWSE_CHANNELS.push({
    url: `https://www.xbox.com/tr-TR/games/all-games/console?PlayWith=Xbox360&Genre=${genre}`,
    weightKey: 'genreTop',
  });
}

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
];

const COVER_PURPOSE_PRIORITY = ['Poster', 'BrandedKeyArt', 'BoxArt'];

function normalizeTitle(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/['’™®:.\-–—!?,/\\()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeSlug(title, id) {
  const base = normalizeTitle(title)
    .replace(/[^a-z0-9 ]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40)
    .replace(/-+$/, '');
  return `${base || 'game'}-${id.toLowerCase()}`;
}

function isExcludedTitle(title) {
  const lower = String(title || '').toLowerCase();
  return EXCLUDED_KEYWORDS.some((kw) => lower.includes(kw));
}

function getXboxConsoleInfo(prod) {
  const title = prod?.LocalizedProperties?.[0]?.ProductTitle || '';
  const serialized =
    JSON.stringify(prod?.DisplaySkuAvailabilities || []) +
    JSON.stringify(prod?.Properties || {});

  if (
    /\bXbox\s*360\b|\(360\)|Retrocompatible/i.test(title) ||
    /Xbox360|BackwardCompat|OriginalXbox|XboxOriginal/i.test(serialized)
  ) {
    return { valid: true, consoleLabel: 'Xbox 360' };
  }

  const consoleGen = Array.isArray(prod?.Properties?.XboxConsoleGenOptimized)
    ? prod.Properties.XboxConsoleGenOptimized
    : [];
  const hasGen8 = consoleGen.includes('ConsoleGen8');
  const hasGen9 = consoleGen.includes('ConsoleGen9');

  let hasWindowsXbox = false;
  for (const skuEntry of prod?.DisplaySkuAvailabilities || []) {
    for (const pkg of skuEntry?.Sku?.Properties?.Packages || []) {
      const deps = pkg.PlatformDependencies || [];
      if (deps.some((d) => d?.PlatformName === 'Windows.Xbox')) {
        hasWindowsXbox = true;
      }
    }
    for (const avail of skuEntry?.Availabilities || []) {
      const allowed = avail?.Conditions?.ClientConditions?.AllowedPlatforms || [];
      if (allowed.some((d) => d?.PlatformName === 'Windows.Xbox')) {
        hasWindowsXbox = true;
      }
    }
  }

  if (!hasGen8 && !hasGen9 && !hasWindowsXbox) {
    return { valid: false, consoleLabel: '' };
  }

  let consoleLabel = 'Xbox One';
  if (hasGen8 && hasGen9) {
    consoleLabel = 'Xbox One / Series X|S';
  } else if (hasGen9) {
    consoleLabel = 'Xbox Series X|S';
  }

  return { valid: true, consoleLabel };
}

function extractRatingCount(prod) {
  const usage = prod?.MarketProperties?.[0]?.UsageData || [];
  const allTime = usage.find((u) => u?.AggregateTimeSpan === 'AllTime');
  return Number(allTime?.RatingCount ?? 0);
}

function extractBestCoverUrl(product) {
  const images = product?.LocalizedProperties?.[0]?.Images;
  if (!Array.isArray(images) || images.length === 0) return '';

  let chosen = null;
  for (const purpose of COVER_PURPOSE_PRIORITY) {
    chosen = images.find((img) => img?.ImagePurpose === purpose && img?.Uri);
    if (chosen) break;
  }

  if (!chosen) {
    chosen = images.find((img) => Boolean(img?.Uri));
  }

  if (!chosen?.Uri) return '';
  const raw = String(chosen.Uri).trim();
  if (raw.startsWith('//')) return `https:${raw}`;
  if (raw.startsWith('http://')) return raw.replace(/^http:\/\//, 'https://');
  return raw;
}

function extractPurchasePrice(product) {
  const skus = product?.DisplaySkuAvailabilities || [];
  let best = null;

  for (const skuEntry of skus) {
    const skuType = skuEntry?.Sku?.Properties?.SkuType || '';
    if (skuType && skuType.toLowerCase() === 'trial') continue;

    for (const avail of skuEntry?.Availabilities || []) {
      const actions = avail?.Actions || [];
      if (!actions.includes('Purchase')) continue;
      const price = avail?.OrderManagementData?.Price;
      const listPrice = Number(price?.ListPrice ?? 0);
      const msrp = Number(price?.MSRP ?? listPrice);
      if (listPrice > 0) {
        if (!best || listPrice < best.current) {
          best = {
            current: Number(listPrice.toFixed(2)),
            msrp: Number((msrp >= listPrice ? msrp : listPrice).toFixed(2)),
          };
        }
      }
    }
  }

  return best;
}

async function runWithConcurrency(items, concurrency, worker) {
  let index = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (index < items.length) {
      const current = index++;
      await worker(items[current], current);
    }
  });
  await Promise.all(workers);
}

async function fetchDisplayCatalogChunk(bigIds, market) {
  const map = new Map();
  const url = `https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${encodeURIComponent(
    bigIds.join(',')
  )}&market=${market}&languages=es-ES,en-US&MS-CV=DGU1mcuYo0WMMp+F.1`;

  const res = await fetch(url);
  if (!res.ok) return map;
  const data = await res.json();
  for (const prod of data.Products || []) {
    map.set(prod.ProductId, prod);
  }
  return map;
}

async function fetchDisplayCatalogAll(bigIds, market) {
  const map = new Map();
  const chunks = [];
  for (let i = 0; i < bigIds.length; i += 20) {
    chunks.push(bigIds.slice(i, i + 20));
  }

  await runWithConcurrency(chunks, 6, async (chunk) => {
    try {
      const part = await fetchDisplayCatalogChunk(chunk, market);
      for (const [k, v] of part.entries()) {
        map.set(k, v);
      }
    } catch {
      // ignore failed chunk
    }
  });

  return map;
}

async function main() {
  const baseJson = JSON.parse(fs.readFileSync(BASE_PRICES_PATH, 'utf8'));
  const seedTs = fs.readFileSync(SEED_DATA_PATH, 'utf8');

  const existingIds = new Set();
  const existingTitles = new Set();

  for (const item of Object.values(baseJson.items || {})) {
    if (item?.xboxProductId) {
      existingIds.add(String(item.xboxProductId).trim().toUpperCase());
    }
    if (item?.matchedTitle) {
      existingTitles.add(normalizeTitle(item.matchedTitle));
    }
  }

  const blockStart = seedTs.indexOf('const XBOX_SEED_LIST');
  const blockEnd = seedTs.indexOf('const BASE_TIMESTAMP');
  const seedListBlock =
    blockStart >= 0 && blockEnd > blockStart ? seedTs.slice(blockStart, blockEnd) : seedTs;
  const nameMatches = seedListBlock.matchAll(/name:\s*(?:'([^']+)'|"([^"]+)")/g);
  for (const m of nameMatches) {
    const val = m[1] || m[2] || '';
    if (val) existingTitles.add(normalizeTitle(val));
  }

  console.log(
    `Base deduplication (${BASE_CURATED_COUNT} curated incl. X360): ${existingIds.size} IDs, ${existingTitles.size} titles.`
  );

  const candidateFlags = new Map();

  await runWithConcurrency(BROWSE_CHANNELS, 6, async ({ url, weightKey }) => {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });
      if (!res.ok) return;
      const html = await res.text();
      const ids = html.match(/\b(9[A-Z0-9]{11}|B[A-Z0-9]{11}|C[A-Z0-9]{11})\b/g) || [];
      for (const rawId of ids) {
        const id = rawId.toUpperCase();
        if (existingIds.has(id)) continue;
        let entry = candidateFlags.get(id);
        if (!entry) {
          entry = {
            topPaid: false,
            mostPlayed: false,
            deals: false,
            bestRated: false,
            newGames: false,
            genreTop: false,
            lowPrice: false,
          };
          candidateFlags.set(id, entry);
        }
        entry[weightKey] = true;
      }
    } catch {
      // ignore failed channel
    }
  });

  const candidateIds = Array.from(candidateFlags.keys());
  console.log(`Harvested ${candidateIds.length} unique candidate IDs across ${BROWSE_CHANNELS.length} Xbox TR URLs.`);

  console.log('Querying Microsoft DisplayCatalog (TR + US) in parallel...');
  const [trMap, usMap] = await Promise.all([
    fetchDisplayCatalogAll(candidateIds, 'TR'),
    fetchDisplayCatalogAll(candidateIds, 'US'),
  ]);

  const seenTitles = new Set(existingTitles);
  const verifiedGames = [];
  let x360Count = 0;
  let rejectedNonGame = 0;

  for (const id of candidateIds) {
    const trProd = trMap.get(id);
    if (!trProd || trProd.ProductKind !== 'Game') {
      rejectedNonGame++;
      continue;
    }

    const consoleInfo = getXboxConsoleInfo(trProd);
    if (!consoleInfo.valid) {
      rejectedNonGame++;
      continue;
    }

    const usProd = usMap.get(id);
    const title =
      trProd?.LocalizedProperties?.[0]?.ProductTitle ||
      usProd?.LocalizedProperties?.[0]?.ProductTitle ||
      '';
    if (!title || isExcludedTitle(title)) {
      rejectedNonGame++;
      continue;
    }

    const normTitle = normalizeTitle(title);
    if (!normTitle || seenTitles.has(normTitle)) continue;

    const trPrice = extractPurchasePrice(trProd);
    if (!trPrice || trPrice.current <= 0) continue;

    const coverUrl = extractBestCoverUrl(trProd || usProd);
    if (!coverUrl) continue;

    const usPrice = extractPurchasePrice(usProd);
    const refPriceUsd = usPrice?.current ?? 0;
    const ratingCount = Math.max(
      extractRatingCount(trProd),
      extractRatingCount(usProd)
    );

    const flags = candidateFlags.get(id);
    const popularityScore =
      ratingCount +
      (flags.topPaid ? 30000 : 0) +
      (flags.mostPlayed ? 25000 : 0) +
      (flags.deals ? 12000 : 0) +
      (flags.bestRated ? 8000 : 0) +
      (flags.newGames ? 4000 : 0) +
      (flags.genreTop ? 2000 : 0) +
      (refPriceUsd >= 19.99 ? 2000 : 0);

    const discountPct =
      trPrice.msrp > trPrice.current
        ? Math.round(((trPrice.msrp - trPrice.current) / trPrice.msrp) * 100)
        : 0;

    if (consoleInfo.consoleLabel === 'Xbox 360') {
      x360Count++;
    }

    seenTitles.add(normTitle);
    verifiedGames.push({
      slug: makeSlug(title, id),
      xboxProductId: id,
      name: title.trim(),
      coverUrl,
      priceTry: trPrice.current,
      msrpTry: trPrice.msrp,
      refPriceUsd,
      ratingCount,
      popularityScore,
      consoleLabel: consoleInfo.consoleLabel,
      discountPct,
    });
  }

  // Sort by popularity, best-selling & most downloaded DESC
  verifiedGames.sort((a, b) => b.popularityScore - a.popularityScore);

  const totalCatalog = BASE_CURATED_COUNT + verifiedGames.length;
  const targetPublicTotal = Math.ceil(totalCatalog / 2);
  const targetExpansionCount = Math.max(0, targetPublicTotal - BASE_CURATED_COUNT);

  const publicExpansion = verifiedGames.slice(0, targetExpansionCount).map((g, idx) => ({
    slug: g.slug,
    xboxProductId: g.xboxProductId,
    name: g.name,
    coverUrl: g.coverUrl,
    priceTry: g.priceTry,
    msrpTry: g.msrpTry,
    refPriceUsd: g.refPriceUsd,
    ratingCount: g.ratingCount,
    consoleLabel: g.consoleLabel,
    featured: idx < 25 || g.discountPct >= 75,
  }));

  const reserveGames = verifiedGames
    .slice(targetExpansionCount)
    .sort((a, b) => {
      if (a.priceTry !== b.priceTry) return a.priceTry - b.priceTry;
      return b.popularityScore - a.popularityScore;
    })
    .map((g) => ({
      xboxProductId: g.xboxProductId,
      name: g.name,
      coverUrl: g.coverUrl,
      priceTry: g.priceTry,
      msrpTry: g.msrpTry,
      refPriceUsd: g.refPriceUsd,
      ratingCount: g.ratingCount,
      consoleLabel: g.consoleLabel,
    }));

  const under50 = reserveGames.filter((g) => g.priceTry <= 50).length;
  const under100 = reserveGames.filter((g) => g.priceTry <= 100).length;
  const under200 = reserveGames.filter((g) => g.priceTry <= 200).length;

  fs.writeFileSync(
    OUT_PUBLIC_PATH,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        count: publicExpansion.length,
        items: publicExpansion,
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  fs.writeFileSync(
    OUT_GIFT_DB_PATH,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        count: reserveGames.length,
        items: reserveGames,
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  console.log(`\n=== SUMMARY ===`);
  console.log(`Total verified games harvested: ${verifiedGames.length} (+ ${BASE_CURATED_COUNT} base = ${totalCatalog}) | Xbox 360: ${x360Count}`);
  console.log(`Public 50%: ${BASE_CURATED_COUNT + publicExpansion.length} (${BASE_CURATED_COUNT} base + ${publicExpansion.length} top) -> ${OUT_PUBLIC_PATH}`);
  console.log(`Reserve 50%: ${reserveGames.length} games -> ${OUT_GIFT_DB_PATH}`);
  console.log(`Reserve under 50 TRY: ${under50} | under 100 TRY: ${under100} | under 200 TRY: ${under200}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
