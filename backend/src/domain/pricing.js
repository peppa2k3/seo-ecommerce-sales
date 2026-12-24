import { DomainError } from '../shared/errors.js';

export const PRICE_MODES = Object.freeze({ PUBLIC: 'public', ACCOUNT: 'account', QUOTE: 'quote' });
const isVnd = (n) => Number.isInteger(n) && n > 0; // money = integer VND, never float

/**
 * Resolve what a given viewer may see/buy. NEVER invents a price:
 * missing/invalid price data degrades to "quote".
 * @returns {{status:'priced'|'login_required'|'quote', amount:number|null, source:'public'|'tier'|null, canAddToCart:boolean, canRequestQuote:true}}
 */
export function resolvePrice(product, customer = null) {
  const p = product?.pricing;
  const quote = { status: 'quote', amount: null, source: null, canAddToCart: false, canRequestQuote: true };
  if (!p) return quote;
  if (p.mode === PRICE_MODES.PUBLIC) {
    return isVnd(p.publicPrice)
      ? { status: 'priced', amount: p.publicPrice, source: 'public', canAddToCart: true, canRequestQuote: true }
      : quote;
  }
  if (p.mode === PRICE_MODES.ACCOUNT) {
    if (!customer) return { ...quote, status: 'login_required' };
    const tier = (p.tierPrices ?? []).find((t) => t.tier === customer.tier);
    return tier && isVnd(tier.price)
      ? { status: 'priced', amount: tier.price, source: 'tier', canAddToCart: true, canRequestQuote: true }
      : quote;
  }
  return quote;
}

export function assertVnd(n, field = 'amount') {
  if (!Number.isInteger(n) || n < 0) throw new DomainError('INVALID_MONEY', `${field} must be a non-negative integer (VND)`);
  return n;
}
