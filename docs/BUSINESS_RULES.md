# BUSINESS_RULES (mỗi quy tắc có mã để test/tham chiếu; ✅ = đã có test tự động)

## Giá & mua hàng
- BR-P1 ✅ Chế độ giá: `public` (ai cũng thấy), `account` (cần đăng nhập, giá theo `tier`), `quote` (liên hệ báo giá).
- BR-P2 ✅ Thiếu/không hợp lệ giá ⇒ `quote`; không bao giờ suy ra giá. `account` + chưa đăng nhập ⇒ `login_required`; đăng nhập nhưng tier không có giá ⇒ `quote`.
- BR-P3 ✅ Chỉ `status=priced` mới `canAddToCart`. Sản phẩm quote-only chỉ vào danh sách **In báo giá**.
- BR-C1 ✅ Giỏ không lưu giá; dòng chưa publish/quote-only bị trả trong `rejected`, checkout bị chặn (`CART_HAS_UNBUYABLE_ITEMS`).
- BR-C2 ✅ Số lượng 1..9999 nguyên.

## Tồn kho
- BR-I1 ✅ `available = onHand - reserved`; reserve thất bại nếu thiếu (`INSUFFICIENT_STOCK`), thao tác nguyên tử.
- BR-I2 ✅ Reserve lúc tạo đơn; release khi huỷ trước khi giao; commit (trừ `onHand`) khi chuyển `shipped`.
- BR-I3 Đơn chuyển khoản/online chưa thanh toán quá `RESERVATION_TTL_MIN` ⇒ job tự huỷ & release. (COD không hết hạn tự động — **Q2**.)
- BR-I4 Điều chỉnh kiểm kê bắt buộc lý do, không được thấp hơn `reserved`.
- BR-I5 `trackStock=false` ⇒ trạng thái tồn "liên hệ", không bao giờ hiển thị "còn hàng".

## Đơn hàng
- BR-O1 ✅ pending→confirmed→processing→shipped→delivered→completed; huỷ chỉ khi pending/confirmed/processing; returned từ shipped/delivered; completed/cancelled/returned là trạng thái cuối.
- BR-O2 Phí vận chuyển mặc định 0, nhân viên nhập khi đơn còn `pending` (**Q4**). Tổng = tạm tính − giảm giá + phí ship.
- BR-O3 Trả hàng KHÔNG tự cộng lại tồn (cần quyết định tình trạng hàng — **Q7**).
- BR-O4 Tra cứu đơn khách: phải khớp đồng thời mã đơn + số điện thoại.

## Khuyến mãi
- BR-M1 ✅ Hợp lệ khi: active, trong thời gian, chưa hết `usageLimit`, chưa vượt `perUserLimit`, đạt `minOrderValue`, có dòng thuộc phạm vi.
- BR-M2 ✅ `percent` làm tròn xuống, chặn bởi `maxDiscount` và không vượt phần tổng hợp lệ. Một mã/đơn (**Q6** cho việc cộng dồn).
- BR-M3 Lượt dùng khoá nguyên tử trong transaction; huỷ đơn ⇒ hoàn lượt.

## Tương thích máy (không suy đoán)
- BR-X1 ✅ Link mới luôn `unverified`; chỉ quyền `compat:verify` đổi trạng thái.
- BR-X2 ✅ `verified` bắt buộc `evidence.source ∈ {manufacturer_spec, supplier_datasheet, physical_test}` + ghi chú + người xác minh.
- BR-X3 Public chỉ thấy link `verified`; model không có link verified không xuất hiện trong "Tìm theo máy", sitemap, và trang landing là `noindex`.

## SEO / xuất bản
- BR-S1 ✅ Slug: ASCII thường, gạch ngang, bỏ dấu tiếng Việt. Alt ảnh bắt buộc. Product cần ≥1 ảnh. (blocking khi publish)
- BR-S2 Publish sản phẩm yêu cầu Category & Brand đã publish; Category con yêu cầu cha đã publish.
- BR-S3 ✅ Đổi slug của trang đã publish ⇒ 301 một-hop từ URL cũ; chuỗi được làm phẳng; chống loop.
- BR-S4 ✅ `noindex` cho: chưa publish, giỏ/checkout/tài khoản/tìm kiếm/danh sách báo giá, danh sách có bộ lọc/sắp xếp.
- BR-S5 ✅ Canonical: tuyệt đối, chữ thường, bỏ query/hash/slash cuối.
- BR-S6 ✅ JSON-LD chỉ dựng từ dữ liệu thật (xem TD-3).

## Bảo mật
- BR-A1 Quyền = `resource:action`, wildcard `*` / `resource:*` ✅. Admin không thể tự khoá chính mình. Role hệ thống không sửa được.
- BR-A2 Reset mật khẩu không lộ email tồn tại; reset thu hồi mọi session.

## Bổ sung giai đoạn 2
- BR-R1 Báo cáo `totalValue` = tổng `total` đơn trong cửa sổ ngày, trạng thái ∉ {cancelled, returned}. BR-R2 `paidRevenue` = như trên và `paymentStatus=paid`. BR-R3 Giỏ bỏ dở = giỏ của người đã đăng nhập, có hàng, không cập nhật > 24h.
- BR-V1 Một người một đánh giá/sản phẩm; mặc định `pending`; chỉ `approved` hiển thị và tính vào `aggregateRating` ✅. Đánh giá "đã mua" là sự thật tra từ đơn, không phải quyền.
- BR-G1 Nội dung HTML (bài viết, trang) được sanitize khi LƯU; publish bị chặn nếu thiếu slug hợp lệ/alt ảnh (cùng checklist với sản phẩm).
- BR-G2 Bài viết có vai trò pillar/supporting/standalone; supporting trỏ về pillar để dựng liên kết nội bộ có cấu trúc.
- BR-M4 Ảnh: chỉ JPEG/PNG/WebP/AVIF (xác thực bằng giải mã), tối đa 8MB, alt ≥ 3 ký tự bắt buộc; loại EXIF; không xoá ảnh đang được sản phẩm dùng.
- BR-F1 Feed Merchant chỉ gồm sản phẩm published, giá công khai thật, có ảnh+mô tả, có theo dõi tồn kho; sản phẩm bị loại được liệt kê kèm lý do ở Admin ✅ (test).
- BR-C3 Đăng nhập gộp giỏ khách vào giỏ tài khoản (cộng số lượng, trần 9999).
- BR-P4 Thanh toán online chưa bật: checkout chỉ nhận `cod` và `bank_transfer`.
