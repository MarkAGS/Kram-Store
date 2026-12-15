import { fetchXboxPricesByIds } from '../server/xboxStoreProxy.mjs';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=7200');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  try {
    const idsParam = String(req.query?.ids || '');
    const ids = idsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = await fetchXboxPricesByIds(ids);
    res.status(200).json(payload);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Error consultando Xbox Store',
    });
  }
}
