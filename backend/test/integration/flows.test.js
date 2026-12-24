// Requires a MongoDB REPLICA SET:  MONGODB_URI_TEST=mongodb://localhost:27017/shop_test?replicaSet=rs0 npm run test:integration
import test from 'node:test';
import assert from 'node:assert/strict';

const URI = process.env.MONGODB_URI_TEST;
const skip = URI ? false : 'MONGODB_URI_TEST not set';
if (!skip) Object.assign(process.env, { MONGODB_URI: URI, SITE_URL: 'https://t.vn', JWT_ACCESS_SECRET: 'a'.repeat(40), JWT_REFRESH_SECRET: 'b'.repeat(40), NODE_ENV: 'test' });

let M, orders, inv, seo, auth, mongoose;
test.before(async () => {
  if (skip) return;
  mongoose = (await import('mongoose')).default; await mongoose.connect(URI); await mongoose.connection.dropDatabase();
  M = await import('../../src/models/index.js'); orders = await import('../../src/modules/sales/order.service.js'); inv = await import('../../src/modules/sales/inventory.service.js');
  seo = await import('../../src/modules/seo/seo.service.js'); auth = await import('../../src/modules/auth/auth.service.js');
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
});
test.after(async () => { if (!skip) await mongoose.disconnect(); });

async function fixture(stock) {
  const brand = await M.Brand.create({ name: 'B', slug: 'b', status: 'published' });
  const cat = await M.Category.create({ name: 'C', slug: 'c', fullPath: 'c', status: 'published' });
  const p = await M.Product.create({ name: 'Prod', slug: 'prod', sku: 'S1', kind: 'part', brand: brand._id, primaryCategory: cat._id, categories: [cat._id], status: 'published', pricing: { mode: 'public', publicPrice: 1000 } });
  await M.Inventory.create({ product: p._id, onHand: stock });
  return p;
}
const addr = { line1: 'x street', province: 'HCM' };
const co = { fullName: 'A B', phone: '0900000000' };

test('concurrent checkouts never oversell', { skip }, async () => {
  const p = await fixture(3);
  const run = async (i) => { await M.Cart.create({ guestId: `g${i}`, items: [{ product: p._id, qty: 1 }] }); return orders.checkout({ ownerFilter: { guestId: `g${i}` }, viewer: null, contact: co, shippingAddress: addr, paymentMethod: 'cod' }); };
  const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => run(i)));
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 3);
  const i = await M.Inventory.findOne({ product: p._id }); assert.equal(i.reserved, 3); assert.equal(i.onHand, 3);
});

test('order lifecycle moves stock correctly', { skip }, async () => {
  const o = await M.Order.findOne({ status: 'pending' });
  await orders.changeStatus(o._id, 'cancelled', {}); let i = await M.Inventory.findOne({ product: o.items[0].product }); assert.equal(i.reserved, 2);
  const o2 = await M.Order.findOne({ status: 'pending' });
  for (const s of ['confirmed', 'processing', 'shipped']) await orders.changeStatus(o2._id, s, {});
  i = await M.Inventory.findOne({ product: o2.items[0].product }); assert.deepEqual([i.onHand, i.reserved], [2, 1]);
  await assert.rejects(orders.changeStatus(o2._id, 'cancelled', {}), { code: 'INVALID_TRANSITION' });
});

test('slug redirects stay single-hop in DB', { skip }, async () => {
  await seo.registerRedirect('/san-pham/a', '/san-pham/b'); await seo.registerRedirect('/san-pham/b', '/san-pham/c');
  assert.equal((await M.Redirect.findOne({ from: '/san-pham/a' })).to, '/san-pham/c');
  // renaming back to an earlier slug makes it live again: a->(removed), b->a, c->a (never a loop)
  await seo.registerRedirect('/san-pham/c', '/san-pham/a');
  assert.equal(await M.Redirect.findOne({ from: '/san-pham/a' }), null);
  assert.equal((await M.Redirect.findOne({ from: '/san-pham/b' })).to, '/san-pham/a');
  assert.equal((await M.Redirect.findOne({ from: '/san-pham/c' })).to, '/san-pham/a');
});

test('refresh token reuse revokes the family', { skip }, async () => {
  const { Role } = M; await Role.create({ name: 'customer', permissions: [] });
  await auth.register({ email: 'u@t.vn', password: 'longpassword1', fullName: 'U' }, {}, { send: async () => {} });
  const t1 = await auth.login({ email: 'u@t.vn', password: 'longpassword1' }, {});
  const t2 = await auth.refresh(t1.refreshToken, {});
  await assert.rejects(auth.refresh(t1.refreshToken, {}), { code: 'UNAUTHORIZED' });   // replay of the old token
  await assert.rejects(auth.refresh(t2.refreshToken, {}), { code: 'UNAUTHORIZED' });   // whole family is dead
});
