import { Router } from 'express';
import multer from 'multer';
import * as svc from './media.service.js';
import { Media } from '../../models/index.js';
import { requirePermission } from '../../middleware/auth.js';
import { asyncHandler, ok, created, paging } from '../../shared/http.js';
import { DomainError } from '../../shared/errors.js';
import { audit } from '../audit.service.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: svc.MAX_BYTES, files: 1 } });
export function adminMediaRoutes() {
  const r = Router();
  r.get('/media', requirePermission('media:write'), asyncHandler(async (req, res) => { const { page, limit, skip } = paging(req.query); ok(res, await Media.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), { page, limit, total: await Media.countDocuments() }); }));
  r.post('/media', requirePermission('media:write'), (req, res, next) => upload.single('file')(req, res, (e) => (e ? next(new DomainError('UPLOAD_REJECTED', e.message, { status: 400 })) : next())),
    asyncHandler(async (req, res) => { if (!req.file) throw new DomainError('FILE_REQUIRED', 'file field is required', { status: 400 }); const m = await svc.saveImage(req.file.buffer, { alt: req.body.alt, userId: req.user.id }); await audit(req, 'media.upload', { kind: 'media', id: String(m._id) }, null, { url: m.url }); created(res, m); }));
  r.delete('/media/:id', requirePermission('media:write'), asyncHandler(async (req, res) => { await svc.removeMedia(req.params.id); await audit(req, 'media.delete', { kind: 'media', id: req.params.id }, null, null); ok(res, { deleted: true }); }));
  return r;
}
