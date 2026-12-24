import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../src/shared/slug.js';
import { resolvePrice } from '../src/domain/pricing.js';
import * as inv from '../src/domain/inventory.js';
import { assertTransition, stockEffect } from '../src/domain/orderStateMachine.js';
import { evaluatePromotion } from '../src/domain/promotion.js';
import { priceCart, computeTotals } from '../src/domain/cart.js';
import { applyVerification, groupByProductType } from '../src/domain/compatibility.js';
import { hasPermission } from '../src/domain/rbac.js';

test('slugify handles Vietnamese', () => {
  assert.equal(slugify('Mực In Ricoh Đức Lan!'), 'muc-in-ricoh-duc-lan');
  assert.equal(slugify('  Toshiba T-3028  '), 'toshiba-t-3028');
});

test('pricing never invents a price', () => {
  assert.equal(resolvePrice({ pricing: { mode: 'public' } }).status, 'quote');
  assert.equal(resolvePrice({ pricing: { mode: 'public', publicPrice: 12.5 } }).status, 'quote');
  assert.deepEqual(resolvePrice({ pricing: { mode: 'public', publicPrice: 100000 } }).amount, 100000);
  const acc = { pricing: { mode: 'account', publicPrice: 1, tierPrices: [{ tier: 'dealer', price: 80000 }] } };
  assert.equal(resolvePrice(acc).status, 'login_required');
  assert.equal(resolvePrice(acc, { tier: 'retail' }).status, 'quote');
  assert.equal(resolvePrice(acc, { tier: 'dealer' }).amount, 80000);
  assert.equal(resolvePrice({ pricing: { mode: 'quote' } }).canAddToCart, false);
});

test('inventory invariants', () => {
  let i = { onHand: 5, reserved: 0, lowStockThreshold: 2 };
  i = inv.reserve(i, 3);
  assert.equal(inv.availableQty(i), 2);
  assert.throws(() => inv.reserve(i, 3), { code: 'INSUFFICIENT_STOCK' });
  assert.equal(inv.stockStatus(i), 'low_stock');
  i = inv.commit(i, 3);
  assert.deepEqual([i.onHand, i.reserved], [2, 0]);
  assert.throws(() => inv.release(i, 1), { code: 'INVALID_RELEASE' });
  assert.equal(inv.stockStatus(i, { tracked: false }), 'contact');
});

test('order state machine', () => {
  assertTransition('pending', 'confirmed');
  assert.throws(() => assertTransition('shipped', 'cancelled'), { code: 'INVALID_TRANSITION' });
  assert.throws(() => assertTransition('completed', 'pending'), { code: 'INVALID_TRANSITION' });
  assert.equal(stockEffect('processing', 'shipped'), 'commit');
  assert.equal(stockEffect('pending', 'cancelled'), 'release');
});

test('promotion rules', () => {
  const lines = [{ productId: 'a', categoryIds: ['c1'], lineTotal: 1_000_000 }, { productId: 'b', categoryIds: ['c2'], lineTotal: 500_000 }];
  const base = { status: 'active', type: 'percent', value: 10, usedCount: 0 };
  assert.equal(evaluatePromotion(base, { lines }).discount, 150_000);
  assert.equal(evaluatePromotion({ ...base, maxDiscount: 100_000 }, { lines }).discount, 100_000);
  assert.equal(evaluatePromotion({ ...base, appliesTo: { categoryIds: ['c2'] } }, { lines }).discount, 50_000);
  assert.equal(evaluatePromotion({ ...base, minOrderValue: 2_000_000 }, { lines }).reason, 'PROMO_MIN_ORDER');
  assert.equal(evaluatePromotion({ ...base, usageLimit: 1, usedCount: 1 }, { lines }).reason, 'PROMO_USAGE_LIMIT');
  assert.equal(evaluatePromotion({ ...base, endsAt: '2020-01-01' }, { lines }).reason, 'PROMO_EXPIRED');
  assert.equal(evaluatePromotion({ ...base, type: 'fixed', value: 9_999_999 }, { lines }).discount, 1_500_000);
});

test('cart rejects quote-only and unpublished items instead of pricing them', () => {
  const mk = (id, pricing, status = 'published') => ({ _id: id, sku: id, name: id, status, pricing });
  const r = priceCart([
    { product: mk('a', { mode: 'public', publicPrice: 100 }), qty: 2 },
    { product: mk('b', { mode: 'quote' }), qty: 1 },
    { product: mk('c', { mode: 'public', publicPrice: 5 }, 'draft'), qty: 1 },
  ]);
  assert.equal(r.subtotal, 200);
  assert.deepEqual(r.rejected.map((x) => x.reason), ['QUOTE_ONLY', 'NOT_PUBLISHED']);
  assert.throws(() => priceCart([{ product: mk('a', {}), qty: 0 }]), { code: 'INVALID_QTY' });
  assert.equal(computeTotals({ subtotal: 200, discount: 20, shippingFee: 30 }).total, 210);
});

test('compatibility requires evidence and only verified is public', () => {
  const link = { status: 'unverified' };
  assert.throws(() => applyVerification(link, { status: 'verified', actorId: 'u1' }), { code: 'EVIDENCE_REQUIRED' });
  const ok = applyVerification(link, { status: 'verified', actorId: 'u1', evidence: { source: 'manufacturer_spec', note: 'p.12' } });
  assert.equal(ok.status, 'verified');
  const g = groupByProductType([{ ...ok, product: { productType: 't1', sku: 'x' } }, { status: 'unverified', product: { productType: 't1' } }]);
  assert.equal(g.get('t1').length, 1);
});

test('rbac wildcards', () => {
  assert.ok(hasPermission(['*'], 'order:write'));
  assert.ok(hasPermission(['order:*'], 'order:write'));
  assert.ok(!hasPermission(['order:read'], 'order:write'));
  assert.ok(!hasPermission([], 'order:read'));
});
