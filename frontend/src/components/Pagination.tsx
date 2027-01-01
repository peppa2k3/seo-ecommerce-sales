import { tr } from '@/lib/server';
import Link from '@/i18n/client';
import { qs } from '@/lib/server';
export function Pagination({ base, params, page, total, limit }: { base: string; params: Record<string, any>; page: number; total: number; limit: number }) {
  const pages = Math.ceil(total / limit); if (pages <= 1) return null;
  const href = (p: number) => `${base}${qs({ ...params, page: p > 1 ? p : undefined })}`;
  const window_ = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 2);
  return (
    <nav aria-label={tr("Phân trang")} className="my-6 flex flex-wrap justify-center gap-1">
      {page > 1 && <Link rel="prev" href={href(page - 1)} className="btn-outline">{tr("Trước")}</Link>}
      {window_.map((p, i) => <Link key={p} href={href(p)} aria-current={p === page ? 'page' : undefined} className={p === page ? 'btn' : 'btn-outline'}>{window_[i - 1] && p - window_[i - 1] > 1 ? `… ${p}` : p}</Link>)}
      {page < pages && <Link rel="next" href={href(page + 1)} className="btn-outline">{tr("Sau")}</Link>}
    </nav>
  );
}
