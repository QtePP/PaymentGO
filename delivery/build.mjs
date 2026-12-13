/** Build a portable, self-contained offline prototype. No bundler or network access. */
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { storyDocument } from "./cases.mjs";
import { items, storyRef, sides } from "./model.mjs";
import { replay } from "./model.mjs";
import { fixture, scenes } from "./scenes.mjs";
import { contractExample } from "./adapters.mjs";
import { pack } from "./export.mjs";
const root = dirname(fileURLToPath(import.meta.url));
const dest = process.argv[2] || join(root, "dist");
const read = (p) => readFileSync(join(root, p), "utf8");
const { icons } = createRequire(import.meta.url)("./vendor/lucide.js");
const names =
  "LayoutDashboard Inbox FileText Layers PanelsTopLeft ListChecks GitBranch History RotateCcw Download Monitor Smartphone ChevronsUpDown ChevronDown ChevronRight ChevronLeft ChevronUp ArrowRight ArrowUpRight Check Clock CheckCheck FileCheck2 ClipboardList CircleHelp Workflow CodeXml Database CircleCheck CircleDashed X Menu Copy MessageCircle Send WifiOff Wifi CloudSun Cloud CheckCircle2 MapPin RefreshCw Eye CircleAlert FlaskConical SquareCheckBig Link2 ListFilter Waypoints NotebookText SmartphoneNfc CircleDot ExternalLink Archive CircleX Split UserRound MessageSquare Wind CornerDownRight PanelLeft MousePointer2 FileDown CalendarDays CirclePause ShieldCheck ArrowLeft Satellite Building2 Plus FileDiff Footprints Info Radio Users SlidersHorizontal Route ScanLine GitCompareArrows Box History Play Package UserRoundCheck Braces BookOpen Scale TextQuote ListTree FolderOpen Map Navigation Compass GitPullRequest ArrowDownToLine UserCheck".split(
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
const scripts = [
  "evidence.mjs",
  "model.mjs",
  "report.mjs",
  "export.mjs",
  "scenes.mjs",
  "adapters.mjs",
  "cases.mjs",
  "ui/shell.js",
  "ui/extras.js",
  "ui/qa.js",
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
  .replace("/*STYLE*/", () => read("ui/style.css"))
  .replace(
    "/*SCRIPT*/",
    () => "/* " + read("vendor/LICENSE") + " */\nconst glyphs=" + JSON.stringify(paths) + ";\n" + scripts,
  );
mkdirSync(dest, { recursive: true });
writeFileSync(join(dest, "PaymentGo-负一屏.html"), html);
writeFileSync(
  join(dest, "PaymentGo-云龙APITest.html"),
  html.replace('<html lang="zh-CN">', '<html lang="zh-CN" data-scene="clone">'),
);
const s = replay(fixture("closed"));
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
    const target = join(dest, "样例交付物", ref.repo, ref.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, storyDocument(s, a, k));
  }
console.log("Built", dest, Buffer.byteLength(html), "bytes");
