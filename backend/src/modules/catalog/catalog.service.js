import mongoose from 'mongoose';
import { Product, Category, Brand, MachineModel, Compatibility, Inventory } from '../../models/index.js';
import { DomainError, notFound } from '../../shared/errors.js';
import { slugify } from '../../shared/slug.js';
import { resolvePrice } from '../../domain/pricing.js';
import { stockStatus } from '../../domain/inventory.js';
import { isPubliclyVisible } from '../../domain/compatibility.js';
import { productJsonLd, breadcrumbJsonLd, faqJsonLd, robotsFor, buildCanonical } from '../../domain/seo.js';
import { registerRedirect, assertPublishable, paths } from '../seo/seo.service.js';
import { env } from '../../config/env.js';
import { reviewAggregate } from './storefront.service.js';
import { rankedProducts, escapeRegex } from './product-search.js';

/** Change slug safely: keep history + 301 from old URL. `pathOf(doc, slug)` builds the public path. */
export async function applySlugChange(doc, newSlug, pathOf) {
  const slug = slugify(newSlug);
  if (!slug) throw new DomainError('INVALID_SLUG', 'Slug is empty after normalisation');
  if (slug === doc.slug) return;
  const oldPath = pathOf(doc, doc.slug);
  doc.slugHistory = [...new Set([...(doc.slugHistory ?? []), doc.slug])];
  doc.slug = slug;
  if (doc.status === 'published') await registerRedirect(oldPath, pathOf(doc, slug)); // draft URLs were never public
}

export async function createProduct(input) {
  const [cat, brand] = await Promise.all([Category.findById(input.primaryCategory), Brand.findById(input.brand)]);
  if (!cat || !brand) throw new DomainError('INVALID_REFERENCE', 'Category or brand does not exist');
  const p = await Product.create({ ...input, slug: slugify(input.slug ?? input.name), status: 'draft', categories: [...new Set([input.primaryCategory, ...(input.categories ?? [])])] });
  await Inventory.create({ product: p._id }); // 1:1 invariant: every product has an inventory row
  return p;
}
export async function updateProduct(id, patch) {
  const p = await Product.findById(id); if (!p) throw notFound('Product');
  const { slug, status, ...rest } = patch; // status only via publish/unpublish
  Object.assign(p, rest);
  if (slug) await applySlugChange(p, slug, (_d, s) => paths.product(s));
  if (p.status === 'published') assertPublishable(p, 'product'); // edits can't un-qualify a live page
  await p.save(); return p;
}
export async function setProductStatus(id, status) {
  const p = await Product.findById(id).populate('primaryCategory brand'); if (!p) throw notFound('Product');
  if (status === 'published') {
    assertPublishable(p, 'product');
    if (p.primaryCategory.status !== 'published' || p.brand.status !== 'published') throw new DomainError('PARENT_NOT_PUBLISHED', 'Category and brand must be published first');
    p.publishedAt ??= new Date();
  } // Unpublishing returns 404 until an admin registers a redirect/410 (policy: OPEN_QUESTIONS Q8)
  p.status = status; await p.save(); return p;
}

/* ---- Categories (tree via fullPath) ---- */
export async function createCategory(input) {
  const parent = input.parent ? await Category.findById(input.parent) : null;
  if (input.parent && !parent) throw new DomainError('INVALID_REFERENCE', 'Parent category not found');
  const slug = slugify(input.slug ?? input.name);
  return Category.create({ ...input, slug, parent: parent?._id ?? null, level: parent ? parent.level + 1 : 0, fullPath: parent ? `${parent.fullPath}/${slug}` : slug, status: 'draft' });
}
export async function renameCategorySlug(id, newSlug) {
  const c = await Category.findById(id); if (!c) throw notFound('Category');
  const slug = slugify(newSlug); if (slug === c.slug) return c;
  const oldFull = c.fullPath, newFull = c.parent ? `${oldFull.slice(0, oldFull.lastIndexOf('/') + 1)}${slug}` : slug;
  const kids = await Category.find({ fullPath: new RegExp(`^${oldFull.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`) });
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      c.slugHistory = [...new Set([...(c.slugHistory ?? []), c.slug])]; c.slug = slug; c.fullPath = newFull; await c.save({ session });
      for (const k of kids) { k.fullPath = newFull + k.fullPath.slice(oldFull.length); await k.save({ session }); }
    });
  } finally { await session.endSession(); }
  for (const x of [{ fullPath: oldFull, status: c.status }, ...kids.map((k) => ({ fullPath: k.fullPath.replace(newFull, oldFull), status: k.status }))])
    if (x.status === 'published') await registerRedirect(paths.category(x.fullPath), paths.category(x.fullPath.replace(oldFull, newFull)));
  return c;
}

/* ---- Public reads ---- */
const PUBLIC_PRODUCT_FIELDS = 'name slug sku partNumbers kind images pricing trackStock shortDescription flags brand primaryCategory productType';
export async function listProducts({ category, brand, type, q, sort = 'new', page, limit, skip }, viewer) {
  const f = { status: 'published' };
  if (category) { const c = await Category.findOne({ fullPath: category, status: 'published' }); if (!c) return { items: [], total: 0 }; const ids = (await Category.find({ fullPath: new RegExp(`^${escapeRegex(c.fullPath)}(/|$)`) }).select('_id')).map((x) => x._id); f.categories = { $in: ids }; }
  if (brand) { const b = await Brand.findOne({ slug: brand, status: 'published' }); if (!b) return { items: [], total: 0 }; f.brand = b._id; }
  if (type) f.productType = type;
  const sorts = { new: { publishedAt: -1 }, 'price-asc': { 'pricing.publicPrice': 1 }, 'price-desc': { 'pricing.publicPrice': -1 }, name: { name: 1 } };
  const sortOrder = sorts[sort] ?? sorts.new;
  const { items, total } = q
    ? await rankedProducts({ filter: f, query: q, fields: PUBLIC_PRODUCT_FIELDS, sort: sortOrder, skip, limit })
    : await Promise.all([Product.find(f).select(PUBLIC_PRODUCT_FIELDS).sort({ ...sortOrder, _id: 1 }).skip(skip).limit(limit).lean(), Product.countDocuments(f)]).then(([items, total]) => ({ items, total }));
  const inv = new Map((await Inventory.find({ product: { $in: items.map((i) => i._id) } }).lean()).map((i) => [String(i.product), i]));
  return { items: items.map((p) => shape(p, viewer, inv.get(String(p._id)))), total, hasFilters: Boolean(brand || type || q || sort !== 'new') };
}
function shape(p, viewer, inv) {
  const price = resolvePrice(p, viewer);
  const { pricing, ...rest } = p; // never leak tier price tables
  return { ...rest, price: { status: price.status, amount: price.amount, canAddToCart: price.canAddToCart }, stock: stockStatus(inv, { tracked: p.trackStock }) };
}
export async function productPage(slug, viewer) {
  const p = await Product.findOne({ slug, status: 'published' }).populate('brand primaryCategory productType').lean();
  if (!p) return null; // caller consults redirect table, then 404
  const inv = await Inventory.findOne({ product: p._id }).lean();
  const links = await Compatibility.find({ product: p._id, status: 'verified' }).populate({ path: 'machineModel', match: { status: 'published' }, populate: { path: 'brand', select: 'slug name status' } }).lean();
  const models = links.filter(isPubliclyVisible).map((l) => l.machineModel).filter((m) => m && m.brand?.status === 'published').map((m) => ({ name: m.name, modelCode: m.modelCode, path: paths.model(m.brand.slug, m.slug) }));
  const related = await Product.find({ status: 'published', primaryCategory: p.primaryCategory._id, _id: { $ne: p._id } }).select(PUBLIC_PRODUCT_FIELDS).limit(8).lean();
  const price = resolvePrice(p, viewer), stock = stockStatus(inv, { tracked: p.trackStock });
  const rv = await reviewAggregate(p._id);
  const crumbs = [{ name: 'Trang chủ', path: '/' }, { name: p.primaryCategory.name, path: paths.category(p.primaryCategory.fullPath) }, { name: p.name }];
  const { pricing, ...pub } = p;
  return {
    product: { ...pub, brand: { name: p.brand.name, slug: p.brand.slug }, price: { status: price.status, amount: price.amount, canAddToCart: price.canAddToCart }, stock },
    reviews: rv, compatibleModels: models, related: related.map((r) => shape(r, viewer)),
    seo: {
      title: p.seo?.title ?? p.name, description: p.seo?.description ?? p.shortDescription, canonical: buildCanonical(env.siteUrl, p.seo?.canonicalOverridePath ?? paths.product(p.slug)),
      robots: robotsFor({ status: p.status, kind: 'product', seoRobots: p.seo?.robots }),
      jsonLd: [productJsonLd({ ...p, brandName: p.brand.name }, { baseUrl: env.siteUrl, price, stock, reviews: rv }), breadcrumbJsonLd(crumbs, env.siteUrl), faqJsonLd(p.faq)].filter(Boolean),
      breadcrumbs: crumbs,
    },
  };
}
