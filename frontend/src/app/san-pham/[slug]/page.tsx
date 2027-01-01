import { tr } from '@/lib/server';
import type { Metadata } from 'next';
import Link from '@/i18n/client';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Img } from '@/components/Img';
import { JsonLd } from '@/components/JsonLd';
import { ProductGrid } from '@/components/ProductCard';
import { BuyBox } from '@/components/BuyBox';
import { ReviewForm } from '@/components/ReviewForm';
import { metaFrom, missing, noindexMeta, sget } from '@/lib/server';
import { dateVi } from '@/lib/format';

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await sget<any>(`/catalog/products/${encodeURIComponent(params.slug)}`, { revalidate: 60 });
  if (!r.data) return noindexMeta(tr("Không tìm thấy sản phẩm"));
  return metaFrom(r.data.seo, { image: r.data.product.images?.[0]?.url });
}

export default async function ProductPage({ params }: Props) {
  const slug = decodeURIComponent(params.slug);
  const [r, rv, cfg] = await Promise.all([sget<any>(`/catalog/products/${encodeURIComponent(slug)}`, { revalidate: 60 }), sget<any>(`/catalog/products/${encodeURIComponent(slug)}/reviews`, { revalidate: 120 }), sget<any>('/content/config', { revalidate: 300 })]);
  if (!r.data) return missing(`/san-pham/${slug}`);
  const { product: p, compatibleModels, related, seo } = r.data;
  const config = cfg.data?.config;
  return (
    <>
      <JsonLd data={seo.jsonLd} />
      <Breadcrumbs items={seo.breadcrumbs} />
      <div className="container-x grid gap-6 pb-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <section aria-label={tr("Hình ảnh")} className="card p-3">
          <Img src={p.images?.[0]?.url} alt={p.images?.[0]?.alt ?? p.name} sizes="(max-width:1024px) 100vw, 40vw" priority className="mx-auto aspect-square w-full object-contain" />
          {p.images?.length > 1 && <div className="mt-3 grid grid-cols-5 gap-2">{p.images.slice(1, 6).map((im: any) => <Img key={im.url} src={im.url} alt={im.alt} sizes="120px" className="aspect-square w-full rounded border object-contain" />)}</div>}
        </section>
        <section>
          <h1 className="text-2xl font-bold leading-8">{p.name}</h1>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-slate-500">{tr("Mã sản phẩm")}</dt><dd>{p.sku}</dd>
            <dt className="text-slate-500">{tr("Thương hiệu")}</dt><dd><Link className="text-brand-dark underline" href={`/thuong-hieu/${p.brand.slug}`}>{p.brand.name}</Link></dd>
            {p.partNumbers?.length > 0 && <><dt className="text-slate-500">{tr("Mã vật tư")}</dt><dd>{p.partNumbers.join(', ')}</dd></>}
            {rv.data?.aggregate?.count > 0 && <><dt className="text-slate-500">{tr("Đánh giá")}</dt><dd>{rv.data.aggregate.average}/5 ({rv.data.aggregate.count})</dd></>}
          </dl>
          {p.shortDescription && <p className="mt-3 text-slate-700">{p.shortDescription}</p>}
          <BuyBox slug={slug} initial={p} phone={config?.hotline} zaloUrl={config?.zaloUrl} />
        </section>
      </div>

      <div className="container-x space-y-6 pb-8">
        {p.description && <section className="card p-4"><h2 className="text-lg font-bold">{tr("Mô tả sản phẩm")}</h2><div className="prose-lite" dangerouslySetInnerHTML={{ __html: p.description }} /></section>}
        {p.specs?.length > 0 && <section className="card overflow-x-auto p-4"><h2 className="mb-2 text-lg font-bold">{tr("Thông số kỹ thuật")}</h2><table className="w-full text-sm"><tbody>{p.specs.map((s: any) => <tr key={s.key} className="border-t"><th className="w-1/3 py-2 pr-3 text-left font-medium text-slate-600">{s.key}</th><td>{s.value}</td></tr>)}</tbody></table></section>}
        {compatibleModels.length > 0 && <section className="card p-4"><h2 className="mb-2 text-lg font-bold">{tr("Tương thích với các máy")}</h2><ul className="flex flex-wrap gap-2">{compatibleModels.map((m: any) => <li key={m.path}><Link href={m.path} className="btn-outline">{m.name} ({m.modelCode})</Link></li>)}</ul></section>}
        {p.faq?.length > 0 && <section className="card p-4"><h2 className="mb-2 text-lg font-bold">{tr("Câu hỏi thường gặp")}</h2>{p.faq.map((f: any) => <details key={f.question} className="border-t py-2"><summary className="cursor-pointer font-medium">{f.question}</summary><p className="mt-1 text-slate-700">{f.answer}</p></details>)}</section>}
        <section className="card p-4" aria-labelledby="reviews">
          <h2 id="reviews" className="mb-2 text-lg font-bold">{tr("Đánh giá của khách hàng")}</h2>
          {(rv.data?.items ?? []).length === 0 && <p className="text-sm text-slate-500">{tr("Chưa có đánh giá nào.")}</p>}
          {(rv.data?.items ?? []).map((x: any, i: number) => <article key={i} className="border-t py-3 text-sm"><p className="font-semibold">{x.author} · {x.rating}/5{x.verifiedPurchase ? tr("· Đã mua hàng") : ''} <span className="font-normal text-slate-400">{dateVi(x.at)}</span></p>{x.title && <p className="font-medium">{x.title}</p>}{x.body && <p className="text-slate-700">{x.body}</p>}</article>)}
          <ReviewForm productId={p._id} />
        </section>
        {related.length > 0 && <section><h2 className="mb-3 text-xl font-bold">{tr("Sản phẩm liên quan")}</h2><ProductGrid items={related.slice(0, 4)} /></section>}
      </div>
    </>
  );
}
