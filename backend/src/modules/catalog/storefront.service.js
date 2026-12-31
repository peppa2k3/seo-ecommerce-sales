import { Category, Brand, Product, Banner, Review, Wishlist, Order, Inventory } from '../../models/index.js';
import { DomainError, notFound } from '../../shared/errors.js';
import { breadcrumbJsonLd, buildCanonical, robotsFor } from '../../domain/seo.js';
import { aggregateReviews } from '../../domain/reviews.js';
import { resolvePrice } from '../../domain/pricing.js';
import { stockStatus } from '../../domain/inventory.js';
import { paths } from '../seo/seo.service.js';
import { env } from '../../config/env.js';
import { rankedProducts } from './product-search.js';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CARD = 'name slug sku partNumbers kind images pricing trackStock shortDescription flags brand primaryCategory';

export async function cards(products, viewer) {
  const inv = new Map((await Inventory.find({ product: { $in: products.map((p) => p._id) } }).lean()).map((i) => [String(i.product), i]));
  return products.map(({ pricing, ...p }) => { const pr = resolvePrice({ pricing }, viewer); return { ...p, price: { status: pr.status, amount: pr.amount, canAddToCart: pr.canAddToCart }, stock: stockStatus(inv.get(String(p._id)), { tracked: p.trackStock }) }; });
}

export async function categoryPage(fullPath) {
  const cat = await Category.findOne({ fullPath, status: 'published' }).lean(); if (!cat) return null;
  const parts = fullPath.split('/'), prefixes = parts.map((_, i) => parts.slice(0, i + 1).join('/'));
  const chain = await Category.find({ fullPath: { $in: prefixes } }).sort({ level: 1 }).select('name fullPath').lean();
  const children = await Category.find({ parent: cat._id, status: 'published' }).sort({ order: 1, name: 1 }).select('name slug fullPath').lean();
  const crumbs = [{ name: 'Trang chủ', path: '/' }, ...chain.map((c, i) => ({ name: c.name, path: i === chain.length - 1 ? undefined : paths.category(c.fullPath) }))];
  return { category: { id: cat._id, name: cat.name, description: cat.description, fullPath: cat.fullPath }, children, breadcrumbs: crumbs,
    seo: { title: cat.seo?.title ?? cat.name, description: cat.seo?.description, canonical: buildCanonical(env.siteUrl, cat.seo?.canonicalOverridePath ?? paths.category(cat.fullPath)), robots: robotsFor({ status: cat.status, kind: 'category', seoRobots: cat.seo?.robots }), jsonLd: [breadcrumbJsonLd(crumbs, env.siteUrl)] } };
}
export async function brandPage(slug) {
  const b = await Brand.findOne({ slug, status: 'published' }).lean(); if (!b) return null;
  const crumbs = [{ name: 'Trang chủ', path: '/' }, { name: 'Thương hiệu', path: '/thuong-hieu' }, { name: b.name }];
  return { brand: { id: b._id, name: b.name, slug: b.slug, logo: b.logo, description: b.description }, breadcrumbs: crumbs,
    seo: { title: b.seo?.title ?? b.name, description: b.seo?.description, canonical: buildCanonical(env.siteUrl, paths.brand(b.slug)), robots: robotsFor({ status: b.status, kind: 'brand', seoRobots: b.seo?.robots }), jsonLd: [breadcrumbJsonLd(crumbs, env.siteUrl)] } };
}

/** Home: top categories + new/featured + one product row per top category (real data only; empty => empty). */
export async function homeData(viewer) {
  const now = new Date();
  const [tops, banners, fresh, featured] = await Promise.all([
    Category.find({ level: 0, status: 'published' }).sort({ order: 1 }).limit(8).select('name fullPath').lean(),
    Banner.find({ active: true, $and: [{ $or: [{ startsAt: null }, { startsAt: { $lte: now } }] }, { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] }] }).sort({ order: 1 }).lean(),
    Product.find({ status: 'published', 'flags.isNew': true }).sort({ publishedAt: -1 }).limit(8).select(CARD).lean(),
    Product.find({ status: 'published', 'flags.isFeatured': true }).sort({ publishedAt: -1 }).limit(8).select(CARD).lean(),
  ]);
  const sections = await Promise.all(tops.slice(0, 6).map(async (c) => {
    const ids = (await Category.find({ fullPath: new RegExp(`^${esc(c.fullPath)}(/|$)`) }).select('_id')).map((x) => x._id);
    const prods = await Product.find({ status: 'published', categories: { $in: ids } }).sort({ publishedAt: -1 }).limit(8).select(CARD).lean();
    return { category: c, products: await cards(prods, viewer) };
  }));
  return { categories: tops, banners, newProducts: await cards(fresh, viewer), featuredProducts: await cards(featured, viewer), sections: sections.filter((s) => s.products.length) };
}
export async function suggest(q) {
  return (await rankedProducts({ filter: { status: 'published' }, query: q, fields: 'name slug sku images', sort: { name: 1 }, limit: 6, match: 'suggest' })).items;
}

/* ---- reviews ---- */
export async function reviewsOf(productId) {
  const rows = await Review.find({ product: productId, status: 'approved' }).sort({ createdAt: -1 }).limit(50).populate('user', 'fullName').lean();
  return { aggregate: aggregateReviews(rows), items: rows.map((r) => ({ rating: r.rating, title: r.title, body: r.body, author: r.user?.fullName?.split(' ').slice(-1)[0] ?? 'Khách hàng', verifiedPurchase: !!r.verifiedPurchase, at: r.createdAt })) };
}
export async function reviewAggregate(productId) { return aggregateReviews(await Review.find({ product: productId, status: 'approved' }).select('rating status').lean()); }
export async function submitReview(userId, { product, rating, title, body }) {
  const p = await Product.exists({ _id: product, status: 'published' }); if (!p) throw notFound('Product');
  const verified = !!(await Order.exists({ user: userId, 'items.product': product, status: { $in: ['delivered', 'completed'] } }));
  try { return await Review.create({ product, user: userId, rating, title, body, verifiedPurchase: verified, status: 'pending' }); }
  catch (e) { if (e.code === 11000) throw new DomainError('REVIEW_EXISTS', 'You already reviewed this product', { status: 409 }); throw e; }
}
export async function moderateReview(id, status, by) {
  const r = await Review.findByIdAndUpdate(id, { status, moderatedBy: by, moderatedAt: new Date() }, { new: true }); if (!r) throw notFound('Review'); return r;
}

/* ---- wishlist ---- */
export async function getWishlist(userId, viewer) {
  const w = await Wishlist.findOne({ user: userId }).lean(); if (!w?.products.length) return [];
  return cards(await Product.find({ _id: { $in: w.products }, status: 'published' }).select(CARD).lean(), viewer);
}
export async function setWishlist(userId, productId, on) {
  if (on && !(await Product.exists({ _id: productId, status: 'published' }))) throw notFound('Product');
  await Wishlist.updateOne({ user: userId }, on ? { $addToSet: { products: productId } } : { $pull: { products: productId } }, { upsert: true });
}
