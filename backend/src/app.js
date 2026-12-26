import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import { env } from './config/env.js';
import { errorHandler } from './shared/http.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { publicCatalogRoutes, adminCatalogRoutes } from './modules/catalog/catalog.routes.js';
import { publicSalesRoutes, adminSalesRoutes } from './modules/sales/sales.routes.js';
import { publicSeoRoutes, adminSeoRoutes } from './modules/seo/seo.routes.js';
import { publicContentRoutes, adminContentRoutes } from './modules/content/content.routes.js';
import { adminMediaRoutes } from './modules/media/media.routes.js';

export function createApp({ logger, notifier }) {
  const app = express();
  app.set('trust proxy', 1); // behind Nginx
  app.disable('x-powered-by');
  app.use((req, _res, next) => { req.id = req.get('x-request-id') ?? crypto.randomUUID(); next(); });
  app.use((req, _res, next) => { req.log = logger; next(); });
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  if (!env.isProd || env.isStaging) app.use(env.mediaBaseUrl, express.static(env.uploadDir, { maxAge: '1h' })); // prod: served by Nginx
  app.use(cors({ origin: (o, cb) => cb(null, !o || env.corsOrigins.includes(o)), credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }));

  app.get('/healthz', async (_q, res) => {
    res.set('Cache-Control','no-store');
    try {
      if (mongoose.connection.readyState !== 1) throw new Error('not connected');
      const hello = await mongoose.connection.db.admin().command({ hello: 1, maxTimeMS: 2000 });
      if (!hello.isWritablePrimary || !hello.setName) throw new Error('not writable replica primary');
      if (!(await mongoose.connection.db.collection('roles').findOne({name:'admin',isSystem:true},{projection:{_id:1},maxTimeMS:2000}))) throw new Error('bootstrap not ready');
      return res.json({ ok: true });
    } catch { return res.status(503).json({ ok: false }); }
  });
  if (env.isStaging) app.use((_q,res,next) => { res.set('X-Robots-Tag','noindex, nofollow'); next(); });
  app.use('/', publicSeoRoutes());
  const v1 = express.Router();
  if (env.isStaging) {
    const blocked = (_q,res) => res.status(403).json({ success:false,error:{code:'STAGING_DISABLED',message:'Giao dịch và email đã tắt trên staging.'} });
    v1.use('/shop', blocked);
    v1.use('/auth', (req,res,next) => {
      if (['/login','/refresh','/logout','/me'].includes(req.path.toLowerCase().replace(/\/$/,''))) return next();
      return blocked(req,res);
    });
    v1.use('/catalog', (req,res,next) => ['GET','HEAD'].includes(req.method) ? next() : blocked(req,res));
    v1.use('/content', (req,res,next) => ['GET','HEAD'].includes(req.method) ? next() : blocked(req,res));
    v1.post(['/admin/content/ai-draft','/admin/quotes/:id/email'], blocked);
  }
  v1.use('/auth', authRoutes(notifier));
  v1.use('/catalog', publicCatalogRoutes());
  v1.use('/shop', publicSalesRoutes());
  v1.use('/content', publicContentRoutes());
  v1.use('/admin', adminCatalogRoutes(), adminSalesRoutes(), adminSeoRoutes(), adminContentRoutes(), adminMediaRoutes());
  app.use('/api/v1', v1);

  app.use((_q, res) => res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found' } }));
  app.use(errorHandler(logger));
  return app;
}
