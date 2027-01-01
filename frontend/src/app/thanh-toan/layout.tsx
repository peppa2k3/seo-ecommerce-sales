import { tr } from '@/lib/server';
import { noindexMeta } from '@/lib/server';
export function generateMetadata() { return noindexMeta(tr("Đặt hàng")); } // utility page: never indexed (BR-S4)
export default function L({ children }: { children: React.ReactNode }) { return children; }
