import { runStoreMaintenanceDetailed } from '../server/storeMaintenanceEngine.mjs';
import { verifyFirebaseAdminToken } from '../server/verifyFirebaseAdmin.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: JSON_HEADERS,
  });
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        },
      });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Método no permitido. Usa POST.' }, 405);
    }

    const authCheck = await verifyFirebaseAdminToken(request.headers.get('authorization'));
    if (!authCheck.ok) {
      return jsonResponse({ error: authCheck.error }, authCheck.status);
    }

    try {
      let body = {};
      const contentType = request.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        try {
          const parsed = await request.json();
          if (parsed && typeof parsed === 'object') {
            body = parsed;
          }
        } catch {
          return jsonResponse({ error: 'El cuerpo JSON de la solicitud no es válido.' }, 400);
        }
      }

      const catalogItems = Array.isArray(body.catalogItems) ? body.catalogItems : null;
      const verifyCovers = body.verifyCovers !== false;

      const result = await runStoreMaintenanceDetailed({
        applyUpdates: false,
        autoAddPromos: false,
        verifyCovers,
        persistLocalFiles: false,
        catalogItems,
      });

      return jsonResponse({
        report: result.report,
        priceUpdates: result.priceUpdates,
        executionMode: result.executionMode,
      });
    } catch (err) {
      console.error('[api/store-health-run] Fatal error:', err);
      return jsonResponse(
        {
          error:
            err instanceof Error
              ? err.message
              : 'Error inesperado al ejecutar el motor de verificación.',
        },
        500
      );
    }
  },
};
