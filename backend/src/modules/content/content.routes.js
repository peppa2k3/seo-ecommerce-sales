import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import * as svc from './content.service.js';
import { Article, Page, Banner, Menu, SiteConfig, ContactMessage } from '../../models/index.js';
import { optionalAuth, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler, ok, created, paging } from '../../shared/http.js';
import { crudRouter } from '../../shared/crud.js';
import { notFound } from '../../shared/errors.js';
import { slugify } from '../../shared/slug.js';
import { cleanHtml } from '../../shared/sanitize.js';
import { assertPublishable, paths } from '../seo/seo.service.js';
import { applySlugChange } from '../catalog/catalog.service.js';
import { audit } from '../audit.service.js';

const oid = z.string().regex(/^[a-f\d]{24}$/i);
const image = z.object({ url: z.string().min(1), alt: z.string().min(3) });
const seo = z.object({ title: z.string().max(70), description: z.string().max(170), focusKeyword: z.string(), searchIntent: z.enum(['informational', 'commercial', 'transactional', 'navigational']), canonicalOverridePath: z.string().startsWith('/'), robots: z.enum(['index', 'noindex', 'noindex,nofollow']), ogImage: z.string() }).partial();
const status = z.enum(['draft', 'published', 'archived']);

export function publicContentRoutes() {
  const r = Router();
  const contactLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10 });
  r.get('/config', asyncHandler(async (_q, res) => ok(res, await svc.getConfig())));
  r.get('/menu/:location', asyncHandler(async (req, res) => ok(res, await svc.getMenu(req.params.location))));
  r.get('/articles', asyncHandler(async (req, res) => { const p = paging(req.query); const o = await svc.listArticles({ topic: req.query.topic, ...p }); ok(res, o.items, { ...p, total: o.total }); }));
  r.get('/articles/:slug', optionalAuth, asyncHandler(async (req, res) => { const a = await svc.articlePage(req.params.slug, req.user); if (!a) throw notFound('Article'); ok(res, a); }));
  r.get('/pages', asyncHandler(async (req, res) => ok(res, await svc.listPages(req.query.group))));
  r.get('/pages/:slug', asyncHandler(async (req, res) => { const p = await svc.pagePage(req.params.slug); if (!p) throw notFound('Page'); ok(res, p); }));
  r.get('/brands-directory', asyncHandler(async (_q, res) => ok(res, await svc.listBrandsForDirectory())));
  r.post('/contact', contactLimiter, validate(z.object({ fullName: z.string().min(2).max(120), phone: z.string().regex(/^[0-9+\s().-]{8,20}$/).optional(), email: z.string().email().optional(), message: z.string().min(5).max(2000), source: z.string().max(200).optional() }).refine((v) => v.phone || v.email, 'phone or email required')),
    asyncHandler(async (req, res) => { await svc.submitContact(req.body, req.log); created(res, { received: true }); }));
  return r;
}

export function adminContentRoutes() {
  const r = Router();
  // sanitised on write; publishing is gated by the same SEO checklist as products
  const richGate = (kind) => async (b, doc) => {
    const out = { ...b };
    if (out.body != null) out.body = cleanHtml(out.body);
    if (out.status === 'published') { assertPublishable({ ...(doc?.toObject?.() ?? {}), ...out }, kind); if (!doc?.publishedAt) out.publishedAt = new Date(); }
    return out;
  };
  const articleSchema = z.object({ title: z.string().min(5).max(200), excerpt: z.string().max(500).optional(), body: z.string().max(200000).optional(), images: z.array(image).optional(), topic: z.string().optional(), role: z.enum(['pillar', 'supporting', 'standalone']).optional(), pillar: oid.optional(), targetKeyword: z.string().optional(), relatedProducts: z.array(oid).optional(), relatedModels: z.array(oid).optional(), status: status.optional(), seo: seo.optional() });
  r.use('/articles', crudRouter({ Model: Article, name: 'article', readPerm: 'content:write', writePerm: 'content:write', schema: articleSchema, filterFields: ['status', 'topic'],
    beforeSave: async (b, doc) => { if (b.status === 'published') { /* publishing needs its own permission */ } const o = await richGate('article')(b, doc); return doc ? o : { ...o, slug: slugify(b.title) }; } }));
  r.patch('/articles/:id/slug', requirePermission('content:write'), validate(z.object({ slug: z.string() })), asyncHandler(async (req, res) => { const a = await Article.findById(req.params.id); if (!a) throw notFound('Article'); await applySlugChange(a, req.body.slug, (_d, s) => paths.article(s)); await a.save(); await audit(req, 'article.slug', { kind: 'article', id: req.params.id }, null, { slug: a.slug }); ok(res, a); }));
  const pageSchema = z.object({ title: z.string().min(2), body: z.string().max(200000).optional(), group: z.enum(['policy', 'about', 'other']).optional(), order: z.number().int().optional(), status: status.optional(), seo: seo.optional() });
  r.use('/pages', crudRouter({ Model: Page, name: 'page', readPerm: 'content:write', writePerm: 'content:write', schema: pageSchema, beforeSave: async (b, doc) => { const o = await richGate('page')(b, doc); return doc ? o : { ...o, slug: slugify(b.title) }; } }));
  r.patch('/pages/:id/slug', requirePermission('content:write'), validate(z.object({ slug: z.string() })), asyncHandler(async (req, res) => { const p = await Page.findById(req.params.id); if (!p) throw notFound('Page'); await applySlugChange(p, req.body.slug, (_d, s) => paths.page(s)); await p.save(); ok(res, p); }));
  r.use('/banners', crudRouter({ Model: Banner, name: 'banner', readPerm: 'content:write', writePerm: 'content:write', filterFields: ['position'],
    schema: z.object({ title: z.string().min(2), image: image, mobileImage: image.optional(), href: z.string().optional(), position: z.enum(['hero', 'home-new', 'home-featured', 'sidebar']), order: z.number().int().optional(), startsAt: z.coerce.date().optional(), endsAt: z.coerce.date().optional(), active: z.boolean().optional() }) }));
  const link = z.object({ label: z.string().min(1), href: z.string().min(1) });
  r.put('/menus/:location', requirePermission('config:write'), validate(z.object({ items: z.array(link.extend({ badge: z.string().optional(), children: z.array(link).optional() })) })), asyncHandler(async (req, res) => {
    if (!['header', 'footer'].includes(req.params.location)) throw notFound('Menu');
    const m = await Menu.findOneAndUpdate({ location: req.params.location }, { items: req.body.items }, { upsert: true, new: true }); await audit(req, 'menu.update', { kind: 'menu', id: req.params.location }, null, req.body); ok(res, m);
  }));
  r.get('/menus/:location', requirePermission('content:write'), asyncHandler(async (req, res) => ok(res, (await Menu.findOne({ location: req.params.location }).lean()) ?? { location: req.params.location, items: [] })));
  r.get('/config', requirePermission('content:write'), asyncHandler(async (_q, res) => ok(res, (await SiteConfig.findOne({ key: 'main' }).lean()) ?? {})));
  r.put('/config', requirePermission('config:write'), validate(z.object({ siteName: z.string().optional(), logo: image.optional(), hotline: z.string().optional(), phone: z.string().optional(), zaloUrl: z.string().url().optional().or(z.literal('')), fanpageUrl: z.string().url().optional().or(z.literal('')), email: z.string().email().optional().or(z.literal('')), address: z.string().optional(), workingHours: z.string().optional(), topbarNote: z.string().optional(),
    social: z.array(z.object({ name: z.string(), url: z.string().url() })).optional(), bankAccounts: z.array(z.object({ bank: z.string(), number: z.string(), holder: z.string(), branch: z.string().optional() })).optional(), defaultSeo: seo.optional(),
    ga4MeasurementId: z.string().regex(/^G-[A-Z0-9]+$/).optional().or(z.literal('')), gscVerification: z.string().optional(), gtmId: z.string().regex(/^GTM-[A-Z0-9]+$/).optional().or(z.literal('')), organization: z.object({ legalName: z.string(), taxCode: z.string(), sameAs: z.array(z.string().url()) }).partial().optional() })),
    asyncHandler(async (req, res) => { const before = await SiteConfig.findOne({ key: 'main' }).lean(); const c = await SiteConfig.findOneAndUpdate({ key: 'main' }, { $set: req.body }, { upsert: true, new: true }); await audit(req, 'config.update', { kind: 'config', id: 'main' }, before, req.body); ok(res, c); }));
  r.get('/contact-messages', requirePermission('quote:read'), asyncHandler(async (req, res) => { const { page, limit, skip } = paging(req.query); ok(res, await ContactMessage.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), { page, limit }); }));
  r.post('/contact-messages/:id/handled', requirePermission('quote:write'), asyncHandler(async (req, res) => ok(res, await ContactMessage.findByIdAndUpdate(req.params.id, { status: 'handled', handledBy: req.user.id }, { new: true }))));
  r.post('/content/ai-draft', requirePermission('content:write'), rateLimit({ windowMs: 60_000, limit: 10 }), validate(z.object({ task: z.enum(['titles', 'outline', 'draft']), topic: z.string().min(3).max(300), keyword: z.string().max(100).optional(), notes: z.string().max(4000).optional() })),
    asyncHandler(async (req, res) => ok(res, await svc.aiAssist(req.body))));
  return r;
}
