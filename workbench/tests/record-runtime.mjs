/** Record a deliberately synthetic workload. Only public metadata and the pure tools' projected fields are kept. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createDshDriver } from "../host/sdk.mjs";
import { uid } from "../logic/domain.mjs";
const driver = await createDshDriver();
try {
  const tablet = process.argv.includes("--tablet");
  const workspaceId = tablet ? "ws-pg-233-lead-main" : "ws-pg-242-lead-main",
    sessionId = "session-" + uid();
  const records = [];
  for (const text of tablet
    ? [
        "PG-233 核对平板快捷入口和服务区布局。能确认游戏启动了吗？",
        "模拟失败，缺少布局快照时，能否沿用上次的结果？",
      ]
    : [
        "PG-242 弱网领券后出现了两次请求，请核对发券流水和成功事件。",
        "模拟失败，核对缺少回执时如何处理。",
        "反例：如果两次请求实际发了两张券，还能验收吗？",
      ]) {
    const requestId = "req-" + uid(),
      events = [],
      trajectory = [];
    const response = await driver.run({
      workspaceId,
      sessionId,
      requestId,
      text,
      onEvent: (e) => events.push(e),
      onTrace: (e) => trajectory.push(e),
    });
    assert.equal(trajectory.filter((e) => e.type === "tool/call").length, 2);
    assert.equal(trajectory.filter((e) => e.type === "tool/result").length, 2);
    assert.equal(trajectory.at(-1).type, "turn/end");
    assert.equal(
      trajectory.every(
        (e) => e.requestId === requestId && e.sessionId === sessionId && e.workspaceId === workspaceId,
      ),
      true,
    );
    records.push({ requestId, text, answer: response.text, events, trajectory });
  }
  const output = records[0].trajectory.filter((e) => e.type === "tool/result").at(-1).output;
  if (tablet) {
    assert.equal(output.serviceSlots, 8);
    assert.equal(output.accepted, false);
    assert.equal(output.telemetry, "UNVERIFIED");
  } else assert.equal(output.issuances, 1);
  assert.equal(
    records[1].trajectory.some((e) => e.type === "tool/result" && e.ok === false),
    true,
  );
  if (!tablet)
    assert.equal(records[2].trajectory.filter((e) => e.type === "tool/result").at(-1).output.issuances, 2);
  const dir = new URL("../fixtures/", import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL(tablet ? "tablet-replay.json" : "runtime-replay.json", dir),
    JSON.stringify(
      {
        version: driver.version,
        workspaceId,
        sessionId,
        recordedAt: new Date().toISOString(),
        ...(tablet && {
          geometryHash: createHash("sha256")
            .update(await readFile(new URL("../tablet/geometry.json", import.meta.url)))
            .digest("hex"),
        }),
        records,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "Recorded",
    driver.version,
    records.map((r) => r.trajectory.length),
    records.map((r) => r.answer),
  );
} finally {
  await driver.close();
}
