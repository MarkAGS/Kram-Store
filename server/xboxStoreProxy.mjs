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
  'paketi',
  'demo',
  'trial',
  'addon',
  'add-on',
  'bundle pack',
  'virtual currency',
];

const COVER_PURPOSE_PRIORITY = ['Poster', 'BrandedKeyArt', 'BoxArt'];

export function extractXboxCompatibility(product) {
  if (!product) {
    return { compatiblePlatforms: ['Xbox One', 'Xbox Series X|S'], optimizedXs: false };
  }

  const title = product?.LocalizedProperties?.[0]?.ProductTitle || '';
  const pkgFamilies = [product?.Properties?.PackageFamilyName || ''];
  for (const skuEntry of product?.DisplaySkuAvailabilities || []) {
    for (const pkg of skuEntry?.Sku?.Properties?.Packages || []) {
      if (pkg?.PackageFamilyName) pkgFamilies.push(pkg.PackageFamilyName);
    }
  }
  const familyStr = pkgFamilies.join(' ');

  const genComp = Array.isArray(product?.Properties?.XboxConsoleGenCompatible)
    ? product.Properties.XboxConsoleGenCompatible
    : [];
  const genOpt = Array.isArray(product?.Properties?.XboxConsoleGenOptimized)
    ? product.Properties.XboxConsoleGenOptimized
    : [];
  const attrs = Array.isArray(product?.Properties?.Attributes)
    ? product.Properties.Attributes.map((a) => a?.Name).filter(Boolean)
    : [];

  const isXbox360 =
    /\bXbox\s*360\b|\(360\)|Retrocompatible/i.test(title) ||
    /Xbox360|BackwardCompat|OriginalXbox|XboxOriginal/i.test(familyStr);

  const hasGen8 = genComp.includes('ConsoleGen8') || genOpt.includes('ConsoleGen8');
  const hasGen9 = genComp.includes('ConsoleGen9') || genOpt.includes('ConsoleGen9');
  const optimizedXs = genOpt.includes('ConsoleGen9');

  let hasDesktopPkg = false;
  for (const skuEntry of product?.DisplaySkuAvailabilities || []) {
    for (const pkg of skuEntry?.Sku?.Properties?.Packages || []) {
      const deps = pkg.PlatformDependencies || [];
      if (deps.some((d) => d?.PlatformName === 'Windows.Desktop')) {
        hasDesktopPkg = true;
      }
    }
  }
  const hasPc = attrs.includes('XPA') || hasDesktopPkg;

  const isExplicitPcTitle = /\b(for\s+pc|para\s+pc|\(pc\)|windows\s+10|windows\s+edition)\b/i.test(
    title
  );

  const platforms = [];
  if (isXbox360) platforms.push('Xbox 360');
  if (hasGen8 || isXbox360) platforms.push('Xbox One');
  if (hasGen9 || hasGen8 || isXbox360) platforms.push('Xbox Series X|S');
  if (hasPc || (!hasGen8 && !hasGen9 && !isXbox360 && isExplicitPcTitle)) platforms.push('PC');

  if (platforms.length === 0) {
    platforms.push('Xbox One', 'Xbox Series X|S');
  }

  return { compatiblePlatforms: platforms, optimizedXs };
}

export function extractBestCoverUrl(product) {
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

export function extractPurchasePrice(product) {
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
            currency: price?.CurrencyCode || '',
          };
        }
      }
    }
  }

  return best;
}

async function fetchDisplayCatalog(bigIds, market) {
  const map = new Map();
  if (!Array.isArray(bigIds) || bigIds.length === 0) return map;

  const chunkSize = 20;
  for (let i = 0; i < bigIds.length; i += chunkSize) {
    const chunk = bigIds.slice(i, i + chunkSize);
    const url = `https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${encodeURIComponent(
      chunk.join(',')
    )}&market=${market}&languages=es-ES,en-US&MS-CV=DGU1mcuYo0WMMp+F.1`;

    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) continue;
    const data = await res.json();
    for (const prod of data.Products || []) {
      map.set(prod.ProductId, prod);
    }
  }

  return map;
}

export async function fetchXboxPricesByIds(bigIds) {
  const cleanIds = Array.from(
    new Set(
      (Array.isArray(bigIds) ? bigIds : [])
        .map((id) => String(id || '').trim().toUpperCase())
        .filter((id) => /^[A-Z0-9]{10,20}$/.test(id))
    )
  ).slice(0, 600);

  if (cleanIds.length === 0) {
    return {
      syncedAt: new Date().toISOString(),
      prices: {},
    };
  }

  const [trProducts, usProducts] = await Promise.all([
    fetchDisplayCatalog(cleanIds, 'TR'),
    fetchDisplayCatalog(cleanIds, 'US'),
  ]);

  const prices = {};

  for (const id of cleanIds) {
    const trProd = trProducts.get(id);
    const usProd = usProducts.get(id);
    const trPrice = extractPurchasePrice(trProd);
    const usPrice = extractPurchasePrice(usProd);
    const title =
      trProd?.LocalizedProperties?.[0]?.ProductTitle ||
      usProd?.LocalizedProperties?.[0]?.ProductTitle ||
      '';
    const coverUrl = extractBestCoverUrl(trProd || usProd);
    const productKind = trProd?.ProductKind || usProd?.ProductKind || '';
    const { compatiblePlatforms, optimizedXs } = extractXboxCompatibility(trProd || usProd);

    if (trPrice || usPrice || coverUrl) {
      prices[id] = {
        priceTry: trPrice?.current ?? 0,
        msrpTry: trPrice?.msrp ?? 0,
        refPriceUsd: usPrice?.current ?? 0,
        title,
        coverUrl,
        productKind,
        compatiblePlatforms,
        optimizedXs,
      };
    }
  }

  return {
    syncedAt: new Date().toISOString(),
    prices,
  };
}

function isLikelyAccessoryOrCurrency(query, title) {
  const qLower = String(query || '').toLowerCase();
  const tLower = String(title || '').toLowerCase();
  return EXCLUDED_KEYWORDS.some((kw) => !qLower.includes(kw) && tLower.includes(kw));
}

export async function searchXboxStoreTurkey(query, { storefrontOnly = false } = {}) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2) {
    return { query: cleanQuery, results: [] };
  }

  const dcatUrl = `https://displaycatalog.mp.microsoft.com/v7.0/productFamilies/autosuggest?market=TR&languages=es-ES,en-US&query=${encodeURIComponent(
    cleanQuery
  )}&productFamilyNames=Games&topProducts=12&MS-CV=DGU1mcuYo0WMMp+F.1`;
  const storeUrl = `https://www.microsoft.com/msstoreapiprod/api/autosuggest?market=tr-tr&clientId=7F27B536-CF6B-4C65-8638-A0F8CBDFCA65&sources=Iris-Products,DCatAll-Products&filter=%2BClientType%3AStoreWeb&counts=12,4&query=${encodeURIComponent(
    cleanQuery
  )}`;

  const [dcatData, storeData] = await Promise.all([
    fetch(dcatUrl, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
    fetch(storeUrl, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
  ]);

  const candidateMap = new Map();

  // Primary: DisplayCatalog Games autosuggest (returns real purchasable game SKUs)
  for (const group of dcatData?.Results || []) {
    for (const prod of group?.Products || []) {
      const id = String(prod?.ProductId || '').trim().toUpperCase();
      const title = String(prod?.Title || '').trim();
      if (!id || !title || candidateMap.has(id)) continue;
      if (storefrontOnly && prod?.Type && prod.Type !== 'Game') continue;
      if (isLikelyAccessoryOrCurrency(cleanQuery, title)) continue;
      candidateMap.set(id, { xboxProductId: id, title });
    }
  }

  // Secondary: Microsoft Store Web autosuggest (catches extra regional aliases)
  for (const rs of storeData?.ResultSets || []) {
    for (const suggest of rs.Suggests || []) {
      const meta = (suggest.Metas || []).find((m) => m.Key === 'BigCatalogId');
      const id = meta?.Value ? String(meta.Value).trim().toUpperCase() : '';
      const title = String(suggest.Title || '').trim();
      if (!id || !title || candidateMap.has(id)) continue;
      if (isLikelyAccessoryOrCurrency(cleanQuery, title)) continue;
      candidateMap.set(id, { xboxProductId: id, title });
    }
  }

  const maxCandidates = storefrontOnly ? 16 : 8;
  const topCandidates = Array.from(candidateMap.values()).slice(0, maxCandidates);
  if (topCandidates.length === 0) {
    return { query: cleanQuery, results: [] };
  }

  const { prices } = await fetchXboxPricesByIds(
    topCandidates.map((item) => item.xboxProductId)
  );

  let results = topCandidates.map((item) => {
    const p = prices[item.xboxProductId];
    return {
      xboxProductId: item.xboxProductId,
      title: p?.title || item.title,
      coverUrl: p?.coverUrl || '',
      priceTry: p?.priceTry ?? 0,
      msrpTry: p?.msrpTry ?? 0,
      refPriceUsd: p?.refPriceUsd ?? 0,
      productKind: p?.productKind || '',
      compatiblePlatforms: p?.compatiblePlatforms ?? ['Xbox One', 'Xbox Series X|S'],
      optimizedXs: Boolean(p?.optimizedXs),
    };
  });

  if (storefrontOnly) {
    results = results
      .filter((item) => {
        if (item.productKind !== 'Game') return false;
        if (item.priceTry <= 0 || !item.coverUrl) return false;
        if (isLikelyAccessoryOrCurrency('', item.title)) return false;
        const hasConsole =
          item.compatiblePlatforms.includes('Xbox Series X|S') ||
          item.compatiblePlatforms.includes('Xbox One') ||
          item.compatiblePlatforms.includes('Xbox 360');
        return hasConsole;
      })
      .slice(0, 10);
  }

  results.sort((a, b) => {
    if (a.priceTry > 0 && b.priceTry <= 0) return -1;
    if (b.priceTry > 0 && a.priceTry <= 0) return 1;
    return 0;
  });

  return { query: cleanQuery, results };
}

export async function fetchXboxTurkeyDeals({ minDiscount = 30, limit = 25 } = {}) {
  const safeMinDiscount = Math.max(0, Math.min(95, Number(minDiscount) || 0));
  const safeLimit = Math.max(1, Math.min(60, Number(limit) || 25));

  const dealsUrl = 'https://www.xbox.com/tr-TR/games/browse/DynamicChannel.GameDeals';
  const pageRes = await fetch(dealsUrl, {
    cache: 'no-store',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    },
  });

  if (!pageRes.ok) {
    throw new Error(`No se pudo leer las ofertas de Xbox Turquía (HTTP ${pageRes.status})`);
  }

  const html = await pageRes.text();
  const idMatches = html.match(/\b(9[A-Z0-9]{11}|B[A-Z0-9]{11}|C[A-Z0-9]{11})\b/g) || [];
  const candidateIds = Array.from(new Set(idMatches)).slice(0, 60);

  if (candidateIds.length === 0) {
    return {
      syncedAt: new Date().toISOString(),
      totalScanned: 0,
      deals: [],
    };
  }

  const [trProducts, usProducts] = await Promise.all([
    fetchDisplayCatalog(candidateIds, 'TR'),
    fetchDisplayCatalog(candidateIds, 'US'),
  ]);

  const deals = [];

  for (const id of candidateIds) {
    const trProd = trProducts.get(id);
    if (!trProd || trProd.ProductKind !== 'Game') continue;

    const usProd = usProducts.get(id);
    const title =
      trProd?.LocalizedProperties?.[0]?.ProductTitle ||
      usProd?.LocalizedProperties?.[0]?.ProductTitle ||
      '';
    if (!title || isLikelyAccessoryOrCurrency('', title)) continue;

    const trPrice = extractPurchasePrice(trProd);
    if (!trPrice || trPrice.current <= 0 || trPrice.msrp <= trPrice.current) continue;

    const discountPercent = Math.round(
      ((trPrice.msrp - trPrice.current) / trPrice.msrp) * 100
    );
    if (discountPercent < safeMinDiscount) continue;

    const coverUrl = extractBestCoverUrl(trProd || usProd);
    if (!coverUrl) continue;

    const usPrice = extractPurchasePrice(usProd);
    const { compatiblePlatforms, optimizedXs } = extractXboxCompatibility(trProd || usProd);

    deals.push({
      xboxProductId: id,
      title,
      coverUrl,
      priceTry: trPrice.current,
      msrpTry: trPrice.msrp,
      discountPercent,
      refPriceUsd: usPrice?.current ?? 0,
      compatiblePlatforms,
      optimizedXs,
    });

    if (deals.length >= safeLimit) break;
  }

  return {
    syncedAt: new Date().toISOString(),
    totalScanned: candidateIds.length,
    deals,
  };
}
