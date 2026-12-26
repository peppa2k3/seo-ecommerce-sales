import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { Pagination } from '@/components/Pagination';
import { ProductGrid } from '@/components/ProductCard';
import { metaFrom, missing, noindexMeta, qs, sget } from '@/lib/server';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };
const LIMIT = 24;
export async function generateMetadata({ params: paramsPromise, searchParams: searchParamsPromise }: Props): Promise<Metadata> {
  const params = await paramsPromise; const searchParams = await searchParamsPromise;
  const r = await sget<any>(`/catalog/brands/${encodeURIComponent(params.slug)}`);
  if (!r.data) return noindexMeta('Không tìm thấy thương hiệu');
  const page = Number(searchParams.page) || 1;
  return metaFrom(r.data.seo, { canonical: page > 1 ? `${r.data.seo.canonical}?page=${page}` : r.data.seo.canonical });
}
export default async function BrandPage({ params: paramsPromise, searchParams: searchParamsPromise }: Props) {
  const params = await paramsPromise; const searchParams = await searchParamsPromise;
  const slug = decodeURIComponent(params.slug);
  const r = await sget<any>(`/catalog/brands/${encodeURIComponent(slug)}`);
  if (!r.data) return missing(`/thuong-hieu/${slug}`);
  const page = Math.max(1, Number(searchParams.page) || 1);
  const list = await sget<any[]>(`/catalog/products${qs({ brand: slug, page, limit: LIMIT, sort: 'new' })}`, { revalidate: 60 });
  return (
    <>
      <JsonLd data={r.data.seo.jsonLd} /><Breadcrumbs items={r.data.breadcrumbs} />
      <div className="container-x pb-6">
        <h1 className="text-2xl font-bold">{r.data.brand.name}</h1>
        {r.data.brand.description && <p className="mt-2 max-w-3xl text-slate-600">{r.data.brand.description}</p>}
        <div className="mt-4"><ProductGrid items={list.data ?? []} /></div>
        <Pagination base={`/thuong-hieu/${slug}`} params={{}} page={page} total={list.meta?.total ?? 0} limit={LIMIT} />
      </div>
    </>
  );
}
