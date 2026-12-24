import Link from 'next/link';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Không tìm thấy trang', robots: { index: false, follow: true } };
export default function NotFound() {
  return (
    <div className="container-x py-16 text-center">
      <h1 className="text-3xl font-bold">Không tìm thấy trang</h1>
      <p className="mt-2 text-slate-600">Liên kết có thể đã thay đổi hoặc sản phẩm không còn kinh doanh.</p>
      <div className="mt-6 flex justify-center gap-3"><Link className="btn" href="/">Về trang chủ</Link><Link className="btn-outline" href="/tim-kiem">Tìm sản phẩm</Link></div>
    </div>
  );
}
