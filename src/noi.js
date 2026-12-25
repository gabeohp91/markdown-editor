// Thanh công cụ, menu, hộp hỏi, bảng chèn nhanh.
import { goi } from "./cau.js";
import { lenh, schema, dangO } from "./soan.js";
import * as app from "./main.js";
import { mau_san, mauThat } from "./mau.js";
const tho = import.meta.glob(["../node_modules/lucide-static/icons/{x,plus,minus,square,search,ellipsis,table-of-contents,chevron-up,chevron-down,undo-2,redo-2,bold,italic,underline,strikethrough,highlighter,baseline,code,remove-formatting,list,list-ordered,list-todo,list-indent-increase,list-indent-decrease,text-quote,link,image,table,square-code,sigma,message-square-warning,text-align-start,text-align-center,text-align-end,trash-2,folder-open,save,copy,book-open}.svg"], { query: "?raw", import: "default", eager: true });
const kho = Object.fromEntries(Object.entries(tho).map(([k, v]) => [k.split("/").pop().slice(0, -4), v.replace(/<!--.*?-->/s, "").replace(/\s*class="[^"]*"/, "").trim()]));
export const hinh = (t) => kho[t] || "";

const nutMoi = (h, tua, f, them = "") => { const b = document.createElement("button"); b.className = `nut ${them}`; b.innerHTML = hinh(h) || h; b.title = tua; b.setAttribute("aria-label", tua); b.onmousedown = (e) => e.preventDefault(); b.onclick = () => f(b); return b; };

let bang_mo = null;
function dongBang() { bang_mo?.remove(); bang_mo = null; }
addEventListener("pointerdown", (e) => { if (bang_mo && !bang_mo.contains(e.target) && !bang_mo.chu?.contains(e.target)) dongBang(); }, true);
addEventListener("keydown", (e) => { if (e.key === "Escape" && bang_mo) { dongBang(); e.stopPropagation(); } }, true);
// Bảng chọn màu của hệ thống là một cửa sổ riêng, mở nó không được làm mất menu.
addEventListener("blur", () => { if (document.activeElement?.type !== "color" && bang_mo && !bang_mo.classList.contains("chen")) dongBang(); });
function bangNoi(canh, ...con) {
  const cu = bang_mo?.chu === canh; dongBang(); if (cu) return null;
  const b = document.createElement("div"); b.className = "bang-noi"; b.append(...con); b.chu = canh; document.querySelector("#noi").append(b);
  const r = canh.getBoundingClientRect(); b.style.top = `${r.bottom + 5}px`; b.style.left = `${Math.max(8, Math.min(r.left, innerWidth - b.offsetWidth - 10))}px`;
  return (bang_mo = b);
}
const muc = (t, f, phim, h, chon) => { const b = document.createElement("button"); b.className = `muc${chon ? " chon" : ""}`; b.innerHTML = h ? hinh(h) : ""; b.append(t); if (phim) b.append(Object.assign(document.createElement("kbd"), { textContent: phim })); b.onmousedown = (e) => e.preventDefault(); b.onclick = () => { dongBang(); f(); }; return b; };

let nut = {}, thanh, chon_kieu, khung;
export function dungThanh(cho, view, c) {
  thanh = cho; khung = view;
  const chay = (l) => () => { const v = view(); v.focus(); l(v.state, v.dispatch, v); };
  const gach = () => Object.assign(document.createElement("i"), { className: "gach" });
  chon_kieu = document.createElement("select"); chon_kieu.title = "Kiểu đoạn"; chon_kieu.setAttribute("aria-label", "Kiểu đoạn");
  for (const [v, t] of [["p", "Đoạn văn"], ["h1", "Tiêu đề 1"], ["h2", "Tiêu đề 2"], ["h3", "Tiêu đề 3"], ["h4", "Tiêu đề 4"], ["h5", "Tiêu đề 5"], ["h6", "Tiêu đề 6"], ["ma", "Khối mã"]]) chon_kieu.add(new Option(t, v));
  chon_kieu.onchange = () => { const k = chon_kieu.value; chay(k === "p" ? lenh.doan : k === "ma" ? lenh.khoiMa() : lenh.tieuDe(+k[1]))(); };
  const mau = (tag, ds, tua) => (b) => {
    const o = document.createElement("div"); o.className = "o-mau";
    for (const [m, ten] of ds) { const x = document.createElement("button"); x.style.background = m; x.title = ten; x.onmousedown = (e) => e.preventDefault(); x.onclick = () => { dongBang(); chay(tag === "mark" && m === "#ffe28a" ? lenh.the("mark") : lenh.the("span", c.mdx() ? `<span style={{ ${tag === "mark" ? "backgroundColor" : "color"}: "${m}" }}>` : `<span style="${tag === "mark" ? "background-color" : "color"}:${m}">`))(); }; o.append(x); }
    bangNoi(b, o, muc(tua, chay((s, d) => { const { from, to } = s.selection, tr = s.tr; s.doc.nodesBetween(from, to, (n) => n.marks.forEach((k) => { if (k.type.name === "the" && ["span", "font", "mark"].includes(k.attrs.tag)) tr.removeMark(from, to, k); })); d(tr); return true; })));
  };
  const chu_mau = [["#c0392b", "Đỏ"], ["#c2610c", "Cam"], ["#1f7a4d", "Xanh lá"], ["#1b61b0", "Xanh dương"], ["#7a35b8", "Tím"], ["#7a7488", "Xám"]];
  const nen_mau = [["#ffe28a", "Vàng"], ["#bfeccb", "Xanh lá"], ["#c3e0ff", "Xanh dương"], ["#ffcfd6", "Hồng"], ["#e2d3ff", "Tím"], ["#e3e1ea", "Xám"]];
  const N = schema.nodes;
  nut = {
    undo: nutMoi("undo-2", "Hoàn tác (Ctrl+Z)", c.hoanTac), redo: nutMoi("redo-2", "Làm lại (Ctrl+Y)", c.lamLai),
    strong: nutMoi("bold", "Đậm (Ctrl+B)", chay(lenh.dam)), em: nutMoi("italic", "Nghiêng (Ctrl+I)", chay(lenh.nghieng)), u: nutMoi("underline", "Gạch chân (Ctrl+U)", chay(lenh.the("u"))), del: nutMoi("strikethrough", "Gạch ngang (Ctrl+Shift+X)", chay(lenh.gach)),
    mau: nutMoi("baseline", "Màu chữ", mau("chu", chu_mau, "Bỏ màu")), mark: nutMoi("highlighter", "Tô nền", mau("mark", nen_mau, "Bỏ tô nền")), code: nutMoi("code", "Mã trong dòng (Ctrl+E)", chay(lenh.ma)), xoa: nutMoi("remove-formatting", "Xoá định dạng (Ctrl+\\)", chay(lenh.xoaDinhDang)),
    cham: nutMoi("list", "Danh sách chấm (Ctrl+Shift+8)", chay(lenh.danhSach("cham"))), so: nutMoi("list-ordered", "Danh sách số (Ctrl+Shift+7)", chay(lenh.danhSach("so"))), viec: nutMoi("list-todo", "Danh sách việc (Ctrl+Shift+9)", chay(lenh.danhSach("viec"))),
    lui: nutMoi("list-indent-decrease", "Lùi cấp (Shift+Tab)", chay(lenh.lui)), thut: nutMoi("list-indent-increase", "Thụt cấp (Tab)", chay(lenh.thut)), trich: nutMoi("text-quote", "Trích dẫn", chay(lenh.trich)),
    link: nutMoi("link", "Liên kết (Ctrl+K)", c.suaLienKet), anh: nutMoi("image", "Chèn ảnh", app.chenAnh),
    bang: nutMoi("table", "Chèn bảng", (b) => {
      const l = document.createElement("div"); l.className = "o-bang"; const p = document.createElement("p"); p.textContent = "Chọn số cột và hàng";
      for (let i = 0; i < 48; i++) { const o = document.createElement("i"), x = i % 8, y = (i / 8) | 0; o.onpointerenter = () => { p.textContent = `${x + 1} cột, ${y + 1} hàng`; [...l.children].forEach((e, k) => e.classList.toggle("bat", k % 8 <= x && ((k / 8) | 0) <= y)); }; o.onmousedown = (e) => e.preventDefault(); o.onclick = () => { dongBang(); chay(lenh.chenBang(y + 1, x + 1))(); }; l.append(o); }
      bangNoi(b, l, p);
    }),
    them: nutMoi("plus", "Chèn thêm", (b) => bangNoi(b, ...menuChen.ds.slice(6).map((x) => muc(x.ten, chay(x.l), "", x.h)))),
  };
  const cum = document.createElement("div"); cum.className = "cum";
  cum.append(gach(), nutMoi("+ Hàng", "Thêm hàng bên dưới", chay(lenh.themHang), "chu"), nutMoi("+ Cột", "Thêm cột bên phải", chay(lenh.themCot), "chu"), nutMoi("− Hàng", "Xoá hàng đang đứng", chay(lenh.xoaHang), "chu"), nutMoi("− Cột", "Xoá cột đang đứng", chay(lenh.xoaCot), "chu"), nutMoi("text-align-start", "Cột canh trái", chay(lenh.canh("left"))), nutMoi("text-align-center", "Cột canh giữa", chay(lenh.canh("center"))), nutMoi("text-align-end", "Cột canh phải", chay(lenh.canh("right"))), nutMoi("trash-2", "Xoá bảng", chay(lenh.xoaBang)));
  cho.append(nut.undo, nut.redo, gach(), chon_kieu, gach(), nut.strong, nut.em, nut.u, nut.del, nut.mau, nut.mark, nut.code, nut.xoa, gach(), nut.cham, nut.so, nut.viec, nut.lui, nut.thut, nut.trich, gach(), nut.link, nut.anh, nut.bang, nut.them, cum);
  nut.mau.classList.add("mau"); nut.mau.style.setProperty("--c", "#c0392b"); nut.mark.classList.add("mau"); nut.mark.style.setProperty("--c", "#ffd24d");
  void N;
}
export function veThanh(o, s) {
  if (!thanh) return;
  chon_kieu.value = o.khoi;
  for (const k of ["strong", "em", "u", "del", "mau", "mark", "code", "cham", "so", "viec", "trich", "link"]) nut[k].classList.toggle("bat", o.ds.has(k));
  thanh.classList.toggle("trong-bang", o.ds.has("bang"));
  nut.thut.disabled = !lenh.thut(s); nut.lui.disabled = !o.ds.has("ds"); nut.bang.disabled = o.ds.has("bang");
}

export function moMenu(canh) {
  const { cd, apDung, viec } = app;
  const chon = (ten, khoa, ds) => { const d = document.createElement("div"); d.className = "dong-chon"; d.append(Object.assign(document.createElement("span"), { textContent: ten })); const g = document.createElement("div"); for (const [v, t] of ds) { const b = document.createElement("button"); b.textContent = t; b.classList.toggle("bat", cd[khoa] === v); b.onclick = () => { apDung({ [khoa]: v }); [...g.children].forEach((x) => x.classList.toggle("bat", x === b)); }; g.append(b); } d.append(g); return d; };
  const co = document.createElement("div"); co.className = "dong-chon"; co.innerHTML = "<span>Cỡ chữ</span><div><button>−</button><button></button><button>+</button></div>";
  const [a, m, b] = co.querySelectorAll("button"); const ve = () => (m.textContent = `${Math.round((cd.co / 16.5) * 100)}%`); ve(); a.onclick = () => { viec.doiCo(-1); ve(); }; b.onclick = () => { viec.doiCo(1); ve(); }; m.onclick = () => { viec.doiCo(0); ve(); };
  const nhan = document.createElement("div"); nhan.className = "dong-chon"; nhan.append(Object.assign(document.createElement("span"), { textContent: "Màu chủ đạo" }));
  const o_nhan = document.createElement("div"); o_nhan.className = "o-nhan"; nhan.append(o_nhan);
  const tu_chon = document.createElement("input"); tu_chon.type = "color"; tu_chon.title = "Màu tự chọn"; tu_chon.setAttribute("aria-label", "Màu tự chọn"); tu_chon.value = mauThat(cd.mau);
  const ve_nhan = () => { let co = false; for (const x of o_nhan.children) { const b = x.dataset.mau === cd.mau; if (x !== tu_chon) x.classList.toggle("bat", b); co ||= b; } tu_chon.classList.toggle("bat", !co); };
  for (const [m, ten] of [["may", "Theo Windows"], ...mau_san]) { const b = document.createElement("button"); b.dataset.mau = m; b.title = ten; b.setAttribute("aria-label", ten); b.style.background = mauThat(m); if (m === "may") b.className = "theo-may"; b.onclick = () => { apDung({ mau: m }); tu_chon.value = mauThat(m); ve_nhan(); }; o_nhan.append(b); }
  tu_chon.oninput = () => { apDung({ mau: tu_chon.value }); ve_nhan(); }; o_nhan.append(tu_chon); ve_nhan();
  const hr = () => document.createElement("hr"), c = viec.co();
  bangNoi(canh, muc("Tệp mới", viec.tepMoi, "Ctrl+N"), muc("Mở tệp…", viec.chonMo, "Ctrl+O"),
    ...(c ? [muc("Lưu", viec.luu, "Ctrl+S"), muc("Lưu thành…", viec.luuThanh, "Ctrl+Shift+S"), muc("In hoặc lưu PDF…", viec.in, "Ctrl+P"), hr(), muc("Chép toàn bộ Markdown", viec.chepMd), ...(viec.duong() ? [muc("Hiện trong thư mục", viec.hienTep)] : [])] : []), hr(),
    co, chon("Phông chữ", "phong", [["khong", "Không chân"], ["co", "Có chân"]]), chon("Bề rộng trang", "rong", [["40rem", "Hẹp"], ["47rem", "Vừa"], ["64rem", "Rộng"], ["200rem", "Đầy"]]), chon("Giao diện", "chu_de", [["may", "Theo máy"], ["sang", "Sáng"], ["toi", "Tối"]]), nhan, chon("Tự lưu", "tu_luu", [[false, "Tắt"], [true, "Bật"]]), hr(),
    muc("Phím tắt", phimTat), muc("Giới thiệu", async () => { const v = await goi("phien_ban"); hop({ tua: `Markdown Editor ${v}`, chu: "Nguyễn Duy Tùng (duytung.vn). Dựng trên Tauri, ProseMirror, CodeMirror, KaTeX, Mermaid; khung ban đầu lấy từ Inkwell (giấy phép MIT).", nut: [["Đóng", null, true]] }); }));
}
function phimTat() {
  hop({ tua: "Phím tắt", bang: [["Đọc, Soạn, Song song, Mã", "Ctrl+1, 2, 3, 4"], ["Mở, mới, lưu, đóng thẻ", "Ctrl+O, N, S, W"], ["Tìm và thay", "Ctrl+F"], ["Tiêu đề 1 đến 6, đoạn văn", "Ctrl+Alt+1…6, 0"], ["Đậm, nghiêng, gạch chân", "Ctrl+B, I, U"], ["Liên kết", "Ctrl+K"], ["Chấm, số, việc", "Ctrl+Shift+8, 7, 9"], ["Phóng chữ", "Ctrl+lăn chuột"], ["Mục lục", "Ctrl+Shift+O"], ["Đổi thẻ", "Ctrl+Tab"], ["Bảng chèn nhanh khi soạn", "/"]], nut: [["Đóng", null, true]] });
}

/** Hộp hỏi. `o`: các ô nhập [khoá, nhãn, giá trị, nhiều dòng]. Trả giá trị nút, hoặc { nut, ...ô }. */
export function hop({ tua, chu, o, bang, nut: ds }) {
  return new Promise((ok) => {
    const p = document.createElement("div"); p.className = "phu"; const h = document.createElement("div"); h.className = "hop"; h.role = "dialog"; h.ariaModal = "true"; h.ariaLabel = tua;
    h.append(Object.assign(document.createElement("h2"), { textContent: tua })); if (chu) h.append(Object.assign(document.createElement("p"), { textContent: chu }));
    if (bang) { const t = document.createElement("table"); t.style.cssText = "width:100%;margin-bottom:12px;line-height:2"; for (const [a, b] of bang) { const r = t.insertRow(); r.insertCell().textContent = a; const c = r.insertCell(); c.textContent = b; c.style.cssText = "text-align:right;color:var(--chu-mo)"; } h.append(t); }
    const nhap = {}; for (const [k, nhan, v, nhieu] of o || []) { const l = document.createElement("label"); if (nhan) l.append(Object.assign(document.createElement("span"), { textContent: nhan })); const i = document.createElement(nhieu ? "textarea" : "input"); i.value = v; i.spellcheck = false; nhap[k] = i; l.append(i); h.append(l); }
    const xong = (v) => { p.remove(); removeEventListener("keydown", phim, true); ok(v && o ? { nut: v, ...Object.fromEntries(Object.entries(nhap).map(([k, i]) => [k, i.value])) } : v); };
    const hang = document.createElement("div"); hang.className = "hang"; let chinh; for (const [t, v, c] of ds) { const b = Object.assign(document.createElement("button"), { className: `nut-chu${c ? " chinh" : ""}`, textContent: t, onclick: () => xong(v) }); if (c) chinh = b; hang.append(b); } h.append(hang);
    const phim = (e) => { if (e.key === "Escape") { e.stopPropagation(); xong(null); } else if (e.key === "Enter" && (e.target.tagName === "INPUT" || (e.ctrlKey && e.target.tagName === "TEXTAREA"))) { e.preventDefault(); chinh.click(); } };
    addEventListener("keydown", phim, true); p.append(h); document.querySelector("#noi").append(p); (Object.values(nhap).find((i) => !i.value) || Object.values(nhap)[0] || chinh).focus();
  });
}
let hen_mach;
export function mach(t) { document.querySelector("#mach")?.remove(); const d = Object.assign(document.createElement("div"), { id: "mach", textContent: t, role: "status" }); document.querySelector("#noi").append(d); clearTimeout(hen_mach); hen_mach = setTimeout(() => d.remove(), 2600); }

// Gõ "/" ở đoạn trống để chèn nhanh.
const nhapCt = async (_s, _d, v) => { const r = await hop({ tua: "Công thức LaTeX", o: [["v", "", "E = mc^2", true]], nut: [["Huỷ", null], ["Chèn", "ok", true]] }); v.focus(); if (r?.v.trim()) lenh.chen(schema.nodes.raw_block.create({ kieu: "toan", value: r.v.trim() }))(v.state, v.dispatch); };
export const menuChen = {
  ds: [
    { ten: "Tiêu đề 1", h: "baseline", l: lenh.tieuDe(1) }, { ten: "Tiêu đề 2", h: "baseline", l: lenh.tieuDe(2) }, { ten: "Tiêu đề 3", h: "baseline", l: lenh.tieuDe(3) },
    { ten: "Danh sách chấm", h: "list", l: lenh.danhSach("cham") }, { ten: "Danh sách số", h: "list-ordered", l: lenh.danhSach("so") }, { ten: "Danh sách việc", h: "list-todo", l: lenh.danhSach("viec") },
    { ten: "Bảng 3 cột", h: "table", l: lenh.chenBang(3, 3) }, { ten: "Khối mã", h: "square-code", l: lenh.khoiMa() }, { ten: "Sơ đồ Mermaid", h: "square-code", l: (s, d) => { const n = schema.nodes.code_block.create({ lang: "mermaid" }, schema.text("flowchart LR\n  A[Bắt đầu] --> B[Kết thúc]")); d(s.tr.replaceSelectionWith(n)); return true; } },
    { ten: "Công thức", h: "sigma", l: nhapCt }, { ten: "Hộp ghi chú", h: "message-square-warning", l: lenh.ghiChu("NOTE") }, { ten: "Hộp cảnh báo", h: "message-square-warning", l: lenh.ghiChu("WARNING") }, { ten: "Trích dẫn", h: "text-quote", l: lenh.trich }, { ten: "Đường kẻ ngang", h: "minus", l: lenh.ke },
  ],
  i: 0,
  xem(v, che_do) {
    const { $from, empty } = v.state.selection, t = $from.parent.textContent, la = empty && $from.parent.type.name === "paragraph" && t[0] === "/" && $from.parentOffset === t.length && t.length < 20 && che_do !== "doc" && v.hasFocus();
    if (bang_mo?.classList.contains("chen")) dongBang();
    if (!la || this.bo === t) { if (!t.startsWith("/")) this.bo = null; return; }
    const bd = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
    const loc = this.ds.filter((x) => bd(x.ten).includes(bd(t.slice(1)))); if (!loc.length) return;
    this.i = 0; const chay = (x) => { dongBang(); v.dispatch(v.state.tr.delete($from.start(), $from.end())); x.l(v.state, v.dispatch, v); v.focus(); };
    const b = document.createElement("div"); b.className = "bang-noi chen"; b.append(...loc.map((x, i) => { const m = muc(x.ten, () => chay(x), "", x.h); m.classList.toggle("dang", !i); return m; })); document.querySelector("#noi").append(b); bang_mo = b;
    const r = v.coordsAtPos($from.pos); b.style.left = `${r.left}px`; b.style.top = `${r.bottom + 6 + b.offsetHeight > innerHeight ? Math.max(8, r.top - b.offsetHeight - 6) : r.bottom + 6}px`;
    b.phim = (e) => { const n = loc.length; if (e.key === "ArrowDown" || e.key === "ArrowUp") { this.i = (this.i + (e.key === "ArrowDown" ? 1 : n - 1)) % n; [...b.children].forEach((x, i) => { x.classList.toggle("dang", i === this.i); if (i === this.i) x.scrollIntoView({ block: "nearest" }); }); } else if (e.key === "Enter" || e.key === "Tab") chay(loc[this.i]); else if (e.key === "Escape") { this.bo = t; dongBang(); } else return; e.preventDefault(); e.stopPropagation(); };
  },
};
addEventListener("keydown", (e) => { if (bang_mo?.phim) bang_mo.phim(e); }, true);
void dangO;
