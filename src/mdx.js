// Phần riêng cho tệp .mdx, chỉ nạp khi mở tệp loại này.
// Thành phần (<InfoRow …>) là mã của trang web nên không chạy ở đây: chỉ lấy chữ và dữ liệu viết sẵn trong thẻ để bày ra đọc.
import { fromMarkdown } from "mdast-util-from-markdown";
import { mdxjs } from "micromark-extension-mdxjs";
import { mdxFromMarkdown, mdxToMarkdown } from "mdast-util-mdx";

export { mdxToMarkdown };
let thuong;
export function caiDat(k) { thuong = k; }
/** `k`: bộ mở rộng markdown đi kèm (có hay không có phần đầu tệp YAML). */
export const doc = (s, k = thuong) => fromMarkdown(s, { extensions: [...k.extensions, mdxjs()], mdastExtensions: [...k.mdastExtensions, mdxFromMarkdown()] });

const thoat = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Chỉ hiểu dữ liệu viết sẵn (chữ, số, mảng, đối tượng). Không bao giờ chạy mã. */
function giaTri(n) {
  switch (n?.type) {
    case "Literal": return n.value;
    case "TemplateLiteral": return n.expressions.length ? undefined : n.quasis[0].value.cooked;
    case "UnaryExpression": return n.operator === "-" && typeof giaTri(n.argument) === "number" ? -giaTri(n.argument) : undefined;
    case "ArrayExpression": return n.elements.map(giaTri).filter((x) => x !== undefined);
    case "ObjectExpression": return Object.fromEntries(n.properties.filter((p) => p.type === "Property" && !p.computed).map((p) => [p.key.name ?? p.key.value, giaTri(p.value)]).filter(([, v]) => v !== undefined));
  }
}
const bieuThuc = (e) => giaTri(e?.data?.estree?.body[0]?.expression);
const thuocTinh = (n) => Object.fromEntries(n.attributes.filter((a) => a.type === "mdxJsxAttribute").map((a) => [a.name, a.value == null ? true : typeof a.value === "string" ? a.value : bieuThuc(a.value)]).filter(([, v]) => v !== undefined));

const cu_phap = new Set(["href", "src", "alt", "title", "width", "height", "align", "valign", "colspan", "rowspan", "start", "open", "controls"]);
function theThuong(n, c) {
  const p = thuocTinh(n);
  let t = "";
  for (const [k, v] of Object.entries(p)) {
    if (k === "style") t += ` style="${thoat(typeof v === "object" ? Object.entries(v).map(([a, b]) => `${a.replace(/[A-Z]/g, (x) => `-${x.toLowerCase()}`)}:${typeof b === "number" && b && !/opacity|weight|height|flex|order/i.test(a) ? `${b}px` : b}`).join(";") : v)}"`;
    else if (cu_phap.has(k.toLowerCase()) && typeof v !== "object") t += v === true ? ` ${k}` : ` ${k}="${thoat(v)}"`;
  }
  return /^(br|hr|img|input|source|wbr|col)$/.test(n.name) ? `<${n.name}${t}>` : `<${n.name}${t}>${c}</${n.name}>`;
}

const mau_ten = { blue: "#2f6fd0", red: "#c8453b", green: "#2f8a57", orange: "#c86a1d", purple: "#7a4fc0", violet: "#7a4fc0", yellow: "#b98a10", pink: "#c2478a", teal: "#1c8686", gray: "#7a7a85", grey: "#7a7a85" };
const mauCua = (v) => (typeof v !== "string" ? "" : mau_ten[v.toLowerCase()] || (/^#[0-9a-f]{3,8}$/i.test(v) ? v : ""));
const kieu_mau = (v) => (mauCua(v) ? ` style="--tp:${mauCua(v)}"` : "");
const TIEU = ["title", "name", "heading", "label"], NHAN = ["tag", "badge", "eyebrow", "code", "letter"], bo_khoa = /colou?r|icon|class|style|variant|size|glyph|^(id|key|slot|collapsed|columns|lang)$/i;
// Chữ trong thuộc tính thường kèm thẻ HTML; phần hiện sẽ lọc lại bằng DOMPurify.
const lay = (p, ds) => { const k = ds.find((x) => typeof p[x] === "string" && p[x].trim()); return k ? [k, p[k]] : [null, ""]; };
const doi_tuong = (x) => x && typeof x === "object" && !Array.isArray(x);

function dauMuc(p, bo) {
  const [k1, tieu] = lay(p, TIEU), [k2, nhan] = lay(p, NHAN); bo.add(k1).add(k2);
  return (nhan ? `<span class="tp-nhan">${nhan}</span> ` : "") + (tieu ? `<strong class="tp-tieu">${tieu}</strong>` : "");
}
function duLieu(ds) {
  if (!ds.length) return "";
  if (!ds.every(doi_tuong)) return `<ul>${ds.map((x) => `<li>${doi_tuong(x) ? thanMuc(x) : Array.isArray(x) ? duLieu(x) : thoat(x)}</li>`).join("")}</ul>`;
  const cay = (x) => { const bo = new Set(); const con = Array.isArray(x.children) ? x.children.filter(doi_tuong) : []; return `<li>${dauMuc(x, bo)}${con.length ? `<ul>${con.map(cay).join("")}</ul>` : ""}</li>`; };
  if (ds.some((x) => Array.isArray(x.children))) return `<ul class="tp-cay">${ds.map(cay).join("")}</ul>`;
  const cot = [...new Set(ds.flatMap(Object.keys))].filter((k) => !bo_khoa.test(k) && ds.some((x) => ["string", "number"].includes(typeof x[k])));
  if (cot.length && ds.every((x) => cot.every((k) => String(x[k] ?? "").length <= 44))) return `<table class="tp-bang">${ds.map((x) => `<tr${kieu_mau(x.color)}>${cot.map((k) => `<td>${x[k] ?? ""}</td>`).join("")}</tr>`).join("")}</table>`;
  return `<ul class="tp-muc">${ds.map((x) => `<li${kieu_mau(x.color)}>${thanMuc(x)}</li>`).join("")}</ul>`;
}
function thanMuc(p, ngoai) {
  const bo = new Set(), dau = dauMuc(p, bo);
  let ra = dau ? `<div class="tp-dau">${dau}</div>` : "";
  const nhieu = Object.values(p).filter(Array.isArray).length > 1;
  for (const [k, v] of Object.entries(p)) {
    if (bo.has(k) || bo_khoa.test(k)) continue;
    if (Array.isArray(v)) ra += (nhieu ? `<div class="tp-khoa">${thoat(k)}</div>` : "") + duLieu(v);
    else if (doi_tuong(v)) ra += thanMuc(v);
    else if (typeof v !== "string" || !v.trim()) continue;
    else if (/^(src|image|img|cover|poster|thumbnail)$/i.test(k) && /\.(png|jpe?g|gif|webp|svg|avif)([?#]|$)/i.test(v)) ra += `<p><img src="${thoat(v)}" alt="${thoat(p.alt ?? "")}"></p>`;
    else if (/^(https?:|\/|\.\.?\/)\S*$/.test(v)) ra += `<p><a href="${thoat(v)}">${thoat(v)}</a></p>`;
    // Từ khoá cấu hình kiểu "grid" hay "left" không phải nội dung để đọc.
    else if (!ngoai || /\s/.test(v) || /[^\x00-\x7f]/.test(v)) ra += `<p>${v.trim().replace(/\n/g, "<br>")}</p>`;
  }
  return ra;
}
function thanhPhan(n, con) {
  const p = thuocTinh(n), than = thanMuc(p, true) + (con.trim() ? `<div class="tp-con">${con}</div>` : "");
  const ten = `<span class="tp-ten">${thoat(n.name || "Nhóm")}</span>`;
  return than ? `<div class="tp-khung"${kieu_mau(p.color)}>${ten}${than}</div>` : `<div class="tp-khung tp-trong">${ten}<span>hình tương tác, chỉ hiện trên trang web</span></div>`;
}

const the_khoi = /^(address|article|aside|blockquote|details|summary|div|dl|dt|dd|figure|figcaption|footer|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|tbody|thead|tfoot|tr|td|th|ul|video|iframe)$/;
const laThe = (n) => /^mdxJsx/.test(n.type);
const laKhoi = (n) => laThe(n) && (!n.name || the_khoi.test(n.name) || /^[A-Z]/.test(n.name));

function ve(n, o) {
  const con = () => n.children.map((x) => ve(x, o)).join("");
  switch (n.type) {
    case "text": return thoat(n.value);
    case "paragraph": return n.children.some(laKhoi) ? con() : o.trong_p ? con() : `<p>${con()}</p>`;
    case "strong": return `<strong>${con()}</strong>`; case "emphasis": return `<em>${con()}</em>`; case "delete": return `<del>${con()}</del>`;
    case "inlineCode": return `<code>${thoat(n.value)}</code>`; case "inlineMath": return `<code>${thoat(n.value)}</code>`;
    case "code": case "math": return `<pre><code>${thoat(n.value)}</code></pre>`;
    case "break": return "<br>"; case "thematicBreak": return "<hr>";
    case "link": return `<a href="${thoat(n.url)}">${con()}</a>`; case "linkReference": return con();
    case "image": return `<img src="${thoat(n.url)}" alt="${thoat(n.alt ?? "")}">`;
    case "heading": return `<h${n.depth}>${con()}</h${n.depth}>`; case "blockquote": return `<blockquote>${con()}</blockquote>`;
    case "list": { const t = n.ordered ? "ol" : "ul"; return `<${t}${n.ordered && n.start > 1 ? ` start="${n.start}"` : ""}>${con()}</${t}>`; }
    case "listItem": return `<li>${n.checked == null ? "" : n.checked ? "☑ " : "☐ "}${n.children.map((x) => ve(x, { ...o, trong_p: !n.spread })).join("")}</li>`;
    case "table": return `<table>${n.children.map((h, i) => `<tr>${h.children.map((x, k) => { const t = i ? "td" : "th"; return `<${t}${n.align?.[k] ? ` align="${n.align[k]}"` : ""}>${x.children.map((y) => ve(y, o)).join("")}</${t}>`; }).join("")}</tr>`).join("")}</table>`;
    case "mdxJsxFlowElement": case "mdxJsxTextElement": {
      // <p>, <li>, <h2> tự là một khối chữ nên đoạn văn nằm trong nó không cần bọc thêm.
      const c = n.children.map((x) => ve(x, { ...o, trong_p: /^(p|h[1-6]|summary|span|a|button)$/.test(n.name) || (n.name && !/^[A-Z]/.test(n.name) && n.children.length === 1) })).join("");
      return !n.name ? c : /^[a-z][a-z\d]*$/.test(n.name) ? theThuong(n, c) : thanhPhan(n, c);
    }
    case "mdxFlowExpression": case "mdxTextExpression": { const v = bieuThuc(n); return typeof v === "string" || typeof v === "number" ? thoat(v) : /^\s*(\/\*[\s\S]*\*\/\s*)?$/.test(n.value) ? "" : `<code>{${thoat(n.value)}}</code>`; }
    case "mdxjsEsm": return "";
    default: return n.children ? con() : "";
  }
}

const kho = new Map();
/** Chữ nguồn của một khối hay một thẻ trong dòng -> HTML để xem (người gọi phải lọc lại). */
export function raHtml(value) {
  if (!kho.has(value)) { if (kho.size > 400) kho.clear(); const c = doc(value).children; kho.set(value, c.map((n) => ve(n, { trong_p: c.length === 1 && n.type === "paragraph" })).join("")); }
  return kho.get(value);
}
/** Chữ nhìn thấy được, dùng cho tìm kiếm. */
export function raChu(value) {
  try { return raHtml(value).replace(/<span class="tp-ten">.*?<\/span>/g, "").replace(/<\/?(p|li|div|td|tr|h\d|br)\b[^>]*>/g, " ").replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&"); } catch { return value; }
}
