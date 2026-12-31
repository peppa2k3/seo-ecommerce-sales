# 0.2.0 · Quản trị bán hàng

- Tìm đơn và báo giá bằng mã hoặc số điện thoại đầy đủ. Xem chi tiết và in từ trình duyệt.
- Chọn contacted sau khi liên hệ, mở Chi tiết và lưu đơn giá theo thứ tự sản phẩm. Thao tác lưu chuyển trạng thái sang quoted. Có thể in hoặc lưu PDF bằng trình duyệt. Email qua SMTP là văn bản thuần.
- Tạo đơn từ báo giá đã lưu yêu cầu quyền đọc và ghi cả đơn lẫn báo giá. Hệ thống kiểm tra phiên bản, giữ kho và chốt won trong một giao dịch. Khi giá thay đổi, tải lại trước khi chốt. Báo giá cũ chưa có đơn giá cần được lưu giá trước.
- API thay đổi hành vi của POST /admin/quotes/:id/status. Chỉ còn contacted và lost. Dùng POST /admin/quotes/:id/prices với revision và prices, /email với revision hoặc /convert với revision, shippingAddress và paymentMethod. Cập nhật giao diện và API cùng nhau.
- Khách mua hàng được nhóm theo số điện thoại khớp chính xác. Tổng đã thanh toán loại đơn hủy và trả. Hồ sơ nội bộ cần customer:read để xem và thêm order:write để sửa. Nhóm này độc lập với bậc giá tài khoản.
- Khi thử nghiệm trên dev, dùng MongoDB replica set riêng và SMTP thử nghiệm. Kiểm tra in, email, tạo đơn, hủy đơn và tồn kho trước khi duyệt sang main.

# Bản sửa trước 0.2.0

- Giữ kho khi checkout, hủy giữ hàng hết hạn, xóa hàng ngừng bán, chuyển hướng SEO và nạp cấu hình cục bộ.

## UI/UX demo refresh (2027-01-01)

- High-contrast navy/blue navigation and footer; clearer card borders, controls and responsive menu disclosures.
- Delayed route progress and accessible loading placeholders; keyboard-friendly menu and suggestions; stale search and model responses ignored.
- A4 sales quote / order sheet: issuer and customer details, repeatable column headings, line totals, draft indicator, saved-price-only printing, and non-splitting totals.
- Exact SKU, then exact part number, then text matches with disjoint pagination; authenticated tier pricing resets after logout; no accidental overwrite after a failed cart read.
- Browser fixture tests at 320/390/768/1280 px, slow navigation, race-safe suggestions and 40-line PDF. Existing staging restrictions, replica/database/media volumes and credentials retained.
