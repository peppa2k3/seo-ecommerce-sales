import { Redirect, Product, Category, Brand, MachineModel, Article, Compatibility, Page, Inventory } from '../../models/index.js';
import { buildMerchantItems, renderMerchantFeed } from '../../domain/feed.js';
import { stockStatus } from '../../domain/inventory.js';
import { env } from '../../config/env.js';
import { buildCanonical, renderSitemapXml, renderSitemapIndex, chunk, seoChecklist, SITEMAP_MAX_URLS } from '../../domain/seo.js';
import { DomainError } from '../../shared/errors.js';

export const paths = {
  product: (slug) => `/san-pham/${slug}`, category: (fullPath) => `/danh-muc/${fullPath}`, brand: (slug) => `/thuong-hieu/${slug}`,
  model: (brandSlug, slug) => `/may/${brandSlug}/${slug}`, article: (slug) => `/tin-tuc/${slug}`,
};
const normalize = (p) => ('/' + String(p).replace(/^\/+/, '')).replace(/\/{2,}/g, '/').replace(/(.)\/+$/, '$1');

/** DB equivalent of domain/redirects.addRedirect: keeps redirects single-hop and loop-free. */
export async function registerRedirect(fromPath, toPath, { code = 301, auto = true } = {}) {
  const from = normalize(fromPath), to = normalize(toPath);
  if (from === to) return;
  await Redirect.deleteOne({ from: to });                       // destination is live again: it must not redirect away
  await Redirect.updateMany({ to: from }, { to });              // repoint chains
  await Redirect.deleteMany({ $expr: { $eq: ['$from', '$to'] } });
  const hop = await Redirect.findOne({ from: to });
  const target = hop?.to ?? to;
  if (target === from) throw new DomainError('REDIRECT_LOOP', 'Redirect would create a loop');
  await Redirect.updateOne({ from }, { $set: { to: target, code, auto } }, { upsert: true });
}
export async function lookupRedirect(path) {
  const r = await Redirect.findOneAndUpdate({ from: normalize(path) }, { $inc: { hits: 1 } }, { new: true }).lean();
  return r ? { to: r.to, code: r.code } : null;
}

/** Publishing gate (blocking checks only) so draft/low-quality pages never reach the index. */
export function assertPublishable(doc, kind) {
  const c = seoChecklist({ ...doc.toObject?.() ?? doc, kind });
  if (!c.publishable) throw new DomainError('SEO_NOT_PUBLISHABLE', 'Blocking SEO checks failed', { details: c.checks.filter((x) => x.blocking && !x.ok) });
  return c;
}

/* ---------- Sitemap: only published, indexable URLs ---------- */
let cache = { at: 0, v: null };
async function collect() {
  if (cache.v && Date.now() - cache.at < 5 * 60_000) return cache.v;
  cache = { at: Date.now(), v: await collectFresh() };
  return cache.v;
}
async function collectFresh() {
  const pub = { status: 'published' }, noNoindex = { 'seo.robots': { $ne: 'noindex' } };
  const q = { ...pub, ...noNoindex };
  const [prods, cats, brands, models, arts, pages] = await Promise.all([
    Product.find(q).select('slug updatedAt').lean(), Category.find(q).select('fullPath updatedAt').lean(),
    Brand.find(q).select('slug updatedAt').lean(), MachineModel.find(q).populate('brand', 'slug status').select('slug brand updatedAt').lean(),
    Article.find(q).select('slug updatedAt').lean(), Page.find(q).select('slug updatedAt').lean(),
  ]);
  // A model landing page is indexable only when it has >=1 VERIFIED compatibility (avoids thin pages).
  const withCompat = new Set((await Compatibility.distinct('machineModel', { status: 'verified' })).map(String));
  const abs = (p) => buildCanonical(env.siteUrl, p);
  return {
    products: prods.map((x) => ({ loc: abs(paths.product(x.slug)), lastmod: x.updatedAt })),
    categories: cats.map((x) => ({ loc: abs(paths.category(x.fullPath)), lastmod: x.updatedAt })),
    brands: brands.map((x) => ({ loc: abs(paths.brand(x.slug)), lastmod: x.updatedAt })),
    models: models.filter((m) => m.brand?.status === 'published' && withCompat.has(String(m._id))).map((m) => ({ loc: abs(paths.model(m.brand.slug, m.slug)), lastmod: m.updatedAt })),
    articles: arts.map((x) => ({ loc: abs(paths.article(x.slug)), lastmod: x.updatedAt })),
    pages: pages.map((x) => ({ loc: abs(`/trang/${x.slug}`), lastmod: x.updatedAt })),
    static: ['/', '/thuong-hieu', '/tin-tuc'].map((p) => ({ loc: abs(p) })),
  };
}
export async function sitemapIndexXml() {
  const groups = await collect(); const locs = [];
  for (const [name, list] of Object.entries(groups)) chunk(list, SITEMAP_MAX_URLS).forEach((_, i) => locs.push(buildCanonical(env.siteUrl, `/sitemaps/${name}-${i + 1}.xml`)));
  return renderSitemapIndex(locs, new Date());
}
export async function sitemapXml(name, n) {
  const groups = await collect(); const part = chunk(groups[name] ?? [], SITEMAP_MAX_URLS)[n - 1];
  if (!part) throw new DomainError('NOT_FOUND', 'Sitemap not found', { status: 404 });
  return renderSitemapXml(part);
}
export const robotsTxt = () => `User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /gio-hang\nDisallow: /thanh-toan\nDisallow: /tai-khoan\nDisallow: /tim-kiem\nAllow: /\n\nSitemap: ${buildCanonical(env.siteUrl, '/sitemap.xml')}\n`;

/** Bulk SEO audit for Admin dashboard (published entities failing any check). */
export async function auditPublished({ limit = 200 } = {}) {
  const docs = await Product.find({ status: 'published' }).select('name slug images seo').limit(limit).lean();
  return docs.map((d) => ({ id: d._id, slug: d.slug, ...seoChecklist({ ...d, kind: 'product' }) })).filter((r) => r.checks.some((c) => !c.ok));
}

/** Google Merchant Center feed (RSS 2.0). Only products that can be described truthfully are included. */
export async function merchantFeedXml() {
  const prods = await Product.find({ status: 'published' }).populate('brand', 'name').lean();
  const inv = new Map((await Inventory.find({ product: { $in: prods.map((p) => p._id) } }).lean()).map((i) => [String(i.product), i]));
  const { items, skipped } = buildMerchantItems(prods.map((p) => ({ ...p, brandName: p.brand?.name })), { baseUrl: env.siteUrl, stockOf: (p) => stockStatus(inv.get(String(p._id)), { tracked: p.trackStock }) });
  return { xml: renderMerchantFeed(items, { title: 'Product feed', link: env.siteUrl }), included: items.length, skipped };
}
