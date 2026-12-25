// Cầu nối với phần Rust. Chạy trong trình duyệt thường (bài thử) thì dùng bản giả ở window.__GIA.
import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { getCurrentWebview } from "@tauri-apps/api/webview";

const that = "__TAURI_INTERNALS__" in window;
export const goi = (lenh, ts) => (that ? invoke(lenh, ts) : window.__GIA.goi(lenh, ts ?? {}));
export const nghe = (ten, ham) => (that ? listen(ten, (e) => ham(e.payload)) : window.__GIA.nghe(ten, ham));
export const cua = that ? getCurrentWindow() : { minimize() {}, toggleMaximize() {}, isMaximized: async () => false, onResized() {}, setTitle() {} };
export const nghe_tha = (ham) => that && getCurrentWebview().onDragDropEvent((e) => ham(e.payload));
const url_tep = (p) => (that ? convertFileSrc(p) : `/__tep/${encodeURIComponent(p)}`);

export const thuMuc = (p) => (p ? p.replace(/[\\/][^\\/]*$/, "") : null);
export const tenTep = (p) => p.split(/[\\/]/).pop();

/** Địa chỉ ảnh trong markdown -> địa chỉ nạp được. Theo cách của Inkwell (MIT): lược đồ lạ thì từ chối. */
export function diaChiAnh(src, dir) {
  const s = (src || "").trim();
  if (!s) return null;
  if (/^(https?:|data:image\/|blob:)/i.test(s)) return s;
  let p = s.replace(/[?#].*$/, "");
  try { p = decodeURIComponent(p); } catch { /* giữ nguyên */ }
  if (/^file:\/\//i.test(p)) p = p.replace(/^file:\/+/i, "");
  if (/^[a-z]:[\\/]/i.test(p) || p.startsWith("\\\\")) return url_tep(p.replace(/\//g, "\\"));
  if (/^[a-z][a-z\d+.-]*:/i.test(p) || !dir) return null;
  const doan = dir.split("\\");
  for (const d of p.replace(/\\/g, "/").replace(/^\//, "").split("/")) {
    if (d === "..") { if (doan.length > 1) doan.pop(); } else if (d && d !== ".") doan.push(d);
  }
  return url_tep(doan.join("\\"));
}

/** Đường dẫn tương đối từ thư mục của tài liệu, khác ổ đĩa thì để tuyệt đối. */
export function tuongDoi(p, dir) {
  const a = p.split(/[\\/]/), b = (dir || "").split(/[\\/]/);
  if (!dir || a[0].toLowerCase() !== b[0].toLowerCase()) return p.replace(/\\/g, "/");
  let i = 0;
  while (i < b.length && i < a.length - 1 && a[i].toLowerCase() === b[i].toLowerCase()) i++;
  return [...b.slice(i).map(() => ".."), ...a.slice(i)].join("/");
}
