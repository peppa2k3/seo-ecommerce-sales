'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/client';

export function SearchBox() {
  const router = useRouter();
  const [navigating, startTransition] = useTransition();
  const [q, setQ] = useState(''); const [scope, setScope] = useState('product');
  const [res, setRes] = useState<any>(null); const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => {
    let active = true;
    setRes(null); setOpen(false); setPending(false);
    const query = q.trim();
    if (query.length < 2) return;
    const t = setTimeout(async () => {
      if (active) setPending(true);
      try {
        const r = await api('/catalog/suggest?q=' + encodeURIComponent(query));
        if (active && r.ok) { setRes(r.data); setOpen(box.current?.contains(document.activeElement) ?? false); }
      } finally { if (active) setPending(false); }
    }, 250);
    return () => { active = false; clearTimeout(t); };
  }, [q]);
  useEffect(() => { const h = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('pointerdown', h); return () => document.removeEventListener('pointerdown', h); }, []);
  return (
    <form ref={box} action="/tim-kiem" role="search" className="relative w-full" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}
      onSubmit={e => { e.preventDefault(); if (!q.trim()) return; setOpen(false); startTransition(() => router.push('/tim-kiem?' + new URLSearchParams({ q: q.trim(), scope }).toString())); }}>
      <div className="flex w-full rounded-md border-2 border-brand bg-white">
        <label className="sr-only" htmlFor="scope">Phạm vi tìm kiếm</label>
        <select id="scope" name="scope" value={scope} onChange={e => setScope(e.target.value)} className="max-w-[38%] rounded-l border-r border-slate-400 bg-slate-50 px-1 text-xs sm:px-2 sm:text-sm">
          <option value="product">Sản phẩm</option><option value="machine">Theo máy</option>
        </select>
        <input name="q" aria-label="Tên, mã sản phẩm hoặc model máy" value={q} maxLength={60} required onChange={e => { setOpen(false); setQ(e.target.value); }} onFocus={() => res && setOpen(true)} autoComplete="off" placeholder="Tên, mã vật tư, model…" className="min-w-0 flex-1 px-2 py-3 text-sm" />
        <button className="rounded-r bg-brand px-3 text-sm font-bold text-white hover:bg-brand-dark" type="submit" disabled={navigating}>{navigating ? 'Đang tìm…' : 'Tìm'}</button>
      </div>
      {pending && <span className="sr-only" role="status">Đang tìm gợi ý…</span>}
      {open && res && (res.products?.length || res.models?.length) ? (
        <div className="absolute left-0 right-0 top-full z-[60] mt-1 max-h-80 overflow-auto rounded-md border border-slate-400 bg-white p-2 shadow-lg">
          {res.models?.map((m: any) => <Link key={m.path} href={m.path} onClick={() => setOpen(false)} className="block rounded px-2 py-2 text-sm hover:bg-brand-soft">Máy: {m.brand} {m.name}</Link>)}
          {res.products?.map((p: any) => <Link key={p.slug} href={'/san-pham/' + p.slug} onClick={() => setOpen(false)} className="block rounded px-2 py-2 text-sm hover:bg-brand-soft">{p.name} <span className="text-slate-600">({p.sku})</span></Link>)}
        </div>
      ) : null}
    </form>
  );
}
