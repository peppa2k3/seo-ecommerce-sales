'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, errMsg } from '@/lib/client';
import { hasPerm } from '@/lib/perm';
import { useAuth } from '@/lib/providers';
import { ORDER_LABEL, dateVi, vnd } from '@/lib/format';

type Sale = {
  code: string; status: string; createdAt: string; revision?: number; quotedAt?: string;
  contact: { fullName: string; company?: string; phone: string; email?: string };
  items: { sku: string; name: string; qty: number; unitPrice?: number }[];
  orderCode?: string; quoteCode?: string; message?: string; note?: string;
  shippingAddress?: { line1: string; ward?: string; district?: string; province: string };
  subtotal: number; shippingFee: number; discount: number; total: number;
  paymentMethod: string; paymentStatus: string;
  notes?: { at: string; text: string }[];
  statusHistory?: { at: string; to: string; note?: string }[];
};
const labels: Record<string, string> = {
  ...ORDER_LABEL, new: 'Mới', contacted: 'Đã liên hệ', quoted: 'Đã báo giá', won: 'Đã chốt', lost: 'Không chốt',
  paid: 'Đã thanh toán', unpaid: 'Chưa thanh toán', refunded: 'Đã hoàn tiền',
  cod: 'COD', bank_transfer: 'Chuyển khoản',
};

export default function SalesDetail({ id, quote }: { id: string; quote: boolean }) {
  const router = useRouter();
  const { user } = useAuth();
  const can = (permission: string) => hasPerm(user?.permissions ?? [], permission);
  const list = quote ? '/admin/quotes' : '/admin/orders';
  const url = list + '/' + id;
  const [row, setRow] = useState<Sale>();
  const [prices, setPrices] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  function display(data: Sale) {
    setRow(data);
    setPrices(data.items.map(item => String(item.unitPrice ?? '')));
  }
  useEffect(() => {
    let active = true;
    api<Sale>(url).then(r => {
      if (active) r.ok ? display(r.data) : setMessage(errMsg(r));
    }).catch(() => { if (active) setMessage('Không thể kết nối'); });
    return () => { active = false; };
  }, [url]);
  async function send(action: 'prices' | 'convert' | 'email', data = {}) {
    if (busy || !row) return;
    setBusy(true);
    setMessage('');
    try {
      const r = await api(url + '/' + action, { body: { ...data, revision: row.revision ?? 0 } });
      if (!r.ok) return setMessage(errMsg(r));
      if (action === 'convert') return router.replace('/admin/orders/' + r.data._id);
      if (action === 'prices') display(r.data);
      setMessage(action === 'email' ? 'Đã gửi báo giá qua email.' : 'Đã lưu đơn giá.');
    } catch {
      setMessage('Mất kết nối. Tải lại để kiểm tra kết quả trước khi thử lại.');
    } finally { setBusy(false); }
  }
  if (!row) return <p role="status">{message || 'Đang tải…'}</p>;
  const address = row.shippingAddress;
  const editable = quote && can('quote:write') && ['contacted', 'quoted'].includes(row.status);
  const valid = prices.every(p => Number.isInteger(+p) && +p > 0 && +p <= 1e10);
  const saved = ['quoted', 'won'].includes(row.status) && !!row.quotedAt && valid && prices.every((p, i) => +p === row.items[i].unitPrice);
  const subtotal = row.items.reduce((sum, item, i) => sum + item.qty * +prices[i], 0);
  return <article className="sale-sheet space-y-4">
    <div className="flex items-center justify-between print:hidden">
      <Link href={list}>← {quote ? 'Danh sách báo giá' : 'Danh sách đơn hàng'}</Link>
      {(!quote || saved) && <button className="btn-outline" onClick={() => window.print()}>In / Lưu PDF</button>}
    </div>
    <section className="card space-y-3 p-5">
      <h1 className="text-xl font-bold">{quote ? 'Báo giá' : 'Đơn hàng'} {row.code}</h1>
      <p>{dateVi(row.quotedAt || row.createdAt)} · {labels[row.status]} {row.orderCode || row.quoteCode}</p>
      <p><strong>{row.contact.fullName}</strong> {row.contact.company} · {row.contact.phone} {row.contact.email}</p>
      {address && <p>Giao đến {[address.line1, address.ward, address.district, address.province].filter(Boolean).join(', ')}</p>}
      {(row.message || row.note) && <p className="print:hidden">Khách ghi chú — {row.message || row.note}</p>}
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full text-right text-sm">
          <thead><tr><th className="text-left">Sản phẩm</th><th>SL</th><th>Đơn giá (₫)</th><th>Thành tiền</th></tr></thead>
          <tbody>{row.items.map((item, i) => <tr key={i} className="border-t">
            <td className="py-3 text-left">{item.name}<br/><small>{item.sku}</small></td>
            <td>{item.qty}</td>
            <td>{editable && <input aria-label={'Đơn giá ' + item.sku} type="number" min="1" max="10000000000"
              className="input !w-36 text-right print:hidden" value={prices[i]} disabled={busy}
              onChange={e => { setMessage(''); setPrices(prices.map((v, n) => n === i ? e.target.value : v)); }} />}
              <span className={editable ? 'hidden print:inline' : ''}>{item.unitPrice ? vnd(item.unitPrice) : '—'}</span></td>
            <td>{+prices[i] > 0 ? vnd(item.qty * +prices[i]) : '—'}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {quote ? <p className="text-right">Tạm tính <strong>{valid ? vnd(subtotal) : 'Chưa đủ giá'}</strong> · Chưa gồm phí vận chuyển</p>
        : <div className="space-y-1 text-right"><p>Tiền hàng {vnd(row.subtotal)} · Giảm {vnd(row.discount)} · Phí giao {vnd(row.shippingFee)}</p>
          <strong>Tổng {vnd(row.total)}</strong><p>{labels[row.paymentMethod]} · {labels[row.paymentStatus]}</p></div>}
    </section>
    <div className="space-y-4 print:hidden">
      {message && <p role="status" className="font-semibold">{message}</p>}
      {row.status === 'new' && <p>Chuyển sang trạng thái đã liên hệ trong danh sách để nhập đơn giá.</p>}
      {editable && <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={busy || !valid || saved} onClick={() => send('prices', { prices: prices.map(Number) })}>Lưu báo giá</button>
        {row.contact.email && <button className="btn-outline" disabled={busy || !saved}
          onClick={() => window.confirm('Gửi báo giá đến ' + row.contact.email + '?') && send('email')}>Gửi email</button>}
      </div>}
      {editable && saved && can('order:write') && can('order:read') &&
        <form className="card grid gap-3 p-4" onSubmit={e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          if (window.confirm('Tạo đơn và giữ hàng với giá ' + vnd(subtotal) + '?')) send('convert', {
            paymentMethod: form.get('payment'), shippingAddress: { line1: form.get('address'), province: form.get('province') },
          });
        }}>
          <h2 className="font-bold">Chốt đơn từ báo giá</h2>
          <label>Địa chỉ giao hàng<input className="input" name="address" required minLength={3} maxLength={300}/></label>
          <label>Tỉnh / thành phố<input className="input" name="province" required minLength={2} maxLength={100}/></label>
          <label>Thanh toán<select className="input" name="payment"><option value="cod">COD</option><option value="bank_transfer">Chuyển khoản</option></select></label>
          <button className="btn" disabled={busy}>Tạo đơn và giữ hàng</button>
        </form>}
      <h2 className="font-bold">Lịch sử xử lý</h2>
      {row.notes?.map((n, i) => <p key={i}>{new Date(n.at).toLocaleString('vi-VN')} · {n.text}</p>)}
      {row.statusHistory?.map((h, i) => <p key={i}>{new Date(h.at).toLocaleString('vi-VN')} · {labels[h.to]} {h.note}</p>)}
    </div>
  </article>;
}
