import { defineConfig } from "vite";
export default defineConfig({
  root: "src", publicDir: false, clearScreen: false,
  build: { outDir: "../dist", emptyOutDir: true, target: "chrome120", modulePreload: false, assetsInlineLimit: 0, chunkSizeWarningLimit: 4000, reportCompressedSize: false },
  // WebView2 luôn dùng được woff2, không cần kèm bản woff và ttf của KaTeX.
  plugins: [{ name: "chi-woff2", enforce: "pre", transform: (m, id) => (id.includes("katex.min.css") ? m.replace(/,url\([^)]*\.woff\) format\("woff"\),url\([^)]*\.ttf\) format\("truetype"\)/g, "") : null) }],
  test: { environment: "jsdom", root: "." },
});
