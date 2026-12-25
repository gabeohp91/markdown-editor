// Hiện công thức, sơ đồ, HTML. Thư viện nặng chỉ nạp khi tài liệu có dùng tới.
import DOMPurify from "dompurify";
import { diaChiAnh } from "./cau.js";

let katex, mermaid, chu_de_so_do = null, so = 0;
const kho_so_do = new Map();

export async function veToan(el, value, khoi) {
  katex ??= Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(([m]) => m.default);
  try { (await katex).render(value, el, { displayMode: khoi, throwOnError: true, strict: false, trust: false }); el.classList.remove("hong"); }
  catch (e) { el.textContent = value; el.title = e.message; el.classList.add("hong"); }
}

function bien(t) { return getComputedStyle(document.documentElement).getPropertyValue(t).trim(); }

// Bảng tám màu cho biểu đồ nhiều loại: lấy từ Inkwell (MIT), đã được chọn để người mù màu phân biệt được.
const mau_loai = { sang: ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#4a3aa7", "#e34948"], toi: ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#008300", "#9085e9", "#e66767"] };

export async function veSoDo(value) {
  const cd = document.documentElement.dataset.chuDe;
  const mau = `${cd} ${bien("--nhan")}`, khoa = `${mau} ${value}`;
  if (kho_so_do.has(khoa)) return kho_so_do.get(khoa);
  mermaid ??= import("mermaid").then((m) => m.default);
  const m = await mermaid;
  if (chu_de_so_do !== mau) {
    chu_de_so_do = mau;
    const loai = {};
    mau_loai[cd].forEach((c, i) => { loai[`pie${i + 1}`] = c; loai[`cScale${i}`] = c; loai[`cScaleLabel${i}`] = "#1a1a1a"; loai[`git${i}`] = c; });
    const chu = bien("--chu"), nen = bien("--nen-phu"), vien = bien("--vien-dam"), nhan = bien("--nhan"), giay = bien("--giay");
    m.initialize({
      startOnLoad: false, securityLevel: "strict", suppressErrorRendering: true, theme: "base", fontFamily: "Segoe UI Variable Text, Segoe UI, sans-serif",
      themeVariables: { darkMode: cd === "toi", background: giay, primaryColor: nen, mainBkg: nen, primaryTextColor: chu, nodeTextColor: chu, textColor: chu, titleColor: chu, primaryBorderColor: nhan, nodeBorder: nhan, lineColor: bien("--chu-mo"), secondaryColor: giay, tertiaryColor: giay, edgeLabelBackground: giay, clusterBkg: giay, clusterBorder: vien, actorBkg: nen, actorBorder: nhan, noteBkgColor: nen, noteBorderColor: vien, noteTextColor: chu, ...loai },
    });
  }
  const { svg } = await m.render(`sd${so++}`, value);
  kho_so_do.set(khoa, svg);
  if (kho_so_do.size > 80) kho_so_do.delete(kho_so_do.keys().next().value);
  return svg;
}

/** Hiện HTML trong tài liệu: đã lọc mã chạy, biểu mẫu, kiểu trang. `khung`: giữ lớp tp-… do mdx.js đặt. */
export function veHtml(el, value, dir, khung) {
  const f = DOMPurify.sanitize(value, { RETURN_DOM_FRAGMENT: true, FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select", "iframe", "object", "embed", "link", "meta"], FORBID_ATTR: ["id", "srcset", ...(khung ? [] : ["class"])] });
  if (khung) f.querySelectorAll("[class]").forEach((x) => { x.className = [...x.classList].filter((l) => l.startsWith("tp-")).join(" "); });
  f.querySelectorAll("[style]").forEach((x) => { if (/position|url\(|z-index/i.test(x.getAttribute("style"))) x.removeAttribute("style"); });
  f.querySelectorAll("img").forEach((x) => { const u = diaChiAnh(x.getAttribute("src"), dir); if (u) x.src = u; else x.removeAttribute("src"); });
  el.replaceChildren(f);
  return !!el.textContent.trim() || !!el.querySelector("img,video,hr,svg");
}
