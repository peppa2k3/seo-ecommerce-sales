# ARCHITECTURE

## 1. Kiểu kiến trúc
**Modular monolith** (một process Express, ranh giới module rõ) — không monolithic "spaghetti", không microservices sớm.
Lý do: giao dịch đa-document (đặt hàng ↔ tồn kho ↔ khuyến mãi) cần nhất quán mạnh; tách service qua mạng ở giai đoạn này chỉ thêm rủi ro. Mỗi module chỉ giao tiếp qua *service API* của module khác, không import model của nhau tuỳ tiện (ngoại lệ có chủ đích: đọc tham chiếu).

```
Next.js (SSR/ISR)  ──HTTP──►  Nginx ──►  Express API  ──►  MongoDB (replica set)
   │  (SEO render)                         │   └─ Redis (cache, giai đoạn sau)
   └─ gọi /api/v1/catalog, /shop, /seo     └─ Media storage (S3-compatible/VPS) + CDN
```

## 2. Lớp trong backend (phụ thuộc chỉ đi xuống)
| Lớp | Thư mục | Trách nhiệm |
|---|---|---|
| Domain (thuần, không I/O) | `src/domain/*` | Quy tắc nghiệp vụ: giá, tồn kho, state machine đơn, khuyến mãi, tương thích, SEO policy, redirect, RBAC. **Có unit test không cần DB.** |
| Service (ứng dụng) | `src/modules/*/*.service.js` | Điều phối: giao dịch, truy vấn Mongo, gọi domain, audit. |
| HTTP | `src/modules/*/*.routes.js`, `src/shared/crud.js` | Validate (zod) → gọi service → định dạng response. Handler mỏng (controller nằm trong routes). |
| Persistence | `src/models/index.js` | Schema, index, ràng buộc cấp DB. |
| Cross-cutting | `src/middleware`, `src/shared` | Auth, RBAC, validate, lỗi tập trung, response thống nhất. |

## 3. Module / service boundary
| Module (theo prompt) | Hiện trạng | Vị trí |
|---|---|---|
| Auth, User & RBAC | ✅ cài đặt | `modules/auth`, `domain/rbac`, `modules/seo/seo.routes` (roles/users) |
| Product / Category / Brand / ProductType | ✅ | `modules/catalog` |
| Machine Model + Compatibility | ✅ | `modules/catalog/machine.service` |
| Inventory | ✅ | `modules/sales/inventory.service` |
| Cart / Order / Promotion | ✅ | `modules/sales/*` |
| Quote (In báo giá) / Lead | ✅ (lead cơ bản) | `modules/sales/quote.service` |
| SEO (redirect, sitemap, robots, audit, schema) | ✅ | `modules/seo`, `domain/seo` |
| Audit Log | ✅ | `modules/audit.service` |
| Content/Blog, Page, Banner, Menu, SiteConfig, Contact | ✅ cài đặt | `modules/content` |
| Media/Upload | ✅ (đĩa local) | `modules/media` |
| Review, Wishlist | ✅ | `modules/catalog/storefront.service` |
| Analytics/Reporting | ✅ báo cáo nội bộ + GA4 events; ❌ GA4/GSC API | `modules/reports`, `frontend/lib/analytics` |
| Notification | ✅ SMTP | `modules/auth/notifier.js` |
| Payment (online) | ❌ chờ chọn cổng (Q9) | — |
| AI Content Assistant | ✅ (tuỳ chọn, chỉ bản nháp) | `modules/content/content.service.aiAssist` |

Frontend: Next.js App Router, SSR theo request + data cache của Next; same-origin proxy tới API (cookie refresh SameSite=Strict hoạt động); trang tiện ích (giỏ/thanh toán/tài khoản/báo giá) noindex; Admin UI là client app điều khiển bằng cấu hình (`lib/admin-config.ts`).

## 4. Quyết định kỹ thuật chính (Technical Decisions)
- **TD-1 Tiền = số nguyên VND**, không float. Validate ở schema + domain.
- **TD-2 Giá không bao giờ do client gửi**; giỏ hàng chỉ lưu `product+qty`, luôn định giá lại phía server.
- **TD-3 Không bịa dữ liệu**: giá thiếu/không hợp lệ ⇒ "liên hệ báo giá"; JSON-LD `Offer` chỉ khi có giá thật; `aggregateRating` chỉ khi có review đã duyệt.
- **TD-4 Tồn kho chống oversell** bằng cập nhật có điều kiện nguyên tử (`onHand - reserved >= qty`) bên trong transaction ⇒ **MongoDB phải chạy replica set**.
- **TD-5 Order = snapshot bất biến** (tên, SKU, đơn giá); đổi giá sản phẩm sau đó không ảnh hưởng đơn cũ.
- **TD-6 Tương thích không suy đoán**: chỉ link `verified` (bắt buộc evidence + người xác minh) mới hiển thị/được index.
- **TD-7 SEO là ràng buộc của dữ liệu**: không publish nếu thiếu slug hợp lệ / alt ảnh; đổi slug tự tạo 301 một-hop; sitemap chỉ chứa trang published & indexable; trang model mỏng (0 link verified) ⇒ noindex.
- **TD-8 Auth**: access JWT 15' + refresh token xoay vòng lưu băm SHA-256, phát hiện tái sử dụng ⇒ thu hồi cả family; quyền tính từ DB mỗi request (đổi role/khoá tài khoản có hiệu lực ngay); khoá tạm sau 5 lần sai.
- **TD-9 Audit log append-only**, scrub trường nhạy cảm.
- **TD-10 Phản hồi API thống nhất** `{success,data,meta}` / `{success:false,error:{code,message,details}}`.

## 5. Luồng dữ liệu chính
**Đặt hàng**: client → `POST /shop/checkout` → định giá lại giỏ → từ chối nếu có dòng quote-only/chưa publish → *transaction*{ kiểm tra+khoá lượt dùng khuyến mãi, reserve tồn kho, tạo Order (snapshot), ghi PromotionUsage, xoá giỏ } → staff đổi trạng thái (state machine) → `cancelled` ⇒ release; `shipped` ⇒ commit (trừ tồn thật).
**Báo giá**: "In báo giá" (khác Giỏ hàng) → `POST /shop/quotes` → QuoteRequest (lead) → staff xử lý new→contacted→quoted→won/lost. Không giữ tồn, không thanh toán.
**Tìm theo máy**: Brand → Model (chỉ model có ≥1 link verified) → ProductType → Products.
**Đổi slug**: `applySlugChange` → lưu `slugHistory` → `registerRedirect` (làm phẳng chuỗi, chống loop).
