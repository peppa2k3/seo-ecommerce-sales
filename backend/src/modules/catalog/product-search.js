import { Product } from '../../models/index.js';

export const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Three mutually exclusive ranks; count before slicing so pagination never duplicates an exact match. */
export async function rankedProducts({ filter, query, fields, sort, skip = 0, limit = 20, match = 'text' }) {
  const exact = new RegExp('^' + escapeRegex(query) + '$', 'i');
  const partial = new RegExp(escapeRegex(query), 'i');
  const sku = { sku: exact }, part = { partNumbers: exact };
  const rest = match === 'text' ? { $text: { $search: query } } : { $or: [
    { sku: partial }, { partNumbers: partial }, ...(match === 'suggest' ? [{ name: partial }] : []),
  ] };
  const filters = [
    { ...filter, ...sku },
    { ...filter, ...part, $nor: [sku] },
    { ...filter, ...rest, $nor: [sku, part] },
  ];
  const counts = await Promise.all(filters.map(f => Product.countDocuments(f)));
  const items = [];
  let remaining = limit, offset = skip;
  for (let i = 0; i < filters.length && remaining > 0; i++) {
    if (offset >= counts[i]) { offset -= counts[i]; continue; }
    const rows = await Product.find(filters[i]).select(fields).sort({ ...sort, _id: 1 }).skip(offset).limit(remaining).lean();
    items.push(...rows);
    remaining -= rows.length;
    offset = 0;
  }
  return { items, total: counts.reduce((a, b) => a + b, 0) };
}
