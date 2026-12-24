import { DomainError } from '../shared/errors.js';

/**
 * @param promo {code,type:'percent'|'fixed',value,maxDiscount?,minOrderValue?,startsAt?,endsAt?,
 *               usageLimit?,usedCount,perUserLimit?,status,appliesTo?:{productIds[],categoryIds[]}}
 * @param ctx {lines:[{productId,categoryIds[],lineTotal}], now:Date, userUsageCount:number}
 * Only priced lines are passed in; quote-only items can never be discounted.
 */
export function evaluatePromotion(promo, { lines, now = new Date(), userUsageCount = 0 }) {
  const fail = (reason) => ({ valid: false, discount: 0, reason });
  if (!promo || promo.status !== 'active') return fail('PROMO_INACTIVE');
  if (promo.startsAt && now < new Date(promo.startsAt)) return fail('PROMO_NOT_STARTED');
  if (promo.endsAt && now > new Date(promo.endsAt)) return fail('PROMO_EXPIRED');
  if (promo.usageLimit != null && promo.usedCount >= promo.usageLimit) return fail('PROMO_USAGE_LIMIT');
  if (promo.perUserLimit != null && userUsageCount >= promo.perUserLimit) return fail('PROMO_USER_LIMIT');

  const pids = (promo.appliesTo?.productIds ?? []).map(String);
  const cids = (promo.appliesTo?.categoryIds ?? []).map(String);
  const scoped = pids.length || cids.length;
  const eligible = lines.filter((l) => !scoped || pids.includes(String(l.productId)) || (l.categoryIds ?? []).some((c) => cids.includes(String(c))));
  const eligibleTotal = eligible.reduce((s, l) => s + l.lineTotal, 0);
  const orderTotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  if (eligibleTotal <= 0) return fail('PROMO_NOT_APPLICABLE');
  if (promo.minOrderValue != null && orderTotal < promo.minOrderValue) return fail('PROMO_MIN_ORDER');

  let d = promo.type === 'percent' ? Math.floor((eligibleTotal * promo.value) / 100) : promo.value;
  if (promo.type === 'percent' && (promo.value <= 0 || promo.value > 100)) throw new DomainError('PROMO_CONFIG_INVALID', 'percent must be in (0,100]');
  if (promo.maxDiscount != null) d = Math.min(d, promo.maxDiscount);
  d = Math.min(d, eligibleTotal);
  return { valid: true, discount: Math.max(0, Math.floor(d)), reason: null };
}
