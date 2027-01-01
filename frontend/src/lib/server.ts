import { headers } from 'next/headers';
import { translate, localPath, type Locale } from '../i18n/locale';

export function language(): Locale {
  return headers().get('x-store-language') === 'en' ? 'en' : 'vi';
}
export const tr = (text: string) => translate(language(), text);

export function alternatives(path: string) {
  const url = new URL(path, SITE);
  const vi = localPath(url.pathname + url.search, 'vi');
  const en = localPath(vi, 'en');
  return { canonical: language() === 'en' ? en : vi, languages: { vi, en, 'x-default': vi } };
}

import { notFound, permanentRedirect, redirect } from 'next/navigation';
import type { Metadata } from 'next';

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export type Res<T> = { status: number; data: T | null; meta?: any };

/** Server-side API read. Never throws on network failure (returns status 0) so pages degrade instead of 500. */
export async function sget<T = any>(path: string, opts: { revalidate?: number } = {}): Promise<Res<T>> {
  try {
    const r = await fetch(`${API}/api/v1${path}`, { next: { revalidate: opts.revalidate ?? 120 } });
    if (!r.ok) return { status: r.status, data: null };
    const j = await r.json();
    return { status: r.status, data: j.data as T, meta: j.meta };
  } catch {
    return { status: 0, data: null };
  }
}

/** Missing resource: consult the 301/302 table (old slugs) before returning a real 404 (never a soft 404). */
export async function missing(path: string): Promise<never> {
  let target: { to: string; code: number } | undefined;
  try {
    const r = await fetch(`${API}/seo/redirect?path=${encodeURIComponent(path)}`, { next: { revalidate: 60 } });
    if (r.ok) target = (await r.json())?.data;
  } catch {
    notFound();
  }
  if (!target?.to || target.to === path) notFound();
  if (target.code === 302 || target.code === 307) redirect(localPath(target.to, language()));
  permanentRedirect(localPath(target.to, language()));
}

/** Map the API's `seo` block to Next metadata. `noindex` forces noindex (filters, pagination variants, utility pages). */
export function metaFrom(seo: any, o: { noindex?: boolean; canonical?: string; image?: string } = {}): Metadata {
  const robots: string = o.noindex ? 'noindex,follow' : seo?.robots ?? 'index,follow';
  const [idx, fol] = robots.split(',');
  const canonical = o.canonical ?? seo?.canonical;
  return {
    title: seo?.title, description: seo?.description ?? undefined,
    alternates: canonical ? alternatives(canonical) : undefined,
    robots: { index: idx === 'index', follow: fol !== 'nofollow' },
    openGraph: { title: seo?.title, description: seo?.description ?? undefined, url: canonical ? alternatives(canonical).canonical : undefined, locale: language() === "en" ? "en_US" : "vi_VN", type: 'website', images: o.image ? [{ url: o.image }] : undefined },
  };
}
export const noindexMeta = (title: string): Metadata => ({ title, robots: { index: false, follow: true } });
export const qs = (o: Record<string, any>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v)); const s = p.toString(); return s ? `?${s}` : ''; };
