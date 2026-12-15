import { fetchXboxTurkeyDeals } from '../server/xboxStoreProxy.mjs';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=7200');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  try {
    const minDiscount = Number(req.query?.minDiscount ?? 30);
    const limit = Number(req.query?.limit ?? 25);
    const payload = await fetchXboxTurkeyDeals({ minDiscount, limit });
    res.status(200).json(payload);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Error consultando ofertas Xbox Turquía',
    });
  }
}
