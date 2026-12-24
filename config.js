/**
 * CẤU HÌNH NHẬN TIỀN BẢN QUYỀN BÁOGIÁPRO (DÀNH CHO CHỦ SỞ HỮU)
 * -------------------------------------------------------------------
 * Bạn chỉ cần sửa 4 dòng bankId, accountNo, accountName, zaloPhone bên dưới
 * trực tiếp trên GitHub web (nút Edit hình cây bút) rồi bấm Commit changes.
 * Ngay lập tức, khách nâng cấp Pro sẽ quét VietQR chuyển 99.000đ thẳng về
 * tài khoản ngân hàng của bạn!
 */
export const OWNER_PAYMENT_CONFIG = {
  brandName: "BáoGiáPro",
  proPriceVnd: 99000,

  // Mã ngân hàng chuẩn VietQR (ví dụ: "MB", "VCB", "TCB", "ACB", "BIDV", "ICB", "TPB", "VPB", "STB")
  bankId: "VPB",

  // Số tài khoản ngân hàng nhận tiền của bạn
  accountNo: "0965918385",

  // Tên chủ tài khoản (VIẾT HOA KHÔNG DẤU, ví dụ: "CHAU VAN VY")
  accountName: "CHAU VAN VY",

  // Số điện thoại / Zalo hỗ trợ khách hàng và gửi mã kích hoạt Pro
  zaloPhone: "0965918385",

  // Email hỗ trợ hiển thị cho khách hàng
  supportEmail: "chauvanvy4477@gmail.com",

  // Tiền tố nội dung chuyển khoản để dễ đối soát đơn hàng
  transferPrefix: "BGPPRO",

  // URL công khai của ứng dụng
  siteUrl: "https://chauvanvy4477-coder.github.io/baogiapro/",
};

export const FREE_DOC_LIMIT = 10;
