import type { Metadata } from 'next';
import Link from 'next/link';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { Pagination } from '@/components/Pagination';
import { ProductFilters } from '@/components/ProductFilters';
import { ProductGrid } from '@/components/ProductCard';
import { metaFrom, missing, noindexMeta, qs, sget } from '@/lib/server';

type Props = { params: Promise<{ path: string[] }>; searchParams: Promise<Record<string, string | undefined>> };
const LIMIT = 24;
const full = (p: string[]) => p.map(decodeURIComponent).join('/').toLowerCase();
const isFiltered = (s: Awaited<Props['searchParams']>) => !!(s.brand || s.type || (s.sort && s.sort !== 'new'));

export async function generateMetadata({ params: paramsPromise, searchParams: searchParamsPromise }: Props): Promise<Metadata> {
  const params = await paramsPromise; const searchParams = await searchParamsPromise;
  const r = await sget<any>(`/catalog/category${qs({ path: full(params.path) })}`);
  if (!r.data) return noindexMeta('Không tìm thấy danh mục');
  const page = Number(searchParams.page) || 1, base = r.data.seo.canonical;
  // Filter/sort variants: noindex + canonical to the clean category. Deep pages: self-canonical.
  return metaFrom(r.data.seo, { noindex: isFiltered(searchParams), canonical: isFiltered(searchParams) || page === 1 ? base : `${base}?page=${page}` });
}

export default async function CategoryPage({ params: paramsPromise, searchParams: searchParamsPromise }: Props) {
  const params = await paramsPromise; const searchParams = await searchParamsPromise;
  const path = full(params.path);
  const r = await sget<any>(`/catalog/category${qs({ path })}`);
  if (!r.data) return missing(`/danh-muc/${path}`);
  const page = Math.max(1, Number(searchParams.page) || 1);
  const [list, brands, types] = await Promise.all([
    sget<any[]>(`/catalog/products${qs({ category: path, brand: searchParams.brand, type: searchParams.type, sort: searchParams.sort, page, limit: LIMIT })}`, { revalidate: 60 }),
    sget<any[]>('/catalog/brands', { revalidate: 300 }), sget<any[]>('/catalog/product-types', { revalidate: 300 }),
  ]);
  const { category, children, breadcrumbs, seo } = r.data;
  return (
    <>
      <JsonLd data={seo.jsonLd} />
      <Breadcrumbs items={breadcrumbs} />
      <div className="container-x pb-6">
        <h1 className="text-2xl font-bold">{category.name}</h1>
        {category.description && <p className="mt-2 max-w-3xl text-slate-600">{category.description}</p>}
        {children.length > 0 && <ul className="my-4 flex flex-wrap gap-2">{children.map((c: any) => <li key={c.fullPath}><Link className="btn-outline" href={`/danh-muc/${c.fullPath}`}>{c.name}</Link></li>)}</ul>}
        <ProductFilters brands={brands.data ?? []} types={types.data ?? []} params={searchParams} />
        <ProductGrid items={list.data ?? []} />
        <Pagination base={`/danh-muc/${path}`} params={{ brand: searchParams.brand, type: searchParams.type, sort: searchParams.sort }} page={page} total={list.meta?.total ?? 0} limit={LIMIT} />
      </div>
    </>
  );
}
