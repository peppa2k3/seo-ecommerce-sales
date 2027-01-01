'use client';
import { useLanguage } from '@/i18n/client';
import Link from '@/i18n/client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';

export function SearchBox() {
  const { tr, local } = useLanguage();
  const [q, setQ] = useState(''); const [scope, setScope] = useState('product');
  const [res, setRes] = useState<any>(null); const [open, setOpen] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return; }
    const t = setTimeout(async () => { const r = await api(`/catalog/suggest?q=${encodeURIComponent(q.trim())}`); if (r.ok) { setRes(r.data); setOpen(true); } }, 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => { const h = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('click', h); return () => document.removeEventListener('click', h); }, []);
  return (
    <form ref={box} action={local("/tim-kiem")} role="search" className="relative flex w-full overflow-hidden rounded-md border border-slate-300 bg-white">
      <label className="sr-only" htmlFor="scope">{tr("Phạm vi tìm kiếm")}</label>
      <select id="scope" name="scope" value={scope} onChange={(e) => setScope(e.target.value)} className="border-r border-slate-200 bg-slate-50 px-2 text-sm">
        <option value="product">{tr("Tìm sản phẩm")}</option><option value="machine">{tr("Tìm theo máy")}</option>
      </select>
      <input name="q" value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => res && setOpen(true)} autoComplete="off" placeholder={tr("Nhập tên sản phẩm, mã vật tư, model máy…")} className="min-w-0 flex-1 px-3 py-2 text-sm outline-none" />
      <button className="bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark" type="submit">{tr("Tìm")}</button>
      {open && res && (res.products?.length || res.models?.length) ? (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-96 overflow-auto rounded-md border border-slate-200 bg-white p-2 shadow-lg">
          {res.models?.map((m: any) => <Link key={m.path} href={m.path} onClick={() => setOpen(false)} className="block rounded px-2 py-1.5 text-sm hover:bg-brand-soft">{tr("Máy:")} {m.brand} {m.name}</Link>)}
          {res.products?.map((p: any) => <Link key={p.slug} href={`/san-pham/${p.slug}`} onClick={() => setOpen(false)} className="block rounded px-2 py-1.5 text-sm hover:bg-brand-soft">{p.name} <span className="text-slate-400">({p.sku})</span></Link>)}
        </div>
      ) : null}
    </form>
  );
}
