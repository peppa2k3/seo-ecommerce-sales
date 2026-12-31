'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { api } from '@/lib/client';

/** "Tìm theo máy": brand -> model -> product type. Options only exist where VERIFIED compatibility exists. */
export function MachineFinder({ brands }: { brands: { name: string; slug: string }[] }) {
  const router = useRouter();
  const seq = useRef(0);
  const [busy, setBusy] = useState(false);
  const [navigating, startTransition] = useTransition();
  const [models, setModels] = useState<any[]>([]); const [types, setTypes] = useState<any[]>([]);
  const [brand, setBrand] = useState(''); const [model, setModel] = useState(''); const [type, setType] = useState('');
  const [note, setNote] = useState<string | null>(null);

  async function pickBrand(slug: string) {
    const request = ++seq.current; setBusy(false);
    setBrand(slug); setModel(''); setType(''); setModels([]); setTypes([]); setNote(null);
    if (!slug) return;
    setBusy(true);
    const r = await api(`/catalog/machines/brands/${encodeURIComponent(slug)}/models`);
    if (request !== seq.current) return; setBusy(false);
    if (!r.ok) return setNote("Không tải được danh sách máy. Hãy chọn lại.");
    if (r.ok) { setModels(r.data); if (!r.data.length) setNote('Chưa có dữ liệu tương thích đã xác minh cho hãng này. Vui lòng liên hệ để được tư vấn.'); }
  }
  async function pickModel(id: string) {
    const request = ++seq.current; setBusy(false); setNote(null);
    setModel(id); setType(''); setTypes([]);
    if (!id) return;
    setBusy(true);
    const r = await api(`/catalog/machines/models/${encodeURIComponent(id)}/types`);
    if (request !== seq.current) return; setBusy(false);
    if (r.ok) setTypes(r.data); else setNote("Không tải được loại vật tư. Hãy chọn lại.");
  }
  function go(e: React.FormEvent) {
    e.preventDefault();
    const m = models.find((x) => x._id === model); if (!m) return;
    const t = types.find((x) => x._id === type);
    startTransition(() => router.push(`${m.path}${t ? `#${t.slug}` : ''}`));
  }
  return (
    <form onSubmit={go} className="card space-y-2 p-4" aria-label="Tìm theo máy">
      <h2 className="text-lg font-bold text-accent">Tìm theo máy</h2>
      <select aria-label="Thương hiệu" className="input" value={brand} onChange={(e) => pickBrand(e.target.value)}><option value="">-- Chọn thương hiệu --</option>{brands.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select>
      <select aria-label="Model máy" className="input" value={model} disabled={!models.length} onChange={(e) => pickModel(e.target.value)}><option value="">-- Chọn model máy --</option>{models.map((m) => <option key={m._id} value={m._id}>{m.name} ({m.modelCode})</option>)}</select>
      <select aria-label="Loại phần tử" className="input" value={type} disabled={!types.length} onChange={(e) => setType(e.target.value)}><option value="">-- Tất cả loại phần tử --</option>{types.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</select>
      <button className="btn w-full" disabled={!model || busy || navigating}>{navigating ? "Đang mở…" : busy ? "Đang tải…" : "Tìm kiếm"}</button>
      {note && <p className="text-sm text-slate-600">{note}</p>}
    </form>
  );
}
