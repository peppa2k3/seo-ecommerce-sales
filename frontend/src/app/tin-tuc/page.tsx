import type { Metadata } from 'next';
import Link from 'next/link';
import { Img } from '@/components/Img';
import { Pagination } from '@/components/Pagination';
import { dateVi } from '@/lib/format';
import { qs, sget } from '@/lib/server';

type Props = { searchParams: Promise<Record<string, string | undefined>> };
const LIMIT = 12;
export async function generateMetadata({ searchParams: searchParamsPromise }: Props): Promise<Metadata> {
  const searchParams = await searchParamsPromise;
  const page = Number(searchParams.page) || 1;
  return { title: 'Tin tức & hướng dẫn', description: 'Hướng dẫn sử dụng, bảo trì, khắc phục sự cố máy in và máy photocopy.', alternates: { canonical: page > 1 ? `/tin-tuc?page=${page}` : '/tin-tuc' }, robots: searchParams.topic ? { index: false, follow: true } : undefined };
}
export default async function News({ searchParams: searchParamsPromise }: Props) {
  const searchParams = await searchParamsPromise;
  const page = Math.max(1, Number(searchParams.page) || 1);
  const r = await sget<any[]>(`/content/articles${qs({ page, limit: LIMIT, topic: searchParams.topic })}`, { revalidate: 120 });
  return (
    <div className="container-x py-6">
      <h1 className="mb-4 text-2xl font-bold">Tin tức & hướng dẫn</h1>
      {(r.data ?? []).length === 0 && <p className="card p-6 text-center text-slate-500">Chưa có bài viết.</p>}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {(r.data ?? []).map((a) => (
          <article key={a.slug} className="card overflow-hidden">
            {a.images?.[0] && <Link href={`/tin-tuc/${a.slug}`}><Img src={a.images[0].url} alt={a.images[0].alt} sizes="(max-width:768px) 100vw, 33vw" className="aspect-video w-full object-cover" /></Link>}
            <div className="p-4"><h2 className="font-semibold"><Link href={`/tin-tuc/${a.slug}`} className="hover:text-brand-dark">{a.title}</Link></h2>{a.excerpt && <p className="mt-1 line-clamp-3 text-sm text-slate-600">{a.excerpt}</p>}{a.publishedAt && <p className="mt-2 text-xs text-slate-400">{dateVi(a.publishedAt)}</p>}</div>
          </article>
        ))}
      </div>
      <Pagination base="/tin-tuc" params={{ topic: searchParams.topic }} page={page} total={r.meta?.total ?? 0} limit={LIMIT} />
    </div>
  );
}
