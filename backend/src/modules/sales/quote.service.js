import { QuoteRequest, Product, Counter } from '../../models/index.js';
import { DomainError, notFound } from '../../shared/errors.js';
import { getNotifier } from '../auth/notifier.js';
import { env } from '../../config/env.js';

const FLOW = { new: ['contacted', 'lost'], contacted: ['lost'], quoted: ['lost'], won: [], lost: ['contacted'] };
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
  const update = { $set: { status: to }, $inc: { revision: 1 } };
  if (note) update.$push = { notes: { by, text: note, at: new Date() } };
  const result = await QuoteRequest.findOneAndUpdate({ _id: id, status: q.status }, update, { new: true });
  if (!result) throw new DomainError('QUOTE_CHANGED', 'Vui lòng tải lại báo giá', { status: 409 });
  return result;
}

export async function savePrices(id, { prices, revision }, by) {
  const q = await QuoteRequest.findById(id).lean();
  if (!q) throw notFound('Quote');
  if (!['contacted', 'quoted'].includes(q.status) || prices.length !== q.items.length)
    throw new DomainError('INVALID_QUOTE', 'Cần liên hệ khách và nhập đủ đơn giá');
  const items = q.items.map((item, index) => ({ ...item, unitPrice: prices[index] }));
  const now = new Date();
  const result = await QuoteRequest.findOneAndUpdate({
    _id: id, status: q.status, revision: revision === 0 ? { $in: [0, null] } : revision,
  }, {
    $set: { items, status: 'quoted', quotedAt: now }, $inc: { revision: 1 },
    $push: { notes: { by, at: now, text: 'Cập nhật đơn giá' } },
  }, { new: true });
  if (!result) throw new DomainError('QUOTE_CHANGED', 'Vui lòng tải lại báo giá', { status: 409 });
  return result;
}

export async function emailQuote(id, revision) {
  const q = await QuoteRequest.findOne({ _id: id, status: 'quoted', revision }).lean();
  if (!q?.contact.email || !q.quotedAt) throw new DomainError('INVALID_QUOTE', 'Kiểm tra email và phiên bản báo giá');
  if (!env.smtp) throw new DomainError('SMTP_DISABLED', 'Chưa cấu hình SMTP');
  await getNotifier().send('quote-customer', q.contact.email, q);
}
