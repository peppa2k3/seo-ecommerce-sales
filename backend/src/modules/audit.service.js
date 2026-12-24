import { AuditLog } from '../models/index.js';
const SENSITIVE = ['passwordHash', 'tokenHash', 'password'];
const scrub = (o) => (o && typeof o === 'object' ? JSON.parse(JSON.stringify(o, (k, v) => (SENSITIVE.includes(k) ? undefined : v))) : o);
/** Never throws into the business flow, but failures are surfaced to logs by caller. */
export const audit = (req, action, entity, before, after) =>
  AuditLog.create({ actor: req.user?.id, action, entity, before: scrub(before), after: scrub(after), ip: req.ip, requestId: req.id });
