import Link from 'next/link';
import { Img } from './Img';
import { SearchBox } from './SearchBox';
import { HeaderCounters } from './HeaderCounters';
import { NavDisclosure } from './NavDisclosure';

type Cat = { _id: string; name: string; fullPath: string; parent: string | null; level: number };
const DEFAULT_NAV = [{ label: 'Thương hiệu', href: '/thuong-hieu' }, { label: 'Tin tức', href: '/tin-tuc' }, { label: 'Báo giá', href: '/bao-gia' }, { label: 'Liên hệ', href: '/lien-he' }];

function CategoryMenu({ cats }: { cats: Cat[] }) {
  const roots = cats.filter((c) => c.level === 0);
  return <NavDisclosure label="☰ Danh mục sản phẩm" className="category-menu" panelClass="category-panel">
    {roots.length ? <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {roots.map(r => <div key={r._id}><Link href={`/danh-muc/${r.fullPath}`} className="font-bold text-brand-dark hover:underline">{r.name}</Link>
        <ul className="mt-2 space-y-2 text-sm">{cats.filter(c => c.parent === r._id).map(c => <li key={c._id}><Link href={`/danh-muc/${c.fullPath}`} className="hover:underline">{c.name}</Link></li>)}</ul>
      </div>)}
    </div> : <p>Chưa có danh mục.</p>}
  </NavDisclosure>;
}

export function Header({ config, menu, cats }: { config: any; menu: any[]; cats: Cat[] }) {
  const nav = menu.length ? menu : DEFAULT_NAV;
  return (
    <header className="store-header">
      {(config?.topbarNote || config?.workingHours || config?.hotline) && (
        <div className="store-topbar">
          <div className="container-x flex flex-wrap items-center justify-between gap-x-4 py-1.5">
            <span>{[config?.topbarNote, config?.workingHours].filter(Boolean).join(' | ')}</span>
            {config?.phone && <span>Tổng đài: <a className="font-semibold" href={`tel:${config.phone.replace(/[^0-9+]/g, '')}`}>{config.phone}</a></span>}
          </div>
        </div>
      )}
      <div className="container-x header-main">
        <Link href="/" className="store-wordmark" aria-label={config?.siteName ?? 'Trang chủ'}>
          {config?.logo?.url ? <Img src={config.logo.url} alt={config.logo.alt ?? config.siteName ?? 'Logo'} className="h-10 w-auto" priority /> : (config?.siteName ?? 'Cửa hàng')}
        </Link>
        <CategoryMenu cats={cats} />
        <div className="header-search"><SearchBox /></div>
        <HeaderCounters />
      </div>
      <nav className="store-nav" aria-label="Menu chính">
        <ul className="container-x nav-list">
          <li><Link href="/" className="nav-link">Trang chủ</Link></li>
          {nav.map((it: any) => (
            <li key={it.href + it.label}>
              {it.children?.length ? <NavDisclosure label={it.label} className="nav-child" panelClass="child-panel">
                <Link href={it.href} className="block border-b pb-2 font-semibold">Xem {it.label}</Link>
                {it.children.map((c: any) => <Link key={c.href} href={c.href} className="block rounded px-2 py-2 hover:bg-brand-soft">{c.label}</Link>)}
              </NavDisclosure> : <Link href={it.href} className="nav-link">{it.label}{it.badge && <sup className="ml-1 rounded bg-accent px-1 text-[10px] text-white">{it.badge}</sup>}</Link>}
            </li>
          ))}
          {config?.hotline && <li className="nav-hotline">Hotline: <a className="font-bold text-white" href={`tel:${config.hotline.replace(/[^0-9+]/g, '')}`}>{config.hotline}</a></li>}
        </ul>
      </nav>
    </header>
  );
}
