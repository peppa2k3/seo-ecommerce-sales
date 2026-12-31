import { Brand, MachineModel, Compatibility, Product, ProductType } from '../../models/index.js';
import { DomainError, notFound } from '../../shared/errors.js';
import { applyVerification, COMPAT_STATUS } from '../../domain/compatibility.js';
import { paths } from '../seo/seo.service.js';
import { cards } from './storefront.service.js';
import { breadcrumbJsonLd, buildCanonical, robotsFor } from '../../domain/seo.js';
import { env } from '../../config/env.js';
import { rankedProducts } from './product-search.js';

const rx = (s) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

/** "Tìm theo máy" step 1 -> models of a brand that have >=1 verified link (no empty results offered). */
export async function modelsOfBrand(brandSlug) {
  const brand = await Brand.findOne({ slug: brandSlug, status: 'published' }); if (!brand) throw notFound('Brand');
  const withLinks = await Compatibility.distinct('machineModel', { status: COMPAT_STATUS.VERIFIED });
  const models = await MachineModel.find({ brand: brand._id, status: 'published', _id: { $in: withLinks } }).sort({ name: 1 }).select('name modelCode slug').lean();
  return models.map((m) => ({ ...m, path: paths.model(brand.slug, m.slug) }));
}
/** step 2 -> product types available for a model (verified only). */
export async function typesOfModel(modelId) {
  const prodIds = await Compatibility.distinct('product', { machineModel: modelId, status: COMPAT_STATUS.VERIFIED });
  const typeIds = await Product.distinct('productType', { _id: { $in: prodIds }, status: 'published' });
  return ProductType.find({ _id: { $in: typeIds } }).sort({ order: 1 }).select('name slug').lean();
}
/** step 3 -> compatible published products for model (+ optional type). */
export async function productsForModel(modelId, typeId, viewer = null) {
  const prodIds = await Compatibility.distinct('product', { machineModel: modelId, status: COMPAT_STATUS.VERIFIED });
  const prods = await Product.find({ _id: { $in: prodIds }, status: 'published', ...(typeId ? { productType: typeId } : {}) }).select('name slug sku partNumbers kind images pricing trackStock shortDescription flags brand primaryCategory').lean();
  return cards(prods, viewer);
}
export async function modelLanding(brandSlug, slug, viewer = null) {
  const brand = await Brand.findOne({ slug: brandSlug, status: 'published' }); if (!brand) return null;
  const model = await MachineModel.findOne({ brand: brand._id, slug, status: 'published' }).lean(); if (!model) return null;
  const types = await typesOfModel(model._id);
  const groups = await Promise.all(types.map(async (t) => ({ type: t, products: await productsForModel(model._id, t._id, viewer) })));
  const indexable = groups.length > 0; // thin page (no verified compatibility) => noindex
  const crumbs = [{ name: 'Trang chủ', path: '/' }, { name: brand.name, path: paths.brand(brand.slug) }, { name: model.name }];
  return { brand: { name: brand.name, slug: brand.slug }, model, groups, indexable, breadcrumbs: crumbs,
    seo: { title: model.seo?.title ?? `Vật tư, linh kiện máy ${brand.name} ${model.name}`, description: model.seo?.description, canonical: buildCanonical(env.siteUrl, model.seo?.canonicalOverridePath ?? paths.model(brand.slug, model.slug)),
      robots: indexable ? robotsFor({ status: model.status, kind: 'model', seoRobots: model.seo?.robots }) : 'noindex,follow', jsonLd: [breadcrumbJsonLd(crumbs, env.siteUrl)] } };
}
/** Search by model name/code/alias OR supply part number. Returns hints only; compatibility still needs verified links. */
export async function search(q, { includeProducts = true } = {}) {
  const [models, products] = await Promise.all([
    MachineModel.find({ status: 'published', $or: [{ name: rx(q) }, { modelCode: rx(q) }, { aliases: rx(q) }] }).populate('brand', 'slug name').limit(10).lean(),
    includeProducts ? rankedProducts({ filter: { status: 'published' }, query: q, fields: 'name slug sku partNumbers', sort: { name: 1 }, limit: 10, match: 'part' }) : Promise.resolve({ items: [] }),
  ]);
  return { models: models.filter(m => m.brand).map((m) => ({ name: m.name, modelCode: m.modelCode, brand: m.brand?.name, path: paths.model(m.brand.slug, m.slug) })), products: products.items };
}

/* ---- Admin ---- */
export async function upsertLink({ product, machineModel }) {
  const [p, m] = await Promise.all([Product.exists({ _id: product }), MachineModel.exists({ _id: machineModel })]);
  if (!p || !m) throw new DomainError('INVALID_REFERENCE', 'Product or machine model not found');
  return Compatibility.findOneAndUpdate({ product, machineModel }, { $setOnInsert: { status: 'unverified' } }, { upsert: true, new: true });
}
export async function verifyLink(id, { status, evidence }, actorId) {
  const link = await Compatibility.findById(id); if (!link) throw notFound('Compatibility link');
  Object.assign(link, applyVerification(link.toObject(), { status, evidence, actorId }));
  await link.save(); return link;
}
