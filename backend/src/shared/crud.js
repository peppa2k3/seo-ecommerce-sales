import { Router } from 'express';
import { requirePermission } from '../middleware/auth.js';
import { asyncHandler, ok, created, paging } from './http.js';
import { notFound } from './errors.js';
import { audit } from '../modules/audit.service.js';
import { validate } from '../middleware/validate.js';

/** Admin CRUD with audit trail. Entities with slugs/special rules use their own services instead. */
export function crudRouter({ Model, name, readPerm, writePerm, schema, partial, beforeSave, filterFields = [] }) {
  const r = Router();
  r.get('/', requirePermission(readPerm), asyncHandler(async (req, res) => {
    const { page, limit, skip } = paging(req.query);
    const f = Object.fromEntries(filterFields.filter((k) => req.query[k] != null).map((k) => [k, req.query[k]]));
    const [items, total] = await Promise.all([Model.find(f).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Model.countDocuments(f)]);
    ok(res, items, { page, limit, total });
  }));
  r.get('/:id', requirePermission(readPerm), asyncHandler(async (req, res) => { const d = await Model.findById(req.params.id).lean(); if (!d) throw notFound(name); ok(res, d); }));
  r.post('/', requirePermission(writePerm), validate(schema), asyncHandler(async (req, res) => {
    const data = beforeSave ? await beforeSave(req.body) : req.body; const d = await Model.create(data);
    await audit(req, `${name}.create`, { kind: name, id: String(d._id) }, null, d.toObject()); created(res, d);
  }));
  r.patch('/:id', requirePermission(writePerm), validate(partial ?? (schema.partial ? schema.partial() : schema)), asyncHandler(async (req, res) => {
    const d = await Model.findById(req.params.id); if (!d) throw notFound(name);
    const before = d.toObject(); Object.assign(d, beforeSave ? await beforeSave(req.body, d) : req.body); await d.save();
    await audit(req, `${name}.update`, { kind: name, id: String(d._id) }, before, d.toObject()); ok(res, d);
  }));
  r.delete('/:id', requirePermission(writePerm), asyncHandler(async (req, res) => {
    const d = await Model.findByIdAndDelete(req.params.id); if (!d) throw notFound(name);
    await audit(req, `${name}.delete`, { kind: name, id: String(d._id) }, d.toObject(), null); ok(res, { deleted: true });
  }));
  return r;
}
