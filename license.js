/**
 * Hệ thống xác thực mã kích hoạt Pro bằng chữ ký số ECDSA P-256 (Web Crypto API).
 * Chỉ chứa khóa công khai (Public Key) — hoàn toàn an toàn khi công khai trên GitHub.
 * Khóa bí mật (Private Key) chỉ nằm trong file quản trị riêng tư của chủ sở hữu.
 */
const PUBLIC_JWK = {
  kty: "EC",
  crv: "P-256",
  x: "eLSjO705uBGek80ofL4PFfWOxyJArFq18L5AWVDTIek",
  y: "CLvBJMw8dJ2yaYqiS5MdKmxKJZl0Y9WVy8Pa2BiAtCY",
  ext: true,
};

const STORAGE_KEY = "baogiapro_license_v1";

function base64UrlToBytes(b64u) {
  let b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlUtf8(b64u) {
  const bytes = base64UrlToBytes(b64u);
  return new TextDecoder().decode(bytes);
}

let cachedCryptoKey = null;

async function getPublicKey() {
  if (cachedCryptoKey) return cachedCryptoKey;
  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    throw new Error("Trình duyệt không hỗ trợ Web Crypto API.");
  }
  cachedCryptoKey = await globalThis.crypto.subtle.importKey(
    "jwk",
    PUBLIC_JWK,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"]
  );
  return cachedCryptoKey;
}

/**
 * Xác thực chuỗi mã kích hoạt định dạng: BGP-<payloadBase64Url>.<signatureBase64Url>
 */
export async function verifyLicenseKey(rawKey) {
  if (typeof rawKey !== "string") {
    return { valid: false, error: "Vui lòng nhập mã kích hoạt." };
  }
  const trimmed = rawKey.trim().replace(/\s+/g, "");
  if (!trimmed.startsWith("BGP-")) {
    return { valid: false, error: "Mã không đúng định dạng (phải bắt đầu bằng BGP-)." };
  }

  const body = trimmed.slice(4);
  const parts = body.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, error: "Cấu trúc mã kích hoạt bị thiếu hoặc không hợp lệ." };
  }

  const [payloadB64Url, sigB64Url] = parts;

  let sigBytes;
  try {
    sigBytes = base64UrlToBytes(sigB64Url);
  } catch {
    return { valid: false, error: "Chữ ký trong mã kích hoạt bị lỗi." };
  }

  let validSignature = false;
  try {
    const publicKey = await getPublicKey();
    const encoder = new TextEncoder();
    validSignature = await globalThis.crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      publicKey,
      sigBytes,
      encoder.encode(payloadB64Url)
    );
  } catch {
    return { valid: false, error: "Không thể xác minh chữ ký số trên trình duyệt này." };
  }

  if (!validSignature) {
    return { valid: false, error: "Mã kích hoạt không hợp lệ hoặc đã bị chỉnh sửa." };
  }

  let payload;
  try {
    payload = JSON.parse(decodeBase64UrlUtf8(payloadB64Url));
  } catch {
    return { valid: false, error: "Dữ liệu trong mã kích hoạt bị hỏng." };
  }

  if (!payload || payload.plan !== "PRO") {
    return { valid: false, error: "Mã kích hoạt không thuộc gói BáoGiáPro." };
  }

  return { valid: true, key: trimmed, payload };
}

export function getSavedLicense() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.key && parsed.payload && parsed.payload.plan === "PRO") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLicense(rawKey, payload) {
  const record = {
    key: rawKey.trim().replace(/\s+/g, ""),
    payload,
    activatedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  return record;
}

export function clearLicense() {
  localStorage.removeItem(STORAGE_KEY);
}

export function isProActive() {
  return Boolean(getSavedLicense());
}
