import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateReviews } from '../src/domain/reviews.js';
import { buildMerchantItems, renderMerchantFeed } from '../src/domain/feed.js';
import { articleJsonLd, organizationJsonLd } from '../src/domain/seo.js';

test('review aggregate counts only approved', () => {
  assert.deepEqual(aggregateReviews([{ status: 'pending', rating: 5 }]), { count: 0, average: null });
  assert.deepEqual(aggregateReviews([{ status: 'approved', rating: 5 }, { status: 'approved', rating: 4 }, { status: 'rejected', rating: 1 }]), { count: 2, average: 4.5 });
});

test('merchant feed skips anything it cannot state truthfully', () => {
  const base = { sku: 'A', name: 'N', slug: 'n', description: 'd <b>x</b>', images: [{ url: '/media/a.webp' }], pricing: { mode: 'public', publicPrice: 1000 }, trackStock: true, brandName: 'Ricoh', partNumbers: ['T1'] };
  const { items, skipped } = buildMerchantItems([
    base, { ...base, sku: 'B', pricing: { mode: 'quote' } }, { ...base, sku: 'C', trackStock: false }, { ...base, sku: 'D', images: [] },
  ], { baseUrl: 'https://x.vn', stockOf: () => 'in_stock' });
  assert.equal(items.length, 1);
  assert.deepEqual(skipped.map((s) => s.sku), ['B', 'C', 'D']);
  const xml = renderMerchantFeed(items, { title: 'T & Co', link: 'https://x.vn' });
  assert.match(xml, /T &amp; Co/); assert.match(xml, /<g:price>1000 VND<\/g:price>/); assert.match(xml, /<g:mpn>T1<\/g:mpn>/);
  assert.match(xml, /https:\/\/x\.vn\/media\/a\.webp/);
});

test('article / org JSON-LD', () => {
  const a = articleJsonLd({ title: 'Hướng dẫn', slug: 'huong-dan', publishedAt: '2026-01-01', updatedAt: '2026-02-01' }, { baseUrl: 'https://x.vn', publisherName: 'Shop' });
  assert.equal(a.mainEntityOfPage, 'https://x.vn/tin-tuc/huong-dan');
  assert.equal(organizationJsonLd({}, 'https://x.vn'), null);
});
