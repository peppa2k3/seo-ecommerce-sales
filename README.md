# SEO-first E-commerce — máy in, linh kiện, thiết bị văn phòng

Monorepo: `backend/` (Express + MongoDB), `frontend/` (Next.js 14 App Router + Tailwind), `deploy/` (Nginx, PM2, backup), `docs/`.
**Đọc trước:** `docs/DEVELOPMENT_ROADMAP.md` (trạng thái xác minh thật), `docs/OPEN_QUESTIONS.md` (điểm cần bạn xác nhận).

## Chạy dev (cần Node ≥ 20.12, Docker cho MongoDB)
```bash
docker compose -f docker-compose.dev.yml up -d           # MongoDB replica set (bắt buộc cho transaction)
cd backend  && cp .env.example .env                       # sửa MONGODB_URI=mongodb://localhost:27017/shop?replicaSet=rs0
npm install && npm run seed:rbac
npm run create-admin -- admin@example.vn 'MatKhauManh123!' "Quản trị"
npm run seed:dev          # (tuỳ chọn) dữ liệu MẪU gắn nhãn [DEV], tự từ chối chạy ở production
npm run dev               # API :4000
cd ../frontend && cp .env.example .env.local && npm install && npm run dev   # web :3000 (proxy /api,/media,/sitemap.xml → API)
```
Đăng nhập `http://localhost:3000/tai-khoan` bằng tài khoản admin → nút "Vào trang quản trị" (`/admin`).
Việc đầu tiên trong Admin: **Cấu hình website** (hotline, Zalo, GA4…), **Menu**, tạo **Danh mục → Thương hiệu → Sản phẩm → Publish**.

## Kiểm thử
```bash
cd backend && npm test                                   # test nghiệp vụ và cấu hình (không cần DB)
MONGODB_URI_TEST='mongodb://localhost:27017/shop_test?replicaSet=rs0' npm run test:integration   # kiểm thử tích hợp cần Mongo RS
cd ../frontend && npm test && npm run typecheck && npm run build
```

## Deploy (1 VPS, Docker)
```bash
cp .env.example .env     # SITE_URL, JWT secrets, SMTP (bắt buộc ở production)
docker compose up -d --build
docker compose exec backend node src/scripts/seed-rbac.js
docker compose exec backend node src/scripts/create-admin.js admin@your.vn 'MatKhauManh123!' "Quản trị"
```
HTTPS, backup, PM2 không-Docker: xem `docs/DEPLOYMENT_GUIDE.md`.
