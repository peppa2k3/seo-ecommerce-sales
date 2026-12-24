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
  try {
    const r = await fetch(`${API}/seo/redirect?path=${encodeURIComponent(path)}`, { next: { revalidate: 60 } });
    const to = r.ok ? (await r.json())?.data?.to : null;
    if (to) { const code = (await r.clone().json().catch(() => null))?.data?.code; if (code === 302 || code === 307) redirect(to); permanentRedirect(to); }
  } catch (e: any) { if (e?.digest?.startsWith?.('NEXT_REDIRECT')) throw e; }
  notFound();
}

/** Map the API's `seo` block to Next metadata. `noindex` forces noindex (filters, pagination variants, utility pages). */
export function metaFrom(seo: any, o: { noindex?: boolean; canonical?: string; image?: string } = {}): Metadata {
  const robots: string = o.noindex ? 'noindex,follow' : seo?.robots ?? 'index,follow';
  const [idx, fol] = robots.split(',');
  const canonical = o.canonical ?? seo?.canonical;
  return {
    title: seo?.title, description: seo?.description ?? undefined,
    alternates: canonical ? { canonical } : undefined,
    robots: { index: idx === 'index', follow: fol !== 'nofollow' },
    openGraph: { title: seo?.title, description: seo?.description ?? undefined, url: canonical, type: 'website', images: o.image ? [{ url: o.image }] : undefined },
  };
}
export const noindexMeta = (title: string): Metadata => ({ title, robots: { index: false, follow: true } });
export const qs = (o: Record<string, any>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v)); const s = p.toString(); return s ? `?${s}` : ''; };
