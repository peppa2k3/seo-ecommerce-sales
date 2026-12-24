import Link from 'next/link';
import { vnd } from '@/lib/format';
export type PriceInfo = { status: 'priced' | 'login_required' | 'quote'; amount: number | null; canAddToCart: boolean };
export function PriceLabel({ price, big }: { price: PriceInfo; big?: boolean }) {
  if (price.status === 'priced' && price.amount) return <span className={`${big ? 'text-2xl' : 'text-base'} font-bold text-accent`}>{vnd(price.amount)}</span>;
  if (price.status === 'login_required') return <Link href="/tai-khoan" className="text-sm font-semibold text-brand-dark underline">Đăng nhập để xem giá</Link>;
  return <span className={`${big ? 'text-lg' : 'text-sm'} font-semibold text-slate-600`}>Liên hệ báo giá</span>;
}
