import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

const TEMPLATES = {
  'quote-customer': q => ({
    subject: 'Báo giá ' + q.code,
    text: [
      'Kính gửi ' + q.contact.fullName + ',',
      ...q.items.map(i => i.sku + ' · ' + i.name + ' — ' + i.qty + ' × ' + i.unitPrice.toLocaleString('vi-VN') + ' ₫'),
      'Tạm tính: ' + q.items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0).toLocaleString('vi-VN') + ' ₫',
      'Chưa bao gồm phí vận chuyển. Hàng được giữ khi tạo đơn.',
    ].join('\n'),
  }),
  'verify-email': (d) => ({ subject: 'Xác minh email', text: `Mã xác minh email của bạn: ${d.token}\n(Hiệu lực 24 giờ)` }),
  'reset-password': (d) => ({ subject: 'Đặt lại mật khẩu', text: `Mã đặt lại mật khẩu: ${d.token}\n(Hiệu lực 60 phút. Bỏ qua email này nếu bạn không yêu cầu.)` }),
  'order-created': (d) => ({ subject: `Đơn hàng ${d.code}`, text: `Đã nhận đơn ${d.code}. Tổng: ${d.total} VND. Chúng tôi sẽ liên hệ xác nhận.` }),
  'order-staff': (d) => ({ subject: `[Đơn mới] ${d.code}`, text: `Đơn ${d.code} - ${d.contact?.fullName} - ${d.contact?.phone} - ${d.total} VND` }),
  'quote-staff': (d) => ({ subject: `[Báo giá mới] ${d.code}`, text: `Yêu cầu báo giá ${d.code} từ ${d.contact?.fullName} - ${d.contact?.phone}\n${(d.items ?? []).map((i) => `${i.sku} x${i.qty}`).join('\n')}` }),
  'contact-staff': (d) => ({ subject: '[Liên hệ mới]', text: `${d.fullName} - ${d.phone ?? ''} - ${d.email ?? ''}\n\n${d.message}` }),
};

/** SMTP when configured. Production refuses to start without it: we never pretend an email was sent. */
export function createNotifier() {
  if (env.isStaging) return {
    async send() { throw new Error('Email disabled in staging'); },
    async trySend() { /* No outgoing staging messages. */ },
  };
  if (!env.smtp && env.isProd) throw new Error('SMTP_HOST is required in production (email verification/reset/order mails)');
  const transport = env.smtp ? nodemailer.createTransport({ host: env.smtp.host, port: env.smtp.port, secure: env.smtp.secure, auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined }) : null;
  return {
    async send(tpl, to, data) {
      if (!to) return;
      const m = (TEMPLATES[tpl] ?? (() => { throw new Error(`Unknown template ${tpl}`); }))(data);
      if (!transport) return console.info(`[DEV mail] ${tpl} -> ${to}`, m.text);
      await transport.sendMail({ from: env.mailFrom, to, subject: m.subject, text: m.text });
    },
    /** Fire-and-forget for non-critical mails: failures are logged, never break the business flow. */
    async trySend(tpl, to, data, log = console) { try { await this.send(tpl, to, data); } catch (e) { log.error?.({ err: e }, `mail ${tpl} failed`); } },
  };
}
let shared;
export const getNotifier = () => (shared ??= createNotifier());
