import { tr } from '@/lib/server';
import Link from '@/i18n/client';
export function Footer({ config, policies, menu }: { config: any; policies: { title: string; slug: string }[]; menu: any[] }) {
  return (
    <footer className="mt-10 border-t border-slate-200 bg-white">
      <div className="container-x grid gap-6 py-8 text-sm md:grid-cols-3">
        <div>
          <p className="text-lg font-bold text-accent">{config?.siteName ?? ''}</p>
          {config?.organization?.legalName && <p className="mt-1">{config.organization.legalName}</p>}
          {config?.address && <p className="mt-1">{tr("Địa chỉ:")} {config.address}</p>}
          {config?.hotline && <p>Hotline: <a href={`tel:${config.hotline.replace(/[^0-9+]/g, '')}`} className="font-semibold">{config.hotline}</a></p>}
          {config?.email && <p>Email: <a href={`mailto:${config.email}`}>{config.email}</a></p>}
          {config?.workingHours && <p>{tr("Giờ làm việc:")} {config.workingHours}</p>}
        </div>
        <div>
          <p className="font-semibold">{tr("Chính sách")}</p>
          <ul className="mt-2 space-y-1">{policies.map((p) => <li key={p.slug}><Link href={`/trang/${p.slug}`} className="hover:text-brand-dark">{p.title}</Link></li>)}</ul>
        </div>
        <div>
          <p className="font-semibold">{tr("Liên kết")}</p>
          <ul className="mt-2 space-y-1">{menu.map((m: any) => <li key={m.href}><Link href={m.href} className="hover:text-brand-dark">{tr(m.label)}</Link></li>)}
            <li><Link href="/tra-cuu-don-hang" className="hover:text-brand-dark">{tr("Tra cứu đơn hàng")}</Link></li></ul>
          {config?.social?.length > 0 && <div className="mt-3 flex gap-3">{config.social.map((s: any) => <a key={s.url} href={s.url} rel="noopener noreferrer nofollow" target="_blank" className="underline">{s.name}</a>)}</div>}
        </div>
      </div>
    </footer>
  );
}
