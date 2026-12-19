const DEFAULT_PROJECT_ID = 'kram-store-0001';
const DEFAULT_BOOTSTRAP_OWNER_UID = 'fpxwV364pLMU7tsHbbGZkHMIEEf2';
const SAFE_UID_RE = /^[A-Za-z0-9_-]{6,128}$/;

function decodeJwtPayload(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = Buffer.from(padded, 'base64').toString('utf8');
    const payload = JSON.parse(json);
    return payload && typeof payload === 'object' ? payload : null;
  } catch {
    return null;
  }
}

/**
 * Verifies a Firebase Auth ID Token and confirms admin privileges directly
 * against Cloud Firestore REST API (which cryptographically validates the JWT
 * signature, audience, expiry, and enforces `firestore.rules` on `/admins/{uid}`).
 */
export async function verifyFirebaseAdminToken(authorizationHeader) {
  const header = String(authorizationHeader || '').trim();
  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';

  if (!token || token.length > 8192) {
    return {
      ok: false,
      status: 401,
      error: 'Se requiere una sesión de administrador activa para ejecutar el motor.',
    };
  }

  const payload = decodeJwtPayload(token);
  if (!payload) {
    return {
      ok: false,
      status: 401,
      error: 'Token de sesión inválido. Recarga e inicia sesión nuevamente.',
    };
  }

  if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now() - 30_000) {
    return {
      ok: false,
      status: 401,
      error: 'Tu sesión expiró. Recarga la página e inicia sesión nuevamente.',
    };
  }

  const claimedUid = String(payload.user_id || payload.sub || '').trim();
  if (!SAFE_UID_RE.test(claimedUid)) {
    return {
      ok: false,
      status: 401,
      error: 'Token de sesión inválido.',
    };
  }

  const projectId = String(
    process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID
  ).trim();
  const ownerUid = String(
    process.env.VITE_FIREBASE_OWNER_UID ||
      process.env.FIREBASE_OWNER_UID ||
      DEFAULT_BOOTSTRAP_OWNER_UID
  ).trim();

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/admins/${encodeURIComponent(claimedUid)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    clearTimeout(timer);

    if (res.status === 200) {
      return {
        ok: true,
        uid: claimedUid,
        email: String(payload.email || ''),
      };
    }

    // Firestore already verified the JWT signature, audience, expiry, and `request.auth.uid == uid`
    // before returning 404. Allow the designated bootstrap owner even if `/admins/{uid}` isn't seeded yet.
    if (res.status === 404 && claimedUid === ownerUid) {
      return {
        ok: true,
        uid: claimedUid,
        email: String(payload.email || ''),
      };
    }

    if (res.status === 401) {
      return {
        ok: false,
        status: 401,
        error: 'Sesión de administrador inválida o expirada. Vuelve a iniciar sesión.',
      };
    }

    return {
      ok: false,
      status: 403,
      error: 'Tu cuenta no tiene permisos de administrador para ejecutar el motor.',
    };
  } catch (err) {
    console.error('[store-health-run] Error verificando token de administrador:', err);
    return {
      ok: false,
      status: 503,
      error: 'No se pudo validar la sesión con Firebase. Intenta de nuevo en unos segundos.',
    };
  }
}
