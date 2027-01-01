'use client';
import { useLanguage } from '@/i18n/client';
import { useEffect, useState } from 'react';
import { AddButtons } from './AddButtons';
import { PriceLabel } from './Price';
import { api } from '@/lib/client';
import { useAuth } from '@/lib/providers';
import { track, item } from '@/lib/analytics';
import { STOCK_LABEL } from '@/lib/format';

/** SSR renders the anonymous price; once the user is known, account-tier prices are fetched. */
export function BuyBox({ slug, initial, phone, zaloUrl }: { slug: string; initial: any; phone?: string; zaloUrl?: string }) {
  const { tr } = useLanguage();
  const { user, ready } = useAuth();
  const [p, setP] = useState(initial);
  useEffect(() => { track('view_item', { currency: 'VND', value: initial.price?.amount ?? undefined, items: [item({ sku: initial.sku, name: initial.name, price: initial.price?.amount })] }); }, [initial]);
  useEffect(() => { if (!ready || !user) return; api(`/catalog/products/${encodeURIComponent(slug)}`).then((r) => { if (r.ok) setP({ ...initial, price: r.data.product.price, stock: r.data.product.stock }); }); }, [ready, user, slug, initial]);
  return (
    <div className="mt-4 space-y-3 rounded-lg bg-brand-soft p-4">
      <PriceLabel price={p.price} big />
      <p className="text-sm">{tr("Tình trạng:")} <strong>{tr(STOCK_LABEL[p.stock]) ?? tr("Liên hệ")}</strong></p>
      <AddButtons p={p} withQty />
      <div className="flex flex-wrap gap-2 text-sm">
        {phone && <a className="btn-accent" href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>{tr("Gọi")} {phone}</a>}
        {zaloUrl && <a className="btn-outline" href={zaloUrl} target="_blank" rel="noopener noreferrer">Chat Zalo</a>}
      </div>
    </div>
  );
}
