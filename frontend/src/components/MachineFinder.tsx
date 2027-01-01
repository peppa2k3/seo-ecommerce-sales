'use client';
import { useLanguage } from '@/i18n/client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client';

/** "Tìm theo máy": brand -> model -> product type. Options only exist where VERIFIED compatibility exists. */
export function MachineFinder({ brands }: { brands: { name: string; slug: string }[] }) {
  const { tr, local } = useLanguage();
  const router = useRouter();
  const [models, setModels] = useState<any[]>([]); const [types, setTypes] = useState<any[]>([]);
  const [brand, setBrand] = useState(''); const [model, setModel] = useState(''); const [type, setType] = useState('');
  const [note, setNote] = useState<string | null>(null);

  async function pickBrand(slug: string) {
    setBrand(slug); setModel(''); setType(''); setModels([]); setTypes([]); setNote(null);
    if (!slug) return;
    const r = await api(`/catalog/machines/brands/${slug}/models`);
    if (r.ok) { setModels(r.data); if (!r.data.length) setNote(tr("Chưa có dữ liệu tương thích đã xác minh cho hãng này. Vui lòng liên hệ để được tư vấn.")); }
  }
  async function pickModel(id: string) {
    setModel(id); setType(''); setTypes([]);
    if (!id) return;
    const r = await api(`/catalog/machines/models/${id}/types`); if (r.ok) setTypes(r.data);
  }
  function go(e: React.FormEvent) {
    e.preventDefault();
    const m = models.find((x) => x._id === model); if (!m) return;
    const t = types.find((x) => x._id === type);
    router.push(`${local(m.path)}${t ? `#${t.slug}` : ''}`);
  }
  return (
    <form onSubmit={go} className="card space-y-2 p-4" aria-label={tr("Tìm theo máy")}>
      <h2 className="text-lg font-bold text-accent">{tr("Tìm theo máy")}</h2>
      <select aria-label={tr("Thương hiệu")} className="input" value={brand} onChange={(e) => pickBrand(e.target.value)}><option value="">{tr("-- Chọn thương hiệu --")}</option>{brands.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select>
      <select aria-label={tr("Model máy")} className="input" value={model} disabled={!models.length} onChange={(e) => pickModel(e.target.value)}><option value="">{tr("-- Chọn model máy --")}</option>{models.map((m) => <option key={m._id} value={m._id}>{m.name} ({m.modelCode})</option>)}</select>
      <select aria-label={tr("Loại phần tử")} className="input" value={type} disabled={!types.length} onChange={(e) => setType(e.target.value)}><option value="">{tr("-- Tất cả loại phần tử --")}</option>{types.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</select>
      <button className="btn w-full" disabled={!model}>{tr("Tìm kiếm")}</button>
      {note && <p className="text-sm text-slate-600">{note}</p>}
    </form>
  );
}
