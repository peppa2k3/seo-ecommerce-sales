import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import * as svc from './auth.service.js';
import { asyncHandler, ok, created } from '../../shared/http.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/auth.js';
import { env } from '../../config/env.js';

const COOKIE = 'rt';
const cookieOpts = { httpOnly: true, secure: env.isProd, sameSite: 'strict', path: '/api/v1/auth', maxAge: env.refreshTtlDays * 864e5 };
const ctx = (req) => ({ ip: req.ip, ua: req.get('user-agent') });
const hint = { httpOnly: false, secure: env.isProd, sameSite: 'strict', path: '/', maxAge: env.refreshTtlDays * 864e5 }; // readable 'logged in' flag, carries NO secret
const pwd = z.string().min(10).max(128);

export function authRoutes(notifier) {
  const r = Router();
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
  r.post('/register', limiter, validate(z.object({ email: z.string().email(), password: pwd, fullName: z.string().min(2).max(120), phone: z.string().max(20).optional() })),
    asyncHandler(async (req, res) => created(res, await svc.register(req.body, ctx(req), notifier))));
  r.post('/login', limiter, validate(z.object({ email: z.string().email(), password: z.string().min(1) })), asyncHandler(async (req, res) => {
    const t = await svc.login(req.body, ctx(req)); res.cookie(COOKIE, t.refreshToken, cookieOpts); res.cookie('li', '1', hint); ok(res, { accessToken: t.accessToken });
  }));
  // CSRF note: refresh cookie is SameSite=Strict + path-scoped; endpoint needs no body and returns token only to same-site JS.
  r.post('/refresh', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }), asyncHandler(async (req, res) => {
    const t = await svc.refresh(req.cookies?.[COOKIE] ?? '', ctx(req)); res.cookie(COOKIE, t.refreshToken, cookieOpts); res.cookie('li', '1', hint); ok(res, { accessToken: t.accessToken });
  }));
  r.post('/logout', asyncHandler(async (req, res) => { await svc.logout(req.cookies?.[COOKIE]); res.clearCookie(COOKIE, { path: cookieOpts.path }); res.clearCookie('li', { path: '/' }); ok(res, { loggedOut: true }); }));
  r.post('/password/forgot', limiter, validate(z.object({ email: z.string().email() })), asyncHandler(async (req, res) => { await svc.requestPasswordReset(req.body.email, notifier); ok(res, { sent: true }); }));
  r.post('/password/reset', limiter, validate(z.object({ token: z.string().min(20), password: pwd })), asyncHandler(async (req, res) => { await svc.resetPassword(req.body.token, req.body.password); ok(res, { reset: true }); }));
  r.post('/email/verify', limiter, validate(z.object({ token: z.string().min(20) })), asyncHandler(async (req, res) => { await svc.verifyEmail(req.body.token); ok(res, { verified: true }); }));
  r.get('/me', requireAuth, (req, res) => ok(res, req.user));
  return r;
}
