import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/Admin';
export const metadata: Metadata = { title: 'Quản trị', robots: { index: false, follow: false } };
export default function AdminLayout({ children }: { children: React.ReactNode }) { return <AdminShell>{children}</AdminShell>; }
