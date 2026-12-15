import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(root, "src/index.html"), "utf8");
const css = readFileSync(resolve(root, "src/styles.css"), "utf8");
const css3b1b = readFileSync(resolve(root, "src/styles-3b1b.css"), "utf8");
const css3b1bLight = readFileSync(resolve(root, "src/styles-3b1b-light.css"), "utf8");
const js = readFileSync(resolve(root, "src/app.js"), "utf8");
if (js.includes("</script")) throw new Error("app.js must not contain a closing script tag");
// The new shell renders requirement tools and deliverables natively. The old
// B09 / C16 pages stay as separate archive files and are no longer injected,
// so no control in this app can jump back to a legacy page.
const legacyJSON = "{}";
function render(source, styles) {
  return source
    .replace("/*__STYLES__*/", () => styles)
    .replace("/*__LEGACY__*/", () => legacyJSON)
    .replace("/*__SCRIPT__*/", () => js);
}
const out = render(html, css);
const themedSource = html
  .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-theme="3b1b">')
  .replace("<title>PaymentGo · 交付工作台 · 第一性原理重设计</title>", "<title>PaymentGo · 交付工作台 · 3b1b 风格</title>");
const out3b1b = render(themedSource, css + "\n" + css3b1b);
const lightSource = html
  .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-theme="3b1b-light">')
  .replace("<title>PaymentGo · 交付工作台 · 第一性原理重设计</title>", "<title>PaymentGo · 交付工作台 · 3b1b 浅色</title>");
const out3b1bLight = render(lightSource, css + "\n" + css3b1bLight);
const target = resolve(root, "dist/index.html");
mkdirSync(resolve(root, "dist"), { recursive: true });
writeFileSync(target, out);
console.log("built", target, out.length, "bytes");
mkdirSync(resolve(root, "dist-3b1b"), { recursive: true });
const target3b1b = resolve(root, "dist-3b1b/index.html");
writeFileSync(target3b1b, out3b1b);
console.log("built", target3b1b, out3b1b.length, "bytes");
mkdirSync(resolve(root, "dist-3b1b-light"), { recursive: true });
const target3b1bLight = resolve(root, "dist-3b1b-light/index.html");
writeFileSync(target3b1bLight, out3b1bLight);
console.log("built", target3b1bLight, out3b1bLight.length, "bytes");
