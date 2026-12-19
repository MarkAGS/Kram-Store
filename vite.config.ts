import path from 'node:path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  fetchXboxPricesByIds,
  fetchXboxTurkeyDeals,
  searchXboxStoreTurkey,
} from './server/xboxStoreProxy.mjs';
import {
  readLatestStoreHealthReport,
  runStoreMaintenanceDetailed,
} from './server/storeMaintenanceEngine.mjs';

async function readJsonBody(req: import('node:http').IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > 2 * 1024 * 1024) {
      throw new Error('Payload demasiado grande.');
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function xboxLiveApiPlugin(): Plugin {
  return {
    name: 'xbox-live-api-proxy',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '';
        const [pathname] = rawUrl.split('?');
        if (pathname === '/admin' || pathname === '/admin/') {
          req.url = '/admin.html';
          next();
          return;
        }
        if (
          !rawUrl.startsWith('/api/xbox-prices') &&
          !rawUrl.startsWith('/api/xbox-search') &&
          !rawUrl.startsWith('/api/xbox-deals') &&
          !rawUrl.startsWith('/api/store-health')
        ) {
          next();
          return;
        }

        try {
          const parsedUrl = new URL(rawUrl, 'http://localhost');
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');

          if (parsedUrl.pathname === '/api/xbox-prices') {
            const idsParam = parsedUrl.searchParams.get('ids') || '';
            const ids = idsParam
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            const payload = await fetchXboxPricesByIds(ids);
            res.statusCode = 200;
            res.end(JSON.stringify(payload));
            return;
          }

          if (parsedUrl.pathname === '/api/xbox-search') {
            const q = parsedUrl.searchParams.get('q') || '';
            const storefrontOnly = parsedUrl.searchParams.get('storefrontOnly') === '1';
            const payload = await searchXboxStoreTurkey(q, { storefrontOnly });
            res.statusCode = 200;
            res.end(JSON.stringify(payload));
            return;
          }

          if (parsedUrl.pathname === '/api/xbox-deals') {
            const minDiscount = Number(parsedUrl.searchParams.get('minDiscount') || '30');
            const limit = Number(parsedUrl.searchParams.get('limit') || '25');
            const payload = await fetchXboxTurkeyDeals({ minDiscount, limit });
            res.statusCode = 200;
            res.end(JSON.stringify(payload));
            return;
          }

          if (parsedUrl.pathname === '/api/store-health') {
            const report = readLatestStoreHealthReport();
            res.statusCode = 200;
            res.end(JSON.stringify({ report }));
            return;
          }

          if (parsedUrl.pathname === '/api/store-health-run') {
            const body = req.method === 'POST' ? await readJsonBody(req) : {};
            const applyUpdates =
              parsedUrl.searchParams.get('apply') === '1' || body.applyUpdates === true;
            const autoAddPromos =
              parsedUrl.searchParams.get('autoAddPromos') === '1' || body.autoAddPromos === true;
            const catalogItems = Array.isArray(body.catalogItems) ? body.catalogItems : null;
            const result = await runStoreMaintenanceDetailed({
              applyUpdates,
              autoAddPromos,
              verifyCovers: body.verifyCovers !== false,
              persistLocalFiles: true,
              catalogItems,
            });
            res.statusCode = 200;
            res.end(JSON.stringify(result));
            return;
          }

          next();
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Xbox proxy error',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), xboxLiveApiPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve('index.html'),
        admin: path.resolve('admin.html'),
      },
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          return undefined;
        },
      },
    },
  },
});
