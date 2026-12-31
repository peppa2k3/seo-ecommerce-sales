import Link from 'next/link';
import { Pagination } from '@/components/Pagination';
import { ProductGrid } from '@/components/ProductCard';
import { noindexMeta, qs, sget } from '@/lib/server';

export const metadata = noindexMeta('Tìm kiếm'); // internal search results are never indexed (BR-S4)
const LIMIT = 24;
export default async function Search({ searchParams: promise }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const searchParams = await promise;
  const q = typeof searchParams.q === 'string' ? searchParams.q.trim().slice(0, 60) : ''; const page = Math.max(1, Math.min(999999, Math.floor(Number(searchParams.page) || 1)));
  const machine = searchParams.scope === 'machine';
  const [prods, models] = await Promise.all([
    q && !machine ? sget<any[]>(`/catalog/products${qs({ q, page, limit: LIMIT })}`, { revalidate: 30 }) : Promise.resolve(null),
    q.length >= 2 ? sget<any>(`/catalog/machines/search${qs({ q })}`, { revalidate: 30 }) : Promise.resolve(null),
  ]);
  const foundModels: any[] = models?.data?.models ?? [], foundParts: any[] = models?.data?.products ?? [];
  return (
    <div className="container-x space-y-6 py-6">
      <h1 className="text-2xl font-bold">{q ? `Kết quả cho “${q}”` : 'Tìm kiếm'}</h1>
      {foundModels.length > 0 && <section><h2 className="mb-2 font-semibold">Dòng máy</h2><ul className="flex flex-wrap gap-2">{foundModels.map((m: any) => <li key={m.path}><Link href={m.path} className="btn-outline">{m.brand} {m.name}</Link></li>)}</ul></section>}
      {machine && foundParts.length > 0 && <section><h2 className="mb-2 font-semibold">Theo mã vật tư</h2><ul className="list-disc pl-5">{foundParts.map((p: any) => <li key={p.slug}><Link className="text-brand-dark underline" href={`/san-pham/${p.slug}`}>{p.name} ({p.sku})</Link></li>)}</ul></section>}
      {prods && prods.status !== 200 && <p role="alert" className="card p-4">Không tải được kết quả. Vui lòng thử lại.</p>}
      {prods?.status === 200 && <><ProductGrid items={prods.data ?? []} /><Pagination base="/tim-kiem" params={{ q, scope: machine ? 'machine' : 'product' }} page={page} total={prods.meta?.total ?? 0} limit={LIMIT} /></>}
      {q && (!prods || prods.status === 200) && !(prods?.data?.length || foundModels.length || foundParts.length) && <p className="card p-6 text-center text-slate-500">Không tìm thấy kết quả. Hãy thử mã vật tư hoặc tên model khác, hoặc <Link className="underline" href="/lien-he">liên hệ</Link> để được tư vấn.</p>}
    </div>
  );
}
