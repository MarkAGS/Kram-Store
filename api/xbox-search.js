import { searchXboxStoreTurkey } from '../server/xboxStoreProxy.mjs';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  try {
    const q = String(req.query?.q || '');
    const payload = await searchXboxStoreTurkey(q);
    res.status(200).json(payload);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Error buscando en Xbox Store',
    });
  }
}
