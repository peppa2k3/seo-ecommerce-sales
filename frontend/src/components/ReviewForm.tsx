'use client';
import { useLanguage } from '@/i18n/client';
import Link from '@/i18n/client';
import { useState } from 'react';
import { api, errMsg } from '@/lib/client';
import { useAuth } from '@/lib/providers';

export function ReviewForm({ productId }: { productId: string }) {
  const { tr } = useLanguage();
  const { user, ready } = useAuth();
  const [rating, setRating] = useState(5); const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [msg, setMsg] = useState<string | null>(null);
  if (!ready) return null;
  if (!user) return <p className="mt-3 text-sm"><Link className="text-brand-dark underline" href="/tai-khoan">{tr("Đăng nhập")}</Link> {tr("để viết đánh giá.")}</p>;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    const r = await api('/shop/reviews', { body: { product: productId, rating, title: title || undefined, body: body || undefined } });
    setMsg(r.ok ? tr("Cảm ơn bạn. Đánh giá sẽ hiển thị sau khi được kiểm duyệt.") : errMsg(r));
    if (r.ok) { setTitle(''); setBody(''); }
  }
  return (
    <form onSubmit={submit} className="mt-4 grid gap-2 border-t pt-4 md:max-w-xl">
      <label className="text-sm">{tr("Số sao")}<select className="input mt-1" value={rating} onChange={(e) => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} sao</option>)}</select></label>
      <input className="input" placeholder={tr("Tiêu đề (không bắt buộc)")} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="input" rows={3} placeholder={tr("Nhận xét của bạn")} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
      <button className="btn w-fit">{tr("Gửi đánh giá")}</button>
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </form>
  );
}
