import { tr, alternatives, language } from '@/lib/server';
import Link from '@/i18n/client';
import { Img } from '@/components/Img';
import { MachineFinder } from '@/components/MachineFinder';
import { ProductGrid } from '@/components/ProductCard';
import { sget } from '@/lib/server';

export default async function Home() {
  const [home, brands] = await Promise.all([sget<any>('/catalog/home', { revalidate: 60 }), sget<any[]>('/catalog/brands', { revalidate: 300 })]);
  const h = home.data ?? { categories: [], banners: [], newProducts: [], featuredProducts: [], sections: [] };
  const by = (pos: string) => h.banners.filter((b: any) => b.position === pos);
  const heroes = by('hero');
  return (
    <div className="container-x space-y-6 py-4">
      <h1 className="sr-only">{tr("Máy in, linh kiện và thiết bị văn phòng")}</h1>
      {heroes.length > 0 && (
        <section aria-label="Banner" className="flex snap-x snap-mandatory overflow-x-auto rounded-lg">
          {heroes.map((b: any, i: number) => {
            const pic = <Img src={b.image.url} alt={b.image.alt} sizes="100vw" className="h-auto w-full" priority={i === 0} />;
            return <div key={b._id} className="w-full shrink-0 snap-center">{b.href ? <Link href={b.href}>{pic}</Link> : pic}</div>;
          })}
        </section>
      )}
      {h.categories.length > 0 && (
        <nav aria-label={tr("Danh mục nhanh")} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {h.categories.slice(0, 6).map((c: any) => <Link key={c._id} href={`/danh-muc/${c.fullPath}`} className="btn !py-3 text-center">{c.name}</Link>)}
        </nav>
      )}
      <section className="grid gap-4 lg:grid-cols-[320px_1fr]" aria-label={tr("Tìm theo máy và thương hiệu")}>
        <MachineFinder brands={(brands.data ?? []).map((b) => ({ name: b.name, slug: b.slug }))} />
        <div className="card grid grid-cols-2 gap-2 p-3 sm:grid-cols-3 lg:grid-cols-5">
          {(brands.data ?? []).map((b: any) => (
            <Link key={b.slug} href={`/thuong-hieu/${b.slug}`} className="grid h-20 place-items-center rounded border border-slate-200 bg-white p-2 text-center font-bold hover:border-brand">
              {b.logo?.url ? <Img src={b.logo.url} alt={b.logo.alt ?? b.name} sizes="160px" className="max-h-14 w-auto object-contain" /> : b.name}
            </Link>
          ))}
        </div>
      </section>
      {[[tr("Sản phẩm mới"), h.newProducts, 'home-new'], [tr("Sản phẩm nổi bật"), h.featuredProducts, 'home-featured']].map(([title, items, pos]: any) => items.length > 0 && (
        <section key={pos} aria-labelledby={pos}>
          <h2 id={pos} className="mb-3 inline-block rounded-md bg-brand px-4 py-1.5 text-lg font-bold text-white">{title}</h2>
          {by(pos).slice(0, 1).map((b: any) => <Img key={b._id} src={b.image.url} alt={b.image.alt} sizes="100vw" className="mb-3 h-auto w-full rounded-lg" />)}
          <ProductGrid items={items.slice(0, 4)} />
        </section>
      ))}
      {h.sections.map((s: any) => (
        <section key={s.category._id} aria-labelledby={`c-${s.category._id}`}>
          <div className="mb-3 flex items-end justify-between"><h2 id={`c-${s.category._id}`} className="text-2xl font-bold">{s.category.name}</h2><Link className="text-sm font-semibold text-brand-dark underline" href={`/danh-muc/${s.category.fullPath}`}>{tr("Xem tất cả")}</Link></div>
          <ProductGrid items={s.products} />
        </section>
      ))}
      {home.status === 0 && <p role="alert" className="card p-4 text-center text-slate-600">{tr("Không kết nối được máy chủ dữ liệu. Vui lòng thử lại sau.")}</p>}
    </div>
  );
}

export function generateMetadata() {
  return { alternates: alternatives('/'), ...(language() === 'en' ? { title: tr('Máy in, linh kiện và thiết bị văn phòng') } : {}) };
}
