# DEVELOPMENT_ROADMAP — trạng thái THẬT (tính theo logic + API + kiểm chứng, không theo số màn hình)

## Đã được kiểm chứng trong môi trường build (không có mạng, không có MongoDB)
| Hạng mục | Kiểm chứng |
|---|---|
| Domain core (giá, tồn kho, state machine đơn, khuyến mãi, giỏ, tương thích, RBAC, redirect, SEO policy, JSON-LD, sitemap, feed Merchant, review aggregate, slug) | ✅ **16 unit test pass** (`npm test`) |
| Backend: toàn bộ module nạp được, import/export khớp, toàn bộ router được dựng | ✅ smoke-load với thư viện giả (bắt lỗi liên kết/ReferenceError lúc khởi tạo) + `node --check` |
| Frontend TypeScript | 🟡 type-check với shim (không có `node_modules`); các lỗi còn lại chỉ do shim, **chưa chạy `next build`** |

## Đã viết nhưng CHƯA chạy thật (cần `npm install` + MongoDB RS)
- Mọi truy vấn Mongoose/transaction, Auth (JWT/refresh), upload ảnh (sharp), gửi mail (SMTP), AI assistant, toàn bộ UI Next.js, Docker/Nginx.
- 4 integration test (oversell song song, vòng đời tồn kho, redirect DB, refresh-reuse) đã viết trong `backend/test/integration` — **chưa được chạy**. Chạy chúng là bước đầu tiên khi có Mongo RS; kỳ vọng sẽ lộ một số lỗi thực thi.
- Chưa có `package-lock.json` (không có mạng để sinh) → chạy `npm install` rồi commit lockfile.

## Module theo prompt
| Module | Trạng thái |
|---|---|
| Auth, RBAC, User, Role, Audit, Login history | ✅ code |
| Product/Category/Brand/ProductType/MachineModel/Compatibility | ✅ code + Admin UI |
| Inventory, Cart (gộp giỏ khách→user khi đăng nhập), Order, Promotion, Quote/Lead | ✅ code + UI |
| Content: Article (pillar/supporting), Page, Banner, Menu, SiteConfig, Contact | ✅ code + Admin UI (nội dung nhập bằng HTML thô/JSON — chưa có rich-text editor) |
| Media (WebP/AVIF responsive, alt bắt buộc, chặn xoá ảnh đang dùng) | ✅ code (lưu đĩa local; S3/CDN: chưa) |
| Review (kiểm duyệt trước khi hiển thị, aggregate vào JSON-LD) · Wishlist | ✅ code |
| SEO: metadata động, canonical, robots policy, JSON-LD Product/Breadcrumb/FAQ/Article/Organization/WebSite, sitemap tách loại + cache 5', redirect 1-hop, audit, publish gating | ✅ code |
| Merchant feed, GA4 events (view_item/add_to_cart/begin_checkout/purchase/generate_lead), GSC verification | ✅ code (cần ID trong Admin) |
| Reports: doanh số, top SP, lead, tồn thấp, giỏ bỏ dở, đánh giá chờ duyệt | ✅ code (định nghĩa số liệu: BR-R1..R3) |
| AI Content Assistant | ✅ code, chỉ bật khi có `ANTHROPIC_API_KEY`; chỉ trả bản nháp |
| Notification | ✅ SMTP (nodemailer); SMS/Zalo: ❌ |
| Thanh toán online (VNPay/MoMo/…) | ❌ chưa — cần chọn cổng (Q9). Hiện: COD + chuyển khoản (thủ công đánh dấu đã thanh toán) |
| Redis cache | ❌ (chỉ cache sitemap trong RAM + Next data cache) |
| Google Search Console/GA4 *API* (báo cáo hiệu suất trong Admin) | ❌ (chỉ nhúng tag/xác minh) |
| Broken-link monitoring, bulk SEO editing, internal-link manager (UI) | ❌ |
| OpenAPI tự sinh, migrations, i18n | ❌ |
| Responsive/UI trau chuốt, tối ưu Core Web Vitals đã đo | ❌ (chưa đo; layout cơ bản đã responsive theo Tailwind) |

## Việc nên làm tiếp (theo thứ tự)
1. `npm install` → chạy integration test → sửa lỗi lộ ra → commit lockfile.
2. `next build` trên máy có mạng; chạy Lighthouse/CWV; kiểm tra JSON-LD bằng Rich Results Test.
3. Trả lời `OPEN_QUESTIONS.md` (đặc biệt Q3–Q5, Q9, Q16–Q19).
4. Rich-text editor + trình chọn ảnh trong Admin; import CSV sản phẩm/tương thích hàng loạt (rất quan trọng với catalogue lớn).
5. Cổng thanh toán, S3/CDN, Redis, GSC/GA4 API.
