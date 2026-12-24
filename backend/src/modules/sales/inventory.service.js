import { Inventory, StockMovement } from '../../models/index.js';
import { DomainError } from '../../shared/errors.js';

const mv = (type, product, qty, ref, by, session, note) => StockMovement.create([{ type, product, qty, ref, by, note }], { session });

/** Atomic conditional update: concurrent checkouts can never oversell (available = onHand - reserved >= qty). */
export async function reserve(items, ref, session) {
  for (const { product, qty } of items) {
    const r = await Inventory.updateOne({ product, $expr: { $gte: [{ $subtract: ['$onHand', '$reserved'] }, qty] } }, { $inc: { reserved: qty } }, { session });
    if (r.modifiedCount !== 1) throw new DomainError('INSUFFICIENT_STOCK', 'Not enough stock', { details: { product } });
    await mv('reserve', product, qty, ref, null, session);
  }
}
export async function release(items, ref, session) {
  for (const { product, qty } of items) {
    const r = await Inventory.updateOne({ product, reserved: { $gte: qty } }, { $inc: { reserved: -qty } }, { session });
    if (r.modifiedCount !== 1) throw new DomainError('INVALID_RELEASE', 'Reservation mismatch', { details: { product } });
    await mv('release', product, qty, ref, null, session);
  }
}
export async function commit(items, ref, session) {
  for (const { product, qty } of items) {
    const r = await Inventory.updateOne({ product, reserved: { $gte: qty }, onHand: { $gte: qty } }, { $inc: { reserved: -qty, onHand: -qty } }, { session });
    if (r.modifiedCount !== 1) throw new DomainError('INVALID_COMMIT', 'Commit mismatch', { details: { product } });
    await mv('commit', product, qty, ref, null, session);
  }
}
export async function receive(product, qty, by, note) {
  if (!Number.isInteger(qty) || qty <= 0) throw new DomainError('INVALID_QTY', 'qty must be positive integer');
  const inv = await Inventory.findOneAndUpdate({ product }, { $inc: { onHand: qty } }, { new: true });
  if (!inv) throw new DomainError('NOT_FOUND', 'Inventory row missing', { status: 404 });
  await StockMovement.create({ type: 'receive', product, qty, by, note }); return inv;
}
/** Stocktake correction: sets absolute onHand, but never below what's already reserved. Reason mandatory. */
export async function adjust(product, newOnHand, by, note) {
  if (!note?.trim()) throw new DomainError('NOTE_REQUIRED', 'Adjustment requires a reason');
  const inv = await Inventory.findOneAndUpdate({ product, reserved: { $lte: newOnHand } }, { onHand: newOnHand }, { new: true });
  if (!inv) throw new DomainError('ADJUST_BELOW_RESERVED', 'New on-hand is below reserved quantity');
  await StockMovement.create({ type: 'adjust', product, qty: newOnHand, by, note }); return inv;
}
