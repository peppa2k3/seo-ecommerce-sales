import { tr } from '@/lib/server';
/** Plain GET form: works without JS. Filtered URLs are noindex + canonical to the base page (set by the page). */
export function ProductFilters({ brands, types, params, hidden = {} }: { brands: any[]; types: any[]; params: Record<string, string | undefined>; hidden?: Record<string, string> }) {
  return (
    <form className="card mb-4 flex flex-wrap items-end gap-3 p-3" method="get">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <label className="text-sm">{tr("Thương hiệu")}<select name="brand" defaultValue={params.brand ?? ''} className="input mt-1 min-w-40"><option value="">{tr("Tất cả")}</option>{brands.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select></label>
      <label className="text-sm">{tr("Loại")}<select name="type" defaultValue={params.type ?? ''} className="input mt-1 min-w-40"><option value="">{tr("Tất cả")}</option>{types.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}</select></label>
      <label className="text-sm">{tr("Sắp xếp")}<select name="sort" defaultValue={params.sort ?? 'new'} className="input mt-1 min-w-40"><option value="new">{tr("Mới nhất")}</option><option value="price-asc">{tr("Giá tăng dần")}</option><option value="price-desc">{tr("Giá giảm dần")}</option><option value="name">{tr("Tên A–Z")}</option></select></label>
      <button className="btn">{tr("Lọc")}</button>
    </form>
  );
}
