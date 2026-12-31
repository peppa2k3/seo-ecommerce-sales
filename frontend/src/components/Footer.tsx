import Link from 'next/link';
export function Footer({ config, policies, menu }: { config: any; policies: { title: string; slug: string }[]; menu: any[] }) {
  return (
    <footer className="store-footer">
      <div className="container-x grid gap-4 py-5 text-sm md:grid-cols-3">
        <div>
          <p className="text-xl font-bold text-white">{config?.siteName ?? 'Cửa hàng'}</p>
          {config?.organization?.legalName && <p className="mt-1">{config.organization.legalName}</p>}
          {config?.address && <p className="mt-1">Địa chỉ: {config.address}</p>}
          {config?.hotline && <p>Hotline: <a href={`tel:${config.hotline.replace(/[^0-9+]/g, '')}`} className="font-semibold">{config.hotline}</a></p>}
          {config?.email && <p>Email: <a href={`mailto:${config.email}`}>{config.email}</a></p>}
          {config?.workingHours && <p>Giờ làm việc: {config.workingHours}</p>}
        </div>
        <div>
          <p className="footer-heading">Chính sách</p>
          <ul className="mt-2 space-y-1">{policies.map((p) => <li key={p.slug}><Link href={`/trang/${p.slug}`} className="footer-link">{p.title}</Link></li>)}</ul>
        </div>
        <div>
          <p className="footer-heading">Liên kết</p>
          <ul className="mt-2 space-y-1">{menu.map((m: any) => <li key={m.href}><Link href={m.href} className="footer-link">{m.label}</Link></li>)}
            <li><Link href="/tra-cuu-don-hang" className="footer-link">Tra cứu đơn hàng</Link></li></ul>
          {config?.social?.length > 0 && <div className="mt-3 flex flex-wrap gap-3">{config.social.map((s: any) => <a key={s.url} href={s.url} rel="noopener noreferrer nofollow" target="_blank" className="underline">{s.name}</a>)}</div>}
        </div>
      </div>
    <div className="footer-bottom"><div className="container-x py-3">© {config?.siteName ?? 'Cửa hàng'} · Thông tin sản phẩm và báo giá</div></div>
    </footer>
  );
}
