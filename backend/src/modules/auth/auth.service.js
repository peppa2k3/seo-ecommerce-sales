import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { User, Role, Session, OneTimeToken, LoginHistory } from '../../models/index.js';
import { DomainError, unauthorized } from '../../shared/errors.js';

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const rand = () => crypto.randomBytes(48).toString('base64url');
const MAX_FAILS = 5, LOCK_MIN = 15;

const signAccess = (u) => jwt.sign({ sub: String(u._id) }, env.accessSecret, { algorithm: 'HS256', expiresIn: `${env.accessTtlMin}m` });
async function issueSession(user, ctx, family = crypto.randomUUID()) {
  const refresh = rand();
  await Session.create({ user: user._id, family, tokenHash: sha(refresh), userAgent: ctx.ua, ip: ctx.ip, expiresAt: new Date(Date.now() + env.refreshTtlDays * 864e5) });
  return { accessToken: signAccess(user), refreshToken: refresh };
}

export async function register({ email, password, fullName, phone }, ctx, notifier) {
  if (await User.exists({ email: email.toLowerCase() })) throw new DomainError('EMAIL_TAKEN', 'Email already registered', { status: 409 });
  const customer = await Role.findOne({ name: 'customer' }); // seeded by seed-rbac
  if (!customer) throw new DomainError('RBAC_NOT_SEEDED', 'Run seed:rbac first', { status: 500 });
  const user = await User.create({ email, fullName, phone, passwordHash: await bcrypt.hash(password, 12), roles: [customer._id] });
  const token = await oneTime(user, 'verify', 24 * 60);
  await notifier.send('verify-email', user.email, { token });
  return { id: user._id, email: user.email };
}

export async function login({ email, password }, ctx) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  const log = (success) => LoginHistory.create({ user: user?._id, email, success, ip: ctx.ip, userAgent: ctx.ua });
  if (user?.lockedUntil && user.lockedUntil > new Date()) { await log(false); throw new DomainError('ACCOUNT_LOCKED', 'Too many attempts, try later', { status: 429 }); }
  const valid = user && user.status === 'active' && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) {
    if (user) { user.failedLogins += 1; if (user.failedLogins >= MAX_FAILS) { user.lockedUntil = new Date(Date.now() + LOCK_MIN * 60000); user.failedLogins = 0; } await user.save(); }
    await log(false); throw unauthorized('Invalid credentials'); // same message for unknown email / bad password
  }
  user.failedLogins = 0; user.lockedUntil = undefined; user.lastLoginAt = new Date(); await user.save(); await log(true);
  return issueSession(user, ctx);
}

/** Rotation with reuse detection: a revoked token being replayed => whole family revoked. */
export async function refresh(token, ctx) {
  const s = await Session.findOne({ tokenHash: sha(token) });
  if (!s || s.expiresAt < new Date()) throw unauthorized('Invalid refresh token');
  if (s.revokedAt) { await Session.updateMany({ family: s.family }, { revokedAt: new Date() }); throw unauthorized('Refresh token reuse detected'); }
  const user = await User.findById(s.user);
  if (!user || user.status !== 'active') throw unauthorized();
  s.revokedAt = new Date(); await s.save();
  return issueSession(user, ctx, s.family);
}
export async function logout(token) { const s = token && (await Session.findOne({ tokenHash: sha(token) })); if (s) await Session.updateMany({ family: s.family }, { revokedAt: new Date() }); }

async function oneTime(user, kind, minutes) {
  const t = rand();
  await OneTimeToken.create({ user: user._id, kind, tokenHash: sha(t), expiresAt: new Date(Date.now() + minutes * 60000) });
  return t;
}
export async function requestPasswordReset(email, notifier) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (user) await notifier.send('reset-password', user.email, { token: await oneTime(user, 'reset', 60) });
  // always succeed silently: no account enumeration
}
async function consume(token, kind) {
  const t = await OneTimeToken.findOneAndUpdate({ tokenHash: sha(token), kind, usedAt: null, expiresAt: { $gt: new Date() } }, { usedAt: new Date() });
  if (!t) throw new DomainError('TOKEN_INVALID', 'Invalid or expired token', { status: 400 });
  return t;
}
export async function resetPassword(token, password) {
  const t = await consume(token, 'reset');
  await User.updateOne({ _id: t.user }, { passwordHash: await bcrypt.hash(password, 12), failedLogins: 0, lockedUntil: null });
  await Session.updateMany({ user: t.user, revokedAt: null }, { revokedAt: new Date() }); // kill all sessions
}
export async function verifyEmail(token) { const t = await consume(token, 'verify'); await User.updateOne({ _id: t.user }, { emailVerifiedAt: new Date() }); }
