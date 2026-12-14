import test from "node:test";
import assert from "node:assert/strict";
import { strFromU8, unzipSync } from "fflate";
import { demoRequests } from "../logic/domain.mjs";
import { cloudFixture, deviceFixture } from "../logic/evidence.mjs";
import { buildDelivery } from "../logic/export.mjs";
import { compile, createMessage, receive } from "../logic/protocol.mjs";
import { artifactsView, example, initArtifacts } from "../ui/artifacts.mjs";

const branches = ["MGMT", "SCHD", "ASYNC", "API"];
const scenarios = [
  ["PG-233", "游戏推荐", "游戏详情到达", /gameId.*landingGameId.*game-A/],
  ["PG-222", "元服务入口", "再次打开失败", /serviceId.*service-A.*fallbackAction.*retry/],
  [
    "PG-194",
    "内容分发",
    "内容 B 详情到达",
    /contentId.*detailContentId.*content-B.*rawExposureCount.*3.*distinctContentCount.*2/,
  ],
];

function screen(req, section, options = {}) {
  const art = { ...initArtifacts(req), section, ...options };
  const { dataModel } = receive(null, [createMessage("artifacts", compile(artifactsView(req, art)))]);
  return JSON.stringify(dataModel);
}

for (const [id, topic, event, assertion] of scenarios) {
  test(`${id} 的${topic}演练按需求编号绑定端云分工与测试三件套`, () => {
    const req = demoRequests().find((r) => r.id === id);
    const sample = example(req);
    assert.deepEqual(example({ ...req, title: "退款标题样例" }), sample);
    assert.ok(sample.goal.includes(topic) && sample.goal.includes("演练"));
    assert.ok(sample.boundary.includes(event));
    assert.equal(sample.tests.length, branches.length);
    const target = cloudFixture(id).target;
    assert.equal(sample.tests[3][0], target.aw_instance[0].action);
    assert.match(sample.tests[3][1], assertion);
    for (const { property, value } of target.check_point_list) {
      assert.ok(sample.tests[3][1].includes(property));
      assert.ok(sample.tests[3][1].includes(String(value)));
    }
    assert.ok(sample.boundary.includes(deviceFixture(id).expected.join(" → ")));
    const se = screen(req, "se");
    const story = screen(req, "story");
    for (const label of ["端侧 · ArkTS", "云侧 · Java 微服务", sample.client, sample.server, sample.boundary]) {
      assert.ok(se.includes(label), label);
      assert.ok(story.includes(label), label);
    }
    for (const [index, branch] of branches.entries()) {
      for (const doc of ["outline", "sheet", "mind"]) {
        const screenText = screen(req, "plan", { branch, doc });
        assert.ok(screenText.includes(`${id}_${branch}_001`));
        for (const expected of sample.tests[index]) assert.ok(screenText.includes(expected));
      }
    }
    const files = unzipSync(buildDelivery(req, initArtifacts(req)).bytes);
    assert.ok(strFromU8(files["SE方案.md"]).includes(sample.boundary));
    for (const side of ["client", "server"])
      assert.ok(strFromU8(files[`story-${side}.md`]).includes(sample[side]));
    const plan = strFromU8(files["测试方案.md"]);
    assert.ok(plan.includes(sample.risk));
    assert.match(plan, assertion);
    assert.equal(JSON.parse(strFromU8(files["交付清单.json"])).signedInDemo, false);
  });
}

test("内容曝光按位置核对，保留两个 A 卡位，汇总内容数量不能代替原始事件", () => {
  const { boundary, tests } = example({ id: "PG-194" });
  assert.match(boundary, /位置 1 · A 曝光.*位置 2 · A 曝光.*位置 3 · B 曝光/);
  assert.match(tests[2][0], /位置 1 重报.*漏掉位置 2/);
  assert.match(tests[2][1], /3 条.*2 种.*位置差异/);
});

test("元服务失败后展示重试入口，不能将第二次打开计为成功", () => {
  const { boundary, tests } = example({ id: "PG-222" });
  assert.match(boundary, /首次打开成功.*再次打开失败.*兜底入口展示/);
  assert.match(tests[2][1], /重试入口.*不能.*成功/);
});
