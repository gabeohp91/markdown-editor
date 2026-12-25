// Thử giao diện trên Edge ẩn với phần Rust giả. node kiem/giao_dien.mjs <thư mục mẫu> <thư mục ảnh>
import { chromium } from "playwright-core";
import http from "node:http"; import { readFileSync, existsSync } from "node:fs"; import { join, extname } from "node:path";
const [mau, ra] = process.argv.slice(2), goc = process.env.DIST || join(import.meta.dirname, "../dist"), kieu = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const sv = http.createServer((q, s) => { const p = decodeURIComponent(q.url.split("?")[0]); if (p.startsWith("/__tep/")) { s.writeHead(200, { "content-type": "image/svg+xml" }); return s.end('<svg xmlns="http://www.w3.org/2000/svg" width="560" height="150"><rect width="560" height="150" fill="#8c6fd1"/><circle cx="90" cy="75" r="42" fill="#fff"/></svg>'); } const f = join(goc, p === "/" ? "index.html" : p); if (!existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": kieu[extname(f)] || "application/octet-stream" }); s.end(readFileSync(f)); }).listen(0);
const url = `http://127.0.0.1:${sv.address().port}/`;
const tr = await chromium.launch({ channel: "msedge", headless: true });
const nguon = readFileSync(join(mau, "mau_thu.md"), "utf8").replace(/\r\n/g, "\n"), nguon_mdx = readFileSync(join(mau, "mau_thu.mdx"), "utf8").replace(/\r\n/g, "\n"); let dat = 0, hong = 0;
const la = (ten, a, b = true) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) dat++; else { hong++; console.log(`HỎNG ${ten}\n   có : ${x?.slice(0, 500)}\n   cần: ${y?.slice(0, 500)}`); } };
const khac = (a, b) => { const x = a.split("\n"), y = b.split("\n"); let i = 0, j = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; while (j < x.length - i && j < y.length - i && x.at(-1 - j) === y.at(-1 - j)) j++; return [x.slice(i, x.length - j), y.slice(i, y.length - j)]; };
async function trang(chu = nguon, co = { width: 1280, height: 860 }, cd = {}, ten = "D:\\Tai lieu\\bao_cao.md", may) {
  const c = await tr.newContext({ viewport: co }), p = await c.newPage();
  p.on("pageerror", (e) => { hong++; console.log("LỖI JS", e.stack.slice(0, 700)); }); p.on("console", (m) => { if (m.type() === "error") { console.log("console:", m.text().slice(0, 120), m.location().url); } });
  await p.addInitScript(([chu, cd, ten, may]) => {
    if (may) window.__MAU_MAY = window.__may = may;
    localStorage.setItem("cai_dat", JSON.stringify({ chu_de: "sang", ...cd }));
    const tep = { [ten]: chu }, ham = {}; let v = 1;
    window.__GIA = { tep, ghi: [], ban: (t, d) => ham[t]?.(d), nghe: (t, h) => { ham[t] = h; }, goi: async (l, t) => {
      window.__GIA.ghi.push(l);
      if (l === "lay_tep_cho") return chu == null ? [] : [ten];
      if (l === "doc_tep") { if (!(t.duong in tep)) throw "Không tìm thấy tệp."; return { duong: t.duong, chu: tep[t.duong], crlf: false, bom: false, dau: `v${v}`, chi_doc: null }; }
      if (l === "ghi_tep") { if (t.dau && t.dau !== `v${v}`) throw "DA_DOI"; tep[t.duong] = t.chu; return `v${++v}`; }
      if (l === "chon_luu") return "D:\\Tai lieu\\moi.md"; if (l === "luu_anh") return "images/anh.png"; if (l === "phien_ban") return "thu"; if (l === "mau_may") return window.__may ?? null; return null; }, doi: () => ++v };
  }, [chu, cd, ten, may]);
  await p.goto(url); await p.waitForFunction(() => window.__app); await p.waitForTimeout(150); return p;
}
const chu = (p) => p.evaluate(() => __app.ma.state.doc.toString());
/** Đặt con trỏ ngay sau đoạn chữ `s` trong khung soạn. */
const dat_tro = (p, s, chon) => p.evaluate(([s, chon]) => { const v = __app.soan; let q = null; v.state.doc.descendants((n, o) => { if (q == null && n.isText && n.text.includes(s)) q = o + n.text.indexOf(s); }); const S = v.state.selection.constructor; const T = Object.getPrototypeOf(S).name ? S : S; void T; const tr = v.state.tr; const R = v.state.selection.constructor; void R; v.dispatch(tr.setSelection(__app.TS.create(tr.doc, chon ? q : q + s.length, q + s.length))); v.focus(); }, [s, !!chon]);
/** Sự kiện dán giả, không đụng bộ nhớ tạm của máy. */
const dan = (p, chu, html) => p.evaluate(([chu, html]) => { const d = new DataTransfer(); d.setData("text/plain", chu); if (html) d.setData("text/html", html); __app.soan.dom.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, [chu, html]);
const bai = {
  async doc() {
    const p = await trang(); await p.waitForSelector(".co-hinh"); await p.waitForSelector(".tho-toan .katex");
    la("mở ra không đổi chữ", await chu(p), nguon); la("chế độ đọc là mặc định", await p.evaluate(() => [document.body.dataset.cheDo, __app.soan.editable]), ["doc", false]);
    la("giá tiền không thành công thức", await p.evaluate(() => document.querySelectorAll(".toan").length), 1); la("mục lục", await p.locator("#muc-luc a").count(), 5);
    await p.screenshot({ path: `${ra}/1_doc_sang.png` });
    await p.evaluate(() => (document.querySelector("#khung-soan").scrollTop = 900)); await p.waitForTimeout(150); await p.screenshot({ path: `${ra}/2_doc_sang_giua.png` });
    await p.evaluate(() => (document.querySelector("#khung-soan").scrollTop = 1800)); await p.waitForTimeout(150); await p.screenshot({ path: `${ra}/3_doc_sang_cuoi.png` });
    const t = await trang(nguon, { width: 1280, height: 860 }, { chu_de: "toi", phong: "co" }); await t.waitForSelector(".co-hinh"); await t.evaluate(() => (document.querySelector("#khung-soan").scrollTop = 700)); await t.waitForTimeout(200); await t.screenshot({ path: `${ra}/4_doc_toi.png` });
    const c = await trang(null); await c.screenshot({ path: `${ra}/5_chao.png` });
  },
  async soan() {
    const p = await trang(); await p.keyboard.press("Control+2");
    await dat_tro(p, "Máy ảnh"); await p.keyboard.type(" Sony"); la("sửa ô bảng chỉ đổi đúng dòng đó", khac(nguon, await chu(p)), [["| Máy ảnh | 12 | 45.000.000 |"], ["| Máy ảnh Sony | 12 | 45.000.000 |"]]);
    await p.screenshot({ path: `${ra}/6_soan_bang.png` });
    await p.keyboard.press("Control+z"); la("hoàn tác về nguyên gốc", khac(nguon, await chu(p)), [[], []]); await p.keyboard.press("Control+y"); la("làm lại", (await chu(p)).includes("Máy ảnh Sony")); await p.keyboard.press("Control+z");
    await dat_tro(p, "Mục dùng dấu sao"); await p.keyboard.press("Enter"); await p.keyboard.type("Mục mới a_b"); la("thêm mục danh sách giữ dấu *", khac(nguon, await chu(p)), [[], ["* Mục mới a_b"]]);
    await p.keyboard.press("Tab"); la("thụt cấp", (await chu(p)).includes("* Mục dùng dấu sao\n  * Mục mới a_b")); for (let i = 0; i < 6 && (await chu(p)) !== nguon; i++) await p.keyboard.press("Control+z"); la("hoàn tác hết", await chu(p), nguon);
    await p.locator("li.viec input").nth(1).click(); la("tick việc", khac(nguon, await chu(p)), [["- [ ] Sửa giao diện"], ["- [x] Sửa giao diện"]]); await p.keyboard.press("Control+z");
    await dat_tro(p, "Trích dẫn thường", true); await p.keyboard.press("Control+b"); la("đậm", (await chu(p)).includes("> **Trích dẫn thường**,\n> hai dòng.")); await p.keyboard.press("Control+b"); la("bỏ đậm", (await chu(p)).includes("> Trích dẫn thường,\n> hai dòng."));
    await dat_tro(p, "Tiếp theo"); await p.keyboard.press("Enter"); await p.keyboard.press("Enter"); await p.keyboard.type("/viec"); await p.screenshot({ path: `${ra}/7_chen_nhanh.png` }); await p.keyboard.press("Enter"); await p.keyboard.type("việc một"); la("chèn nhanh bằng /", (await chu(p)).includes("- [ ] việc một") || (await chu(p)).includes("* [ ] việc một"));
    la("báo chưa lưu", await p.textContent("#ch-luu"), "Chưa lưu"); await p.keyboard.press("Control+s"); await p.waitForTimeout(60); la("đã lưu", [await p.textContent("#ch-luu"), await p.evaluate(() => __GIA.tep["D:\\Tai lieu\\bao_cao.md"] === __app.ma.state.doc.toString())], ["Đã lưu", true]);
  },
  async go_tat() {
    const p = await trang(""); await p.keyboard.press("Control+2"); await p.locator(".trang").click(); const g = async (s) => p.keyboard.type(s);
    await g("# Tiêu đề"); await p.keyboard.press("Enter"); await g("Đoạn **đậm** và *nghiêng* với `mã` xong."); await p.keyboard.press("Enter"); await g("- một"); await p.keyboard.press("Enter"); await g("hai"); await p.keyboard.press("Enter"); await p.keyboard.press("Enter"); await g("[ ] việc"); await p.keyboard.press("Enter"); await p.keyboard.press("Enter"); await g("```js "); await g("let a = 1;"); await p.keyboard.press("Enter"); await g("a++;"); await p.keyboard.press("Control+Enter"); await g("snake_case, 3 * 4, <thẻ>, giá $5");
    la("gõ tắt ra markdown sạch", await chu(p), "# Tiêu đề\n\nĐoạn **đậm** và *nghiêng* với `mã` xong.\n\n- một\n- hai\n\n- [ ] việc\n\n```js\nlet a = 1;\na++;\n```\n\nsnake_case, 3 * 4, <thẻ>, giá $5\n");
    await p.evaluate(() => __app.chay(__app.lenh.chenBang(2, 2))); await g("A"); await p.keyboard.press("Tab"); await g("B"); await p.keyboard.press("Tab"); await g("1"); await p.keyboard.press("Tab"); await g("x|y"); await p.keyboard.press("Tab"); await g("cuối"); la("bảng mới", (await chu(p)).split("\n\n").pop(), "| A | B |\n| - | - |\n| 1 | x\\|y |\n| cuối | |\n");
    await p.keyboard.press("Control+End"); await p.evaluate(() => { const v = __app.soan; v.dispatch(v.state.tr.insert(v.state.doc.content.size, v.state.schema.nodes.paragraph.create())); v.dispatch(v.state.tr.setSelection(__app.TS.atEnd(v.state.doc))); }); await dan(p, "## Dán vào\n\n- a\n- **b**"); la("dán markdown", (await chu(p)).split("\n\n").slice(-2).join("\n\n"), "## Dán vào\n\n- a\n- **b**\n");
  },
  async song() {
    const p = await trang(); await p.keyboard.press("Control+3"); await p.waitForTimeout(150);
    await p.evaluate(() => { const v = __app.ma, i = v.state.doc.toString().indexOf("## Bảng"); v.focus(); v.dispatch({ selection: { anchor: i + 7 } }); }); await p.keyboard.type(" giá **mới**"); await p.waitForTimeout(300);
    la("gõ ở mã hiện bên định dạng", await p.locator(".trang h2", { hasText: "Bảng" }).innerHTML(), "Bảng giá <strong>mới</strong>");
    await dat_tro(p, "Sao lưu"); await p.keyboard.type(" ngay"); la("gõ ở định dạng hiện bên mã", khac(nguon, await chu(p))[1].filter((x) => /ngay|giá \*/.test(x)), ["## Bảng giá **mới**", "> Sao lưu ngay trước khi ghi đè."]);
    await p.mouse.move(900, 500); await p.mouse.wheel(0, 1100); await p.waitForTimeout(250); const lech = await p.evaluate(() => { const y = __app.ma.scrollDOM.scrollTop, b = __app.ma.lineBlockAtHeight(y); const o = document.querySelector("#khung-soan"), e = [...__app.soan.dom.children].findLast((c) => c.offsetTop <= o.scrollTop + 1); return [__app.ma.state.doc.sliceString(b.from, b.to + 60).replace(/\n/g, "⏎"), e.textContent.slice(0, 40), y > 50]; }); console.log("  cuộn cùng nhau:", JSON.stringify(lech)); la("mã cuộn theo", lech[2]);
    await p.screenshot({ path: `${ra}/8_song_song.png` });
    await p.evaluate(() => { __GIA.tep["D:\\Tai lieu\\bao_cao.md"] += "\nThêm từ ngoài\n"; __GIA.doi(); __GIA.ban("tep_doi", "D:\\Tai lieu\\bao_cao.md"); }); await p.waitForTimeout(100); la("báo lệch khi đang sửa", await p.locator("#bao button").count(), 2); await p.locator("#bao button").first().click(); await p.waitForTimeout(100); la("nạp lại", await chu(p), nguon + "\nThêm từ ngoài\n");
    await p.setViewportSize({ width: 760, height: 620 }); await p.keyboard.press("Control+2"); await p.waitForTimeout(150); await p.screenshot({ path: `${ra}/9_hep.png` });
  },
  async tim_dong() {
    const p = await trang(); await p.keyboard.press("Control+f"); await p.keyboard.type("thiet bi"); await p.waitForTimeout(80); la("tìm không dấu", await p.locator(".thay").count(), 2); await p.screenshot({ path: `${ra}/10_tim.png` }); await p.keyboard.press("Escape");
    await p.keyboard.press("Control+2"); await dat_tro(p, "Cấp hai"); await p.keyboard.type("!"); await p.keyboard.press("Control+w"); await p.waitForTimeout(80); la("hỏi trước khi đóng", await p.locator(".hop h2").textContent(), "Lưu thay đổi của bao_cao.md?"); await p.screenshot({ path: `${ra}/11_hoi_luu.png` });
    await p.locator(".hop button", { hasText: "Huỷ" }).click(); await p.click("#nut-them-nua"); await p.screenshot({ path: `${ra}/12_menu.png` }); await p.keyboard.press("Escape"); await p.click("#dong"); await p.locator(".hop button", { hasText: "Không lưu" }).click(); await p.waitForTimeout(80); la("đóng thì ẩn về khay", await p.evaluate(() => __GIA.ghi.at(-1)), "an_cua_so");
  },
  async in_chep() {
    const i = await trang(); await i.waitForSelector(".co-hinh"); await i.pdf({ path: `${ra}/in_thu.pdf`, preferCSSPageSize: true });
    const p = await trang(); await p.waitForSelector(".co-hinh"); await p.waitForSelector(".tho-toan .katex");
    await p.evaluate(() => { const k = document.querySelector("#khung-soan"); k.scrollTop = [...document.querySelectorAll(".trang h2")].find((h) => h.textContent === "Bảng").offsetTop - 60; }); await p.waitForTimeout(80);
    const h1 = await p.locator(".trang h2", { hasText: "Bảng" }).boundingBox(), o = await p.locator(".trang td", { hasText: "712" }).boundingBox();
    await p.mouse.move(h1.x + 2, h1.y + 12); await p.mouse.down(); await p.mouse.move(o.x + 30, o.y + 10, { steps: 6 }); await p.mouse.move(o.x + o.width - 6, o.y + 14, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(100);
    // Gửi sự kiện chép giả, không đụng bộ nhớ tạm của máy.
    const h = await p.evaluate(() => { const d = new DataTransfer(); __app.soan.dom.dispatchEvent(new ClipboardEvent("copy", { clipboardData: d, bubbles: true, cancelable: true })); const s = __app.soan.state.selection; return `${s.from}-${s.to} ${d.getData("text/html")}`; }); if (!/<table/.test(h)) console.log(h.slice(0, 300)); la("chép từ chế độ đọc có định dạng", [/<h2/.test(h), /<table/.test(h), /<strong>Tổng/.test(h)], [true, true, true]);
  },
  async dan_vao() {
    const p = await trang(""); await p.keyboard.press("Control+2"); await p.locator(".trang").click(); await dan(p, "# A\n\n- [x] b_c\n", '<meta><div style="font-family: Consolas, monospace" class="vscode"><span># A</span></div>'); la("dán từ trình soạn mã", await chu(p), "# A\n\n- [x] b_c\n");
    const w = await trang(""); await w.keyboard.press("Control+2"); await w.locator(".trang").click(); await dan(w, "Đầu\nHọ tên\tTuổi", '<h2>Đầu</h2><p>Chữ <b>đậm</b> <a href="https://a.vn">ở đây</a></p><table><tr><td>Họ tên</td><td>Tuổi</td></tr><tr><td>An</td><td>5</td></tr></table>'); console.log("  dán từ Word/web:", JSON.stringify(await chu(w))); la("dán HTML ra markdown", (await chu(w)).startsWith("## Đầu\n\nChữ **đậm** [ở đây](https://a.vn)\n\n| Họ tên | Tuổi |\n| - | - |\n| An | 5 |"));
  },
  async an_toan() {
    const p = await trang('<img src=x onerror="window.HACK=1"><script>window.HACK=2</script>\n\n[a](javascript:window.HACK=3)\n\n<a href="javascript:window.HACK=4">b</a>\n\n<iframe src="https://example.com"></iframe>\n\n<div style="position:fixed;inset:0">che</div>\n');
    await p.waitForTimeout(200); for (const t of ["a", "b"]) await p.locator(".trang a", { hasText: t }).first().click({ timeout: 1000 }).catch(() => {}); la("mã độc không chạy", await p.evaluate(() => [window.HACK ?? null, document.querySelectorAll(".trang iframe, .trang script").length, [...document.querySelectorAll(".tho *")].some((x) => getComputedStyle(x).position === "fixed")]), [null, 0, false]);
  },
  async mdx() {
    const T = "D:\\Tai lieu\\bai.mdx", p = await trang(nguon_mdx, undefined, {}, T); await p.waitForSelector(".tp-khung");
    la("mdx mở ra không đổi chữ", await chu(p), nguon_mdx); la("mdx không báo lỗi", await p.locator("#ch-loi").isVisible(), false);
    la("thành phần hiện nội dung", await p.evaluate(() => [document.querySelector(".tp-tieu").textContent, document.querySelector(".tp-con li strong").textContent, document.querySelectorAll(".tp-bang tr").length, document.querySelectorAll(".tp-cay li").length, !!document.querySelector(".tp-trong"), getComputedStyle(document.querySelector(".tho-esm")).display]), ["Triết lý Tổ chức", "tính cấp bách", 2, 4, true, "none"]);
    await p.screenshot({ path: `${ra}/13_mdx_doc.png` }); await p.evaluate(() => (document.querySelector("#khung-soan").scrollTop = 640)); await p.waitForTimeout(120); await p.screenshot({ path: `${ra}/14_mdx_doc_duoi.png` });
    await p.keyboard.press("Control+f"); await p.keyboard.type("cap bach"); await p.waitForTimeout(80); la("tìm thấy chữ trong thành phần", await p.locator(".tho-jsx.thay").count(), 1); await p.keyboard.press("Escape");
    await p.keyboard.press("Control+2"); await dat_tro(p, "Đoạn mở có "); await p.keyboard.type("a<b {c} "); la("gõ < và { trong mdx được thoát", khac(nguon_mdx, await chu(p))[1][0].startsWith("Đoạn mở có a\\<b \\{c} <mark data-type=\"ai\">thẻ màu</mark>")); for (let i = 0; i < 9 && (await chu(p)) !== nguon_mdx; i++) await p.keyboard.press("Control+z"); la("hoàn tác hết trong mdx", await chu(p), nguon_mdx);
    await dat_tro(p, "Đoạn mở", true); await p.click('#thanh [title="Màu chữ"]'); await p.click('.o-mau [title="Đỏ"]'); la("màu chữ viết kiểu JSX", (await chu(p)).includes('<span style={{ color: "#c0392b" }}>Đoạn mở</span> có')); la("màu chữ hiện ra", await p.evaluate(() => getComputedStyle([...document.querySelectorAll(".trang span")].find((x) => x.textContent === "Đoạn mở")).color), "rgb(192, 57, 43)"); await p.keyboard.press("Control+z");
    await p.locator(".tho-jsx").first().dblclick(); la("nháy đúp để sửa thành phần", await p.locator(".hop h2").textContent(), "Thành phần InfoRow"); await p.locator(".hop textarea").fill('<InfoRow title="Mới">\n  chữ\n'); await p.locator(".hop .chinh").click(); await p.waitForTimeout(80); la("thẻ sai thì chưa nhận", (await p.locator(".hop p").textContent()).startsWith("Chưa đúng cú pháp")); await p.locator(".hop textarea").fill('<InfoRow title="Mới">\n  chữ\n</InfoRow>'); await p.locator(".hop .chinh").click(); await p.waitForTimeout(80); la("sửa thành phần chỉ đổi đúng khối đó", khac(nguon_mdx, await chu(p))[1], ['<InfoRow title="Mới">', "  chữ"]);
    await p.keyboard.press("Control+z"); await p.keyboard.press("Control+3"); await p.waitForTimeout(150); const truoc = await p.locator(".tp-khung").count();
    await p.evaluate(() => { const v = __app.ma, i = v.state.doc.toString().indexOf("<SoDoDong"); v.focus(); v.dispatch({ selection: { anchor: i } }); }); await p.keyboard.type("<Moi"); await p.waitForTimeout(700); la("gõ dở thẻ: báo dòng sai, bản định dạng chờ", [await p.locator("#ch-loi").isVisible(), await p.locator(".tp-khung").count()], [true, truoc]);
    await p.screenshot({ path: `${ra}/15_mdx_dang_go.png` }); await p.keyboard.type(' title="Khung mới" />\n\n'); await p.waitForTimeout(700); la("gõ xong thẻ: hiện khung", [await p.locator("#ch-loi").isVisible(), await p.locator(".tp-tieu", { hasText: "Khung mới" }).count()], [false, 1]);
    await p.keyboard.type("<Hong"); await p.waitForTimeout(500); const s1 = await chu(p); await dat_tro(p, "Mục một"); await p.keyboard.type("!"); const s2 = await chu(p); la("tệp đang sai vẫn không mất chữ đã gõ ở mã", [s2.includes("<Hong"), s2.length - s1.length], [true, 1]);
    const h = await trang("a\n\n<A>\n\nb\n", undefined, {}, T); la("mở tệp mdx sai cú pháp vẫn đọc được", [await h.textContent("#ch-loi") === "MDX sai cú pháp ở dòng 3", (await h.textContent(".trang")).includes("b"), await chu(h)], [true, true, "a\n\n<A>\n\nb\n"]);
    const t = await trang(nguon_mdx, undefined, { chu_de: "toi" }, T); await t.waitForSelector(".tp-khung"); await t.evaluate(() => (document.querySelector("#khung-soan").scrollTop = 420)); await t.waitForTimeout(120); await t.screenshot({ path: `${ra}/16_mdx_toi.png` });
    const x = await trang('<div style={{ position: "fixed", inset: 0 }} onClick={() => { window.HACK = 1 }} className="phu">che</div>\n\n<A title="<img src=x onerror=window.HACK=2><b class=phu>k</b>" />\n\n<a href="javascript:window.HACK=3">z</a>\n', undefined, {}, T); await x.waitForTimeout(200); la("mã trong mdx không chạy, không mượn được kiểu của ứng dụng", await x.evaluate(() => [window.HACK ?? null, document.querySelectorAll(".trang .phu").length, [...document.querySelectorAll(".tho *")].some((e) => getComputedStyle(e).position === "fixed")]), [null, 0, false]);
  },
  async mau() {
    const p = await trang(); await p.waitForSelector(".co-hinh"); const m = () => p.evaluate(() => [getComputedStyle(document.querySelector(".trang h1")).color, getComputedStyle(document.body).backgroundColor, document.querySelector(".so-do svg").outerHTML.includes(getComputedStyle(document.documentElement).getPropertyValue("--nhan").trim())]);
    const goc_ = await m(); await p.click("#nut-them-nua"); la("theo Windows, tám màu sẵn và một ô tự chọn", await p.locator(".o-nhan > *").count(), 10); await p.click('.o-nhan [title="Xanh lá"]'); await p.waitForTimeout(900); const la_ = await m(); la("đổi màu cả chữ, nền và sơ đồ", [la_[0] !== goc_[0], la_[1] !== goc_[1], la_[2]], [true, true, true]); await p.screenshot({ path: `${ra}/17_mau_xanh_la.png` });
    await p.evaluate(() => { const o = document.querySelector(".o-nhan input"); o.focus(); window.dispatchEvent(new Event("blur")); }); la("mở bảng màu hệ thống không mất menu", await p.locator(".o-nhan").count(), 1); await p.evaluate(() => { const o = document.querySelector(".o-nhan input"); o.value = "#ffd400"; o.dispatchEvent(new Event("input")); }); await p.waitForTimeout(700); la("màu tự chọn được nhớ", await p.evaluate(() => JSON.parse(localStorage.cai_dat).mau), "#ffd400"); await p.screenshot({ path: `${ra}/18_mau_vang.png` });
    await p.click('.o-nhan [title="Mực tím"]'); await p.waitForTimeout(900); la("trở về màu gốc", await m(), goc_);
    const t = await trang(nguon, undefined, { chu_de: "toi", mau: "#b4540f" }); await t.waitForSelector(".co-hinh"); await t.click("#nut-them-nua"); await t.screenshot({ path: `${ra}/19_mau_cam_toi.png` });
  },
  async mau_may() {
    const nhan = (p) => p.evaluate(() => [__app.cd?.mau ?? JSON.parse(localStorage.cai_dat).mau, getComputedStyle(document.documentElement).getPropertyValue("--nhan").trim()]);
    const p = await trang(nguon, undefined, { chu_de: "may" }, undefined, "#2d7d9a"); await p.waitForSelector(".co-hinh"); const a = await nhan(p); la("mặc định theo màu Windows", [a[0], a[1] !== "#5f3dab"], ["may", true]);
    await p.click("#nut-them-nua"); la("ô Theo Windows đang được chọn", await p.locator(".o-nhan .bat").evaluateAll((x) => x.map((e) => e.title)), ["Theo Windows"]); await p.screenshot({ path: `${ra}/20_mau_theo_may.png` }); await p.keyboard.press("Escape");
    await p.evaluate(() => { window.__may = "#c42b1c"; window.dispatchEvent(new Event("focus")); }); await p.waitForTimeout(700); const b = await nhan(p); la("đổi màu Windows thì ứng dụng theo", b[1] !== a[1]);
    await p.click("#nut-them-nua"); await p.click('.o-nhan [title="Xanh lá"]'); const c = await nhan(p); await p.evaluate(() => { window.__may = "#2d7d9a"; window.dispatchEvent(new Event("focus")); }); await p.waitForTimeout(150); la("đã chọn màu riêng thì không chạy theo Windows", await nhan(p), c);
    await p.click('.o-nhan [title="Theo Windows"]'); la("bấm Theo Windows thì trở về", (await nhan(p))[0], "may");
    const cu = await trang(nguon, undefined, { mau: "#5f3dab" }, undefined, "#2d7d9a"); la("cài đặt bản cũ chưa chọn màu chuyển sang theo Windows", (await nhan(cu))[0], "may");
    const xa = await trang(nguon, undefined, { mau: "#1f7a45" }, undefined, "#2d7d9a"); la("màu đã chọn ở bản cũ được giữ", (await nhan(xa))[0], "#1f7a45");
    const tim = await trang(nguon, undefined, { mau: "#5f3dab", ban: 2 }, undefined, "#2d7d9a"); la("chọn mực tím ở bản mới được giữ", (await nhan(tim))[0], "#5f3dab");
    const ko = await trang(nguon, undefined, {}); la("không đọc được màu Windows thì dùng mực tím", await nhan(ko), ["may", "#5f3dab"]);
    const t = await trang(nguon, undefined, { chu_de: "toi" }, undefined, "#2d7d9a"); await t.waitForSelector(".co-hinh"); await t.screenshot({ path: `${ra}/21_mau_theo_may_toi.png` });
  },
  async nang() {
    const than = nguon.split("---\n").slice(2).join("---\n").replace(/```mermaid[\s\S]*?```/, "").replace(/\[\^1\](: .*)?/g, ""), to = than.repeat(Math.ceil(260000 / than.length)); const t = Date.now(); const p = await trang(to); const mo = Date.now() - t; await p.keyboard.press("Control+2"); await p.waitForTimeout(500); await dat_tro(p, "Cấp hai");
    const ms = await p.evaluate(() => { const v = __app.soan, a = []; for (let i = 0; i < 12; i++) { const t = performance.now(); v.dispatch(v.state.tr.insertText("x")); void v.dom.offsetHeight; a.push(performance.now() - t); } return a.sort((x, y) => x - y)[6]; }); console.log(`  tệp ${(to.length / 1024) | 0} KB: mở ${mo} ms, mỗi phím ${ms.toFixed(1)} ms`); la("tệp lớn gõ vẫn mượt (<60 ms)", ms < 60);
  },
};
const rieng = process.argv[4]; await Promise.all(Object.entries(bai).filter(([t]) => (rieng ? t === rieng : t !== "nang")).map(([t, f]) => f().catch((e) => { hong++; console.log("HỎNG bài", t, e.message.slice(0, 600)); })));
console.log(`Đạt ${dat}, hỏng ${hong}`); await tr.close(); sv.close(); process.exit(hong ? 1 : 0);
