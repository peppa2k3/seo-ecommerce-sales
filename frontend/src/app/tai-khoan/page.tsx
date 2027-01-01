'use client';
import { useLanguage } from '@/i18n/client';
import Link from '@/i18n/client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { useAuth } from '@/lib/providers';
import { ORDER_LABEL, dateVi, vnd } from '@/lib/format';
import { ProductGrid } from '@/components/ProductCard';

export default function Account() {
  const { tr } = useLanguage();
  const { user, ready, login, register, logout } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [f, setF] = useState({ email: '', password: '', fullName: '', phone: '' });
  const [msg, setMsg] = useState<string | null>(null); const [orders, setOrders] = useState<any[]>([]); const [wish, setWish] = useState<any[]>([]);
  const set = (k: string) => (e: any) => setF((s) => ({ ...s, [k]: e.target.value }));
  useEffect(() => { if (!user) return; api('/shop/orders/mine').then((r) => r.ok && setOrders(r.data)); api('/shop/wishlist').then((r) => r.ok && setWish(r.data)); }, [user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    if (mode === 'login') { setMsg(await login(f.email, f.password)); return; }
    const err = await register({ email: f.email, password: f.password, fullName: f.fullName, phone: f.phone || undefined });
    if (err) return setMsg(err);
    setMsg(tr("Đăng ký thành công. Vui lòng kiểm tra email để xác minh, sau đó đăng nhập.")); setMode('login');
  }
  if (!ready) return <div className="container-x py-10">{tr("Đang tải…")}</div>;
  if (user) return (
    <div className="container-x space-y-6 py-6">
      
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">{tr("Tài khoản")}</h1><button className="btn-outline" onClick={logout}>{tr("Đăng xuất")}</button></div>
      <p className="text-sm text-slate-600">{user.email}</p>
      {user.permissions.length > 0 && <Link className="btn-outline w-fit" href="/admin">{tr("Vào trang quản trị")}</Link>}
      <section><h2 className="mb-2 text-lg font-bold">{tr("Đơn hàng của tôi")}</h2>
        {orders.length === 0 ? <p className="card p-4 text-sm text-slate-500">{tr("Chưa có đơn hàng.")}</p> : <div className="card divide-y">{orders.map((o) => <div key={o._id} className="flex flex-wrap justify-between gap-2 p-3 text-sm"><span><strong>{o.code}</strong> · {dateVi(o.createdAt)}</span><span>{tr(ORDER_LABEL[o.status]) ?? o.status} · {vnd(o.total)}</span></div>)}</div>}
      </section>
      <section><h2 className="mb-2 text-lg font-bold">{tr("Sản phẩm yêu thích")}</h2><ProductGrid items={wish} /></section>
    </div>
  );
  return (
    <div className="container-x max-w-md py-8">
      
      <h1 className="mb-4 text-2xl font-bold">{mode === 'login' ? tr("Đăng nhập") : tr("Đăng ký")}</h1>
      <form onSubmit={submit} className="card space-y-3 p-4">
        {mode === 'register' && <><input required minLength={2} className="input" placeholder={tr("Họ và tên")} value={f.fullName} onChange={set('fullName')} autoComplete="name" /><input className="input" placeholder={tr("Số điện thoại")} value={f.phone} onChange={set('phone')} autoComplete="tel" /></>}
        <input required type="email" className="input" placeholder="Email" value={f.email} onChange={set('email')} autoComplete="email" />
        <input required type="password" minLength={mode === 'register' ? 10 : 1} className="input" placeholder={mode === 'register' ? tr("Mật khẩu (tối thiểu 10 ký tự)") : tr("Mật khẩu")} value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
        {msg && <p role="alert" className="text-sm text-accent">{msg}</p>}
        <button className="btn w-full">{mode === 'login' ? tr("Đăng nhập") : tr("Tạo tài khoản")}</button>
        <button type="button" className="w-full text-sm underline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMsg(null); }}>{mode === 'login' ? tr("Chưa có tài khoản? Đăng ký") : tr("Đã có tài khoản? Đăng nhập")}</button>
      </form>
    </div>
  );
}
