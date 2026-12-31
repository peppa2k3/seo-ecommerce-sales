'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, errMsg } from '@/lib/client';
import { useQuote } from '@/lib/providers';
import { track } from '@/lib/analytics';

export default function QuotePage() {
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
  if (code) return <div className="container-x max-w-xl py-10 text-center"><h1 className="text-2xl font-bold text-brand-dark">Đã gửi yêu cầu báo giá</h1><p className="mt-2">Mã yêu cầu: <strong>{code}</strong>. Nhân viên kinh doanh sẽ liên hệ với bạn sớm.</p><Link className="btn mt-4" href="/">Về trang chủ</Link></div>;
  return (
    <div className="container-x py-6">
      
      <h1 className="mb-4 text-2xl font-bold">Danh sách báo giá</h1>
      {q.items.length === 0 ? <div className="card p-4 text-center"><p>Danh sách trống. Hãy bấm “Báo giá” ở trang sản phẩm để thêm vào đây.</p><Link className="btn mt-3" href="/">Xem sản phẩm</Link></div> : (
        <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="card divide-y divide-slate-300"><div className="bg-brand-soft p-3 font-semibold text-brand-dark">{q.items.length} sản phẩm cần báo giá</div>
            {q.items.map((i) => (
              <div key={i.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1"><Link href={`/san-pham/${i.slug}`} className="font-medium hover:text-brand-dark">{i.name}</Link><p className="text-xs text-slate-500">Mã: {i.sku}</p></div>
                <input aria-label={`Số lượng ${i.name}`} type="number" min={1} max={9999} value={i.qty} onChange={(e) => q.setQty(i.id, Number(e.target.value))} className="input !w-20" />
                <button type="button" className="text-sm text-accent underline" onClick={() => q.remove(i.id)}>Xoá</button>
              </div>
            ))}
          </div>
          <div className="card h-fit space-y-3 p-4"><h2 className="text-lg font-bold text-brand-dark">Thông tin liên hệ</h2><p className="text-sm text-slate-600">Nhân viên sẽ xác nhận đơn giá và thời gian giao hàng.</p>
            <input required minLength={2} className="input" aria-label="Họ và tên *" placeholder="Họ và tên *" value={f.fullName} onChange={set('fullName')} autoComplete="name" />
            <input required pattern="[0-9+\s().\-]{8,20}" className="input" aria-label="Số điện thoại *" placeholder="Số điện thoại *" value={f.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" />
            <input type="email" className="input" aria-label="Email" placeholder="Email" value={f.email} onChange={set('email')} autoComplete="email" />
            <input className="input" aria-label="Công ty" placeholder="Công ty" value={f.company} onChange={set('company')} autoComplete="organization" />
            <textarea className="input" rows={3} maxLength={1000} aria-label="Yêu cầu thêm" placeholder="Yêu cầu thêm" value={f.message} onChange={set('message')} />
            {err && <p role="alert" className="text-sm text-accent">{err}</p>}
            <button className="btn w-full" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu báo giá'}</button>
          </div>
        </form>
      )}
    </div>
  );
}
