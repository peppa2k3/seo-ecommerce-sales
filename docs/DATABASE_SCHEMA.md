# DATABASE_SCHEMA (MongoDB / Mongoose) — nguồn chân lý: `backend/src/models/index.js`

| Collection | Khoá/Index quan trọng | Ràng buộc & ghi chú |
|---|---|---|
| users | `email` unique | `passwordHash` select:false; `roles[]→roles`; `tier` (bậc giá); khoá tạm `lockedUntil` |
| roles | `name` unique | `permissions[]` dạng `resource:action`; role hệ thống `isSystem` không sửa được |
| sessions | `tokenHash` unique, `family`, TTL `expiresAt` | refresh rotation + reuse detection |
| onetimetokens | `tokenHash` unique, TTL | reset / verify, dùng một lần |
| loginhistories | — | mọi lần đăng nhập thành công/thất bại |
| auditlogs | `actor`, `action` | append-only; before/after đã scrub |
| brands | `slug` unique | `slugHistory[]`, `seo`, `status` |
| categories | `(parent,slug)` unique, `fullPath` unique | cây bằng `parent` + `fullPath` (URL), `level` |
| producttypes | `slug` unique | "phần tử": mực, drum, fuser, chip… |
| machinemodels | `(brand,slug)` unique; text(name,modelCode,aliases) | `machineProduct?` liên kết sản phẩm máy (nếu bán) |
| products | `slug` unique, `sku` unique, `partNumbers` index, text(name,sku,partNumbers), `(status,primaryCategory,brand)` | `pricing.mode` public/account/quote; giá nguyên dương; `images[].alt` bắt buộc |
| compatibilities | `(product,machineModel)` unique, `(machineModel,status)` | `status` unverified/verified/rejected; `evidence{source,note}`, `verifiedBy/At` |
| inventories | `product` unique (1:1) | `onHand,reserved ≥ 0`, nguyên |
| stockmovements | `product` | receive/adjust/reserve/release/commit — sổ cái bất biến |
| carts | `user`/`guestId`, TTL cho khách | chỉ `product+qty`, không lưu giá |
| orders | `code` unique, `user`, `status` | items = snapshot; `statusHistory`; `reservationExpiresAt` |
| counters | `_id` = prefix-yyyymm | sinh mã `DH202612-00001`, `BG…` nguyên tử |
| promotions / promotionusages | `code` unique / `promotion` | `usedCount` tăng nguyên tử có điều kiện |
| quoterequests | `code` unique, `status` | lead pipeline, `notes[]` |
| articles | `slug` unique | `role` pillar/supporting, `pillar` ref, `targetKeyword`, `relatedProducts/Models` |
| redirects | `from` unique | `code` 301/302/307/308, `auto`, `hits`; luôn một-hop |

**Toàn vẹn tham chiếu**: Mongo không có FK ⇒ kiểm tra tồn tại ở service (`createProduct`, `upsertLink`, `createCategory`). Tạo Product luôn tạo Inventory (1:1).
**Chưa có**: migrations (hiện `syncIndexes` khi khởi động — dùng cho dev; production cần quy trình migrate), các collection Review, Wishlist, Banner, Menu, Media, SiteConfig, Contact.

## Bổ sung giai đoạn 2
| Collection | Ghi chú |
|---|---|
| reviews | `(product,user)` unique; `status` pending/approved/rejected; `verifiedPurchase` |
| wishlists | `user` unique, `products[]` |
| media | `variants[]` (webp+avif × 480/960/1600), `alt` bắt buộc, `base` đường dẫn gốc |
| banners | `position` hero/home-new/home-featured/sidebar, lịch `startsAt/endsAt` |
| menus | `location` header/footer (unique), `items[]` có `children[]` |
| siteconfigs | singleton `key='main'`: liên hệ, GA4/GSC, tài khoản ngân hàng, thông tin doanh nghiệp |
| contactmessages | lead từ form liên hệ |
| pages | trang tĩnh/chính sách, `slugHistory`, `status` |
| products.gtin | tuỳ chọn, chỉ dùng cho feed Merchant |
