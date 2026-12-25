// Markdown Editor: thẻ tệp, bốn chế độ xem, đồng bộ hai khung, lưu tệp.
import { goi, nghe, cua, nghe_tha, thuMuc, tenTep, tuongDoi } from "./cau.js";
import { phanTich, thanhChu, chuyenNho, thoiQuen, napMdx, loiMdx, mdxRaChu } from "./md.js";
import { boMau, mauThat, TIM, goc as bo_goc } from "./mau.js";
import { taoTrangThai, taoKhung, dangO, lenh, khoaTim, schema, TextSelection } from "./soan.js";
import { taoTrangThaiMa, taoKhungMa, datChu, tu, undo, redo, openSearchPanel } from "./ma.js";
import { dungThanh, veThanh, moMenu, hop, mach, hinh, menuChen } from "./noi.js";

const $ = (s) => document.querySelector(s);
const luuTru = { doc: (k, m) => { try { return JSON.parse(localStorage.getItem(k)) ?? m; } catch { return m; } }, ghi: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
export const cd = { chu_de: "may", mau: "may", phong: "khong", co: 16.5, rong: "47rem", muc_luc: true, tu_luu: false, chia: 48, ...luuTru.doc("cai_dat", {}) };
// Bản 1.1 trở về trước luôn ghi mực tím dù người dùng chưa chọn màu: chuyển một lần sang màu của Windows.
if (!cd.ban) { cd.ban = 2; if (cd.mau === TIM) cd.mau = "may"; }

let the = [], dang = null, che_do = "doc", so = 0;
let ma, soan, dau = [], hen = 0, lech = false, doi_the = false;

// ---------------------------------------------------------------- đồng bộ hai khung

/** Đọc chữ nguồn của một thẻ. Tệp .mdx đang sai cú pháp thì đọc như markdown thường và ghi lại chỗ sai. */
function docChu(t, chu, cho_phep_cho) {
  t.loi = null;
  if (!t.quen.mdx) return phanTich(chu);
  try { return phanTich(chu, undefined, true); } catch (e) {
    t.loi = loiMdx(e);
    return cho_phep_cho ? null : phanTich(chu);
  }
}
const laMdx = (p) => /\.mdx$/i.test(p || "");

function nhanSoan(tr) {
  // Khung mã còn thay đổi chưa đưa sang: đưa sang trước, bỏ thao tác vừa rồi vì nó dựa trên bản cũ.
  if (lech && tr.docChanged && !tr.getMeta("tuMa")) { dongBo(); return; }
  const st = soan.state.apply(tr);
  soan.updateState(st);
  if (tr.docChanged && !tr.getMeta("tuMa")) {
    const r = thanhChu(st.doc, dang.quen); dau = r.dau;
    datChu(ma, r.chu, "soan", tr.getMeta("paste") ? "input.paste" : tr.getMeta("uiEvent") ? "input.drop" : "input.type");
  }
  if (tr.docChanged) henPhu();
  veThanh(dangO(st), st); menuChen.xem(soan, che_do);
}

function nhanMa(u) {
  if (!u.docChanged || doi_the) return;
  const nguon = u.transactions.map((t) => t.annotation(tu)).find(Boolean);
  if (nguon !== "soan") { lech = true; clearTimeout(hen); if (che_do === "song" || che_do === "ma") hen = setTimeout(() => dongBo(false, true), dang.nang); }
  trangThaiLuu();
}

/** Đưa thay đổi ở khung mã sang khung định dạng, chỉ thay những khối khác nhau.
 *  `cho_phep_cho`: đang gõ dở một thẻ MDX thì khoan, giữ bản định dạng cũ tới khi thẻ hợp lệ. */
function dongBo(dat_con_tro, cho_phep_cho) {
  clearTimeout(hen);
  if (!lech || !dang) return;
  const t0 = performance.now(), chu = ma.state.doc.toString();
  const moi = docChu(dang, chu, cho_phep_cho), cu = soan.state.doc; veLoi();
  if (!moi) return;
  lech = false;
  let a = 0, x = cu.childCount, y = moi.childCount; const n = Math.min(x, y);
  while (a < n && cu.child(a).eq(moi.child(a))) a++;
  while (x > a && y > a && cu.child(x - 1).eq(moi.child(y - 1))) { x--; y--; }
  if (x > a || y > a) {
    let tu_ = 0; for (let i = 0; i < a; i++) tu_ += cu.child(i).nodeSize;
    let den = tu_; for (let i = a; i < x; i++) den += cu.child(i).nodeSize;
    const nut = []; for (let i = a; i < y; i++) nut.push(moi.child(i));
    const khac = cu.content.findDiffEnd(moi.content);
    const tr = soan.state.tr.replaceWith(tu_, den, nut).setMeta("tuMa", true).setMeta("addToHistory", false);
    if (dat_con_tro === true && khac) tr.setSelection(TextSelection.near(tr.doc.resolve(Math.max(0, Math.min(tr.doc.content.size, khac.b))), -1)).scrollIntoView();
    soan.dispatch(tr);
  }
  chuyenNho(soan.state.doc, moi);
  dau = thanhChu(soan.state.doc, dang.quen).dau;
  dang.nang = Math.min(1500, Math.max(90, (performance.now() - t0) * 3));
}
const hoanTac = (h) => { h(ma); dongBo(true); };

// ---------------------------------------------------------------- cuộn cùng nhau

let tay = "soan", cuon_luc = 0;
function viTriSoan() {
  const k = $("#khung-soan"), y = k.scrollTop, c = soan.dom.children;
  let lo = 0, hi = Math.min(c.length, dau.length) - 1;
  if (hi < 0) return { i: 0, f: 0 };
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (c[m].offsetTop <= y + 1) lo = m; else hi = m - 1; }
  const h = (c[lo + 1]?.offsetTop ?? c[lo].offsetTop + c[lo].offsetHeight) - c[lo].offsetTop;
  return { i: lo, f: Math.min(1, Math.max(0, (y - c[lo].offsetTop) / (h || 1))), dau: y < 4 };
}
function viTriMa() {
  const y = ma.scrollDOM.scrollTop, b = ma.lineBlockAtHeight(Math.max(0, y - ma.documentPadding.top)), len = ma.state.doc.length;
  const p = b.from + Math.min(1, Math.max(0, (y - ma.documentPadding.top - b.top) / (b.height || 1))) * (b.length + 1);
  let i = dau.findLastIndex((d) => d <= p); if (i < 0) i = 0;
  const e = dau[i + 1] ?? len;
  return { i, f: Math.min(1, Math.max(0, (p - (dau[i] ?? 0)) / (e - (dau[i] ?? 0) || 1))), dau: y < 4 };
}
function cuonSoan(v) {
  const c = soan.dom.children[Math.min(v.i, soan.dom.children.length - 1)]; if (!c) return;
  const ke = soan.dom.children[v.i + 1]?.offsetTop ?? c.offsetTop + c.offsetHeight;
  $("#khung-soan").scrollTop = v.dau ? 0 : c.offsetTop + (ke - c.offsetTop) * v.f;
}
function cuonMa(v) {
  const len = ma.state.doc.length, a = Math.min(len, dau[v.i] ?? 0), e = Math.min(len, dau[v.i + 1] ?? len);
  const p = Math.round(a + (e - a) * v.f), b = ma.lineBlockAt(Math.min(len, p));
  ma.scrollDOM.scrollTop = v.dau ? 0 : ma.documentPadding.top + b.top + (b.length ? ((p - b.from) / b.length) * b.height : 0);
}
function khiCuon(ben) {
  if (ben === "soan") henMucLuc();
  if (che_do !== "song" || tay !== ben || performance.now() - cuon_luc < 8) return;
  requestAnimationFrame(() => { cuon_luc = performance.now(); if (ben === "soan") cuonMa(viTriSoan()); else cuonSoan(viTriMa()); });
}

// ---------------------------------------------------------------- chế độ xem

export function datCheDo(m) {
  if (dang && m !== che_do) {
    const v = che_do === "ma" || (che_do === "song" && tay === "ma") ? viTriMa() : viTriSoan();
    if (m !== "ma") dongBo();
    che_do = m; document.body.dataset.cheDo = m;
    soan.setProps({ editable: suaDuoc });
    soan.updateState(soan.state);
    soan.dom.querySelectorAll(".khoi-ma-dau input").forEach((o) => { o.readOnly = !suaDuoc(); });
    ma.requestMeasure();
    requestAnimationFrame(() => { if (m !== "ma") cuonSoan(v); if (m !== "doc" && m !== "soan") { ma.measure?.(); cuonMa(v); } });
    dang.che_do = m;
    if (m === "ma") ma.focus(); else if (m !== "doc") soan.focus();
    veThanh(dangO(soan.state), soan.state);
  }
  che_do = m; document.body.dataset.cheDo = m; tay = m === "ma" ? "ma" : "soan";
  document.querySelectorAll("#che-do button").forEach((b) => b.setAttribute("aria-checked", b.dataset.cd === m));
}
const suaDuoc = () => che_do !== "doc" && !dang?.chi_doc;

// ---------------------------------------------------------------- thẻ

function taoThe(t) {
  const chu = t.chu ?? "";
  const quen = { ...thoiQuen(chu), mdx: laMdx(t.duong) }, x = { quen, loi: null }, doc = docChu(x, chu);
  return { id: ++so, duong: null, crlf: false, bom: false, dau: null, chi_doc: null, che_do: "doc", ...t, goc: chu, ...x, nang: 120, pm: taoTrangThai(doc, nguCanh), cm: taoTrangThaiMa(chu, !!t.chi_doc, nhanMa), cuon: { i: 0, f: 0, dau: true } };
}
const tenThe = (t) => (t.duong ? tenTep(t.duong) : t.ten || "Chưa đặt tên");
const daSua = (t) => !t.chi_doc && (t === dang ? ma.state.doc : t.cm.doc).toString() !== t.goc;

function catThe() {
  if (!dang) return;
  dongBo();
  dang.cuon = che_do === "ma" ? viTriMa() : viTriSoan(); dang.pm = soan.state; dang.cm = ma.state;
}
function chonThe(t) {
  if (t === dang) return;
  catThe();
  dang = t; doi_the = true; lech = false;
  document.body.classList.toggle("trong-khong", !t);
  if (t) {
    che_do = t.che_do; document.body.dataset.cheDo = che_do;
    ma.setState(t.cm); soan.updateState(t.pm);
    dau = thanhChu(t.pm.doc, t.quen).dau;
    datCheDo(t.che_do);
    const v = t.cuon; $("#khung-soan").scrollTop = 0; requestAnimationFrame(() => { if (t === dang) { cuonSoan(v); if (che_do !== "doc") cuonMa(v); } });
    if (che_do === "doc") soan.dom.focus({ preventScroll: true });
    veThanh(dangO(t.pm), t.pm);
  } else veChao();
  doi_the = false;
  dongTim(); veThe(); phu(); trangThaiLuu(); veBao();
}
function veThe() {
  $("#cac-the").replaceChildren(...the.map((t) => {
    const d = document.createElement("div"); d.className = `the-tep${t === dang ? " dang" : ""}${daSua(t) ? " sua" : ""}`; d.role = "tab"; d.ariaSelected = t === dang; d.title = t.duong || tenThe(t);
    const s = document.createElement("span"); s.textContent = tenThe(t);
    const x = document.createElement("button"); x.innerHTML = hinh("x"); x.title = "Đóng (Ctrl+W)"; x.onclick = (e) => { e.stopPropagation(); dongThe(t); };
    d.append(s, x); d.onmousedown = (e) => { if (e.button === 0 && !x.contains(e.target)) chonThe(t); if (e.button === 1) { e.preventDefault(); dongThe(t); } };
    return d;
  }));
  cua.setTitle(dang ? `${tenThe(dang)} - Markdown Editor` : "Markdown Editor");
}

async function moTep(p, kieu = "doc") {
  const co = the.find((t) => t.duong?.toLowerCase() === p.toLowerCase());
  if (co) return chonThe(co);
  try {
    const r = await goi("doc_tep", { duong: p });
    if (laMdx(p)) await napMdx();
    const moi = taoThe({ ...r, che_do: kieu });
    const rong = the.find((t) => !t.duong && !daSua(t) && !t.goc);
    if (rong) the.splice(the.indexOf(rong), 1, moi); else the.push(moi);
    chonThe(moi);
    luuTru.ghi("gan_day", [p, ...luuTru.doc("gan_day", []).filter((x) => x.toLowerCase() !== p.toLowerCase())].slice(0, 12));
  } catch (e) {
    luuTru.ghi("gan_day", luuTru.doc("gan_day", []).filter((x) => x !== p)); if (!dang) veChao();
    await hop({ tua: `Chưa mở được ${tenTep(p)}`, chu: String(e), nut: [["Đóng", null, true]] });
  }
}
export function tepMoi() { const t = taoThe({ chu: "", che_do: "soan" }); the.push(t); chonThe(t); soan.focus(); }
export async function chonMo() { for (const p of await goi("chon_mo", { thuMuc: thuMuc(dang?.duong) })) await moTep(p); }

export async function luu(t = dang, thanh = false) {
  if (!t) return false;
  if (t === dang) dongBo();
  let p = t.duong;
  if (!p || thanh || t.chi_doc) {
    const tua = t === dang && soan.state.doc.firstChild.type === schema.nodes.heading ? soan.state.doc.firstChild.textContent.replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 80) : "";
    p = await goi("chon_luu", { ten: t.duong ? tenTep(t.duong) : `${tua || "Chưa đặt tên"}.md`, thuMuc: thuMuc(t.duong) });
    if (!p) return false;
    if (!/\.[^\\/.]+$/.test(p)) p += ".md";
  }
  const chu = (t === dang ? ma.state.doc : t.cm.doc).toString(), cung = p === t.duong;
  const ghi = (d) => goi("ghi_tep", { duong: p, chu, crlf: t.crlf, bom: t.bom, dau: d });
  try {
    try { t.dau = await ghi(cung ? t.dau : null); }
    catch (e) {
      if (e !== "DA_DOI") throw e;
      const c = await hop({ tua: `${tenTep(p)} đã bị chương trình khác sửa`, chu: "Bản trên đĩa khác bản bạn đang mở. Giữ bản nào?", nut: [["Huỷ", null], ["Lấy bản trên đĩa", "dia"], ["Ghi bản của tôi", "ghi", true]] });
      if (c === "dia") { await napLai(t); return false; }
      if (c !== "ghi") return false;
      t.dau = await ghi(null);
    }
  } catch (e) { await hop({ tua: "Chưa lưu được", chu: String(e), nut: [["Đóng", null, true]] }); return false; }
  if (!cung) {
    if (t.duong) goi("bo_theo", { duong: t.duong });
    // Đổi thư mục thì địa chỉ ảnh đổi, đổi giữa .md và .mdx thì cách đọc đổi: dựng lại thẻ.
    const doi_dir = thuMuc(p) !== thuMuc(t.duong) || laMdx(p) !== !!t.quen.mdx; if (laMdx(p)) await napMdx();
    t.duong = p; t.chi_doc = null;
    luuTru.ghi("gan_day", [p, ...luuTru.doc("gan_day", []).filter((x) => x !== p)].slice(0, 12));
    if (doi_dir && t === dang) { t.goc = chu; the.splice(the.indexOf(t), 1, dang = null); const m = taoThe({ duong: p, chu, crlf: t.crlf, bom: t.bom, dau: t.dau, che_do: t.che_do }); the[the.indexOf(null)] = m; chonThe(m); }
  }
  t.goc = chu; t.lech_dia = false; t.da_luu = Date.now();
  veThe(); trangThaiLuu(); veBao();
  return true;
}
async function napLai(t) {
  const r = await goi("doc_tep", { duong: t.duong });
  Object.assign(t, { dau: r.dau, crlf: r.crlf, bom: r.bom, lech_dia: false });
  if (t !== dang) { const m = taoThe({ ...r, che_do: t.che_do }); Object.assign(t, { pm: m.pm, cm: m.cm, goc: m.goc, loi: m.loi }); }
  else { t.goc = r.chu; const v = che_do === "ma" ? viTriMa() : viTriSoan(); datChu(ma, r.chu, "dia"); dongBo(); if (che_do !== "ma") cuonSoan(v); }
  veThe(); trangThaiLuu(); veBao();
}
/** Hỏi lưu rồi đóng. Trả false nếu người dùng đổi ý. */
async function dongThe(t, chi_hoi) {
  if (daSua(t)) {
    chonThe(t);
    const c = await hop({ tua: `Lưu thay đổi của ${tenThe(t)}?`, chu: "Không lưu thì những gì vừa sửa sẽ mất.", nut: [["Huỷ", null], ["Không lưu", "bo"], ["Lưu", "luu", true]] });
    if (!c || (c === "luu" && !(await luu(t)))) return false;
  }
  if (chi_hoi) return true;
  if (t.duong) goi("bo_theo", { duong: t.duong });
  const i = the.indexOf(t); the.splice(i, 1);
  if (t === dang) { dang = null; const k = the[Math.min(i, the.length - 1)]; if (k) chonThe(k); else { dang = undefined; chonThe(null); } } else veThe();
  return true;
}
async function dongHet() {
  for (const t of [...the]) if (!(await dongThe(t, true))) return false;
  the.forEach((t) => t.duong && goi("bo_theo", { duong: t.duong }));
  the = []; dang = undefined; chonThe(null); return true;
}

// ---------------------------------------------------------------- phần phụ: mục lục, đếm chữ, thông báo

let hen_phu = 0, hen_ml = 0, tieu_de = [];
const henPhu = () => { clearTimeout(hen_phu); hen_phu = setTimeout(() => { if (dang?.quen.mdx && !lech) kiemMdx(); phu(); }, 250); };
/** Sửa ở khung định dạng cũng có thể làm sai hoặc làm đúng lại cú pháp MDX của cả tệp. */
function kiemMdx() {
  const cu = dang.loi; if (docChu(dang, ma.state.doc.toString(), true) && cu) { lech = true; dongBo(); }
  veLoi();
}
function phu() {
  const ml = $("#muc-luc"); if (!dang) return;
  tieu_de = []; let chu = 0;
  soan.state.doc.descendants((n, p) => { if (n.type === schema.nodes.heading && n.textContent.trim()) tieu_de.push({ p, cap: n.attrs.level, ten: n.textContent }); if (n.isTextblock) { chu += (n.textContent.match(/[\p{L}\p{N}]+/gu) || []).length; return false; } if (n.attrs.kieu === "jsx") chu += (mdxRaChu(n.attrs.value).match(/[\p{L}\p{N}]+/gu) || []).length; return true; });
  const nho = Math.min(...tieu_de.map((x) => x.cap), 6);
  ml.replaceChildren(...(tieu_de.length ? tieu_de.map((x) => { const a = document.createElement("a"); a.textContent = a.title = x.ten; a.href = "#"; a.className = `cap${x.cap - nho}`; a.style.setProperty("--cap", x.cap - nho); a.onclick = (e) => { e.preventDefault(); toiMuc(x); }; return a; }) : [Object.assign(document.createElement("p"), { textContent: "Tài liệu chưa có tiêu đề." })]));
  document.body.classList.toggle("co-muc-luc", cd.muc_luc && tieu_de.length > 1);
  $("#nut-muc-luc").classList.toggle("bat", cd.muc_luc);
  $("#ch-so").textContent = `${chu.toLocaleString("vi")} chữ, đọc khoảng ${Math.max(1, Math.round(chu / 230))} phút`;
  sangMucLuc();
}
function toiMuc(x) { const d = soan.nodeDOM(x.p); if (che_do === "ma") { const i = soan.state.doc.resolve(x.p).index(0); cuonMa({ i, f: 0 }); } else { tay = "soan"; $("#khung-soan").scrollTo({ top: d.offsetTop - 14 }); } }
const henMucLuc = () => { hen_ml ||= requestAnimationFrame(() => { hen_ml = 0; sangMucLuc(); }); };
function sangMucLuc() {
  const y = $("#khung-soan").scrollTop + 60; let k = 0;
  tieu_de.forEach((x, i) => { const d = soan.nodeDOM(x.p); if (d?.offsetTop <= y) k = i; });
  [...$("#muc-luc").querySelectorAll("a")].forEach((a, i) => { const b = i === k; if (b !== a.classList.contains("dang")) { a.classList.toggle("dang", b); if (b) a.scrollIntoView({ block: "nearest" }); } });
}
function veLoi() {
  const l = dang?.loi, o = $("#ch-loi"); o.hidden = !l; if (!l) return;
  o.textContent = `MDX sai cú pháp ở dòng ${l.dong}`; o.title = `${l.chu}\nBấm để tới dòng này trong mã nguồn.`;
}
function toiLoi() {
  const l = dang?.loi; if (!l) return; if (che_do !== "song") datCheDo("ma");
  const d = ma.state.doc.line(Math.min(ma.state.doc.lines, Math.max(1, l.dong))); ma.focus(); ma.dispatch({ selection: { anchor: d.from }, scrollIntoView: true });
}
let hen_luu = 0;
function trangThaiLuu() {
  veLoi();
  if (!dang) { $("#ch-duong").textContent = $("#ch-so").textContent = $("#ch-luu").textContent = ""; return; }
  const s = daSua(dang);
  $("#ch-duong").textContent = dang.duong || "Chưa lưu vào đâu";
  $("#ch-luu").textContent = dang.chi_doc ? "Chỉ đọc" : s ? "Chưa lưu" : dang.duong ? "Đã lưu" : "";
  $("#cac-the .dang")?.classList.toggle("sua", s);
  clearTimeout(hen_luu); if (s && cd.tu_luu && dang.duong && !dang.lech_dia) { const t = dang; hen_luu = setTimeout(() => t === dang && daSua(t) && luu(t), 1500); }
}
function veBao() {
  const b = []; const hang = (chu, ...nut) => { const d = document.createElement("div"); d.append(Object.assign(document.createElement("span"), { textContent: chu }), ...nut.map(([t, f]) => Object.assign(document.createElement("button"), { className: "nut-chu", textContent: t, onclick: f }))); b.push(d); };
  if (dang?.chi_doc) hang(`${dang.chi_doc} nên chỉ mở để đọc. Muốn sửa thì lưu thành bản UTF-8.`, ["Lưu thành…", () => luu(dang, true)]);
  if (dang?.lech_dia) hang("Tệp vừa bị chương trình khác sửa, trong khi bạn có thay đổi chưa lưu.", ["Lấy bản trên đĩa", () => napLai(dang)], ["Giữ bản của tôi", () => { dang.lech_dia = false; veBao(); }]);
  $("#bao").replaceChildren(...b);
}
function veChao() {
  const c = document.createElement("div"); c.innerHTML = "<h1>Markdown Editor</h1><p>Mở một tệp .md hoặc .mdx để đọc, hoặc kéo tệp thả vào đây.</p><div class=hang></div>";
  const nut = (t, f, k) => Object.assign(document.createElement("button"), { className: `nut-chu${k ? " chinh" : ""}`, textContent: t, onclick: f });
  c.querySelector(".hang").append(nut("Mở tệp", chonMo, true), nut("Tệp mới", tepMoi));
  const g = luuTru.doc("gan_day", []);
  if (g.length) { c.append(Object.assign(document.createElement("h2"), { textContent: "Mở gần đây" })); for (const p of g) { const b = Object.assign(document.createElement("button"), { className: "gan", onclick: () => moTep(p) }); b.append(Object.assign(document.createElement("b"), { textContent: tenTep(p) }), Object.assign(document.createElement("small"), { textContent: thuMuc(p) })); c.append(b); } }
  $("#chao").replaceChildren(c);
}

// ---------------------------------------------------------------- tìm và thay

const o_tim = $("#tim");
function dungTim() {
  o_tim.innerHTML = `<input placeholder="Tìm (gõ không dấu cũng được)" aria-label="Tìm"><div><span></span><button class=nut title="Trước (Shift+Enter)">${hinh("chevron-up")}</button><button class=nut title="Sau (Enter)">${hinh("chevron-down")}</button><button class=nut title="Đóng (Esc)">${hinh("x")}</button></div><input placeholder="Thay bằng" aria-label="Thay bằng"><div><button class="nut-chu">Thay</button><button class="nut-chu">Thay hết</button></div>`;
  const [q, r] = o_tim.querySelectorAll("input"), [tr, sa, x, t1, th] = o_tim.querySelectorAll("button"), dem = o_tim.querySelector("span");
  const s = () => khoaTim.getState(soan.state);
  const ve = () => { const k = s(); dem.textContent = k.q ? (k.kq.length ? `${k.i + 1}/${k.kq.length}` : "Không có") : ""; const m = k.kq[k.i]; if (m?.khoi) soan.nodeDOM(m.from)?.scrollIntoView({ block: "center" }); else if (m) { const e = soan.domAtPos(m.from).node; (e.nodeType === 1 ? e : e.parentElement).scrollIntoView({ block: "center" }); } };
  const di = (d) => { const k = s(); if (k.kq.length) soan.dispatch(soan.state.tr.setMeta(khoaTim, { i: (k.i + d + k.kq.length) % k.kq.length })); ve(); };
  q.oninput = () => { soan.dispatch(soan.state.tr.setMeta(khoaTim, { q: q.value, tu: soan.state.selection.from })); ve(); };
  tr.onclick = () => di(-1); sa.onclick = () => di(1); x.onclick = dongTim;
  o_tim.onkeydown = (e) => { if (e.key === "Escape") dongTim(); else if (e.key === "Enter" && e.target === q) di(e.shiftKey ? -1 : 1); else if (e.key === "Enter" && e.target === r) t1.click(); };
  const thay = (ds) => { const tx = soan.state.tr; for (const m of ds.filter((x) => !x.khoi).reverse()) { const mk = tx.doc.resolve(m.from + 1).marks(); if (r.value) tx.replaceWith(m.from, m.to, schema.text(r.value, mk)); else tx.delete(m.from, m.to); } soan.dispatch(tx); ve(); };
  t1.onclick = () => { const k = s(); if (k.kq[k.i]?.khoi) mach("Chữ này nằm trong thành phần, nháy đúp vào khung để sửa"); else if (k.kq[k.i]) thay([k.kq[k.i]]); }; th.onclick = () => { const k = s().kq, n = k.filter((x) => !x.khoi).length, b = k.length - n; thay(k); if (k.length) mach(`Đã thay ${n} chỗ${b ? `, còn ${b} khung thành phần phải sửa tay` : ""}`); };
  o_tim.mo = () => { const sua = suaDuoc(); r.hidden = r.nextElementSibling.hidden = !sua; o_tim.hidden = false; const c = soan.state.doc.textBetween(soan.state.selection.from, soan.state.selection.to, " "); if (c && c.length < 60) q.value = c; q.focus(); q.select(); q.oninput(); };
}
function moTim() { if (!dang) return; if (che_do === "ma" || (che_do === "song" && ma.hasFocus)) openSearchPanel(ma); else o_tim.mo(); }
function dongTim() { if (o_tim.hidden) return; o_tim.hidden = true; if (dang) { soan.dispatch(soan.state.tr.setMeta(khoaTim, { q: "" })); soan.dom.focus({ preventScroll: true }); } }

// ---------------------------------------------------------------- việc của khung soạn

async function suaLienKet() {
  const s = soan.state, L = schema.marks.link; let { from, to, empty, $from } = s.selection;
  const cu = dangO(s).href; const co = L.isInSet(empty ? $from.marks() : s.doc.rangeHasMark(from, to, L) ? s.doc.resolve(from + 1).marks() : []);
  if (co && empty) { const cha = $from.parent, i = $from.index(); let a = i, b = i, p = $from.start(); while (a > 0 && co.isInSet(cha.child(a - 1).marks)) a--; while (b < cha.childCount && co.isInSet(cha.child(b).marks)) b++; for (let k = 0; k < a; k++) p += cha.child(k).nodeSize; from = p; for (let k = a; k < b; k++) p += cha.child(k).nodeSize; to = p; }
  const chu = s.doc.textBetween(from, to, " ");
  const r = await hop({ tua: cu ? "Sửa liên kết" : "Chèn liên kết", o: [["chu", "Chữ hiển thị", chu], ["href", "Địa chỉ web hoặc đường dẫn tệp", cu || ""]], nut: [["Huỷ", null], ...(cu ? [["Bỏ liên kết", "bo"]] : []), ["Xong", "ok", true]] });
  soan.focus(); if (!r) return;
  const tr = soan.state.tr.removeMark(from, to, L);
  if (r.nut === "ok" && r.href.trim()) { const h = r.href.trim(), m = L.create({ href: /^[\w-]+(\.[\w-]+)+(\/|$)/.test(h) && !/\.(mdx?|png|jpe?g|pdf|txt)$/i.test(h) ? `https://${h}` : h }), t = r.chu || h; if (t === chu && to > from) tr.addMark(from, to, m); else tr.replaceWith(from, to, schema.text(t, m.addToSet($from.marks().filter((x) => x.type !== L)))); }
  soan.dispatch(tr);
}
async function suaTho(n, p) {
  const k = n.attrs.kieu;
  const mdx = dang.quen.mdx && !["toan", "yaml", "toml", "dn"].includes(k) && n.type.name !== "math_inline";
  const tua = n.type.name === "math_inline" || k === "toan" ? "Công thức LaTeX" : k === "esm" ? "Lệnh import, export" : k === "bt" || n.attrs.value[0] === "{" ? "Biểu thức" : mdx ? `Thành phần ${/^<([\w.:-]*)/.exec(n.attrs.value)?.[1] || ""}` : k === "yaml" || k === "toml" ? "Thông tin đầu tệp" : k === "dn" ? "Định nghĩa liên kết" : "HTML";
  let r, v = n.attrs.value, loi = "";
  for (;;) {
    r = await hop({ tua, chu: loi, o: [["v", "", v, true]], nut: [["Huỷ", null], ["Xong", "ok", true]] });
    if (!r || !mdx) break;
    try { phanTich(r.v, undefined, true); break; } catch (e) { v = r.v; const l = loiMdx(e); loi = `Chưa đúng cú pháp ở dòng ${l.dong}. ${l.chu}`; }
  }
  soan.focus(); if (r && soan.state.doc.nodeAt(p)?.type === n.type) soan.dispatch(soan.state.tr.setNodeAttribute(p, "value", r.v));
}
async function suaAnh(n, p) {
  const r = await hop({ tua: "Ảnh", o: [["src", "Đường dẫn hoặc địa chỉ web", n.attrs.src], ["alt", "Mô tả ảnh", n.attrs.alt]], nut: [["Huỷ", null], ["Xong", "ok", true]] });
  soan.focus(); if (r) soan.dispatch(soan.state.tr.setNodeMarkup(p, null, { ...n.attrs, src: r.src, alt: r.alt, ref: null }));
}
const chenNut = (n) => { soan.focus(); lenh.chen(n)(soan.state, soan.dispatch); };
const anhCua = (p) => schema.nodes.image.create({ src: tuongDoi(p, thuMuc(dang.duong)), alt: tenTep(p).replace(/\.[^.]+$/, "") });
export async function chenAnh() { const p = await goi("chon_anh"); if (p) chenNut(anhCua(p)); }
async function danAnh(f) {
  if (!dang.duong) { await hop({ tua: "Lưu tệp trước đã", chu: "Ảnh dán được cất vào thư mục images cạnh tệp, nên tệp cần có chỗ trên đĩa.", nut: [["Đóng", null, true]] }); if (!(await luu())) return; }
  const b64 = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(f); });
  const d = new Date(), h = (x) => String(x).padStart(2, "0");
  try { const src = await goi("luu_anh", { tep: dang.duong, ten: `anh-${d.getFullYear()}${h(d.getMonth() + 1)}${h(d.getDate())}-${h(d.getHours())}${h(d.getMinutes())}${h(d.getSeconds())}.${(f.type.split("/")[1] || "png").replace("jpeg", "jpg").replace("svg+xml", "svg")}`, b64 }); chenNut(schema.nodes.image.create({ src, alt: "" })); }
  catch (e) { mach(`Chưa lưu được ảnh: ${e}`); }
}
async function moLienKet(url) {
  if (url.startsWith("#")) {
    const slug = (s) => s.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-"); let k; try { k = decodeURIComponent(url.slice(1)); } catch { k = url.slice(1); }
    const x = tieu_de.find((t) => slug(t.ten) === slug(k)); if (x) toiMuc(x); else mach("Không thấy mục này trong tài liệu"); return;
  }
  try { let u = url.replace(/#.*$/, (m) => (/^https?:/i.test(url) ? m : "")); if (!/^(https?|mailto):/i.test(u)) { try { u = decodeURIComponent(u); } catch { /* giữ */ } u = u.replace(/^file:\/+/i, ""); } const p = await goi("mo_lien_ket", { url: u, thuMuc: thuMuc(dang.duong) }); if (p) moTep(p); } catch (e) { mach(String(e)); }
}
const nguCanh = { view: () => soan, suaDuoc: () => suaDuoc(), mdx: () => !!dang?.quen.mdx, nhan: nhanSoan, hoanTac: () => hoanTac(undo), lamLai: () => hoanTac(redo), suaLienKet, suaTho, suaAnh, danAnh, moLienKet, thuMuc: () => thuMuc(dang?.duong) };

// ---------------------------------------------------------------- cài đặt

const toi_may = matchMedia("(prefers-color-scheme: dark)");
export function apDung(doi = {}) {
  Object.assign(cd, doi); luuTru.ghi("cai_dat", cd);
  const r = document.documentElement, cu = r.dataset.chuDe + r.style.getPropertyValue("--nhan");
  r.dataset.chuDe = cd.chu_de === "may" ? (toi_may.matches ? "toi" : "sang") : cd.chu_de;
  const bo = boMau(mauThat(cd.mau), r.dataset.chuDe) || {}; for (const k of Object.keys(bo_goc.toi)) if (bo[k]) r.style.setProperty(`--${k}`, bo[k]); else r.style.removeProperty(`--${k}`);
  r.dataset.phong = cd.phong; r.style.setProperty("--co", `${cd.co}px`); r.style.setProperty("--rong", cd.rong); r.style.setProperty("--chia", `${cd.chia}%`);
  if (soan && cu !== r.dataset.chuDe + r.style.getPropertyValue("--nhan")) soan.dom.querySelectorAll(".khoi-ma[data-lang=mermaid]").forEach((d) => { const p = soan.posAtDOM(d, 0); const n = soan.state.doc.nodeAt(p - 1); d.pmViewDesc?.spec?.ve?.(n); });
  if (soan && dang) phu();
}
toi_may.onchange = () => apDung();
// Đổi màu nhấn trong Cài đặt Windows rồi quay lại cửa sổ này thì màu theo ngay.
addEventListener("focus", async () => { const m = cd.mau === "may" && (await goi("mau_may")); if (m && m !== window.__MAU_MAY) { window.__MAU_MAY = m; apDung(); } });
const doiCo = (d) => apDung({ co: Math.min(28, Math.max(11, d ? cd.co + d : 16.5)) });
export const viec = {
  luu: () => luu(), luuThanh: () => luu(dang, true), chonMo, tepMoi, in: () => { if (che_do === "ma") datCheDo("doc"); setTimeout(() => window.print(), 80); },
  chepMd: () => { navigator.clipboard.writeText(ma.state.doc.toString()); mach("Đã chép toàn bộ Markdown"); }, hienTep: () => dang?.duong && goi("hien_trong_explorer", { duong: dang.duong }), tim: moTim, doiCo,
  co: () => !!dang, duong: () => dang?.duong,
};

// ---------------------------------------------------------------- khởi động

async function layTepCho() { for (const p of await goi("lay_tep_cho")) { if (p === "?mo") chonMo(); else if (p === "?moi") tepMoi(); else await moTep(p); } }

apDung();
ma = taoKhungMa($("#khung-ma"), taoTrangThaiMa("", false, nhanMa));
soan = taoKhung($("#giay"), taoTrangThai(phanTich(""), nguCanh), nguCanh);
dungThanh($("#thanh"), () => soan, nguCanh); dungTim();
for (const [id, h] of [["nut-muc-luc", "table-of-contents"], ["nut-them", "plus"], ["nut-tim", "search"], ["nut-them-nua", "ellipsis"], ["thu", "minus"], ["phong", "square"], ["dong", "x"]]) $(`#${id}`).innerHTML = hinh(h);
$("#nut-muc-luc").onclick = () => apDung({ muc_luc: !cd.muc_luc }); $("#nut-them").onclick = chonMo; $("#nut-tim").onclick = moTim; $("#nut-them-nua").onclick = (e) => moMenu(e.currentTarget);
$("#thu").onclick = () => cua.minimize(); $("#phong").onclick = () => cua.toggleMaximize();
const xinDong = async () => { if (await dongHet()) goi("an_cua_so"); }; $("#dong").onclick = xinDong;
document.querySelectorAll("#che-do button").forEach((b) => (b.onclick = () => datCheDo(b.dataset.cd)));
$("#khung-soan").addEventListener("scroll", () => khiCuon("soan"), { passive: true }); ma.scrollDOM.addEventListener("scroll", () => khiCuon("ma"), { passive: true });
for (const [el, b] of [[$("#khung-soan"), "soan"], [$("#khung-ma"), "ma"]]) for (const s of ["wheel", "pointerdown", "keydown", "pointerenter"]) el.addEventListener(s, () => { tay = b; }, { passive: true, capture: true });
soan.dom.addEventListener("focus", () => dongBo());
$("#khung-soan").addEventListener("pointerdown", () => dongBo(), true); $("#ch-loi").onclick = toiLoi;
$("#khung-soan").addEventListener("mousedown", (e) => {
  if (!suaDuoc() || (e.target !== soan.dom && e.target.id !== "giay" && e.target.id !== "khung-soan")) return;
  const c = soan.state.doc.lastChild, d = soan.dom.lastElementChild; if (!d || e.clientY < d.getBoundingClientRect().bottom) return;
  e.preventDefault(); const tr = soan.state.tr; if (c.type.name !== "paragraph") tr.insert(tr.doc.content.size, schema.nodes.paragraph.create()); soan.dispatch(tr.setSelection(TextSelection.atEnd(tr.doc))); soan.focus();
});
$("#vach").onpointerdown = (e) => { const v = e.currentTarget, m = $("main").getBoundingClientRect(), l = $("#khung-ma").getBoundingClientRect().left; v.setPointerCapture(e.pointerId); v.onpointermove = (x) => document.documentElement.style.setProperty("--chia", `${(cd.chia = Math.min(75, Math.max(22, ((x.clientX - l) / m.width) * 100)))}%`); v.onpointerup = () => { v.onpointermove = null; apDung(); }; };
addEventListener("wheel", (e) => { if (e.ctrlKey) { e.preventDefault(); doiCo(e.deltaY < 0 ? 1 : -1); } }, { passive: false });
addEventListener("keydown", (e) => {
  if (!e.ctrlKey || document.querySelector(".phu")) return;
  const k = e.key.toLowerCase(), f = e.altKey ? null : e.shiftKey ? { s: viec.luuThanh, o: () => apDung({ muc_luc: !cd.muc_luc }) }[k] : { s: viec.luu, o: chonMo, n: tepMoi, w: () => (dang ? dongThe(dang) : xinDong()), f: moTim, h: moTim, p: viec.in, 1: () => datCheDo("doc"), 2: () => datCheDo("soan"), 3: () => datCheDo("song"), 4: () => datCheDo("ma"), "=": () => doiCo(1), "+": () => doiCo(1), "-": () => doiCo(-1), 0: () => doiCo(0) }[k];
  if (k === "tab" && the.length > 1) { e.preventDefault(); chonThe(the[(the.indexOf(dang) + (e.shiftKey ? -1 : 1) + the.length) % the.length]); return; }
  if (f) { e.preventDefault(); e.stopPropagation(); if (dang || ["o", "n", "w"].includes(k)) f(); } else if (["r", "j", "g", "d"].includes(k) && !e.altKey) e.preventDefault();
}, true);
addEventListener("contextmenu", (e) => { if (!e.target.closest(".trang, .cm-content, input, textarea")) e.preventDefault(); });
nghe("co_tep_cho", layTepCho); nghe("xin_dong", xinDong); nghe("xin_thoat", async () => { if (await dongHet()) goi("thoat"); });
nghe("tep_doi", async (p) => { const t = the.find((x) => x.duong === p); if (!t) return; if (daSua(t)) { t.lech_dia = true; if (t === dang) veBao(); } else { try { await napLai(t); if (t === dang) mach("Đã cập nhật theo tệp trên đĩa"); } catch { /* tệp đang được ghi dở, lần sau sẽ báo lại */ } } });
nghe_tha((e) => { if (e.type !== "drop") return; for (const p of e.paths) { if (/\.(md|markdown|mdown|mkd|mdx|txt)$/i.test(p)) moTep(p); else if (dang && suaDuoc() && /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(p)) chenNut(anhCua(p)); } });
dang = undefined; chonThe(null);
layTepCho();
if (import.meta.env.DEV || window.__GIA) window.__app = { TS: TextSelection, get soan() { return soan; }, get ma() { return ma; }, get dang() { return dang; }, moTep, datCheDo, luu, lenh, chay: (l) => l(soan.state, soan.dispatch) };
