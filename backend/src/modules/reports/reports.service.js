import { Order, QuoteRequest, ContactMessage, Inventory, Review, Cart, Product } from '../../models/index.js';

const DEAD = ['cancelled', 'returned'];
/** Definitions are explicit so numbers can be audited: see BUSINESS_RULES BR-R1..R3. */
export async function overview({ days = 30, abandonedHours = 24 } = {}) {
  const since = new Date(Date.now() - days * 864e5), idle = new Date(Date.now() - abandonedHours * 36e5);
  const [byStatus, value, paid, topProducts, quotes, contacts, lowStock, pendingReviews, abandoned] = await Promise.all([
    Order.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: since }, status: { $nin: DEAD } } }, { $group: { _id: null, total: { $sum: '$total' }, n: { $sum: 1 } } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: since }, status: { $nin: DEAD }, paymentStatus: 'paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: since }, status: { $nin: DEAD } } }, { $unwind: '$items' }, { $group: { _id: '$items.sku', name: { $first: '$items.name' }, qty: { $sum: '$items.qty' }, revenue: { $sum: '$items.lineTotal' } } }, { $sort: { qty: -1 } }, { $limit: 10 }]),
    QuoteRequest.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    ContactMessage.countDocuments({ createdAt: { $gte: since } }),
    Inventory.find({ $expr: { $lte: [{ $subtract: ['$onHand', '$reserved'] }, '$lowStockThreshold'] } }).populate('product', 'name sku trackStock').limit(50).lean(),
    Review.countDocuments({ status: 'pending' }),
    Cart.find({ user: { $ne: null }, 'items.0': { $exists: true }, updatedAt: { $lt: idle } }).populate('user', 'email fullName').limit(50).lean(),
  ]);
  const map = (a) => Object.fromEntries(a.map((x) => [x._id, x.n]));
  return {
    windowDays: days,
    orders: { byStatus: map(byStatus), count: value[0]?.n ?? 0, totalValue: value[0]?.total ?? 0, paidRevenue: paid[0]?.total ?? 0 }, // BR-R1/R2
    topProducts, leads: { quotesByStatus: map(quotes), contactMessages: contacts },
    lowStock: lowStock.filter((i) => i.product?.trackStock !== false), pendingReviews,
    abandonedCarts: abandoned.map((c) => ({ user: c.user, items: c.items.length, updatedAt: c.updatedAt })), // BR-R3
  };
}
