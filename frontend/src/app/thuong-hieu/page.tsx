import { tr, alternatives } from '@/lib/server';
import type { Metadata } from 'next';
import Link from '@/i18n/client';
import { Img } from '@/components/Img';
import { sget } from '@/lib/server';
export function generateMetadata() { return { alternates: alternatives('/thuong-hieu'), title: tr("Thương hiệu"), description: tr("Danh sách thương hiệu máy in, máy photocopy và vật tư chúng tôi cung cấp.") }; }
export default async function Brands() {
  const r = await sget<any[]>('/content/brands-directory', { revalidate: 300 });
  return (
    <div className="container-x py-6">
      <h1 className="mb-4 text-2xl font-bold">{tr("Thương hiệu")}</h1>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{(r.data ?? []).map((b) => <li key={b.slug}><Link href={`/thuong-hieu/${b.slug}`} className="card grid h-24 place-items-center p-2 text-center font-bold hover:border-brand">{b.logo?.url ? <Img src={b.logo.url} alt={b.logo.alt ?? b.name} sizes="160px" className="max-h-16 w-auto object-contain" /> : b.name}</Link></li>)}</ul>
    </div>
  );
}
