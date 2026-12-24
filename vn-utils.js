// Các tiện ích tiếng Việt: định dạng tiền tệ, đọc số thành chữ, VietQR, CSV BOM, nén ảnh

export function formatVnd(amount) {
  const num = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  return num.toLocaleString("vi-VN") + " ₫";
}

export function formatNumber(amount) {
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return num.toLocaleString("vi-VN");
}

export function removeVietnameseTones(str) {
  if (!str) return "";
  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export function sanitizeTransferNote(str) {
  return removeVietnameseTones(str)
    .replace(/[^a-zA-Z0-9\s\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50);
}

const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
const UNITS = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ"];

function readTriple(num, showZeroHundred) {
  const hundred = Math.floor(num / 100);
  const ten = Math.floor((num % 100) / 10);
  const one = num % 10;
  const parts = [];

  if (hundred > 0 || showZeroHundred) {
    parts.push(DIGITS[hundred] + " trăm");
  }

  if (ten > 1) {
    parts.push(DIGITS[ten] + " mươi");
    if (one === 1) parts.push("mốt");
    else if (one === 4) parts.push("tư");
    else if (one === 5) parts.push("lăm");
    else if (one > 0) parts.push(DIGITS[one]);
  } else if (ten === 1) {
    parts.push("mười");
    if (one === 5) parts.push("lăm");
    else if (one > 0) parts.push(DIGITS[one]);
  } else if (one > 0) {
    if (hundred > 0 || showZeroHundred) {
      parts.push("lẻ");
    }
    parts.push(DIGITS[one]);
  }

  return parts.join(" ");
}

/**
 * Chuyển đổi số tiền VNĐ thành chữ tiếng Việt chuẩn kế toán.
 * Ví dụ: 1250000 -> "Một triệu hai trăm năm mươi nghìn đồng chẵn"
 */
export function numberToVietnameseWords(amount) {
  const rounded = Math.round(Number(amount) || 0);
  if (rounded === 0) return "Không đồng";

  const isNegative = rounded < 0;
  let n = Math.abs(rounded);

  const groups = [];
  while (n > 0) {
    groups.push(n % 1000);
    n = Math.floor(n / 1000);
  }

  const parts = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g === 0) continue;
    const hasHigherNonZero = i < groups.length - 1;
    const words = readTriple(g, hasHigherNonZero);
    const unit = UNITS[i] || "";
    parts.push(unit ? `${words} ${unit}` : words);
  }

  let sentence = parts.join(" ").replace(/\s+/g, " ").trim();
  if (isNegative) sentence = "âm " + sentence;
  sentence = sentence.charAt(0).toUpperCase() + sentence.slice(1) + " đồng chẵn";
  return sentence;
}

/**
 * Tạo URL ảnh mã VietQR động qua cổng chuẩn VietQR.io
 */
export function buildVietQrUrl({ bankId, accountNo, accountName, amount, addInfo }) {
  const cleanBank = String(bankId || "").trim();
  const cleanAcc = String(accountNo || "").replace(/\s+/g, "").trim();
  if (!cleanBank || !cleanAcc) return "";

  const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
  const cleanNote = sanitizeTransferNote(addInfo || "");
  const cleanName = removeVietnameseTones(accountName || "").toUpperCase().trim();

  const params = new URLSearchParams();
  if (cleanAmount > 0) params.set("amount", String(cleanAmount));
  if (cleanNote) params.set("addInfo", cleanNote);
  if (cleanName) params.set("accountName", cleanName);

  const qs = params.toString();
  return `https://img.vietqr.io/image/${encodeURIComponent(cleanBank)}-${encodeURIComponent(cleanAcc)}-compact2.png${qs ? "?" + qs : ""}`;
}

export function exportCsv(filename, headers, rows) {
  const escapeCell = (val) => {
    const s = String(val ?? "");
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ];
  // UTF-8 BOM để mở trên Microsoft Excel hiển thị đúng dấu tiếng Việt
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function compressImageToDataUrl(file, maxWidth = 320, maxHeight = 160) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Vui lòng chọn file hình ảnh hợp lệ (PNG, JPG, WebP)."));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error("Ảnh quá lớn (tối đa 5MB)."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        const ratio = Math.min(maxWidth / w, maxHeight / h, 1);
        w = Math.max(1, Math.round(w * ratio));
        h = Math.max(1, Math.round(h * ratio));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        // Giữ nền trong suốt cho logo/chữ ký PNG
        const mime = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
        resolve(canvas.toDataURL(mime, 0.88));
      };
      img.onerror = () => reject(new Error("Không thể đọc file hình ảnh."));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Không thể tải file hình ảnh."));
    reader.readAsDataURL(file);
  });
}

export function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate, days) {
  const base = isoDate ? new Date(isoDate + "T00:00:00") : new Date();
  base.setDate(base.getDate() + days);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, "0");
  const d = String(base.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateVn(isoDate) {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function generateDocNumber(type = "quote") {
  const prefixMap = {
    quote: "BG",
    receipt: "PBH",
    payment_request: "DNTT",
  };
  const prefix = prefixMap[type] || "CT";
  const now = new Date();
  const ym = String(now.getFullYear()).slice(-2) + String(now.getMonth() + 1).padStart(2, "0");
  const seq = String(Math.floor(100 + Math.random() * 899));
  return `${prefix}-${ym}-${seq}`;
}

export function generateOrderCode(prefix = "BGPPRO") {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${code}`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
