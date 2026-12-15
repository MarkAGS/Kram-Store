import { BinancePriceType } from '../types/catalog';

const K_BINANCE_P2P = 'CATALOGO_BINANCE_P2P_RATE_V1';
const CACHE_TTL_MS = 5 * 60 * 1000;

export type BinanceP2pSource = 'criptoya' | 'dolarapi-paralelo' | 'cache' | 'none';

export interface BinanceP2pState {
  ask: number;
  bid: number;
  avg: number;
  updatedAt: string;
  source: BinanceP2pSource;
  loading: boolean;
  error: string | null;
}

interface StoredBinanceCache {
  ask: number;
  bid: number;
  avg: number;
  updatedAt: string;
  source: BinanceP2pSource;
}

export const BINANCE_PRICE_TYPE_LABELS: Record<BinancePriceType, string> = {
  ask: 'Compra USDT (Ask)',
  bid: 'Venta USDT (Bid)',
  avg: 'Promedio',
};

export function pickBinanceRate(
  state: Pick<BinanceP2pState, 'ask' | 'bid' | 'avg'>,
  priceType: BinancePriceType
): number {
  switch (priceType) {
    case 'bid':
      return state.bid || state.avg || state.ask;
    case 'avg':
      return state.avg || state.ask || state.bid;
    case 'ask':
    default:
      return state.ask || state.avg || state.bid;
  }
}

function readStoredBinance(): StoredBinanceCache | null {
  try {
    const raw = localStorage.getItem(K_BINANCE_P2P);
    if (!raw) return null;
    return JSON.parse(raw) as StoredBinanceCache;
  } catch {
    return null;
  }
}

function saveStoredBinance(payload: StoredBinanceCache): void {
  try {
    localStorage.setItem(K_BINANCE_P2P, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function readCachedBinanceState(): BinanceP2pState {
  const cached = readStoredBinance();
  if (!cached || (cached.ask <= 0 && cached.bid <= 0)) {
    return {
      ask: 0,
      bid: 0,
      avg: 0,
      updatedAt: '',
      source: 'none',
      loading: false,
      error: null,
    };
  }

  return {
    ask: cached.ask,
    bid: cached.bid,
    avg: cached.avg,
    updatedAt: cached.updatedAt,
    source: cached.source || 'cache',
    loading: false,
    error: null,
  };
}

export async function fetchBinanceP2pRate(force = false): Promise<BinanceP2pState> {
  const cached = readStoredBinance();
  if (!force && cached && cached.ask > 0 && cached.updatedAt) {
    const ageMs = Date.now() - new Date(cached.updatedAt).getTime();
    if (!Number.isNaN(ageMs) && ageMs >= 0 && ageMs < CACHE_TTL_MS) {
      return {
        ask: cached.ask,
        bid: cached.bid,
        avg: cached.avg,
        updatedAt: cached.updatedAt,
        source: cached.source || 'cache',
        loading: false,
        error: null,
      };
    }
  }

  // 1. Fuente primaria: CriptoYa (Binance P2P USDT/VES real, CORS=*)
  try {
    const res = await fetch('https://criptoya.com/api/binancep2p/usdt/ves/1', {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as {
        ask?: unknown;
        totalAsk?: unknown;
        bid?: unknown;
        totalBid?: unknown;
      };
      const rawAsk = Number.parseFloat(String(data.totalAsk ?? data.ask ?? ''));
      const rawBid = Number.parseFloat(String(data.totalBid ?? data.bid ?? ''));
      const safeAsk = Number.isFinite(rawAsk) && rawAsk > 0 ? Number(rawAsk.toFixed(4)) : 0;
      const safeBid = Number.isFinite(rawBid) && rawBid > 0 ? Number(rawBid.toFixed(4)) : 0;

      if (safeAsk > 0 || safeBid > 0) {
        const finalAsk = safeAsk > 0 ? safeAsk : safeBid;
        const finalBid = safeBid > 0 ? safeBid : safeAsk;
        const avg = Number(((finalAsk + finalBid) / 2).toFixed(4));
        const updatedAt = new Date().toISOString();
        const payload: StoredBinanceCache = {
          ask: finalAsk,
          bid: finalBid,
          avg,
          updatedAt,
          source: 'criptoya',
        };
        saveStoredBinance(payload);
        return {
          ...payload,
          loading: false,
          error: null,
        };
      }
    }
  } catch (err) {
    console.warn('Fallo fuente primaria Binance P2P (CriptoYa), intentando respaldo...', err);
  }

  // 2. Respaldo secundario automático: DolarApi Paralelo (CORS=*)
  try {
    const res = await fetch('https://ve.dolarapi.com/v1/dolares/paralelo', {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { promedio?: unknown };
      const promedio = Number.parseFloat(String(data.promedio ?? ''));
      if (Number.isFinite(promedio) && promedio > 0) {
        const clean = Number(promedio.toFixed(4));
        const updatedAt = new Date().toISOString();
        const payload: StoredBinanceCache = {
          ask: clean,
          bid: clean,
          avg: clean,
          updatedAt,
          source: 'dolarapi-paralelo',
        };
        saveStoredBinance(payload);
        return {
          ...payload,
          loading: false,
          error: null,
        };
      }
    }
  } catch (err) {
    console.warn('Fallo fuente de respaldo Binance P2P:', err);
  }

  // 3. Respaldo final: última tasa conocida en caché
  if (cached && (cached.ask > 0 || cached.bid > 0)) {
    return {
      ask: cached.ask,
      bid: cached.bid,
      avg: cached.avg,
      updatedAt: cached.updatedAt,
      source: 'cache',
      loading: false,
      error: null,
    };
  }

  return {
    ask: 0,
    bid: 0,
    avg: 0,
    updatedAt: '',
    source: 'none',
    loading: false,
    error: 'No se pudo obtener la tasa Binance P2P en línea. Usando tasa de respaldo.',
  };
}
