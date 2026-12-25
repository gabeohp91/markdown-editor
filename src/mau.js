// Màu chủ đạo: từ một màu người dùng chọn, xoay sắc cả bộ màu trong kieu.css (giấy, viền, chữ phụ, nền chọn) theo OKLCH.
// Độ sáng giữ như bộ gốc nên mọi màu đều đọc được; riêng màu nhấn tự đậm hay nhạt lại cho tới khi đủ tương phản.
export const TIM = "#5f3dab";
export const mau_san = [[TIM, "Mực tím"], ["#1f5fbf", "Xanh dương"], ["#0f7a7a", "Xanh ngọc"], ["#1f7a45", "Xanh lá"], ["#b4540f", "Cam đất"], ["#b8322f", "Đỏ gạch"], ["#ad2f74", "Hồng sen"], ["#4a4f5c", "Than chì"]];

const thang = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), nguoc = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const rgb = (h) => { h = h.replace("#", ""); if (h.length < 6) h = [...h].map((x) => x + x).join(""); return [0, 2, 4].map((i) => thang(parseInt(h.slice(i, i + 2), 16) / 255)); };
export function lch(h) {
  const [r, g, b] = rgb(h), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, d = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(a, d), Math.atan2(d, a)];
}
function hex([L, C, H]) {
  for (;; C *= 0.96) {
    const a = C * Math.cos(H), b = C * Math.sin(H), l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const c = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (C < 0.0005 || c.every((x) => x > -0.0005 && x < 1.0005)) return `#${c.map((x) => Math.round(Math.min(1, Math.max(0, nguoc(Math.max(0, x)))) * 255).toString(16).padStart(2, "0")).join("")}`;
  }
}
const sang = (h) => { const [r, g, b] = rgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const tuongPhan = (a, b) => { const x = sang(a), y = sang(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// Bộ màu gốc: phải khớp với kieu.css (có bài thử đối chiếu).
export const goc = {
  sang: { ban: "#e8e7ee", "nen-phu": "#f5f4f9", chu: "#23202e", "chu-mo": "#6b6679", vien: "#e2e0ea", "vien-dam": "#c9c5d6", nhan: TIM, "nhan-nhat": "#ede7fa", "lien-ket": "#4a3fc0", "dau-md": "#a39bb8", chon: "#d9cdf6" },
  toi: { ban: "#17151d", giay: "#211e29", "nen-phu": "#2a2734", chu: "#e7e3ef", "chu-mo": "#a19bb1", vien: "#35313f", "vien-dam": "#4b4658", nhan: "#b99cf5", "nhan-nhat": "#3a3052", "tren-nhan": "#1d1730", "lien-ket": "#a8a5ff", "dau-md": "#766f88", chon: "#4b3d72" },
};

/** Màu thật của lựa chọn: "may" là màu nhấn của Windows, không đọc được thì về mực tím. */
export const mauThat = (mau) => (mau === "may" ? (globalThis.__MAU_MAY || TIM) : mau);

/** Trả { biến: màu } cho một chủ đề; null nghĩa là dùng nguyên bộ gốc. */
export function boMau(mau, cd) {
  if (!/^#[0-9a-f]{6}$/i.test(mau || "") || mau.toLowerCase() === TIM) return null;
  const [L, C, H] = lch(mau), [, C0, H0] = lch(TIM), k = Math.min(1.1, C / C0), ra = {}, toi = cd === "toi";
  for (const [t, m] of Object.entries(goc[cd])) {
    const [l, c, h] = lch(m);
    ra[t] = hex([l, c * (t === "lien-ket" ? Math.max(k, 0.7) : k), t === "lien-ket" ? H : H + h - H0]);
  }
  const nen = [toi ? ra.giay : "#ffffff", ra["nhan-nhat"], ra["nen-phu"]];
  let l = toi ? Math.max(L, 0.74) : Math.min(L, 0.56);
  const nhan = () => hex([l, toi ? C * 0.8 : C, H]);
  while (l > 0.05 && l < 0.97 && nen.some((n) => tuongPhan(nhan(), n) < 4.5)) l += toi ? 0.01 : -0.01;
  ra.nhan = nhan();
  for (const t of ["lien-ket", "chu-mo"]) { let [a, c, h] = lch(ra[t]); while (tuongPhan(ra[t], nen[0]) < 4.5 && a > 0.05 && a < 0.97) { a += toi ? 0.01 : -0.01; ra[t] = hex([a, c, h]); } }
  return ra;
}
