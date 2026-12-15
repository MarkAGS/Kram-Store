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

    if (avgRating > 0 || summary) {
      populated++;
    }

    meta[id] = {
      avgRating,
      ratingCount,
      summary,
      publisher,
      releaseYear,
    };
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  console.log(`Saved ${OUT_PATH}: ${populated}/${allIds.length} games enriched.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
