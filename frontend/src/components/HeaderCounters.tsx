'use client';
import Link from 'next/link';
import { useAuth, useCart, useQuote } from '@/lib/providers';
const Badge = ({ n }: { n: number }) => <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">{n}</span>;
export function HeaderCounters() {
  const { user, ready } = useAuth(); const quote = useQuote(); const cart = useCart();
  const cls = 'card relative px-3 py-2 text-sm hover:bg-brand-soft';
  return (
    <div className="flex gap-2">
      <Link href="/tai-khoan" className={cls}>{ready && user ? 'Tài khoản' : 'Đăng nhập'}</Link>
      <Link href="/bao-gia" className={cls}>In báo giá<Badge n={quote.items.length} /></Link>
      <Link href="/gio-hang" className={cls}>Giỏ hàng<Badge n={cart.count} /></Link>
    </div>
  );
}
