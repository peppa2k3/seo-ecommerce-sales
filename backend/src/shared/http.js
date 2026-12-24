import { DomainError } from './errors.js';
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
export const ok = (res, data, meta) => res.json({ success: true, data, ...(meta ? { meta } : {}) });
export const created = (res, data) => res.status(201).json({ success: true, data });
export function errorHandler(logger) {
  return (err, req, res, _next) => {
    if (err instanceof DomainError) return res.status(err.status).json({ success: false, error: { code: err.code, message: err.message, details: err.details } });
    if (err?.name === 'ZodError') return res.status(400).json({ success: false, error: { code: 'VALIDATION', message: 'Invalid input', details: err.issues } });
    if (err?.code === 11000) return res.status(409).json({ success: false, error: { code: 'DUPLICATE', message: 'Duplicate value', details: err.keyValue } });
    logger.error({ err, path: req.path }, 'unhandled');
    res.status(500).json({ success: false, error: { code: 'INTERNAL', message: 'Internal error' } });
  };
}
export const paging = (q) => { const page = Math.max(1, Number(q.page) || 1), limit = Math.min(100, Math.max(1, Number(q.limit) || 20)); return { page, limit, skip: (page - 1) * limit }; };
