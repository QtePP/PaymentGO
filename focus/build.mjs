import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { flowSample } from "../delivery/realflow/sample.mjs";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
mkdirSync("dist", { recursive: true });
const read = (p) => readFileSync(p, "utf8"),
  web = (p) => read("../web/" + p);
execFileSync(process.platform === "win32" ? "python" : "python3", ["../packaging/offline.py", "dist/legacy.html"]);
const offline = read("dist/legacy.html").replaceAll('location.protocol === "file:"', "true");
const detail = read("../delivery/PaymentGo-负一屏.html");
const script = (code) => "<script>" + code.replace(/<\/script/gi, (t) => "<\\/" + t.slice(2)) + "</script>";
const templates = web("index.html");
const bot =
  '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>' +
  web("workbench.css") +
  web("app.css") +
  "body{margin:0;padding:14px;overflow:auto!important;height:auto!important}#paymentgo-workbench:has(#fw-bots:not([hidden])) .fw-top{display:none!important} #paymentgo-workbench{height:auto;display:block}</style><body>" +
  templates.slice(templates.indexOf('<div id="paymentgo-workbench"'), templates.indexOf("</main>")) +
  templates.slice(templates.indexOf('<dialog id="bu-picker"'), templates.indexOf("<script src=")) +
  ["vendor/lucide.js", "business.js", "profile-import.js", "browser.js", "workbench.js"]
    .map((f) => script(web(f)))
    .join("") +
  script(
    'window.pgArea=choosePaymentArea("demo");window.memberUI={id:"demo",role:"qa",name:()=>"演练成员",deskKey:"pg-focus-bots-v1"};window.pgNotify=()=>{};mountPaymentDesk();paymentDesk.act("bots");',
  ) +
  "</body></html>";
const assets = JSON.stringify({ bot, offline, detail, sample: flowSample() }).replaceAll("<", "\\u003c");
const src =
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PaymentGo · 交付概览</title><style>' +
  web("prototype.css") +
  read("style.css") +
  '</style></head><body><div id="app"></div><dialog id="sheet"></dialog><div id="toast" role="status"></div>' +
  ["vendor/lucide.js", "vendor/purify.min.js", "prototype-frame.js", "prototype-examples.js", "prototype.js"]
    .map((f) => script(web(f)))
    .join("") +
  script("const bundle=" + assets + ";") +
  script(read("helpers.js")) +
  script(read("app.js")) +
  "<!--" +
  [web("vendor/LICENSE"), web("vendor/DOMPurify-LICENSE.txt")].join("\n").replaceAll("--", "- -") +
  "--></body></html>";
writeFileSync("dist/PaymentGo-协作工作台.html", src + "\n");
