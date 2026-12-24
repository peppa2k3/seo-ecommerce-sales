const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** Canonical = absolute, lowercase path, no query/hash, no trailing slash (except root). */
export function buildCanonical(baseUrl, path) {
  const clean = String(path).split(/[?#]/)[0].toLowerCase().replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  return `${baseUrl.replace(/\/+$/, '')}${clean.startsWith('/') ? clean : '/' + clean}`.replace(/\/$/, '') || baseUrl;
}

/**
 * Indexing policy decided in ONE place.
 * Non-published, utility pages (cart/checkout/account/search) and filtered/sorted listings => noindex.
 * Admin override (seo.robots) is honoured only for published, indexable page kinds.
 */
export function robotsFor({ status = 'published', kind = 'page', seoRobots, hasFilters = false, page = 1 }) {
  const UTILITY = ['cart', 'checkout', 'account', 'search', 'quote-list', 'order-tracking'];
  if (status !== 'published' || UTILITY.includes(kind) || hasFilters) return 'noindex,follow';
  if (seoRobots === 'noindex' || seoRobots === 'noindex,nofollow') return seoRobots === 'noindex' ? 'noindex,follow' : 'noindex,nofollow';
  return page > 1 ? 'index,follow' : 'index,follow';
}

export function paginationLinks(baseUrl, path, page, totalPages) {
  const url = (p) => (p === 1 ? buildCanonical(baseUrl, path) : `${buildCanonical(baseUrl, path)}?page=${p}`);
  return { canonical: url(page), prev: page > 1 ? url(page - 1) : null, next: page < totalPages ? url(page + 1) : null };
}

export function breadcrumbJsonLd(items, baseUrl) {
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, ...(it.path ? { item: buildCanonical(baseUrl, it.path) } : {}) })),
  };
}

/** Schema comes ONLY from real data: no offer without a real price, no rating without approved reviews. */
export function productJsonLd(p, { baseUrl, price, stock, reviews }) {
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.sku,
    ...(p.description ? { description: p.description.slice(0, 5000) } : {}),
    ...(p.images?.length ? { image: p.images.map((i) => i.url) } : {}),
    ...(p.brandName ? { brand: { '@type': 'Brand', name: p.brandName } } : {}),
    ...(p.partNumbers?.[0] ? { mpn: p.partNumbers[0] } : {}),
  };
  if (price?.status === 'priced') {
    ld.offers = {
      '@type': 'Offer', priceCurrency: 'VND', price: String(price.amount), url: buildCanonical(baseUrl, `/san-pham/${p.slug}`),
      availability: stock === 'in_stock' || stock === 'low_stock' ? 'https://schema.org/InStock' : stock === 'out_of_stock' ? 'https://schema.org/OutOfStock' : 'https://schema.org/PreOrder',
    };
    if (stock === 'contact') delete ld.offers.availability;
  }
  if (reviews?.count > 0) ld.aggregateRating = { '@type': 'AggregateRating', ratingValue: reviews.average, reviewCount: reviews.count };
  return ld;
}

export function faqJsonLd(faqs) {
  const f = (faqs ?? []).filter((x) => x.question?.trim() && x.answer?.trim());
  return f.length ? { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: f.map((x) => ({ '@type': 'Question', name: x.question, acceptedAnswer: { '@type': 'Answer', text: x.answer } })) } : null;
}

export const SITEMAP_MAX_URLS = 50000;
export function renderSitemapXml(entries) {
  const body = entries.map((e) => `<url><loc>${esc(e.loc)}</loc>${e.lastmod ? `<lastmod>${new Date(e.lastmod).toISOString()}</lastmod>` : ''}</url>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`;
}
export function renderSitemapIndex(locs, lastmod) {
  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locs.map((l) => `<sitemap><loc>${esc(l)}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString()}</lastmod>` : ''}</sitemap>`).join('')}</sitemapindex>`;
}
export const chunk = (arr, n = SITEMAP_MAX_URLS) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, (i + 1) * n));

/** Content SEO checklist/score for Admin. `blocking` checks gate publishing. */
export function seoChecklist(e) {
  const t = e.seo?.title ?? e.name ?? e.title ?? '', d = e.seo?.description ?? '';
  const checks = [
    { id: 'slug', ok: /^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.slug ?? ''), blocking: true, msg: 'Slug must be lowercase ASCII with hyphens' },
    { id: 'title_len', ok: t.length >= 20 && t.length <= 65, blocking: false, msg: 'SEO title should be 20–65 characters' },
    { id: 'desc_len', ok: d.length >= 70 && d.length <= 160, blocking: false, msg: 'Meta description should be 70–160 characters' },
    { id: 'image_alt', ok: (e.images ?? []).every((i) => i.alt?.trim()), blocking: true, msg: 'Every image needs alt text' },
    { id: 'has_image', ok: e.kind === 'article' || (e.images ?? []).length > 0, blocking: e.kind === 'product', msg: 'At least one image' },
    { id: 'keyword', ok: !e.seo?.focusKeyword || t.toLowerCase().includes(e.seo.focusKeyword.toLowerCase()), blocking: false, msg: 'Focus keyword should appear in title' },
  ];
  const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  return { score, checks, publishable: checks.filter((c) => c.blocking).every((c) => c.ok) };
}

export function articleJsonLd(a, { baseUrl, authorName, publisherName }) {
  return {
    '@context': 'https://schema.org', '@type': 'Article', headline: a.title.slice(0, 110),
    ...(a.images?.[0] ? { image: [a.images[0].url] } : {}), ...(a.publishedAt ? { datePublished: new Date(a.publishedAt).toISOString() } : {}),
    dateModified: new Date(a.updatedAt ?? a.publishedAt ?? Date.now()).toISOString(), mainEntityOfPage: buildCanonical(baseUrl, `/tin-tuc/${a.slug}`),
    ...(authorName ? { author: { '@type': 'Person', name: authorName } } : {}), ...(publisherName ? { publisher: { '@type': 'Organization', name: publisherName } } : {}),
  };
}
export function organizationJsonLd(cfg, baseUrl) {
  if (!cfg?.siteName) return null;
  return { '@context': 'https://schema.org', '@type': 'Organization', name: cfg.organization?.legalName || cfg.siteName, url: baseUrl, ...(cfg.logo?.url ? { logo: cfg.logo.url } : {}),
    ...(cfg.hotline ? { contactPoint: { '@type': 'ContactPoint', telephone: cfg.hotline, contactType: 'sales' } } : {}), ...(cfg.organization?.sameAs?.length ? { sameAs: cfg.organization.sameAs } : {}) };
}
