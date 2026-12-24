import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, Role } from '../models/index.js';
import { unauthorized, forbidden } from '../shared/errors.js';
import { hasAll } from '../domain/rbac.js';
import { asyncHandler } from '../shared/http.js';

async function load(req) {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return null;
  let payload;
  try { payload = jwt.verify(h.slice(7), env.accessSecret, { algorithms: ['HS256'] }); } catch { throw unauthorized('Invalid or expired token'); }
  const user = await User.findById(payload.sub).populate({ path: 'roles', model: Role });
  if (!user || user.status !== 'active') throw unauthorized('Account unavailable');
  // permissions resolved from DB on each request => role changes/suspension apply immediately
  return { id: String(user._id), tier: user.tier, email: user.email, permissions: [...new Set(user.roles.flatMap((r) => r.permissions))] };
}
export const optionalAuth = asyncHandler(async (req, _res, next) => { req.user = await load(req); next(); });
export const requireAuth = asyncHandler(async (req, _res, next) => { req.user = await load(req); if (!req.user) throw unauthorized(); next(); });
export const requirePermission = (...perms) => [requireAuth, (req, _res, next) => (hasAll(req.user.permissions, perms) ? next() : next(forbidden(`Missing permission: ${perms.join(', ')}`)))];
