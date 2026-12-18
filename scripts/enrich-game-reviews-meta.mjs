import fs from 'node:fs';
import path from 'node:path';

const BASE_PRICES_PATH = path.resolve('src/data/xboxTurkeyPrices.json');
const EXPANSION_PATH = path.resolve('src/data/xboxPublicExpansion.json');
const OUT_PATH = path.resolve('src/data/xboxGameMeta.json');

function cleanSummary(shortDesc, fullDesc) {
  const s = String(shortDesc || '').replace(/\s+/g, ' ').trim();
  const f = String(fullDesc || '').replace(/\s+/g, ' ').trim();
  const raw = s.length >= 20 ? s : f;
  if (!raw) return '';
  if (raw.length <= 280) return raw;
  const sliced = raw.slice(0, 277);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 180 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function extractRating(prod) {
  const usage = prod?.MarketProperties?.[0]?.UsageData || [];
  const allTime = usage.find((u) => u?.AggregateTimeSpan === 'AllTime');
  return {
    avgRating: Number(allTime?.AverageRating ?? 0),
    ratingCount: Number(allTime?.RatingCount ?? 0),
  };
}

function extractYear(prod) {
  const raw = prod?.MarketProperties?.[0]?.OriginalReleaseDate;
  if (!raw) return 0;
  const year = new Date(raw).getUTCFullYear();
  return Number.isFinite(year) && year >= 1995 && year <= 2035 ? year : 0;
}

function extractCompatibility(prod) {
  const title = prod?.LocalizedProperties?.[0]?.ProductTitle || '';
  const pkgFamilies = [prod?.Properties?.PackageFamilyName || ''];
  for (const skuEntry of prod?.DisplaySkuAvailabilities || []) {
    for (const pkg of skuEntry?.Sku?.Properties?.Packages || []) {
      if (pkg?.PackageFamilyName) pkgFamilies.push(pkg.PackageFamilyName);
    }
  }
  const familyStr = pkgFamilies.join(' ');

  const genComp = Array.isArray(prod?.Properties?.XboxConsoleGenCompatible)
    ? prod.Properties.XboxConsoleGenCompatible
    : [];
  const genOpt = Array.isArray(prod?.Properties?.XboxConsoleGenOptimized)
    ? prod.Properties.XboxConsoleGenOptimized
    : [];
  const attrs = Array.isArray(prod?.Properties?.Attributes)
    ? prod.Properties.Attributes.map((a) => a?.Name).filter(Boolean)
    : [];

  const isXbox360 =
    /\bXbox\s*360\b|\(360\)|Retrocompatible/i.test(title) ||
    /Xbox360|BackwardCompat|OriginalXbox|XboxOriginal/i.test(familyStr);

  const hasGen8 = genComp.includes('ConsoleGen8') || genOpt.includes('ConsoleGen8');
  const hasGen9 = genComp.includes('ConsoleGen9') || genOpt.includes('ConsoleGen9');
  const optimizedXs = genOpt.includes('ConsoleGen9');

  let hasDesktopPkg = false;
  for (const skuEntry of prod?.DisplaySkuAvailabilities || []) {
    for (const pkg of skuEntry?.Sku?.Properties?.Packages || []) {
      const deps = pkg.PlatformDependencies || [];
      if (deps.some((d) => d?.PlatformName === 'Windows.Desktop')) {
        hasDesktopPkg = true;
      }
    }
  }
  const hasPc = attrs.includes('XPA') || hasDesktopPkg;

  const platforms = [];
  if (isXbox360) {
    platforms.push('Xbox 360');
  }
  if (hasGen8 || isXbox360) {
    platforms.push('Xbox One');
  }
  if (hasGen9 || hasGen8 || isXbox360) {
    platforms.push('Xbox Series X|S');
  }
  if (hasPc) {
    platforms.push('PC');
  }

  if (platforms.length === 0) {
    platforms.push('Xbox One', 'Xbox Series X|S');
  }

  return {
    compatiblePlatforms: platforms,
    optimizedXs,
  };
}

async function runWithConcurrency(items, concurrency, worker) {
  let index = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (index < items.length) {
      const current = index++;
      await worker(items[current]);
    }
  });
  await Promise.all(workers);
}

async function fetchDisplayCatalogAll(bigIds, market) {
  const map = new Map();
  const chunks = [];
  for (let i = 0; i < bigIds.length; i += 20) {
    chunks.push(bigIds.slice(i, i + 20));
  }

  await runWithConcurrency(chunks, 6, async (chunk) => {
    try {
      const url = `https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${encodeURIComponent(
        chunk.join(',')
      )}&market=${market}&languages=es-ES,en-US&MS-CV=DGU1mcuYo0WMMp+F.1`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      for (const prod of data.Products || []) {
        map.set(prod.ProductId, prod);
      }
    } catch {
      // ignore chunk error
    }
  });

  return map;
}

async function main() {
  const baseJson = JSON.parse(fs.readFileSync(BASE_PRICES_PATH, 'utf8'));
  const expJson = JSON.parse(fs.readFileSync(EXPANSION_PATH, 'utf8'));

  const idSet = new Set();
  for (const item of Object.values(baseJson.items || {})) {
    if (item?.xboxProductId) {
      idSet.add(String(item.xboxProductId).trim().toUpperCase());
    }
  }
  for (const item of expJson.items || []) {
    if (item?.xboxProductId) {
      idSet.add(String(item.xboxProductId).trim().toUpperCase());
    }
  }

  const allIds = Array.from(idSet);
  console.log(`Fetching official Xbox Store ratings & Spanish descriptions for ${allIds.length} products...`);

  const [trMap, usMap] = await Promise.all([
    fetchDisplayCatalogAll(allIds, 'TR'),
    fetchDisplayCatalogAll(allIds, 'US'),
  ]);

  const meta = {};
  let populated = 0;

  for (const id of allIds) {
    const trProd = trMap.get(id);
    const usProd = usMap.get(id);
    const primary = trProd || usProd;
    if (!primary) continue;

    const trRating = extractRating(trProd);
    const usRating = extractRating(usProd);
    const avgRaw = trRating.avgRating > 0 ? trRating.avgRating : usRating.avgRating;
    const avgRating = avgRaw > 0 ? Number(avgRaw.toFixed(1)) : 0;
    const ratingCount = Math.max(trRating.ratingCount, usRating.ratingCount);

    const trLp = trProd?.LocalizedProperties?.[0] || {};
    const usLp = usProd?.LocalizedProperties?.[0] || {};
    const summary =
      cleanSummary(trLp.ShortDescription, trLp.ProductDescription) ||
      cleanSummary(usLp.ShortDescription, usLp.ProductDescription);
    const publisher = String(trLp.PublisherName || usLp.PublisherName || '').trim();
    const releaseYear = extractYear(trProd) || extractYear(usProd);
    const { compatiblePlatforms, optimizedXs } = extractCompatibility(trProd || usProd);

    if (avgRating > 0 || summary) {
      populated++;
    }

    meta[id] = {
      avgRating,
      ratingCount,
      summary,
      publisher,
      releaseYear,
      compatiblePlatforms,
      optimizedXs,
    };
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  console.log(`Saved ${OUT_PATH}: ${populated}/${allIds.length} games enriched.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
