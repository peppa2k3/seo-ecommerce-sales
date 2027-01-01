import { tr } from '@/lib/server';
import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { metaFrom, missing, noindexMeta, sget } from '@/lib/server';

type Props = { params: { slug: string } };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await sget<any>(`/content/pages/${encodeURIComponent(params.slug)}`, { revalidate: 300 });
  return r.data ? metaFrom(r.data.seo) : noindexMeta(tr("Không tìm thấy trang"));
}
export default async function StaticPage({ params }: Props) {
  const slug = decodeURIComponent(params.slug);
  const r = await sget<any>(`/content/pages/${encodeURIComponent(slug)}`, { revalidate: 300 });
  if (!r.data) return missing(`/trang/${slug}`);
  return (
    <>
      <JsonLd data={r.data.seo.jsonLd} /><Breadcrumbs items={r.data.breadcrumbs} />
      <div className="container-x max-w-4xl pb-8"><h1 className="text-3xl font-bold">{r.data.page.title}</h1><div className="prose-lite card mt-4 p-5" dangerouslySetInnerHTML={{ __html: r.data.page.body ?? '' }} /></div>
    </>
  );
}
