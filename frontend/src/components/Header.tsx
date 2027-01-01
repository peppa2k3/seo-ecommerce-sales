import { LanguageSwitch } from '@/i18n/client';
import { tr } from '@/lib/server';
import Link from '@/i18n/client';
import { Img } from './Img';
import { SearchBox } from './SearchBox';
import { HeaderCounters } from './HeaderCounters';

type Cat = { _id: string; name: string; fullPath: string; parent: string | null; level: number };
const defaultNav = () => [{ label: tr("Thương hiệu"), href: '/thuong-hieu' }, { label: tr("Tin tức"), href: '/tin-tuc' }, { label: tr("Báo giá"), href: '/bao-gia' }, { label: tr("Liên hệ"), href: '/lien-he' }];

function CategoryMenu({ cats }: { cats: Cat[] }) {
  const roots = cats.filter((c) => c.level === 0);
  return (
    <div className="group relative">
      <button className="btn-outline whitespace-nowrap" aria-haspopup="true">{tr("☰ Danh mục sản phẩm")}</button>
      {roots.length > 0 && (
        <div className="invisible absolute left-0 top-full z-40 w-[min(92vw,720px)] rounded-md border border-slate-200 bg-white p-4 opacity-0 shadow-lg group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {roots.map((r) => (
              <div key={r._id}>
                <Link href={`/danh-muc/${r.fullPath}`} className="font-semibold text-brand-dark hover:underline">{r.name}</Link>
                <ul className="mt-1 space-y-1 text-sm">{cats.filter((c) => c.parent === r._id).map((c) => <li key={c._id}><Link href={`/danh-muc/${c.fullPath}`} className="text-slate-600 hover:text-brand-dark">{c.name}</Link></li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Header({ config, menu, cats }: { config: any; menu: any[]; cats: Cat[] }) {
  const nav = menu.length ? menu : defaultNav();
  return (
    <header className="bg-white shadow-sm">
      {(config?.topbarNote || config?.workingHours || config?.hotline) && (
        <div className="bg-brand text-xs text-white">
          <div className="container-x flex flex-wrap items-center justify-between gap-x-4 py-1.5">
            <span>{[config?.topbarNote, config?.workingHours].filter(Boolean).join(' | ')}</span>
            {config?.phone && <span>{tr("Tổng đài:")} <a className="font-semibold" href={`tel:${config.phone.replace(/[^0-9+]/g, '')}`}>{config.phone}</a></span>}
          </div>
        </div>
      )}
      <div className="container-x flex flex-wrap items-center gap-3 py-3 lg:flex-nowrap">
        <Link href="/" className="shrink-0 text-2xl font-extrabold tracking-tight text-accent" aria-label={config?.siteName ?? tr("Trang chủ")}>
          {config?.logo?.url ? <Img src={config.logo.url} alt={config.logo.alt ?? config.siteName ?? 'Logo'} className="h-10 w-auto" priority /> : (config?.siteName ?? tr("Cửa hàng"))}
        </Link>
        <CategoryMenu cats={cats} />
        <div className="order-last w-full lg:order-none lg:flex-1"><SearchBox /></div>
        <HeaderCounters />
        <LanguageSwitch />
      </div>
      <nav className="border-t border-slate-100 bg-slate-50" aria-label={tr("Menu chính")}>
        <ul className="container-x flex items-center gap-1 overflow-x-auto py-1 text-sm font-semibold">
          <li><Link href="/" className="block px-3 py-2 hover:text-brand-dark">{tr("Trang chủ")}</Link></li>
          {nav.map((it: any) => (
            <li key={it.href + it.label} className="group relative">
              <Link href={it.href} className="block whitespace-nowrap px-3 py-2 hover:text-brand-dark">{tr(it.label)}{it.badge && <sup className="ml-0.5 rounded bg-accent px-1 text-[9px] text-white">{it.badge}</sup>}{it.children?.length ? ' ▾' : ''}</Link>
              {it.children?.length > 0 && (
                <ul className="invisible absolute left-0 top-full z-40 min-w-48 rounded-md border border-slate-200 bg-white py-1 opacity-0 shadow-lg group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  {it.children.map((c: any) => <li key={c.href}><Link href={c.href} className="block px-3 py-1.5 font-normal hover:bg-brand-soft">{tr(c.label)}</Link></li>)}
                </ul>
              )}
            </li>
          ))}
          {config?.hotline && <li className="ml-auto whitespace-nowrap rounded-full border border-brand bg-white px-3 py-1">Hotline: <a className="font-bold text-accent" href={`tel:${config.hotline.replace(/[^0-9+]/g, '')}`}>{config.hotline}</a></li>}
        </ul>
      </nav>
    </header>
  );
}
