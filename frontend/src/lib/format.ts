export const vnd = (n: number) => `${new Intl.NumberFormat('vi-VN').format(n)} ₫`;
export const dateVi = (d: string | Date) => new Date(d).toLocaleDateString('vi-VN');
export const STOCK_LABEL: Record<string, string> = { in_stock: 'Còn hàng', low_stock: 'Sắp hết hàng', out_of_stock: 'Hết hàng', contact: 'Liên hệ' };
export const ORDER_LABEL: Record<string, string> = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', processing: 'Đang xử lý', shipped: 'Đang giao', delivered: 'Đã giao', completed: 'Hoàn tất', cancelled: 'Đã huỷ', returned: 'Trả hàng' };
