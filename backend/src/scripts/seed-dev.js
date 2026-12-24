// DEV-ONLY fixtures so the UI can be exercised locally. Refuses to run in production.
// Everything is labelled [DEV]; real catalogue data must be entered via Admin / import.
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Brand, Category, ProductType, Product, MachineModel, Compatibility, Inventory, Role, SiteConfig, Menu, Page } from '../models/index.js';
import { SYSTEM_ROLES } from '../domain/rbac.js';
import { slugify } from '../shared/slug.js';

if (env.isProd) { console.error('seed:dev is disabled in production'); process.exit(1); }
await mongoose.connect(env.mongoUri);
for (const [name, permissions] of Object.entries(SYSTEM_ROLES)) await Role.updateOne({ name }, { $set: { permissions, isSystem: true } }, { upsert: true });
const seo = (t, d) => ({ title: t, description: d });
const img = (alt) => [{ url: '/placeholder.svg', alt }];

const brands = {};
for (const n of ['Ricoh', 'Toshiba', 'Canon', 'Sharp', 'Fujifilm', 'Kyocera', 'Konica Minolta', 'HP', 'Samsung', 'Epson', 'Brother', 'Pantum'])
  brands[n] = await Brand.findOneAndUpdate({ slug: slugify(n) }, { name: n, slug: slugify(n), status: 'published', seo: seo(`${n} chính hãng - linh kiện và vật tư`, `[DEV] Linh kiện và vật tư máy photocopy, máy in ${n}. Dữ liệu mẫu dùng để kiểm thử giao diện.`) }, { upsert: true, new: true });

const mkCat = async (name, parent) => Category.findOneAndUpdate({ slug: slugify(name), parent: parent?._id ?? null }, { name, slug: slugify(name), parent: parent?._id ?? null, level: parent ? 1 : 0, fullPath: parent ? `${parent.fullPath}/${slugify(name)}` : slugify(name), status: 'published', seo: seo(`${name} - danh mục [DEV]`, `[DEV] Danh mục ${name}. Dữ liệu mẫu dùng để kiểm thử giao diện và SEO.`) }, { upsert: true, new: true });
const cMuc = await mkCat('Mực - Từ'), cHop = await mkCat('Hộp mực - Cụm trống'), cLinhKien = await mkCat('Linh kiện'), cMay = await mkCat('Máy các loại');
const cMayLaser = await mkCat('Máy in laser', cMay);

const types = {};
for (const [i, n] of ['Hộp mực', 'Trống', 'Gạt mực', 'Chip'].entries()) types[n] = await ProductType.findOneAndUpdate({ slug: slugify(n) }, { name: n, slug: slugify(n), order: i }, { upsert: true, new: true });

const mk = async (sku, name, cat, brand, type, pricing, extra = {}) => {
  const p = await Product.findOneAndUpdate({ sku }, { sku, name, slug: slugify(name), kind: 'consumable', brand: brand._id, primaryCategory: cat._id, categories: [cat._id], productType: type?._id, pricing, status: 'published', publishedAt: new Date(), images: img(name), shortDescription: '[DEV] Sản phẩm mẫu, không phải dữ liệu thật.', description: '<p>[DEV] Dữ liệu mẫu để kiểm thử giao diện. Không dùng cho production.</p>', seo: seo(name, '[DEV] Mô tả mẫu cho sản phẩm kiểm thử giao diện, vui lòng thay bằng nội dung thật khi nhập dữ liệu.'), flags: { isNew: true, isFeatured: true }, ...extra }, { upsert: true, new: true });
  await Inventory.updateOne({ product: p._id }, { $setOnInsert: { onHand: 10, reserved: 0, lowStockThreshold: 2 } }, { upsert: true });
  return p;
};
const p1 = await mk('DEV-0001', '[DEV] Hộp mực mẫu A', cHop, brands.Toshiba, types['Hộp mực'], { mode: 'public', publicPrice: 450000 }, { partNumbers: ['DEV-A1'] });
const p2 = await mk('DEV-0002', '[DEV] Gạt mực mẫu B', cLinhKien, brands.Ricoh, types['Gạt mực'], { mode: 'quote' });
const p3 = await mk('DEV-0003', '[DEV] Chip mẫu C', cLinhKien, brands.Canon, types['Chip'], { mode: 'account', tierPrices: [{ tier: 'dealer', price: 90000 }] });
const m = await MachineModel.findOneAndUpdate({ brand: brands.Toshiba._id, slug: 'dev-model-1' }, { brand: brands.Toshiba._id, name: '[DEV] Model mẫu 1', modelCode: 'DEV-M1', slug: 'dev-model-1', status: 'published', seo: seo('Model máy mẫu [DEV]', '[DEV] Trang model máy mẫu để kiểm thử tính năng Tìm theo máy.') }, { upsert: true, new: true });
await Compatibility.updateOne({ product: p1._id, machineModel: m._id }, { $set: { status: 'verified', evidence: { source: 'manufacturer_spec', note: 'DEV FIXTURE - not a real verification' }, verifiedAt: new Date() } }, { upsert: true });
await SiteConfig.updateOne({ key: 'main' }, { $setOnInsert: { siteName: '[DEV] Shop', hotline: '0000 000 000' } }, { upsert: true });
await Menu.updateOne({ location: 'header' }, { $setOnInsert: { items: [{ label: 'Sản phẩm', href: '/danh-muc/may-cac-loai' }, { label: 'Thương hiệu', href: '/thuong-hieu' }, { label: 'Tin tức', href: '/tin-tuc' }, { label: 'Báo giá', href: '/bao-gia' }, { label: 'Liên hệ', href: '/lien-he' }] } }, { upsert: true });
await Page.updateOne({ slug: 'lien-he-dev' }, { $setOnInsert: { title: '[DEV] Trang mẫu', slug: 'lien-he-dev', body: '<p>[DEV]</p>', status: 'draft' } }, { upsert: true });
console.log('DEV fixtures ready (products:', [p1, p2, p3].map((p) => p.sku).join(', '), ')');
await mongoose.disconnect();
