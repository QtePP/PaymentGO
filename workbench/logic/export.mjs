import { strToU8, zipSync } from "fflate";
import { columns } from "../../delivery/columns.mjs";
import { branchNames, formatCaseNumber, validateDesign } from "../../delivery/case-design.mjs";
import { example } from "../ui/artifacts.mjs";
import { cloudFixture, deviceFixture, evaluateCloud, evaluateDevice } from "./evidence.mjs";
import { cacheLimit } from "./limits.mjs";
import { members } from "./domain.mjs";

const zip = (entries) =>
  zipSync(
    Object.fromEntries(
      Object.entries(entries).map(([name, data]) => [name, typeof data === "string" ? strToU8(data) : data]),
    ),
    { level: 6 },
  );
const json = (data) => JSON.stringify(data, null, 2) + "\n";
const line = (value) =>
  String(value ?? "")
    .replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g, " ")
    .trim();
const md = (value) =>
  line(value)
    .replace(/[\\`*_[\]#|~!]/g, "\\$&")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const xml = (value) => line(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const notice = "PaymentGo 离线演练。所有测试与回执均为样例，不能用于企业签收。";
const statusOf = (done) => (done ? "已核对设计" : "待核对设计");

function testCases(req, art, sample) {
  const feature = req.id.replace("-", "");
  return Object.entries(branchNames).map(([branch, name], i) => ({
    branch,
    name,
    feature,
    number: formatCaseNumber(feature, branch, 1),
    // The sheet permits only alphanumeric feature keys. Preserve the different platform identity.
    source: req.id + "_" + branch + "_001",
    step: line(sample.tests[i][0]),
    expected: line(sample.tests[i][1]),
    prepared: "准备 " + req.version + " 的演练数据并核对端云构建版本。",
    review: statusOf(art.checks.includes(branch)),
  }));
}

function matrix(req, cases, revision) {
  const rows = [
    [".", req.title, cases[0].feature, "true"],
    ...cases.flatMap((c) => {
      const values = {
        Depth: "...",
        Testcase_Name: Array.from(c.step).slice(0, 30).join(""),
        Testcase_Number: c.number,
        Testcase_AutoType: "false",
        Testcase_PrepareCondition: c.prepared,
        Testcase_TestSteps: "1. " + c.step,
        Testcase_ExpectedResult: "1. " + c.expected,
        Testcase_Tags: c.branch,
        Testcase_Remark: "工作台 " + c.source + " · " + c.review + " · 演练",
        drRelationID: req.rr || req.id,
        Testcase_Description: [req.id, req.version, revision, req.title].join(" · "),
      };
      return [["..", c.name, c.feature, "true"], columns.map(([, k]) => values[k] ?? null)];
    }),
  ];
  const sheet = [0, 1]
    .map((i) => columns.map((pair) => pair[i]))
    .concat(rows.map((row) => columns.map((_, i) => row[i] ?? null)));
  validateDesign(sheet);
  return sheet;
}

const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const relationships = (items) =>
  declaration +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  items
    .map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${rel}/${type}" Target="${target}"/>`)
    .join("") +
  "</Relationships>";

function styles() {
  const fonts = ["FFFFFF", "183656", "203753"].map(
    (rgb, i) =>
      `<font>${i === 2 ? "" : "<b/>"}<sz val="10"/><color rgb="FF${rgb}"/><name val="Microsoft YaHei"/></font>`,
  );
  const fills = ["1C385C", "2B5483", "DEEBFA", "EFF5FC", "F7FAFD"].map(
    (rgb) =>
      `<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`,
  );
  const cells = [
    [2, 0],
    [0, 2],
    [0, 3],
    [1, 4],
    [1, 5],
    [2, 6],
  ].map(
    ([font, fill]) =>
      `<xf numFmtId="0" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyAlignment="1" applyFont="1" applyFill="1"><alignment vertical="center" wrapText="1"/></xf>`,
  );
  return (
    declaration +
    `<styleSheet xmlns="${ns}">
    <fonts count="3">${fonts.join("")}</fonts>
    <fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fills.join("")}</fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="2" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="6">${cells.join("")}</cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  </styleSheet>`
  );
}

function workbook(rows) {
  const widths = { A: 10, B: 27, C: 17, D: 15, E: 27, F: 24, K: 36, L: 46, M: 50, V: 45, AB: 27, AF: 56 };
  const names = columns.map(
    (_, i) => (i < 26 ? "" : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26)),
  );
  const cols = names
    .map((name, i) => `<col min="${i + 1}" max="${i + 1}" width="${widths[name] ?? 22}" customWidth="1"/>`)
    .join("");
  const body = rows
    .map((row, i) => {
      const feature = row[3] === "true";
      const style = i < 2 ? i + 1 : feature ? (i === 2 ? 3 : 4) : i % 4 === 0 ? 0 : 5;
      const height = i === 0 ? 30 : i === 1 ? 48 : feature ? (i === 2 ? 100 : 28) : 80;
      // Only inline strings are permitted, including leading =, +, - and @ from untrusted input.
      const cells = row.map((value, j) => {
        const attrs = `r="${names[j]}${i + 1}" s="${style}"`;
        return value === null
          ? `<c ${attrs}/>`
          : `<c ${attrs} t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
      });
      return `<row r="${i + 1}" ht="${height}" customHeight="1">${cells.join("")}</row>`;
    })
    .join("");
  const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  return zip({
    "[Content_Types].xml":
      declaration +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/>
      <Override PartName="/xl/styles.xml" ContentType="${mime}styles+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}worksheet+xml"/>
    </Types>`,
    "_rels/.rels": relationships([["officeDocument", "xl/workbook.xml"]]),
    "xl/workbook.xml":
      declaration +
      `<workbook xmlns="${ns}" xmlns:r="${rel}"><bookViews><workbookView/></bookViews><sheets><sheet name="测试用例" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": relationships([
      ["worksheet", "worksheets/sheet1.xml"],
      ["styles", "styles.xml"],
    ]),
    "xl/styles.xml": styles(),
    "xl/worksheets/sheet1.xml":
      declaration +
      `<worksheet xmlns="${ns}">
      <dimension ref="A1:BA${rows.length}"/>
      <sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="6" ySplit="2" topLeftCell="G3" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>
      <sheetFormatPr defaultRowHeight="20"/><cols>${cols}</cols><sheetData>${body}</sheetData>
    </worksheet>`,
  });
}

function mindMap(req, revision, sample, cases) {
  let sequence = 0;
  const topic = (title, attached = [], note = "") => ({
    id: "topic-" + ++sequence,
    class: "topic",
    title: line(title),
    ...(attached.length ? { children: { attached } } : {}),
    ...(note ? { notes: { plain: { content: note } } } : {}),
  });
  const arms = cases.map((c) =>
    topic(c.branch + " · " + c.name, [
      topic(c.number, [topic(c.step, [topic(c.expected)])], [c.source, c.prepared, c.review].join("\n")),
    ]),
  );
  const rootTopic = topic(
    [req.id, req.title, req.version, revision].join(" · "),
    arms,
    [notice, sample.goal, sample.risk, ...req.acceptance].join("\n"),
  );
  return zip({
    "content.json": json([{ id: "review", class: "sheet", title: "测试评审", rootTopic }]),
    "metadata.json": json({ creator: { name: "PaymentGo" }, dataStructureVersion: "2" }),
    "manifest.json": json({ "file-entries": { "content.json": {}, "metadata.json": {} } }),
  });
}

function evidence(req, ev, scope) {
  const unavailable = (reason) => ({
    content: { ...scope, current: false, reason },
    execution: { ...scope, current: false, reason },
    device: { ...scope, current: false, reason },
    summary: reason,
    signed: false,
  });
  if (!ev) return unavailable("工作区尚无本次演练报告。");
  if (
    ev.reqId !== req.id ||
    ev.workspaceId !== req.workspaceId ||
    ev.version !== req.version ||
    ev.revision !== scope.revision ||
    ev.stale ||
    (req.id === "PG-248" && !cacheLimit(req))
  )
    return unavailable("当前验收口径没有对应的新证据，请按最新修订复测。");
  if (!ev.cloud || !ev.device) return unavailable("未选定完整的演练场景，请先核对证据。");
  const api = cloudFixture(req.id, ev.cloud, req);
  const device = deviceFixture(req.id, ev.device, req);
  const cloud = evaluateCloud(req.id, api, req);
  const comparison = evaluateDevice(req.id, device);
  const qa = members.find((m) => m.name === ev.reviewer)?.name;
  const signed =
    !!qa &&
    ev.confirmed === true &&
    ev.confirmedBy === qa &&
    ev.reviewer === qa &&
    ["verify", "release"].includes(req.stage) &&
    cloud.passed &&
    comparison.matched;
  const summary = [
    "- 云龙推送与内容校验　" +
      (cloud.content ? "目标身份、步骤和断言一致" : cloud.pushed ? "已推送，回读内容不一致" : "未确认推送"),
    "- 云龙执行　" + (!api.execution ? "未执行" : cloud.execution ? "执行段目标与结果相符" : "执行段未通过"),
    "- 云侧综合　" + (cloud.passed ? "本轮样例通过" : cloud.reasons.join("。")),
    "- 端侧打点　" +
      (signed
        ? "顺序一致，本次已由测试成员手工复核"
        : comparison.matched
          ? "逐项顺序一致，仍需人工核验"
          : comparison.reasons.join("。")),
    "- 测试签收　" + (signed ? "已由本次演练复核人确认" : "本次尚未确认"),
  ].join("\n");
  return {
    content: {
      ...scope,
      current: true,
      target: api.target,
      readback: api.readback,
      pushed: cloud.pushed,
      contentMatches: cloud.content,
    },
    execution: {
      ...scope,
      current: true,
      execution: api.execution,
      executionMatches: cloud.execution,
      cloudPassed: cloud.passed,
      reasons: cloud.reasons,
    },
    device: {
      ...scope,
      current: true,
      ...device,
      comparison,
      manualCheckRequired: true,
      manuallyReviewed: signed,
    },
    summary,
    signed,
  };
}

/** Returns only the current saved revision, excluding edit buffers, unrelated workspaces and private conversations. */
export function buildDelivery(req, art, ev) {
  const revision = req.revision ?? 1;
  if (
    !/^PG-\d{3,8}$/.test(req.id) ||
    !/^v[0-9]+(?:\.[0-9]+){1,2}$/.test(req.version) ||
    req.workspaceId !== "ws-" + req.id.toLowerCase() ||
    !art ||
    art.reqId !== req.id ||
    art.workspaceId !== req.workspaceId ||
    art.version !== req.version ||
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    art.revisions.length !== revision ||
    JSON.stringify(art.revisions.at(-1)) !== JSON.stringify(req.acceptance)
  )
    throw Error("需求与交付物版本不一致，请重新打开当前工作区。");
  const scope = { demo: true, workspaceId: req.workspaceId, reqId: req.id, version: req.version, revision };
  const rev = "R" + revision;
  const sample = example(req);
  const cases = testCases(req, art, sample);
  const reports = evidence(req, ev, scope);
  const identity = [req.id, req.version, rev, req.service, req.title].map(md).join(" · ");
  const criteria = req.acceptance
    .map((item, i) => "- AC-" + String(i + 1).padStart(2, "0") + "　" + md(item))
    .join("\n");
  const document = (title, body) => ["# " + title, identity, "> " + notice, body.trim()].join("\n\n") + "\n";
  const story = (side, label) =>
    document(
      label,
      [
        "## 实现范围",
        md(sample[side]),
        "## 进度",
        ["方案拆分", "实现与自测", "联调记录"]
          .map((step, i) => "- [" + (art.storyDone.includes(side + "-" + i) ? "x" : " ") + "] " + step)
          .join("\n"),
        "## 联调边界",
        md(sample.boundary),
        "## 关联验收条件",
        criteria,
      ].join("\n\n"),
    );
  const plan = [
    "## 测试目标",
    md(sample.goal),
    "## 风险",
    md(sample.risk),
    "## 范围",
    "覆盖端侧体验与云侧接口，检查配置、时间边界和异步结果。各分支均为设计演练，勾选复核不代表执行通过。",
    "## 版本与准备",
    cases[0].prepared,
    "## 当前验收口径",
    criteria,
    "## 检查点与测试点",
    ...cases.map((c) =>
      [
        "### " + c.branch + " · " + c.name + " · " + c.review,
        "工作簿编号 `" + c.number + "`　工作台编号 `" + c.source + "`",
        "1. " + md(c.step) + "\n2. 核对预期结果。" + md(c.expected),
      ].join("\n\n"),
    ),
    "## 证据要求",
    "云侧分别核对用例推送回读和执行记录。端侧按本次操作顺序逐项比对，任务报告、截图与日志引用仅供人工复核。",
    "## 编号对应",
    "工作簿特性编号仅含字母数字。工作台中的需求编号保留连字符。编号映射仅用来查找设计，平台执行身份需另按 tcId、number 和实跑内容核对。",
  ].join("\n\n");
  const files = {
    "PRD.md": document(
      "产品需求",
      [
        "来源　" + md(req.source) + " · " + md(req.rr || req.id),
        "## 需求说明",
        md(req.summary),
        "## 已保存的验收口径",
        criteria,
      ].join("\n\n"),
    ),
    "SE方案.md": document(
      "需求设计说明书",
      [
        "## 目标",
        md(sample.goal),
        "## 端侧 · ArkTS",
        md(sample.client),
        "## 云侧 · Java 微服务",
        md(sample.server),
        "## 端云约定",
        md(sample.boundary),
        "## 关联验收条件",
        criteria,
        "## 回退方案",
        "暂停扩大生效范围，恢复上一版配置与构建，再复核端云结果。",
      ].join("\n\n"),
    ),
    "story-client.md": story("client", "端侧 Story · ArkTS"),
    "story-server.md": story("server", "云侧 Story · Java 微服务"),
    "测试方案.md": document("测试方案", plan),
    "测试用例.xlsx": workbook(matrix(req, cases, rev)),
    "评审脑图.xmind": mindMap(req, rev, sample, cases),
    "云龙APITest-推送与内容.json": json(reports.content),
    "云龙APITest-执行结果.json": json(reports.execution),
    "端侧打点.json": json(reports.device),
    "验收记录.md": document(
      "验收记录",
      reports.summary + "\n\n端侧附件仅为样例文件名。设计、平台回读、任务执行与人工签收分别记录。",
    ),
  };
  files["交付清单.json"] = json({
    ...scope,
    caseCount: cases.length,
    signedInDemo: reports.signed,
    files: Object.keys(files),
    mapping: cases.map(({ branch, source, number }) => ({ branch, workbench: source, worksheet: number })),
  });
  return { filename: ["PaymentGo", req.id, req.version, rev, "演练交付.zip"].join("-"), bytes: zip(files) };
}
