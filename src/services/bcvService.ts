const K_BCV = 'CATALOGO_BCV_RATE_V1';
const K_BCV_NEXT = 'CATALOGO_BCV_NEXT_RATE_V1';

export interface VenezuelaTodayInfo {
  dateStr: string;
  dayOfWeek: number;
  isWeekend: boolean;
  isFriday: boolean;
}

export interface BcvHistoryEntry {
  fecha: string;
  tasa: number;
}

export type BcvSource = 'dolarapi' | 'er-api' | 'history' | 'cache' | 'none';

export interface BcvRateState {
  rate: number;
  date: string;
  updatedAt: string;
  checkedDate: string;
  source: BcvSource;
  nextRate: number;
  nextDate: string;
  nextCheckedAt: string;
  loading: boolean;
  error: string | null;
}

interface StoredBcvCache {
  tasa: number;
  fecha: string;
  actualizadoEl?: string;
  checkedDate?: string;
  source?: BcvSource;
}

interface StoredNextBcvCache {
  usdRate: number;
  usdDate: string;
  checkedDate: string;
  checkedAt: string;
}

export function getVenezuelaTodayInfo(nowDate: Date = new Date()): VenezuelaTodayInfo {
  let dateStr = '';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Caracas',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(nowDate);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) dateStr = `${y}-${m}-${d}`;
  } catch {
    // Fallback to UTC-4
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const veMs = nowDate.getTime() - 4 * 60 * 60 * 1000;
    dateStr = new Date(veMs).toISOString().slice(0, 10);
  }

  const dayOfWeek = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
  return {
    dateStr,
    dayOfWeek,
    isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    isFriday: dayOfWeek === 5,
  };
}

export function formatBs(amount: number): string {
  return (
    'Bs. ' +
    Number(amount || 0).toLocaleString('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function formatShortEsDate(yyyyMmDd: string): string {
  const s = String(yyyyMmDd || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const dt = new Date(`${s}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return '';
  const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const dow = days[dt.getUTCDay()] || '';
  const [, m, d] = s.split('-');
  return `${dow} ${d}/${m}`;
}

export function formatBcvUpdatedTime(isoOrDate: string): string {
  if (!isoOrDate) return '';
  try {
    const raw = String(isoOrDate).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const [y, m, day] = raw.split('-');
      return `Fecha: ${day}/${m}/${y}`;
    }
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    if (d.getHours() === 0 && d.getMinutes() === 0) {
      const dia = String(d.getDate()).padStart(2, '0');
      const mes = String(d.getMonth() + 1).padStart(2, '0');
      return `Fecha: ${dia}/${mes}/${d.getFullYear()}`;
    }
    const hoy = new Date();
    const esHoy =
      d.getFullYear() === hoy.getFullYear() &&
      d.getMonth() === hoy.getMonth() &&
      d.getDate() === hoy.getDate();
    const hora = d.toLocaleTimeString('es-VE', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    if (esHoy) return `Act. ${hora}`;
    const dia = String(d.getDate()).padStart(2, '0');
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    return `Act. ${dia}/${mes} ${hora}`;
  } catch {
    return '';
  }
}

export function resolveBcvRatesFromHistory(
  entries: unknown,
  todayVeStr?: string
): { active: BcvHistoryEntry | null; next: BcvHistoryEntry | null } {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { active: null, next: null };
  }
  const today = String(todayVeStr || getVenezuelaTodayInfo().dateStr).slice(0, 10);
  const clean: BcvHistoryEntry[] = [];

  for (const item of entries) {
    if (!item || typeof item !== 'object') continue;
    const record = item as { fecha?: unknown; promedio?: unknown };
    const fecha = String(record.fecha || '').slice(0, 10);
    const tasa = Number.parseFloat(String(record.promedio ?? ''));
    if (/^\d{4}-\d{2}-\d{2}$/.test(fecha) && !Number.isNaN(tasa) && tasa > 0) {
      clean.push({ fecha, tasa: Number(tasa.toFixed(4)) });
    }
  }

  if (clean.length === 0) return { active: null, next: null };
  clean.sort((x, y) => x.fecha.localeCompare(y.fecha));

  let active: BcvHistoryEntry | null = null;
  let next: BcvHistoryEntry | null = null;
  for (const entry of clean) {
    if (entry.fecha <= today) {
      active = entry;
    } else if (!next) {
      next = entry;
      break;
    }
  }

  return { active, next };
}

export function hasActiveNextBcvRate(nextRate: number, nextDate: string): boolean {
  const todayVe = getVenezuelaTodayInfo().dateStr;
  return nextRate > 0 && Boolean(nextDate) && nextDate > todayVe;
}

function readStoredBcv(): StoredBcvCache | null {
  try {
    const raw = localStorage.getItem(K_BCV);
    if (!raw) return null;
    return JSON.parse(raw) as StoredBcvCache;
  } catch {
    return null;
  }
}

function saveStoredBcv(
  tasa: number,
  fecha: string,
  actualizadoEl: string,
  source: BcvSource
): void {
  const checkedDate = getVenezuelaTodayInfo().dateStr;
  try {
    const payload: StoredBcvCache = {
      tasa: Number(tasa.toFixed(4)),
      fecha: String(fecha || '').slice(0, 10),
      actualizadoEl,
      checkedDate,
      source,
    };
    localStorage.setItem(K_BCV, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function readStoredNextBcv(): StoredNextBcvCache | null {
  try {
    const raw = localStorage.getItem(K_BCV_NEXT);
    if (!raw) return null;
    return JSON.parse(raw) as StoredNextBcvCache;
  } catch {
    return null;
  }
}

export function readCachedBcvState(): BcvRateState {
  const cached = readStoredBcv();
  const cachedNext = readStoredNextBcv();
  const todayVe = getVenezuelaTodayInfo().dateStr;
  const validNext =
    cachedNext && cachedNext.usdRate > 0 && cachedNext.usdDate > todayVe
      ? cachedNext
      : null;

  return {
    rate: cached && cached.tasa > 0 ? cached.tasa : 0,
    date: cached?.fecha ?? '',
    updatedAt: cached?.actualizadoEl ?? '',
    checkedDate: cached?.checkedDate ?? '',
    source: cached && cached.tasa > 0 ? cached.source ?? 'cache' : 'none',
    nextRate: validNext?.usdRate ?? 0,
    nextDate: validNext?.usdDate ?? '',
    nextCheckedAt: cachedNext?.checkedAt ?? '',
    loading: false,
    error: null,
  };
}

export async function fetchTasaBCV(force = false): Promise<{
  rate: number;
  date: string;
  updatedAt: string;
  checkedDate: string;
  source: BcvSource;
}> {
  const cached = readStoredBcv();
  const veInfo = getVenezuelaTodayInfo();
  const hoy = veInfo.dateStr;
  const cacheValidToday =
    cached &&
    cached.tasa > 0 &&
    (cached.fecha === hoy || (veInfo.isWeekend && cached.checkedDate === hoy));

  if (!force && cacheValidToday && cached) {
    return {
      rate: cached.tasa,
      date: cached.fecha,
      updatedAt: cached.actualizadoEl || '',
      checkedDate: cached.checkedDate || hoy,
      source: cached.source || 'cache',
    };
  }

  // 1. Fuente primaria: DolarApi Venezuela (Oficial BCV con soporte CORS)
  try {
    const res = await fetch('https://ve.dolarapi.com/v1/dolares/oficial', {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as {
        promedio?: unknown;
        fechaActualizacion?: string;
      };
      const tasa = Number.parseFloat(String(data.promedio ?? ''));
      if (tasa > 0) {
        const cleanRate = Number(tasa.toFixed(4));
        const cleanDate = (data.fechaActualizacion || hoy).slice(0, 10);
        const nowIso = new Date().toISOString();
        saveStoredBcv(cleanRate, cleanDate, nowIso, 'dolarapi');
        return {
          rate: cleanRate,
          date: cleanDate,
          updatedAt: nowIso,
          checkedDate: hoy,
          source: 'dolarapi',
        };
      }
    }
  } catch (err) {
    console.warn('Fallo fuente primaria BCV, intentando respaldo...', err);
  }

  // 2. Respaldo secundario automático
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { rates?: { VES?: unknown } };
      const tasa = Number.parseFloat(String(data.rates?.VES ?? ''));
      if (tasa > 0) {
        const cleanRate = Number(tasa.toFixed(4));
        const nowIso = new Date().toISOString();
        saveStoredBcv(cleanRate, hoy, nowIso, 'er-api');
        return {
          rate: cleanRate,
          date: hoy,
          updatedAt: nowIso,
          checkedDate: hoy,
          source: 'er-api',
        };
      }
    }
  } catch (err) {
    console.warn('Fallo fuente de respaldo BCV:', err);
  }

  // 3. Fallback a última tasa conocida en caché
  if (cached && cached.tasa > 0) {
    return {
      rate: cached.tasa,
      date: cached.fecha,
      updatedAt: cached.actualizadoEl || '',
      checkedDate: cached.checkedDate || '',
      source: 'cache',
    };
  }

  return {
    rate: 0,
    date: '',
    updatedAt: '',
    checkedDate: '',
    source: 'none',
  };
}

export async function fetchProximaTasaBCV(force = false): Promise<{
  nextRate: number;
  nextDate: string;
  nextCheckedAt: string;
  historyActive: BcvHistoryEntry | null;
}> {
  const veInfo = getVenezuelaTodayInfo();
  const todayVe = veInfo.dateStr;
  const cached = readStoredNextBcv();

  if (!force && cached && cached.checkedDate === todayVe && cached.checkedAt) {
    const ageMs = Date.now() - new Date(cached.checkedAt).getTime();
    if (
      !Number.isNaN(ageMs) &&
      ageMs >= 0 &&
      ageMs < 2 * 60 * 60 * 1000 &&
      (!cached.usdDate || cached.usdDate > todayVe)
    ) {
      return {
        nextRate: Number(cached.usdRate || 0),
        nextDate: String(cached.usdDate || ''),
        nextCheckedAt: cached.checkedAt,
        historyActive: null,
      };
    }
  }

  let nextRate = 0;
  let nextDate = '';
  let historyActive: BcvHistoryEntry | null = null;
  let nextCheckedAt = cached?.checkedAt || '';

  try {
    const res = await fetch('https://ve.dolarapi.com/v1/historicos/dolares/oficial', {
      cache: 'no-store',
    });
    if (res.ok) {
      const usdData = (await res.json()) as unknown;
      const resolved = resolveBcvRatesFromHistory(usdData, todayVe);
      if (resolved.next) {
        nextRate = resolved.next.tasa;
        nextDate = resolved.next.fecha;
      }
      historyActive = resolved.active;
      nextCheckedAt = new Date().toISOString();

      try {
        const payload: StoredNextBcvCache = {
          usdRate: nextRate,
          usdDate: nextDate,
          checkedDate: todayVe,
          checkedAt: nextCheckedAt,
        };
        localStorage.setItem(K_BCV_NEXT, JSON.stringify(payload));
      } catch {
        // Ignore storage error
      }
    }
  } catch (err) {
    console.warn('No se pudo consultar histórico BCV para próxima tasa:', err);
  }

  return { nextRate, nextDate, nextCheckedAt, historyActive };
}

export async function syncBcvRates(force = false): Promise<BcvRateState> {
  const [currentRes, nextRes] = await Promise.all([
    fetchTasaBCV(force),
    fetchProximaTasaBCV(force),
  ]);

  let rate = currentRes.rate;
  let date = currentRes.date;
  let updatedAt = currentRes.updatedAt;
  let source = currentRes.source;

  if (rate <= 0 && nextRes.historyActive) {
    rate = nextRes.historyActive.tasa;
    date = nextRes.historyActive.fecha;
    updatedAt = new Date().toISOString();
    source = 'history';
    saveStoredBcv(rate, date, updatedAt, 'history');
  }

  return {
    rate,
    date,
    updatedAt,
    checkedDate: currentRes.checkedDate || getVenezuelaTodayInfo().dateStr,
    source,
    nextRate: nextRes.nextRate,
    nextDate: nextRes.nextDate,
    nextCheckedAt: nextRes.nextCheckedAt,
    loading: false,
    error:
      rate <= 0
        ? 'No se pudo obtener la tasa BCV en línea. Usando tasa de respaldo.'
        : null,
  };
}
