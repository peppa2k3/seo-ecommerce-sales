import type { Metadata } from 'next';
import Link from 'next/link';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { ProductGrid } from '@/components/ProductCard';
import { dateVi } from '@/lib/format';
import { metaFrom, missing, noindexMeta, sget } from '@/lib/server';

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params: paramsPromise }: Props): Promise<Metadata> {
  const params = await paramsPromise;
  const r = await sget<any>(`/content/articles/${encodeURIComponent(params.slug)}`, { revalidate: 120 });
  return r.data ? metaFrom(r.data.seo, { image: r.data.article.images?.[0]?.url }) : noindexMeta('Không tìm thấy bài viết');
}
export default async function Article({ params: paramsPromise }: Props) {
  const params = await paramsPromise;
  const slug = decodeURIComponent(params.slug);
  const r = await sget<any>(`/content/articles/${encodeURIComponent(slug)}`, { revalidate: 120 });
  if (!r.data) return missing(`/tin-tuc/${slug}`);
  const { article: a, pillar, supporting, relatedProducts, relatedModels, breadcrumbs, seo } = r.data;
  return (
    <>
      <JsonLd data={seo.jsonLd} /><Breadcrumbs items={breadcrumbs} />
      <article className="container-x max-w-4xl pb-8">
        <h1 className="text-3xl font-bold leading-tight">{a.title}</h1>
        {a.publishedAt && <p className="mt-1 text-sm text-slate-500">{dateVi(a.publishedAt)}{a.author?.fullName ? ` · ${a.author.fullName}` : ''}</p>}
        {pillar && <p className="mt-3 text-sm">Thuộc chuyên đề: <Link className="text-brand-dark underline" href={`/tin-tuc/${pillar.slug}`}>{pillar.title}</Link></p>}
        <div className="prose-lite mt-4 card p-5" dangerouslySetInnerHTML={{ __html: a.body ?? '' }} />
        {supporting.length > 0 && <section className="mt-6"><h2 className="mb-2 text-lg font-bold">Bài viết liên quan trong chuyên đề</h2><ul className="list-disc pl-5">{supporting.map((s: any) => <li key={s.slug}><Link className="text-brand-dark underline" href={`/tin-tuc/${s.slug}`}>{s.title}</Link></li>)}</ul></section>}
        {relatedModels.length > 0 && <section className="mt-6"><h2 className="mb-2 text-lg font-bold">Dòng máy liên quan</h2><ul className="flex flex-wrap gap-2">{relatedModels.map((m: any) => <li key={m.path}><Link className="btn-outline" href={m.path}>{m.name}</Link></li>)}</ul></section>}
        {relatedProducts.length > 0 && <section className="mt-6"><h2 className="mb-3 text-lg font-bold">Sản phẩm liên quan</h2><ProductGrid items={relatedProducts} /></section>}
      </article>
    </>
  );
}
