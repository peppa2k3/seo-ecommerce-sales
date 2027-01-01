'use client';
import { useLanguage } from '@/i18n/client';
import { useState } from 'react';
import { api, errMsg } from '@/lib/client';
import { useCart, useQuote } from '@/lib/providers';
import { track, item } from '@/lib/analytics';
import type { PriceInfo } from './Price';

export type Buyable = { _id: string; sku: string; name: string; slug: string; images?: { url: string }[]; price: PriceInfo };

export function AddButtons({ p, withQty = false, compact = false }: { p: Buyable; withQty?: boolean; compact?: boolean }) {
  const { tr } = useLanguage();
  const cart = useCart(); const quote = useQuote();
  const [qty, setQty] = useState(1); const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const n = Math.max(1, Math.min(9999, qty || 1));

  async function addCart() {
    setBusy(true); setMsg(null);
    const cur = await api('/shop/cart');
    const existing = cur.ok ? ((cur.data.lines as any[]).find((l) => String(l.productId) === p._id)?.qty ?? 0) : 0;
    const r = await api(`/shop/cart/items/${p._id}`, { method: 'PUT', body: { qty: Math.min(9999, existing + n) } });
    setBusy(false);
    if (!r.ok) return setMsg(errMsg(r));
    await cart.refresh(); setMsg(tr("Đã thêm vào giỏ hàng"));
    track('add_to_cart', { currency: 'VND', value: (p.price.amount ?? 0) * n, items: [item({ sku: p.sku, name: p.name, price: p.price.amount, qty: n })] });
  }
  function addQuote() { quote.add({ id: p._id, sku: p.sku, name: p.name, slug: p.slug, image: p.images?.[0]?.url }, n); setMsg(tr("Đã thêm vào danh sách báo giá")); }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {withQty && <input aria-label={tr("Số lượng")} type="number" min={1} max={9999} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="input !w-20" />}
        {p.price.canAddToCart && <button className={compact ? 'btn !px-3 !py-1.5' : 'btn'} disabled={busy} onClick={addCart}>{tr("Thêm vào giỏ")}</button>}
        <button className={compact ? 'btn-outline !px-3 !py-1.5' : 'btn-outline'} onClick={addQuote}>{p.price.canAddToCart ? tr("Báo giá") : tr("Thêm vào báo giá")}</button>
      </div>
      {msg && <p role="status" className="text-sm text-slate-600">{msg}</p>}
    </div>
  );
}
