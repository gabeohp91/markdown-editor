import { expect, test } from "vitest";
import { phanTich, thanhChu, vietKhoi, schema, catDoan, so_sanh, thoiQuen } from "../src/md.js";
const kieu = (s) => phanTich(s).content.content.map((n) => n.type.name).join(" ");
const lai = (s) => thanhChu(schema.nodeFromJSON(phanTich(s).toJSON()), thoiQuen(s)).chu;

test("đường kẻ đầu tệp không làm hỏng trích dẫn phía sau", () => expect(kieu("---\n\n# V\n\n## P\n> **b** c\n")).toBe("horizontal_rule heading heading blockquote"));
test("YAML đầu tệp", () => expect(kieu("---\na: 1\n---\n\n> b\n")).toBe("raw_block blockquote"));
test("tệp rỗng, tệp chỉ có dòng trống", () => { expect(thanhChu(phanTich("")).chu).toBe(""); expect(kieu("\n\n")).toBe("paragraph"); });
test("giữ nguyên khi chưa sửa, kể cả khoảng trắng lạ", () => { for (const s of ["\n\n# a  \n\n\n\nb\t\n* x\n+ y\n\n\n", "a\n===\n\n\tmã\n\nb  \nc", "|a|b|\n|-|:-:|\n|1|2|", "1) x\n1) y\n"]) expect(thanhChu(phanTich(s)).chu).toBe(s); });
test("viết lại không thêm dấu thoát thừa", () => { for (const s of ["ten_bien_dai, 2 * 3, a~b, [x], <b, $5 và $10, C:\\Tam\\x\n", "> [!NOTE]\n> Chữ\n", "https://a.vn/x_y_z và <https://b.vn>\n", "- [ ] a\n- [x] b\n", "a<br>b và <u>c **d**</u>\n"]) expect(lai(s)).toBe(s); });
test("dấu thật sự cần thoát thì vẫn thoát", () => { const d = schema.node("doc", null, [schema.node("paragraph", null, [schema.text("*không nghiêng* và # đầu")]), schema.node("paragraph", null, [schema.text("# không phải tiêu đề")]), schema.node("paragraph", null, [schema.text("1. không phải danh sách")])]); expect(so_sanh(phanTich(thanhChu(d).chu))).toBe(so_sanh(d)); });
test("cắt đoạn không cắt trong khối mã, công thức, chú thích HTML", () => { const s = "a\n\n```\nx\n\nb\n```\n\n$$\nx\n\ny\n$$\n\n<!-- c\n\nd -->\n\nz\n"; const c = catDoan(s, 1, 1); expect(c.join("")).toBe(s); expect(c.map((x) => x.split("\n")[0])).toEqual(["a", "```", "$$", "z"].filter((x) => c.some((y) => y.startsWith(x)))); expect(c.some((x) => /^(b|y|d)/.test(x))).toBe(false); });
test("viết lại khối mã có dấu rào bên trong", () => { const n = schema.node("code_block", { lang: "md" }, schema.text("```js\nx\n```")); expect(phanTich(vietKhoi(n)).firstChild.textContent).toBe("```js\nx\n```"); });
