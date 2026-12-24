import { DomainError } from '../shared/errors.js';

export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending', CONFIRMED: 'confirmed', PROCESSING: 'processing', SHIPPED: 'shipped',
  DELIVERED: 'delivered', COMPLETED: 'completed', CANCELLED: 'cancelled', RETURNED: 'returned',
});
const S = ORDER_STATUS;
const TRANSITIONS = {
  [S.PENDING]: [S.CONFIRMED, S.CANCELLED],
  [S.CONFIRMED]: [S.PROCESSING, S.CANCELLED],
  [S.PROCESSING]: [S.SHIPPED, S.CANCELLED],
  [S.SHIPPED]: [S.DELIVERED, S.RETURNED],
  [S.DELIVERED]: [S.COMPLETED, S.RETURNED],
  [S.COMPLETED]: [],
  [S.CANCELLED]: [],
  [S.RETURNED]: [],
};
export const canTransition = (from, to) => (TRANSITIONS[from] ?? []).includes(to);
export function assertTransition(from, to) {
  if (!canTransition(from, to)) throw new DomainError('INVALID_TRANSITION', `Cannot change order from ${from} to ${to}`, { details: { from, to, allowed: TRANSITIONS[from] ?? [] } });
}
/**
 * Stock side-effect of entering `to` from `from`.
 *  cancelled (before shipping) -> release reservation; shipped -> commit (goods leave);
 *  returned -> 'manual_restock' (staff decides per item condition - see OPEN_QUESTIONS Q7).
 */
export function stockEffect(from, to) {
  if (to === S.CANCELLED) return 'release';
  if (to === S.SHIPPED) return 'commit';
  if (to === S.RETURNED) return 'manual_restock';
  return null;
}
export const isTerminal = (s) => (TRANSITIONS[s] ?? []).length === 0;
