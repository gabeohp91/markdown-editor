<p align="center"><img src="docs/icon.png" width="96" alt="Markdown Editor"></p>

<h1 align="center">Markdown Editor</h1>

<p align="center"><b>Đọc tệp Markdown ở dạng trình bày đẹp, sửa như Word, xem mã nguồn cạnh bản định dạng</b><br>
<i>Read Markdown beautifully, edit it like a document, see source and formatted text side by side</i></p>

<p align="center"><a href="#tiếng-việt">Tiếng Việt</a> · <a href="#english">English</a></p>

<p align="center"><img src="docs/doc_sang.png" width="820" alt="Chế độ Đọc"></p>

---

## Tiếng Việt

Markdown Editor là ứng dụng Windows để mở tệp `.md` và `.mdx`: một tệp chạy khoảng 5 MB, không cần cài, nằm sẵn ở khay hệ thống. Giao diện tiếng Việt.

### Bốn chế độ xem

| Chế độ | Phím | Dùng khi |
|---|---|---|
| Đọc | Ctrl+1 | Mặc định khi mở tệp: bản trình bày đẹp, có mục lục |
| Soạn | Ctrl+2 | Sửa như Word bằng thanh công cụ; gõ `/` ở dòng trống để chèn nhanh |
| Song song | Ctrl+3 | Mã nguồn bên trái, bản định dạng bên phải; sửa bên nào bên kia đổi theo |
| Mã | Ctrl+4 | Chỉ mã nguồn |

| Soạn | Song song | Nền tối |
|---|---|---|
| <img src="docs/soan.png" width="270" alt="Chế độ Soạn"> | <img src="docs/song_song.png" width="270" alt="Chế độ Song song"> | <img src="docs/doc_toi.png" width="270" alt="Nền tối"> |

| Tệp `.mdx` | Màu chủ đạo |
|---|---|
| <img src="docs/mdx.png" width="410" alt="Tệp mdx"> | <img src="docs/mau.png" width="410" alt="Chọn màu chủ đạo"> |

### Tính năng

- **Chỉ viết lại khối bạn đã sửa.** Phần còn lại của tệp giữ nguyên từng ký tự, kể cả kiểu xuống dòng, nên không tạo thay đổi thừa trong git.
- Bảng, danh sách việc, chú thích cuối trang, hộp ghi chú kiểu GitHub, tô màu mã, công thức KaTeX, sơ đồ Mermaid.
- Màu chữ, tô nền, gạch chân, ảnh dán từ bộ nhớ tạm (cất vào thư mục `images` cạnh tệp).
- Mở nhiều tệp bằng thẻ; tự cập nhật khi chương trình khác sửa tệp, và hỏi trước khi ghi đè.
- Mở, soạn và lưu tệp `.mdx`: thành phần hiện thành khung có nội dung bên trong, mã JavaScript không bao giờ được chạy.
- Giao diện sáng, tối và màu chủ đạo theo Windows, hoặc tự chọn; phông có chân hoặc không chân.
- Nằm ở khay hệ thống, có thể khởi động cùng Windows.

### Cài và dùng

1. Tải `DocMarkdown-<phiên bản>.exe` ở mục [Releases](../../releases), đặt vào một thư mục cố định rồi chạy. Tệp chưa ký số nên Windows SmartScreen có thể cảnh báo: bấm **Thông tin thêm**, rồi **Vẫn chạy**.
2. Để `.md` luôn mở bằng ứng dụng này: bấm chuột phải vào một tệp `.md` → **Mở bằng** → **Chọn một ứng dụng khác** → chọn tệp vừa tải → **Luôn luôn**.
3. Nút đóng đưa ứng dụng về khay. Muốn thoát hẳn hoặc bật khởi động cùng Windows, bấm chuột phải vào biểu tượng khay.

Chạy trên Windows 10/11 x64, cần WebView2 (Windows 11 có sẵn).

### Giới hạn

- Tệp không phải UTF-8 chỉ mở để đọc; muốn sửa thì lưu thành bản mới.
- Thành phần trong `.mdx` chỉ hiện nội dung, không có hình dáng và tương tác như trên trang web.
- Bảng Markdown không có gộp ô.
- Không xuất Word trực tiếp; chép từ chế độ Đọc rồi dán vào Word.

### Dựng từ mã nguồn

Cần Node.js và Rust (bản ổn định, MSVC) trên Windows.

```powershell
npm ci
npx vite build                       # giao diện, ra dist\
cd src-tauri; cargo build --release  # ra target\release\DocMarkdown.exe
```

Bài thử: `npm test` cho phần đọc và ghi Markdown; `node kiem/giao_dien.mjs kiem anh_thu` cho giao diện (dùng Microsoft Edge ẩn).

| Thư mục | Nội dung |
|---|---|
| `src/` | Giao diện: `md.js` đọc và ghi Markdown, `soan.js` khung định dạng, `ma.js` khung mã |
| `src-tauri/` | Vỏ Rust: cửa sổ, khay hệ thống, đọc ghi tệp |
| `kiem/` | Bài thử |

### Nguồn dùng lại và giấy phép

MIT, © 2026 Nguyễn Duy Tùng (duytung.vn), xem [LICENSE](LICENSE). Khung ban đầu, cách xử lý đường dẫn ảnh và bảng màu sơ đồ lấy từ [Inkwell](https://github.com/Amoner/inkwell) của Artem Beer (MIT, xem [LICENSE-inkwell](LICENSE-inkwell)). Dựng bằng Tauri, ProseMirror, CodeMirror, micromark, KaTeX và Mermaid; giấy phép của mọi thư viện ở [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt).

---

## English

Markdown Editor is a Windows app for `.md` and `.mdx` files: a single executable of about 5 MB, no installation, resident in the system tray. The interface is in Vietnamese.

### Four views

| View | Key | Use it for |
|---|---|---|
| Đọc (Read) | Ctrl+1 | Default when a file opens: formatted text with an outline |
| Soạn (Edit) | Ctrl+2 | Word-style editing with a toolbar; type `/` on an empty line to insert |
| Song song (Side by side) | Ctrl+3 | Source on the left, formatted text on the right; edit either one and the other follows |
| Mã (Source) | Ctrl+4 | Source only |

### Features

- **Only the blocks you edit are rewritten.** The rest of the file stays identical character for character, line endings included, so git diffs stay clean.
- Tables, task lists, footnotes, GitHub-style alerts, syntax highlighting, KaTeX math, Mermaid diagrams.
- Text colour, highlight, underline, images pasted from the clipboard (saved to an `images` folder next to the file).
- Tabs; files changed by another program are reloaded, and you are asked before anything is overwritten.
- Open, edit and save `.mdx` files: components appear as frames showing their content, and JavaScript is never executed.
- Light or dark theme and accent colour follow Windows, or pick your own; serif or sans-serif text.
- Lives in the system tray and can start with Windows.

### Install and use

1. Download `DocMarkdown-<version>.exe` from [Releases](../../releases), put it in a permanent folder and run it. It is not code-signed, so Windows SmartScreen may warn: choose **More info**, then **Run anyway**.
2. To always open `.md` files with it: right-click a `.md` file → **Open with** → **Choose another app** → pick the downloaded file → **Always**.
3. The close button sends the app to the tray. Right-click the tray icon to quit or to turn on start with Windows.

Runs on Windows 10/11 x64 and needs WebView2 (included in Windows 11).

### Limitations

- Files that are not UTF-8 open read-only; save a new copy to edit them.
- Components in `.mdx` show their content only, without the look and interaction they have on a website.
- Markdown tables have no merged cells.
- No direct Word export; copy from the Read view and paste into Word.

### Build from source

Requires Node.js and stable Rust (MSVC) on Windows.

```powershell
npm ci
npx vite build                       # interface, produces dist\
cd src-tauri; cargo build --release  # produces target\release\DocMarkdown.exe
```

Tests: `npm test` covers reading and writing Markdown; `node kiem/giao_dien.mjs kiem anh_thu` covers the interface (uses headless Microsoft Edge). Identifiers and comments are in Vietnamese.

### Credits and license

MIT, © 2026 Nguyễn Duy Tùng (duytung.vn), see [LICENSE](LICENSE). The initial skeleton, image path handling and diagram colours come from [Inkwell](https://github.com/Amoner/inkwell) by Artem Beer (MIT, see [LICENSE-inkwell](LICENSE-inkwell)). Built with Tauri, ProseMirror, CodeMirror, micromark, KaTeX and Mermaid; the licenses of all libraries are in [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt).
