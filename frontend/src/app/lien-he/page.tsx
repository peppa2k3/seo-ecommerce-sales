import type { Metadata } from 'next';
import { ContactForm } from '@/components/ContactForm';
import { sget } from '@/lib/server';
export const metadata: Metadata = { title: 'Liên hệ', description: 'Liên hệ tư vấn, báo giá máy in, máy photocopy và vật tư.' };
export default async function Contact() {
  const c = (await sget<any>('/content/config', { revalidate: 300 })).data?.config;
  return (
    <div className="container-x grid gap-6 py-6 md:grid-cols-2">
      <div><h1 className="mb-3 text-2xl font-bold">Liên hệ</h1>
        <div className="card space-y-1 p-4 text-sm">{c?.siteName && <p className="font-semibold">{c.siteName}</p>}{c?.address && <p>Địa chỉ: {c.address}</p>}{c?.hotline && <p>Hotline: <a href={`tel:${c.hotline.replace(/[^0-9+]/g, '')}`}>{c.hotline}</a></p>}{c?.email && <p>Email: <a href={`mailto:${c.email}`}>{c.email}</a></p>}{c?.workingHours && <p>Giờ làm việc: {c.workingHours}</p>}</div></div>
      <ContactForm />
    </div>
  );
}
