// Thử exe thật với tệp .mdx và màu chủ đạo: cửa sổ không hiện, dữ liệu riêng. node kiem/exe_mdx.mjs <exe> <thư mục tạm> <mau_thu.mdx> [ảnh]
import { chromium } from "playwright-core"; import { spawn, execFileSync } from "node:child_process"; import { copyFileSync, readFileSync, mkdirSync } from "node:fs"; import { join } from "node:path";
const [exe, tam, mau, anh] = process.argv.slice(2), cong = "9348", f = join(tam, "bài thử.mdx"); mkdirSync(join(tam, "ho so"), { recursive: true }); copyFileSync(mau, f);
let hong = 0; const la = (t, a, b = true) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(ok ? "đạt " : "HỎNG", t, ok ? "" : JSON.stringify(a)?.slice(0, 300)); if (!ok) hong++; }, nghi = (ms) => new Promise((r) => setTimeout(r, ms));
async function mo(viec) {
  const tt = spawn(exe, [f], { env: { ...process.env, DOCMD_THU: join(tam, "ho so"), DOCMD_CONG: cong }, stdio: "inherit" });
  try {
    let b; for (let i = 0; i < 60 && !b; i++) { await nghi(100); b = await chromium.connectOverCDP(`http://127.0.0.1:${cong}`, { timeout: 1500 }).catch(() => null); }
    const p = b.contexts()[0].pages()[0]; p.setDefaultTimeout(6000); p.on("pageerror", (e) => { hong++; console.log("LỖI JS", e.message); });
    await p.waitForSelector(".trang h2"); await viec(p); await p.evaluate(() => window.__TAURI_INTERNALS__.invoke("thoat")).catch(() => {}); await nghi(900); la("thoát sạch", tt.exitCode, 0);
  } catch (e) { hong++; console.log("HỎNG", e.message.slice(0, 500)); } finally { if (tt.exitCode == null) tt.kill(); }
}
const mau_nhan = (p) => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--nhan").trim()), goc = readFileSync(f, "utf8"); let xanh;
await mo(async (p) => {
  await p.waitForSelector(".tp-khung"); la("exe tải được phần đọc mdx, hiện khung thành phần", await p.locator(".tp-khung").count() > 3); la("không báo lỗi cú pháp", await p.locator("#ch-loi").isVisible(), false);
  const r = execFileSync("reg", ["query", "HKCU\\Software\\Microsoft\\Windows\\DWM", "/v", "AccentColor"], { encoding: "utf8" }).match(/0x[0-9a-f]{2}(..)(..)(..)/i); la("lần đầu lấy đúng màu của Windows", [await p.evaluate(() => [window.__MAU_MAY, JSON.parse(localStorage.cai_dat).mau]), await p.evaluate(() => window.__TAURI_INTERNALS__.invoke("mau_may"))], [[`#${r[3]}${r[2]}${r[1]}`.toLowerCase(), "may"], `#${r[3]}${r[2]}${r[1]}`.toLowerCase()]);
  const tim = await mau_nhan(p); await p.click("#nut-them-nua"); await p.click('.o-nhan [title="Xanh lá"]'); await nghi(300); xanh = await mau_nhan(p); la("đổi màu được", xanh !== tim); await p.keyboard.press("Escape");
  if (anh) await p.screenshot({ path: anh });
  await p.keyboard.press("Control+2"); await p.locator(".trang h2").first().click(); await p.keyboard.press("End"); await p.keyboard.type(" thêm"); await p.keyboard.press("Control+s"); await nghi(400);
  const h = goc.match(/^## .*$/m)[0]; la("lưu mdx chỉ đổi dòng đã sửa", readFileSync(f, "utf8") === goc.replace(h, `${h} thêm`));
});
await mo(async (p) => la("mở lại vẫn nhớ màu", await mau_nhan(p), xanh));
console.log(hong ? `Hỏng ${hong}` : "Đạt hết"); process.exit(hong ? 1 : 0);
