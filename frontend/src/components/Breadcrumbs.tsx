import { tr } from '@/lib/server';
import Link from '@/i18n/client';
export function Breadcrumbs({ items }: { items: { name: string; path?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="container-x py-3 text-sm text-slate-500">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            {it.path ? <Link href={it.path} className="hover:text-brand-dark">{tr(it.name)}</Link> : <span aria-current="page" className="text-slate-700">{tr(it.name)}</span>}
            {i < items.length - 1 && <span aria-hidden>/</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
