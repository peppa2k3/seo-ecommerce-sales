# DEPLOYMENT_GUIDE (chưa được kiểm chứng trên VPS thật — xem DEVELOPMENT_ROADMAP)

## 1. Docker Compose (khuyến nghị cho 1 VPS)
`docker-compose.yml`: mongo (replica set tự `rs.initiate`) · backend · frontend (Next standalone) · nginx. Mongo **không** publish port ra ngoài.
1. `cp .env.example .env` → điền `SITE_URL` (https://domain), 2 JWT secret (`openssl rand -base64 48`, khác nhau), **SMTP_*** (production từ chối khởi động nếu thiếu SMTP).
2. `docker compose up -d --build` → `seed-rbac` → `create-admin` (lệnh trong README).
3. Mở Admin → Cấu hình website, Menu, nhập dữ liệu thật. Ảnh: Admin → Thư viện ảnh (tự sinh WebP/AVIF 480/960/1600), copy URL vào JSON ảnh của sản phẩm.
> `API_INTERNAL_URL` được "đóng" vào Next lúc build (rewrites) — đổi thì phải build lại frontend.

## 2. HTTPS
Cách đơn giản: certbot trên host (`certbot certonly --standalone -d example.vn` khi nginx dừng) hoặc webroot, mount `/etc/letsencrypt` vào container nginx (đã khai báo volume `certs` — đổi thành bind-mount `/etc/letsencrypt:/etc/letsencrypt:ro`), dùng `deploy/nginx/default-ssl.conf.example`. Bật HSTS sau khi xác nhận HTTPS ổn. `SITE_URL` phải là `https://…` (ảnh hưởng canonical, sitemap, cookie `secure`).

## 3. Không dùng Docker (PM2)
Cài Node 22, Nginx, MongoDB RS. `cd backend && npm ci --omit=dev`; `cd frontend && npm ci && npm run build`; `pm2 start deploy/ecosystem.config.cjs`. Nginx: dùng `deploy/nginx/default.conf` (đổi upstream thành `127.0.0.1`, `alias` về thư mục `UPLOAD_DIR`).

## 4. Vận hành
- **Backup**: `deploy/backup/mongo-backup.sh` (mongodump + tar uploads, giữ 14 ngày) qua cron; **bắt buộc copy ra ngoài máy** và thử restore định kỳ.
- **Job nền**: tiến trình API tự chạy mỗi phút huỷ đơn chuyển khoản chưa thanh toán quá hạn giữ hàng (nếu chạy nhiều instance, tách job ra 1 worker — hiện chạy 1 instance).
- **Giám sát**: `/healthz`, log pino (stdout → `docker logs`/journald), cảnh báo 5xx.
- **Google**: dán GA4 ID + mã xác minh GSC trong Admin; gửi `https://domain/sitemap.xml` lên GSC; Merchant Center nhận `https://domain/feeds/merchant.xml` (xem báo cáo sản phẩm bị loại ở Admin → SEO).
- **Bảo mật còn thiếu cho production thật**: bật auth cho MongoDB (keyfile + user), firewall chỉ mở 80/443/SSH, cập nhật image định kỳ, commit `package-lock.json`.
