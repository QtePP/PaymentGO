import { createHash } from "node:crypto";
import { build } from "esbuild";
import { writeFile, readFile, mkdir, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const dir = fileURLToPath(new URL(".", import.meta.url));
const here = (...parts) => join(dir, ...parts);
const read = (path) => readFile(here(path), "utf8");
const evidence = JSON.parse(await read("ontology/results.json"));
const recordedTablet = JSON.parse(await read("fixtures/tablet-replay.json"));
const boardReport = JSON.parse(await read("ontology/hiboard/results.json"));
const digest = (value) => createHash("sha256").update(value.replaceAll("\r\n", "\n")).digest("hex");
if (
  recordedTablet.geometryHash !== digest(await read("tablet/geometry.json")) ||
  recordedTablet.records.length !== 2
)
  throw Error("平板结构已变化，请核对后重新录制 tablet-replay.json。");
if (
  boardReport.groups.length !== 3 ||
  boardReport.checks.length !== 3 ||
  boardReport.checks.some((q) => !q.passed) ||
  boardReport.groups.some((g) => g.runs.length !== 3 || g.runs.some((r) => r.accepted !== false))
)
  throw Error("负一屏分发样例缺少验证。");
if (
  evidence.source.sha256 !== digest(await read("fixtures/runtime-replay.json")) ||
  evidence.checks.length !== 6 ||
  evidence.runs.length !== 3 ||
  evidence.runs.some((r) => r.accepted !== false) ||
  evidence.checks.some((q) => !q.passed)
)
  throw Error("本体验证未覆盖当前回放，请先运行 ontology/verify.py");
const require = createRequire(import.meta.url);
const lucide = require("lucide");
const files = await readdir(here("ui"));
const jsFiles = (await readdir(here("logic")))
  .filter((f) => f.endsWith(".mjs"))
  .map((f) => "logic/" + f)
  .concat(files.filter((f) => f.endsWith(".mjs")).map((f) => "ui/" + f));
const source = (await Promise.all([...jsFiles, "main.mjs"].map(read))).join("\n");
const icons = {};
for (const [key, icon] of Object.entries(lucide)) {
  if (!Array.isArray(icon)) continue;
  const label = key
    .replace(/([a-z\d])([A-Z])/g, "$1-$2")
    .replace(/([a-zA-Z])(\d)/g, "$1-$2")
    .toLowerCase();
  if (source.includes('"' + label + '"') || source.includes("'" + label + "'")) icons[label] = icon;
}
const style = (
  await Promise.all(
    [
      "style.css",
      ...files
        .filter((f) => f.endsWith(".css"))
        .sort()
        .map((f) => "ui/" + f),
    ].map(read),
  )
).join("\n");
const { outputFiles } = await build({
  entryPoints: [here("main.mjs")],
  bundle: true,
  loader: { ".ttl": "text", ".owl": "text", ".py": "text", ".rq": "text", ".txt": "text" },
  format: "iife",
  target: "chrome118",
  write: false,
  legalComments: "none",
  define: { PG_ICONS: JSON.stringify(icons) },
});
const code = outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const license =
  (await read("node_modules/lucide/LICENSE")) + "\nfflate\n" + (await read("node_modules/fflate/LICENSE"));
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="pg-host" content="offline">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'">
<title>PaymentGo · 交付工作台</title>
<link rel="icon" href="data:,">
<style>${style}</style>
</head>
<body>
<div id="root"></div>
<dialog id="modal"></dialog>
<div role="status" aria-live="polite" id="toast" hidden></div>
<script>${code}</script>
<!-- Lucide icons
${license}-->
</body>
</html>
`;
await mkdir(here("dist"), { recursive: true });
await writeFile(here("dist/PaymentGo.html"), html);
console.log(
  "PaymentGo.html · " + Buffer.byteLength(html) + " bytes · " + Object.keys(icons).length + " icons",
);
await writeFile(
  here("dist/PaymentGo-门户库.html"),
  html.replace(
    '<meta charset="utf-8">',
    '<meta charset="utf-8">\n<meta name="portal-demo" content="sample">',
  ),
);
await writeFile(
  here("dist/PaymentGo-负一屏分发.html"),
  html.replace(
    '<meta charset="utf-8">',
    '<meta charset="utf-8">\n<meta name="hiboard-demo" content="tablet">',
  ),
);
