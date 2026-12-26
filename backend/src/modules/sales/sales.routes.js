import { customers } from './customers.js';
import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import * as orders from './order.service.js';
import * as quotes from './quote.service.js';
import { CustomerProfile, Order, Promotion, QuoteRequest, Inventory, StockMovement } from '../../models/index.js';
import * as inv from './inventory.service.js';
import { evaluatePromotion } from '../../domain/promotion.js';
import { optionalAuth, requireAuth, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler, ok, created, paging } from '../../shared/http.js';
import { notFound } from '../../shared/errors.js';
import { crudRouter } from '../../shared/crud.js';
import { audit } from '../audit.service.js';
import * as store from '../catalog/storefront.service.js';

const oid = z.string().regex(/^[a-f\d]{24}$/i);
const contact = z.object({ fullName: z.string().min(2).max(120), phone: z.string().regex(/^[0-9+\s().-]{8,20}$/), email: z.string().email().optional() });

/** Guest carts are identified by an opaque httpOnly cookie; logged-in carts by user id. */
async function owner(req, res) {
  if (req.user) {
    if (req.cookies?.gid) { await orders.mergeGuestCart(req.user.id, req.cookies.gid); res.clearCookie('gid'); }
    return { filter: { user: req.user.id }, fields: { user: req.user.id } };
  }
  let g = req.cookies?.gid;
  if (!g) { g = crypto.randomUUID(); res.cookie('gid', g, { httpOnly: true, sameSite: 'lax', maxAge: 30 * 864e5 }); }
  return { filter: { guestId: g }, fields: { guestId: g } };
}

export function publicSalesRoutes() {
  const r = Router();
  const leadLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
  r.get('/cart', optionalAuth, asyncHandler(async (req, res) => ok(res, await orders.viewCart((await owner(req, res)).filter, req.user))));
  r.put('/cart/items/:productId', optionalAuth, validate(z.object({ qty: z.number().int().min(0).max(9999) })), asyncHandler(async (req, res) => { const o = await owner(req, res); await orders.setCartItem(o.filter, o.fields, req.params.productId, req.body.qty); ok(res, await orders.viewCart(o.filter, req.user)); }));
  r.post('/cart/promo/validate', optionalAuth, validate(z.object({ code: z.string().min(2).max(40) })), asyncHandler(async (req, res) => {
    const priced = await orders.viewCart((await owner(req, res)).filter, req.user);
    const promo = await Promotion.findOne({ code: req.body.code.toUpperCase() });
    ok(res, evaluatePromotion(promo, { lines: priced.lines, userUsageCount: 0 })); // final per-user check happens inside checkout transaction
  }));
  r.post('/checkout', optionalAuth, rateLimit({ windowMs: 60 * 60 * 1000, limit: 30 }), validate(z.object({ cartId: z.string().regex(/^[a-f0-9]{24}$/i).optional(), contact, shippingAddress: z.object({ line1: z.string().min(3), ward: z.string().optional(), district: z.string().optional(), province: z.string().min(2) }), paymentMethod: z.enum(['cod', 'bank_transfer']), promoCode: z.string().optional(), note: z.string().max(500).optional() })),
    asyncHandler(async (req, res) => { const o = await owner(req, res); created(res, await orders.checkout({ ownerFilter: o.filter, viewer: req.user, userId: req.user?.id, ...req.body })); }));
  r.get('/orders/mine', requireAuth, asyncHandler(async (req, res) => ok(res, await Order.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(50).lean())));
  r.get('/orders/track', validate(z.object({ code: z.string(), phone: z.string() }), 'query'), asyncHandler(async (req, res) => { // guest order tracking: code + phone must both match
    const o = await Order.findOne({ code: req.query.code, 'contact.phone': req.query.phone }).select('code status statusHistory total items createdAt').lean(); if (!o) throw notFound('Order'); ok(res, o);
  }));
  r.get('/wishlist', requireAuth, asyncHandler(async (req, res) => ok(res, await store.getWishlist(req.user.id, req.user))));
  r.put('/wishlist/:productId', requireAuth, validate(z.object({ on: z.boolean() })), asyncHandler(async (req, res) => { await store.setWishlist(req.user.id, req.params.productId, req.body.on); ok(res, { on: req.body.on }); }));
  r.post('/reviews', requireAuth, rateLimit({ windowMs: 60 * 60 * 1000, limit: 20 }), validate(z.object({ product: oid, rating: z.number().int().min(1).max(5), title: z.string().max(120).optional(), body: z.string().max(2000).optional() })), asyncHandler(async (req, res) => { await store.submitReview(req.user.id, req.body); created(res, { status: 'pending' }); }));
  // Quotation list ("In báo giá") = lead capture
  r.post('/quotes', optionalAuth, leadLimiter, validate(z.object({ contact: contact.extend({ company: z.string().optional() }), items: z.array(z.object({ product: oid, qty: z.number().int().min(1).max(9999) })).min(1).max(50), message: z.string().max(1000).optional(), source: z.object({ page: z.string().optional(), utm: z.record(z.string(), z.string()).optional() }).optional() })),
    asyncHandler(async (req, res) => { const q = await quotes.createQuote({ ...req.body, userId: req.user?.id }); created(res, { code: q.code }); }));
  return r;
}

export function adminSalesRoutes() {
  const r = Router();
  const phone = contact.shape.phone;
  r.get('/customers', requirePermission('customer:read'), asyncHandler(async (req, res) => {
    const page = paging(req.query);
    const { rows, total } = await customers(page, phone.optional().parse(req.query.q));
    ok(res, rows, { page: page.page, limit: page.limit, total });
  }));
  r.patch('/customers/:phone', requirePermission('customer:read', 'order:write'),
    validate(z.object({ segment: z.string().trim().max(60).default(''), note: z.string().trim().max(1000).default('') })),
    asyncHandler(async (req, res) => {
      const key = phone.parse(req.params.phone);
      if (!await Order.exists({ 'contact.phone': key })) throw notFound('Customer');
      const profile = await CustomerProfile.findOneAndUpdate({ phone: key },
        { $set: { ...req.body, updatedBy: req.user.id } }, { upsert: true, new: true });
      await audit(req, 'customer.update', { kind: 'customer', id: profile._id }, null, req.body);
      ok(res, profile);
    }));
  const revision = z.number().int().nonnegative();
  const quoteId = validate(z.object({ id: oid }), 'params');
  r.get('/quotes/:id', requirePermission('quote:read'), quoteId, asyncHandler(async (req, res) => {
    const quote = await QuoteRequest.findById(req.params.id).lean();
    if (!quote) throw notFound('Quote');
    ok(res, quote);
  }));
  const writeQuote = requirePermission('quote:read', 'quote:write');
  r.post('/quotes/:id/prices', writeQuote, quoteId,
    validate(z.object({ revision, prices: z.array(z.number().int().positive().max(10000000000)).min(1).max(50) })),
    asyncHandler(async (req, res) => {
      const q = await quotes.savePrices(req.params.id, req.body, req.user.id);
      await audit(req, 'quote.prices', { kind: 'quote', id: q._id }, null, req.body);
      ok(res, q);
    }));
  r.post('/quotes/:id/email', writeQuote, quoteId, validate(z.object({ revision })),
    asyncHandler(async (req, res) => {
      await quotes.emailQuote(req.params.id, req.body.revision);
      await audit(req, 'quote.email', { kind: 'quote', id: req.params.id }, null, req.body);
      ok(res, { sent: true });
    }));
  r.post('/quotes/:id/convert', requirePermission('quote:read', 'quote:write', 'order:write', 'order:read'), quoteId,
    validate(z.object({
      revision, paymentMethod: z.enum(['cod', 'bank_transfer']),
      shippingAddress: z.object({ line1: z.string().trim().min(3).max(300), province: z.string().trim().min(2).max(100) }),
    })), asyncHandler(async (req, res) => {
      const order = await orders.convertQuote(req.params.id, req.body, req.user.id);
      await audit(req, 'quote.convert', { kind: 'quote', id: req.params.id }, null, { code: order.code });
      created(res, order);
    }));
  // Orders
  r.get('/orders', requirePermission('order:read'), asyncHandler(async (req, res) => {
    const { page, limit, skip } = paging(req.query);
    const { q, status } = z.object({ q: z.string().trim().max(80).optional(), status: z.string().optional() }).parse(req.query);
    const filter = status ? { status } : {};
    if (q) filter.$or = [{ code: q.toUpperCase() }, { 'contact.phone': q }];
    const rows = await Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean();
    ok(res, rows, { page, limit, total: await Order.countDocuments(filter) });
  }));
  r.get('/orders/:id', requirePermission('order:read'), asyncHandler(async (req, res) => { const o = await Order.findById(req.params.id).lean(); if (!o) throw notFound('Order'); ok(res, o); }));
  r.post('/orders/:id/status', requirePermission('order:write'), validate(z.object({ to: z.enum(['confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'returned']), note: z.string().optional(), shippingFee: z.number().int().min(0).optional() })),
    asyncHandler(async (req, res) => { const o = await orders.changeStatus(req.params.id, req.body.to, { by: req.user.id, note: req.body.note, shippingFee: req.body.shippingFee }); await audit(req, 'order.status', { kind: 'order', id: req.params.id }, null, { to: req.body.to }); ok(res, o); }));
  r.post('/orders/:id/payment', requirePermission('order:write'), validate(z.object({ paymentStatus: z.enum(['unpaid', 'paid', 'refunded']) })), asyncHandler(async (req, res) => { const o = await Order.findByIdAndUpdate(req.params.id, { paymentStatus: req.body.paymentStatus }, { new: true }); if (!o) throw notFound('Order'); await audit(req, 'order.payment', { kind: 'order', id: req.params.id }, null, req.body); ok(res, o); }));
  // Inventory
  r.get('/inventory', requirePermission('inventory:read'), asyncHandler(async (req, res) => { const { page, limit, skip } = paging(req.query); ok(res, await Inventory.find().populate('product', 'name sku').skip(skip).limit(limit).lean(), { page, limit }); }));
  r.post('/inventory/:product/receive', requirePermission('inventory:write'), validate(z.object({ qty: z.number().int().positive(), note: z.string().optional() })), asyncHandler(async (req, res) => { const i = await inv.receive(req.params.product, req.body.qty, req.user.id, req.body.note); await audit(req, 'inventory.receive', { kind: 'product', id: req.params.product }, null, req.body); ok(res, i); }));
  r.post('/inventory/:product/adjust', requirePermission('inventory:write'), validate(z.object({ onHand: z.number().int().min(0), note: z.string().min(3) })), asyncHandler(async (req, res) => { const i = await inv.adjust(req.params.product, req.body.onHand, req.user.id, req.body.note); await audit(req, 'inventory.adjust', { kind: 'product', id: req.params.product }, null, req.body); ok(res, i); }));
  r.get('/inventory/:product/movements', requirePermission('inventory:read'), asyncHandler(async (req, res) => ok(res, await StockMovement.find({ product: req.params.product }).sort({ at: -1 }).limit(200).lean())));
  // Promotions
  const promoBase = z.object({ code: z.string().min(3).max(40), type: z.enum(['percent', 'fixed']), value: z.number().int().positive(), maxDiscount: z.number().int().positive().optional(), minOrderValue: z.number().int().min(0).optional(), startsAt: z.coerce.date().optional(), endsAt: z.coerce.date().optional(), usageLimit: z.number().int().positive().optional(), perUserLimit: z.number().int().positive().optional(), status: z.enum(['active', 'paused']).optional(), appliesTo: z.object({ productIds: z.array(oid), categoryIds: z.array(oid) }).partial().optional() });
  r.use('/promotions', crudRouter({ Model: Promotion, name: 'promotion', readPerm: 'promotion:write', writePerm: 'promotion:write', schema: promoBase.refine((p) => p.type !== 'percent' || p.value <= 100, 'percent must be <= 100'), partial: promoBase.partial() }));
  // Quotes / leads
  r.get('/quotes', requirePermission('quote:read'), asyncHandler(async (req, res) => {
    const { page, limit, skip } = paging(req.query);
    const { q, status } = z.object({ q: z.string().trim().max(80).optional(), status: z.string().optional() }).parse(req.query);
    const filter = status ? { status } : {};
    if (q) filter.$or = [{ code: q.toUpperCase() }, { 'contact.phone': q }];
    const rows = await QuoteRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean();
    ok(res, rows, { page, limit, total: await QuoteRequest.countDocuments(filter) });
  }));
  r.post('/quotes/:id/status', writeQuote, quoteId, validate(z.object({ to: z.enum(['contacted', 'lost']), note: z.string().optional() })), asyncHandler(async (req, res) => ok(res, await quotes.setQuoteStatus(req.params.id, req.body.to, req.user.id, req.body.note))));
  return r;
}
