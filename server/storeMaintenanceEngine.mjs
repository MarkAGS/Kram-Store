import fs from 'node:fs';
import path from 'node:path';
import {
  extractBestCoverUrl,
  extractPurchasePrice,
  extractXboxCompatibility,
} from './xboxStoreProxy.mjs';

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
  'points pack',
  'paquete de monedas',
  'pase de temporada',
  'actualización',
  'contenido descargable',
  'beta',
  'companion app',
  'game pass',
  'silver',
  'platinum',
  'gold bar',
  'diamonds',
  'gems',
  'monedas',
  'puntos ',
];

function normalizeTitle(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/['’™®:.\-–—!?,/\\()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(title, id) {
  const base = normalizeTitle(title)
    .replace(/[^a-z0-9 ]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40)
    .replace(/-+$/, '');
  return `${base || 'game'}-${id.toLowerCase()}`;
}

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
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      for (const prod of data.Products || []) {
        map.set(prod.ProductId, prod);
      }
    } catch {
      // Ignore individual chunk failures
    }
  });
  return map;
}

async function fetchDealIdsFromPage(url) {
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    return Array.from(
      new Set((html.match(/\b(9[A-Z0-9]{11}|B[A-Z0-9]{11}|C[A-Z0-9]{11})\b/g) || []).map((x) => x.toUpperCase()))
    );
  } catch {
    return [];
  }
}

async function checkExchangeApis() {
  let bcvOk = false;
  let bcvRate = 0;
  let binanceOk = false;
  let binanceRate = 0;

  await Promise.all([
    (async () => {
      try {
        const r = await fetch('https://ve.dolarapi.com/v1/dolares/oficial', {
          cache: 'no-store',
        });
        if (r.ok) {
          const d = await r.json();
          const val = Number(d?.promedio ?? 0);
          if (val > 0) {
            bcvOk = true;
            bcvRate = Number(val.toFixed(2));
          }
        }
      } catch {
        // leave false
      }
    })(),
    (async () => {
      try {
        const r = await fetch('https://criptoya.com/api/binancep2p/usdt/ves/0.1', {
          cache: 'no-store',
        });
        if (r.ok) {
          const d = await r.json();
          const val = Number(d?.ask ?? d?.totalAsk ?? d?.bid ?? 0);
          if (val > 0) {
            binanceOk = true;
            binanceRate = Number(val.toFixed(2));
          }
        }
      } catch {
        // leave false
      }
    })(),
  ]);

  return { bcvOk, bcvRate, binanceOk, binanceRate };
}

async function verifyCoverUrl(url) {
  if (!url) return false;
  if (!/^https?:\/\//i.test(url)) return true; // Local/data URL
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export async function runStoreMaintenance({
  applyUpdates = false,
  autoAddPromos = false,
  verifyCovers = true,
  rootDir = process.cwd(),
} = {}) {
  const startedAt = Date.now();
  const basePricesPath = path.resolve(rootDir, 'src/data/xboxTurkeyPrices.json');
  const expPath = path.resolve(rootDir, 'src/data/xboxPublicExpansion.json');
  const metaPath = path.resolve(rootDir, 'src/data/xboxGameMeta.json');
  const reportPath = path.resolve(rootDir, 'src/data/storeHealthReport.json');

  const basePricesJson = JSON.parse(fs.readFileSync(basePricesPath, 'utf8'));
  const expJson = JSON.parse(fs.readFileSync(expPath, 'utf8'));
  const metaJson = JSON.parse(fs.readFileSync(metaPath, 'utf8'));

  const existingIds = new Set();
  const existingTitles = new Set();
  const coverChecks = [];

  for (const [slug, item] of Object.entries(basePricesJson.items || {})) {
    if (item?.xboxProductId) {
      existingIds.add(String(item.xboxProductId).toUpperCase());
    }
    if (item?.matchedTitle) {
      existingTitles.add(normalizeTitle(item.matchedTitle));
    }
    if (slug) existingTitles.add(normalizeTitle(slug.replace(/-/g, ' ')));
  }
  for (const item of expJson.items || []) {
    if (item?.xboxProductId) {
      existingIds.add(String(item.xboxProductId).toUpperCase());
    }
    if (item?.name) {
      existingTitles.add(normalizeTitle(item.name));
    }
    if (item?.coverUrl) {
      coverChecks.push({ id: item.xboxProductId, name: item.name, coverUrl: item.coverUrl });
    }
  }

  const allCatalogIds = Array.from(existingIds);

  // Run catalog sync, promo scan, and exchange API health check concurrently
  const [trCatalogMap, usCatalogMap, trDealsA, usDealsA, trDealsB, usDealsB, ratesHealth] =
    await Promise.all([
      fetchDisplayCatalogAll(allCatalogIds, 'TR'),
      fetchDisplayCatalogAll(allCatalogIds, 'US'),
      fetchDealIdsFromPage('https://www.xbox.com/tr-TR/games/browse/DynamicChannel.GameDeals'),
      fetchDealIdsFromPage('https://www.xbox.com/en-US/games/browse/DynamicChannel.GameDeals'),
      fetchDealIdsFromPage(
        'https://www.xbox.com/tr-TR/games/all-games/console?orderby=TopSelling&Discount=OnSale'
      ),
      fetchDealIdsFromPage(
        'https://www.xbox.com/en-US/games/all-games/console?orderby=TopSelling&Discount=OnSale'
      ),
      checkExchangeApis(),
    ]);

  const alerts = [];
  let syncedPrices = 0;
  let priceChanges = 0;
  let activeOffers = 0;
  let unavailableInTr = 0;

  // 1. Update & verify base curated catalog items
  for (const [slug, item] of Object.entries(basePricesJson.items || {})) {
    const id = String(item?.xboxProductId || '').toUpperCase();
    if (!id) continue;
    const trProd = trCatalogMap.get(id);
    const usProd = usCatalogMap.get(id);
    const trPr = extractPurchasePrice(trProd);
    const usPr = extractPurchasePrice(usProd);

    if (!trPr || trPr.current <= 0) {
      unavailableInTr += 1;
      alerts.push({
        severity: 'warning',
        category: 'pricing',
        title: `Sin precio activo en TR: ${item.matchedTitle || slug}`,
        detail: `ID ${id} no devolvió precio comprable en Microsoft Store Turquía.`,
      });
      continue;
    }

    syncedPrices += 1;
    if (trPr.msrp > trPr.current && ((trPr.msrp - trPr.current) / trPr.msrp) * 100 >= 10) {
      activeOffers += 1;
    }

    if (
      Math.abs((item.priceTry || 0) - trPr.current) >= 0.5 ||
      Math.abs((item.msrpTry || 0) - trPr.msrp) >= 0.5
    ) {
      priceChanges += 1;
    }

    if (applyUpdates) {
      item.priceTry = trPr.current;
      item.msrpTry = trPr.msrp;
      if (usPr && usPr.current > 0) item.refPriceUsd = usPr.current;
    }

    const { compatiblePlatforms, optimizedXs } = extractXboxCompatibility(trProd || usProd);
    if (applyUpdates && metaJson[id]) {
      metaJson[id].compatiblePlatforms = compatiblePlatforms;
      metaJson[id].optimizedXs = optimizedXs;
    }
  }

  // 2. Update & verify expansion catalog items
  for (const item of expJson.items || []) {
    const id = String(item?.xboxProductId || '').toUpperCase();
    if (!id) continue;
    const trProd = trCatalogMap.get(id);
    const usProd = usCatalogMap.get(id);
    const trPr = extractPurchasePrice(trProd);
    const usPr = extractPurchasePrice(usProd);

    if (!trPr || trPr.current <= 0) {
      unavailableInTr += 1;
      if (alerts.length < 30) {
        alerts.push({
          severity: 'warning',
          category: 'pricing',
          title: `Sin precio activo en TR: ${item.name}`,
          detail: `ID ${id} no devolvió precio comprable en Microsoft Store Turquía.`,
        });
      }
      continue;
    }

    syncedPrices += 1;
    if (trPr.msrp > trPr.current && ((trPr.msrp - trPr.current) / trPr.msrp) * 100 >= 10) {
      activeOffers += 1;
    }

    if (
      Math.abs((item.priceTry || 0) - trPr.current) >= 0.5 ||
      Math.abs((item.msrpTry || 0) - trPr.msrp) >= 0.5
    ) {
      priceChanges += 1;
    }

    if (applyUpdates) {
      item.priceTry = trPr.current;
      item.msrpTry = trPr.msrp;
      if (usPr && usPr.current > 0) item.refPriceUsd = usPr.current;
    }

    const { compatiblePlatforms, optimizedXs } = extractXboxCompatibility(trProd || usProd);
    if (applyUpdates && metaJson[id]) {
      metaJson[id].compatiblePlatforms = compatiblePlatforms;
      metaJson[id].optimizedXs = optimizedXs;
    }
  }

  // 3. Scan new TR + USA promotions
  const trDealsSet = new Set([...trDealsA, ...trDealsB]);
  const usDealsSet = new Set([...usDealsA, ...usDealsB]);
  const newPromoIds = Array.from(new Set([...trDealsSet, ...usDealsSet])).filter(
    (id) => !existingIds.has(id)
  );

  const newPromos = [];
  if (newPromoIds.length > 0) {
    const [promoTrMap, promoUsMap] = await Promise.all([
      fetchDisplayCatalogAll(newPromoIds.slice(0, 120), 'TR'),
      fetchDisplayCatalogAll(newPromoIds.slice(0, 120), 'US'),
    ]);

    const seenPromoTitles = new Set(existingTitles);
    for (const id of newPromoIds.slice(0, 120)) {
      const trP = promoTrMap.get(id);
      const usP = promoUsMap.get(id);
      const primary = trP || usP;
      if (!primary || primary.ProductKind !== 'Game') continue;

      const title = String(
        trP?.LocalizedProperties?.[0]?.ProductTitle ||
          usP?.LocalizedProperties?.[0]?.ProductTitle ||
          ''
      ).trim();
      if (!title || EXCLUDED_KEYWORDS.some((kw) => title.toLowerCase().includes(kw))) continue;

      const normTitle = normalizeTitle(title);
      if (!normTitle || seenPromoTitles.has(normTitle)) continue;

      const trPr = extractPurchasePrice(trP);
      if (!trPr || trPr.current <= 0) continue;

      const usPr = extractPurchasePrice(usP);
      const trDisc =
        trPr.msrp > trPr.current ? Math.round(((trPr.msrp - trPr.current) / trPr.msrp) * 100) : 0;
      const usDisc =
        usPr && usPr.msrp > usPr.current
          ? Math.round(((usPr.msrp - usPr.current) / usPr.msrp) * 100)
          : 0;
      if (trDisc < 10 && usDisc < 10) continue;

      const coverUrl = extractBestCoverUrl(trP || usP);
      if (!coverUrl) continue;

      const { compatiblePlatforms, optimizedXs } = extractXboxCompatibility(primary);
      const hasConsole =
        compatiblePlatforms.includes('Xbox Series X|S') ||
        compatiblePlatforms.includes('Xbox One') ||
        compatiblePlatforms.includes('Xbox 360');
      if (!hasConsole) continue;

      const trUsage = (trP?.MarketProperties?.[0]?.UsageData || []).find(
        (u) => u?.AggregateTimeSpan === 'AllTime'
      );
      const usUsage = (usP?.MarketProperties?.[0]?.UsageData || []).find(
        (u) => u?.AggregateTimeSpan === 'AllTime'
      );
      const avgRaw = Number(trUsage?.AverageRating || usUsage?.AverageRating || 0);
      const avgRating = avgRaw > 0 ? Number(avgRaw.toFixed(1)) : 0;
      const ratingCount = Math.max(
        Number(trUsage?.RatingCount || 0),
        Number(usUsage?.RatingCount || 0)
      );
      const trLp = trP?.LocalizedProperties?.[0] || {};
      const usLp = usP?.LocalizedProperties?.[0] || {};
      const summary =
        cleanSummary(trLp.ShortDescription, trLp.ProductDescription) ||
        cleanSummary(usLp.ShortDescription, usLp.ProductDescription);
      const publisher = String(trLp.PublisherName || usLp.PublisherName || '').trim();
      const relRaw =
        trP?.MarketProperties?.[0]?.OriginalReleaseDate ||
        usP?.MarketProperties?.[0]?.OriginalReleaseDate;
      const relYear = relRaw ? new Date(relRaw).getUTCFullYear() : 0;

      seenPromoTitles.add(normTitle);
      const promoEntry = {
        xboxProductId: id,
        name: title,
        coverUrl,
        priceTry: trPr.current,
        msrpTry: trPr.msrp,
        discountPct: Math.max(trDisc, usDisc),
        refPriceUsd: usPr?.current ?? 0,
        compatiblePlatforms,
        optimizedXs,
        region: trDealsSet.has(id) && usDealsSet.has(id) ? 'TR+US' : trDealsSet.has(id) ? 'TR' : 'US',
      };
      newPromos.push(promoEntry);

      if (applyUpdates && autoAddPromos) {
        const consoleLabel = compatiblePlatforms.includes('Xbox 360')
          ? 'Xbox 360'
          : compatiblePlatforms.includes('Xbox One') &&
              compatiblePlatforms.includes('Xbox Series X|S')
            ? 'Xbox One / Series X|S'
            : compatiblePlatforms.includes('Xbox Series X|S')
              ? 'Xbox Series X|S'
              : 'Xbox One';

        expJson.items.unshift({
          slug: slugify(title, id),
          xboxProductId: id,
          name: title,
          coverUrl,
          priceTry: trPr.current,
          msrpTry: trPr.msrp,
          refPriceUsd: usPr?.current ?? 0,
          ratingCount,
          consoleLabel,
          featured: promoEntry.discountPct >= 50 || ratingCount >= 10000,
        });
        metaJson[id] = {
          avgRating,
          ratingCount,
          summary,
          publisher,
          releaseYear: Number.isFinite(relYear) && relYear >= 1995 && relYear <= 2035 ? relYear : 0,
          compatiblePlatforms,
          optimizedXs,
        };
      }
    }
  }

  // 4. Verify sample of remote covers (up to 45 remote covers in fast parallel check)
  let checkedCovers = 0;
  let brokenCovers = 0;
  if (verifyCovers && coverChecks.length > 0) {
    const sample = coverChecks.slice(0, 45);
    await runWithConcurrency(sample, 10, async (entry) => {
      checkedCovers += 1;
      const ok = await verifyCoverUrl(entry.coverUrl);
      if (!ok) {
        brokenCovers += 1;
        if (alerts.length < 40) {
          alerts.push({
            severity: 'warning',
            category: 'cover',
            title: `Carátula no responde: ${entry.name}`,
            detail: `No se pudo verificar la URL de portada (${entry.id}).`,
          });
        }
      }
    });
  }

  // 5. Exchange rate alerts
  if (!ratesHealth.bcvOk) {
    alerts.push({
      severity: 'error',
      category: 'rates',
      title: 'API BCV no respondió',
      detail: 'DolarApi oficial no devolvió tasa válida; la tienda usará caché o respaldo.',
    });
  }
  if (!ratesHealth.binanceOk) {
    alerts.push({
      severity: 'warning',
      category: 'rates',
      title: 'API Binance P2P no respondió',
      detail: 'CriptoYa USDT/VES no respondió; revisa conexión o respaldo.',
    });
  }

  const nowIso = new Date().toISOString();
  const hasError = alerts.some((a) => a.severity === 'error');
  const status = hasError ? 'error' : alerts.length > 0 ? 'warning' : 'ok';

  const report = {
    ranAt: nowIso,
    durationMs: Date.now() - startedAt,
    status,
    summary: {
      totalGames: allCatalogIds.length + (applyUpdates && autoAddPromos ? newPromos.length : 0),
      syncedPrices,
      priceChanges,
      activeOffers,
      newPromosDetected: newPromos.length,
      newPromosImported: applyUpdates && autoAddPromos ? newPromos.length : 0,
      checkedCovers,
      brokenCovers,
      unavailableInTr,
      bcvOk: ratesHealth.bcvOk,
      bcvRate: ratesHealth.bcvRate,
      binanceOk: ratesHealth.binanceOk,
      binanceRate: ratesHealth.binanceRate,
      appliedToLocalFiles: Boolean(applyUpdates),
    },
    alerts: alerts.slice(0, 50),
    newPromos: newPromos.slice(0, 30),
    updatedAt: Date.now(),
  };

  if (applyUpdates) {
    basePricesJson.syncedAt = nowIso;
    expJson.generatedAt = nowIso;
    expJson.count = expJson.items.length;
    fs.writeFileSync(basePricesPath, JSON.stringify(basePricesJson, null, 2) + '\n', 'utf8');
    fs.writeFileSync(expPath, JSON.stringify(expJson, null, 2) + '\n', 'utf8');
    fs.writeFileSync(metaPath, JSON.stringify(metaJson, null, 2) + '\n', 'utf8');
  }

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  return report;
}

export function readLatestStoreHealthReport(rootDir = process.cwd()) {
  const reportPath = path.resolve(rootDir, 'src/data/storeHealthReport.json');
  try {
    if (!fs.existsSync(reportPath)) return null;
    return JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  } catch {
    return null;
  }
}
