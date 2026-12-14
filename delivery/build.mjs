/** Build a portable, self-contained offline prototype. No bundler or network access. */
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import { storyDocument } from "./cases.mjs";
import { items, storyRef, sides } from "./model.mjs";
import { replay } from "./model.mjs";
import { fixture, scenes } from "./scenes.mjs";
import { contractExample } from "./adapters.mjs";
import { trackCases, trackExamples, gesturePlan } from "./harmony-fixtures.mjs";
import { caseNumber } from "./case-design.mjs";
import { sheetRows } from "./case-design.mjs";
import { caseRows } from "./cases.mjs";
import { localPlan } from "./sources.mjs";
import { pack } from "./export.mjs";
const root = dirname(fileURLToPath(import.meta.url));
const dest = process.argv[2] || join(root, "dist");
const read = (p) => readFileSync(join(root, p), "utf8");
const { icons } = createRequire(import.meta.url)("./vendor/lucide.js");
const names =
  "LayoutDashboard Inbox FileText Layers PanelsTopLeft ListChecks GitBranch History RotateCcw Download Monitor Smartphone ChevronsUpDown ChevronDown ChevronRight ChevronLeft ChevronUp ArrowRight ArrowUpRight Check Clock CheckCheck FileCheck2 ClipboardList CircleHelp Workflow CodeXml Database CircleCheck CircleDashed X Menu Copy MessageCircle Send WifiOff Wifi CloudSun Cloud CheckCircle2 MapPin RefreshCw Eye CircleAlert FlaskConical SquareCheckBig Link2 ListFilter Waypoints NotebookText SmartphoneNfc CircleDot ExternalLink Archive CircleX Split UserRound MessageSquare Wind CornerDownRight PanelLeft MousePointer2 FileDown CalendarDays CirclePause ShieldCheck ArrowLeft Satellite Building2 Plus FileDiff Footprints Info Radio Users SlidersHorizontal Route ScanLine GitCompareArrows Box History Play Package UserRoundCheck Braces BookOpen Scale TextQuote ListTree FolderOpen Map Navigation Compass GitPullRequest ArrowDownToLine UserCheck Network Server Search Files".split(
    " ",
  );
const paths = {};
for (const n of names) {
  if (!icons[n]) throw Error(n);
  paths[n] = icons[n]
    .map(
      ([tag, attrs]) =>
        "<" +
        tag +
        " " +
        Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("");
}
const samples = Object.fromEntries(
  ["测试用例.xlsx", "评审脑图.xmind"].map((name) => [
    name,
    readFileSync(join(root, "样例交付物", name)).toString("base64"),
  ]),
);
// These are classic browser scripts shared with the Go workbench. Keep the
// source text out of template evaluation and out of the module export pass.
const prototypeScripts = [
  "vendor/purify.min.js",
  "prototype-frame.js",
  "prototype-examples.js",
  "prototype.js",
]
  .map((file) => {
    const notice = file === "vendor/purify.min.js" ? "/*" + read("../web/vendor/DOMPurify-LICENSE.txt").replaceAll("*/", "* /") + " */\n" : "";
    const code = notice + read("../web/" + file).replace(/^\/\/# sourceMappingURL=.*$/gm, "");
    return "<script>\n" + code.replace(/<\/script/gi, (tag) => "<\\/" + tag.slice(2)) + "\n</script>";
  })
  .join("\n");
const scripts = [
  "columns.mjs",
  "case-design.mjs",
  "harmony-fixtures.mjs",
  "harmony-records.mjs",
  "harmony-v04.mjs",
  "harmony-sequence.mjs",
  "harmony-sequence-records.mjs",
  "tracking.mjs",
  "sources.mjs",
  "test-plan.mjs",
  "evidence.mjs",
  "model.mjs",
  "report.mjs",
  "export.mjs",
  "scenes.mjs",
  "adapters.mjs",
  "cases.mjs",
  "memory/core.mjs",
  "memory/recording.mjs",
  "../web/tool-routing.js",
  "../web/tool-plan.js",
  "ui/shell.js",
  "realflow/board.mjs",
  "realflow/sample.mjs",
  "realflow/selection.mjs",
  "realflow/workbench.js",
  "realflow/details.js",
  "memory/audio-ui.js",
  "memory/workspace.js",
  "ui/extras.js",
  "ui/qa.js",
  "ui/tracking.js",
  "ui/import-check.js",
  "ui/sequence.js",
  "ui/design.js",
  "ui/views.js",
  "ui/actions.js",
]
  .map((f) =>
    read(f)
      .replace(/^import\s*\{[^}]*\}\s*from\s*["'][^"']+["'];?/gm, "")
      .replace(/^export /gm, ""),
  )
  .join("\n");
const html = read("ui/base.html")
  .replace(
    "/*STYLE*/",
    () =>
      read("ui/style.css") +
      "\n" +
      read("realflow/workbench.css") +
      "\n" +
      read("ui/design.css") +
      "\n" +
      read("ui/tracking.css") +
      "\n" +
      read("memory/workspace.css") +
      "\n" +
      read("../web/tool-plan.css") +
      "\n" +
      read("../web/prototype.css").replace(/<\/style/gi, (tag) => "<\\/" + tag.slice(2)),
  )
  .replace(
    "/*SCRIPT*/",
    () =>
      "/* " +
      read("vendor/LICENSE") +
      " */\nconst glyphs=" +
      JSON.stringify(paths) +
      ";\nconst samples=" +
      JSON.stringify(samples) +
      ";\n" +
      scripts,
  )
  .replace("<!--PROTOTYPE-->", () => prototypeScripts);
mkdirSync(dest, { recursive: true });
writeFileSync(join(dest, "PaymentGo-负一屏.html"), html);
writeFileSync(
  join(dest, "PaymentGo-终端云服务.html"),
  html.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-entry="department">'),
);
writeFileSync(
  join(dest, "PaymentGo-工具选择.html"),
  html.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-entry="tools">'),
);
writeFileSync(
  join(dest, "PaymentGo-交互原型.html"),
  html.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-entry="prototype">'),
);
writeFileSync(
  join(dest, "PaymentGo-工作记忆.html"),
  html.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-scene="memory">'),
);
writeFileSync(
  join(dest, "PaymentGo-云龙APITest.html"),
  html.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-scene="clone">'),
);
writeFileSync(
  join(dest, "PaymentGo-测试设计.html"),
  html.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-scene="cases">'),
);
writeFileSync(
  join(dest, "PaymentGo-端侧核验.html"),
  html.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-scene="tracking">'),
);
const s = replay(fixture("closed"));
const directory = join(dest, "端侧用例");
mkdirSync(directory, { recursive: true });
for (const traceId of trackCases)
  writeFileSync(join(directory, traceId + "-run.json"), JSON.stringify(gesturePlan(traceId), null, 2) + "\n");
for (const [key, { traceId, input }] of Object.entries(trackExamples)) {
  const record = {
    traceId,
    caseNo: caseNumber(traceId),
    revision: s.version,
    arkBuild: s.ark.ref,
    ruleRef: "demo-0.2.0",
    runRef: "demo-" + key,
    input,
  };
  writeFileSync(join(directory, traceId + "-" + key + ".json"), JSON.stringify(record, null, 2) + "\n");
}
mkdirSync(join(dest, "适配样例"), { recursive: true });
for (const name of Object.keys(scenes)) {
  const rows = fixture(name);
  writeFileSync(
    join(dest, "适配样例", name + ".json"),
    JSON.stringify({ current: contractExample(replay(rows)), demoReplay: rows }, null, 2) + "\n",
  );
}
for (const [name, body] of Object.entries(pack(s))) {
  mkdirSync(join(dest, "样例交付物"), { recursive: true });
  writeFileSync(join(dest, "样例交付物", name), body);
}
for (const a of items)
  for (const k of sides) {
    const ref = storyRef(s, a, k);
    const target = join(dest, "样例交付物", ref.repo, ref.detailPath);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, storyDocument(s, a, k));
  }
for (const [name, b64] of Object.entries(samples)) {
  const output = join(dest, "样例交付物", name);
  if (resolve(output) !== resolve(join(root, "样例交付物", name)))
    writeFileSync(output, Buffer.from(b64, "base64"));
}
for (const side of sides) {
  const refs = items.map((a) => storyRef(s, a, side));
  const output = join(dest, "样例交付物", refs[0].repo, localPlan);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(
    output,
    `# COMMUTE　${side === "ark" ? "ArkTS 端侧" : "Java 云侧"} Story\n\n本地 Git 设计计划样例。使用仓库、特性目录和章节关联需求，不依赖平台工单号。\n\n${items.map((a, i) => `## ${a.id}\n\n[${a[side]}](../../../${refs[i].detailPath})　演练提交 ${refs[i].commit}\n\n${a.design}`).join("\n\n")}\n`,
  );
}
writeFileSync(
  join(dest, "适配样例", "用例设计-53列.schema.json"),
  JSON.stringify({ name: "通勤卡片用例", rows: sheetRows(caseRows(s)) }, null, 2) + "\n",
);
console.log("Built", dest, Buffer.byteLength(html), "bytes");
