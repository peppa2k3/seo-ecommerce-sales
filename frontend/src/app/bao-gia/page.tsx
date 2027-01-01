'use client';
import { useLanguage } from '@/i18n/client';
import Link from '@/i18n/client';
import { useState } from 'react';
import { api, errMsg } from '@/lib/client';
import { useQuote } from '@/lib/providers';
import { track } from '@/lib/analytics';

export default function QuotePage() {
  const { tr } = useLanguage();
  const q = useQuote();
  const [f, setF] = useState({ fullName: '', phone: '', email: '', company: '', message: '' });
  const [err, setErr] = useState<string | null>(null); const [code, setCode] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setBusy(true);
    const r = await api('/shop/quotes', { body: { contact: { fullName: f.fullName, phone: f.phone, email: f.email || undefined, company: f.company || undefined }, items: q.items.map((i) => ({ product: i.id, qty: i.qty })), message: f.message || undefined, source: { page: '/bao-gia' } } });
    setBusy(false);
    if (!r.ok) return setErr(errMsg(r));
    setCode(r.data.code); q.clear(); track('generate_lead', { method: 'quote_request' });
  }
  if (code) return <div className="container-x max-w-xl py-10 text-center"><h1 className="text-2xl font-bold text-brand-dark">{tr("Đã gửi yêu cầu báo giá")}</h1><p className="mt-2">{tr("Mã yêu cầu:")} <strong>{code}</strong>{tr(". Nhân viên kinh doanh sẽ liên hệ với bạn sớm.")}</p><Link className="btn mt-4" href="/">{tr("Về trang chủ")}</Link></div>;
  return (
    <div className="container-x py-6">
      
      <h1 className="mb-4 text-2xl font-bold">{tr("Danh sách báo giá")}</h1>
      {q.items.length === 0 ? <p className="card p-6 text-center">{tr("Danh sách trống. Hãy bấm “Báo giá” ở trang sản phẩm để thêm vào đây.")}</p> : (
        <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="card divide-y">
            {q.items.map((i) => (
              <div key={i.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1"><Link href={`/san-pham/${i.slug}`} className="font-medium hover:text-brand-dark">{i.name}</Link><p className="text-xs text-slate-500">{tr("Mã:")} {i.sku}</p></div>
                <input aria-label={`${tr("Số lượng")} ${i.name}`} type="number" min={1} max={9999} value={i.qty} onChange={(e) => q.setQty(i.id, Number(e.target.value))} className="input !w-20" />
                <button type="button" className="text-sm text-accent underline" onClick={() => q.remove(i.id)}>{tr("Xoá")}</button>
              </div>
            ))}
          </div>
          <div className="card h-fit space-y-2 p-4">
            <input required minLength={2} className="input" placeholder={tr("Họ và tên *")} value={f.fullName} onChange={set('fullName')} autoComplete="name" />
            <input required pattern="[0-9+\s().\-]{8,20}" className="input" placeholder={tr("Số điện thoại *")} value={f.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" />
            <input type="email" className="input" placeholder="Email" value={f.email} onChange={set('email')} autoComplete="email" />
            <input className="input" placeholder={tr("Công ty")} value={f.company} onChange={set('company')} autoComplete="organization" />
            <textarea className="input" rows={3} maxLength={1000} placeholder={tr("Yêu cầu thêm")} value={f.message} onChange={set('message')} />
            {err && <p role="alert" className="text-sm text-accent">{err}</p>}
            <button className="btn w-full" disabled={busy}>{busy ? tr("Đang gửi…") : tr("Gửi yêu cầu báo giá")}</button>
          </div>
        </form>
      )}
    </div>
  );
}
