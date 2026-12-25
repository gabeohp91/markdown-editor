// Khung mã nguồn (CodeMirror). Lịch sử hoàn tác của cả ứng dụng nằm ở đây.
import { EditorState, Annotation, Compartment } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, drawSelection, highlightActiveLine, highlightActiveLineGutter } from "@codemirror/view";
import { history, historyKeymap, defaultKeymap, indentWithTab, undo, redo } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { syntaxHighlighting, HighlightStyle } from "@codemirror/language";
import { search, searchKeymap, openSearchPanel } from "@codemirror/search";
import { tags as t } from "@lezer/highlight";

export const tu = Annotation.define(); // "soan": đổi từ khung định dạng; "dia": nạp lại từ đĩa
export const chiDoc = new Compartment();

const kieu = HighlightStyle.define([
  { tag: t.heading, color: "var(--nhan)", fontWeight: "650" }, { tag: t.strong, fontWeight: "700" }, { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" }, { tag: t.link, color: "var(--lien-ket)" }, { tag: t.url, color: "var(--chu-mo)" },
  { tag: t.monospace, color: "var(--ma-chuoi)" }, { tag: t.quote, color: "var(--chu-mo)" }, { tag: [t.processingInstruction, t.contentSeparator, t.labelName], color: "var(--dau-md)" },
  { tag: t.list, color: "inherit" }, { tag: [t.comment, t.meta], color: "var(--chu-mo)" }, { tag: t.tagName, color: "var(--ma-khoa)" }, { tag: t.attributeName, color: "var(--ma-ten)" }, { tag: t.attributeValue, color: "var(--ma-chuoi)" },
]);

const viet = { Find: "Tìm", Replace: "Thay bằng", next: "sau", previous: "trước", all: "chọn hết", "match case": "phân biệt hoa thường", regexp: "biểu thức", "by word": "cả từ", replace: "thay", "replace all": "thay hết", close: "đóng", "current match": "kết quả hiện tại", "on line": "ở dòng", "replaced $ matches": "đã thay $ chỗ", "replaced match on line $": "đã thay ở dòng $", "Go to line": "Tới dòng", go: "tới" };

const boc = (d) => (v) => {
  const { from, to } = v.state.selection.main, s = v.state.sliceDoc(from, to), n = d.length;
  const ngoai = v.state.sliceDoc(from - n, from) === d && v.state.sliceDoc(to, to + n) === d;
  v.dispatch(ngoai ? { changes: [{ from: from - n, to: from }, { from: to, to: to + n }] } : { changes: { from, to, insert: d + s + d }, selection: { anchor: from + n, head: to + n } });
  return true;
};

export function taoTrangThaiMa(chu, khoa, nhan) {
  return EditorState.create({
    doc: chu,
    extensions: [
      lineNumbers(), highlightActiveLine(), highlightActiveLineGutter(), history(), drawSelection(), EditorView.lineWrapping, search({ top: true }),
      markdown({ base: markdownLanguage }), syntaxHighlighting(kieu), EditorState.phrases.of(viet), chiDoc.of(EditorState.readOnly.of(khoa)),
      EditorView.contentAttributes.of({ "aria-label": "Mã nguồn Markdown" }),
      keymap.of([{ key: "Mod-b", run: boc("**") }, { key: "Mod-i", run: boc("*") }, { key: "Mod-e", run: boc("`") }, ...searchKeymap, ...historyKeymap, indentWithTab, ...defaultKeymap]),
      EditorView.updateListener.of(nhan),
    ],
  });
}
export const taoKhungMa = (cho, state) => new EditorView({ parent: cho, state });

/** Thay chữ của khung mã bằng `moi`, chỉ đụng đoạn thật sự khác. */
export function datChu(v, moi, nguon, loai) {
  const cu = v.state.doc.toString();
  if (cu === moi) return false;
  let a = 0, x = cu.length, y = moi.length; const n = Math.min(x, y);
  while (a < n && cu.charCodeAt(a) === moi.charCodeAt(a)) a++;
  while (x > a && y > a && cu.charCodeAt(x - 1) === moi.charCodeAt(y - 1)) { x--; y--; }
  v.dispatch({ changes: { from: a, to: x, insert: moi.slice(a, y) }, annotations: tu.of(nguon), userEvent: loai });
  return true;
}
export { undo, redo, openSearchPanel, EditorState as TrangThaiMa };
