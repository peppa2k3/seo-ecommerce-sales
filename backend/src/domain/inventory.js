import { DomainError } from '../shared/errors.js';

const qtyOk = (q) => { if (!Number.isInteger(q) || q <= 0) throw new DomainError('INVALID_QTY', 'Quantity must be a positive integer'); return q; };
export const availableQty = (i) => Math.max(0, i.onHand - i.reserved);

/** Pure state transitions; the DB layer mirrors them with atomic conditional updates. */
export function reserve(i, q) {
  qtyOk(q);
  if (availableQty(i) < q) throw new DomainError('INSUFFICIENT_STOCK', 'Not enough stock', { details: { available: availableQty(i), requested: q } });
  return { ...i, reserved: i.reserved + q };
}
export function release(i, q) {
  qtyOk(q);
  if (i.reserved < q) throw new DomainError('INVALID_RELEASE', 'Cannot release more than reserved');
  return { ...i, reserved: i.reserved - q };
}
/** Goods physically leave: consumes reservation AND on-hand. */
export function commit(i, q) {
  qtyOk(q);
  if (i.reserved < q || i.onHand < q) throw new DomainError('INVALID_COMMIT', 'Commit exceeds reserved/on-hand');
  return { ...i, reserved: i.reserved - q, onHand: i.onHand - q };
}
export function receive(i, q) { qtyOk(q); return { ...i, onHand: i.onHand + q }; }

/** Public stock label. Untracked products never claim availability. */
export function stockStatus(i, { tracked = true } = {}) {
  if (!tracked || !i) return 'contact';
  const a = availableQty(i);
  if (a <= 0) return 'out_of_stock';
  return a <= (i.lowStockThreshold ?? 0) ? 'low_stock' : 'in_stock';
}
