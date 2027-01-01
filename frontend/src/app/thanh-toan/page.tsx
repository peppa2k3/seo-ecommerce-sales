'use client';
import { useLanguage } from '@/i18n/client';
import Link from '@/i18n/client';
import { useEffect, useState } from 'react';
import { api, errMsg } from '@/lib/client';
import { useAuth, useCart } from '@/lib/providers';
import { track, item } from '@/lib/analytics';
import { vnd } from '@/lib/format';

export default function Checkout() {
  const { tr } = useLanguage();
  const { user, ready } = useAuth(); const { refresh } = useCart();
  const [cart, setCart] = useState<any>(null); const [banks, setBanks] = useState<any[]>([]);
  const [f, setF] = useState({ fullName: '', phone: '', email: '', line1: '', ward: '', district: '', province: '', note: '', paymentMethod: 'cod', promoCode: '' });
  const [promo, setPromo] = useState<any>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [done, setDone] = useState<any>(null);
  const set = (k: string) => (e: any) => setF((s) => ({ ...s, [k]: e.target.value }));

  useEffect(() => { if (!ready) return; api('/shop/cart').then((r) => { if (r.ok) { setCart(r.data); track('begin_checkout', { currency: 'VND', value: r.data.subtotal }); } }); api('/content/config').then((r) => setBanks(r.data?.config?.bankAccounts ?? [])); }, [ready, user]);
  async function checkPromo() { const r = await api('/shop/cart/promo/validate', { body: { code: f.promoCode } }); setPromo(r.ok ? r.data : { valid: false, reason: errMsg(r) }); }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null); setBusy(true);
    const r = await api('/shop/checkout', { body: { cartId: cart.cartId, contact: { fullName: f.fullName, phone: f.phone, email: f.email || undefined }, shippingAddress: { line1: f.line1, ward: f.ward || undefined, district: f.district || undefined, province: f.province }, paymentMethod: f.paymentMethod, promoCode: f.promoCode || undefined, note: f.note || undefined } });
    setBusy(false);
    if (r.error?.code === 'CART_CHANGED') return setErr(tr("Giỏ hàng đã thay đổi hoặc đơn đã được tạo. Vui lòng kiểm tra đơn hàng trước khi đặt lại."));
    if (!r.ok) return setErr(r.error?.code === 'INSUFFICIENT_STOCK' ? tr("Một sản phẩm không đủ tồn kho. Vui lòng kiểm tra lại giỏ hàng.") : errMsg(r));
    setDone(r.data); refresh();
    track('purchase', { transaction_id: r.data.code, currency: 'VND', value: r.data.total, items: r.data.items.map((i: any) => item({ sku: i.sku, name: i.name, price: i.unitPrice, qty: i.qty })) });
  }
  if (done) return (
    <div className="container-x max-w-2xl py-10 text-center">
      
      <h1 className="text-2xl font-bold text-brand-dark">{tr("Đặt hàng thành công")}</h1>
      <p className="mt-2">{tr("Mã đơn hàng:")} <strong>{done.code}</strong>{tr(". Tổng tạm tính:")} <strong>{vnd(done.total)}</strong> {tr("(chưa gồm phí vận chuyển nếu có).")}</p>
      {f.paymentMethod === 'bank_transfer' && banks.length > 0 && <div className="card mt-4 p-4 text-left text-sm"><p className="font-semibold">{tr("Thông tin chuyển khoản (ghi nội dung:")} {done.code})</p>{banks.map((b) => <p key={b.number}>{b.bank}: {b.number} — {b.holder}{b.branch ? ` (${b.branch})` : ''}</p>)}</div>}
      <p className="mt-4 text-sm">{tr("Tra cứu đơn bằng mã đơn và số điện thoại tại")} <Link className="underline" href="/tra-cuu-don-hang">{tr("Tra cứu đơn hàng")}</Link>.</p>
    </div>
  );
  if (cart && !cart.lines.length) return <div className="container-x py-10 text-center"><p>{tr("Giỏ hàng trống.")}</p><Link className="btn mt-3" href="/">{tr("Về trang chủ")}</Link></div>;
  return (
    <div className="container-x py-6">
      
      <h1 className="mb-4 text-2xl font-bold">{tr("Đặt hàng")}</h1>
      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="card grid gap-3 p-4 md:grid-cols-2">
          <label className="text-sm">{tr("Họ và tên *")}<input required minLength={2} className="input mt-1" value={f.fullName} onChange={set('fullName')} autoComplete="name" /></label>
          <label className="text-sm">{tr("Số điện thoại *")}<input required pattern="[0-9+\s().\-]{8,20}" className="input mt-1" value={f.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" /></label>
          <label className="text-sm md:col-span-2">Email<input type="email" className="input mt-1" value={f.email} onChange={set('email')} autoComplete="email" /></label>
          <label className="text-sm md:col-span-2">{tr("Địa chỉ *")}<input required minLength={3} className="input mt-1" value={f.line1} onChange={set('line1')} autoComplete="street-address" /></label>
          <label className="text-sm">{tr("Phường/Xã")}<input className="input mt-1" value={f.ward} onChange={set('ward')} /></label>
          <label className="text-sm">{tr("Quận/Huyện")}<input className="input mt-1" value={f.district} onChange={set('district')} /></label>
          <label className="text-sm md:col-span-2">{tr("Tỉnh/Thành phố *")}<input required className="input mt-1" value={f.province} onChange={set('province')} /></label>
          <label className="text-sm md:col-span-2">{tr("Ghi chú")}<textarea className="input mt-1" rows={2} maxLength={500} value={f.note} onChange={set('note')} /></label>
          <fieldset className="md:col-span-2"><legend className="text-sm font-semibold">{tr("Thanh toán")}</legend>
            {[['cod', tr("Thanh toán khi nhận hàng (COD)")], ['bank_transfer', tr("Chuyển khoản ngân hàng")]].map(([v, l]) => <label key={v} className="mr-4 inline-flex items-center gap-2 text-sm"><input type="radio" name="pm" checked={f.paymentMethod === v} onChange={() => setF((s) => ({ ...s, paymentMethod: v }))} />{l}</label>)}
          </fieldset>
        </div>
        <aside className="card h-fit space-y-3 p-4">
          {cart?.lines.map((l: any) => <p key={l.productId} className="flex justify-between gap-2 text-sm"><span>{l.name} × {l.qty}</span><span>{vnd(l.lineTotal)}</span></p>)}
          <div className="flex gap-2"><input className="input" placeholder={tr("Mã giảm giá")} value={f.promoCode} onChange={set('promoCode')} /><button type="button" className="btn-outline" onClick={checkPromo} disabled={!f.promoCode}>{tr("Áp dụng")}</button></div>
          {promo && <p className={`text-sm ${promo.valid ? 'text-green-700' : 'text-accent'}`}>{promo.valid ? `${tr("Giảm")} ${vnd(promo.discount)}` : `${tr("Mã không áp dụng được (")}${promo.reason})`}</p>}
          <p className="flex justify-between border-t pt-2"><span>{tr("Tạm tính")}</span><strong>{vnd((cart?.subtotal ?? 0) - (promo?.valid ? promo.discount : 0))}</strong></p>
          <p className="text-xs text-slate-500">{tr("Phí vận chuyển được xác nhận sau khi đặt hàng.")} {!user && tr("Bạn có thể đặt hàng không cần đăng nhập.")}</p>
          {err && <p role="alert" className="text-sm text-accent">{err}</p>}
          <button className="btn w-full" disabled={busy || !cart?.lines.length}>{busy ? tr("Đang xử lý…") : tr("Đặt hàng")}</button>
        </aside>
      </form>
    </div>
  );
}
