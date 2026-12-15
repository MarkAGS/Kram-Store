import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { resolveCoverUrl } from '../data/defaultSettings';
import { db, isFirebaseConfigured } from '../lib/firebase';
import {
  CartItem,
  OrderItem,
  OrderStatus,
  Platform,
  RateMode,
  StoreOrder,
  StoreSettings,
} from '../types/catalog';
import { calculateCartSummary } from '../utils/formatters';

const LOCAL_ORDERS_KEY = 'catalogo_orders_v1';
const LOCAL_ORDERS_EVENT = 'catalogo:local-orders-updated';
const CUSTOMER_RECENT_ORDERS_KEY = 'catalogo_my_orders_v1';
const MAX_CUSTOMER_ORDERS = 20;

const VALID_STATUSES: OrderStatus[] = [
  'pendiente',
  'confirmada',
  'completada',
  'cancelada',
];
const VALID_RATE_MODES: RateMode[] = ['bcv-auto', 'binance-p2p', 'manual'];
const VALID_PLATFORMS: Platform[] = [
  'xbox',
  'playstation',
  'nintendo',
  'pc',
  'giftcard',
];

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateOrderCode(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return `KS-${yy}${mm}${dd}-${suffix}`;
}

function normalizeStatus(value: unknown): OrderStatus {
  if (typeof value === 'string' && VALID_STATUSES.includes(value as OrderStatus)) {
    return value as OrderStatus;
  }
  return 'pendiente';
}

function normalizeRateMode(value: unknown): RateMode {
  if (typeof value === 'string' && VALID_RATE_MODES.includes(value as RateMode)) {
    return value as RateMode;
  }
  return 'bcv-auto';
}

function normalizePlatform(value: unknown): Platform {
  if (typeof value === 'string' && VALID_PLATFORMS.includes(value as Platform)) {
    return value as Platform;
  }
  return 'xbox';
}

function normalizeOrderItems(raw: unknown): OrderItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((entry) => {
    const obj = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const qty = Math.max(1, Math.round(Number(obj.quantity) || 1));
    const unitPriceUsd = Number(obj.unitPriceUsd) || 0;
    const subtotalUsd =
      Number.isFinite(Number(obj.subtotalUsd)) && Number(obj.subtotalUsd) >= 0
        ? Number(obj.subtotalUsd)
        : Number((unitPriceUsd * qty).toFixed(2));
    return {
      gameId: typeof obj.gameId === 'string' ? obj.gameId : '',
      name: typeof obj.name === 'string' ? obj.name : 'Juego Xbox',
      coverUrl: resolveCoverUrl(obj.coverUrl),
      platform: normalizePlatform(obj.platform),
      quantity: qty,
      unitPriceUsd,
      subtotalUsd,
      includesGiftGame: Boolean(obj.includesGiftGame),
    };
  });
}

function normalizeOrder(id: string, raw: Record<string, unknown>): StoreOrder {
  const orderCode =
    typeof raw.orderCode === 'string' && raw.orderCode.trim() ? raw.orderCode.trim() : id;
  return {
    orderCode,
    status: normalizeStatus(raw.status),
    customerName: typeof raw.customerName === 'string' ? raw.customerName : '',
    customerNote: typeof raw.customerNote === 'string' ? raw.customerNote : '',
    items: normalizeOrderItems(raw.items),
    subtotalUsd: Number(raw.subtotalUsd) || 0,
    discountPct: Number(raw.discountPct) || 0,
    discountUsd: Number(raw.discountUsd) || 0,
    totalUsd: Number(raw.totalUsd) || 0,
    totalLocal: Number(raw.totalLocal) || 0,
    localCurrencyCode:
      typeof raw.localCurrencyCode === 'string' && raw.localCurrencyCode.trim()
        ? raw.localCurrencyCode
        : 'VES',
    exchangeRate: Number(raw.exchangeRate) > 0 ? Number(raw.exchangeRate) : 1,
    rateMode: normalizeRateMode(raw.rateMode),
    deliveryMethod:
      typeof raw.deliveryMethod === 'string' ? raw.deliveryMethod : 'Giftcard / Recarga',
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

function readLocalOrders(): StoreOrder[] {
  try {
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) =>
        normalizeOrder(
          String((item as Record<string, unknown>).orderCode ?? ''),
          item as Record<string, unknown>
        )
      )
      .filter((o) => Boolean(o.orderCode))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

function writeLocalOrders(orders: StoreOrder[]): void {
  localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(orders));
  window.dispatchEvent(new CustomEvent(LOCAL_ORDERS_EVENT));
}

export function readCustomerRecentOrders(): StoreOrder[] {
  try {
    const raw = localStorage.getItem(CUSTOMER_RECENT_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) =>
        normalizeOrder(
          String((item as Record<string, unknown>).orderCode ?? ''),
          item as Record<string, unknown>
        )
      )
      .filter((o) => Boolean(o.orderCode))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

function saveCustomerRecentOrder(order: StoreOrder): void {
  try {
    const existing = readCustomerRecentOrders().filter(
      (o) => o.orderCode !== order.orderCode
    );
    const updated = [order, ...existing].slice(0, MAX_CUSTOMER_ORDERS);
    localStorage.setItem(CUSTOMER_RECENT_ORDERS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export async function createStoreOrder(input: {
  items: CartItem[];
  settings: StoreSettings;
  customerName?: string;
  customerNote?: string;
}): Promise<StoreOrder> {
  const { items, settings, customerName = '', customerNote = '' } = input;
  if (items.length === 0) {
    throw new Error('Tu carrito está vacío.');
  }

  const summary = calculateCartSummary(items, settings);
  if (summary.belowMinOrder) {
    throw new Error(
      `Este pedido requiere alcanzar el consumo mínimo de $${summary.minOrderUsd.toFixed(2)} USD.`
    );
  }

  const now = Date.now();
  const orderCode = generateOrderCode();
  const orderItems: OrderItem[] = items.slice(0, 30).map((item) => ({
    gameId: item.game.id,
    name: item.game.name.trim().slice(0, 150),
    coverUrl: item.game.coverUrl.startsWith('data:')
      ? ''
      : item.game.coverUrl.trim().slice(0, 500),
    platform: item.game.platform,
    quantity: Math.max(1, Math.round(item.quantity)),
    unitPriceUsd: Number(item.game.priceUsd.toFixed(2)),
    subtotalUsd: Number((item.game.priceUsd * item.quantity).toFixed(2)),
    includesGiftGame: Boolean(item.includesGiftGame),
  }));

  const payload: StoreOrder = {
    orderCode,
    status: 'pendiente',
    customerName: customerName.trim().slice(0, 60),
    customerNote: customerNote.trim().slice(0, 300),
    items: orderItems,
    subtotalUsd: summary.subtotalUsd,
    discountPct: summary.discountPct,
    discountUsd: summary.discountUsd,
    totalUsd: summary.totalUsd,
    totalLocal: Number(summary.totalLocal.toFixed(2)),
    localCurrencyCode: settings.localCurrencyCode.trim().toUpperCase() || 'VES',
    exchangeRate: settings.exchangeRate > 0 ? Number(settings.exchangeRate) : 1,
    rateMode: settings.rateMode,
    deliveryMethod: (settings.defaultDeliveryMethod || 'Giftcard / Recarga').trim().slice(0, 80),
    createdAt: now,
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'orders', orderCode), payload);
  } else {
    const existing = readLocalOrders();
    writeLocalOrders([payload, ...existing]);
  }

  saveCustomerRecentOrder(payload);
  return payload;
}

export async function getOrderByCode(rawCode: string): Promise<StoreOrder | null> {
  const cleanCode = rawCode.trim().replace(/^#/, '').toUpperCase();
  if (!cleanCode || cleanCode.length < 6) return null;

  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'orders', cleanCode));
      if (snap.exists()) {
        const order = normalizeOrder(snap.id, snap.data() as Record<string, unknown>);
        saveCustomerRecentOrder(order);
        return order;
      }
    } catch {
      // Fallback to local customer history
    }
  } else {
    const localMatch = readLocalOrders().find(
      (o) => o.orderCode.toUpperCase() === cleanCode
    );
    if (localMatch) return localMatch;
  }

  return (
    readCustomerRecentOrders().find((o) => o.orderCode.toUpperCase() === cleanCode) ?? null
  );
}

export async function refreshCustomerOrders(): Promise<StoreOrder[]> {
  const recent = readCustomerRecentOrders();
  if (recent.length === 0) return [];

  if (!isFirebaseConfigured || !db) {
    const localAll = readLocalOrders();
    const map = new Map(localAll.map((o) => [o.orderCode, o]));
    return recent.map((o) => map.get(o.orderCode) ?? o);
  }

  const firestoreDb = db;
  const refreshed = await Promise.all(
    recent.slice(0, 10).map(async (entry) => {
      try {
        const snap = await getDoc(doc(firestoreDb, 'orders', entry.orderCode));
        if (snap.exists()) {
          const fresh = normalizeOrder(snap.id, snap.data() as Record<string, unknown>);
          saveCustomerRecentOrder(fresh);
          return fresh;
        }
      } catch {
        // Keep local snapshot if offline
      }
      return entry;
    })
  );

  return [...refreshed, ...recent.slice(10)].sort((a, b) => b.createdAt - a.createdAt);
}

export function subscribeOrders(
  onChange: (orders: StoreOrder[]) => void,
  onError?: (error: Error) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const orders = snapshot.docs.map((docSnap) =>
          normalizeOrder(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
        onChange(orders);
      },
      (err) => {
        onError?.(err);
      }
    );
  }

  onChange(readLocalOrders());

  const handleLocalChange = () => onChange(readLocalOrders());
  const handleStorage = (event: StorageEvent) => {
    if (event.key === LOCAL_ORDERS_KEY) {
      onChange(readLocalOrders());
    }
  };

  window.addEventListener(LOCAL_ORDERS_EVENT, handleLocalChange);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(LOCAL_ORDERS_EVENT, handleLocalChange);
    window.removeEventListener('storage', handleStorage);
  };
}

export async function updateOrderStatus(
  orderCode: string,
  status: OrderStatus
): Promise<void> {
  const now = Date.now();
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'orders', orderCode), {
      status,
      updatedAt: now,
    });
    return;
  }

  const updated = readLocalOrders().map((o) =>
    o.orderCode === orderCode ? { ...o, status, updatedAt: now } : o
  );
  writeLocalOrders(updated);
}

export async function deleteOrder(orderCode: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'orders', orderCode));
    return;
  }

  writeLocalOrders(readLocalOrders().filter((o) => o.orderCode !== orderCode));
}
