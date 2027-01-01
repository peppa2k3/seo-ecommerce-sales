'use client';
import { useLanguage } from '@/i18n/client';
import Link from '@/i18n/client';
import { Img } from './Img';
import { PriceLabel } from './Price';
import { AddButtons } from './AddButtons';
import { STOCK_LABEL } from '@/lib/format';

export function ProductCard({ p }: { p: any }) {
  const { tr } = useLanguage();
  return (
    <article className="card flex flex-col overflow-hidden">
      <Link href={`/san-pham/${p.slug}`} className="block bg-white p-3">
        <Img src={p.images?.[0]?.url} alt={p.images?.[0]?.alt ?? p.name} className="mx-auto aspect-square w-full object-contain" />
      </Link>
      <div className="flex flex-1 flex-col gap-1 border-t border-slate-100 p-3">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-5"><Link href={`/san-pham/${p.slug}`} className="hover:text-brand-dark">{p.name}</Link></h3>
        <p className="text-xs text-slate-500">{tr("Mã:")} {p.sku}{p.stock && p.stock !== 'contact' ? ` · ${tr(STOCK_LABEL[p.stock])}` : ''}</p>
        <div className="mt-auto pt-2"><PriceLabel price={p.price} /></div>
        <AddButtons p={p} compact />
      </div>
    </article>
  );
}
export function ProductGrid({ items }: { items: any[] }) {
  const { tr } = useLanguage();
  if (!items.length) return <p className="card p-6 text-center text-slate-500">{tr("Chưa có sản phẩm phù hợp.")}</p>;
  return <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">{items.map((p) => <ProductCard key={p._id} p={p} />)}</div>;
}
