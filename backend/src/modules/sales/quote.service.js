import { QuoteRequest, Product, Counter } from '../../models/index.js';
import { DomainError, notFound } from '../../shared/errors.js';
import { getNotifier } from '../auth/notifier.js';
import { env } from '../../config/env.js';

const FLOW = { new: ['contacted', 'lost'], contacted: ['quoted', 'lost'], quoted: ['won', 'lost'], won: [], lost: ['contacted'] };
/** "In báo giá" list: items may be ANY published product (priced or quote-only); no stock reserved, no payment. */
export async function createQuote({ contact, items, message, userId, source }) {
  const prods = await Product.find({ _id: { $in: items.map((i) => i.product) }, status: 'published' }).select('sku name').lean();
  if (prods.length !== new Set(items.map((i) => String(i.product))).size) throw new DomainError('INVALID_ITEMS', 'Some products are unavailable');
  const by = new Map(prods.map((p) => [String(p._id), p]));
  const ym = new Date().toISOString().slice(0, 7).replace('-', '');
  const c = await Counter.findOneAndUpdate({ _id: `BG-${ym}` }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  const q = await QuoteRequest.create({ code: `BG${ym}-${String(c.seq).padStart(5, '0')}`, contact, message, user: userId, source,
    items: items.map((i) => ({ product: i.product, qty: i.qty, sku: by.get(String(i.product)).sku, name: by.get(String(i.product)).name })) });
  await getNotifier().trySend('quote-staff', env.staffEmail, { code: q.code, contact: q.contact, items: q.items });
  return q;
}
export async function setQuoteStatus(id, to, by, note) {
  const q = await QuoteRequest.findById(id); if (!q) throw notFound('Quote');
  if (!FLOW[q.status].includes(to)) throw new DomainError('INVALID_TRANSITION', `Cannot move ${q.status} -> ${to}`);
  q.status = to; if (note) q.notes.push({ by, text: note, at: new Date() }); await q.save(); return q;
}
