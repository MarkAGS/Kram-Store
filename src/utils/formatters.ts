import { CartItem, PLATFORM_META, StoreSettings } from '../types/catalog';
import { formatBs } from '../services/bcvService';

export function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `$${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function calculateLocalAmount(priceUsd: number, settings: StoreSettings): number {
  const safePrice = Number.isFinite(priceUsd) ? priceUsd : 0;
  const safeRate =
    Number.isFinite(settings.exchangeRate) && settings.exchangeRate > 0
      ? settings.exchangeRate
      : 1;
  return safePrice * safeRate;
}

export function formatLocalAmount(localAmount: number, settings: StoreSettings): string {
  if (
    settings.rateMode === 'bcv-auto' ||
    settings.rateMode === 'binance-p2p' ||
    settings.localCurrencyCode.toUpperCase() === 'VES'
  ) {
    return formatBs(localAmount);
  }
  const decimals = settings.localDecimals === 0 ? 0 : 2;
  const formatted = localAmount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${settings.localCurrencySymbol} ${formatted}`;
}

export function formatLocalPrice(priceUsd: number, settings: StoreSettings): string {
  return formatLocalAmount(calculateLocalAmount(priceUsd, settings), settings);
}

export function formatExchangeRate(settings: StoreSettings): string {
  if (settings.rateMode === 'bcv-auto') {
    return `BCV del día: ${formatBs(settings.exchangeRate)}`;
  }
  if (settings.rateMode === 'binance-p2p') {
    return `Binance P2P: ${formatBs(settings.exchangeRate)}`;
  }
  const decimals = settings.localDecimals === 0 ? 0 : 2;
  const formatted = settings.exchangeRate.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `1 USD = ${settings.localCurrencySymbol} ${formatted}`;
}

export function sanitizePhoneDigits(phoneNumber: string): string {
  return phoneNumber.replace(/\D/g, '');
}

export interface CartOrderSummary {
  subtotalUsd: number;
  minOrderUsd: number;
  hasMinOrderItem: boolean;
  remainingForMinUsd: number;
  belowMinOrder: boolean;
  discountPct: number;
  discountUsd: number;
  totalUsd: number;
  totalLocal: number;
  minProgressPct: number;
}

export function calculateCartSummary(
  items: CartItem[],
  settings: StoreSettings
): CartOrderSummary {
  const subtotalUsd = Number(
    items.reduce((sum, item) => sum + item.game.priceUsd * item.quantity, 0).toFixed(2)
  );

  const tp = settings.turkeyPricing;
  const minOrderUsd =
    tp.minOrderEnabled && tp.minOrderUsd > 0 ? Number(tp.minOrderUsd.toFixed(2)) : 0;
  const hasMinOrderItem =
    minOrderUsd > 0 && items.some((item) => item.game.priceUsd < minOrderUsd);
  const remainingForMinUsd = hasMinOrderItem
    ? Math.max(0, Number((minOrderUsd - subtotalUsd).toFixed(2)))
    : 0;
  const belowMinOrder = hasMinOrderItem && remainingForMinUsd > 0;
  const minProgressPct =
    minOrderUsd > 0 ? Math.min(100, Math.round((subtotalUsd / minOrderUsd) * 100)) : 100;

  const configuredDiscountPct =
    tp.minOrderDiscountPct > 0 ? Math.min(50, tp.minOrderDiscountPct) : 0;
  const discountPct =
    hasMinOrderItem && !belowMinOrder && configuredDiscountPct > 0
      ? configuredDiscountPct
      : 0;
  const discountUsd =
    discountPct > 0 ? Number(((subtotalUsd * discountPct) / 100).toFixed(2)) : 0;
  const totalUsd = Math.max(0, Number((subtotalUsd - discountUsd).toFixed(2)));
  const totalLocal = calculateLocalAmount(totalUsd, settings);

  return {
    subtotalUsd,
    minOrderUsd,
    hasMinOrderItem,
    remainingForMinUsd,
    belowMinOrder,
    discountPct,
    discountUsd,
    totalUsd,
    totalLocal,
    minProgressPct,
  };
}

export function buildWhatsAppOrderMessage(
  items: CartItem[],
  settings: StoreSettings,
  customerNote?: string,
  options?: { orderCode?: string; customerName?: string }
): string {
  const summary = calculateCartSummary(items, settings);
  const { subtotalUsd, discountPct, discountUsd, totalUsd, totalLocal } = summary;

  const lines: string[] = [
    `Hola *${settings.storeName}*, quiero realizar el siguiente pedido:`,
  ];

  const cleanOrderCode = options?.orderCode?.trim();
  if (cleanOrderCode) {
    lines.push(`*Orden:* #${cleanOrderCode}`);
  }
  const cleanCustomerName = options?.customerName?.trim();
  if (cleanCustomerName) {
    lines.push(`*Cliente:* ${cleanCustomerName}`);
  }

  lines.push('');

  items.forEach((item, index) => {
    const platformLabel =
      PLATFORM_META[item.game.platform]?.shortLabel ?? item.game.platform.toUpperCase();
    const itemSubtotalUsd = item.game.priceUsd * item.quantity;
    const subtotalLocal = calculateLocalAmount(itemSubtotalUsd, settings);
    const giftSuffix = item.includesGiftGame ? ' (+ Juego de regalo incluido)' : '';
    lines.push(
      `${index + 1}. *${item.game.name}* (${platformLabel}) x${item.quantity} — ${formatUsd(itemSubtotalUsd)} USD (${formatLocalAmount(subtotalLocal, settings)})${giftSuffix}`
    );
  });

  lines.push('');
  if (discountUsd > 0) {
    lines.push(`*Subtotal:* ${formatUsd(subtotalUsd)} USD`);
    lines.push(
      `*Descuento consumo mínimo (-${discountPct}%):* -${formatUsd(discountUsd)} USD`
    );
  }
  lines.push(`*Total USD:* ${formatUsd(totalUsd)} USD`);
  if (settings.rateMode === 'bcv-auto') {
    const suffix = settings.showRateBadge
      ? ` (Ref. BCV del día: ${formatBs(settings.exchangeRate)})`
      : '';
    lines.push(`*Total VES:* ${formatLocalAmount(totalLocal, settings)}${suffix}`);
  } else if (settings.rateMode === 'binance-p2p') {
    const suffix = settings.showRateBadge
      ? ` (Ref. Binance P2P: ${formatBs(settings.exchangeRate)})`
      : '';
    lines.push(`*Total VES:* ${formatLocalAmount(totalLocal, settings)}${suffix}`);
  } else {
    const suffix = settings.showRateBadge
      ? ` (Tasa: ${formatExchangeRate(settings)})`
      : '';
    lines.push(
      `*Total ${settings.localCurrencyCode}:* ${formatLocalAmount(totalLocal, settings)}${suffix}`
    );
  }
  lines.push(`*Método:* ${settings.defaultDeliveryMethod || 'Giftcard / Recarga Digital'}`);

  const cleanNote = customerNote?.trim();
  if (cleanNote) {
    lines.push(`*Nota del cliente:* ${cleanNote}`);
  }

  lines.push('');
  lines.push('Quedo atento para concretar el pago. ¡Gracias!');

  return lines.join('\n');
}

export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  const digits = sanitizePhoneDigits(phoneNumber);
  const encoded = encodeURIComponent(message);
  if (!digits) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${digits}?text=${encoded}`;
}
