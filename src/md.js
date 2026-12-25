// Lõi markdown: chữ nguồn <-> tài liệu ProseMirror.
// Nguyên tắc: khối nào người dùng không sửa thì khi ghi ra giữ nguyên từng ký tự của tệp gốc.
// Mỗi khối sinh ra lúc đọc được nhớ kèm đoạn chữ gốc (GOC). ProseMirror giữ nguyên đối tượng
// của khối không đổi, nên lúc ghi chỉ cần tra lại; khối mới hay khối đã sửa mới phải viết lại.
import { Schema, Fragment } from "prosemirror-model";
import { tableNodes } from "prosemirror-tables";
import { fromMarkdown } from "mdast-util-from-markdown";
import { toMarkdown } from "mdast-util-to-markdown";
import { gfm } from "micromark-extension-gfm";
import { gfmFromMarkdown, gfmToMarkdown } from "mdast-util-gfm";
import { math } from "micromark-extension-math";
import { mathFromMarkdown, mathToMarkdown } from "mdast-util-math";
import { frontmatter } from "micromark-extension-frontmatter";
import { frontmatterFromMarkdown, frontmatterToMarkdown } from "mdast-util-frontmatter";

const the_an_toan = new Set(["u", "ins", "mark", "sub", "sup", "kbd", "small", "b", "strong", "i", "em", "s", "del", "span", "font", "abbr", "cite", "q", "var", "samp"]);

/** Chỉ lấy màu chữ và màu nền từ thẻ mở; mọi thứ khác bỏ. */
export function mauTrongThe(mo) {
  const mau = "(#[0-9a-f]{3,8}|[a-z]+|rgba?\\([\\d\\s.,%]+\\))";
  const chu = new RegExp(`(?:^|[\\s;"'{,])color\\s*[:=]\\s*["']?${mau}`, "i").exec(mo);
  const nen = new RegExp(`background(?:-?color)?\\s*:\\s*["']?${mau}`, "i").exec(mo);
  return [chu && `color:${chu[1]}`, nen && `background-color:${nen[1]}`].filter(Boolean).join(";");
}

const bang = tableNodes({
  tableGroup: "block",
  cellContent: "paragraph",
  cellAttributes: {
    align: {
      default: null,
      getFromDOM: (d) => d.style.textAlign || d.getAttribute("align") || null,
      setDOMAttr: (v, a) => { if (v) a.style = `text-align:${v}`; },
    },
  },
});

export const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { content: "inline*", group: "block", parseDOM: [{ tag: "p" }], toDOM: () => ["p", 0] },
    heading: {
      attrs: { level: { default: 1 } }, content: "inline*", group: "block", defining: true,
      parseDOM: [1, 2, 3, 4, 5, 6].map((level) => ({ tag: `h${level}`, attrs: { level } })),
      toDOM: (n) => [`h${n.attrs.level}`, 0],
    },
    blockquote: { content: "block+", group: "block", defining: true, parseDOM: [{ tag: "blockquote" }], toDOM: () => ["blockquote", 0] },
    bullet_list: {
      attrs: { spread: { default: false } }, content: "list_item+", group: "block",
      parseDOM: [{ tag: "ul" }], toDOM: (n) => ["ul", n.attrs.spread ? { class: "thua" } : {}, 0],
    },
    ordered_list: {
      attrs: { start: { default: 1 }, spread: { default: false } }, content: "list_item+", group: "block",
      parseDOM: [{ tag: "ol", getAttrs: (d) => ({ start: d.hasAttribute("start") ? +d.getAttribute("start") : 1 }) }],
      toDOM: (n) => ["ol", { start: n.attrs.start, ...(n.attrs.spread ? { class: "thua" } : {}) }, 0],
    },
    list_item: {
      attrs: { checked: { default: null }, spread: { default: false } }, content: "block+", defining: true,
      parseDOM: [{ tag: "li", getAttrs: (d) => {
        const o = d.querySelector(":scope > input[type=checkbox], :scope > p > input[type=checkbox], :scope > label > input[type=checkbox]");
        return { checked: d.dataset.viec ? d.dataset.viec === "1" : o ? o.checked : null };
      } }],
      toDOM: (n) => ["li", n.attrs.checked == null ? {} : { "data-viec": n.attrs.checked ? "1" : "0" }, 0],
    },
    code_block: {
      attrs: { lang: { default: "" }, meta: { default: null }, thut: { default: false } },
      content: "text*", marks: "", group: "block", code: true, defining: true,
      parseDOM: [{ tag: "pre", preserveWhitespace: "full", getAttrs: (d) => ({
        lang: d.dataset.lang || /language-([\w+#-]+)/.exec(d.querySelector("code")?.className || "")?.[1] || "" }) }],
      toDOM: (n) => ["pre", { "data-lang": n.attrs.lang }, ["code", 0]],
    },
    horizontal_rule: { group: "block", parseDOM: [{ tag: "hr" }], toDOM: () => ["hr"] },
    // Khối giữ nguyên chữ nguồn: HTML, YAML đầu tệp, định nghĩa liên kết, công thức.
    raw_block: {
      attrs: { kieu: { default: "html" }, value: { default: "" } }, group: "block", atom: true,
      parseDOM: [{ tag: "div[data-tho]", getAttrs: (d) => ({ kieu: d.dataset.tho, value: d.dataset.value || "" }) }],
      toDOM: (n) => ["div", { "data-tho": n.attrs.kieu, "data-value": n.attrs.value }],
    },
    footnote_def: {
      attrs: { label: { default: "1" } }, content: "block+", group: "block", defining: true,
      parseDOM: [{ tag: "div[data-chu-thich]", getAttrs: (d) => ({ label: d.dataset.chuThich }) }],
      toDOM: (n) => ["div", { "data-chu-thich": n.attrs.label, class: "chu-thich", id: `ct-${n.attrs.label}` }, 0],
    },
    ...bang,
    text: { group: "inline" },
    hard_break: {
      attrs: { kieu: { default: "\\" } }, inline: true, group: "inline", selectable: false,
      leafText: () => "\n", parseDOM: [{ tag: "br" }], toDOM: () => ["br"],
    },
    // Xuống dòng trong tệp nhưng khi đọc chỉ là một dấu cách.
    soft_break: {
      inline: true, group: "inline", selectable: false, leafText: () => " ",
      parseDOM: [{ tag: "span.xd" }], toDOM: () => ["span", { class: "xd" }, " "],
    },
    image: {
      attrs: { src: { default: "" }, alt: { default: "" }, title: { default: null }, ref: { default: null } },
      inline: true, group: "inline", draggable: true,
      parseDOM: [{ tag: "img[src]", getAttrs: (d) => ({ src: d.dataset.src || d.getAttribute("src"), alt: d.alt || "", title: d.title || null }) }],
      toDOM: (n) => ["img", { src: n.attrs.src, alt: n.attrs.alt, "data-src": n.attrs.src }],
    },
    math_inline: {
      attrs: { value: { default: "" }, doi: { default: false } }, inline: true, group: "inline", atom: true,
      leafText: (n) => n.attrs.value,
      parseDOM: [{ tag: "span[data-toan]", getAttrs: (d) => ({ value: d.dataset.toan }) }],
      toDOM: (n) => ["span", { "data-toan": n.attrs.value }, n.attrs.value],
    },
    html_inline: {
      attrs: { value: { default: "" } }, inline: true, group: "inline", atom: true,
      parseDOM: [{ tag: "span[data-the]", getAttrs: (d) => ({ value: d.dataset.the }) }],
      toDOM: (n) => ["span", { "data-the": n.attrs.value }],
    },
    footnote_ref: {
      attrs: { label: { default: "1" } }, inline: true, group: "inline", atom: true,
      parseDOM: [{ tag: "sup[data-ct]", getAttrs: (d) => ({ label: d.dataset.ct }) }],
      toDOM: (n) => ["sup", { "data-ct": n.attrs.label, class: "ct" }, n.attrs.label],
    },
  },
  marks: {
    link: {
      attrs: { href: {}, title: { default: null }, ref: { default: null }, dang: { default: "" } }, inclusive: false,
      parseDOM: [{ tag: "a[href]", getAttrs: (d) => ({ href: d.getAttribute("href"), title: d.getAttribute("title") }) }],
      toDOM: (m) => ["a", { href: m.attrs.href, title: m.attrs.title, spellcheck: "false" }, 0],
    },
    // Gạch chân, tô nền, màu chữ... markdown không có nên lưu bằng thẻ HTML.
    the: {
      attrs: { tag: {}, mo: {} }, excludes: "",
      parseDOM: [
        { tag: "u", getAttrs: () => ({ tag: "u", mo: "<u>" }) }, { tag: "mark", getAttrs: () => ({ tag: "mark", mo: "<mark>" }) },
        { tag: "sub", getAttrs: () => ({ tag: "sub", mo: "<sub>" }) }, { tag: "sup:not([data-ct])", getAttrs: () => ({ tag: "sup", mo: "<sup>" }) },
        { tag: "kbd", getAttrs: () => ({ tag: "kbd", mo: "<kbd>" }) },
      ],
      toDOM: (m) => {
        const style = mauTrongThe(m.attrs.mo);
        const tag = m.attrs.tag === "font" ? "span" : m.attrs.tag;
        return [tag, style ? { style } : {}, 0];
      },
    },
    strong: { parseDOM: [{ tag: "strong" }, { tag: "b", getAttrs: (d) => d.style.fontWeight !== "normal" && null }, { style: "font-weight", getAttrs: (v) => /^(bold(er)?|[6-9]\d{2})$/.test(v) && null }], toDOM: () => ["strong", 0] },
    em: { parseDOM: [{ tag: "em" }, { tag: "i" }, { style: "font-style=italic" }], toDOM: () => ["em", 0] },
    del: { parseDOM: [{ tag: "del" }, { tag: "s" }, { tag: "strike" }], toDOM: () => ["del", 0] },
    code: { code: true, parseDOM: [{ tag: "code" }], toDOM: () => ["code", { spellcheck: "false" }, 0] },
  },
});

const N = schema.nodes, M = schema.marks;
const mo_rong = [gfm(), math()], mo_rong_m = [gfmFromMarkdown(), mathFromMarkdown()];
const thuong = { extensions: mo_rong, mdastExtensions: mo_rong_m };
const co_dau = { extensions: [...mo_rong, frontmatter(["yaml", "toml"])], mdastExtensions: [...mo_rong_m, frontmatterFromMarkdown(["yaml", "toml"])] };
// Phần mở rộng YAML làm hỏng trích dẫn phía sau nếu tệp mở đầu bằng đường kẻ `---` không phải YAML,
// nên chỉ bật khi khối đầu tệp thật sự có dòng đóng.
const cachDoc = (s) => (/^(---|\+\+\+)[ \t]*\n(?:[\s\S]*?\n)?\1[ \t]*(?:\n|$)/.test(s) ? co_dau : thuong);

let mdx = null;
/** Bộ đọc MDX khá nặng nên chỉ nạp khi có tệp .mdx. Phải chờ xong rồi mới gọi phanTich(…, true). */
export async function napMdx() { if (!mdx) { const m = await import("./mdx.js"); m.caiDat(thuong); mdx = m; } return mdx; }
/** Lỗi của bộ đọc MDX -> { dong, chu } để báo cho người dùng. */
export function loiMdx(e) {
  const r = e.reason || e.message || "", the = /`(<[^`]*>)`/.exec(r)?.[1];
  const chu = /^Expected a closing tag/.test(r) ? `Thẻ ${the} chưa có thẻ đóng` : /^Unexpected closing tag/.test(r) ? `Thẻ đóng ${the} không khớp thẻ mở nào` : /to create a comment in MDX/.test(r) ? "Ghi chú trong MDX viết là {/* … */}, không dùng <!-- -->"
    : /closing brace/.test(r) ? "Dấu { chưa có dấu } đóng lại" : /with acorn/.test(r) ? "Mã trong { } hoặc dòng import, export sai cú pháp JavaScript" : /^Unexpected (character|end of file)/.test(r) ? "Thẻ viết dở hoặc có ký tự sai. Muốn viết dấu < hay { như chữ thường thì thêm \\ phía trước" : r;
  return { dong: e.line || +/\((\d+):\d+/.exec(r)?.[1] || 1, chu };
}
export const mdxRaHtml = (s) => mdx.raHtml(s);
export const mdxRaChu = (s) => (mdx ? mdx.raChu(s) : s);

// ---------------------------------------------------------------- đọc

const GOC = new WeakMap(); // khối -> { chu, truoc, sau, i, luot }
let luot = 0;

function vung(n, c) { return c.nguon.slice(n.position.start.offset, n.position.end.offset); }
/** Như vung, nhưng bỏ phần thụt hay dấu > mà danh sách, trích dẫn bên ngoài thêm vào đầu các dòng sau. */
function vungCon(n, c) {
  const k = n.position.start.column - 1;
  return vung(n, c).split("\n").map((d, i) => (i && k ? d.slice(/^[ \t>]*/.exec(d.slice(0, k))[0].length) : d)).join("\n");
}

function dong(con, c, marks = []) {
  const ra = [];
  const chu = (s, m = marks) => {
    s.split("\n").forEach((p, i) => {
      if (i) ra.push(N.soft_break.create(null, null, m));
      if (p) ra.push(schema.text(p, m));
    });
  };
  for (let i = 0; i < con.length; i++) {
    const n = con[i];
    switch (n.type) {
      case "text": chu(n.value); break;
      case "strong": ra.push(...dong(n.children, c, M.strong.create().addToSet(marks))); break;
      case "emphasis": ra.push(...dong(n.children, c, M.em.create().addToSet(marks))); break;
      case "delete": ra.push(...dong(n.children, c, M.del.create().addToSet(marks))); break;
      case "inlineCode": if (n.value) ra.push(schema.text(n.value.replace(/\n/g, " "), M.code.create().addToSet(marks))); break;
      case "break": ra.push(N.hard_break.create({ kieu: vung(n, c)[0] === "\\" ? "\\" : "  " }, null, marks)); break;
      case "link": {
        const d = vung(n, c)[0];
        const dang = d === "<" ? "<" : d === "[" ? "" : "tran";
        ra.push(...dong(n.children, c, M.link.create({ href: n.url, title: n.title ?? null, dang }).addToSet(marks)));
        break;
      }
      case "linkReference": {
        const dn = c.dn.get(n.identifier);
        ra.push(...dong(n.children, c, M.link.create({ href: dn?.url ?? "", title: dn?.title ?? null, ref: `${n.referenceType}:${n.label}` }).addToSet(marks)));
        break;
      }
      case "image": ra.push(N.image.create({ src: n.url, alt: n.alt ?? "", title: n.title ?? null }, null, marks)); break;
      case "imageReference": {
        const dn = c.dn.get(n.identifier);
        ra.push(N.image.create({ src: dn?.url ?? "", alt: n.alt ?? "", title: dn?.title ?? null, ref: `${n.referenceType}:${n.label}` }, null, marks));
        break;
      }
      case "inlineMath": {
        const s = vung(n, c), sau = c.nguon[n.position.end.offset] ?? "";
        // Giá tiền kiểu "$5 và $10" không phải công thức (luật của GitHub).
        if (!s.startsWith("$$") && (/^\$\s|\s\$$/.test(s) || /\d/.test(sau))) chu(s);
        else ra.push(N.math_inline.create({ value: n.value, doi: s.startsWith("$$") }, null, marks));
        break;
      }
      case "footnoteReference": ra.push(N.footnote_ref.create({ label: n.label }, null, marks)); break;
      case "html": {
        if (/^<br\s*\/?>$/i.test(n.value)) { ra.push(N.hard_break.create({ kieu: n.value }, null, marks)); break; }
        const m = /^<([a-z]+)(\s[^>]*)?>$/i.exec(n.value);
        const tag = m?.[1].toLowerCase();
        if (tag && the_an_toan.has(tag) && !n.value.endsWith("/>")) {
          let sau = 0, j = i + 1;
          for (; j < con.length; j++) {
            if (con[j].type !== "html") continue;
            const v = con[j].value.toLowerCase();
            if (v === `</${tag}>`) { if (!sau) break; sau--; } else if (new RegExp(`^<${tag}[\\s>]`).test(v)) sau++;
          }
          if (j < con.length && j > i + 1) {
            ra.push(...dong(con.slice(i + 1, j), c, M.the.create({ tag, mo: n.value }).addToSet(marks)));
            i = j; break;
          }
        }
        ra.push(N.html_inline.create({ value: n.value }, null, marks));
        break;
      }
      case "mdxJsxTextElement": {
        const s = vungCon(n, c);
        if (n.name === "br") { ra.push(N.hard_break.create({ kieu: s }, null, marks)); break; }
        if (the_an_toan.has(n.name) && n.children.length) {
          ra.push(...dong(n.children, c, M.the.create({ tag: n.name, mo: c.nguon.slice(n.position.start.offset, n.children[0].position.start.offset) }).addToSet(marks)));
          break;
        }
        ra.push(N.html_inline.create({ value: s }, null, marks)); break;
      }
      case "mdxTextExpression": ra.push(N.html_inline.create({ value: vungCon(n, c) }, null, marks)); break;
      default: chu(vung(n, c));
    }
  }
  return ra;
}

function cacKhoi(con, c) {
  const ra = con.map((n) => khoi(n, c));
  return ra.length ? ra : [N.paragraph.create()];
}

function khoi(n, c) {
  switch (n.type) {
    case "paragraph": return N.paragraph.create(null, dong(n.children, c));
    case "heading": return N.heading.create({ level: n.depth }, dong(n.children, c));
    case "thematicBreak": return N.horizontal_rule.create();
    case "blockquote": return N.blockquote.create(null, cacKhoi(n.children, c));
    case "code": return N.code_block.create({ lang: n.lang ?? "", meta: n.meta ?? null, thut: !/^\s*(`{3}|~{3})/.test(vung(n, c)) }, n.value ? schema.text(n.value) : null);
    case "list": {
      const muc = n.children.map((li) => N.list_item.create({ checked: li.checked ?? null, spread: !!li.spread }, cacKhoi(li.children, c)));
      const spread = !!n.spread || n.children.some((x) => x.spread);
      const ds = n.ordered ? N.ordered_list.create({ start: n.start ?? 1, spread }, muc) : N.bullet_list.create({ spread }, muc);
      if (c.goc === n && n.position.start.column === 1) ghiNho(muc, n.children, c);
      return ds;
    }
    case "table": {
      const cot = Math.max(...n.children.map((h) => h.children.length));
      const hang = n.children.map((h, i) => {
        const o = [];
        for (let k = 0; k < cot; k++) {
          const kieu = i ? N.table_cell : N.table_header;
          o.push(kieu.create({ align: n.align?.[k] ?? null }, N.paragraph.create(null, h.children[k] ? dong(h.children[k].children, c) : null)));
        }
        return N.table_row.create(null, o);
      });
      const b = N.table.create(null, hang);
      if (c.goc === n) ghiNho(hang, n.children, c);
      return b;
    }
    case "footnoteDefinition": return N.footnote_def.create({ label: n.label }, cacKhoi(n.children, c));
    case "math": return N.raw_block.create({ kieu: "toan", value: n.value });
    case "html": return N.raw_block.create({ kieu: "html", value: n.value });
    case "yaml": case "toml": return N.raw_block.create({ kieu: n.type, value: n.value });
    case "definition": return N.raw_block.create({ kieu: "dn", value: vung(n, c) });
    case "mdxJsxFlowElement": return N.raw_block.create({ kieu: "jsx", value: vungCon(n, c) });
    case "mdxFlowExpression": return N.raw_block.create({ kieu: "bt", value: vungCon(n, c) });
    case "mdxjsEsm": return N.raw_block.create({ kieu: "esm", value: vung(n, c) });
    default: return N.raw_block.create({ kieu: "khac", value: vung(n, c) });
  }
}

function ghiNho(nut, cay, c, vt = cay.map((n) => [n.position.start.offset, n.position.end.offset])) {
  vt.forEach(([a, b], i) => {
    GOC.set(nut[i], {
      chu: c.nguon.slice(a, b), truoc: c.nguon.slice(i ? vt[i - 1][1] : 0, a), i, luot: c.luot, so: vt.length,
      tiep: i + 1 < vt.length ? c.nguon.slice(b, vt[i + 1][0]) : null, sau: i === vt.length - 1 ? c.nguon.slice(b) : "",
    });
  });
}

/**
 * Bộ đọc chậm dần theo độ dài tệp, nên tệp lớn được cắt thành đoạn để đọc riêng.
 * Chỉ cắt ở dòng trống mà dòng kế chắc chắn mở khối mới ở cấp ngoài cùng.
 */
export function catDoan(s, nguong = 24000, co = 6000) {
  if (s.length < nguong || /^ {0,3}\[[^\]\n]+\]:/m.test(s)) return [s];
  const ra = [];
  let dau = 0, i = 0, rao = null, toan = false, trong = false, html = null;
  while (i < s.length) {
    let e = s.indexOf("\n", i); if (e < 0) e = s.length;
    const d = s.slice(i, e);
    if (trong && !rao && !toan && !html && i - dau >= co && /^[^\s\-+<\d>]/.test(d) && !/^\*(\s|$)/.test(d)) { ra.push(s.slice(dau, i)); dau = i; }
    const m = /^[\s>*+\-\d.)]*(`{3,}|~{3,})(.*)$/.exec(d);
    if (rao) { if (m && m[1][0] === rao[0] && m[1].length >= rao.length && !m[2].trim()) rao = null; }
    else if (m && !(m[1][0] === "`" && m[2].includes("`"))) rao = m[1];
    else {
      if (((d.match(/\$\$/g) || []).length & 1) === 1) toan = !toan;
      const h = !html && /<(pre|script|style|textarea)\b|<!--|<\?|<!/i.exec(d);
      if (h) html = h[1] ? `</${h[1].toLowerCase()}>` : h[0] === "<!--" ? "-->" : h[0] === "<?" ? "?>" : ">";
      if (html && d.toLowerCase().includes(html)) html = null;
    }
    trong = !d.trim(); i = e + 1;
  }
  ra.push(s.slice(dau));
  return ra;
}

/** Chữ nguồn (xuống dòng bằng \n) -> tài liệu. Với `la_mdx`, cú pháp sai thì ném lỗi có `line` và `reason`. */
export function phanTich(nguon, nguong, la_mdx) {
  const con = [], vt = [], l = ++luot;
  let goc = 0;
  for (const doan of la_mdx ? [nguon] : catDoan(nguon, nguong, nguong ? 1 : undefined)) {
    const cay = la_mdx ? mdx.doc(doan, cachDoc(doan)) : fromMarkdown(doan, goc ? thuong : cachDoc(doan));
    const dn = new Map();
    (function tim(n) { if (n.type === "definition" && !dn.has(n.identifier)) dn.set(n.identifier, n); n.children?.forEach(tim); })(cay);
    const c = { nguon: doan, dn, luot: l, goc: null };
    for (const n of cay.children) { c.goc = n; con.push(khoi(n, c)); vt.push([goc + n.position.start.offset, goc + n.position.end.offset]); }
    goc += doan.length;
  }
  if (con.length) ghiNho(con, null, { nguon, luot: l }, vt); else con.push(N.paragraph.create());
  return N.doc.create(null, con);
}

/** Sau khi `cu` được chỉnh cho giống `moi`: chuyển phần nhớ của `moi` sang các khối của `cu`. */
export function chuyenNho(cu, moi) {
  if (cu.childCount !== moi.childCount) return;
  moi.forEach((n, _o, i) => {
    const d = cu.child(i), g = GOC.get(n);
    if (g) GOC.set(d, g);
    if (d !== n && /_list$|^table$/.test(n.type.name) && d.childCount === n.childCount)
      n.forEach((m, _p, k) => { const h = GOC.get(m); if (h) GOC.set(d.child(k), h); else GOC.delete(d.child(k)); });
  });
}

// ---------------------------------------------------------------- ghi

const mac_dinh = { bullet: "-", emphasis: "*", strong: "*", rule: "-", fence: "`", bulletOrdered: "." };

/** Nhận ra thói quen viết của tệp để khối viết lại không lạc kiểu. */
export function thoiQuen(nguon) {
  const dem = (r) => (nguon.match(r) || []).length;
  const g = { ...mac_dinh };
  const bl = [["-", dem(/^\s*- /gm)], ["*", dem(/^\s*\* /gm)], ["+", dem(/^\s*\+ /gm)]].sort((a, b) => b[1] - a[1]);
  if (bl[0][1]) g.bullet = bl[0][0];
  if (dem(/(^|[^\w_])_[^_\s][^_\n]*_(?![\w_])/gm) > dem(/(^|[^*])\*[^*\s][^*\n]*\*(?!\*)/gm)) g.emphasis = "_";
  if (dem(/__[^_\n]+__/g) > dem(/\*\*[^*\n]+\*\*/g)) g.strong = "_";
  if (dem(/^~~~/gm) > dem(/^```/gm)) g.fence = "~";
  if (dem(/^\*\*\*+\s*$/gm) > dem(/^---+\s*$/gm)) g.rule = "*";
  if (dem(/^\s*\d+\) /gm) > dem(/^\s*\d+\. /gm)) g.bulletOrdered = ")";
  return g;
}

function boTrang(con) {
  let dau = "", cuoi = "";
  while (con.length && con[0].type === "text" && /^\s/.test(con[0].value)) {
    const m = /^\s+/.exec(con[0].value)[0]; dau += m; con[0].value = con[0].value.slice(m.length);
    if (!con[0].value) con.shift();
  }
  while (con.length && con.at(-1).type === "text" && /\s$/.test(con.at(-1).value)) {
    const m = /\s+$/.exec(con.at(-1).value)[0]; cuoi = m + cuoi; con.at(-1).value = con.at(-1).value.slice(0, -m.length);
    if (!con.at(-1).value) con.pop();
  }
  return [dau, con, cuoi];
}

function day(ra, n) {
  const t = ra.at(-1);
  if (n.type === "text" && t?.type === "text") t.value += n.value; else ra.push(n);
}

function laRa(n, o) {
  switch (n.type.name) {
    case "text": return { type: "text", value: n.text };
    case "soft_break": return { type: "text", value: o ? " " : "\n" };
    case "hard_break": return n.attrs.kieu[0] === "<" ? { type: "html", value: n.attrs.kieu } : o ? { type: "html", value: "<br>" } : n.attrs.kieu === "\\" ? { type: "break" } : { type: "tho", value: "  \n" };
    case "image": {
      const { src, alt, title, ref } = n.attrs;
      if (ref) { const [referenceType, ...l] = ref.split(":"); return { type: "imageReference", alt, label: l.join(":"), identifier: l.join(":").toLowerCase(), referenceType }; }
      return { type: "image", url: src, alt, title };
    }
    case "math_inline": return n.attrs.doi ? { type: "tho", value: `$$${n.attrs.value}$$` } : { type: "inlineMath", value: n.attrs.value };
    case "html_inline": return { type: "html", value: n.attrs.value };
    case "footnote_ref": return { type: "footnoteReference", label: n.attrs.label, identifier: n.attrs.label.toLowerCase() };
  }
}

function nhom(ds, o) {
  const ra = [];
  for (let i = 0; i < ds.length;) {
    const { nut, marks } = ds[i];
    const ngoai = marks.filter((m) => m.type !== M.code);
    if (!ngoai.length) {
      if (marks.length && nut.isText) {
        let s = "", j = i;
        for (; j < ds.length && ds[j].nut.isText && ds[j].marks.length === 1 && ds[j].marks[0].type === M.code; j++) s += ds[j].nut.text;
        day(ra, { type: "inlineCode", value: s }); i = j;
      } else { day(ra, laRa(nut, o)); i++; }
      continue;
    }
    let m = null, dai = 0;
    for (const x of ngoai) { let j = i; while (j < ds.length && x.isInSet(ds[j].marks)) j++; if (j - i > dai) { dai = j - i; m = x; } }
    const con = nhom(ds.slice(i, i + dai).map((d) => ({ nut: d.nut, marks: m.removeFromSet(d.marks) })), o);
    i += dai;
    if (m.type === M.the) {
      day(ra, { type: "html", value: m.attrs.mo }); con.forEach((x) => day(ra, x)); day(ra, { type: "html", value: `</${m.attrs.tag}>` });
    } else if (m.type === M.link) {
      const { href, title, ref, dang } = m.attrs;
      const chu = con.length === 1 && con[0].type === "text" ? con[0].value : null;
      const khop = chu && (href === chu || href === `http://${chu}` || href === `mailto:${chu}`);
      if (ref) { const [referenceType, ...l] = ref.split(":"); day(ra, { type: "linkReference", label: l.join(":"), identifier: l.join(":").toLowerCase(), referenceType, children: con }); }
      else if (dang && khop) day(ra, { type: "tho", value: dang === "<" ? `<${chu}>` : chu });
      else day(ra, { type: "link", url: href, title, children: con });
    } else {
      const [dau, giua, cuoi] = boTrang(con);
      if (dau) day(ra, { type: "text", value: dau });
      if (giua.length) day(ra, { type: { strong: "strong", em: "emphasis", del: "delete" }[m.type.name], children: giua });
      if (cuoi) day(ra, { type: "text", value: cuoi });
    }
  }
  return ra;
}

function dongRa(n, o = false) {
  const ds = [];
  n.forEach((x) => ds.push({ nut: x, marks: x.marks }));
  while (ds.length && ds.at(-1).nut.type === N.hard_break) ds.pop();
  return boTrang(nhom(ds, o))[1];
}

function khoiRa(n) {
  const con = () => { const r = []; n.forEach((x) => { if (!(x.type === N.paragraph && !x.childCount)) r.push(khoiRa(x)); }); return r; };
  switch (n.type.name) {
    case "paragraph": return { type: "paragraph", children: dongRa(n) };
    case "heading": return { type: "heading", depth: n.attrs.level, children: dongRa(n).map((x) => (x.type === "break" || x.type === "tho" && x.value === "  \n" ? { type: "html", value: "<br>" } : x.type === "text" ? { ...x, value: x.value.replace(/\n/g, " ") } : x)) };
    case "horizontal_rule": return { type: "thematicBreak" };
    case "blockquote": return { type: "blockquote", children: con() };
    case "code_block": return { type: "code", lang: n.attrs.lang || (n.attrs.meta ? "text" : null), meta: n.attrs.meta, value: n.textContent, thut: n.attrs.thut };
    case "bullet_list": case "ordered_list": {
      const r = [];
      n.forEach((x) => r.push(mucRa(x)));
      return { type: "list", ordered: n.type === N.ordered_list, start: n.attrs.start, spread: n.attrs.spread, children: r };
    }
    case "table": {
      const r = [];
      let cot = 0; n.forEach((h) => { let s = 0; h.forEach((o) => { s += o.attrs.colspan || 1; }); cot = Math.max(cot, s); });
      n.forEach((h) => r.push(hangRa(h, cot)));
      const align = []; n.firstChild.forEach((o) => align.push(["left", "right", "center"].includes(o.attrs.align) ? o.attrs.align : null));
      return { type: "table", align, children: r };
    }
    case "footnote_def": return { type: "footnoteDefinition", label: n.attrs.label, identifier: n.attrs.label.toLowerCase(), children: con() };
    case "raw_block": {
      const { kieu, value } = n.attrs;
      if (kieu === "toan") return { type: "math", value };
      if (kieu === "yaml" || kieu === "toml") return { type: kieu, value };
      return { type: "html", value };
    }
  }
}

function mucRa(x) {
  const r = [];
  x.forEach((k, _o, i) => { if (i && k.type === N.paragraph && !k.childCount) return; r.push(khoiRa(k)); });
  return { type: "listItem", checked: x.attrs.checked, spread: x.attrs.spread, children: r };
}

function hangRa(h, cot) {
  const o = [];
  h.forEach((x) => {
    const c = []; x.forEach((p, _o, i) => { if (i) c.push({ type: "html", value: "<br>" }); c.push(...dongRa(p, true)); });
    o.push({ type: "tableCell", children: c });
    for (let k = 1; k < (x.attrs.colspan || 1); k++) o.push({ type: "tableCell", children: [] });
  });
  while (o.length < cot) o.push({ type: "tableCell", children: [] });
  return { type: "tableRow", children: o };
}

/** MDX là JSX: thẻ đơn phải tự đóng, và <https://…> bị hiểu là thẻ. */
function hopMdx(n) {
  if (n.type === "html") n.value = n.value.replace(/<(br|hr)\s*>/gi, "<$1 />");
  if (n.type === "tho" && n.value[0] === "<") { const u = n.value.slice(1, -1); Object.assign(n, { type: "link", url: /^[\w.+-]+@/.test(u) ? `mailto:${u}` : u, title: null, children: [{ type: "text", value: u }] }); }
  n.children?.forEach(hopMdx); return n;
}

function chuoi(cay, g) {
  if (g.mdx) hopMdx(cay);
  return toMarkdown(cay, {
    ...g, bulletOther: g.bullet === "-" ? "*" : "-", ruleRepetition: 3, listItemIndent: "one", fences: true, resourceLink: true,
    extensions: [gfmToMarkdown({ tablePipeAlign: false }), mathToMarkdown(), frontmatterToMarkdown(["yaml", "toml"]), ...(g.mdx ? [mdx.mdxToMarkdown()] : [])],
    handlers: {
      tho: (n) => n.value,
      ...(cay.type === "code" && cay.thut && !cay.lang && /\S/.test(cay.value) && !/^\s*\n|\n\s*$/.test(cay.value)
        ? { code: (n) => n.value.split("\n").map((d) => (d ? "    " + d : d)).join("\n") } : {}),
    },
  }).replace(/\n$/, "");
}

const bo_qua = new Set(["spread", "kieu_dong", "thut", "dang"]);
const dau = (n) => JSON.stringify(n.toJSON(), (k, v) => (bo_qua.has(k) ? undefined : k === "kieu" && /^<br/i.test(v) ? "<br>" : v));

/** Bộ viết chuẩn thêm nhiều dấu \ thừa (ten\_bien). Bỏ dấu nào mà đọc lại vẫn ra đúng khối đó. */
function rutThoat(md, nut, dn, la_mdx) {
  const vt = [...md.matchAll(/\\(?=[!-/:-@[-`{-~])/g)].map((m) => m.index);
  if (!vt.length || vt.length > 200) return md;
  const dich = dau(nut);
  const dung = (s) => { try { const d = phanTich(dn ? `${s}\n\n${dn}` : s, undefined, la_mdx); return dau(d.firstChild) === dich && (dn || d.childCount === 1); } catch { return false; } };
  if (!dung(md)) return md;
  const bo = new Set(vt);
  const ghep = (b) => { let s = "", k = 0; for (const i of vt) if (b.has(i)) { s += md.slice(k, i); k = i + 1; } return s + md.slice(k); };
  const tat = ghep(bo);
  if (dung(tat)) return tat;
  if (vt.length > 24) return md;
  const duoc = new Set();
  for (const i of vt) { duoc.add(i); if (!dung(ghep(duoc))) duoc.delete(i); }
  return ghep(duoc);
}

function vietDanhSach(n, g, dn) {
  let co = false; n.forEach((x) => { if (GOC.has(x)) co = true; });
  if (!co) return null;
  const thu_tu = n.type === N.ordered_list;
  let so1 = null, tang = true;
  n.forEach((x) => { const h = GOC.get(x); if (h && thu_tu) { const s = +/^\d+/.exec(h.chu)?.[0]; if (h.i === 1 && s === so1) tang = false; if (h.i === 0) so1 = s; } });
  let ra = "", truoc = null, gg = null;
  n.forEach((x) => { const h = GOC.get(x); if (h && !gg) gg = { ...g, ...(thu_tu ? { bulletOrdered: /^\d+([.)])/.exec(h.chu)?.[1] || "." } : { bullet: h.chu[0] }) }; });
  n.forEach((x, _o, i) => {
    const h = GOC.get(x), so = n.attrs.start + (tang ? i : 0);
    let s;
    if (h && !thu_tu) s = h.chu;
    else if (h && +/^\d+/.exec(h.chu)?.[0] === so) s = h.chu;
    else if (h && /^\d+/.exec(h.chu)?.[0].length === String(so).length) s = h.chu.replace(/^\d+/, String(so));
    else {
      const mot = n.type.create({ ...n.attrs, start: so }, x);
      s = rutThoat(chuoi(khoiRa(mot), gg), mot, dn, g.mdx);
      GOC.set(x, { chu: s, luot: 0, i: -1, truoc: "" });
    }
    if (i) ra += h && truoc && h.luot === truoc.luot && h.i === truoc.i + 1 ? h.truoc : n.attrs.spread ? "\n\n" : "\n";
    ra += s; truoc = h;
  });
  return ra;
}

function vietBang(n, g) {
  const dau_ = GOC.get(n.firstChild);
  let hai = null; n.forEach((h) => { const x = GOC.get(h); if (x?.i === 1) hai = x; });
  const cot = n.firstChild.childCount;
  // Dòng gạch dưới tiêu đề bảng nằm giữa hàng 0 và hàng 1 của tệp gốc.
  const gach = dau_?.tiep ?? hai?.truoc;
  if (!gach) return null;
  const canh = gach.trim().replace(/^\||\|$/g, "").split("|").map((s) => { const t = s.trim(); return t[0] === ":" ? (t.at(-1) === ":" ? "center" : "left") : t.at(-1) === ":" ? "right" : null; });
  let hop = canh.length === cot;
  n.forEach((h) => { if (h.childCount !== cot) hop = false; });
  n.firstChild.forEach((o, _p, i) => { if ((o.attrs.align ?? null) !== canh[i]) hop = false; });
  if (!hop) return null;
  const ra = [];
  n.forEach((h, _o, i) => {
    const x = GOC.get(h);
    const chu = x ? x.chu : chuoi({ type: "table", align: [], children: [hangRa(h, cot)] }, g).split("\n")[0];
    if (!x) GOC.set(h, { chu, luot: 0, i: -1, truoc: "", tiep: i ? null : gach });
    ra.push(chu);
    if (!i) ra.push(gach.replace(/^\n|\n$/g, ""));
  });
  return ra.join("\n");
}

/** Viết lại một khối, bỏ qua phần nhớ của chính khối đó. */
export function vietKhoi(n, g = mac_dinh, dn = "") {
  if (n.type === N.raw_block && !["toan", "yaml", "toml"].includes(n.attrs.kieu)) return n.attrs.value;
  if (n.type === N.bullet_list || n.type === N.ordered_list) { const s = vietDanhSach(n, g, dn); if (s != null) return s; }
  if (n.type === N.table) { const s = vietBang(n, g); if (s != null) return s; }
  return rutThoat(chuoi(khoiRa(n), g), n, dn, g.mdx);
}

/**
 * Tài liệu -> chữ nguồn. Trả kèm vị trí bắt đầu của từng khối (để cuộn đồng bộ hai khung).
 * Khối viết lại được nhớ luôn nên mỗi phím gõ chỉ phải viết đúng khối đang sửa.
 */
export function thanhChu(doc, g = mac_dinh) {
  let ra = "", truoc = null, dn = null, cuoi = null;
  const dau_khoi = [];
  const lay_dn = () => {
    if (dn == null) { const d = []; doc.forEach((n) => { if (n.type === N.raw_block && n.attrs.kieu === "dn") d.push(n.attrs.value); }); dn = d.join("\n"); }
    return dn;
  };
  doc.forEach((n, _o, i) => {
    let h = GOC.get(n);
    if (!h) {
      const trong = n.type === N.paragraph && !n.childCount;
      h = { chu: trong ? "" : vietKhoi(n, g, lay_dn()), luot: 0, i: -1, truoc: "", sau: "" };
      GOC.set(n, h);
    }
    if (!h.chu && n.type === N.paragraph) { dau_khoi.push(ra.length); return; }
    if (h.luot && truoc?.luot === h.luot && h.i === truoc.i + 1) ra += h.truoc;
    else if (ra) ra += "\n\n";
    else if (h.luot && h.i === 0) ra += h.truoc;
    dau_khoi.push(ra.length);
    ra += h.chu; truoc = h;
    if (h.sau || h.luot) cuoi = h;
  });
  ra += truoc && truoc.luot && truoc.i === truoc.so - 1 ? truoc.sau : ra ? "\n" : "";
  return { chu: ra, dau: dau_khoi };
}

export const so_sanh = dau;
export { Fragment };
