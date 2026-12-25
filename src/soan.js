// Khung hiển thị và soạn thảo có định dạng (ProseMirror).
import { EditorState, Plugin, PluginKey, TextSelection, NodeSelection } from "prosemirror-state";
import { EditorView, Decoration, DecorationSet } from "prosemirror-view";
import { Slice, DOMParser as PMDOMParser } from "prosemirror-model";
import { keymap } from "prosemirror-keymap";
import { baseKeymap, toggleMark, setBlockType, wrapIn, lift, chainCommands, exitCode, selectParentNode } from "prosemirror-commands";
import { inputRules, wrappingInputRule, textblockTypeInputRule, InputRule, undoInputRule } from "prosemirror-inputrules";
import { splitListItem, liftListItem, sinkListItem, wrapInList } from "prosemirror-schema-list";
import * as bang from "prosemirror-tables";
import { gapCursor } from "prosemirror-gapcursor";
import { dropCursor } from "prosemirror-dropcursor";
import { createHighlightPlugin } from "prosemirror-highlight";
import { createParser } from "prosemirror-highlight/lowlight";
import { createLowlight, common } from "lowlight";
import { schema, phanTich, mauTrongThe, mdxRaHtml, mdxRaChu } from "./md.js";
import { veToan, veSoDo, veHtml } from "./hien.js";
import { diaChiAnh } from "./cau.js";

const N = schema.nodes, M = schema.marks;
const sua_duoc = (v) => v.editable;

// ---------------------------------------------------------------- cách hiện từng loại khối

class KhoiMa {
  constructor(node, view, getPos) {
    this.node = node; this.view = view;
    this.dom = document.createElement("div");
    this.dom.className = "khoi-ma";
    this.dau = document.createElement("div"); this.dau.className = "khoi-ma-dau"; this.dau.contentEditable = "false";
    this.o = document.createElement("input"); this.o.setAttribute("aria-label", "Ngôn ngữ"); this.o.placeholder = "Chữ thường"; this.o.spellcheck = false;
    this.o.onchange = () => view.dispatch(view.state.tr.setNodeAttribute(getPos(), "lang", this.o.value.trim().replace(/\s+/g, "-")));
    this.o.onkeydown = (e) => { if (e.key === "Enter") { this.o.blur(); view.focus(); } e.stopPropagation(); };
    const nut = document.createElement("button"); nut.textContent = "Sao chép"; nut.type = "button";
    nut.onclick = () => { navigator.clipboard.writeText(this.node.textContent); nut.textContent = "Đã chép"; setTimeout(() => (nut.textContent = "Sao chép"), 1200); };
    this.dau.append(this.o, nut);
    this.pre = document.createElement("pre");
    this.contentDOM = document.createElement("code"); this.contentDOM.spellcheck = false;
    this.pre.append(this.contentDOM);
    this.hinh = document.createElement("div"); this.hinh.className = "so-do"; this.hinh.contentEditable = "false";
    this.hinh.onclick = () => { if (!sua_duoc(view)) return; view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, getPos() + 1))); view.focus(); };
    this.dom.append(this.dau, this.hinh, this.pre);
    this.ve();
  }
  ve() {
    const l = this.node.attrs.lang;
    this.dom.dataset.lang = l;
    if (document.activeElement !== this.o) this.o.value = l;
    this.o.readOnly = !sua_duoc(this.view); this.o.tabIndex = this.o.readOnly ? -1 : 0;
    if (l !== "mermaid") { this.dom.classList.remove("co-hinh"); return; }
    clearTimeout(this.hen);
    const chu = this.node.textContent;
    this.hen = setTimeout(() => veSoDo(chu).then((s) => { this.hinh.innerHTML = s; this.dom.classList.add("co-hinh"); this.dom.classList.remove("hong"); })
      .catch((e) => { this.dom.classList.remove("co-hinh"); this.dom.classList.add("hong"); this.hinh.textContent = `Sơ đồ chưa vẽ được: ${String(e.message || e).split("\n")[0]}`; }), this.hinh.innerHTML ? 350 : 0);
  }
  update(node) { if (node.type !== this.node.type) return false; const doi = node !== this.node; this.node = node; if (doi) this.ve(); return true; }
  stopEvent(e) { return this.dau.contains(e.target); }
  ignoreMutation(m) { return m.type !== "selection" && !this.contentDOM.contains(m.target); }
  destroy() { clearTimeout(this.hen); }
}

class KhoiTho {
  constructor(node, view, getPos, c) {
    this.node = node; this.view = view; this.c = c;
    this.dom = document.createElement("div"); this.dom.className = `tho tho-${node.attrs.kieu}`; this.dom.contentEditable = "false";
    this.dom.ondblclick = () => sua_duoc(view) && c.suaTho(this.node, getPos());
    this.ve();
  }
  ve() {
    const { kieu, value } = this.node.attrs, d = this.dom;
    if (kieu === "toan") return void veToan(d, value, true);
    if (kieu === "html") {
      const co = veHtml(d, value, this.c.thuMuc());
      d.classList.toggle("rong", !co);
      if (!co) d.textContent = value;
      return;
    }
    if (kieu === "jsx" || kieu === "bt") {
      let co; try { co = veHtml(d, mdxRaHtml(value), this.c.thuMuc(), true); } catch { co = false; }
      d.classList.toggle("rong", !co);
      if (!co) d.textContent = value;
      return;
    }
    if (kieu === "yaml") {
      const t = document.createElement("table");
      const dong = value.split("\n").filter((x) => x.trim());
      if (dong.every((x) => /^[\w.-]+:( |$)|^\s+|^- |^#/.test(x))) {
        for (const x of dong) {
          const m = /^([\w.-]+):\s*(.*)$/.exec(x);
          if (m) { const r = t.insertRow(); const th = document.createElement("th"); th.textContent = m[1]; r.append(th); r.insertCell().textContent = m[2].replace(/^(["'])(.*)\1$/, "$2").replace(/^[>|]-?$/, ""); }
          else if (t.rows.length) { const o = t.rows[t.rows.length - 1].cells[1]; o.textContent += (o.textContent ? "\n" : "") + x.replace(/^ {1,4}/, ""); }
        }
        return void d.replaceChildren(t);
      }
    }
    const p = document.createElement("pre"); p.textContent = value; d.replaceChildren(p);
  }
  update(n) { if (n.type !== this.node.type || n.attrs.kieu !== this.node.attrs.kieu) return false; const doi = n !== this.node; this.node = n; if (doi) this.ve(); return true; }
  ignoreMutation() { return true; }
}

class Muc {
  constructor(node, view, getPos) {
    this.node = node;
    this.dom = document.createElement("li");
    this.viec = node.attrs.checked != null;
    if (!this.viec) { this.contentDOM = this.dom; return; }
    this.dom.className = "viec";
    this.o = document.createElement("input"); this.o.type = "checkbox"; this.o.contentEditable = "false"; this.o.checked = node.attrs.checked; this.o.setAttribute("aria-label", "Đánh dấu xong");
    this.o.onmousedown = (e) => e.stopPropagation();
    this.o.onclick = (e) => { if (!sua_duoc(view)) { e.preventDefault(); return; } view.dispatch(view.state.tr.setNodeAttribute(getPos(), "checked", this.o.checked)); };
    this.contentDOM = document.createElement("div");
    this.dom.append(this.o, this.contentDOM);
    this.dom.classList.toggle("xong", node.attrs.checked);
  }
  update(n) {
    if (n.type !== this.node.type || (n.attrs.checked != null) !== this.viec) return false;
    this.node = n;
    if (this.viec) { this.o.checked = n.attrs.checked; this.dom.classList.toggle("xong", n.attrs.checked); }
    return true;
  }
  ignoreMutation(m) { return m.type !== "selection" && !this.contentDOM.contains(m.target); }
}

const nutHien = (c) => ({
  code_block: (n, v, p) => new KhoiMa(n, v, p),
  raw_block: (n, v, p) => new KhoiTho(n, v, p, c),
  list_item: (n, v, p) => new Muc(n, v, p),
  image: (n, v, p) => {
    const dom = document.createElement("img");
    const u = diaChiAnh(n.attrs.src, c.thuMuc());
    dom.alt = n.attrs.alt; if (n.attrs.title) dom.title = n.attrs.title;
    dom.dataset.src = n.attrs.src; dom.loading = "lazy";
    dom.onerror = () => dom.classList.add("thieu");
    if (u) dom.src = u; else dom.classList.add("thieu");
    dom.ondblclick = () => sua_duoc(v) && c.suaAnh(n, p());
    return { dom };
  },
  math_inline: (n, v, p) => {
    const dom = document.createElement("span"); dom.className = "toan";
    veToan(dom, n.attrs.value, n.attrs.doi);
    dom.ondblclick = () => sua_duoc(v) && c.suaTho(n, p());
    return { dom, ignoreMutation: () => true };
  },
  html_inline: (n, v, p) => {
    const dom = document.createElement("span"); dom.className = "the";
    let html = n.attrs.value, khung = false; if (c.mdx()) try { html = mdxRaHtml(html); khung = true; } catch { /* thẻ dở dang: hiện như HTML thường */ }
    if (!veHtml(dom, html, c.thuMuc(), khung)) { dom.textContent = n.attrs.value; dom.classList.add("rong"); }
    dom.ondblclick = () => sua_duoc(v) && c.suaTho(n, p());
    return { dom, ignoreMutation: () => true };
  },
});

// ---------------------------------------------------------------- trang trí: hộp ghi chú, khối đang chọn, tìm kiếm

const ten_ghi_chu = { NOTE: "Ghi chú", TIP: "Mẹo", IMPORTANT: "Quan trọng", WARNING: "Cảnh báo", CAUTION: "Thận trọng" };
const ghiChu = new Plugin({
  state: { init: (_c, s) => tinhGhiChu(s.doc), apply: (tr, cu) => (tr.docChanged ? tinhGhiChu(tr.doc) : cu) },
  props: { decorations(s) { return this.getState(s); } },
});
function tinhGhiChu(doc) {
  const d = [];
  doc.descendants((n, p) => {
    if (n.type !== N.blockquote) return !n.isTextblock;
    const m = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i.exec(n.firstChild.textContent);
    if (m) {
      const k = m[1].toUpperCase();
      d.push(Decoration.node(p, p + n.nodeSize, { class: `ghi-chu gc-${k.toLowerCase()}`, "data-ten": ten_ghi_chu[k] }));
      d.push(Decoration.inline(p + 2, p + 2 + m[0].length, { class: "gc-nhan" }));
    }
    return true;
  });
  return DecorationSet.create(doc, d);
}

const khoiChon = new Plugin({
  props: { decorations(s) { const { $from } = s.selection; for (let i = $from.depth; i > 0; i--) if ($from.node(i).type === N.code_block) return DecorationSet.create(s.doc, [Decoration.node($from.before(i), $from.after(i), { class: "trong" })]); return null; } },
});

export const khoaTim = new PluginKey("tim");
const boDau = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
export function timTrong(doc, q) {
  if (!q) return [];
  // Gõ không dấu thì tìm cả chữ có dấu; gõ có dấu thì tìm đúng dấu.
  const khong_dau = boDau(q) === q;
  const chuan = (s) => { s = s.normalize("NFC").toLowerCase(); return khong_dau ? [...s].map((c) => boDau(c)[0] ?? c).join("") : s; };
  const k = chuan(q), kq = [];
  doc.descendants((n, p) => {
    // Chữ nằm trong thành phần MDX: tìm thấy thì tô cả khung.
    if (n.type === N.raw_block && n.attrs.kieu === "jsx") { if (chuan(mdxRaChu(n.attrs.value)).includes(k)) kq.push({ from: p, to: p + 1, khoi: true }); return false; }
    if (!n.isTextblock) return true;
    let s = ""; const vt = [];
    n.forEach((x, o) => { if (x.isText) for (let i = 0; i < x.text.length; i++) { vt.push(p + 1 + o + i); s += x.text[i]; } else { vt.push(p + 1 + o); s += x.type === N.soft_break ? " " : "\u0000"; } });
    const t = chuan(s);
    if (t.length !== s.length) return false;
    for (let i = t.indexOf(k); i >= 0; i = t.indexOf(k, i + k.length)) kq.push({ from: vt[i], to: vt[i + k.length - 1] + 1 });
    return false;
  });
  return kq;
}
const tim = new Plugin({
  key: khoaTim,
  state: {
    init: () => ({ q: "", kq: [], i: 0 }),
    apply(tr, cu) {
      const m = tr.getMeta(khoaTim);
      if (m) { const s = { ...cu, ...m }; if (m.q !== undefined) { s.kq = timTrong(tr.doc, s.q); s.i = Math.max(0, s.kq.findIndex((x) => x.from >= (m.tu ?? 0))); } return s; }
      if (tr.docChanged && cu.q) { const kq = timTrong(tr.doc, cu.q); return { ...cu, kq, i: Math.min(cu.i, Math.max(0, kq.length - 1)) }; }
      return cu;
    },
  },
  props: { decorations(s) { const t = this.getState(s); return t.kq.length ? DecorationSet.create(s.doc, t.kq.map((x, i) => Decoration[x.khoi ? "node" : "inline"](x.from, x.to, { class: i === t.i ? "thay dang" : "thay" }))) : null; } },
});

// ---------------------------------------------------------------- gõ tắt markdown, phím

const luatMark = (re, mark) => new InputRule(re, (state, m, a, b) => {
  const [ca, dau, , trong] = m;
  if (state.doc.rangeHasMark(a, b, M.code)) return null;
  const tr = state.tr, d = a + dau.length;
  tr.replaceWith(d, b, schema.text(trong, mark.create().addToSet(state.doc.resolve(b).marks())));
  return ca ? tr.removeStoredMark(mark) : null;
});
const luat = inputRules({ rules: [
  textblockTypeInputRule(/^(#{1,6})\s$/, N.heading, (m) => ({ level: m[1].length })),
  wrappingInputRule(/^\s*>\s$/, N.blockquote),
  wrappingInputRule(/^\s*[-*+]\s$/, N.bullet_list),
  wrappingInputRule(/^(\d+)[.)]\s$/, N.ordered_list, (m) => ({ start: +m[1] }), (m, n) => n.childCount + n.attrs.start === +m[1]),
  new InputRule(/^\[([ xX]?)\]\s$/, (s, m, a, b) => {
    const $a = s.doc.resolve(a);
    if ($a.depth > 1 && $a.node(-1).type === N.list_item) return s.tr.delete(a, b).setNodeAttribute($a.before(-1), "checked", /x/i.test(m[1]));
    if ($a.depth !== 1) return null;
    const tr = s.tr.delete(a, b), r = tr.doc.resolve(a).blockRange();
    return tr.wrap(r, [{ type: N.bullet_list }, { type: N.list_item, attrs: { checked: /x/i.test(m[1]) } }]);
  }),
  textblockTypeInputRule(/^```([\w+#-]*)\s$/, N.code_block, (m) => ({ lang: m[1] })),
  new InputRule(/^---$/, (s, _m, a) => { const $a = s.doc.resolve(a); return $a.depth === 1 && $a.parent.type === N.paragraph ? s.tr.replaceWith($a.before(), $a.after(), [N.horizontal_rule.create(), N.paragraph.create()]) : null; }),
  luatMark(/(^|[^*])(\*\*)([^*\s](?:[^*]*[^*\s])?)\*\*$/, M.strong),
  luatMark(/(^|[^*\w])(\*)([^*\s](?:[^*]*[^*\s])?)\*$/, M.em),
  luatMark(/(^|[^~])(~~)([^~\s](?:[^~]*[^~\s])?)~~$/, M.del),
  luatMark(/(^|[^`])(`)([^`]+)`$/, M.code),
] });

const trongBang = (s) => bang.isInTable(s);
const enter_ds = (s, d) => {
  const { $from } = s.selection;
  for (let i = $from.depth; i > 0; i--) if ($from.node(i).type === N.list_item) { const a = $from.node(i).attrs; return splitListItem(N.list_item, { checked: a.checked == null ? null : false, spread: a.spread })(s, d); }
  return false;
};
const xuongDong = (kieu) => (s, d) => { if (s.selection.$from.parent.type.spec.code || !s.selection.$from.parent.inlineContent) return false; d?.(s.tr.replaceSelectionWith(N.hard_break.create({ kieu }), true).scrollIntoView()); return true; };

export const lenh = {
  dam: toggleMark(M.strong), nghieng: toggleMark(M.em), gach: toggleMark(M.del), ma: toggleMark(M.code),
  the: (tag, mo) => (s, d) => {
    const { from, to, empty, $from } = s.selection;
    const co = (m) => m.type === M.the && m.attrs.tag === tag;
    if (empty) {
      const cu = (s.storedMarks || $from.marks()).find(co);
      if (d) d(cu ? s.tr.removeStoredMark(cu) : s.tr.addStoredMark(M.the.create({ tag, mo: mo || `<${tag}>` })));
      return true;
    }
    if (!d) return true;
    let bo = false; const tr = s.tr;
    s.doc.nodesBetween(from, to, (n) => { n.marks.filter(co).forEach((m) => { if (!mo || m.attrs.mo === mo) bo = true; tr.removeMark(from, to, m); }); });
    if (!bo && mo !== null) tr.addMark(from, to, M.the.create({ tag, mo: mo || `<${tag}>` }));
    d(tr); return true;
  },
  xoaDinhDang: (s, d) => { const { from, to } = s.selection; d?.(s.tr.removeMark(from, to).setStoredMarks([])); return true; },
  doan: setBlockType(N.paragraph), tieuDe: (level) => setBlockType(N.heading, { level }),
  khoiMa: (lang = "") => (s, d) => setBlockType(N.code_block, { lang })(s, d),
  trich: (s, d) => { const { $from } = s.selection; for (let i = $from.depth; i > 0; i--) if ($from.node(i).type === N.blockquote) return lift(s, d); return wrapIn(N.blockquote)(s, d); },
  danhSach: (kieu) => (s, d) => {
    const { $from, $to } = s.selection;
    const loai = kieu === "so" ? N.ordered_list : N.bullet_list;
    for (let i = $from.depth; i > 0; i--) {
      const n = $from.node(i);
      if (n.type !== N.bullet_list && n.type !== N.ordered_list) continue;
      const la_viec = $from.node(i + 1)?.attrs.checked != null;
      if (n.type === loai && la_viec === (kieu === "viec")) return liftListItem(N.list_item)(s, d);
      if (d) {
        const p = $from.before(i), tr = s.tr;
        if (n.type !== loai) tr.setNodeMarkup(p, loai, { spread: n.attrs.spread });
        n.forEach((_x, o) => tr.setNodeAttribute(p + 1 + o, "checked", kieu === "viec" ? _x.attrs.checked ?? false : null));
        d(tr);
      }
      return true;
    }
    return wrapInList(loai)(s, d && ((tr) => {
      if (kieu === "viec") tr.doc.nodesBetween(tr.mapping.map($from.pos, -1), Math.min(tr.doc.content.size, tr.mapping.map($to.pos)), (n, p) => { if (n.type === N.list_item) tr.setNodeAttribute(p, "checked", false); });
      d(tr);
    }));
  },
  thut: sinkListItem(N.list_item), lui: liftListItem(N.list_item),
  ke: (s, d) => { d?.(s.tr.replaceSelectionWith(N.horizontal_rule.create()).scrollIntoView()); return true; },
  chenBang: (h, c) => (s, d) => {
    if (trongBang(s)) return false;
    if (d) {
      const o = (k) => Array.from({ length: c }, () => k.createAndFill());
      const t = N.table.create(null, Array.from({ length: h }, (_, i) => N.table_row.create(null, o(i ? N.table_cell : N.table_header))));
      const tr = s.tr.replaceSelectionWith(t); const p = tr.mapping.map(s.selection.from, -1);
      let vao = null; tr.doc.nodesBetween(Math.max(0, p - 1), Math.min(tr.doc.content.size, p + t.nodeSize + 1), (n, q) => { if (vao == null && n.type === N.table_header) vao = q + 2; });
      if (vao != null) tr.setSelection(TextSelection.create(tr.doc, vao));
      d(tr.scrollIntoView());
    }
    return true;
  },
  themHang: bang.addRowAfter,
  themHangTren: (s, d) => (bang.isInTable(s) && bang.selectedRect(s).top === 0 ? false : bang.addRowBefore(s, d)),
  xoaHang: (s, d) => (bang.isInTable(s) && bang.selectedRect(s).top === 0 ? false : bang.deleteRow(s, d)),
  themCot: bang.addColumnAfter, themCotTrai: bang.addColumnBefore, xoaCot: bang.deleteColumn, xoaBang: bang.deleteTable,
  canh: (align) => (s, d) => {
    if (!trongBang(s)) return false;
    if (d) { const r = bang.selectedRect(s), tr = s.tr; for (let y = 0; y < r.map.height; y++) for (let x = r.left; x < r.right; x++) tr.setNodeAttribute(r.tableStart + r.map.map[y * r.map.width + x], "align", align); d(tr); }
    return true;
  },
  chen: (node) => (s, d) => { d?.(s.tr.replaceSelectionWith(node).scrollIntoView()); return true; },
  ghiChu: (loai) => (s, d) => { d?.(s.tr.replaceSelectionWith(N.blockquote.create(null, N.paragraph.create(null, [schema.text(`[!${loai}]`), N.soft_break.create(), schema.text("Nội dung")]))).scrollIntoView()); return true; },
};

function phim(c) {
  const k = {
    "Mod-z": () => (c.hoanTac(), true), "Mod-y": () => (c.lamLai(), true), "Mod-Shift-z": () => (c.lamLai(), true),
    "Mod-b": lenh.dam, "Mod-i": lenh.nghieng, "Mod-u": lenh.the("u"), "Mod-Shift-x": lenh.gach, "Mod-e": lenh.ma, "Mod-Shift-h": lenh.the("mark"),
    "Mod-k": () => (c.suaLienKet(), true), "Mod-\\": lenh.xoaDinhDang,
    "Mod-Alt-0": lenh.doan, "Mod-Shift-8": lenh.danhSach("cham"), "Mod-Shift-7": lenh.danhSach("so"), "Mod-Shift-9": lenh.danhSach("viec"),
    Enter: chainCommands((s, d) => (trongBang(s) ? xuongDong("<br>")(s, d) : false), enter_ds),
    "Shift-Enter": chainCommands(exitCode, xuongDong("\\")), "Mod-Enter": exitCode,
    Tab: chainCommands(bang.goToNextCell(1), (s, d) => { if (!trongBang(s)) return false; bang.addRowAfter(s, d && ((tr) => d(tr))); return bang.goToNextCell(1)(c.view().state, d); }, lenh.thut,
      (s, d) => { if (!s.selection.$from.parent.type.spec.code) return true; d?.(s.tr.insertText("  ")); return true; }),
    "Shift-Tab": chainCommands(bang.goToNextCell(-1), lenh.lui, () => true),
    Backspace: undoInputRule, Escape: selectParentNode,
  };
  for (let i = 1; i <= 6; i++) k[`Mod-Alt-${i}`] = lenh.tieuDe(i);
  return keymap(k);
}

const lowlight = createLowlight(common);
const phan = createParser(lowlight);
const to_mau = createHighlightPlugin({ nodeTypes: ["code_block"], languageExtractor: (n) => n.attrs.lang.toLowerCase(), parser: (o) => (o.language && lowlight.registered(o.language) && o.content.length < 60000 ? phan(o) : []) });

export function taoTrangThai(doc, c) {
  return EditorState.create({ doc, selection: TextSelection.findFrom(doc.resolve(0), 1, true) || TextSelection.atStart(doc), plugins: [luat, phim(c), keymap(baseKeymap), bang.tableEditing(), gapCursor(), dropCursor({ color: "var(--nhan)", width: 2 }), to_mau, ghiChu, khoiChon, tim] });
}

// ---------------------------------------------------------------- dán

let ep_md = false; // dán chữ thuần nhưng vẫn hiểu là markdown
const giong_md = /^(#{1,6} |[-*+] |\d+[.)] |> |```|\|.*\|)|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\n]+\)/m;

export function taoKhung(cho, state, c) {
  const view = new EditorView(cho, {
    state, nodeViews: nutHien(c), editable: c.suaDuoc,
    attributes: { spellcheck: "false", class: "trang", tabindex: "0", "aria-label": "Nội dung tài liệu" },
    dispatchTransaction: c.nhan,
    clipboardTextParser: (s, _$c, tho, v) => {
      if ((tho && !ep_md) || !giong_md.test(s)) return Slice.maxOpen(PMDOMParser.fromSchema(schema).parse(Object.assign(document.createElement("div"), { innerHTML: s.split(/\n{2,}/).map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`).join("") })).content);
      const m = `${s.replace(/\r\n?/g, "\n").trimEnd()}\n`; let doc; if (c.mdx()) try { doc = phanTich(m, undefined, true); } catch { /* không phải MDX hợp lệ: dán như markdown thường */ }
      return Slice.maxOpen((doc || phanTich(m)).content);
    },
    handlePaste: (_v, e) => {
      const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/"));
      if (f && !e.clipboardData.getData("text/plain")) { c.danAnh(f); return true; }
      // Trình soạn mã chép kèm HTML tô màu; chữ thuần là markdown thì ưu tiên chữ thuần.
      const s = e.clipboardData?.getData("text/plain"), h = e.clipboardData?.getData("text/html");
      if (s && h && /vscode|monaco|font-family:[^"]*(consolas|cascadia|mono)/i.test(h) && giong_md.test(s)) { ep_md = true; try { view.pasteText(s); } finally { ep_md = false; } return true; }
      return false;
    },
    handleClickOn: (_v, _p, _n, _np, e) => {
      const a = e.target.closest?.("a[href]");
      if (a && (!view.editable || e.ctrlKey)) { e.preventDefault(); c.moLienKet(a.getAttribute("href")); return true; }
      const ct = e.target.closest?.("sup[data-ct]");
      if (ct) { view.dom.querySelector(`[data-chu-thich="${CSS.escape(ct.dataset.ct)}"]`)?.scrollIntoView({ block: "center" }); return true; }
      return false;
    },
    handleDOMEvents: { click: (_v, e) => { if (e.target.closest?.("a[href]")) e.preventDefault(); return false; } },
  });
  return view;
}

/** Những gì đang bật ở chỗ con trỏ, cho thanh công cụ. */
export function dangO(s) {
  const { $from, from, to, empty } = s.selection;
  const ds = new Set(), nut = s.selection instanceof NodeSelection ? s.selection.node : null;
  const marks = empty ? s.storedMarks || $from.marks() : [];
  if (!empty && !nut) s.doc.nodesBetween(from, to, (n) => { if (n.isText) marks.push(...n.marks); });
  for (const m of marks) ds.add(m.type === M.the ? (m.attrs.tag === "span" || m.attrs.tag === "font" ? (/background/.test(mauTrongThe(m.attrs.mo)) ? "mark" : "mau") : m.attrs.tag) : m.type.name);
  let khoi = "p";
  for (let i = $from.depth; i > 0; i--) {
    const n = $from.node(i);
    if (n.type === N.heading) khoi = `h${n.attrs.level}`; else if (n.type === N.code_block) khoi = "ma";
    if (n.type === N.blockquote) ds.add("trich");
    if (n.type === N.table) ds.add("bang");
    if (n.type === N.list_item && !ds.has("ds")) { ds.add("ds"); ds.add(n.attrs.checked != null ? "viec" : $from.node(i - 1).type === N.ordered_list ? "so" : "cham"); }
  }
  return { ds, khoi, href: marks.find((m) => m.type === M.link)?.attrs.href };
}
export { schema, TextSelection, NodeSelection };
