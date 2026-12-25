import mongoose from 'mongoose';
const { Schema } = mongoose;
const oid = (ref, extra = {}) => ({ type: Schema.Types.ObjectId, ref, ...extra });
const opts = { timestamps: true };

export const SeoSchema = new Schema({
  title: { type: String, maxlength: 70 }, description: { type: String, maxlength: 170 },
  focusKeyword: String, searchIntent: { type: String, enum: ['informational', 'commercial', 'transactional', 'navigational'] },
  canonicalOverridePath: String, robots: { type: String, enum: ['index', 'noindex', 'noindex,nofollow'], default: 'index' },
  ogImage: String,
}, { _id: false });
const ImageSchema = new Schema({ url: { type: String, required: true }, alt: { type: String, required: true, trim: true }, order: Number }, { _id: false });
const SlugHist = [{ type: String }];
const STATUS = { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', index: true };

// ---- Auth / RBAC ----
export const Role = mongoose.model('Role', new Schema({ name: { type: String, unique: true, required: true }, permissions: [String], isSystem: { type: Boolean, default: false } }, opts));
export const User = mongoose.model('User', new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  fullName: { type: String, required: true }, phone: String,
  roles: [oid('Role')], tier: { type: String, default: 'retail' }, // price tier, see OPEN_QUESTIONS Q3
  status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  emailVerifiedAt: Date, failedLogins: { type: Number, default: 0 }, lockedUntil: Date, lastLoginAt: Date,
}, opts));
export const Session = mongoose.model('Session', new Schema({
  user: oid('User', { index: true, required: true }), family: { type: String, index: true }, tokenHash: { type: String, unique: true },
  userAgent: String, ip: String, expiresAt: { type: Date, index: { expires: 0 } }, revokedAt: Date,
}, opts));
export const OneTimeToken = mongoose.model('OneTimeToken', new Schema({
  user: oid('User', { required: true }), kind: { type: String, enum: ['reset', 'verify'] }, tokenHash: { type: String, unique: true },
  expiresAt: { type: Date, index: { expires: 0 } }, usedAt: Date,
}, opts));
export const LoginHistory = mongoose.model('LoginHistory', new Schema({ user: oid('User'), email: String, success: Boolean, ip: String, userAgent: String }, { timestamps: { createdAt: 'at', updatedAt: false } }));
export const AuditLog = mongoose.model('AuditLog', new Schema({
  actor: oid('User', { index: true }), action: { type: String, index: true }, entity: { kind: String, id: String },
  before: Schema.Types.Mixed, after: Schema.Types.Mixed, ip: String, requestId: String,
}, { timestamps: { createdAt: 'at', updatedAt: false } })); // append-only: no update/delete routes exist

// ---- Catalog ----
export const Brand = mongoose.model('Brand', new Schema({ name: { type: String, required: true }, slug: { type: String, unique: true, required: true }, logo: ImageSchema, description: String, status: STATUS, seo: SeoSchema, slugHistory: SlugHist }, opts));
export const Category = mongoose.model('Category', (() => {
  const s = new Schema({
    name: { type: String, required: true }, slug: { type: String, required: true }, parent: oid('Category', { default: null, index: true }),
    fullPath: { type: String, unique: true }, // e.g. "muc-in/hop-muc" -> /danh-muc/muc-in/hop-muc ; derived by service
    level: { type: Number, default: 0 }, order: { type: Number, default: 0 }, description: String, status: STATUS, seo: SeoSchema, slugHistory: SlugHist,
  }, opts);
  s.index({ parent: 1, slug: 1 }, { unique: true });
  return s;
})());
export const ProductType = mongoose.model('ProductType', new Schema({ name: { type: String, required: true }, slug: { type: String, unique: true, required: true }, order: Number }, opts)); // "phần tử": toner, drum, fuser, chip...
export const MachineModel = mongoose.model('MachineModel', (() => {
  const s = new Schema({
    brand: oid('Brand', { required: true }), name: { type: String, required: true }, modelCode: { type: String, required: true }, aliases: [String],
    slug: { type: String, required: true }, series: String, machineProduct: oid('Product'), status: STATUS, seo: SeoSchema, slugHistory: SlugHist,
  }, opts);
  s.index({ brand: 1, slug: 1 }, { unique: true });
  s.index({ name: 'text', modelCode: 'text', aliases: 'text' });
  return s;
})());
export const Product = mongoose.model('Product', (() => {
  const s = new Schema({
    name: { type: String, required: true }, slug: { type: String, required: true, unique: true }, sku: { type: String, required: true, unique: true },
    partNumbers: [{ type: String, index: true }],            // mã vật tư (e.g. T-3028) - exact searchable
    gtin: { type: String, match: /^\d{8,14}$/ },           // optional barcode, used by Merchant feed only when real
    kind: { type: String, enum: ['machine', 'part', 'consumable', 'accessory', 'other'], required: true },
    productType: oid('ProductType', { index: true }), brand: oid('Brand', { required: true, index: true }),
    categories: [oid('Category', { index: true })], primaryCategory: oid('Category', { required: true }),
    shortDescription: String, description: String, specs: [{ key: String, value: String, _id: false }],
    images: [ImageSchema], faq: [{ question: String, answer: String, _id: false }],
    pricing: {
      mode: { type: String, enum: ['public', 'account', 'quote'], default: 'quote' },
      publicPrice: { type: Number, min: 1, validate: Number.isInteger },
      tierPrices: [{ tier: String, price: { type: Number, min: 1, validate: Number.isInteger }, _id: false }],
    },
    trackStock: { type: Boolean, default: true }, status: STATUS, publishedAt: Date, seo: SeoSchema, slugHistory: SlugHist,
    flags: { isNew: Boolean, isFeatured: Boolean },
  }, opts);
  s.index({ name: 'text', sku: 'text', partNumbers: 'text' });
  s.index({ status: 1, primaryCategory: 1, brand: 1 });
  return s;
})());
export const Compatibility = mongoose.model('Compatibility', (() => {
  const s = new Schema({
    product: oid('Product', { required: true }), machineModel: oid('MachineModel', { required: true }),
    status: { type: String, enum: ['unverified', 'verified', 'rejected'], default: 'unverified', index: true },
    evidence: { source: { type: String, enum: ['manufacturer_spec', 'supplier_datasheet', 'physical_test'] }, note: String },
    verifiedBy: oid('User'), verifiedAt: Date,
  }, opts);
  s.index({ product: 1, machineModel: 1 }, { unique: true });
  s.index({ machineModel: 1, status: 1 });
  return s;
})());

// ---- Inventory ----
export const Inventory = mongoose.model('Inventory', new Schema({
  product: oid('Product', { unique: true, required: true }),
  onHand: { type: Number, default: 0, min: 0, validate: Number.isInteger }, reserved: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  lowStockThreshold: { type: Number, default: 0 },
}, opts));
export const StockMovement = mongoose.model('StockMovement', new Schema({
  product: oid('Product', { index: true }), type: { type: String, enum: ['receive', 'adjust', 'reserve', 'release', 'commit', 'restock_return'] },
  qty: Number, ref: { kind: String, id: String }, note: String, by: oid('User'),
}, { timestamps: { createdAt: 'at', updatedAt: false } }));

// ---- Sales ----
export const Cart = mongoose.model('Cart', new Schema({
  user: oid('User', { index: true, sparse: true }), guestId: { type: String, index: true, sparse: true },
  items: [{ product: oid('Product'), qty: { type: Number, min: 1, max: 9999 }, _id: false }], // no prices stored: always repriced server-side
  expiresAt: { type: Date, index: { expires: 0 } },
}, opts));
export const Counter = mongoose.model('Counter', new Schema({ _id: String, seq: { type: Number, default: 0 } }));
export const Order = mongoose.model('Order', new Schema({
  code: { type: String, unique: true }, user: oid('User', { index: true }),
  contact: { fullName: String, phone: String, email: String }, shippingAddress: { line1: String, ward: String, district: String, province: String },
  items: [{ product: oid('Product'), sku: String, name: String, qty: Number, unitPrice: Number, lineTotal: Number, _id: false }], // immutable snapshot
  subtotal: Number, discount: { type: Number, default: 0 }, promoCode: String, shippingFee: { type: Number, default: 0 }, total: Number,
  status: { type: String, default: 'pending', index: true }, statusHistory: [{ from: String, to: String, by: oid('User'), note: String, at: Date, _id: false }],
  paymentMethod: { type: String, enum: ['cod', 'bank_transfer', 'online'], required: true },
  paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded'], default: 'unpaid' },
  reservationExpiresAt: Date, note: String, quoteCode: { type: String, unique: true, sparse: true },
}, opts));
export const Promotion = mongoose.model('Promotion', new Schema({
  code: { type: String, unique: true, uppercase: true, required: true }, type: { type: String, enum: ['percent', 'fixed'], required: true },
  value: { type: Number, required: true }, maxDiscount: Number, minOrderValue: Number, startsAt: Date, endsAt: Date,
  usageLimit: Number, usedCount: { type: Number, default: 0 }, perUserLimit: Number, status: { type: String, enum: ['active', 'paused'], default: 'paused' },
  appliesTo: { productIds: [oid('Product')], categoryIds: [oid('Category')] },
}, opts));
export const PromotionUsage = mongoose.model('PromotionUsage', new Schema({ promotion: oid('Promotion', { index: true }), user: oid('User'), email: String, order: oid('Order') }, opts));
export const QuoteRequest = mongoose.model('QuoteRequest', new Schema({
  code: { type: String, unique: true }, user: oid('User'), contact: { fullName: { type: String, required: true }, phone: { type: String, required: true }, email: String, company: String },
  items: [{ product: oid('Product'), sku: String, name: String, qty: Number, unitPrice: Number, _id: false }], message: String,
  revision: { type: Number, default: 0 }, orderCode: String, quotedAt: Date,
  status: { type: String, enum: ['new', 'contacted', 'quoted', 'won', 'lost'], default: 'new', index: true }, assignedTo: oid('User'), notes: [{ by: oid('User'), text: String, at: Date, _id: false }],
  source: { page: String, utm: Schema.Types.Mixed },
}, opts));

export const CustomerProfile = mongoose.model('CustomerProfile', new Schema({
  phone: { type: String, required: true, unique: true }, segment: String, note: String, updatedBy: oid('User'),
}, opts));

// ---- Content & SEO ----
export const Article = mongoose.model('Article', new Schema({
  title: { type: String, required: true }, slug: { type: String, unique: true, required: true }, excerpt: String, body: String, images: [ImageSchema],
  topic: String, role: { type: String, enum: ['pillar', 'supporting', 'standalone'], default: 'standalone' }, pillar: oid('Article'),
  targetKeyword: String, relatedProducts: [oid('Product')], relatedModels: [oid('MachineModel')], status: STATUS, publishedAt: Date, author: oid('User'),
  seo: SeoSchema, slugHistory: SlugHist,
}, opts));
export const Redirect = mongoose.model('Redirect', new Schema({ from: { type: String, unique: true, required: true }, to: { type: String, required: true }, code: { type: Number, enum: [301, 302, 307, 308], default: 301 }, auto: Boolean, hits: { type: Number, default: 0 } }, opts));

// ---- Phase 2 additions ----
export const Review = mongoose.model('Review', (() => {
  const s = new Schema({
    product: oid('Product', { required: true }), user: oid('User', { required: true }), rating: { type: Number, min: 1, max: 5, required: true, validate: Number.isInteger },
    title: { type: String, maxlength: 120 }, body: { type: String, maxlength: 2000 }, verifiedPurchase: Boolean,
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true }, moderatedBy: oid('User'), moderatedAt: Date,
  }, opts);
  s.index({ product: 1, user: 1 }, { unique: true }); // one review per user per product
  return s;
})());
export const Wishlist = mongoose.model('Wishlist', new Schema({ user: oid('User', { unique: true, required: true }), products: [oid('Product')] }, opts));
export const Media = mongoose.model('Media', new Schema({
  filename: String, alt: { type: String, required: true }, width: Number, height: Number, bytes: Number, base: { type: String, index: true },
  variants: [{ width: Number, format: String, url: String, _id: false }], url: String, uploadedBy: oid('User'),
}, opts));
export const Banner = mongoose.model('Banner', new Schema({
  title: { type: String, required: true }, image: ImageSchema, mobileImage: ImageSchema, href: String,
  position: { type: String, enum: ['hero', 'home-new', 'home-featured', 'sidebar'], required: true, index: true },
  order: { type: Number, default: 0 }, startsAt: Date, endsAt: Date, active: { type: Boolean, default: true },
}, opts));
export const Menu = mongoose.model('Menu', new Schema({
  location: { type: String, enum: ['header', 'footer'], unique: true },
  items: [{ label: String, href: String, badge: String, children: [{ label: String, href: String, _id: false }], _id: false }],
}, opts));
export const SiteConfig = mongoose.model('SiteConfig', new Schema({
  key: { type: String, default: 'main', unique: true }, siteName: String, logo: ImageSchema, hotline: String, phone: String, zaloUrl: String, fanpageUrl: String, email: String,
  address: String, workingHours: String, topbarNote: String, social: [{ name: String, url: String, _id: false }],
  bankAccounts: [{ bank: String, number: String, holder: String, branch: String, _id: false }],
  defaultSeo: SeoSchema, ga4MeasurementId: String, gscVerification: String, gtmId: String,
  organization: { legalName: String, taxCode: String, sameAs: [String] },
}, opts));
export const ContactMessage = mongoose.model('ContactMessage', new Schema({
  fullName: { type: String, required: true }, phone: String, email: String, message: { type: String, required: true },
  status: { type: String, enum: ['new', 'handled'], default: 'new', index: true }, handledBy: oid('User'), source: String,
}, opts));
export const Page = mongoose.model('Page', new Schema({
  title: { type: String, required: true }, slug: { type: String, unique: true, required: true }, group: { type: String, enum: ['policy', 'about', 'other'], default: 'other' },
  body: String, order: { type: Number, default: 0 }, status: STATUS, seo: SeoSchema, slugHistory: SlugHist,
}, opts));
