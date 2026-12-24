# OPEN_QUESTIONS — cần xác nhận (theo yêu cầu "không tự suy diễn nghiệp vụ"). Mặc định tạm thời ghi bên phải.
| # | Câu hỏi | Mặc định đang dùng |
|---|---|---|
| Q1 | Cấu trúc URL sản phẩm/danh mục (phẳng hay lồng danh mục)? Có cần `/en`? | Phẳng `/san-pham/{slug}`; chỉ tiếng Việt |
| Q2 | COD có tự huỷ giữ hàng sau X giờ nếu chưa xác nhận? | Không tự huỷ COD |
| Q3 | Các bậc giá khách hàng (retail/đại lý/…)? Ai được xếp bậc, quy trình duyệt tài khoản đại lý? | `tier` chuỗi tự do, mặc định `retail`, admin gán |
| Q4 | Phí vận chuyển: bảng phí theo vùng/cân nặng hay nhân viên nhập tay? | Nhân viên nhập tay khi đơn `pending` |
| Q5 | Giá đã gồm VAT? Có xuất hoá đơn VAT/ thông tin công ty khi thanh toán? | Chưa xử lý VAT; giá hiển thị = giá thanh toán |
| Q6 | Được cộng dồn nhiều mã giảm giá? Hoàn lượt dùng khi huỷ? | 1 mã/đơn; hoàn lượt khi huỷ |
| Q7 | Trả hàng: hàng trả có nhập lại kho không (tuỳ tình trạng)? | Không tự cộng tồn; nhân viên xử lý thủ công |
| Q8 | Gỡ sản phẩm đã publish: 404, 410 hay 301 về danh mục? | 404 cho tới khi admin tạo redirect |
| Q9 | Nhà cung cấp email/SMS (SMTP/ESP), cổng thanh toán online (VNPay/MoMo/…)? | Chưa tích hợp; production từ chối khởi động nếu thiếu transport email |
| Q10 | Một hay nhiều kho? Biến thể sản phẩm (màu, dung lượng, chính hãng/tương thích)? | 1 kho; không biến thể |
| Q11 | Phân biệt "chính hãng" vs "tương thích/ remanufactured" — có là thuộc tính lọc/SEO riêng? | Chưa có thuộc tính; có thể đặt trong `specs` |
| Q12 | Quyền duyệt tương thích: ai được `compat:verify`? Nguồn bằng chứng có đủ? | Chỉ admin (staff chỉ tạo link unverified) |
| Q13 | Menu "Video", "Chính sách mua hàng", "Đội ngũ kinh doanh" (từ ảnh tham khảo): nội dung quản lý thế nào? | Chưa mô hình hoá (cần Content/Page + Staff directory) |
| Q14 | Yêu cầu Local SEO (địa chỉ, giờ làm việc, nhiều chi nhánh)? | Chưa có |
| Q15 | Triển khai: môi trường, domain, VPS, quy mô SKU dự kiến, di trú dữ liệu cũ? | Chưa xác định |
| Q16 | Ai được viết đánh giá (chỉ người đã mua / mọi tài khoản)? Có hiển thị tên thật? | Mọi tài khoản đăng nhập; kiểm duyệt trước khi hiện; gắn nhãn "Đã mua hàng" nếu có đơn delivered/completed; hiện tên cuối |
| Q17 | Định nghĩa doanh thu cho báo cáo? | `totalValue` = đơn không huỷ/trả; `paidRevenue` = + đã thanh toán (BR-R1/R2) |
| Q18 | Giỏ bỏ dở: sau bao lâu tính là bỏ dở, có gửi email nhắc không? | 24h, chỉ thống kê (không gửi mail) |
| Q19 | Merchant Center: sản phẩm không theo dõi tồn/không có giá công khai có đưa vào feed? | Loại khỏi feed (không thể nêu giá/tình trạng trung thực) |
| Q20 | Giới hạn nội dung HTML do admin nhập (cho phép iframe/video embed?) | Chỉ thẻ văn bản/bảng/ảnh/liên kết; iframe bị loại |
| Q21 | Trang "Video", "Đội ngũ kinh doanh" (từ ảnh tham khảo) cần dạng dữ liệu nào (YouTube embed, danh bạ nhân viên)? | Chưa có mô hình riêng; dùng Trang tĩnh (HTML) tạm |
