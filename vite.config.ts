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
  runStoreMaintenance,
} from './server/storeMaintenanceEngine.mjs';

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
            const payload = await searchXboxStoreTurkey(q);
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
            const applyUpdates = parsedUrl.searchParams.get('apply') === '1';
            const autoAddPromos = parsedUrl.searchParams.get('autoAddPromos') === '1';
            const report = await runStoreMaintenance({
              applyUpdates,
              autoAddPromos,
              verifyCovers: true,
            });
            res.statusCode = 200;
            res.end(JSON.stringify({ report }));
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
