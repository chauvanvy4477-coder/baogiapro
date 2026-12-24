# BáoGiáPro — Tạo Báo Giá, Phiếu Bán Hàng & Đề Nghị Thanh Toán kèm VietQR

Ứng dụng web miễn phí giúp **Freelancer, Studio và Chủ shop Việt Nam** tạo nhanh báo giá, phiếu bán hàng và đề nghị thanh toán chuyên nghiệp có mã **VietQR tự động**, đọc số tiền thành chữ tiếng Việt chuẩn xác, xuất PDF A4 hoặc ảnh PNG gửi qua Zalo trong vài giây.

🌐 **Dùng ngay:** https://chauvanvy4477-coder.github.io/baogiapro/

## Tính năng chính
- **3 loại chứng từ:** Báo giá, Phiếu bán hàng, Đề nghị thanh toán.
- **VietQR tự động (35+ ngân hàng VN):** Khách quét là đúng số tiền và nội dung chuyển khoản.
- **Đọc số tiền bằng chữ tiếng Việt:** Tự động tính chiết khấu, VAT (0/5/8/10%) và tiền đặt cọc.
- **4 mẫu thiết kế A4 chuyên nghiệp:** Chuẩn Cơ Bản (Miễn phí), Doanh Nghiệp, Tối Giản Studio, Phiếu Bán Hàng Shop (Pro).
- **Xuất PDF A4 & Ảnh PNG sắc nét:** Tối ưu để gửi ngay qua Zalo / Messenger / Email.
- **Quản lý nội bộ 100% trên trình duyệt:** Lưu lịch sử chứng từ, theo dõi doanh thu, danh bạ khách hàng & kho sản phẩm ngay trên máy của bạn (không gửi dữ liệu lên máy chủ bên thứ ba).
- **Hệ thống nâng cấp Pro (99.000đ trọn đời):** Xác thực bản quyền bằng chữ ký số **ECDSA P-256** ngay trên trình duyệt, không cần server.

## Cấu hình nhận tiền bản quyền (dành cho chủ sở hữu)
Mở file `config.js` và điền 4 thông tin của bạn:
- `bankId`: mã ngân hàng VietQR (ví dụ `"MB"`, `"VCB"`, `"TCB"`, `"ACB"`, `"BIDV"`...)
- `accountNo`: số tài khoản nhận tiền
- `accountName`: tên chủ tài khoản (VIẾT HOA KHÔNG DẤU)
- `zaloPhone`: số Zalo hỗ trợ & gửi mã kích hoạt Pro

Sau khi Commit lên nhánh `main`, GitHub Pages tự động cập nhật trong ~1 phút.

## Lưu ý pháp lý
BáoGiáPro hỗ trợ tạo **Báo giá**, **Phiếu bán hàng** và **Đề nghị thanh toán** nội bộ, **không thay thế Hóa đơn điện tử** theo Nghị định 123/2020/NĐ-CP của Chính phủ Việt Nam.
