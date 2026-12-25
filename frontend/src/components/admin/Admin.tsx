'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, errMsg } from '@/lib/client';
import { useAuth } from '@/lib/providers';
import { hasPerm } from '@/lib/perm';
import { RESOURCES, type Action, type Field, type Resource } from '@/lib/admin-config';

const get = (o: any, path: string) => path.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
const show = (v: any) => (v == null ? '' : typeof v === 'object' ? (Array.isArray(v) ? v.join(', ') : JSON.stringify(v)) : String(v));

/* ---------------- shell + auth gate ---------------- */
export function AdminShell({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth(); const path = usePathname();
  if (!ready) return <div className="container-x py-10">Đang tải…</div>;
  if (!user || user.permissions.length === 0) return <div className="container-x max-w-md py-10 text-center"><p className="mb-3">Bạn cần đăng nhập bằng tài khoản quản trị.</p><Link className="btn" href="/tai-khoan">Đăng nhập</Link></div>;
  const nav = RESOURCES.filter((r) => hasPerm(user.permissions, r.perm));
  return (
    <div className="container-x grid gap-4 py-4 md:grid-cols-[220px_1fr]">
      <aside className="card h-fit p-2"><ul className="text-sm">{nav.map((r) => { const href = r.key === 'dashboard' ? '/admin' : `/admin/${r.key}`; return <li key={r.key}><Link href={href} className={`block rounded px-3 py-1.5 hover:bg-brand-soft ${path === href ? 'bg-brand-soft font-semibold' : ''}`}>{r.title}</Link></li>; })}</ul></aside>
      <section className="min-w-0">{children}</section>
    </div>
  );
}

/* ---------------- form ---------------- */
function initial(fields: Field[], row?: any) {
  const v: Record<string, string | boolean> = {};
  for (const f of fields) {
    const raw = row ? get(row, f.name) : f.def;
    if (f.type === 'checkbox') v[f.name] = raw ?? false;
    else if (f.type === 'json') v[f.name] = raw === undefined ? '' : JSON.stringify(raw, null, 2);
    else if (f.type === 'list') v[f.name] = Array.isArray(raw) ? raw.join(', ') : '';
    else if (f.type === 'ref') v[f.name] = raw?._id ?? raw ?? '';
    else v[f.name] = raw == null ? '' : String(raw);
  }
  return v;
}
function convert(fields: Field[], v: Record<string, any>) {
  const out: Record<string, any> = {};
  for (const f of fields) {
    const raw = v[f.name];
    if (f.type === 'checkbox') { out[f.name] = !!raw; continue; }
    if (raw === '' || raw === undefined) continue;
    if (f.type === 'number') out[f.name] = Number(raw);
    else if (f.type === 'json') out[f.name] = JSON.parse(raw as string);
    else if (f.type === 'list') out[f.name] = (raw as string).split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    else if (f.type === 'select' && f.options?.every((o) => /^\d+$/.test(o))) out[f.name] = Number(raw);
    else out[f.name] = raw;
  }
  return out;
}
function RefSelect({ f, value, onChange }: { f: Field; value: string; onChange: (v: string) => void }) {
  const [opts, setOpts] = useState<any[]>([]);
  useEffect(() => { api(`${f.ref!.path}?limit=100`).then((r) => r.ok && setOpts(r.data)); }, [f.ref]);
  return <select className="input mt-1" required={f.required} value={value} onChange={(e) => onChange(e.target.value)}><option value="">—</option>{opts.map((o) => <option key={o._id} value={o._id}>{show(get(o, f.ref!.label))}</option>)}</select>;
}
export function FormDialog({ title, fields, row, onSubmit, onClose, submitLabel = 'Lưu' }: { title: string; fields: Field[]; row?: any; onSubmit: (values: any) => Promise<string | null>; onClose: () => void; submitLabel?: string }) {
  const [v, setV] = useState<Record<string, any>>(() => initial(fields, row)); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    let body; try { body = convert(fields, v); } catch (ex: any) { return setErr(`JSON không hợp lệ: ${ex.message}`); }
    setBusy(true); const m = await onSubmit(body); setBusy(false); if (m) setErr(m); else onClose();
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-auto bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <form onSubmit={submit} className="card w-full max-w-2xl space-y-3 p-5">
        <h2 className="text-lg font-bold">{title}</h2>
        <div className="grid max-h-[65vh] gap-3 overflow-auto pr-1">
          {fields.map((f) => (
            <label key={f.name} className="block text-sm">{f.label}{f.required && ' *'}
              {f.type === 'textarea' ? <textarea className="input mt-1" rows={4} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
                : f.type === 'json' ? <textarea className="input mt-1 font-mono text-xs" rows={5} spellCheck={false} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
                : f.type === 'checkbox' ? <input type="checkbox" className="ml-2" checked={!!v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.checked })} />
                : f.type === 'select' ? <select className="input mt-1" required={f.required} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })}><option value="">—</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
                : f.type === 'ref' ? <RefSelect f={f} value={v[f.name]} onChange={(x) => setV({ ...v, [f.name]: x })} />
                : <input className="input mt-1" type={f.type === 'number' ? 'number' : 'text'} required={f.required} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />}
            </label>
          ))}
        </div>
        {err && <p role="alert" className="text-sm text-accent">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={onClose}>Huỷ</button><button className="btn" disabled={busy}>{busy ? 'Đang lưu…' : submitLabel}</button></div>
      </form>
    </div>
  );
}

/* ---------------- generic CRUD page ---------------- */
type Dlg = { title: string; fields: Field[]; row?: any; submit: (b: any) => Promise<string | null> } | null;
export function ResourcePage({ res }: { res: Resource }) {
  const { user } = useAuth(); const [rows, setRows] = useState<any[]>([]); const [meta, setMeta] = useState<any>({}); const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<Record<string, string>>({}); const [dlg, setDlg] = useState<Dlg>(null); const [msg, setMsg] = useState<string | null>(null);
  const sales = ['orders', 'quotes', 'customers'].includes(res.key);
  const can = (key: string) => hasPerm(user?.permissions ?? [], key);
  const writable = !!user && (!sales || can(res.key === 'quotes' ? 'quote:write' : 'order:write'));
  const [search, setSearch] = useState('');
  useEffect(() => {
    if (!sales) return;
    const q = new URLSearchParams(window.location.search).get('q') || '';
    setSearch(q);
    setFilter({ q });
  }, [sales, res.key]);
  const latest = useRef(0);
  const load = useCallback(async () => {
    const q = new URLSearchParams({ page: String(page), limit: '20', ...Object.fromEntries(Object.entries(filter).filter(([, v]) => v)) });
    const request = ++latest.current;
    const r = await api(`${res.list}?${q}`).catch(() => null);
    if (request !== latest.current) return;
    if (!r) { setMsg('Lỗi kết nối'); return; }
    if (r.ok) { setRows(r.data); setMeta(r.meta ?? {}); setMsg(null); } else setMsg(errMsg(r));
  }, [res.list, page, filter]);
  useEffect(() => { load(); }, [load]);

  const call = (path: string, method: string, body?: any) => async (b?: any) => { const r = await api(path, { method, body: b ?? body ?? {} }); if (!r.ok) return errMsg(r); await load(); return null; };
  const runAction = (a: Action, row: any) => {
    if (a.fields) return setDlg({ title: `${a.label}`, fields: a.fields(row), submit: (b) => call(a.path(row), a.method ?? 'POST')(a.build ? a.build(b, row) : b) });
    if (a.confirm && !window.confirm(a.confirm)) return;
    call(a.path(row), a.method ?? 'POST')(a.build ? a.build({}, row) : {}).then((m) => m && setMsg(m));
  };
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-bold">{res.title}</h1>
        {sales && <form className="flex gap-2" onSubmit={e => { e.preventDefault(); setPage(1); setFilter({ ...filter, q: search.trim() }); }}>
          <input className="input" aria-label="Tìm kiếm" placeholder={res.key === 'customers' ? 'Số điện thoại' : 'Mã hoặc số điện thoại'} value={search} onChange={e => setSearch(e.target.value)} />
          <button className="btn-outline">Tìm</button>
        </form>}
        {res.filters?.map((f) => <select key={f.name} aria-label={f.name} className="input !w-auto" value={filter[f.name] ?? ''} onChange={(e) => { setPage(1); setFilter({ ...filter, [f.name]: e.target.value }); }}><option value="">{f.name}: tất cả</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>)}
        {res.create && writable && <button className="btn" onClick={() => setDlg({ title: `Thêm — ${res.title}`, fields: res.create!.fields, submit: call(res.create!.path, 'POST') })}>+ Thêm</button>}
      </div>
      {msg && <p role="alert" className="mb-2 text-sm text-accent">{msg}</p>}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-slate-50 text-left"><tr>{res.columns!.map((c) => <th key={c.key} className="px-3 py-2 font-semibold">{c.label}</th>)}<th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r._id} className="border-t align-top">
              {res.columns!.map((c) => <td key={c.key} className="max-w-xs truncate px-3 py-2" title={show(get(r, c.key))}>{show(get(r, c.key))}</td>)}
              <td className="whitespace-nowrap px-3 py-2 text-right">
                {sales && res.key !== 'customers' && <Link className="mr-3 font-semibold underline" href={`/admin/${res.key}/${r._id}`}>Chi tiết</Link>}
                {res.key === 'customers' && can('order:read') && <Link className="mr-3 underline" href={`/admin/orders?q=${encodeURIComponent(r._id)}`}>Lịch sử mua</Link>}
                {res.edit && writable && <button className="mr-2 underline" onClick={() => setDlg({ title: `Sửa — ${res.title}`, fields: res.edit!.fields, row: r, submit: call(res.edit!.path(r), res.edit!.method ?? 'PATCH') })}>Sửa</button>}
                {writable && res.actions?.filter((a) => !a.when || a.when(r)).map((a) => <button key={a.label} className="mr-2 underline" onClick={() => runAction(a, r)}>{a.label}</button>)}
                {res.remove && <button className="text-accent underline" onClick={() => window.confirm('Xoá mục này?') && call(res.remove!(r), 'DELETE')().then((m) => m && setMsg(m))}>Xoá</button>}
              </td>
            </tr>))}
            {rows.length === 0 && <tr><td className="px-3 py-6 text-center text-slate-500" colSpan={res.columns!.length + 1}>Không có dữ liệu.</td></tr>}
          </tbody></table>
      </div>
      <div className="mt-3 flex items-center justify-end gap-2 text-sm"><button className="btn-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</button><span>Trang {page}{meta.total != null ? ` / ${Math.max(1, Math.ceil(meta.total / 20))}` : ''}</span><button className="btn-outline" disabled={rows.length < 20} onClick={() => setPage(page + 1)}>Sau</button></div>
      {dlg && <FormDialog title={dlg.title} fields={dlg.fields} row={dlg.row} onSubmit={dlg.submit} onClose={() => setDlg(null)} />}
    </div>
  );
}

/* ---------------- singleton (config, menus) ---------------- */
export function SingletonPage({ res }: { res: Resource }) {
  const s = res.singleton!; const [doc, setDoc] = useState<any>(null); const [open, setOpen] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { api(s.path).then((r) => setDoc(r.ok ? r.data : {})); }, [s.path, open]);
  return (
    <div><h1 className="mb-3 text-xl font-bold">{res.title}</h1>
      <div className="card p-4"><pre className="max-h-96 overflow-auto text-xs">{doc ? JSON.stringify(doc, null, 2) : 'Đang tải…'}</pre><button className="btn mt-3" disabled={!doc} onClick={() => setOpen(true)}>Chỉnh sửa</button>{msg && <p className="mt-2 text-sm">{msg}</p>}</div>
      {open && <FormDialog title={res.title} fields={s.fields} row={doc} onClose={() => setOpen(false)} onSubmit={async (b) => { const r = await api(s.path, { method: s.method ?? 'PUT', body: b }); if (!r.ok) return errMsg(r); setMsg('Đã lưu.'); return null; }} />}
    </div>
  );
}

/* ---------------- media ---------------- */
export function MediaPage() {
  const [items, setItems] = useState<any[]>([]); const [alt, setAlt] = useState(''); const [file, setFile] = useState<File | null>(null); const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { const r = await api('/admin/media?limit=60'); if (r.ok) setItems(r.data); }, []);
  useEffect(() => { load(); }, [load]);
  async function up(e: React.FormEvent) { e.preventDefault(); if (!file) return; setBusy(true); const fd = new FormData(); fd.append('alt', alt); fd.append('file', file); const r = await api('/admin/media', { form: fd }); setBusy(false); if (!r.ok) return setMsg(errMsg(r)); setMsg(`Đã tải lên: ${r.data.url}`); setAlt(''); setFile(null); load(); }
  async function del(id: string) { if (!window.confirm('Xoá ảnh?')) return; const r = await api(`/admin/media/${id}`, { method: 'DELETE' }); setMsg(r.ok ? 'Đã xoá' : errMsg(r)); load(); }
  return (
    <div><h1 className="mb-3 text-xl font-bold">Thư viện ảnh</h1>
      <form onSubmit={up} className="card mb-4 flex flex-wrap items-end gap-3 p-4"><label className="text-sm">Ảnh (JPEG/PNG/WebP/AVIF, ≤ 8MB)<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="input mt-1" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label><label className="min-w-64 flex-1 text-sm">Alt text *<input required minLength={3} className="input mt-1" value={alt} onChange={(e) => setAlt(e.target.value)} /></label><button className="btn" disabled={busy || !file}>{busy ? 'Đang xử lý…' : 'Tải lên'}</button></form>
      {msg && <p role="status" className="mb-3 break-all text-sm">{msg}</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">{items.map((m) => <figure key={m._id} className="card p-2 text-xs"><img src={m.url} alt={m.alt} className="aspect-square w-full object-contain" /><figcaption className="mt-1 break-all">{m.url}<br /><button className="text-accent underline" onClick={() => del(m._id)}>Xoá</button></figcaption></figure>)}</div>
    </div>
  );
}

/* ---------------- SEO audit ---------------- */
export function SeoPage() {
  const [audit, setAudit] = useState<any[]>([]); const [feed, setFeed] = useState<any>(null);
  useEffect(() => { api('/admin/seo/audit').then((r) => r.ok && setAudit(r.data)); api('/admin/feeds/merchant/report').then((r) => r.ok && setFeed(r.data)); }, []);
  return (
    <div className="space-y-4"><h1 className="text-xl font-bold">SEO audit</h1>
      <section className="card p-4"><h2 className="mb-2 font-semibold">Sản phẩm đã publish chưa đạt checklist ({audit.length})</h2>
        {audit.length === 0 ? <p className="text-sm text-slate-500">Không có vấn đề.</p> : <ul className="space-y-2 text-sm">{audit.map((a) => <li key={a.id}><strong>{a.slug}</strong> — điểm {a.score}/100<ul className="list-disc pl-5 text-slate-600">{a.checks.filter((c: any) => !c.ok).map((c: any) => <li key={c.id}>{c.msg}{c.blocking ? ' (bắt buộc)' : ''}</li>)}</ul></li>)}</ul>}</section>
      <section className="card p-4"><h2 className="mb-2 font-semibold">Google Merchant feed</h2>{feed ? <><p className="text-sm">Feed: <a className="underline" href="/feeds/merchant.xml" target="_blank">/feeds/merchant.xml</a> — {feed.included} sản phẩm đủ điều kiện.</p>{feed.skipped.length > 0 && <details className="mt-2 text-sm"><summary className="cursor-pointer">{feed.skipped.length} sản phẩm bị bỏ qua (và lý do)</summary><ul className="list-disc pl-5">{feed.skipped.map((s: any) => <li key={s.sku}>{s.sku}: {s.reasons.join(', ')}</li>)}</ul></details>}</> : <p className="text-sm text-slate-500">Đang tải…</p>}</section>
      <p className="text-sm text-slate-500">Quản lý redirect tại mục “Redirect”. Sitemap: <a className="underline" href="/sitemap.xml" target="_blank">/sitemap.xml</a>.</p>
    </div>
  );
}

/* ---------------- dashboard ---------------- */
export function Dashboard() {
  const [d, setD] = useState<any>(null); const [days, setDays] = useState(30); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { api(`/admin/reports/overview?days=${days}`).then((r) => (r.ok ? setD(r.data) : setErr(errMsg(r)))); }, [days]);
  if (err) return <p role="alert" className="text-accent">{err}</p>;
  if (!d) return <p>Đang tải…</p>;
  const vnd = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';
  const Stat = ({ l, v }: { l: string; v: ReactNode }) => <div className="card p-4"><p className="text-xs text-slate-500">{l}</p><p className="text-xl font-bold">{v}</p></div>;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-xl font-bold">Tổng quan</h1><select className="input !w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))}>{[7, 30, 90, 365].map((n) => <option key={n} value={n}>{n} ngày</option>)}</select></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Stat l="Số đơn (không tính huỷ/trả)" v={d.orders.count} /><Stat l="Giá trị đơn" v={vnd(d.orders.totalValue)} /><Stat l="Đã thanh toán" v={vnd(d.orders.paidRevenue)} /><Stat l="Đánh giá chờ duyệt" v={d.pendingReviews} /></div>
      <div className="grid gap-3 lg:grid-cols-2">
        <section className="card p-4"><h2 className="mb-2 font-semibold">Đơn theo trạng thái</h2><ul className="text-sm">{Object.entries(d.orders.byStatus).map(([k, v]) => <li key={k}>{k}: {String(v)}</li>)}</ul></section>
        <section className="card p-4"><h2 className="mb-2 font-semibold">Lead</h2><ul className="text-sm">{Object.entries(d.leads.quotesByStatus).map(([k, v]) => <li key={k}>Báo giá {k}: {String(v)}</li>)}<li>Tin nhắn liên hệ: {d.leads.contactMessages}</li></ul></section>
        <section className="card p-4"><h2 className="mb-2 font-semibold">Bán chạy</h2><ul className="text-sm">{d.topProducts.map((p: any) => <li key={p._id}>{p.name} ({p._id}) — {p.qty}</li>)}{d.topProducts.length === 0 && <li className="text-slate-500">Chưa có dữ liệu.</li>}</ul></section>
        <section className="card p-4"><h2 className="mb-2 font-semibold">Sắp hết hàng</h2><ul className="text-sm">{d.lowStock.map((i: any) => <li key={i._id}>{i.product?.sku} — còn {i.onHand - i.reserved}</li>)}{d.lowStock.length === 0 && <li className="text-slate-500">Không có.</li>}</ul></section>
        <section className="card p-4 lg:col-span-2"><h2 className="mb-2 font-semibold">Giỏ hàng bỏ dở (đã đăng nhập, &gt; 24h)</h2><ul className="text-sm">{d.abandonedCarts.map((c: any, i: number) => <li key={i}>{c.user?.email} — {c.items} dòng</li>)}{d.abandonedCarts.length === 0 && <li className="text-slate-500">Không có.</li>}</ul></section>
      </div>
    </div>
  );
}
