// Chạy trên tệp thật: node src/cd_md.mjs <danh sách tệp>
import { readFileSync } from "node:fs";
import * as md from "../src/md.js";
const { phanTich, thanhChu, vietKhoi, thoiQuen, so_sanh } = md;
const ds = readFileSync(process.argv[2], "utf8").split("\n").filter(Boolean);
let ok = 0, sai_nguyen = 0, khoi = 0, sai_khoi = 0, loi = 0, ms = 0, maxms = 0; const vd = {};
for (const f of ds) {
  let s; try { s = readFileSync(f, "utf8").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"); } catch { continue; }
  try {
    const t = performance.now(); const d = phanTich(s); d.check(); const e = performance.now() - t; ms += e; if (e > maxms) { maxms = e; vd.cham = [f, s.length, e | 0]; }
    if (so_sanh(phanTich(s, 1)) !== so_sanh(d)) console.log('KHAC KHI CAT', f);
    if (thanhChu(d).chu === s) ok++; else { sai_nguyen++; console.log("KHAC NGUYEN", f); }
    const g = thoiQuen(s); const dn = []; d.forEach((n) => { if (n.attrs.kieu === "dn") dn.push(n.attrs.value); });
    if (s.length < 60000) d.forEach((n) => {
      khoi++;
      const moi = n.type.schema.nodeFromJSON(n.toJSON()); // bản sao không có phần nhớ
      const v = vietKhoi(moi, g, dn.join("\n"));
      const l = phanTich(v + (dn.length && n.attrs.kieu !== "dn" ? "\n\n" + dn.join("\n") : ""));
      if (so_sanh(l.firstChild) !== so_sanh(n) || (!dn.length && l.childCount !== 1)) { sai_khoi++; (vd[n.type.name] ??= []).length < 4 && vd[n.type.name].push([f.split("/").slice(-2).join("/"), n.textContent.slice(0, 80), v.slice(0, 220)]); }
    });
  } catch (e) { loi++; console.log("LOI", f, e.message.slice(0, 200)); }
}
console.log({ tep: ds.length, ok, sai_nguyen, khoi, sai_khoi, loi, tb_ms: ms / ds.length, maxms }); console.log(JSON.stringify(vd, null, 1).slice(0, 7000));
