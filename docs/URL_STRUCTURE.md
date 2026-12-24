# URL_STRUCTURE (đề xuất mặc định — cần xác nhận Q1)
| Trang | URL | Indexable |
|---|---|---|
| Trang chủ | `/` | ✔ |
| Danh mục (đa cấp) | `/danh-muc/{cap-1}/{cap-2}` | ✔ (trang 2+ canonical riêng, `?page=`) |
| Sản phẩm | `/san-pham/{slug}` (phẳng, không chứa danh mục ⇒ đổi danh mục không làm đổi URL) | ✔ |
| Thương hiệu | `/thuong-hieu/{slug}` | ✔ |
| Model máy | `/may/{thuong-hieu}/{model}` | ✔ chỉ khi có ≥1 link verified |
| Bài viết | `/tin-tuc/{slug}` | ✔ |
| Giỏ/Thanh toán/Tài khoản/Tìm kiếm/Báo giá | `/gio-hang` `/thanh-toan` `/tai-khoan` `/tim-kiem` `/bao-gia` | ✘ noindex |
| Lọc/sắp xếp | `?brand=&sort=` | ✘ noindex, canonical về trang gốc |
Quy ước: chữ thường, không dấu, gạch ngang, không slash cuối, 301 một-hop khi đổi slug. Sitemap tách theo loại, ≤50.000 URL/file.

## Bổ sung
`/thuong-hieu` (danh bạ) · `/tin-tuc` (danh sách, `?page=`; `?topic=` noindex) · `/trang/{slug}` (chính sách, giới thiệu…) · `/lien-he` · `/tra-cuu-don-hang` (noindex) · `/admin/*` (noindex,nofollow, chặn trong robots.txt) · `/feeds/merchant.xml` · `/sitemap.xml`, `/sitemaps/{products|categories|brands|models|articles|pages|static}-{n}.xml`.
