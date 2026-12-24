import { noindexMeta } from '@/lib/server';
export const metadata = noindexMeta('Đặt hàng'); // utility page: never indexed (BR-S4)
export default function L({ children }: { children: React.ReactNode }) { return children; }
