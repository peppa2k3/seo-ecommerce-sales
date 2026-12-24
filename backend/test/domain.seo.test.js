import test from 'node:test';
import assert from 'node:assert/strict';
import { addRedirect } from '../src/domain/redirects.js';
import * as seo from '../src/domain/seo.js';

const B = 'https://example.vn';

test('redirects stay flat and loop-free', () => {
  let r = addRedirect([], { from: '/san-pham/a', to: '/san-pham/b' });
  r = addRedirect(r, { from: '/san-pham/b', to: '/san-pham/c' });
  assert.deepEqual(r.find((x) => x.from === '/san-pham/a').to, '/san-pham/c');
  assert.throws(() => addRedirect(r, { from: '/san-pham/c', to: '/san-pham/a' }), { code: 'REDIRECT_LOOP' });
  assert.throws(() => addRedirect([], { from: '/x', to: '/x/' }), { code: 'REDIRECT_SELF' });
});

test('canonical strips query, case and trailing slash', () => {
  assert.equal(seo.buildCanonical(B, '/San-Pham/ABC/?utm=1#x'), `${B}/san-pham/abc`);
  assert.equal(seo.buildCanonical(B, '/'), B);
});

test('robots policy', () => {
  assert.equal(seo.robotsFor({ status: 'draft' }), 'noindex,follow');
  assert.equal(seo.robotsFor({ kind: 'cart' }), 'noindex,follow');
  assert.equal(seo.robotsFor({ hasFilters: true }), 'noindex,follow');
  assert.equal(seo.robotsFor({}), 'index,follow');
});

test('product JSON-LD: no fake price or rating', () => {
  const p = { name: 'T-3028', sku: 'T3028', slug: 't-3028', images: [{ url: 'u', alt: 'a' }] };
  const none = seo.productJsonLd(p, { baseUrl: B, price: { status: 'quote' }, stock: 'contact', reviews: { count: 0 } });
  assert.equal(none.offers, undefined); assert.equal(none.aggregateRating, undefined);
  const full = seo.productJsonLd(p, { baseUrl: B, price: { status: 'priced', amount: 100 }, stock: 'in_stock', reviews: { count: 3, average: 4.5 } });
  assert.equal(full.offers.price, '100'); assert.equal(full.aggregateRating.reviewCount, 3);
});

test('sitemap escaping and chunking; checklist gate', () => {
  assert.match(seo.renderSitemapXml([{ loc: `${B}/a?x=1&y=2` }]), /&amp;y=2/);
  assert.equal(seo.chunk([1, 2, 3], 2).length, 2);
  const bad = seo.seoChecklist({ kind: 'product', slug: 'Bad Slug', images: [{ url: 'u', alt: '' }] });
  assert.equal(bad.publishable, false);
  const good = seo.seoChecklist({ kind: 'product', slug: 'ok-slug', name: 'Hộp mực Toshiba T-3028 chính hãng', images: [{ url: 'u', alt: 'hộp mực' }] });
  assert.equal(good.publishable, true);
});
