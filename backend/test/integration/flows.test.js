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

test('only one checkout can consume a cart, including delayed retries', { skip }, async () => {
  const product = new mongoose.Types.ObjectId();
  await M.Product.create({ _id: product, brand: new mongoose.Types.ObjectId(), primaryCategory: new mongoose.Types.ObjectId(), name: 'Race', slug: 'race', sku: 'RACE', kind: 'part',
    status: 'published', pricing: { mode: 'public', publicPrice: 1000 } });
  await M.Inventory.create({ product, onHand: 10 });
  const ownerFilter = { guestId: 'race' };
  const cart = await M.Cart.create({ ...ownerFilter, items: [{ product, qty: 1 }] });
  const run = () => orders.checkout({ ownerFilter, cartId: String(cart._id), contact: co, shippingAddress: addr, paymentMethod: 'cod' });
  const results = await Promise.allSettled([run(), run(), run()]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  for (const r of results) if (r.status === 'rejected') assert.equal(r.reason.code, 'CART_CHANGED');
  assert.equal(await M.Order.countDocuments({ 'items.product': product }), 1);
  assert.equal((await M.Inventory.findOne({ product })).reserved, 1);
  await orders.setCartItem(ownerFilter, ownerFilter, product, 2);
  await assert.rejects(run(), { code: 'CART_CHANGED' });
  assert.equal((await orders.viewCart(ownerFilter)).lines[0].qty, 2);
});

test('checkout rollback preserves rejected items and removal works after unpublishing or deletion', { skip }, async () => {
  const ownerFilter = { guestId: 'blocked' };
  const product = new mongoose.Types.ObjectId();
  await M.Product.create({ _id: product, brand: new mongoose.Types.ObjectId(), primaryCategory: new mongoose.Types.ObjectId(), name: 'Hidden', sku: 'HIDDEN', slug: 'hidden', kind: 'part', status: 'draft' });
  const deleted = new mongoose.Types.ObjectId();
  await M.Cart.create({ ...ownerFilter, items: [{ product, qty: 1 }, { product: deleted, qty: 2 }] });
  await assert.rejects(orders.checkout({ ownerFilter }), { code: 'CART_HAS_UNBUYABLE_ITEMS' });
  assert.equal((await orders.viewCart(ownerFilter)).rejected.length, 2);
  for (const id of [product, deleted]) await orders.setCartItem(ownerFilter, ownerFilter, id, 0);
  assert.equal((await M.Cart.findOne(ownerFilter)).items.length, 0);
  await assert.rejects(orders.setCartItem(ownerFilter, ownerFilter, product, 1), { code: 'NOT_FOUND' });
});

test('expiry rechecks the scanned candidates and counts only successful cancellations', { skip }, async t => {
  const past = new Date(Date.now() - 60000);
  const candidates = await Promise.all(['confirmed', 'paid', 'extended', 'cod', 'expired'].map(code =>
    M.Order.create({ code, paymentMethod: 'bank_transfer', reservationExpiresAt: past })));
  const [confirmed, paid, extended, cod, expired] = candidates;
  await orders.changeStatus(confirmed._id, 'confirmed', {});
  await M.Order.updateOne({ _id: paid._id }, { paymentStatus: 'paid' });
  await M.Order.updateOne({ _id: extended._id }, { reservationExpiresAt: new Date(Date.now() + 600000) });
  await M.Order.updateOne({ _id: cod._id }, { paymentMethod: 'cod' });
  // Simulate a stale scan. The transaction still reads each current order from MongoDB.
  t.mock.method(M.Order, 'find', () => ({ select: () => ({ lean: async () => candidates }) }));
  assert.equal(await orders.expireStaleReservations(), 1);
  assert.equal((await M.Order.findById(confirmed._id)).status, 'confirmed');
  for (const o of [paid, extended, cod]) assert.equal((await M.Order.findById(o._id)).status, 'pending');
  assert.equal((await M.Order.findById(expired._id)).status, 'cancelled');
  assert.equal(await orders.expireStaleReservations(), 0);
});

async function salesQuote(sku, stock) {
  const quotes = await import('../../src/modules/sales/quote.service.js');
  const by = new mongoose.Types.ObjectId();
  const p = await M.Product.create({ name: sku, sku, slug: sku.toLowerCase(), kind: 'part',
    brand: new mongoose.Types.ObjectId(), primaryCategory: new mongoose.Types.ObjectId(),
    status: 'published', pricing: { mode: 'quote' } });
  await M.Inventory.create({ product: p._id, onHand: stock });
  const q = await quotes.createQuote({ contact: co, items: [{ product: p._id, qty: 2 }] });
  const contacted = await quotes.setQuoteStatus(q._id, 'contacted', by, 'Called');
  const priced = await quotes.savePrices(q._id, { prices: [35000], revision: contacted.revision }, by);
  return { by, p, q: priced, quotes, input: { revision: priced.revision, shippingAddress: addr, paymentMethod: 'cod' } };
}

test('quote conversion uses saved prices once even with two sales agents', { skip }, async () => {
  const { by, p, q, quotes, input } = await salesQuote('QSALE', 10);
  await assert.rejects(quotes.setQuoteStatus(q._id, 'won', by), { code: 'INVALID_TRANSITION' });
  const run = () => orders.convertQuote(q._id, input, by);
  const results = await Promise.allSettled([run(), run()]);
  const successes = results.filter(r => r.status === 'fulfilled');
  assert.equal(successes.length, 1, String(results[0].reason));
  assert.equal(results.find(r => r.status === 'rejected').reason.code, 'QUOTE_CHANGED');
  const order = successes[0].value;
  assert.equal(order.total, 70000);
  assert.equal(order.quoteCode, q.code);
  assert.equal((await M.QuoteRequest.findById(q._id)).orderCode, order.code);
  assert.equal((await M.Inventory.findOne({ product: p._id })).reserved, 2);
  await orders.changeStatus(order._id, 'cancelled', { by });
  assert.equal((await M.Inventory.findOne({ product: p._id })).reserved, 0);
});

test('changed prices and insufficient inventory never consume a quote', { skip }, async () => {
  const { by, q, quotes, input } = await salesQuote('QLOW', 1);
  const revised = await quotes.savePrices(q._id, { prices: [8000], revision: q.revision }, by);
  await assert.rejects(quotes.savePrices(q._id, { prices: [10], revision: q.revision }, by), { code: 'QUOTE_CHANGED' });
  await assert.rejects(orders.convertQuote(q._id, input, by), { code: 'QUOTE_CHANGED' });
  await assert.rejects(orders.convertQuote(q._id, { ...input, revision: revised.revision }, by), { code: 'INSUFFICIENT_STOCK' });
  assert.equal((await M.QuoteRequest.findById(q._id)).status, 'quoted');
  assert.equal(await M.Order.countDocuments({ quoteCode: q.code }), 0);
});

test('customer totals exclude unpaid, cancelled, returned and refunded orders', { skip }, async () => {
  const { customers } = await import('../../src/modules/sales/customers.js');
  const phone = '0900000188';
  await M.CustomerProfile.create({ phone, segment: 'VIP' });
  await Promise.all(['completed', 'cancelled', 'returned', 'pending', 'delivered'].map((status, i) =>
    M.Order.create({ code: 'CRM-' + i, status, paymentStatus: ['paid', 'paid', 'paid', 'unpaid', 'refunded'][i],
      total: 100, contact: { ...co, phone }, paymentMethod: 'cod' })));
  const { rows, total } = await customers({ skip: 0, limit: 10 }, phone);
  assert.equal(total, 1);
  assert.deepEqual([rows[0].orders, rows[0].paid, rows[0].segment], [5, 100, 'VIP']);
});

test('catalog ranks exact SKU then part number before text, with stable pagination and no drafts', { skip }, async () => {
  const catalog = await import('../../src/modules/catalog/catalog.service.js');
  const store = await import('../../src/modules/catalog/storefront.service.js');
  const brand = await M.Brand.create({name:'Rank brand',slug:'rank-brand',status:'published'});
  const cat = await M.Category.create({name:'Rank cat',slug:'rank-cat',fullPath:'rank-cat',status:'published'});
  const base={brand:brand._id,primaryCategory:cat._id,categories:[cat._id],kind:'part',status:'published', pricing:{mode:'public',publicPrice:1000}};
  await M.Product.create([
    {...base,sku:'RANK-X',slug:'rank-exact',name:'Exact fixture',publishedAt:new Date('2025-01-01')},
    {...base,sku:'RANK-PART',slug:'rank-part',name:'Part fixture',partNumbers:['rank-x'],publishedAt:new Date('2025-02-01')},
    {...base,sku:'RANK-OTHER',slug:'rank-related',name:'RANK-X accessory',publishedAt:new Date('2026-01-01')},
    {...base,sku:'RANK-DRAFT',slug:'rank-draft',name:'RANK-X draft',status:'draft'},
    {...base,sku:'A+B',slug:'rank-symbol',name:'Special exact'},
  ]);
  const first=await catalog.listProducts({q:'rank-x',category:'rank-cat',page:1,limit:2,skip:0},null);
  assert.deepEqual(first.items.map(p=>p.slug),['rank-exact','rank-part']);
  assert.ok(first.total>=3);
  const second=await catalog.listProducts({q:'rank-x',category:'rank-cat',page:2,limit:2,skip:2},null);
  assert.ok(second.items.some(p=>p.slug==='rank-related'));
  assert.ok(second.items.every(p=>!['rank-exact','rank-part','rank-draft'].includes(p.slug)));
  assert.equal((await store.suggest('RANK-X'))[0].slug,'rank-exact');
  assert.equal((await catalog.listProducts({q:'A+B',limit:2,skip:0},null)).items[0].slug,'rank-symbol');
});
