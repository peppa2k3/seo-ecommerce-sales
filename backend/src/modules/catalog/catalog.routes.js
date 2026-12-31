import { Router } from 'express';
import { z } from 'zod';
import * as svc from './catalog.service.js';
import * as machines from './machine.service.js';
import { Category, Brand, ProductType, MachineModel, Product, Compatibility } from '../../models/index.js';
import { lookupRedirect, assertPublishable, registerRedirect, paths } from '../seo/seo.service.js';
import { optionalAuth, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler, ok, created, paging } from '../../shared/http.js';
import { DomainError, notFound } from '../../shared/errors.js';
import { crudRouter } from '../../shared/crud.js';
import { audit } from '../audit.service.js';
import { slugify } from '../../shared/slug.js';
import * as store from './storefront.service.js';
import { requireAuth } from '../../middleware/auth.js';
import { Review } from '../../models/index.js';
import { applySlugChange } from './catalog.service.js';

const oid = z.string().regex(/^[a-f\d]{24}$/i);
const seo = z.object({ title: z.string().max(70), description: z.string().max(170), focusKeyword: z.string().optional(), searchIntent: z.enum(['informational', 'commercial', 'transactional', 'navigational']).optional(), canonicalOverridePath: z.string().startsWith('/').optional(), robots: z.enum(['index', 'noindex', 'noindex,nofollow']).optional(), ogImage: z.string().url().optional() }).partial();
const image = z.object({ url: z.string().url(), alt: z.string().min(3), order: z.number().int().optional() });
const productBody = z.object({
  name: z.string().min(3).max(200), slug: z.string().optional(), sku: z.string().min(1).max(64), partNumbers: z.array(z.string()).default([]),
  kind: z.enum(['machine', 'part', 'consumable', 'accessory', 'other']), productType: oid.optional(), brand: oid, primaryCategory: oid, categories: z.array(oid).optional(),
  shortDescription: z.string().max(500).optional(), description: z.string().max(50000).optional(), specs: z.array(z.object({ key: z.string(), value: z.string() })).optional(),
  images: z.array(image).optional(), faq: z.array(z.object({ question: z.string(), answer: z.string() })).optional(), trackStock: z.boolean().optional(), seo: seo.optional(), flags: z.object({ isNew: z.boolean(), isFeatured: z.boolean() }).partial().optional(),
  pricing: z.object({ mode: z.enum(['public', 'account', 'quote']), publicPrice: z.number().int().positive().optional(), tierPrices: z.array(z.object({ tier: z.string(), price: z.number().int().positive() })).optional() })
    .refine((p) => p.mode !== 'public' || p.publicPrice, 'publicPrice required when mode=public').refine((p) => p.mode !== 'account' || p.tierPrices?.length, 'tierPrices required when mode=account'),
});

/** Public storefront API. If a slug has moved, respond with the redirect so the web tier can 301. */
export function publicCatalogRoutes() {
  const r = Router();
  r.get('/products', validate(z.object({ category: z.string().max(200).optional(), brand: z.string().max(128).optional(), type: oid.optional(), q: z.string().trim().max(60).optional(), sort: z.enum(['new', 'price-asc', 'price-desc', 'name']).optional(), page: z.string().regex(/^\d{1,6}$/).optional(), limit: z.string().regex(/^\d{1,3}$/).optional() }), 'query'), optionalAuth, asyncHandler(async (req, res) => { const p = paging(req.query); const out = await svc.listProducts({ ...req.query, ...p }, req.user); ok(res, out.items, { ...p, total: out.total, robots: out.hasFilters ? 'noindex,follow' : 'index,follow' }); }));
  r.get('/products/:slug', optionalAuth, asyncHandler(async (req, res) => {
    const page = await svc.productPage(req.params.slug, req.user);
    if (page) return ok(res, page);
    const red = await lookupRedirect(paths.product(req.params.slug));
    if (red) return res.status(red.code).json({ success: true, redirect: red });
    throw notFound('Product');
  }));
  r.get('/home', optionalAuth, asyncHandler(async (req, res) => ok(res, await store.homeData(req.user))));
  r.get('/suggest', validate(z.object({ q: z.string().min(2).max(60) }), 'query'), asyncHandler(async (req, res) => { const [matches, products] = await Promise.all([machines.search(req.query.q, { includeProducts: false }), store.suggest(req.query.q)]); ok(res, { models: matches.models, products }); }));
  r.get('/category', validate(z.object({ path: z.string().min(1).max(200) }), 'query'), asyncHandler(async (req, res) => { const c = await store.categoryPage(req.query.path.toLowerCase()); if (!c) throw notFound('Category'); ok(res, c); }));
  r.get('/brands/:slug', asyncHandler(async (req, res) => { const b = await store.brandPage(req.params.slug); if (!b) throw notFound('Brand'); ok(res, b); }));
  r.get('/products/:slug/reviews', asyncHandler(async (req, res) => { const p = await Product.findOne({ slug: req.params.slug, status: 'published' }).select('_id'); if (!p) throw notFound('Product'); ok(res, await store.reviewsOf(p._id)); }));
  r.get('/categories', asyncHandler(async (_q, res) => ok(res, await Category.find({ status: 'published' }).sort({ level: 1, order: 1 }).select('name slug fullPath parent level').lean())));
  r.get('/brands', asyncHandler(async (_q, res) => ok(res, await Brand.find({ status: 'published' }).sort({ name: 1 }).select('name slug logo').lean())));
  r.get('/product-types', asyncHandler(async (_q, res) => ok(res, await ProductType.find().sort({ order: 1 }).lean())));
  // "Tìm theo máy"
  r.get('/machines/brands/:brand/models', asyncHandler(async (req, res) => ok(res, await machines.modelsOfBrand(req.params.brand))));
  r.get('/machines/models/:modelId/types', validate(z.object({ modelId: oid }), 'params'), asyncHandler(async (req, res) => ok(res, await machines.typesOfModel(req.params.modelId))));
  r.get('/machines/models/:modelId/products', optionalAuth, asyncHandler(async (req, res) => ok(res, await machines.productsForModel(req.params.modelId, req.query.type, req.user))));
  r.get('/machines/search', validate(z.object({ q: z.string().min(2).max(60) }), 'query'), asyncHandler(async (req, res) => ok(res, await machines.search(req.query.q))));
  r.get('/machines/:brand/:slug', optionalAuth, asyncHandler(async (req, res) => {
    const page = await machines.modelLanding(req.params.brand, req.params.slug, req.user); if (!page) throw notFound('Machine model');
    ok(res, page);
  }));
  return r;
}

export function adminCatalogRoutes() {
  const r = Router();
  r.get('/categories', requirePermission('product:read'), asyncHandler(async (req, res) => { const { page, limit, skip } = paging({ limit: 200, ...req.query }); ok(res, await Category.find().sort({ fullPath: 1 }).skip(skip).limit(limit).lean(), { page, limit, total: await Category.countDocuments() }); }));
  r.get('/categories/:id', requirePermission('product:read'), asyncHandler(async (req, res) => { const c = await Category.findById(req.params.id).lean(); if (!c) throw notFound('Category'); ok(res, c); }));
  r.patch('/categories/:id', requirePermission('category:write'), validate(z.object({ name: z.string().min(2), description: z.string(), order: z.number().int(), seo }).partial()), asyncHandler(async (req, res) => {
    const c = await Category.findById(req.params.id); if (!c) throw notFound('Category'); Object.assign(c, req.body); if (c.status === 'published') assertPublishable(c, 'category'); await c.save(); await audit(req, 'category.update', { kind: 'category', id: req.params.id }, null, req.body); ok(res, c);
  }));
  r.get('/products/:id', requirePermission('product:read'), asyncHandler(async (req, res) => { const p = await Product.findById(req.params.id).lean(); if (!p) throw notFound('Product'); ok(res, p); }));
  r.get('/reviews', requirePermission('review:moderate'), asyncHandler(async (req, res) => { const { page, limit, skip } = paging(req.query); const f = { status: req.query.status ?? 'pending' }; ok(res, await Review.find(f).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('product', 'name sku').populate('user', 'fullName email').lean(), { page, limit, total: await Review.countDocuments(f) }); }));
  r.post('/reviews/:id/moderate', requirePermission('review:moderate'), validate(z.object({ status: z.enum(['approved', 'rejected']) })), asyncHandler(async (req, res) => { const rv = await store.moderateReview(req.params.id, req.body.status, req.user.id); await audit(req, 'review.moderate', { kind: 'review', id: req.params.id }, null, req.body); ok(res, rv); }));
  // Products
  r.get('/products', requirePermission('product:read'), asyncHandler(async (req, res) => { const { page, limit, skip } = paging(req.query); const f = req.query.status ? { status: req.query.status } : {}; ok(res, await Product.find(f).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(), { page, limit, total: await Product.countDocuments(f) }); }));
  r.post('/products', requirePermission('product:write'), validate(productBody), asyncHandler(async (req, res) => { const p = await svc.createProduct(req.body); await audit(req, 'product.create', { kind: 'product', id: String(p._id) }, null, p.toObject()); created(res, p); }));
  r.patch('/products/:id', requirePermission('product:write'), validate(productBody.partial()), asyncHandler(async (req, res) => { const p = await svc.updateProduct(req.params.id, req.body); await audit(req, 'product.update', { kind: 'product', id: req.params.id }, null, p.toObject()); ok(res, p); }));
  r.post('/products/:id/publish', requirePermission('product:publish'), asyncHandler(async (req, res) => { const p = await svc.setProductStatus(req.params.id, 'published'); await audit(req, 'product.publish', { kind: 'product', id: req.params.id }, null, { status: 'published' }); ok(res, p); }));
  r.post('/products/:id/unpublish', requirePermission('product:publish'), asyncHandler(async (req, res) => { const p = await svc.setProductStatus(req.params.id, 'draft'); await audit(req, 'product.unpublish', { kind: 'product', id: req.params.id }, null, { status: 'draft' }); ok(res, p); }));
  // Categories
  r.post('/categories', requirePermission('category:write'), validate(z.object({ name: z.string().min(2), slug: z.string().optional(), parent: oid.optional(), description: z.string().optional(), order: z.number().int().optional(), seo: seo.optional() })), asyncHandler(async (req, res) => { const c = await svc.createCategory(req.body); await audit(req, 'category.create', { kind: 'category', id: String(c._id) }, null, c.toObject()); created(res, c); }));
  r.patch('/categories/:id/slug', requirePermission('category:write'), validate(z.object({ slug: z.string().min(1) })), asyncHandler(async (req, res) => ok(res, await svc.renameCategorySlug(req.params.id, req.body.slug))));
  r.post('/categories/:id/publish', requirePermission('category:write'), asyncHandler(async (req, res) => {
    const c = await Category.findById(req.params.id); if (!c) throw notFound('Category');
    if (c.parent && (await Category.findById(c.parent)).status !== 'published') throw new DomainError('PARENT_NOT_PUBLISHED', 'Publish parent category first');
    assertPublishable(c, 'category'); c.status = 'published'; await c.save(); await audit(req, 'category.publish', { kind: 'category', id: String(c._id) }, null, { status: 'published' }); ok(res, c);
  }));
  // Brands / models / types via generic CRUD (slug rename through dedicated endpoint to guarantee redirects)
  const gate = (kind) => async (b, doc) => { const merged = { ...(doc?.toObject?.() ?? {}), ...b }; if (b.status === 'published') assertPublishable(merged, kind); return b; };
  const brandSchema = z.object({ name: z.string().min(1), description: z.string().optional(), logo: image.optional(), seo: seo.optional(), status: z.enum(['draft', 'published', 'archived']).optional() });
  r.use('/brands', crudRouter({ Model: Brand, name: 'brand', readPerm: 'product:read', writePerm: 'brand:write', schema: brandSchema, beforeSave: async (b, doc) => { await gate('brand')(b, doc); return doc ? b : { ...b, slug: slugify(b.name) }; } }));
  r.patch('/brands/:id/slug', requirePermission('brand:write'), validate(z.object({ slug: z.string() })), asyncHandler(async (req, res) => { const b = await Brand.findById(req.params.id); if (!b) throw notFound('Brand'); await applySlugChange(b, req.body.slug, (_d, s) => paths.brand(s)); await b.save(); ok(res, b); }));
  r.use('/product-types', crudRouter({ Model: ProductType, name: 'productType', readPerm: 'product:read', writePerm: 'category:write', schema: z.object({ name: z.string().min(2), order: z.number().int().optional() }), beforeSave: async (b, doc) => (doc ? b : { ...b, slug: slugify(b.name) }) }));
  const modelSchema = z.object({ brand: oid, name: z.string().min(1), modelCode: z.string().min(1), aliases: z.array(z.string()).optional(), series: z.string().optional(), machineProduct: oid.optional(), seo: seo.optional(), status: z.enum(['draft', 'published', 'archived']).optional() });
  r.use('/machine-models', crudRouter({ Model: MachineModel, name: 'machineModel', readPerm: 'product:read', writePerm: 'machine:write', schema: modelSchema, filterFields: ['brand', 'status'], beforeSave: async (b, doc) => { await gate('machineModel')(b, doc); return doc ? b : { ...b, slug: slugify(b.modelCode) }; } }));
  // Compatibility
  r.get('/compatibility', requirePermission('product:read'), asyncHandler(async (req, res) => { const f = {}; for (const k of ['product', 'machineModel', 'status']) if (req.query[k]) f[k] = req.query[k]; ok(res, await Compatibility.find(f).limit(200).lean()); }));
  r.post('/compatibility', requirePermission('compat:write'), validate(z.object({ product: oid, machineModel: oid })), asyncHandler(async (req, res) => created(res, await machines.upsertLink(req.body))));
  r.post('/compatibility/:id/verify', requirePermission('compat:verify'), validate(z.object({ status: z.enum(['unverified', 'verified', 'rejected']), evidence: z.object({ source: z.string(), note: z.string() }).optional() })),
    asyncHandler(async (req, res) => { const l = await machines.verifyLink(req.params.id, req.body, req.user.id); await audit(req, 'compat.verify', { kind: 'compat', id: req.params.id }, null, { status: l.status, evidence: l.evidence }); ok(res, l); }));
  r.delete('/compatibility/:id', requirePermission('compat:write'), asyncHandler(async (req, res) => { await Compatibility.findByIdAndDelete(req.params.id); ok(res, { deleted: true }); }));
  return r;
}
