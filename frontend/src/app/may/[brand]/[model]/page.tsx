import { tr } from '@/lib/server';
import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { ProductGrid } from '@/components/ProductCard';
import { metaFrom, missing, noindexMeta, sget } from '@/lib/server';

type Props = { params: { brand: string; model: string } };
const url = (p: Props['params']) => `/catalog/machines/${encodeURIComponent(p.brand)}/${encodeURIComponent(p.model)}`;
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await sget<any>(url(params), { revalidate: 60 });
  return r.data ? metaFrom(r.data.seo) : noindexMeta(tr("Không tìm thấy model máy"));
}
export default async function MachinePage({ params }: Props) {
  const r = await sget<any>(url(params), { revalidate: 60 });
  if (!r.data) return missing(`/may/${decodeURIComponent(params.brand)}/${decodeURIComponent(params.model)}`);
  const { brand, model, groups, breadcrumbs, seo } = r.data;
  return (
    <>
      <JsonLd data={seo.jsonLd} /><Breadcrumbs items={breadcrumbs} />
      <div className="container-x space-y-6 pb-8">
        <h1 className="text-2xl font-bold">{tr("Vật tư, linh kiện máy")} {brand.name} {model.name}</h1>
        <p className="text-sm text-slate-600">{tr("Mã model:")} {model.modelCode}{tr(". Chỉ hiển thị sản phẩm đã được xác minh tương thích.")}</p>
        {groups.length === 0 && <p className="card p-4">{tr("Chưa có sản phẩm tương thích đã xác minh cho model này. Vui lòng liên hệ để được tư vấn.")}</p>}
        {groups.map((g: any) => <section key={g.type._id} id={g.type.slug} className="scroll-mt-24"><h2 className="mb-3 text-xl font-bold">{g.type.name}</h2><ProductGrid items={g.products} /></section>)}
      </div>
    </>
  );
}
