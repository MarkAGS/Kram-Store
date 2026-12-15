import fs from 'node:fs';
import path from 'node:path';

const OUT_PATH = path.resolve('src/data/xboxTurkeyPrices.json');

const CATALOG_TARGETS = [
  { slug: 'cod-mw4', query: 'Call of Duty: Modern Warfare 4', id: '9P36PB4N42GW' },
  { slug: 'battlefield-6', query: 'Battlefield 6', id: '9P2FF14JZLL3' },
  { slug: 'gears-of-war-e-day', query: 'Gears of War: E-Day', id: '9N4PT8HGCDHQ' },
  { slug: 'cronos-the-new-dawn', query: 'Cronos: The New Dawn', id: '9P7TFLQ7CTXN' },
  { slug: 'ff7-rebirth', query: 'FINAL FANTASY VII REBIRTH', id: '9NP9F7WWKRP1' },
  { slug: 'ac-black-flag-resynced', query: "Assassin's Creed Black Flag Resynced", id: '9MXQ1PFK7NC0' },
  { slug: 'gta-v', query: 'Grand Theft Auto V (Xbox One & Series X|S)', id: '9P8RQH67TTT1' },
  { slug: 'rdr2', query: 'Red Dead Redemption 2', id: '9N2ZDN7NWQKV' },
  { slug: 'forza-horizon-5', query: 'Forza Horizon 5 Standard Edition', id: '9NKX70BBCDRN' },
  { slug: 'cyberpunk-2077', query: 'Cyberpunk 2077', id: 'BX3M8L83BBRW' },
  { slug: 'street-fighter-6', query: 'Street Fighter 6', id: '9NM79B7N9JM6' },
  { slug: 'mk-trilogy-bundle', query: 'Mortal Kombat 1', id: '9N7271QN4SGB' },
  { slug: 'dead-space', query: 'Dead Space', id: '9NLB6V0GNC9P' },
  { slug: 'ac-valhalla', query: "Assassin's Creed Valhalla", id: '9P4NJFH17MRT' },
  { slug: 'far-cry-6', query: 'Far Cry 6', id: '9PBNGCVBGML0' },
  { slug: 'far-cry-5', query: 'Far Cry 5', id: 'BR7X7MVBBQKM' },
  { slug: 'far-cry-4', query: 'Far Cry 4', id: 'C0KJ40T9QD86' },
  { slug: 'far-cry-3', query: 'Far Cry 3', id: 'BPX57N768756' },
  { slug: 'gta-trilogy', query: 'Grand Theft Auto: The Trilogy - The Definitive Edition', id: '9MXMJFNZMVWD' },
  { slug: 'gta-iv', query: 'Grand Theft Auto IV', id: 'BRQ2SCZCTXF2' },
  { slug: 'mafia-trilogy', query: 'Mafia: Trilogy', id: '9NKG0X1MGQTX' },
  { slug: 'tomb-raider-trilogy', query: 'Tomb Raider: Definitive Survivor Trilogy', id: '9PG7MTR0MVP9' },
  { slug: 'tomb-raider-definitive', query: 'Tomb Raider: Definitive Edition', id: 'BQXTS0SX4W0N' },
  { slug: 'ac-triple-pack', query: "Assassin's Creed Triple Pack", id: 'C48ZFTBQ17Q3' },
  { slug: 'ac-ezio-collection', query: "Assassin's Creed The Ezio Collection", id: 'BQ9S8ZKCT3Q7' },
  { slug: 'mk11-ultimate', query: 'Mortal Kombat 11 Ultimate', id: '9PG26DBX43L1' },
  { slug: 'ultimate-fighter-bundle', query: 'Mortal Kombat 11 Ultimate + Injustice 2 Leg. Edition', id: '9NPKFN7M233T' },
  { slug: 'tekken-7-originals', query: 'TEKKEN 7 - Originals Edition', id: '9PBZLMJZ5MMW' },
  { slug: 'cod-mw-remastered', query: 'Call of Duty: Modern Warfare Remastered', id: 'BQLMFLL88BSW' },
  { slug: 'resident-evil-2', query: 'RESIDENT EVIL 2', id: 'BWMH951M3G3P' },
  { slug: 'resident-evil-3', query: 'RESIDENT EVIL 3', id: '9NH18TKPS522' },
  { slug: 'resident-evil-7', query: 'RESIDENT EVIL 7 biohazard', id: 'BVFDTJ1XF6CS' },
  { slug: 're-revelations-bundle', query: 'Resident Evil Revelations 1 & 2 Bundle', id: 'BNLVSCJC2P0Q' },
  { slug: 'dark-souls-remastered', query: 'DARK SOULS: REMASTERED', id: 'BS18VCF4NLQ9' },
  { slug: 'nier-automata', query: 'NieR:Automata BECOME AS GODS Edition', id: '9PM2P9HQD1ML' },
  { slug: 'mgsv-definitive', query: 'METAL GEAR SOLID V: THE DEFINITIVE EXPERIENCE', id: 'BW050BMB7FD7' },
  { slug: 'sifu', query: 'Sifu', id: '9P7PF6ZP3958' },
  { slug: 'payday-3', query: 'PAYDAY 3: The Big Score Bundle', id: '9P39PW6HM5WF' },
  { slug: 'monster-hunter-world', query: 'MONSTER HUNTER: WORLD', id: 'BNG91PT95LQN' },
  { slug: 'nfs-heat', query: 'Need for Speed Heat', id: 'BRZZLBF5T245' },
  { slug: 'nfs-payback', query: 'Need for Speed Payback', id: 'C355T88BBX1S' },
  { slug: 'just-cause-3-xxl', query: 'Just Cause 3: XXL Edition', id: 'BZX2GNKXKNHL' },
  { slug: 'alien-isolation', query: 'Alien: Isolation', id: 'C1H9V6SLK2K5' },
  { slug: 'sniper-elite-3', query: 'Sniper Elite 3', id: 'C1RDD3SZKT6S' },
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
  'paketi',
  'demo',
  'trial',
];

function normalizeWords(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/['’™®:.\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

function titleMatchScore(query, candidateTitle) {
  const qWords = normalizeWords(query);
  const cNorm = normalizeWords(candidateTitle).join(' ');
  if (!cNorm) return -1;

  for (const bad of EXCLUDED_KEYWORDS) {
    if (!query.toLowerCase().includes(bad) && cNorm.includes(bad)) {
      return -10;
    }
  }

  let matched = 0;
  for (const w of qWords) {
    if (cNorm.includes(w)) matched++;
  }
  const coverage = qWords.length > 0 ? matched / qWords.length : 0;
  if (coverage < 0.6) return -1;

  return coverage * 100 - Math.abs(cNorm.length - query.length) * 0.25;
}

async function searchXboxCandidates(query) {
  const url = `https://www.microsoft.com/msstoreapiprod/api/autosuggest?market=tr-tr&clientId=7F27B536-CF6B-4C65-8638-A0F8CBDFCA65&sources=Iris-Products,DCatAll-Products&filter=%2BClientType%3AStoreWeb&counts=8,1&query=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  const out = [];
  for (const rs of data.ResultSets || []) {
    for (const s of rs.Suggests || []) {
      const meta = (s.Metas || []).find((m) => m.Key === 'BigCatalogId');
      if (meta?.Value && s.Title) {
        out.push({ id: meta.Value, title: s.Title });
      }
    }
  }
  return out;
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
            currency: price?.CurrencyCode || '',
          };
        }
      }
    }
  }

  return best;
}

async function fetchDisplayCatalog(bigIds, market) {
  if (bigIds.length === 0) return new Map();
  const map = new Map();
  const chunkSize = 20;

  for (let i = 0; i < bigIds.length; i += chunkSize) {
    const chunk = bigIds.slice(i, i + chunkSize);
    const url = `https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${chunk.join(',')}&market=${market}&languages=en-US&MS-CV=DGU1mcuYo0WMMp+F.1`;
    const res = await fetch(url);
    if (!res.ok) continue;
    const data = await res.json();
    for (const prod of data.Products || []) {
      map.set(prod.ProductId, prod);
    }
  }

  return map;
}

async function main() {
  const resolvedIds = new Map();

  for (const item of CATALOG_TARGETS) {
    if (item.unavailable) {
      resolvedIds.set(item.slug, null);
      continue;
    }

    if (item.id) {
      resolvedIds.set(item.slug, { id: item.id, title: item.query });
      continue;
    }

    try {
      const candidates = await searchXboxCandidates(item.query);
      let best = null;
      let bestScore = -1;
      for (const c of candidates) {
        const sc = titleMatchScore(item.query, c.title);
        if (sc > bestScore) {
          bestScore = sc;
          best = c;
        }
      }
      resolvedIds.set(item.slug, best);
    } catch (err) {
      console.warn(`Search error for ${item.slug}:`, err.message);
      resolvedIds.set(item.slug, null);
    }
  }

  const uniqueIds = Array.from(
    new Set(
      Array.from(resolvedIds.values())
        .filter(Boolean)
        .map((x) => x.id)
    )
  );

  const [trProducts, usProducts] = await Promise.all([
    fetchDisplayCatalog(uniqueIds, 'TR'),
    fetchDisplayCatalog(uniqueIds, 'US'),
  ]);

  const items = {};
  let syncedCount = 0;

  for (const target of CATALOG_TARGETS) {
    const picked = resolvedIds.get(target.slug);
    if (!picked) {
      items[target.slug] = {
        xboxProductId: '',
        matchedTitle: '',
        priceTry: 0,
        msrpTry: 0,
        refPriceUsd: 0,
      };
      continue;
    }

    const trProd = trProducts.get(picked.id);
    const usProd = usProducts.get(picked.id);
    const trPrice = extractPurchasePrice(trProd);
    const usPrice = extractPurchasePrice(usProd);
    const officialTitle =
      trProd?.LocalizedProperties?.[0]?.ProductTitle ||
      usProd?.LocalizedProperties?.[0]?.ProductTitle ||
      picked.title;

    if (trPrice && trPrice.current > 0) {
      syncedCount++;
    }

    items[target.slug] = {
      xboxProductId: picked.id,
      matchedTitle: officialTitle,
      priceTry: trPrice?.current ?? 0,
      msrpTry: trPrice?.msrp ?? 0,
      refPriceUsd: usPrice?.current ?? 0,
    };

    console.log(
      `${target.slug.padEnd(24)} | ${picked.id.padEnd(12)} | TR=${String(trPrice?.current ?? 0).padStart(8)} (MSRP ${trPrice?.msrp ?? 0}) | US=$${usPrice?.current ?? 0} | ${officialTitle}`
    );
  }

  const output = {
    syncedAt: new Date().toISOString(),
    syncedCount,
    totalCount: CATALOG_TARGETS.length,
    items,
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`\nSaved ${OUT_PATH}: ${syncedCount}/${CATALOG_TARGETS.length} games with verified TR prices.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
