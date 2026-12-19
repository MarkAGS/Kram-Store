import { searchXboxStoreTurkey } from '../server/xboxStoreProxy.mjs';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate=3600');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  try {
    const q = String(req.query?.q || '');
    const storefrontOnly = String(req.query?.storefrontOnly || '') === '1';
    const payload = await searchXboxStoreTurkey(q, { storefrontOnly });
    res.status(200).json(payload);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Error buscando en Xbox Store',
    });
  }
}
