'use client';
import { useLanguage } from '@/i18n/client';
import { useState } from 'react';
import { api, errMsg } from '@/lib/client';
import { ORDER_LABEL, dateVi, vnd } from '@/lib/format';

export default function Track() {
  const { tr } = useLanguage();
  const [code, setCode] = useState(''); const [phone, setPhone] = useState(''); const [o, setO] = useState<any>(null); const [err, setErr] = useState<string | null>(null);
  async function go(e: React.FormEvent) { e.preventDefault(); setErr(null); setO(null); const r = await api(`/shop/orders/track?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone)}`); r.ok ? setO(r.data) : setErr(r.status === 404 ? tr("Không tìm thấy đơn hàng khớp mã và số điện thoại.") : errMsg(r)); }
  return (
    <div className="container-x max-w-xl py-8">
      
      <h1 className="mb-4 text-2xl font-bold">{tr("Tra cứu đơn hàng")}</h1>
      <form onSubmit={go} className="card space-y-3 p-4"><input required className="input" placeholder={tr("Mã đơn hàng")} value={code} onChange={(e) => setCode(e.target.value)} /><input required className="input" placeholder={tr("Số điện thoại đặt hàng")} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" /><button className="btn w-full">{tr("Tra cứu")}</button>{err && <p role="alert" className="text-sm text-accent">{err}</p>}</form>
      {o && <div className="card mt-4 space-y-2 p-4 text-sm"><p><strong>{o.code}</strong> · {dateVi(o.createdAt)} · <strong>{tr(ORDER_LABEL[o.status]) ?? o.status}</strong></p>{o.items.map((i: any) => <p key={i.sku}>{i.name} × {i.qty}</p>)}<p className="border-t pt-2">{tr("Tổng:")} <strong>{vnd(o.total)}</strong></p><ol className="border-t pt-2 text-slate-600">{o.statusHistory.map((h: any, i: number) => <li key={i}>{dateVi(h.at)} — {tr(ORDER_LABEL[h.to]) ?? h.to}</li>)}</ol></div>}
    </div>
  );
}
