import { Router } from 'express';
import { env } from '../../config/env.js';
import { z } from 'zod';
import * as svc from './seo.service.js';
import { Redirect, AuditLog, User, Role } from '../../models/index.js';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler, ok, created, paging } from '../../shared/http.js';
import { crudRouter } from '../../shared/crud.js';
import { PERMISSIONS } from '../../domain/rbac.js';
import { DomainError, notFound } from '../../shared/errors.js';
import { audit } from '../audit.service.js';
import { overview } from '../reports/reports.service.js';

/** Served by the web tier at /sitemap.xml, /sitemaps/:name-:n.xml, /robots.txt (proxied/rewritten to these). */
export function publicSeoRoutes() {
  const r = Router();
  r.get('/sitemap.xml', asyncHandler(async (_q, res) => res.type('application/xml').send(await svc.sitemapIndexXml())));
  r.get('/sitemaps/:name-:n.xml', asyncHandler(async (req, res) => res.type('application/xml').send(await svc.sitemapXml(req.params.name, Number(req.params.n)))));
  r.get('/robots.txt', (_q, res) => res.type('text/plain').send(env.isStaging ? 'User-agent: *\nDisallow: /\n' : svc.robotsTxt()));
  r.get('/feeds/merchant.xml', asyncHandler(async (_q, res) => res.type('application/xml').send((await svc.merchantFeedXml()).xml)));
  r.get('/seo/redirect', validate(z.object({ path: z.string().startsWith('/') }), 'query'), asyncHandler(async (req, res) => ok(res, await svc.lookupRedirect(req.query.path)))); // web tier calls this on 404
  return r;
}

export function adminSeoRoutes() {
  const r = Router();
  r.get('/feeds/merchant/report', requirePermission('seo:read'), asyncHandler(async (_q, res) => { const { included, skipped } = await svc.merchantFeedXml(); ok(res, { included, skipped }); }));
  r.get('/reports/overview', requirePermission('report:read'), asyncHandler(async (req, res) => ok(res, await overview({ days: Math.min(365, Number(req.query.days) || 30) }))));
  r.get('/seo/audit', requirePermission('seo:read'), asyncHandler(async (_q, res) => ok(res, await svc.auditPublished())));
  r.get('/redirects', requirePermission('seo:read'), asyncHandler(async (req, res) => { const { page, limit, skip } = paging(req.query); ok(res, await Redirect.find().sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(), { page, limit, total: await Redirect.countDocuments() }); }));
  r.post('/redirects', requirePermission('redirect:write'), validate(z.object({ from: z.string().startsWith('/'), to: z.string().startsWith('/'), code: z.union([z.literal(301), z.literal(302), z.literal(307), z.literal(308)]).default(301) })),
    asyncHandler(async (req, res) => { await svc.registerRedirect(req.body.from, req.body.to, { code: req.body.code, auto: false }); await audit(req, 'redirect.create', { kind: 'redirect', id: req.body.from }, null, req.body); created(res, req.body); }));
  r.delete('/redirects/:id', requirePermission('redirect:write'), asyncHandler(async (req, res) => { const d = await Redirect.findByIdAndDelete(req.params.id); if (!d) throw notFound('Redirect'); await audit(req, 'redirect.delete', { kind: 'redirect', id: req.params.id }, d.toObject(), null); ok(res, { deleted: true }); }));
  // RBAC admin
  r.get('/permissions', requirePermission('role:write'), (_q, res) => ok(res, PERMISSIONS));
  r.use('/roles', crudRouter({ Model: Role, name: 'role', readPerm: 'user:read', writePerm: 'role:write',
    schema: z.object({ name: z.string().min(2).max(40), permissions: z.array(z.enum(PERMISSIONS)) }),
    beforeSave: async (b, doc) => { if (doc?.isSystem) throw new DomainError('SYSTEM_ROLE_LOCKED', 'System roles cannot be edited', { status: 403 }); return b; } }));
  r.get('/users', requirePermission('user:read'), asyncHandler(async (req, res) => { const { page, limit, skip } = paging(req.query); ok(res, await User.find().select('-passwordHash').populate('roles', 'name').skip(skip).limit(limit).lean(), { page, limit, total: await User.countDocuments() }); }));
  r.patch('/users/:id', requirePermission('user:write'), validate(z.object({ roles: z.array(z.string().regex(/^[a-f\d]{24}$/i)).optional(), status: z.enum(['active', 'suspended']).optional(), tier: z.string().optional() })),
    asyncHandler(async (req, res) => {
      if (req.params.id === req.user.id && req.body.status === 'suspended') throw new DomainError('SELF_SUSPEND', 'You cannot suspend yourself');
      const before = await User.findById(req.params.id).select('roles status tier').lean(); if (!before) throw notFound('User');
      const u = await User.findByIdAndUpdate(req.params.id, req.body, { new: true }).select('-passwordHash'); await audit(req, 'user.update', { kind: 'user', id: req.params.id }, before, req.body); ok(res, u);
    }));
  r.get('/audit-logs', requirePermission('audit:read'), asyncHandler(async (req, res) => { const { page, limit, skip } = paging(req.query); const f = {}; if (req.query.action) f.action = req.query.action; ok(res, await AuditLog.find(f).sort({ at: -1 }).skip(skip).limit(limit).lean(), { page, limit }); }));
  return r;
}
