export default function Loading() {
  return <div className="container-x space-y-4 py-4" role="status" aria-live="polite" aria-busy="true">
    <p className="font-semibold text-brand-dark">Đang tải nội dung…</p>
    <div aria-hidden="true" className="skeleton h-8 w-1/2" />
    <div aria-hidden="true" className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => <div className="card space-y-3 p-3" key={i}><div className="skeleton aspect-square w-full" /><div className="skeleton h-5 w-full" /><div className="skeleton h-5 w-2/3" /></div>)}
    </div>
  </div>;
}
