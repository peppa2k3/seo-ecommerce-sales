import { DomainError } from '../shared/errors.js';
import { resolvePrice } from './pricing.js';

export const MAX_LINE_QTY = 9999;

/**
 * Server-side pricing: client never sends prices. Lines that cannot be bought online
 * (quote / login_required / unpublished) are returned in `rejected`, never silently priced.
 * @param items [{product, qty}]   @param customer {tier}|null
 */
export function priceCart(items, customer = null) {
  const lines = [], rejected = [];
  for (const { product, qty } of items) {
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_LINE_QTY) throw new DomainError('INVALID_QTY', 'Invalid quantity');
    if (product.status !== 'published') { rejected.push({ productId: product._id, reason: 'NOT_PUBLISHED' }); continue; }
    const price = resolvePrice(product, customer);
    if (!price.canAddToCart) { rejected.push({ productId: product._id, reason: price.status === 'login_required' ? 'LOGIN_REQUIRED' : 'QUOTE_ONLY' }); continue; }
    lines.push({ productId: product._id, categoryIds: product.categories ?? [], sku: product.sku, name: product.name, qty, unitPrice: price.amount, lineTotal: price.amount * qty });
  }
  return { lines, rejected, subtotal: lines.reduce((s, l) => s + l.lineTotal, 0) };
}

/** total = subtotal - discount + shippingFee. Shipping/VAT policy: see OPEN_QUESTIONS Q4/Q5. */
export function computeTotals({ subtotal, discount = 0, shippingFee = 0 }) {
  const total = subtotal - discount + shippingFee;
  if (total < 0) throw new DomainError('INVALID_TOTAL', 'Total cannot be negative');
  return { subtotal, discount, shippingFee, total };
}
