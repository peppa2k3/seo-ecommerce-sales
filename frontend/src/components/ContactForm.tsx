'use client';
import { useLanguage } from '@/i18n/client';
import { useState } from 'react';
import { api, errMsg } from '@/lib/client';
import { track } from '@/lib/analytics';
export function ContactForm() {
  const { tr } = useLanguage();
  const [f, setF] = useState({ fullName: '', phone: '', email: '', message: '' }); const [msg, setMsg] = useState<string | null>(null); const [ok, setOk] = useState(false);
  const set = (k: string) => (e: any) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    const r = await api('/content/contact', { body: { fullName: f.fullName, phone: f.phone || undefined, email: f.email || undefined, message: f.message, source: '/lien-he' } });
    if (r.ok) { setOk(true); track('generate_lead', { method: 'contact_form' }); } else setMsg(errMsg(r));
  }
  if (ok) return <p role="status" className="card p-6">{tr("Cảm ơn bạn. Chúng tôi sẽ liên hệ lại sớm nhất.")}</p>;
  return (
    <form onSubmit={submit} className="card space-y-2 p-4">
      <input required minLength={2} className="input" placeholder={tr("Họ và tên *")} value={f.fullName} onChange={set('fullName')} autoComplete="name" />
      <input className="input" placeholder={tr("Số điện thoại")} value={f.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" />
      <input type="email" className="input" placeholder={tr("Email (cần SĐT hoặc email)")} value={f.email} onChange={set('email')} autoComplete="email" />
      <textarea required minLength={5} className="input" rows={4} placeholder={tr("Nội dung *")} value={f.message} onChange={set('message')} />
      {msg && <p role="alert" className="text-sm text-accent">{msg}</p>}
      <button className="btn">{tr("Gửi liên hệ")}</button>
    </form>
  );
}
