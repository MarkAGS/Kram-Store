import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractBestCoverUrl,
  extractPurchasePrice,
  extractXboxCompatibility,
} from './xboxStoreProxy.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

const VALID_XBOX_ID_RE = /^[A-Z0-9]{10,20}$/;
const MAX_CATALOG_ITEMS = 1500;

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

function resolveProjectRoot(rootDir) {
  const candidates = [rootDir, process.cwd(), path.resolve(__dirname, '..')].filter(Boolean);
  for (const dir of candidates) {
    if (fs.existsSync(path.resolve(dir, 'src/data/xboxTurkeyPrices.json'))) {
      return dir;
    }
  }
  return rootDir || process.cwd();
}

function readJsonIfExists(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function isSafeRemoteUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^fc00:|^fd00:|^fe80:/i.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function samePlatformList(a, b) {
  const left = Array.isArray(a) ? [...a].sort() : [];
  const right = Array.isArray(b) ? [...b].sort() : [];
  if (left.length !== right.length) return false;
  return left.every((val, i) => val === right[i]);
}

function sanitizeCatalogItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return [];
  const clean = [];
  for (const raw of rawItems.slice(0, MAX_CATALOG_ITEMS)) {
    if (!raw || typeof raw !== 'object') continue;
    const xboxProductId = String(raw.xboxProductId || '').trim().toUpperCase();
    clean.push({
      id: String(raw.id || '').trim().slice(0, 120),
      xboxProductId: VALID_XBOX_ID_RE.test(xboxProductId) ? xboxProductId : '',
      name: String(raw.name || '').trim().slice(0, 160),
      priceTry: Number.isFinite(Number(raw.priceTry)) ? Math.max(0, Number(raw.priceTry)) : 0,
      msrpTry: Number.isFinite(Number(raw.msrpTry)) ? Math.max(0, Number(raw.msrpTry)) : 0,
      refPriceUsd: Number.isFinite(Number(raw.refPriceUsd))
        ? Math.max(0, Number(raw.refPriceUsd))
        : 0,
      coverUrl: String(raw.coverUrl || '').trim().slice(0, 600),
      compatiblePlatforms: Array.isArray(raw.compatiblePlatforms)
        ? raw.compatiblePlatforms.filter((p) => typeof p === 'string').slice(0, 4)
        : [],
    });
  }
  return clean;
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
  if (!bigIds.length) return map;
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
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const html = await res.text();
    return Array.from(
      new Set(
        (html.match(/\b(9[A-Z0-9]{11}|B[A-Z0-9]{11}|C[A-Z0-9]{11})\b/g) || []).map((x) =>
          x.toUpperCase()
        )
      )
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
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        const r = await fetch('https://ve.dolarapi.com/v1/dolares/oficial', {
          cache: 'no-store',
          signal: controller.signal,
        });
        clearTimeout(timer);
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
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        const r = await fetch('https://criptoya.com/api/binancep2p/usdt/ves/0.1', {
          cache: 'no-store',
          signal: controller.signal,
        });
        clearTimeout(timer);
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
  if (!isSafeRemoteUrl(url)) return false;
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

export async function runStoreMaintenanceDetailed({
  applyUpdates = false,
  autoAddPromos = false,
  verifyCovers = true,
  persistLocalFiles = process.env.VERCEL !== '1',
  catalogItems = null,
  rootDir = process.cwd(),
} = {}) {
  const startedAt = Date.now();
  const canPersistLocal = Boolean(persistLocalFiles) && process.env.VERCEL !== '1';
  const resolvedRoot = resolveProjectRoot(rootDir);

  const basePricesPath = path.resolve(resolvedRoot, 'src/data/xboxTurkeyPrices.json');
  const expPath = path.resolve(resolvedRoot, 'src/data/xboxPublicExpansion.json');
  const metaPath = path.resolve(resolvedRoot, 'src/data/xboxGameMeta.json');
  const reportPath = path.resolve(resolvedRoot, 'src/data/storeHealthReport.json');

  const liveCatalog = sanitizeCatalogItems(catalogItems);
  const usingLiveCatalog = liveCatalog.length > 0;

  let basePricesJson = null;
  let expJson = null;
  let metaJson = null;

  if (!usingLiveCatalog || (canPersistLocal && applyUpdates)) {
    basePricesJson = readJsonIfExists(basePricesPath, { items: {} });
    expJson = readJsonIfExists(expPath, { items: [] });
    metaJson = readJsonIfExists(metaPath, {});
  }

  const existingIds = new Set();
  const existingTitles = new Set();
  const coverChecks = [];

  if (usingLiveCatalog) {
    for (const item of liveCatalog) {
      if (item.xboxProductId) {
        existingIds.add(item.xboxProductId);
      }
      if (item.name) {
        existingTitles.add(normalizeTitle(item.name));
      }
      if (item.coverUrl && /^https?:\/\//i.test(item.coverUrl)) {
        coverChecks.push({
          id: item.xboxProductId || item.id,
          name: item.name || item.xboxProductId || item.id,
          coverUrl: item.coverUrl,
        });
      }
    }
  } else {
    for (const [slug, item] of Object.entries(basePricesJson?.items || {})) {
      if (item?.xboxProductId) {
        existingIds.add(String(item.xboxProductId).toUpperCase());
      }
      if (item?.matchedTitle) {
        existingTitles.add(normalizeTitle(item.matchedTitle));
      }
      if (slug) existingTitles.add(normalizeTitle(slug.replace(/-/g, ' ')));
    }
    for (const item of expJson?.items || []) {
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
  }

  // When running locally with liveCatalog + applyUpdates, also fetch any local seed IDs we need to keep in sync
  const localIdsToFetch = new Set(existingIds);
  if (usingLiveCatalog && canPersistLocal && applyUpdates) {
    for (const item of Object.values(basePricesJson?.items || {})) {
      if (item?.xboxProductId) localIdsToFetch.add(String(item.xboxProductId).toUpperCase());
    }
    for (const item of expJson?.items || []) {
      if (item?.xboxProductId) localIdsToFetch.add(String(item.xboxProductId).toUpperCase());
    }
  }

  const allCatalogIds = Array.from(existingIds);
  const fetchIds = Array.from(localIdsToFetch);

  // Run catalog sync, promo scan, and exchange API health check concurrently
  const [trCatalogMap, usCatalogMap, trDealsA, usDealsA, trDealsB, usDealsB, ratesHealth] =
    await Promise.all([
      fetchDisplayCatalogAll(fetchIds, 'TR'),
      fetchDisplayCatalogAll(fetchIds, 'US'),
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
  const priceUpdates = [];
  let syncedPrices = 0;
  let priceChanges = 0;
  let activeOffers = 0;
  let unavailableInTr = 0;

  if (usingLiveCatalog) {
    for (const item of liveCatalog) {
      const id = item.xboxProductId;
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
            title: `Sin precio activo en TR: ${item.name || id}`,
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

      const { compatiblePlatforms } = extractXboxCompatibility(trProd || usProd);
      const nextRefUsd = usPr && usPr.current > 0 ? usPr.current : item.refPriceUsd || 0;

      const needsSync =
        Math.abs((item.priceTry || 0) - trPr.current) >= 0.01 ||
        Math.abs((item.msrpTry || 0) - trPr.msrp) >= 0.01 ||
        (usPr && usPr.current > 0 && Math.abs((item.refPriceUsd || 0) - usPr.current) >= 0.01) ||
        (compatiblePlatforms.length > 0 &&
          !samePlatformList(item.compatiblePlatforms, compatiblePlatforms));

      if (item.id && needsSync) {
        priceUpdates.push({
          gameId: item.id,
          xboxProductId: id,
          priceTry: trPr.current,
          msrpTry: trPr.msrp,
          refPriceUsd: nextRefUsd,
          compatiblePlatforms,
        });
      }
    }
  }

  // Update & (when not using live catalog) audit base + expansion local JSON files
  if (!usingLiveCatalog || (canPersistLocal && applyUpdates)) {
    for (const [slug, item] of Object.entries(basePricesJson?.items || {})) {
      const id = String(item?.xboxProductId || '').toUpperCase();
      if (!id) continue;
      const trProd = trCatalogMap.get(id);
      const usProd = usCatalogMap.get(id);
      const trPr = extractPurchasePrice(trProd);
      const usPr = extractPurchasePrice(usProd);

      if (!trPr || trPr.current <= 0) {
        if (!usingLiveCatalog) {
          unavailableInTr += 1;
          alerts.push({
            severity: 'warning',
            category: 'pricing',
            title: `Sin precio activo en TR: ${item.matchedTitle || slug}`,
            detail: `ID ${id} no devolvió precio comprable en Microsoft Store Turquía.`,
          });
        }
        continue;
      }

      if (!usingLiveCatalog) {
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
      }

      if (canPersistLocal && applyUpdates) {
        item.priceTry = trPr.current;
        item.msrpTry = trPr.msrp;
        if (usPr && usPr.current > 0) item.refPriceUsd = usPr.current;

        const { compatiblePlatforms, optimizedXs } = extractXboxCompatibility(trProd || usProd);
        if (metaJson?.[id]) {
          metaJson[id].compatiblePlatforms = compatiblePlatforms;
          metaJson[id].optimizedXs = optimizedXs;
        }
      }
    }

    for (const item of expJson?.items || []) {
      const id = String(item?.xboxProductId || '').toUpperCase();
      if (!id) continue;
      const trProd = trCatalogMap.get(id);
      const usProd = usCatalogMap.get(id);
      const trPr = extractPurchasePrice(trProd);
      const usPr = extractPurchasePrice(usProd);

      if (!trPr || trPr.current <= 0) {
        if (!usingLiveCatalog) {
          unavailableInTr += 1;
          if (alerts.length < 30) {
            alerts.push({
              severity: 'warning',
              category: 'pricing',
              title: `Sin precio activo en TR: ${item.name}`,
              detail: `ID ${id} no devolvió precio comprable en Microsoft Store Turquía.`,
            });
          }
        }
        continue;
      }

      if (!usingLiveCatalog) {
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
      }

      if (canPersistLocal && applyUpdates) {
        item.priceTry = trPr.current;
        item.msrpTry = trPr.msrp;
        if (usPr && usPr.current > 0) item.refPriceUsd = usPr.current;

        const { compatiblePlatforms, optimizedXs } = extractXboxCompatibility(trProd || usProd);
        if (metaJson?.[id]) {
          metaJson[id].compatiblePlatforms = compatiblePlatforms;
          metaJson[id].optimizedXs = optimizedXs;
        }
      }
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

      if (canPersistLocal && applyUpdates && autoAddPromos && expJson && metaJson) {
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
  const executionMode = canPersistLocal ? 'local' : 'cloud';

  const report = {
    ranAt: nowIso,
    durationMs: Date.now() - startedAt,
    status,
    summary: {
      totalGames:
        allCatalogIds.length +
        (canPersistLocal && applyUpdates && autoAddPromos ? newPromos.length : 0),
      syncedPrices,
      priceChanges,
      activeOffers,
      newPromosDetected: newPromos.length,
      newPromosImported: canPersistLocal && applyUpdates && autoAddPromos ? newPromos.length : 0,
      checkedCovers,
      brokenCovers,
      unavailableInTr,
      bcvOk: ratesHealth.bcvOk,
      bcvRate: ratesHealth.bcvRate,
      binanceOk: ratesHealth.binanceOk,
      binanceRate: ratesHealth.binanceRate,
      appliedToLocalFiles: Boolean(canPersistLocal && applyUpdates),
      executionMode,
    },
    alerts: alerts.slice(0, 50),
    newPromos: newPromos.slice(0, 30),
    updatedAt: Date.now(),
  };

  if (canPersistLocal) {
    if (applyUpdates && basePricesJson && expJson && metaJson) {
      basePricesJson.syncedAt = nowIso;
      expJson.generatedAt = nowIso;
      expJson.count = expJson.items.length;
      fs.writeFileSync(basePricesPath, JSON.stringify(basePricesJson, null, 2) + '\n', 'utf8');
      fs.writeFileSync(expPath, JSON.stringify(expJson, null, 2) + '\n', 'utf8');
      fs.writeFileSync(metaPath, JSON.stringify(metaJson, null, 2) + '\n', 'utf8');
    }
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  }

  return {
    report,
    priceUpdates,
    executionMode,
  };
}

export async function runStoreMaintenance(options = {}) {
  const { report } = await runStoreMaintenanceDetailed(options);
  return report;
}

export function readLatestStoreHealthReport(rootDir = process.cwd()) {
  const resolvedRoot = resolveProjectRoot(rootDir);
  const reportPath = path.resolve(resolvedRoot, 'src/data/storeHealthReport.json');
  return readJsonIfExists(reportPath, null);
}
