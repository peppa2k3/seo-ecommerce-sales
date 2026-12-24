import { DomainError } from '../shared/errors.js';

const norm = (p) => { const x = ('/' + String(p).trim().replace(/^\/+/, '')).replace(/\/{2,}/g, '/'); return x.length > 1 ? x.replace(/\/+$/, '') : x; };

/**
 * Add redirect from->to into a set, keeping the set flat (no chains) and loop-free.
 * Typical use: slug changed A -> B; later B -> C turns A->C and B->C (one hop, SEO-safe).
 * @returns new array of {from,to,code}
 */
export function addRedirect(existing, { from, to, code = 301 }) {
  const f = norm(from), t = norm(to);
  if (f === t) throw new DomainError('REDIRECT_SELF', 'from and to are identical');
  if (![301, 302, 307, 308].includes(code)) throw new DomainError('REDIRECT_CODE', 'Unsupported redirect code');
  const map = new Map(existing.map((r) => [norm(r.from), { to: norm(r.to), code: r.code }]));
  const target = map.get(t)?.to ?? t;                // collapse: target itself already redirects
  if (target === f) throw new DomainError('REDIRECT_LOOP', 'Redirect would create a loop');
  for (const [k, v] of map) if (v.to === f) map.set(k, { ...v, to: target }); // repoint everything that pointed at `from`
  map.set(f, { to: target, code });
  return [...map].map(([k, v]) => ({ from: k, to: v.to, code: v.code }));
}
