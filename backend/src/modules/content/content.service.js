import { Article, Page, Menu, SiteConfig, Product, MachineModel, ContactMessage, Brand } from '../../models/index.js';
import { articleJsonLd, breadcrumbJsonLd, buildCanonical, robotsFor, organizationJsonLd } from '../../domain/seo.js';
import { paths } from '../seo/seo.service.js';
import { DomainError, notFound } from '../../shared/errors.js';
import { env } from '../../config/env.js';
import { getNotifier } from '../auth/notifier.js';
import { cards } from '../catalog/storefront.service.js';

paths.page = (slug) => `/trang/${slug}`;

export async function getConfig() {
  const c = await SiteConfig.findOne({ key: 'main' }).lean();
  return { config: c ?? null, organizationJsonLd: organizationJsonLd(c, env.siteUrl) };
}
export const getMenu = async (location) => (await Menu.findOne({ location }).lean())?.items ?? [];

export async function listArticles({ topic, page, limit, skip }) {
  const f = { status: 'published', ...(topic ? { topic } : {}) };
  const [items, total] = await Promise.all([Article.find(f).sort({ publishedAt: -1 }).skip(skip).limit(limit).select('title slug excerpt images topic role publishedAt').lean(), Article.countDocuments(f)]);
  return { items, total };
}
export async function articlePage(slug, viewer) {
  const a = await Article.findOne({ slug, status: 'published' }).populate('author', 'fullName').lean(); if (!a) return null;
  const [cfg, pillar, supporting, prods, models] = await Promise.all([
    SiteConfig.findOne({ key: 'main' }).select('siteName').lean(),
    a.pillar ? Article.findOne({ _id: a.pillar, status: 'published' }).select('title slug').lean() : null,
    a.role === 'pillar' ? Article.find({ pillar: a._id, status: 'published' }).select('title slug excerpt').lean() : [],
    Product.find({ _id: { $in: a.relatedProducts ?? [] }, status: 'published' }).select('name slug sku partNumbers kind images pricing trackStock shortDescription flags brand primaryCategory').lean(),
    MachineModel.find({ _id: { $in: a.relatedModels ?? [] }, status: 'published' }).populate('brand', 'slug status').lean(),
  ]);
  const crumbs = [{ name: 'Trang chủ', path: '/' }, { name: 'Tin tức', path: '/tin-tuc' }, { name: a.title }];
  return { article: a, pillar, supporting, relatedProducts: await cards(prods, viewer), relatedModels: models.filter((m) => m.brand?.status === 'published').map((m) => ({ name: m.name, path: paths.model(m.brand.slug, m.slug) })), breadcrumbs: crumbs,
    seo: { title: a.seo?.title ?? a.title, description: a.seo?.description ?? a.excerpt, canonical: buildCanonical(env.siteUrl, paths.article(a.slug)), robots: robotsFor({ status: a.status, kind: 'article', seoRobots: a.seo?.robots }),
      jsonLd: [articleJsonLd(a, { baseUrl: env.siteUrl, authorName: a.author?.fullName, publisherName: cfg?.siteName }), breadcrumbJsonLd(crumbs, env.siteUrl)] } };
}
export async function pagePage(slug) {
  const p = await Page.findOne({ slug, status: 'published' }).lean(); if (!p) return null;
  const crumbs = [{ name: 'Trang chủ', path: '/' }, { name: p.title }];
  return { page: p, breadcrumbs: crumbs, seo: { title: p.seo?.title ?? p.title, description: p.seo?.description, canonical: buildCanonical(env.siteUrl, paths.page(p.slug)), robots: robotsFor({ status: p.status, kind: 'page', seoRobots: p.seo?.robots }), jsonLd: [breadcrumbJsonLd(crumbs, env.siteUrl)] } };
}
export const listPages = (group) => Page.find({ status: 'published', ...(group ? { group } : {}) }).sort({ order: 1 }).select('title slug group').lean();
export const listBrandsForDirectory = () => Brand.find({ status: 'published' }).sort({ name: 1 }).select('name slug logo').lean();

export async function submitContact(input, log) {
  const m = await ContactMessage.create(input);
  const cfg = await SiteConfig.findOne({ key: 'main' }).select('email').lean();
  await getNotifier().trySend('contact-staff', env.staffEmail || cfg?.email, input, log);
  return m;
}

/** AI Content Assistant: drafts only. Output is NEVER auto-saved or auto-published; an editor must review. */
export async function aiAssist({ task, topic, keyword, notes }) {
  if (!env.ai) throw new DomainError('AI_NOT_CONFIGURED', 'Set ANTHROPIC_API_KEY to enable the AI assistant', { status: 501 });
  const instructions = {
    titles: 'Đề xuất 8 tiêu đề SEO (≤65 ký tự) bằng tiếng Việt, mỗi dòng một tiêu đề.',
    outline: 'Lập dàn ý bài viết SEO bằng tiếng Việt: H1, các H2/H3, ý chính từng mục, gợi ý FAQ.',
    draft: 'Viết bản nháp bài viết tiếng Việt theo dàn ý hợp lý, định dạng HTML đơn giản (h2,h3,p,ul,li). Không bịa thông số kỹ thuật, giá, hay khả năng tương thích máy; nếu thiếu dữ kiện hãy ghi [CẦN XÁC MINH].',
  }[task];
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.ai.key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: env.ai.model, max_tokens: 3000, system: 'Bạn là biên tập viên nội dung SEO cho website bán máy in, linh kiện và thiết bị văn phòng. Chỉ viết dựa trên thông tin được cung cấp và kiến thức phổ quát chắc chắn.', messages: [{ role: 'user', content: `${instructions}\nChủ đề: ${topic}\nTừ khoá chính: ${keyword ?? ''}\nGhi chú/dữ kiện: ${notes ?? ''}` }] }),
  });
  if (!r.ok) throw new DomainError('AI_UPSTREAM', `AI service error ${r.status}`, { status: 502 });
  const j = await r.json();
  return { text: (j.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n'), disclaimer: 'Bản nháp do AI tạo — cần biên tập và xác minh trước khi xuất bản.' };
}
