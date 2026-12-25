// Chạy trên tệp .mdx thật (chỉ đọc): node kiem/tep_mdx.mjs <tệp…>. Mở rồi ghi lại phải giống hệt; viết lại từng khối phải đọc ra đúng khối đó.
import { readFileSync } from "node:fs"; import { phanTich, thanhChu, vietKhoi, thoiQuen, so_sanh, napMdx, mdxRaHtml } from "../src/md.js"; await napMdx(); let hong = 0;
for (const f of process.argv.slice(2)) {
  const s = readFileSync(f, "utf8").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"), d = phanTich(s, undefined, true), g = { ...thoiQuen(s), mdx: true }; let sai = 0, tp = 0, trong = [];
  d.forEach((n) => { const v = vietKhoi(n, g); try { const m = phanTich(v, undefined, true); if (m.childCount !== 1 || so_sanh(m.firstChild) !== so_sanh(n)) { sai++; console.log("  LỆCH", JSON.stringify(v.slice(0, 200))); } } catch (e) { sai++; console.log("  LỖI", e.reason, JSON.stringify(v.slice(0, 200))); } if (n.attrs.kieu === "jsx") { tp++; if (mdxRaHtml(n.attrs.value).includes("tp-trong")) trong.push(/^<([\w.]+)/.exec(n.attrs.value)?.[1]); } });
  const y = thanhChu(d, g).chu === s; if (!y || sai) hong++; console.log(y ? "giống hệt" : "KHÁC", `${d.childCount} khối, ${sai} lệch, ${tp} thành phần, không có chữ để hiện: ${trong.join(", ") || "không"}`, f.split(/[\\/]/).pop());
}
process.exit(hong ? 1 : 0);
