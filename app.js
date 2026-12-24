import { OWNER_PAYMENT_CONFIG, FREE_DOC_LIMIT } from "./config.js";
import { VIETNAM_BANKS, findBankById } from "./banks.js";
import {
  verifyLicenseKey,
  getSavedLicense,
  saveLicense,
  clearLicense,
  isProActive,
} from "./license.js";
import {
  formatVnd,
  formatNumber,
  numberToVietnameseWords,
  buildVietQrUrl,
  sanitizeTransferNote,
  exportCsv,
  downloadJson,
  compressImageToDataUrl,
  todayIso,
  addDaysIso,
  formatDateVn,
  generateDocNumber,
  generateOrderCode,
  escapeHtml,
} from "./vn-utils.js";

const STATE_KEY = "baogiapro_state_v1";

const DOC_TYPE_LABELS = {
  quote: "Báo giá",
  receipt: "Phiếu bán hàng",
  payment_request: "Đề nghị thanh toán",
};

const STATUS_LABELS = {
  draft: "Bản nháp",
  sent: "Chờ thanh toán",
  paid: "Đã thanh toán",
};

const PRO_TEMPLATES = new Set(["corporate", "minimal", "retail"]);

function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function createSampleSeller() {
  return {
    name: "Minh An Creative Studio",
    phone: "0901 234 567",
    email: "lienhe@minhanstudio.vn",
    address: "Quận 1, TP. Hồ Chí Minh",
    taxCode: "",
    signer: "Nguyễn Minh An",
    logoDataUrl: "",
    sigDataUrl: "",
  };
}

function createSampleDoc(seller) {
  const issueDate = todayIso();
  return {
    id: null,
    type: "quote",
    number: generateDocNumber("quote"),
    date: issueDate,
    dueDate: addDaysIso(issueDate, 14),
    status: "sent",
    subject: "Thiết kế bộ nhận diện & Landing Page bán hàng",
    template: "standard",
    accentColor: "#0F766E",
    seller: { ...seller },
    customer: {
      name: "Công ty TNHH Mộc Phát",
      phone: "0912 345 678",
      email: "ketoan@mocphat.vn",
      address: "Quận 3, TP. Hồ Chí Minh",
      taxCode: "0316549872",
    },
    items: [
      {
        id: uid("it"),
        name: "Thiết kế Logo & Bộ nhận diện thương hiệu cơ bản (3 phương án)",
        unit: "Gói",
        qty: 1,
        price: 3500000,
      },
      {
        id: uid("it"),
        name: "Thiết kế & lập trình Landing Page chuẩn di động, tích hợp form Zalo",
        unit: "Trang",
        qty: 1,
        price: 4200000,
      },
      {
        id: uid("it"),
        name: "Bộ ảnh banner truyền thông Facebook / Zalo (10 kích thước)",
        unit: "Bộ",
        qty: 1,
        price: 1500000,
      },
    ],
    discountType: "amount",
    discountValue: 200000,
    taxRate: 0,
    depositPaid: 0,
    notes:
      "• Báo giá có hiệu lực trong vòng 14 ngày kể từ ngày lập.\n• Thanh toán đợt 1: 50% khi xác nhận triển khai.\n• Thanh toán đợt 2: 50% khi bàn giao file gốc và hoàn tất nghiệm thu.",
    payment: {
      showQr: true,
      bankId: "MB",
      accountNo: "",
      accountName: "NGUYEN MINH AN",
      note: "",
    },
  };
}

function createPresetDoc(presetKey, seller) {
  const issueDate = todayIso();
  const basePayment = state?.defaultPayment || {
    showQr: true,
    bankId: "MB",
    accountNo: "",
    accountName: "NGUYEN MINH AN",
    note: "",
  };

  if (presetKey === "shop") {
    return {
      id: null,
      type: "receipt",
      number: generateDocNumber("receipt"),
      date: issueDate,
      dueDate: addDaysIso(issueDate, 2),
      status: "sent",
      subject: "Đơn hàng Online giao nhanh toàn quốc",
      template: isProActive() ? "retail" : "standard",
      accentColor: "#0F766E",
      seller: { ...seller },
      customer: {
        name: "Chị Lan Anh (Khách Zalo)",
        phone: "0988 123 456",
        email: "",
        address: "Phường Láng Hạ, Đống Đa, Hà Nội",
        taxCode: "",
      },
      items: [
        { id: uid("it"), name: "Áo sơ mi linen tay lỡ màu kem (Size M)", unit: "Cái", qty: 2, price: 320000 },
        { id: uid("it"), name: "Túi tote vải canvas thêu logo", unit: "Chiếc", qty: 1, price: 185000 },
        { id: uid("it"), name: "Phí giao hàng tiêu chuẩn nội thành", unit: "Chuyến", qty: 1, price: 30000 },
      ],
      discountType: "amount",
      discountValue: 35000,
      taxRate: 0,
      depositPaid: 0,
      notes: "• Vui lòng kiểm tra hàng khi nhận.\n• Hỗ trợ đổi size trong 7 ngày kể từ ngày nhận hàng (còn nguyên tem mác).",
      payment: { ...basePayment, note: "" },
    };
  }

  if (presetKey === "service") {
    return {
      id: null,
      type: "receipt",
      number: generateDocNumber("receipt"),
      date: issueDate,
      dueDate: addDaysIso(issueDate, 7),
      status: "sent",
      subject: "Bảo trì & sửa chữa thiết bị điện lạnh tại nhà",
      template: "standard",
      accentColor: "#0F766E",
      seller: { ...seller },
      customer: {
        name: "Anh Hoàng Nam",
        phone: "0903 789 456",
        email: "",
        address: "Quận Bình Thạnh, TP. Hồ Chí Minh",
        taxCode: "",
      },
      items: [
        { id: uid("it"), name: "Vệ sinh bảo dưỡng máy lạnh treo tường 1.5HP", unit: "Máy", qty: 2, price: 180000 },
        { id: uid("it"), name: "Nạp bổ sung gas R32 (đồng hồ đo tiêu chuẩn)", unit: "Lần", qty: 1, price: 350000 },
        { id: uid("it"), name: "Thay tụ điện khởi động quạt dàn nóng (bảo hành 6 tháng)", unit: "Cái", qty: 1, price: 240000 },
      ],
      discountType: "percent",
      discountValue: 0,
      taxRate: 0,
      depositPaid: 0,
      notes: "• Bảo hành kỹ thuật 6 tháng cho linh kiện thay thế.\n• Quý khách có thể quét mã VietQR để thanh toán trực tiếp cho kỹ thuật viên.",
      payment: { ...basePayment, note: "" },
    };
  }

  if (presetKey === "payment_request") {
    return {
      id: null,
      type: "payment_request",
      number: generateDocNumber("payment_request"),
      date: issueDate,
      dueDate: addDaysIso(issueDate, 5),
      status: "sent",
      subject: "Đề nghị thanh toán đợt nghiệm thu hợp đồng dịch vụ",
      template: isProActive() ? "corporate" : "standard",
      accentColor: "#0F766E",
      seller: { ...seller },
      customer: {
        name: "Công ty Cổ phần Thương mại Đông Nam",
        phone: "0918 654 321",
        email: "ketoan@dongnam.vn",
        address: "Quận 1, TP. Hồ Chí Minh",
        taxCode: "0312345678",
      },
      items: [
        { id: uid("it"), name: "Triển khai chiến dịch nội dung & hình ảnh tháng 12", unit: "Tháng", qty: 1, price: 8500000 },
        { id: uid("it"), name: "Chi phí sản xuất video ngắn dọc (Reels / TikTok)", unit: "Video", qty: 4, price: 750000 },
      ],
      discountType: "percent",
      discountValue: 0,
      taxRate: 0,
      depositPaid: 3000000,
      notes: "• Đề nghị thanh toán phần còn lại trong vòng 5 ngày làm việc sau khi nghiệm thu.\n• Vui lòng ghi đúng mã chứng từ trong nội dung chuyển khoản để đối soát nhanh.",
      payment: { ...basePayment, note: "" },
    };
  }

  const sample = createSampleDoc(seller);
  sample.payment = { ...basePayment, note: "" };
  return sample;
}

function createEmptyDoc(seller) {
  const issueDate = todayIso();
  const basePayment = state?.defaultPayment || {
    showQr: true,
    bankId: "MB",
    accountNo: "",
    accountName: "",
    note: "",
  };
  return {
    id: null,
    type: "quote",
    number: generateDocNumber("quote"),
    date: issueDate,
    dueDate: addDaysIso(issueDate, 14),
    status: "draft",
    subject: "",
    template: "standard",
    accentColor: "#0F766E",
    seller: { ...seller },
    customer: { name: "", phone: "", email: "", address: "", taxCode: "" },
    items: [{ id: uid("it"), name: "", unit: "Gói", qty: 1, price: 0 }],
    discountType: "percent",
    discountValue: 0,
    taxRate: 0,
    depositPaid: 0,
    notes: "Cảm ơn Quý khách đã tin tưởng và hợp tác!",
    payment: { ...basePayment, note: "" },
  };
}

function createDefaultState() {
  const seller = createSampleSeller();
  return {
    defaultSeller: seller,
    defaultPayment: {
      showQr: true,
      bankId: "MB",
      accountNo: "",
      accountName: "NGUYEN MINH AN",
      note: "",
    },
    currentDoc: createSampleDoc(seller),
    documents: [],
    customers: [
      {
        id: uid("cu"),
        name: "Công ty TNHH Mộc Phát",
        phone: "0912 345 678",
        email: "ketoan@mocphat.vn",
        address: "Quận 3, TP. Hồ Chí Minh",
        taxCode: "0316549872",
      },
      {
        id: uid("cu"),
        name: "Shop Thời Trang Lam Vy",
        phone: "0988 456 123",
        email: "lamvy.shop@gmail.com",
        address: "Quận Cầu Giấy, Hà Nội",
        taxCode: "",
      },
    ],
    products: [
      {
        id: uid("pr"),
        name: "Thiết kế bài đăng mạng xã hội (Fanpage / Instagram)",
        unit: "Bài",
        price: 250000,
      },
      {
        id: uid("pr"),
        name: "Thiết kế Landing Page giới thiệu sản phẩm chuẩn di động",
        unit: "Trang",
        price: 4200000,
      },
      {
        id: uid("pr"),
        name: "Chụp ảnh & chỉnh sửa sản phẩm nền trắng / concept",
        unit: "Bộ",
        price: 1800000,
      },
    ],
  };
}

let state = loadState();
let currentOrderCode = generateOrderCode(OWNER_PAYMENT_CONFIG.transferPrefix || "BGPPRO");

function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return createDefaultState();
    const fallback = createDefaultState();
    return {
      defaultSeller: { ...fallback.defaultSeller, ...(parsed.defaultSeller || {}) },
      defaultPayment: { ...fallback.defaultPayment, ...(parsed.defaultPayment || {}) },
      currentDoc: parsed.currentDoc ? { ...fallback.currentDoc, ...parsed.currentDoc } : fallback.currentDoc,
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      customers: Array.isArray(parsed.customers) ? parsed.customers : fallback.customers,
      products: Array.isArray(parsed.products) ? parsed.products : fallback.products,
    };
  } catch {
    return createDefaultState();
  }
}

function persistState() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch (err) {
    showToast("Bộ nhớ trình duyệt gần đầy (thử xóa logo/chữ ký quá nặng).", "error");
  }
}

function computeTotals(doc) {
  const subtotal = (doc.items || []).reduce((sum, item) => {
    const q = Math.max(0, Number(item.qty) || 0);
    const p = Math.max(0, Number(item.price) || 0);
    return sum + q * p;
  }, 0);

  const dVal = Math.max(0, Number(doc.discountValue) || 0);
  const discount =
    doc.discountType === "percent"
      ? Math.round((subtotal * Math.min(100, dVal)) / 100)
      : Math.min(subtotal, Math.round(dVal));

  const afterDiscount = Math.max(0, subtotal - discount);
  const taxRate = Math.max(0, Number(doc.taxRate) || 0);
  const tax = Math.round((afterDiscount * taxRate) / 100);
  const grandTotal = afterDiscount + tax;
  const deposit = Math.min(grandTotal, Math.max(0, Math.round(Number(doc.depositPaid) || 0)));
  const balanceDue = Math.max(0, grandTotal - deposit);

  return { subtotal, discount, afterDiscount, taxRate, tax, grandTotal, deposit, balanceDue };
}

function isUsingLockedTemplate(doc) {
  return !isProActive() && PRO_TEMPLATES.has(doc.template);
}

function getEffectiveAccentColor(doc) {
  if (!isProActive()) return "#0F766E";
  return doc.accentColor || "#0F766E";
}

function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 3000);
}

/* ---------------- Populate Bank Options ---------------- */
function populateBankSelect() {
  const sel = document.getElementById("bank-id");
  sel.innerHTML =
    '<option value="">-- Chọn ngân hàng thụ hưởng --</option>' +
    VIETNAM_BANKS.map(
      (b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.shortName)} — ${escapeHtml(b.name)}</option>`
    ).join("");
}

/* ---------------- Sync Form Fields from state.currentDoc ---------------- */
function syncFormFromDoc() {
  const d = state.currentDoc;
  document.getElementById("doc-type").value = d.type || "quote";
  document.getElementById("doc-number").value = d.number || "";
  document.getElementById("doc-date").value = d.date || todayIso();
  document.getElementById("doc-due-date").value = d.dueDate || "";
  document.getElementById("doc-status").value = d.status || "draft";
  document.getElementById("doc-subject").value = d.subject || "";

  document.getElementById("seller-name").value = d.seller.name || "";
  document.getElementById("seller-phone").value = d.seller.phone || "";
  document.getElementById("seller-email").value = d.seller.email || "";
  document.getElementById("seller-address").value = d.seller.address || "";
  document.getElementById("seller-tax").value = d.seller.taxCode || "";
  document.getElementById("seller-signer").value = d.seller.signer || "";

  renderImageUploadPreview("logo-preview-box", "btn-clear-logo", d.seller.logoDataUrl);
  renderImageUploadPreview("sig-preview-box", "btn-clear-sig", d.seller.sigDataUrl);

  document.getElementById("customer-name").value = d.customer.name || "";
  document.getElementById("customer-phone").value = d.customer.phone || "";
  document.getElementById("customer-email").value = d.customer.email || "";
  document.getElementById("customer-address").value = d.customer.address || "";
  document.getElementById("customer-tax").value = d.customer.taxCode || "";

  document.getElementById("discount-type").value = d.discountType || "percent";
  document.getElementById("discount-value").value = d.discountValue ?? 0;
  document.getElementById("tax-rate").value = String(d.taxRate ?? 0);
  document.getElementById("deposit-paid").value = d.depositPaid ?? 0;
  document.getElementById("doc-notes").value = d.notes || "";

  document.getElementById("show-qr").checked = Boolean(d.payment.showQr);
  document.getElementById("bank-id").value = d.payment.bankId || "";
  document.getElementById("bank-account").value = d.payment.accountNo || "";
  document.getElementById("bank-account-name").value = d.payment.accountName || "";
  document.getElementById("bank-note").value = d.payment.note || "";

  syncTemplateAndColorUI();
  renderItemsEditor();
  renderCustomerQuickPick();
  renderPreview();
}

function renderImageUploadPreview(boxId, clearBtnId, dataUrl) {
  const box = document.getElementById(boxId);
  const clearBtn = document.getElementById(clearBtnId);
  if (dataUrl) {
    box.innerHTML = `<img src="${dataUrl}" alt="Ảnh tải lên" />`;
    clearBtn.hidden = false;
  } else {
    box.textContent = "Chưa có";
    clearBtn.hidden = true;
  }
}

function syncTemplateAndColorUI() {
  const activeTpl = state.currentDoc.template || "standard";
  document.querySelectorAll("#template-picker .tpl-card").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tpl === activeTpl);
  });

  const activeColor = getEffectiveAccentColor(state.currentDoc).toUpperCase();
  document.querySelectorAll("#color-swatches .swatch").forEach((sw) => {
    sw.classList.toggle("active", sw.dataset.color.toUpperCase() === activeColor);
  });

  const hint = document.getElementById("color-pro-hint");
  if (isProActive()) {
    hint.textContent = "(Đã mở khóa Pro)";
    hint.style.color = "var(--accent)";
  } else {
    hint.textContent = "(Đổi màu tùy ý mở khóa với Pro)";
    hint.style.color = "var(--text-muted)";
  }
}

function renderCustomerQuickPick() {
  const sel = document.getElementById("customer-quick-pick");
  sel.innerHTML =
    '<option value="">-- Chọn nhanh từ danh bạ khách hàng --</option>' +
    state.customers
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}${c.phone ? " · " + escapeHtml(c.phone) : ""}</option>`)
      .join("");
}

function renderItemsEditor() {
  const list = document.getElementById("items-list");
  list.innerHTML = "";
  (state.currentDoc.items || []).forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "item-editor-row";
    row.dataset.index = String(idx);
    const lineTotal = Math.max(0, Number(item.qty) || 0) * Math.max(0, Number(item.price) || 0);
    row.innerHTML = `
      <div class="item-editor-top">
        <input type="text" data-field="name" value="${escapeHtml(item.name)}" placeholder="Mô tả hàng hóa / dịch vụ..." />
        <button type="button" class="btn btn-xs btn-danger-ghost" data-remove-item="${idx}" title="Xóa dòng">Xóa</button>
      </div>
      <div class="item-editor-bottom">
        <div>
          <span class="item-mini-label">Đơn vị</span>
          <input type="text" data-field="unit" value="${escapeHtml(item.unit)}" placeholder="Gói" />
        </div>
        <div>
          <span class="item-mini-label">Số lượng</span>
          <input type="number" data-field="qty" min="0" step="any" value="${escapeHtml(item.qty)}" />
        </div>
        <div>
          <span class="item-mini-label">Đơn giá (VNĐ)</span>
          <input type="number" data-field="price" min="0" step="1000" value="${escapeHtml(item.price)}" />
        </div>
        <div>
          <span class="item-mini-label">Thành tiền</span>
          <div class="item-line-total" data-line-total>${formatVnd(lineTotal)}</div>
        </div>
      </div>
    `;
    list.appendChild(row);
  });
}

/* ---------------- Live A4 Preview ---------------- */
function renderPreview() {
  const d = state.currentDoc;
  const totals = computeTotals(d);
  const paper = document.getElementById("invoice-paper");
  const pro = isProActive();
  const lockedTpl = isUsingLockedTemplate(d);
  const accent = getEffectiveAccentColor(d);

  paper.style.setProperty("--doc-accent", accent);
  paper.className = `tpl-${d.template || "standard"}`;

  const banner = document.getElementById("preview-pro-banner");
  banner.hidden = !lockedTpl;

  const docTypeLabel = DOC_TYPE_LABELS[d.type] || "Báo giá";
  const statusLabel = STATUS_LABELS[d.status] || "Bản nháp";
  const bankObj = findBankById(d.payment.bankId);
  const qrNote = sanitizeTransferNote(d.payment.note || d.number || docTypeLabel);
  const qrAmount = totals.balanceDue > 0 ? totals.balanceDue : totals.grandTotal;
  const hasBankAccount = Boolean(d.payment.bankId && d.payment.accountNo.trim());
  const qrUrl =
    d.payment.showQr && hasBankAccount
      ? buildVietQrUrl({
          bankId: d.payment.bankId,
          accountNo: d.payment.accountNo,
          accountName: d.payment.accountName,
          amount: qrAmount,
          addInfo: qrNote,
        })
      : "";

  const rowsHtml = (d.items || [])
    .filter((it) => it.name || Number(it.price) > 0 || Number(it.qty) > 0)
    .map((it, idx) => {
      const lineTotal = Math.max(0, Number(it.qty) || 0) * Math.max(0, Number(it.price) || 0);
      return `
        <tr>
          <td class="center mono">${idx + 1}</td>
          <td><div class="doc-item-name">${escapeHtml(it.name || "Chưa nhập tên hạng mục")}</div></td>
          <td class="center">${escapeHtml(it.unit || "-")}</td>
          <td class="center mono">${formatNumber(it.qty || 0)}</td>
          <td class="right mono">${formatNumber(it.price || 0)}</td>
          <td class="right mono"><strong>${formatNumber(lineTotal)}</strong></td>
        </tr>
      `;
    })
    .join("");

  const sellerMetaLines = [
    d.seller.address ? `Địa chỉ: ${escapeHtml(d.seller.address)}` : "",
    [d.seller.phone ? `ĐT/Zalo: ${escapeHtml(d.seller.phone)}` : "", d.seller.email ? `Email: ${escapeHtml(d.seller.email)}` : ""]
      .filter(Boolean)
      .join(" · "),
    d.seller.taxCode ? `MST: ${escapeHtml(d.seller.taxCode)}` : "",
  ]
    .filter(Boolean)
    .join("<br />");

  const customerMetaLines = [
    d.customer.address ? `Địa chỉ: ${escapeHtml(d.customer.address)}` : "",
    [d.customer.phone ? `ĐT/Zalo: ${escapeHtml(d.customer.phone)}` : "", d.customer.email ? `Email: ${escapeHtml(d.customer.email)}` : ""]
      .filter(Boolean)
      .join(" · "),
    d.customer.taxCode ? `MST: ${escapeHtml(d.customer.taxCode)}` : "",
  ]
    .filter(Boolean)
    .join("<br />");

  const qrBlockHtml = d.payment.showQr
    ? hasBankAccount
      ? `
        <div class="doc-qr-card">
          <img class="doc-qr-img" src="${escapeHtml(qrUrl)}" alt="Mã VietQR thanh toán" />
          <div class="doc-bank-info">
            <div class="doc-bank-title">Quét mã VietQR để thanh toán</div>
            <div>Ngân hàng: <strong>${escapeHtml(bankObj ? bankObj.shortName : d.payment.bankId)}</strong></div>
            <div>Số TK: <strong class="mono">${escapeHtml(d.payment.accountNo)}</strong></div>
            ${d.payment.accountName ? `<div>Chủ TK: <strong>${escapeHtml(d.payment.accountName.toUpperCase())}</strong></div>` : ""}
            <div>Số tiền: <strong class="mono">${formatVnd(qrAmount)}</strong></div>
            <div>Nội dung: <strong class="mono">${escapeHtml(qrNote)}</strong></div>
          </div>
        </div>
      `
      : `
        <div class="doc-qr-card" style="background:#f8fafc; border-style:dashed;">
          <div class="doc-bank-info">
            <div class="doc-bank-title">Thanh toán chuyển khoản (VietQR)</div>
            <div>Ngân hàng: <strong>${escapeHtml(bankObj ? bankObj.shortName : "Chưa chọn")}</strong></div>
            <div style="color:#64748b; margin-top:2px;">Nhập số tài khoản ở mục 6 bên trái để hiển thị mã VietQR quét tự động.</div>
          </div>
        </div>
      `
    : "";

  const effectiveFinalLabel = totals.deposit > 0 ? "Còn lại cần thanh toán" : "Tổng thanh toán";
  const effectiveFinalAmount = totals.deposit > 0 ? totals.balanceDue : totals.grandTotal;

  paper.innerHTML = `
    ${lockedTpl ? '<div class="doc-watermark">XEM TRƯỚC MẪU PRO</div>' : ""}

    <header class="doc-top-bar">
      <div class="doc-seller">
        ${d.seller.logoDataUrl ? `<img class="doc-logo" src="${d.seller.logoDataUrl}" alt="Logo" />` : ""}
        <div class="doc-seller-name">${escapeHtml(d.seller.name || "Tên đơn vị / Cá nhân của bạn")}</div>
        <div class="doc-seller-meta">${sellerMetaLines || "Bổ sung thông tin liên hệ ở mục 2 bên trái."}</div>
      </div>
      <div class="doc-heading-block">
        <h2 class="doc-type-title">${escapeHtml(docTypeLabel)}</h2>
        <div class="doc-meta-list">
          <div>Số: <span class="mono">${escapeHtml(d.number || "-")}</span></div>
          <div>Ngày lập: <span class="mono">${escapeHtml(formatDateVn(d.date) || "-")}</span></div>
          ${d.dueDate ? `<div>Hạn / Hiệu lực: <span class="mono">${escapeHtml(formatDateVn(d.dueDate))}</span></div>` : ""}
        </div>
        <span class="doc-status-pill status-${escapeHtml(d.status || "draft")}">${escapeHtml(statusLabel)}</span>
      </div>
    </header>

    <section class="doc-parties">
      <div>
        <div class="doc-label">Kính gửi khách hàng</div>
        <div class="doc-customer-name">${escapeHtml(d.customer.name || "Tên khách hàng")}</div>
        <div class="doc-customer-meta">${customerMetaLines || "Chưa nhập địa chỉ / liên hệ khách hàng"}</div>
      </div>
      <div class="doc-subject-box">
        <div class="doc-label">Nội dung / Dự án</div>
        <div class="doc-subject-text">${escapeHtml(d.subject || "Cung cấp sản phẩm & dịch vụ")}</div>
      </div>
    </section>

    <div class="doc-table-wrap">
      <table class="doc-table">
        <thead>
          <tr>
            <th>STT</th>
            <th>Hạng mục / Mô tả</th>
            <th class="center">ĐVT</th>
            <th class="center">SL</th>
            <th class="right">Đơn giá (₫)</th>
            <th class="right">Thành tiền (₫)</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="6" class="center" style="color:#94a3b8; padding:22px;">Chưa có hạng mục nào. Bấm "+ Thêm dòng" ở mục 4.</td></tr>'}
        </tbody>
      </table>
    </div>

    <section class="doc-lower-grid">
      <div>
        ${qrBlockHtml}
        ${
          d.notes
            ? `<div class="doc-notes-block"><div class="doc-label" style="margin-bottom:4px;">Ghi chú &amp; Điều khoản</div>${escapeHtml(d.notes)}</div>`
            : ""
        }
      </div>
      <div>
        <div class="doc-totals">
          <div class="doc-total-row">
            <span>Tạm tính</span>
            <span class="mono">${formatVnd(totals.subtotal)}</span>
          </div>
          ${
            totals.discount > 0
              ? `<div class="doc-total-row">
                  <span>Chiết khấu${d.discountType === "percent" ? ` (${d.discountValue}%)` : ""}</span>
                  <span class="mono">- ${formatVnd(totals.discount)}</span>
                </div>`
              : ""
          }
          ${
            totals.taxRate > 0
              ? `<div class="doc-total-row">
                  <span>Thuế GTGT (VAT ${totals.taxRate}%)</span>
                  <span class="mono">+ ${formatVnd(totals.tax)}</span>
                </div>`
              : ""
          }
          ${
            totals.deposit > 0
              ? `<div class="doc-total-row">
                  <span>Tổng cộng</span>
                  <span class="mono">${formatVnd(totals.grandTotal)}</span>
                </div>
                <div class="doc-total-row">
                  <span>Đã đặt cọc / trả trước</span>
                  <span class="mono">- ${formatVnd(totals.deposit)}</span>
                </div>`
              : ""
          }
          <div class="doc-grand-row">
            <span>${effectiveFinalLabel}</span>
            <span class="mono">${formatVnd(effectiveFinalAmount)}</span>
          </div>
        </div>
        <div class="doc-words">
          Bằng chữ: <strong>${escapeHtml(numberToVietnameseWords(effectiveFinalAmount))}</strong>
        </div>
      </div>
    </section>

    <section class="doc-signatures">
      <div class="doc-sig-box">
        <div class="doc-sig-title">Đại diện khách hàng</div>
        <div class="doc-sig-hint">(Ký &amp; ghi rõ họ tên)</div>
        <div class="doc-sig-img-wrap"></div>
        <div class="doc-sig-name">${escapeHtml(d.customer.name || "")}</div>
      </div>
      <div class="doc-sig-box">
        <div class="doc-sig-title">Người lập chứng từ</div>
        <div class="doc-sig-hint">(Ký &amp; ghi rõ họ tên)</div>
        <div class="doc-sig-img-wrap">
          ${d.seller.sigDataUrl ? `<img src="${d.seller.sigDataUrl}" alt="Chữ ký" />` : ""}
        </div>
        <div class="doc-sig-name">${escapeHtml(d.seller.signer || d.seller.name || "")}</div>
      </div>
    </section>

    <footer class="doc-footer">
      <span>Chứng từ nội bộ — không thay thế Hóa đơn điện tử (NĐ 123/2020/NĐ-CP)</span>
      ${pro ? "" : "<span>Tạo miễn phí tại BáoGiáPro</span>"}
    </footer>
  `;

  updatePreviewScale();
}

function updatePreviewScale() {
  const stage = document.getElementById("preview-stage");
  const scaler = document.getElementById("paper-scaler");
  const paper = document.getElementById("invoice-paper");
  if (!stage || !scaler || !paper) return;

  const isMobile = window.innerWidth <= 820;
  const padX = isMobile ? 20 : 36;
  const padY = isMobile ? 12 : 18;
  const availWidth = Math.max(200, stage.clientWidth - padX);
  const paperWidth = 794;
  const scale = availWidth < paperWidth ? Math.max(0.32, availWidth / paperWidth) : 1;

  scaler.style.transform = `translateX(-50%) scale(${scale})`;
  const naturalHeight = paper.scrollHeight || 1080;
  stage.style.height = `${Math.ceil(naturalHeight * scale) + padY * 2}px`;
}

/* ---------------- Save / Load / Export ---------------- */
function saveCurrentDoc() {
  const doc = structuredClone(state.currentDoc);
  const existingIdx = doc.id ? state.documents.findIndex((x) => x.id === doc.id) : -1;

  if (existingIdx === -1 && !isProActive() && state.documents.length >= FREE_DOC_LIMIT) {
    showToast(`Gói Miễn phí lưu tối đa ${FREE_DOC_LIMIT} chứng từ. Nâng cấp Pro để lưu không giới hạn!`, "error");
    openProModal();
    return;
  }

  const nowIso = new Date().toISOString();
  if (existingIdx >= 0) {
    doc.updatedAt = nowIso;
    state.documents[existingIdx] = doc;
  } else {
    doc.id = uid("doc");
    doc.createdAt = nowIso;
    doc.updatedAt = nowIso;
    state.currentDoc.id = doc.id;
    state.documents.unshift(doc);
  }

  // Remember bank settings as default for next doc
  state.defaultPayment = { ...doc.payment, note: "" };
  persistState();
  updateHistoryBadge();
  renderHistory();
  showToast(`Đã lưu chứng từ ${doc.number || ""}!`, "success");
}

function handleExportPdf() {
  if (isUsingLockedTemplate(state.currentDoc)) {
    showToast("Mẫu này thuộc gói Pro. Hãy mở khóa Pro hoặc chọn mẫu Chuẩn Cơ Bản để xuất PDF sạch.", "error");
    openProModal();
    return;
  }
  window.print();
}

async function handleExportPng() {
  if (isUsingLockedTemplate(state.currentDoc)) {
    showToast("Mẫu này thuộc gói Pro. Hãy mở khóa Pro hoặc chọn mẫu Chuẩn Cơ Bản để tải ảnh PNG sạch.", "error");
    openProModal();
    return;
  }
  if (typeof window.html2canvas !== "function") {
    showToast("Thư viện xuất ảnh chưa tải được. Vui lòng dùng nút Xuất PDF / In A4.", "error");
    return;
  }

  const paper = document.getElementById("invoice-paper");
  const scaler = document.getElementById("paper-scaler");
  const prevTransform = scaler.style.transform;
  const prevHeight = scaler.style.height;

  const btn = document.getElementById("btn-export-png");
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Đang tạo ảnh...";

  try {
    // Capture at true 794px width for crisp Zalo image
    scaler.style.position = "static";
    scaler.style.transform = "none";
    await new Promise((r) => setTimeout(r, 120));

    const canvas = await window.html2canvas(paper, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#ffffff",
      logging: false,
    });

    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    const safeName = (state.currentDoc.number || "BaoGiaPro").replace(/[^a-zA-Z0-9_-]/g, "_");
    link.download = `${safeName}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast("Đã tải ảnh PNG sắc nét (sẵn sàng gửi qua Zalo)!", "success");
  } catch {
    showToast("Trình duyệt chặn xuất ảnh do mã VietQR từ ngân hàng. Vui lòng bấm Xuất PDF / In A4 để giữ nguyên mã QR sắc nét!", "error");
  } finally {
    scaler.style.position = "";
    scaler.style.transform = prevTransform;
    scaler.style.height = prevHeight;
    updatePreviewScale();
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

/* ---------------- History & Revenue View ---------------- */
function updateHistoryBadge() {
  document.getElementById("nav-history-count").textContent = String(state.documents.length);
}

function renderHistory() {
  const search = (document.getElementById("history-search").value || "").trim().toLowerCase();
  const statusFilter = document.getElementById("history-status-filter").value;

  let paidTotal = 0;
  let paidCount = 0;
  let pendingTotal = 0;
  let pendingCount = 0;

  state.documents.forEach((doc) => {
    const t = computeTotals(doc);
    if (doc.status === "paid") {
      paidTotal += t.grandTotal;
      paidCount += 1;
    } else if (doc.status === "sent") {
      pendingTotal += t.balanceDue > 0 ? t.balanceDue : t.grandTotal;
      pendingCount += 1;
    }
  });

  document.getElementById("metric-total-count").textContent = String(state.documents.length);
  document.getElementById("metric-limit-note").textContent = isProActive()
    ? "Gói Pro: Không giới hạn lưu trữ"
    : `Gói Miễn phí: ${state.documents.length} / ${FREE_DOC_LIMIT} chứng từ`;
  document.getElementById("metric-paid-total").textContent = formatVnd(paidTotal);
  document.getElementById("metric-paid-count").textContent = `${paidCount} chứng từ hoàn tất`;
  document.getElementById("metric-pending-total").textContent = formatVnd(pendingTotal);
  document.getElementById("metric-pending-count").textContent = `${pendingCount} chứng từ chờ thanh toán`;

  const filtered = state.documents.filter((doc) => {
    const matchStatus = statusFilter === "all" || doc.status === statusFilter;
    const matchText =
      !search ||
      (doc.number || "").toLowerCase().includes(search) ||
      (doc.customer?.name || "").toLowerCase().includes(search) ||
      (doc.subject || "").toLowerCase().includes(search);
    return matchStatus && matchText;
  });

  const tbody = document.getElementById("history-tbody");
  if (filtered.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="7"><div class="empty-state">Chưa có chứng từ phù hợp. Hãy bấm "Lưu chứng từ" ở trình tạo để theo dõi doanh thu tại đây.</div></td></tr>';
    return;
  }

  tbody.innerHTML = filtered
    .map((doc) => {
      const t = computeTotals(doc);
      return `
        <tr>
          <td class="mono"><strong>${escapeHtml(doc.number || "-")}</strong></td>
          <td>${escapeHtml(DOC_TYPE_LABELS[doc.type] || doc.type)}</td>
          <td>
            <div style="font-weight:600;">${escapeHtml(doc.customer?.name || "Khách lẻ")}</div>
            ${doc.subject ? `<div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(doc.subject)}</div>` : ""}
          </td>
          <td class="mono">${escapeHtml(formatDateVn(doc.date))}</td>
          <td style="text-align:right;" class="mono"><strong>${formatVnd(t.grandTotal)}</strong></td>
          <td>
            <button type="button" class="doc-status-pill status-${escapeHtml(doc.status)}" style="margin:0; border:0; cursor:pointer;" data-toggle-doc-status="${escapeHtml(doc.id)}" title="Bấm để chuyển trạng thái">
              ${escapeHtml(STATUS_LABELS[doc.status] || doc.status)}
            </button>
          </td>
          <td style="text-align:right; white-space:nowrap;">
            <button type="button" class="btn btn-xs" data-edit-doc="${escapeHtml(doc.id)}">Sửa</button>
            <button type="button" class="btn btn-xs" data-dup-doc="${escapeHtml(doc.id)}">Nhân bản</button>
            <button type="button" class="btn btn-xs btn-danger-ghost" data-del-doc="${escapeHtml(doc.id)}">Xóa</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

/* ---------------- Catalog View ---------------- */
function renderCatalog() {
  const cBody = document.getElementById("customers-tbody");
  if (state.customers.length === 0) {
    cBody.innerHTML = '<tr><td colspan="3"><div class="empty-state">Chưa có khách hàng nào.</div></td></tr>';
  } else {
    cBody.innerHTML = state.customers
      .map(
        (c) => `
          <tr>
            <td>
              <div style="font-weight:600;">${escapeHtml(c.name)}</div>
              ${c.address ? `<div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(c.address)}</div>` : ""}
            </td>
            <td style="font-size:0.82rem;">
              ${escapeHtml(c.phone || "")}${c.phone && c.email ? "<br />" : ""}${escapeHtml(c.email || "")}
            </td>
            <td style="text-align:right; white-space:nowrap;">
              <button type="button" class="btn btn-xs btn-soft" data-use-customer="${escapeHtml(c.id)}">Dùng</button>
              <button type="button" class="btn btn-xs btn-danger-ghost" data-del-customer="${escapeHtml(c.id)}">Xóa</button>
            </td>
          </tr>
        `
      )
      .join("");
  }

  const pBody = document.getElementById("products-tbody");
  if (state.products.length === 0) {
    pBody.innerHTML = '<tr><td colspan="3"><div class="empty-state">Chưa có sản phẩm / dịch vụ nào.</div></td></tr>';
  } else {
    pBody.innerHTML = state.products
      .map(
        (p) => `
          <tr>
            <td>
              <div style="font-weight:600;">${escapeHtml(p.name)}</div>
              <div style="font-size:0.78rem; color:var(--text-muted);">ĐVT: ${escapeHtml(p.unit || "Gói")}</div>
            </td>
            <td style="text-align:right; white-space:nowrap;" class="mono"><strong>${formatVnd(p.price || 0)}</strong></td>
            <td style="text-align:right; white-space:nowrap;">
              <button type="button" class="btn btn-xs btn-soft" data-use-product="${escapeHtml(p.id)}">Chèn</button>
              <button type="button" class="btn btn-xs btn-danger-ghost" data-del-product="${escapeHtml(p.id)}">Xóa</button>
            </td>
          </tr>
        `
      )
      .join("");
  }
}

/* ---------------- View Switching ---------------- */
function switchView(viewName) {
  document.querySelectorAll(".nav-tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.view === viewName);
  });
  document.querySelectorAll(".view-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `view-${viewName}`);
  });
  if (viewName === "history") renderHistory();
  if (viewName === "catalog") renderCatalog();
  if (viewName === "editor") updatePreviewScale();
  document.getElementById("btn-mobile-preview").style.display = viewName === "editor" ? "" : "none";
}

/* ---------------- Pro Upgrade & License Modal ---------------- */
function updateProUI() {
  const saved = getSavedLicense();
  const proBtn = document.getElementById("btn-open-pro");
  const label = document.getElementById("pro-btn-label");
  const activeSection = document.getElementById("pro-active-section");
  const upgradeGrid = document.getElementById("pro-upgrade-grid");

  if (saved) {
    proBtn.classList.add("is-pro");
    label.textContent = "Đã kích hoạt Pro";
    activeSection.hidden = false;
    upgradeGrid.style.display = "none";
    document.getElementById("active-buyer-name").textContent = saved.payload.buyer || "Khách hàng Pro";
    document.getElementById("active-order-id").textContent = saved.payload.id || "-";
    document.getElementById("active-issued-date").textContent = formatDateVn(saved.payload.iat) || saved.payload.iat || "-";
  } else {
    proBtn.classList.remove("is-pro");
    label.textContent = "Nâng cấp Pro — 99K";
    activeSection.hidden = true;
    upgradeGrid.style.display = "";
  }

  renderProPaymentBox();
  syncTemplateAndColorUI();
  renderPreview();
  renderHistory();
}

function renderProPaymentBox() {
  const box = document.getElementById("pro-payment-box");
  const cfg = OWNER_PAYMENT_CONFIG;
  const price = Number(cfg.proPriceVnd) || 99000;
  const hasOwnerBank = Boolean(cfg.bankId && cfg.accountNo);

  if (hasOwnerBank) {
    const bankObj = findBankById(cfg.bankId);
    const qrUrl = buildVietQrUrl({
      bankId: cfg.bankId,
      accountNo: cfg.accountNo,
      accountName: cfg.accountName,
      amount: price,
      addInfo: currentOrderCode,
    });
    box.innerHTML = `
      <div style="font-weight:700; font-size:0.9rem; margin-bottom:2px;">Quét VietQR thanh toán</div>
      <img class="pay-qr-img" src="${escapeHtml(qrUrl)}" alt="Mã VietQR nâng cấp BáoGiáPro" />
      <div class="pay-detail-row">
        <span>Ngân hàng</span>
        <strong>${escapeHtml(bankObj ? bankObj.shortName : cfg.bankId)}</strong>
      </div>
      <div class="pay-detail-row">
        <span>Số TK</span>
        <span style="display:flex; align-items:center; gap:6px;">
          <strong class="mono">${escapeHtml(cfg.accountNo)}</strong>
          <button type="button" class="btn btn-xs" data-copy="${escapeHtml(cfg.accountNo)}">Copy</button>
        </span>
      </div>
      ${
        cfg.accountName
          ? `<div class="pay-detail-row"><span>Chủ TK</span><strong>${escapeHtml(cfg.accountName)}</strong></div>`
          : ""
      }
      <div class="pay-detail-row">
        <span>Số tiền</span>
        <strong class="mono">${formatVnd(price)}</strong>
      </div>
      <div class="pay-detail-row">
        <span>Nội dung CK</span>
        <span style="display:flex; align-items:center; gap:6px;">
          <strong class="mono">${escapeHtml(currentOrderCode)}</strong>
          <button type="button" class="btn btn-xs" data-copy="${escapeHtml(currentOrderCode)}">Copy</button>
        </span>
      </div>
      ${
        cfg.zaloPhone || cfg.supportEmail
          ? `<div style="margin-top:10px; padding-top:8px; border-top:1px dashed var(--border-strong); font-size:0.81rem; text-align:left; line-height:1.55;">
              <div style="font-weight:600; margin-bottom:2px;">Gửi biên lai để nhận mã kích hoạt Pro:</div>
              ${
                cfg.zaloPhone
                  ? `<a class="btn btn-sm btn-primary" style="width:100%; margin:6px 0 8px; text-decoration:none;" href="https://zalo.me/${encodeURIComponent(cfg.zaloPhone.replace(/\D/g, ""))}" target="_blank" rel="noopener">Mở Zalo gửi biên lai (${escapeHtml(cfg.zaloPhone)})</a>`
                  : ""
              }
              ${
                cfg.supportEmail
                  ? `<div style="display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap; margin-top:2px;">
                      <span>Email: <a href="mailto:${escapeHtml(cfg.supportEmail)}?subject=${encodeURIComponent("Kich hoat BaoGiaPro - " + currentOrderCode)}"><strong>${escapeHtml(cfg.supportEmail)}</strong></a></span>
                      <button type="button" class="btn btn-xs" data-copy="${escapeHtml(cfg.supportEmail)}">Copy</button>
                    </div>`
                  : ""
              }
            </div>`
          : ""
      }
    `;
  } else {
    box.innerHTML = `
      <div class="pay-setup-box">
        <strong>Cổng thanh toán VietQR sẵn sàng kích hoạt</strong>
        <p style="margin:6px 0 8px; line-height:1.5;">
          Để nhận mã nâng cấp <strong>${formatVnd(price)}</strong> với mã nội dung <strong class="mono">${escapeHtml(currentOrderCode)}</strong>, vui lòng liên hệ hỗ trợ:
        </p>
        ${cfg.zaloPhone ? `<div>Zalo: <strong class="mono">${escapeHtml(cfg.zaloPhone)}</strong></div>` : ""}
        ${cfg.supportEmail ? `<div>Email: <strong>${escapeHtml(cfg.supportEmail)}</strong></div>` : ""}
        <details>
          <summary>Ghi chú cho chủ sở hữu (60 giây cài đặt)</summary>
          <p style="margin:6px 0 0; line-height:1.45;">
            Mở file <code>config.js</code> trong repo GitHub <code>baogiapro</code>, điền <code>bankId</code>, <code>accountNo</code>, <code>accountName</code> và <code>zaloPhone</code> rồi bấm Commit. Mã VietQR thu tiền trực tiếp vào tài khoản của bạn sẽ tự động hiển thị tại đây.
          </p>
        </details>
      </div>
    `;
  }
}

function openProModal() {
  document.getElementById("license-error").hidden = true;
  renderProPaymentBox();
  document.getElementById("modal-pro").classList.add("open");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("open");
}

async function handleActivateLicense() {
  const input = document.getElementById("license-key-input");
  const errEl = document.getElementById("license-error");
  errEl.hidden = true;

  const btn = document.getElementById("btn-activate-license");
  btn.disabled = true;
  btn.textContent = "Đang xác minh...";

  try {
    const result = await verifyLicenseKey(input.value);
    if (!result.valid) {
      errEl.textContent = result.error || "Mã kích hoạt không hợp lệ.";
      errEl.hidden = false;
      return;
    }
    saveLicense(result.key, result.payload);
    input.value = "";
    updateProUI();
    showToast(`Kích hoạt BáoGiáPro thành công cho ${result.payload.buyer || "bạn"}!`, "success");
  } finally {
    btn.disabled = false;
    btn.textContent = "Kích hoạt Pro";
  }
}

/* ---------------- Bind Events ---------------- */
function bindEvents() {
  // Navigation tabs
  document.querySelectorAll(".nav-tab").forEach((tab) => {
    tab.addEventListener("click", () => switchView(tab.dataset.view));
  });

  // Accordion sections
  document.querySelectorAll("[data-toggle-section]").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.closest(".section-card").classList.toggle("collapsed");
    });
  });

  // Basic doc fields
  const bindField = (id, setter) => {
    const el = document.getElementById(id);
    const handler = () => {
      setter(el.type === "checkbox" ? el.checked : el.value);
      persistState();
      renderPreview();
    };
    el.addEventListener("input", handler);
    el.addEventListener("change", handler);
  };

  bindField("doc-type", (v) => {
    state.currentDoc.type = v;
  });
  bindField("doc-number", (v) => (state.currentDoc.number = v));
  bindField("doc-date", (v) => (state.currentDoc.date = v));
  bindField("doc-due-date", (v) => (state.currentDoc.dueDate = v));
  bindField("doc-status", (v) => (state.currentDoc.status = v));
  bindField("doc-subject", (v) => (state.currentDoc.subject = v));

  bindField("seller-name", (v) => (state.currentDoc.seller.name = v));
  bindField("seller-phone", (v) => (state.currentDoc.seller.phone = v));
  bindField("seller-email", (v) => (state.currentDoc.seller.email = v));
  bindField("seller-address", (v) => (state.currentDoc.seller.address = v));
  bindField("seller-tax", (v) => (state.currentDoc.seller.taxCode = v));
  bindField("seller-signer", (v) => (state.currentDoc.seller.signer = v));

  bindField("customer-name", (v) => (state.currentDoc.customer.name = v));
  bindField("customer-phone", (v) => (state.currentDoc.customer.phone = v));
  bindField("customer-email", (v) => (state.currentDoc.customer.email = v));
  bindField("customer-address", (v) => (state.currentDoc.customer.address = v));
  bindField("customer-tax", (v) => (state.currentDoc.customer.taxCode = v));

  bindField("discount-type", (v) => (state.currentDoc.discountType = v));
  bindField("discount-value", (v) => (state.currentDoc.discountValue = Number(v) || 0));
  bindField("tax-rate", (v) => (state.currentDoc.taxRate = Number(v) || 0));
  bindField("deposit-paid", (v) => (state.currentDoc.depositPaid = Number(v) || 0));
  bindField("doc-notes", (v) => (state.currentDoc.notes = v));

  bindField("show-qr", (v) => (state.currentDoc.payment.showQr = v));
  bindField("bank-id", (v) => {
    state.currentDoc.payment.bankId = v;
    state.defaultPayment.bankId = v;
  });
  bindField("bank-account", (v) => {
    state.currentDoc.payment.accountNo = v;
    state.defaultPayment.accountNo = v;
  });
  bindField("bank-account-name", (v) => {
    state.currentDoc.payment.accountName = v;
    state.defaultPayment.accountName = v;
  });
  bindField("bank-note", (v) => (state.currentDoc.payment.note = v));

  // Template selector
  document.getElementById("template-picker").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tpl]");
    if (!btn) return;
    state.currentDoc.template = btn.dataset.tpl;
    persistState();
    syncTemplateAndColorUI();
    renderPreview();
  });

  // Color swatches
  document.getElementById("color-swatches").addEventListener("click", (e) => {
    const sw = e.target.closest("[data-color]");
    if (!sw) return;
    if (!isProActive() && sw.dataset.color.toUpperCase() !== "#0F766E") {
      showToast("Tùy chỉnh màu nhấn thương hiệu là tính năng Pro.", "info");
      openProModal();
      return;
    }
    state.currentDoc.accentColor = sw.dataset.color;
    persistState();
    syncTemplateAndColorUI();
    renderPreview();
  });

  // Save seller default
  document.getElementById("btn-save-seller").addEventListener("click", () => {
    state.defaultSeller = { ...state.currentDoc.seller };
    persistState();
    showToast("Đã lưu thông tin bên bán làm mặc định!", "success");
  });

  // Logo & Signature uploads
  document.getElementById("input-logo").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 320, 140);
      state.currentDoc.seller.logoDataUrl = dataUrl;
      state.defaultSeller.logoDataUrl = dataUrl;
      persistState();
      renderImageUploadPreview("logo-preview-box", "btn-clear-logo", dataUrl);
      renderPreview();
      showToast("Đã thêm logo thương hiệu!", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      e.target.value = "";
    }
  });
  document.getElementById("btn-clear-logo").addEventListener("click", () => {
    state.currentDoc.seller.logoDataUrl = "";
    state.defaultSeller.logoDataUrl = "";
    persistState();
    renderImageUploadPreview("logo-preview-box", "btn-clear-logo", "");
    renderPreview();
  });

  document.getElementById("input-sig").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 320, 140);
      state.currentDoc.seller.sigDataUrl = dataUrl;
      state.defaultSeller.sigDataUrl = dataUrl;
      persistState();
      renderImageUploadPreview("sig-preview-box", "btn-clear-sig", dataUrl);
      renderPreview();
      showToast("Đã thêm chữ ký ảnh!", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      e.target.value = "";
    }
  });
  document.getElementById("btn-clear-sig").addEventListener("click", () => {
    state.currentDoc.seller.sigDataUrl = "";
    state.defaultSeller.sigDataUrl = "";
    persistState();
    renderImageUploadPreview("sig-preview-box", "btn-clear-sig", "");
    renderPreview();
  });

  // Customer quick pick & save
  document.getElementById("customer-quick-pick").addEventListener("change", (e) => {
    const c = state.customers.find((x) => x.id === e.target.value);
    if (!c) return;
    state.currentDoc.customer = {
      name: c.name || "",
      phone: c.phone || "",
      email: c.email || "",
      address: c.address || "",
      taxCode: c.taxCode || "",
    };
    persistState();
    syncFormFromDoc();
    showToast(`Đã chọn khách hàng: ${c.name}`, "success");
  });

  document.getElementById("btn-save-customer").addEventListener("click", () => {
    const cu = state.currentDoc.customer;
    if (!cu.name || !cu.name.trim()) {
      showToast("Vui lòng nhập tên khách hàng trước khi lưu vào danh bạ.", "error");
      return;
    }
    state.customers.unshift({
      id: uid("cu"),
      name: cu.name.trim(),
      phone: (cu.phone || "").trim(),
      email: (cu.email || "").trim(),
      address: (cu.address || "").trim(),
      taxCode: (cu.taxCode || "").trim(),
    });
    persistState();
    renderCustomerQuickPick();
    showToast("Đã lưu khách hàng vào danh bạ!", "success");
  });

  // Line items editor
  const itemsList = document.getElementById("items-list");
  itemsList.addEventListener("input", (e) => {
    const row = e.target.closest(".item-editor-row");
    if (!row) return;
    const idx = Number(row.dataset.index);
    const field = e.target.dataset.field;
    if (!field || !state.currentDoc.items[idx]) return;

    const val = field === "qty" || field === "price" ? Number(e.target.value) || 0 : e.target.value;
    state.currentDoc.items[idx][field] = val;

    const lineTotal =
      Math.max(0, Number(state.currentDoc.items[idx].qty) || 0) *
      Math.max(0, Number(state.currentDoc.items[idx].price) || 0);
    const totalEl = row.querySelector("[data-line-total]");
    if (totalEl) totalEl.textContent = formatVnd(lineTotal);

    persistState();
    renderPreview();
  });

  itemsList.addEventListener("click", (e) => {
    const delBtn = e.target.closest("[data-remove-item]");
    if (!delBtn) return;
    const idx = Number(delBtn.dataset.removeItem);
    state.currentDoc.items.splice(idx, 1);
    if (state.currentDoc.items.length === 0) {
      state.currentDoc.items.push({ id: uid("it"), name: "", unit: "Gói", qty: 1, price: 0 });
    }
    persistState();
    renderItemsEditor();
    renderPreview();
  });

  document.getElementById("btn-add-item").addEventListener("click", () => {
    state.currentDoc.items.push({ id: uid("it"), name: "", unit: "Gói", qty: 1, price: 0 });
    persistState();
    renderItemsEditor();
    renderPreview();
    const lastInput = itemsList.querySelector(".item-editor-row:last-child input[data-field='name']");
    if (lastInput) lastInput.focus();
  });

  // Product picker modal
  document.getElementById("btn-open-product-picker").addEventListener("click", () => {
    const pickerList = document.getElementById("product-picker-list");
    if (state.products.length === 0) {
      pickerList.innerHTML =
        '<div class="empty-state">Kho sản phẩm đang trống. Hãy thêm ở tab "Khách hàng & Sản phẩm".</div>';
    } else {
      pickerList.innerHTML = state.products
        .map(
          (p) => `
            <div class="picker-row">
              <div>
                <div style="font-weight:600; font-size:0.9rem;">${escapeHtml(p.name)}</div>
                <div class="mono" style="font-size:0.8rem; color:var(--text-muted);">${formatVnd(p.price)} / ${escapeHtml(p.unit || "Gói")}</div>
              </div>
              <button type="button" class="btn btn-xs btn-primary" data-pick-product="${escapeHtml(p.id)}">Chèn</button>
            </div>
          `
        )
        .join("");
    }
    document.getElementById("modal-products").classList.add("open");
  });

  document.getElementById("product-picker-list").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-pick-product]");
    if (!btn) return;
    const p = state.products.find((x) => x.id === btn.dataset.pickProduct);
    if (!p) return;
    state.currentDoc.items.push({
      id: uid("it"),
      name: p.name,
      unit: p.unit || "Gói",
      qty: 1,
      price: Number(p.price) || 0,
    });
    persistState();
    renderItemsEditor();
    renderPreview();
    closeModal("modal-products");
    showToast(`Đã chèn: ${p.name}`, "success");
  });

  // Toolbar actions
  document.getElementById("btn-save-doc").addEventListener("click", saveCurrentDoc);
  document.getElementById("btn-export-pdf").addEventListener("click", handleExportPdf);
  document.getElementById("btn-export-png").addEventListener("click", handleExportPng);
  document.getElementById("btn-copy-zalo").addEventListener("click", handleCopyZaloSummary);
  document.getElementById("btn-new-doc").addEventListener("click", () => {
    state.currentDoc = createEmptyDoc(state.defaultSeller);
    persistState();
    syncFormFromDoc();
    showToast("Đã tạo chứng từ trắng mới!", "info");
  });
  document.getElementById("preset-select").addEventListener("change", (e) => {
    const key = e.target.value;
    if (!key) return;
    state.currentDoc = createPresetDoc(key, state.defaultSeller);
    persistState();
    syncFormFromDoc();
    const label = e.target.options[e.target.selectedIndex]?.text || "mẫu";
    showToast(`Đã nạp mẫu: ${label}`, "success");
    e.target.value = "";
  });

  // Mobile floating preview button
  document.getElementById("btn-mobile-preview").addEventListener("click", () => {
    document.getElementById("preview-anchor").scrollIntoView({ behavior: "smooth" });
  });

  // History filters & actions
  document.getElementById("history-search").addEventListener("input", renderHistory);
  document.getElementById("history-status-filter").addEventListener("change", renderHistory);

  document.getElementById("history-tbody").addEventListener("click", (e) => {
    const toggleBtn = e.target.closest("[data-toggle-doc-status]");
    if (toggleBtn) {
      const doc = state.documents.find((x) => x.id === toggleBtn.dataset.toggleDocStatus);
      if (!doc) return;
      const order = ["draft", "sent", "paid"];
      doc.status = order[(order.indexOf(doc.status) + 1) % order.length];
      persistState();
      renderHistory();
      showToast(`Đã đổi trạng thái thành: ${STATUS_LABELS[doc.status]}`, "success");
      return;
    }

    const editBtn = e.target.closest("[data-edit-doc]");
    if (editBtn) {
      const doc = state.documents.find((x) => x.id === editBtn.dataset.editDoc);
      if (!doc) return;
      state.currentDoc = structuredClone(doc);
      persistState();
      syncFormFromDoc();
      switchView("editor");
      showToast(`Đang chỉnh sửa ${doc.number}`, "info");
      return;
    }

    const dupBtn = e.target.closest("[data-dup-doc]");
    if (dupBtn) {
      const doc = state.documents.find((x) => x.id === dupBtn.dataset.dupDoc);
      if (!doc) return;
      const copy = structuredClone(doc);
      copy.id = null;
      copy.number = generateDocNumber(copy.type);
      copy.date = todayIso();
      copy.status = "draft";
      state.currentDoc = copy;
      persistState();
      syncFormFromDoc();
      switchView("editor");
      showToast(`Đã nhân bản thành ${copy.number}`, "success");
      return;
    }

    const delBtn = e.target.closest("[data-del-doc]");
    if (delBtn) {
      const id = delBtn.dataset.delDoc;
      state.documents = state.documents.filter((x) => x.id !== id);
      if (state.currentDoc.id === id) state.currentDoc.id = null;
      persistState();
      updateHistoryBadge();
      renderHistory();
      showToast("Đã xóa chứng từ.", "info");
    }
  });

  // Export CSV & Backup/Restore JSON (Pro)
  document.getElementById("btn-export-csv").addEventListener("click", () => {
    if (!isProActive()) {
      showToast("Xuất bảng doanh thu CSV Excel là tính năng Pro.", "info");
      openProModal();
      return;
    }
    const headers = ["Số chứng từ", "Loại", "Khách hàng", "SĐT", "Ngày lập", "Trạng thái", "Tạm tính", "Chiết khấu", "VAT", "Tổng cộng", "Đã cọc", "Còn lại"];
    const rows = state.documents.map((doc) => {
      const t = computeTotals(doc);
      return [
        doc.number,
        DOC_TYPE_LABELS[doc.type] || doc.type,
        doc.customer?.name || "",
        doc.customer?.phone || "",
        formatDateVn(doc.date),
        STATUS_LABELS[doc.status] || doc.status,
        t.subtotal,
        t.discount,
        t.tax,
        t.grandTotal,
        t.deposit,
        t.balanceDue,
      ];
    });
    exportCsv(`BaoGiaPro_DoanhThu_${todayIso()}.csv`, headers, rows);
    showToast("Đã tải file CSV chuẩn Excel tiếng Việt!", "success");
  });

  document.getElementById("btn-backup-json").addEventListener("click", () => {
    if (!isProActive()) {
      showToast("Sao lưu dữ liệu JSON là tính năng Pro.", "info");
      openProModal();
      return;
    }
    downloadJson(`BaoGiaPro_Backup_${todayIso()}.json`, state);
    showToast("Đã tải file sao lưu JSON!", "success");
  });

  document.getElementById("input-restore-json").addEventListener("change", (e) => {
    if (!isProActive()) {
      e.target.value = "";
      showToast("Khôi phục dữ liệu JSON là tính năng Pro.", "info");
      openProModal();
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.documents)) {
          throw new Error("Định dạng file không đúng.");
        }
        state = {
          ...createDefaultState(),
          ...parsed,
        };
        persistState();
        updateHistoryBadge();
        syncFormFromDoc();
        renderHistory();
        renderCatalog();
        showToast("Đã khôi phục dữ liệu thành công!", "success");
      } catch {
        showToast("File JSON không hợp lệ hoặc bị hỏng.", "error");
      } finally {
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  });

  // Catalog CRUD
  document.getElementById("form-add-customer").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("cat-cust-name").value.trim();
    if (!name) return;
    state.customers.unshift({
      id: uid("cu"),
      name,
      phone: document.getElementById("cat-cust-phone").value.trim(),
      email: document.getElementById("cat-cust-email").value.trim(),
      address: document.getElementById("cat-cust-address").value.trim(),
      taxCode: document.getElementById("cat-cust-tax").value.trim(),
    });
    e.target.reset();
    persistState();
    renderCatalog();
    renderCustomerQuickPick();
    showToast("Đã thêm khách hàng mới!", "success");
  });

  document.getElementById("customers-tbody").addEventListener("click", (e) => {
    const useBtn = e.target.closest("[data-use-customer]");
    if (useBtn) {
      const c = state.customers.find((x) => x.id === useBtn.dataset.useCustomer);
      if (!c) return;
      state.currentDoc.customer = {
        name: c.name,
        phone: c.phone || "",
        email: c.email || "",
        address: c.address || "",
        taxCode: c.taxCode || "",
      };
      persistState();
      syncFormFromDoc();
      switchView("editor");
      showToast(`Đã điền thông tin khách: ${c.name}`, "success");
      return;
    }
    const delBtn = e.target.closest("[data-del-customer]");
    if (delBtn) {
      state.customers = state.customers.filter((x) => x.id !== delBtn.dataset.delCustomer);
      persistState();
      renderCatalog();
      renderCustomerQuickPick();
      showToast("Đã xóa khách hàng.", "info");
    }
  });

  document.getElementById("form-add-product").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("cat-prod-name").value.trim();
    if (!name) return;
    state.products.unshift({
      id: uid("pr"),
      name,
      unit: document.getElementById("cat-prod-unit").value.trim() || "Gói",
      price: Number(document.getElementById("cat-prod-price").value) || 0,
    });
    e.target.reset();
    document.getElementById("cat-prod-unit").value = "Gói";
    persistState();
    renderCatalog();
    showToast("Đã thêm sản phẩm / dịch vụ mới!", "success");
  });

  document.getElementById("products-tbody").addEventListener("click", (e) => {
    const useBtn = e.target.closest("[data-use-product]");
    if (useBtn) {
      const p = state.products.find((x) => x.id === useBtn.dataset.useProduct);
      if (!p) return;
      state.currentDoc.items.push({
        id: uid("it"),
        name: p.name,
        unit: p.unit || "Gói",
        qty: 1,
        price: Number(p.price) || 0,
      });
      persistState();
      renderItemsEditor();
      renderPreview();
      switchView("editor");
      showToast(`Đã chèn: ${p.name}`, "success");
      return;
    }
    const delBtn = e.target.closest("[data-del-product]");
    if (delBtn) {
      state.products = state.products.filter((x) => x.id !== delBtn.dataset.delProduct);
      persistState();
      renderCatalog();
      showToast("Đã xóa sản phẩm / dịch vụ.", "info");
    }
  });

  // Pro modal triggers
  document.getElementById("btn-open-pro").addEventListener("click", openProModal);
  document.getElementById("btn-banner-upgrade").addEventListener("click", openProModal);
  document.getElementById("btn-pricing-upgrade").addEventListener("click", openProModal);
  document.getElementById("btn-scroll-editor").addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  document.getElementById("btn-activate-license").addEventListener("click", handleActivateLicense);
  document.getElementById("license-key-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleActivateLicense();
    }
  });
  document.getElementById("btn-remove-license").addEventListener("click", () => {
    clearLicense();
    updateProUI();
    showToast("Đã gỡ mã kích hoạt khỏi trình duyệt này.", "info");
  });

  // Copy buttons inside modal
  document.getElementById("pro-payment-box").addEventListener("click", async (e) => {
    const copyBtn = e.target.closest("[data-copy]");
    if (!copyBtn) return;
    try {
      await navigator.clipboard.writeText(copyBtn.dataset.copy);
      showToast(`Đã copy: ${copyBtn.dataset.copy}`, "success");
    } catch {
      showToast("Không thể tự động copy, vui lòng chọn và copy thủ công.", "info");
    }
  });

  // Close modals
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.remove("open");
    });
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      saveCurrentDoc();
    }
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-backdrop.open").forEach((m) => m.classList.remove("open"));
    }
  });

  window.addEventListener("resize", updatePreviewScale);
}

async function handleCopyZaloSummary() {
  const d = state.currentDoc;
  const totals = computeTotals(d);
  const docTypeLabel = DOC_TYPE_LABELS[d.type] || "Báo giá";
  const bankObj = findBankById(d.payment.bankId);
  const effectiveAmount = totals.deposit > 0 ? totals.balanceDue : totals.grandTotal;
  const qrNote = sanitizeTransferNote(d.payment.note || d.number || docTypeLabel);

  const lines = [
    `${docTypeLabel.toUpperCase()} — ${d.number || ""}`,
    d.seller.name ? `Từ: ${d.seller.name}` : "",
    d.customer.name ? `Kính gửi: ${d.customer.name}` : "",
    d.subject ? `Nội dung: ${d.subject}` : "",
    "",
    "Chi tiết:",
    ...(d.items || [])
      .filter((it) => it.name || Number(it.price) > 0)
      .map((it, idx) => {
        const lineTotal = Math.max(0, Number(it.qty) || 0) * Math.max(0, Number(it.price) || 0);
        return `${idx + 1}. ${it.name || "Hạng mục"} (${it.qty} ${it.unit || "Gói"}) — ${formatVnd(lineTotal)}`;
      }),
    "",
    totals.discount > 0 ? `Chiết khấu: -${formatVnd(totals.discount)}` : "",
    totals.taxRate > 0 ? `VAT (${totals.taxRate}%): +${formatVnd(totals.tax)}` : "",
    totals.deposit > 0 ? `Tổng cộng: ${formatVnd(totals.grandTotal)}\nĐã đặt cọc: -${formatVnd(totals.deposit)}` : "",
    `${totals.deposit > 0 ? "Còn lại cần thanh toán" : "Tổng thanh toán"}: ${formatVnd(effectiveAmount)}`,
    `Bằng chữ: ${numberToVietnameseWords(effectiveAmount)}`,
  ];

  if (d.payment.bankId && d.payment.accountNo?.trim()) {
    lines.push(
      "",
      `Thông tin chuyển khoản:`,
      `• Ngân hàng: ${bankObj ? bankObj.shortName : d.payment.bankId}`,
      `• Số TK: ${d.payment.accountNo.trim()}`,
      d.payment.accountName ? `• Chủ TK: ${d.payment.accountName.toUpperCase()}` : "",
      `• Nội dung CK: ${qrNote}`
    );
  }

  if (!isProActive()) {
    lines.push(
      "",
      `— Tạo nhanh bằng BáoGiáPro (miễn phí): ${OWNER_PAYMENT_CONFIG.siteUrl}`
    );
  }

  const text = lines.filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== "")).join("\n").trim();
  try {
    await navigator.clipboard.writeText(text);
    showToast("Đã copy tin nhắn Zalo! Dán gửi ngay cho khách nhé.", "success");
  } catch {
    showToast("Không thể tự động copy, vui lòng thử lại trên trình duyệt HTTPS.", "info");
  }
}

/* ---------------- Init ---------------- */
const urlPreset = new URLSearchParams(window.location.search).get("preset");
if (["freelancer", "shop", "service", "payment_request"].includes(urlPreset)) {
  state.currentDoc = createPresetDoc(urlPreset, state.defaultSeller);
  persistState();
}
populateBankSelect();
bindEvents();
updateHistoryBadge();
syncFormFromDoc();
updateProUI();

