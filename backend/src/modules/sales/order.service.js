import mongoose from 'mongoose';
import { Cart, Product, Order, QuoteRequest, Counter, Promotion, PromotionUsage } from '../../models/index.js';
import { DomainError, notFound } from '../../shared/errors.js';
import { priceCart, computeTotals } from '../../domain/cart.js';
import { evaluatePromotion } from '../../domain/promotion.js';
import { assertTransition, stockEffect, ORDER_STATUS as S } from '../../domain/orderStateMachine.js';
import * as inventory from './inventory.service.js';
import { env } from '../../config/env.js';
import { getNotifier } from '../auth/notifier.js';

const withTx = async (fn) => { const s = await mongoose.startSession(); try { let r; await s.withTransaction(async () => { r = await fn(s); }); return r; } finally { await s.endSession(); } };
const nextCode = async (prefix) => {
  const ym = new Date().toISOString().slice(0, 7).replace('-', '');
  const c = await Counter.findOneAndUpdate({ _id: `${prefix}-${ym}` }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  return `${prefix}${ym}-${String(c.seq).padStart(5, '0')}`;
};

/** Cart is repriced from DB on every read: price/stock changes are never trusted from the client. */
export async function viewCart(ownerFilter, viewer) {
  const cart = await Cart.findOne(ownerFilter).lean();
  return { cartId: cart?._id ?? null, ...await priceItems(cart?.items ?? [], viewer) };
}

async function priceItems(items, viewer, session = null) {
  const products = await Product.find({ _id: { $in: items.map(i => i.product) } }).session(session).lean();
  const byId = new Map(products.map(p => [String(p._id), p]));
  // Keep deleted products visible as rejected lines so the buyer can remove them.
  return priceCart(items.map(i => ({
    product: byId.get(String(i.product)) ?? { _id: i.product, status: 'deleted' },
    qty: i.qty,
  })), viewer);
}

export async function setCartItem(ownerFilter, ownerFields, productId, qty) {
  if (qty === 0) {
    return Cart.findOneAndUpdate(ownerFilter, { $pull: { items: { product: productId } } }, { new: true });
  }
  const p = await Product.findOne({ _id: productId, status: 'published' }); if (!p) throw notFound('Product');
  const ttl = ownerFields.guestId ? { expiresAt: new Date(Date.now() + 30 * 864e5) } : {};
  const cart = (await Cart.findOne(ownerFilter)) ?? new Cart({ ...ownerFields, ...ttl });
  cart.items = cart.items.filter((i) => String(i.product) !== String(productId));
  if (qty > 0) cart.items.push({ product: productId, qty });
  await cart.save(); return cart;
}

export async function checkout({ ownerFilter, cartId, viewer, userId, contact, shippingAddress, paymentMethod, promoCode, note }) {
  return withTx(async (session) => {
    // Claim one cart per transaction. A failed order rolls back the deletion.
    const filter = cartId ? { ...ownerFilter, _id: cartId } : ownerFilter;
    const cart = await Cart.findOneAndDelete(filter, { session }).lean();
    if (!cart && cartId) throw new DomainError('CART_CHANGED', 'Cart changed or already checked out', { status: 409 });
    if (!cart?.items.length) throw new DomainError('CART_EMPTY', 'Cart is empty');
    const priced = await priceItems(cart.items, viewer, session);
    if (priced.rejected.length) throw new DomainError('CART_HAS_UNBUYABLE_ITEMS', 'Some items must be requested by quotation or are unavailable', { details: priced.rejected });
    let discount = 0, promo = null;
    if (promoCode) {
      promo = await Promotion.findOne({ code: promoCode.toUpperCase() }).session(session);
      const used = userId ? await PromotionUsage.countDocuments({ promotion: promo?._id, user: userId }).session(session) : 0;
      const ev = evaluatePromotion(promo, { lines: priced.lines, userUsageCount: used });
      if (!ev.valid) throw new DomainError(ev.reason, 'Promotion not applicable');
      // atomic usage-limit guard (race-safe)
      const g = await Promotion.updateOne({ _id: promo._id, $or: [{ usageLimit: null }, { usageLimit: { $exists: false } }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }] }, { $inc: { usedCount: 1 } }, { session });
      if (g.modifiedCount !== 1) throw new DomainError('PROMO_USAGE_LIMIT', 'Promotion exhausted');
      discount = ev.discount;
    }
    const order = await createReservedOrder(session, priced, {
      userId, contact, shippingAddress, paymentMethod, note, promoCode: promo?.code, discount,
    });
    if (promo) await PromotionUsage.create([{ promotion: promo._id, user: userId, email: contact.email, order: order._id }], { session });
    return order;
  }).then(notifyOrder);
}

async function createReservedOrder(session, priced, { userId, contact, shippingAddress, paymentMethod, note, promoCode, discount = 0, quoteCode, by }) {
  const items = priced.lines.map((l) => ({ product: l.productId, qty: l.qty }));
  await inventory.reserve(items, { kind: 'checkout' }, session);
  const totals = computeTotals({ subtotal: priced.subtotal, discount, shippingFee: 0 }); // shipping set by staff: Q4
  const [order] = await Order.create([{
    code: await nextCode('DH'), user: userId, contact, shippingAddress, paymentMethod, note, quoteCode, promoCode, ...totals,
    items: priced.lines.map((l) => ({ product: l.productId, sku: l.sku, name: l.name, qty: l.qty, unitPrice: l.unitPrice, lineTotal: l.lineTotal })),
    statusHistory: [{ from: null, by, to: S.PENDING, at: new Date() }], reservationExpiresAt: new Date(Date.now() + env.reservationTtlMin * 60000),
  }], { session });
  return order;
}

async function notifyOrder(order) {
  const n = getNotifier(), d = { code: order.code, total: order.total, contact: order.contact };
  await Promise.all([n.trySend('order-created', order.contact?.email, d), n.trySend('order-staff', env.staffEmail, d)]);
  return order;
}

export function convertQuote(id, { revision, shippingAddress, paymentMethod }, by) {
  return withTx(async session => {
    const quote = await QuoteRequest.findOneAndUpdate(
      { _id: id, status: 'quoted', revision, orderCode: { $exists: false } },
      { $set: { status: 'won' }, $inc: { revision: 1 } }, { session, new: true });
    if (!quote) throw new DomainError('QUOTE_CHANGED', 'Báo giá đã thay đổi hoặc đã chốt', { status: 409 });
    const ids = [...new Set(quote.items.map(i => String(i.product)))];
    const count = await Product.countDocuments({ _id: { $in: ids }, status: 'published' }).session(session);
    if (!ids.length || count !== ids.length) throw new DomainError('INVALID_ITEMS', 'Sản phẩm không còn bán');
    const lines = quote.items.map(({ product, sku, name, qty, unitPrice }) => {
      if (!Number.isSafeInteger(unitPrice) || unitPrice <= 0) throw new DomainError('INVALID_PRICE', 'Cần lưu đơn giá');
      return { productId: product, sku, name, qty, unitPrice, lineTotal: qty * unitPrice };
    });
    const subtotal = lines.reduce((sum, i) => sum + i.lineTotal, 0);
    if (!Number.isSafeInteger(subtotal)) throw new DomainError('INVALID_TOTAL', 'Tổng tiền quá lớn');
    const order = await createReservedOrder(session, { lines, subtotal }, {
      userId: quote.user, contact: quote.contact.toObject(), shippingAddress, paymentMethod, by, quoteCode: quote.code,
    });
    quote.orderCode = order.code;
    quote.notes.push({ by, text: 'Tạo đơn ' + order.code, at: new Date() });
    await quote.save({ session });
    return order;
  }).then(notifyOrder);
}

export function changeStatus(orderId, to, options) {
  return transition(orderId, to, options);
}

const expired = now => ({
  status: S.PENDING, paymentMethod: { $ne: 'cod' }, paymentStatus: 'unpaid',
  reservationExpiresAt: { $lt: now },
});

async function transition(orderId, to, { by, note, shippingFee }, conditions = null) {
  return withTx(async (session) => {
    const o = await Order.findOne({ _id: orderId, ...conditions }).session(session);
    if (!o && conditions) return null;
    if (!o) throw notFound('Order');
    assertTransition(o.status, to);
    const items = o.items.map((i) => ({ product: i.product, qty: i.qty }));
    const effect = stockEffect(o.status, to);
    if (effect === 'release') await inventory.release(items, { kind: 'order', id: String(o._id) }, session);
    if (effect === 'commit') await inventory.commit(items, { kind: 'order', id: String(o._id) }, session);
    if (to === S.CANCELLED && o.promoCode) await Promotion.updateOne({ code: o.promoCode }, { $inc: { usedCount: -1 } }, { session }); // usage returned (policy Q6)
    if (to === S.CANCELLED) await PromotionUsage.deleteOne({ order: o._id }, { session });
    if (shippingFee != null && o.status === S.PENDING) Object.assign(o, computeTotals({ subtotal: o.subtotal, discount: o.discount, shippingFee })); // editable only before confirmation
    o.statusHistory.push({ from: o.status, to, by, note, at: new Date() }); o.status = to;
    if (to !== S.PENDING) o.reservationExpiresAt = undefined;
    await o.save({ session }); return o;
  });
}

/** Run periodically (cron/worker): cancels unconfirmed orders whose reservation expired -> releases stock. */
export async function expireStaleReservations(now = new Date()) {
  const conditions = expired(now);
  const stale = await Order.find(conditions).select('_id').lean();
  let cancelled = 0;
  const failures = [];
  for (const { _id } of stale) {
    try {
      // Recheck eligibility on every transaction retry, including after staff updates.
      if (await transition(_id, S.CANCELLED, { note: 'reservation expired' }, conditions)) cancelled++;
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length) throw new AggregateError(failures, 'Failed to expire reservations');
  return cancelled;
}

/** After login: fold the anonymous cart (cookie gid) into the user's cart, summing quantities (cap 9999), then drop it. */
export async function mergeGuestCart(userId, guestId) {
  const guest = await Cart.findOne({ guestId }); if (!guest) return;
  const mine = (await Cart.findOne({ user: userId })) ?? new Cart({ user: userId });
  for (const gi of guest.items) {
    const ex = mine.items.find((i) => String(i.product) === String(gi.product));
    if (ex) ex.qty = Math.min(9999, ex.qty + gi.qty); else mine.items.push({ product: gi.product, qty: gi.qty });
  }
  await mine.save(); await Cart.deleteOne({ _id: guest._id });
}
