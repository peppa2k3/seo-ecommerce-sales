import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { Media, Product } from '../../models/index.js';
import { DomainError, notFound } from '../../shared/errors.js';

const WIDTHS = [480, 960, 1600];
const ALLOWED = new Set(['jpeg', 'png', 'webp', 'avif']); // SVG/GIF rejected on purpose (XSS / animation)
export const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Validates by decoding (not by trusting MIME/extension), strips metadata (sharp drops EXIF by default),
 * auto-rotates, and writes responsive WebP + AVIF variants. Naming convention `${base}-${w}.webp|avif`
 * is relied upon by the frontend to build srcset.
 */
export async function saveImage(buffer, { alt, userId }) {
  if (!alt?.trim() || alt.trim().length < 3) throw new DomainError('ALT_REQUIRED', 'Alt text is required (SEO/accessibility)');
  let meta;
  try { meta = await sharp(buffer, { limitInputPixels: 50_000_000 }).metadata(); } catch { throw new DomainError('INVALID_IMAGE', 'File is not a valid image'); }
  if (!ALLOWED.has(meta.format)) throw new DomainError('UNSUPPORTED_FORMAT', 'Only JPEG, PNG, WebP, AVIF are accepted');
  const now = new Date(), sub = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const dir = path.join(env.uploadDir, sub); await fs.mkdir(dir, { recursive: true });
  const base = crypto.randomBytes(8).toString('hex');
  const widths = WIDTHS; // fixed set: frontend builds srcset from the naming convention (small originals are simply not enlarged)
  const variants = [];
  for (const w of widths) {
    const pipe = sharp(buffer).rotate().resize({ width: w, withoutEnlargement: true });
    await pipe.clone().webp({ quality: 80 }).toFile(path.join(dir, `${base}-${w}.webp`));
    await pipe.clone().avif({ quality: 55 }).toFile(path.join(dir, `${base}-${w}.avif`));
    variants.push({ width: w, format: 'webp', url: `${env.mediaBaseUrl}/${sub}/${base}-${w}.webp` }, { width: w, format: 'avif', url: `${env.mediaBaseUrl}/${sub}/${base}-${w}.avif` });
  }
  const best = variants.filter((v) => v.format === 'webp').at(-1);
  return Media.create({ filename: `${base}`, alt: alt.trim(), width: meta.width, height: meta.height, bytes: buffer.length, base: `${env.mediaBaseUrl}/${sub}/${base}`, variants, url: best.url, uploadedBy: userId });
}
export async function removeMedia(id) {
  const m = await Media.findById(id); if (!m) throw notFound('Media');
  if (await Product.exists({ 'images.url': { $in: m.variants.map((v) => v.url) } })) throw new DomainError('MEDIA_IN_USE', 'Image is used by a product', { status: 409 });
  await Promise.all(m.variants.map((v) => fs.rm(path.join(env.uploadDir, v.url.slice(env.mediaBaseUrl.length)), { force: true })));
  await m.deleteOne();
}
