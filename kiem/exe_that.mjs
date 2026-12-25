// Thử exe thật với tệp thật: cửa sổ không hiện, dữ liệu riêng. node kiem/exe_that.mjs <exe> <thư mục tạm>
import { chromium } from "playwright-core"; import { spawn } from "node:child_process"; import { writeFileSync, readFileSync, mkdirSync, readdirSync } from "node:fs"; import { join } from "node:path";
const [exe, tam] = process.argv.slice(2), cong = "9347"; mkdirSync(join(tam, "ho so"), { recursive: true }); mkdirSync(join(tam, "tài liệu/images"), { recursive: true });
const f = join(tam, "tài liệu", "thử tiếng Việt.md"), goc = "\ufeff# Tiêu đề\r\n\r\n* Mục một\r\n* Mục hai\r\n\r\n![ảnh](images/a%20b.png)\r\n\r\n```mermaid\r\ngraph LR; A-->B\r\n```\r\n\r\n$$x^2$$\r\n"; writeFileSync(f, goc);
writeFileSync(join(tam, "tài liệu/images/a b.png"), readFileSync(join(import.meta.dirname, "../src-tauri/icons/128x128.png")));
let hong = 0; const la = (t, a, b = true) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(ok ? "đạt " : "HỎNG", t, ok ? "" : JSON.stringify(a)?.slice(0, 300)); if (!ok) hong++; }, nghi = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(), tt = spawn(exe, [f], { env: { ...process.env, DOCMD_THU: join(tam, "ho so"), DOCMD_CONG: cong }, stdio: "inherit" });
try {
  let b; for (let i = 0; i < 60 && !b; i++) { await nghi(100); b = await chromium.connectOverCDP(`http://127.0.0.1:${cong}`, { timeout: 1500 }).catch(() => null); }
  const p = b.contexts()[0].pages()[0]; p.setDefaultTimeout(6000); p.on("pageerror", (e) => { hong++; console.log("LỖI JS", e.message); }); p.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 300)));
  await p.waitForSelector(".trang h1"); console.log(`mở tệp sau ${Date.now() - t0} ms (gồm thời gian dò của bài thử)`);
  la("tên thẻ", await p.textContent("#cac-the .dang span"), "thử tiếng Việt.md"); await p.waitForSelector(".co-hinh svg"); await p.waitForSelector(".toan .katex-display"); la("sơ đồ và công thức chạy dưới CSP", true);
  const anh = await p.evaluate(async () => { const i = document.querySelector(".trang img[data-src]"), t = new Image(); t.src = i.src; const r = await t.decode().then(() => t.naturalWidth, (e) => `${e.message} ${i.src}`); return [r, i.loading, document.visibilityState]; }); console.log("  ảnh:", JSON.stringify(anh)); la("ảnh tương đối có dấu cách, có dấu tiếng Việt", anh[0], 128); la("phông công thức nạp được", await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((x) => x.family.includes("KaTeX") && x.status === "loaded"); }));
  await p.keyboard.press("Control+2"); await p.locator(".trang li p").first().click(); await p.keyboard.press("End"); await p.keyboard.type(" thêm"); await p.keyboard.press("Control+s"); await nghi(300);
  la("lưu giữ BOM, CRLF và phần không sửa", readFileSync(f, "utf8"), goc.replace("Mục một", "Mục một thêm")); la("không để lại tệp tạm", readdirSync(join(tam, "tài liệu")).length, 2);
  writeFileSync(f, readFileSync(f, "utf8") + "\r\nTừ ngoài\r\n"); await nghi(1700); la("tự cập nhật khi tệp bị sửa ngoài", (await p.textContent(".trang")).includes("Từ ngoài")); la("vẫn ở trạng thái đã lưu", await p.textContent("#ch-luu"), "Đã lưu");
  await p.locator(".trang h1").click(); await p.keyboard.type("Z"); writeFileSync(f, "khác hẳn\n"); await p.keyboard.press("Control+s"); await nghi(300); la("không ghi đè bản bị sửa ngoài khi chưa hỏi", [readFileSync(f, "utf8"), await p.locator(".hop").count()], ["khác hẳn\n", 1]); await p.keyboard.press("Escape");
  la("ghi lại bản của tôi được", await (async () => { await p.keyboard.press("Control+s"); await nghi(200); await p.locator(".hop button", { hasText: "Ghi bản của tôi" }).click(); await nghi(300); return readFileSync(f, "utf8").includes("Z"); })());
  if (process.argv[4]) await p.screenshot({ path: process.argv[4] });
  await p.click("#dong"); await nghi(300); la("đóng cửa sổ thì ứng dụng vẫn sống ở khay", tt.exitCode, null); await p.evaluate(() => window.__TAURI_INTERNALS__.invoke("thoat")).catch(() => {}); await nghi(800); la("thoát sạch", tt.exitCode, 0);
} catch (e) { hong++; console.log("HỎNG", e.message.slice(0, 500)); } finally { if (tt.exitCode == null) tt.kill(); }
console.log(hong ? `Hỏng ${hong}` : "Đạt hết"); process.exit(hong ? 1 : 0);
