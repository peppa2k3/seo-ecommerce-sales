'use client';
import { useLanguage } from '@/i18n/client';
import Link from '@/i18n/client';
import { useCallback, useEffect, useState } from 'react';
import { api, errMsg } from '@/lib/client';
import { useAuth, useCart, useQuote } from '@/lib/providers';
import { vnd } from '@/lib/format';

export default function CartPage() {
  const { tr } = useLanguage();
  const [cart, setCart] = useState<any>(null); const [msg, setMsg] = useState<string | null>(null);
  const { ready, user } = useAuth();
  const { refresh } = useCart(); const quote = useQuote();
  const load = useCallback(async () => { const r = await api('/shop/cart'); if (r.ok) setCart(r.data); await refresh(); }, [refresh]);
  useEffect(() => { if (ready) load(); }, [load, ready, user]);
  async function setQty(id: string, qty: number) { const r = await api(`/shop/cart/items/${id}`, { method: 'PUT', body: { qty } }); if (!r.ok) setMsg(errMsg(r)); load(); }
  if (!cart) return <div className="container-x py-10">{tr("Đang tải giỏ hàng…")}</div>;
  const blocked = cart.rejected as { productId: string; reason: string }[];
  return (
    <div className="container-x py-6">
      
      <h1 className="mb-4 text-2xl font-bold">{tr("Giỏ hàng")}</h1>
      {cart.lines.length === 0 && !blocked.length && <p className="card p-6 text-center">{tr("Giỏ hàng trống.")} <Link className="underline" href="/">{tr("Tiếp tục mua sắm")}</Link></p>}
      {cart.lines.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="card divide-y">
            {cart.lines.map((l: any) => (
              <div key={l.productId} className="flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1"><p className="font-medium">{l.name}</p><p className="text-xs text-slate-500">{tr("Mã:")} {l.sku} · {vnd(l.unitPrice)}</p></div>
                <input aria-label={`${tr("Số lượng")} ${l.name}`} type="number" min={1} max={9999} defaultValue={l.qty} className="input !w-20" onBlur={(e) => { const q = Number(e.target.value); if (q !== l.qty && q >= 1) setQty(l.productId, q); }} />
                <p className="w-28 text-right font-semibold">{vnd(l.lineTotal)}</p>
                <button className="text-sm text-accent underline" onClick={() => setQty(l.productId, 0)}>{tr("Xoá")}</button>
              </div>
            ))}
          </div>
          <aside className="card h-fit space-y-3 p-4">
            <p className="flex justify-between"><span>{tr("Tạm tính")}</span><strong>{vnd(cart.subtotal)}</strong></p>
            <p className="text-xs text-slate-500">{tr("Phí vận chuyển sẽ được nhân viên xác nhận khi liên hệ.")}</p>
            <Link href="/thanh-toan" className={`btn w-full ${blocked.length ? 'pointer-events-none opacity-50' : ''}`}>{tr("Tiến hành đặt hàng")}</Link>
          </aside>
        </div>
      )}
      {blocked.length > 0 && (
        <div role="alert" className="card mt-4 border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-semibold">{tr("Một số sản phẩm không thể đặt mua trực tuyến (cần báo giá hoặc không còn bán).")}</p>
          <ul className="mt-1 list-disc pl-5">{blocked.map((b) => <li key={b.productId}>{b.reason === 'QUOTE_ONLY' ? tr("Sản phẩm liên hệ báo giá") : b.reason === 'LOGIN_REQUIRED' ? tr("Cần đăng nhập để xem giá") : tr("Sản phẩm không còn kinh doanh")} — <button className="underline" onClick={() => setQty(b.productId, 0)}>{tr("Xoá khỏi giỏ")}</button></li>)}</ul>
        </div>
      )}
      {msg && <p role="alert" className="mt-3 text-sm text-accent">{msg}</p>}
      {quote.items.length > 0 && <p className="mt-4 text-sm">{tr("Bạn có")} {quote.items.length} {tr("sản phẩm trong")} <Link className="underline" href="/bao-gia">{tr("danh sách báo giá")}</Link>.</p>}
    </div>
  );
}
