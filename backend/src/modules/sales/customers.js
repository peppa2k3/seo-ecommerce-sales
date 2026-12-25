import { Order, CustomerProfile } from '../../models/index.js';

// A phone groups guest and registered purchases for staff. It never grants account access.
export async function customers({ skip, limit }, phone) {
  const [result] = await Order.aggregate([
    { $match: { 'contact.phone': phone || { $type: 'string', $ne: '' } } },
    { $sort: { createdAt: -1, _id: -1 } },
    { $group: {
      _id: '$contact.phone', name: { $first: '$contact.fullName' },
      orders: { $sum: 1 }, lastOrder: { $first: '$code' }, latest: { $first: '$createdAt' },
      paid: { $sum: { $cond: [{ $and: [
        { $eq: ['$paymentStatus', 'paid'] },
        { $not: [{ $in: ['$status', ['cancelled', 'returned']] }] },
      ] }, '$total', 0] } },
    } },
    { $sort: { latest: -1, _id: 1 } },
    { $facet: { rows: [{ $skip: skip }, { $limit: limit }], counts: [{ $count: 'total' }] } },
  ]);
  const profiles = await CustomerProfile.find({ phone: { $in: result.rows.map(r => r._id) } }).lean();
  const rows = result.rows.map(row => {
    const profile = profiles.find(p => p.phone === row._id);
    return { ...row, segment: profile?.segment, note: profile?.note };
  });
  return { rows, total: result.counts[0]?.total ?? 0 };
}
