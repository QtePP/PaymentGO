import assert from "node:assert/strict";
import test from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { demoRequests, importable } from "../logic/domain.mjs";
import { buildDelivery } from "../logic/export.mjs";
import { initArtifacts } from "../ui/artifacts.mjs";
import { initEvidence, evidenceAction } from "../ui/evidence.mjs";
import { columns } from "../../delivery/columns.mjs";
import { validateDesign } from "../../delivery/case-design.mjs";

const request = () => demoRequests().find((r) => r.id === "PG-248");
const text = (archive, path) => strFromU8(archive[path]);
const entry = (archive, path) => JSON.parse(text(archive, path));
const reports = ["云龙APITest-推送与内容.json", "云龙APITest-执行结果.json", "端侧打点.json"];
const pack = (req, ev, art = initArtifacts(req)) => unzipSync(buildDelivery(req, art, ev).bytes);

function readSheet(archive) {
  const xml = text(unzipSync(archive["测试用例.xlsx"]), "xl/worksheets/sheet1.xml");
  return Array.from(xml.matchAll(/<row [^>]+>(.*?)<\/row>/gs), (m) =>
    Array.from(
      m[1].matchAll(/<c [^>]*?(?:\/>|><is><t [^>]+>(.*?)<\/t><\/is><\/c>)/gs),
      (c) => c[1]?.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&") ?? null,
    ),
  );
}

test("全部已有需求和候选均能按 53 列顺序导出 4 个分支，并在方案和脑图中对应同一组编号", () => {
  for (const req of [...demoRequests(), ...importable]) {
    const zip = pack(req, initEvidence(req));
    const manifest = entry(zip, "交付清单.json");
    assert.equal(manifest.workspaceId, req.workspaceId);
    assert.deepEqual(Object.keys(zip).sort(), [...manifest.files, "交付清单.json"].sort());
    const rows = readSheet(zip);
    assert.equal(validateDesign(rows), 4);
    assert.equal(rows[0].length, 53);
    assert.deepEqual(
      rows[0],
      columns.map((pair) => pair[0]),
    );
    assert.deepEqual(
      rows[1],
      columns.map((pair) => pair[1]),
    );
    const mind = unzipSync(zip["评审脑图.xmind"]);
    const root = entry(mind, "content.json")[0].rootTopic;
    assert.ok(root.title.includes(req.id));
    assert.equal(root.children.attached.length, 4);
    for (const [i, c] of manifest.mapping.entries()) {
      const row = rows[4 + 2 * i];
      assert.equal(row[5], c.worksheet);
      assert.ok(row[21].includes(c.workbench));
      assert.equal(row[27], req.rr || req.id);
      assert.equal(row[35], null, "设计复核不能填写执行结果");
      const topic = root.children.attached[i].children.attached[0];
      assert.equal(topic.title, c.worksheet);
      assert.equal(topic.children.attached[0].title, row[11].slice(3));
      assert.equal(topic.children.attached[0].children.attached[0].title, row[12].slice(3));
      for (const number of [c.workbench, c.worksheet]) assert.ok(text(zip, "测试方案.md").includes(number));
    }
  }
});

test("按保存的口径和实际复核结果打包，忽略未保存内容、本地页面和会话信息", () => {
  const req = request(),
    ev = initEvidence(req),
    art = initArtifacts(req);
  req.rawDemoOnly = "本机私有字段不得导出";
  art.editing = true;
  art.draft = "草稿不能当作基线";
  art.storyDone = ["server-0"];
  art.checks = ["API"];
  evidenceAction(req, ev, "沈越", "evidence.review");
  evidenceAction(req, ev, "沈越", "evidence.confirm");
  const zip = pack(req, ev, art);
  assert.equal(entry(zip, "交付清单.json").signedInDemo, true);
  assert.match(text(zip, "story-server.md"), /\[x\] 方案拆分/);
  assert.match(text(zip, "story-client.md"), /\[ \] 方案拆分/);
  assert.match(text(zip, "测试方案.md"), /API · 接口 · 已核对设计/);
  assert.doesNotMatch(
    Object.keys(zip)
      .filter((p) => /\.(md|json)$/.test(p))
      .map((p) => text(zip, p))
      .join(" "),
    /草稿不能当作基线|本机私有字段不得导出/,
  );
  assert.ok(entry(zip, reports[1]).execution.taskId);
  assert.equal(entry(zip, reports[2]).comparison.matched, true);
  assert.equal(entry(zip, reports[2]).manualCheckRequired, true);
});

test("无证据、错区、错版和待复测都不生成推送、执行或端侧通过记录", () => {
  const req = request(),
    ev = initEvidence(req);
  const skip = [
    undefined,
    { ...ev, workspaceId: "ws-pg-241" },
    { ...ev, reqId: "PG-241" },
    { ...ev, version: "v2.0" },
    { ...ev, revision: 2 },
    { ...ev, stale: true },
  ];
  for (const invalid of skip) {
    const zip = pack(req, invalid);
    for (const path of reports) {
      const record = entry(zip, path);
      assert.equal(record.current, false);
      assert.ok(record.reason);
      assert.ok(!record.pushed && !record.execution && !record.actual);
    }
    assert.equal(entry(zip, "交付清单.json").signedInDemo, false);
  }
  const artifact = initArtifacts(req);
  assert.throws(() => buildDelivery(req, { ...artifact, workspaceId: "ws-pg-241" }, ev), /不一致/);
  assert.throws(() => buildDelivery(req, { ...artifact, revisions: [["已过期"]] }, ev), /不一致/);
});

test("执行了克隆、仅推送、断言不符、缺 tcId、执行失败或数量相同但漏重均不能签收", () => {
  const req = request();
  const ev = { ...initEvidence(req), confirmed: true, reviewer: "沈越", confirmedBy: "沈越" };
  for (const cloud of ["clone", "pushed", "changed", "missing", "failed"]) {
    const zip = pack(req, { ...ev, cloud });
    const read = entry(zip, reports[0]),
      run = entry(zip, reports[1]);
    assert.equal(entry(zip, "交付清单.json").signedInDemo, false);
    assert.equal(run.cloudPassed, false);
    if (cloud === "clone") {
      assert.equal(read.contentMatches, true);
      assert.equal(run.execution.caseResults[0].result, 0);
      assert.notEqual(run.execution.caseResults[0].tcId, read.target.tcId);
    }
    if (cloud === "pushed") assert.equal(run.execution, null);
    if (cloud === "missing") assert.equal(read.pushed, false);
    if (cloud === "changed") assert.equal(read.contentMatches, false);
  }
  const zip = pack(req, { ...ev, device: "duplicate" });
  const device = entry(zip, reports[2]);
  assert.equal(device.comparison.matched, false);
  assert.equal(device.expected.length, device.actual.length);
  assert.equal(entry(zip, "交付清单.json").signedInDemo, false);
});

test("R2 的 360 秒口径、报告编号和边界点在五种交付物中一致", () => {
  const req = request(),
    art = initArtifacts(req);
  req.acceptance = ["超过 360 秒隐藏预计时长"];
  req.revision = 2;
  art.revisions.push(req.acceptance);
  const ev = initEvidence(req);
  assert.equal(entry(pack(req, ev, art), reports[0]).current, false);
  evidenceAction(req, ev, "沈越", "evidence.refresh");
  const zip = pack(req, ev, art);
  for (const path of ["PRD.md", "SE方案.md", "测试方案.md"]) assert.match(text(zip, path), /360/);
  assert.match(readSheet(zip)[6][11], /359、360、361/);
  assert.match(text(unzipSync(zip["评审脑图.xmind"]), "content.json"), /359、360、361/);
  const push = entry(zip, reports[0]),
    run = entry(zip, reports[1]);
  assert.equal(push.readback.check_point_list[0].value, 360);
  assert.equal(run.execution.caseResults[0].executed.check_point_list[0].value, 360);
  assert.match(run.execution.taskId, /-R2$/);
  assert.match(entry(zip, reports[2]).taskReport, /-R2-task/);
});

test("输入中的公式、超链接和标签只能作为普通文字，文件名不由标题决定", () => {
  const req = request();
  req.title = "=1+1 <img src=x onerror=run()> &#60; ../demo";
  req.summary = "![demo](https://demo.invalid/x) <svg> Demo";
  const zip = pack(req);
  assert.equal(readSheet(zip)[2][1], req.title);
  const sheet = unzipSync(zip["测试用例.xlsx"]);
  const xml = text(sheet, "xl/worksheets/sheet1.xml");
  assert.doesNotMatch(xml, /<f(?:\s|>)|<img/);
  assert.match(xml, /inlineStr/);
  assert.doesNotMatch(text(zip, "PRD.md"), /<img|!\[demo|<svg>/);
  assert.throws(() => buildDelivery({ ...req, version: "../oops" }, initArtifacts(req)), /不一致/);
});
