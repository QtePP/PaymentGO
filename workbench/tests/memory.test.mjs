import test from "node:test";
import assert from "node:assert/strict";
import { initMemory, memoryView, memoryAction } from "../ui/memory.mjs";
import { compile, receive, createMessage, changes, eventFor } from "../logic/protocol.mjs";
import { demoRequests } from "../logic/domain.mjs";
const req = demoRequests().find((r) => r.id === "PG-248");
const other = demoRequests().find((r) => r.id === "PG-242");
const user = "宋宁";
const id = "memory";
function fixture() {
  const mem = initMemory();
  let layout, frame;
  function refresh(r = req, who = user) {
    const next = compile(memoryView(mem, r, who));
    const updates = layout ? changes(id, layout, next) : [createMessage(id, next)];
    if (updates.length) frame = receive(frame, updates);
    layout = next;
  }
  function control(name, params = {}) {
    return layout.components.find(
      (c) =>
        c.action?.event.name === name && Object.entries(params).every(([k, v]) => c.action.event.context[k] === v),
    );
  }
  function fire(name, params = {}, value) {
    const c = control(name, params);
    assert.ok(c, "找不到 " + name + " " + JSON.stringify(params));
    const { action } = eventFor(frame, c.id, value);
    const result = memoryAction(mem, req, user, name === "field" ? "memory.field" : name, action.context);
    refresh();
    return result;
  }
  function enable(channel) {
    fire("memory.toggle", { channel });
    assert.equal(mem[channel], false);
    fire("memory.accept", { channel });
    assert.equal(mem[channel], true);
  }
  refresh();
  return { mem, refresh, control, fire, enable };
}
test("录音与定向消息分别确认，撤销后停收，工作区外也能一键停", () => {
  const { mem, fire, control, enable } = fixture();
  assert.deepEqual([mem.audio, mem.welink], [false, false]);
  assert.equal(control("memory.card"), undefined);
  fire("memory.toggle", { channel: "audio" });
  const old = control("memory.accept").action.event.context;
  fire("memory.cancel");
  memoryAction(mem, req, user, "memory.accept", old);
  assert.equal(mem.audio, false);
  enable("welink");
  fire("memory.card");
  assert.equal(mem.entries.length, 1);
  assert.equal(mem.entries[0].kind, "card");
  enable("audio");
  fire("memory.toggle", { channel: "welink" });
  assert.equal(mem.audio, true);
  memoryAction(mem, req, user, "memory.card");
  assert.equal(mem.entries.length, 1);
  enable("welink");
  memoryAction(mem, null, user, "memory.stop");
  assert.deepEqual([mem.audio, mem.welink, mem.files[0].status], [false, false, "已保存"]);
});
test("跨日同一文件，书签定位，断电后仅恢复检查点", () => {
  const { mem, fire, enable } = fixture();
  enable("audio");
  fire("memory.mark");
  const file = mem.files[0];
  fire("memory.day");
  fire("memory.mark");
  assert.equal(mem.files.length, 1);
  assert.deepEqual(
    mem.entries.map((e) => e.ref),
    [file.id, file.id],
  );
  assert.deepEqual(
    mem.entries.map((e) => e.time),
    [87000, 300],
  );
  fire("memory.outage");
  assert.equal(mem.audio, false);
  assert.equal(file.status, "待恢复");
  fire("memory.recover");
  assert.equal(file.status, "已恢复检查点");
  assert.equal(file.seconds, 87000);
  enable("audio");
  assert.notEqual(mem.files[0].id, file.id);
  assert.equal(mem.files[0].seconds, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(mem)), mem);
});
test("修改即撤销预览确认，插入事件仅包含本需求摘要，不带源文件或待办", () => {
  const { mem, fire, control } = fixture();
  fire("memory.sample");
  const item = mem.entries[0];
  assert.equal(control("memory.insert"), undefined);
  fire("memory.review");
  fire("field", { field: "memory.summary." + item.id }, "  补充 4 分钟边界场景。 ");
  assert.equal(control("memory.insert"), undefined);
  fire("field", { field: "memory.todo." + item.id }, "复核到期场景");
  fire("memory.done");
  assert.equal(item.done, true);
  fire("memory.review");
  assert.deepEqual(control("memory.insert").action.event.context, { id: req.id, text: "补充 4 分钟边界场景。" });
  fire("memory.cancel");
  fire("memory.export");
  assert.equal(control("memory.insert"), undefined);
  fire("memory.cancel");
  fire("memory.remove");
  fire("memory.cancel");
  assert.equal(mem.entries.length, 1);
  fire("memory.remove");
  fire("memory.confirm");
  assert.equal(mem.entries.length, 0);
});
test("不同成员、工作区、版本和需求不可复用摘要或过期确认", () => {
  const { mem, fire, control, refresh } = fixture();
  fire("memory.sample");
  fire("memory.review");
  const item = mem.entries[0];
  const marker = "不应从其它上下文读取的文本";
  item.summary = marker;
  for (const [r, who] of [
    [other, user],
    [{ ...req, version: "v9" }, user],
    [{ ...req, workspaceId: "elsewhere" }, user],
    [req, "沈越"],
  ]) {
    refresh(r, who);
    assert.equal(control("memory.insert"), undefined);
    assert.ok(!JSON.stringify(memoryView(mem, r, who)).includes(marker));
    memoryAction(mem, r, who, "memory.field", { field: "memory.summary." + item.id, value: "无效更新" });
    assert.equal(item.summary, marker);
  }
  refresh();
  fire("memory.toggle", { channel: "audio" });
  const ctx = control("memory.accept").action.event.context;
  memoryAction(mem, other, user, "memory.accept", ctx);
  assert.equal(mem.audio, false);
  memoryAction(mem, req, "沈越", "memory.accept", ctx);
  assert.equal(mem.audio, false);
});
test("容量用尽先停，不擅自删记录，清理需独立确认", () => {
  const { mem, fire, control, enable } = fixture();
  enable("audio");
  const file = mem.files[0];
  fire("memory.mark");
  fire("memory.index");
  assert.equal(control("memory.removeFile"), undefined);
  for (let i = 0; i < 6; i++) fire("memory.day");
  assert.equal(mem.audio, false);
  assert.equal(file.seconds, 500000);
  assert.equal(mem.files.length, 1);
  fire("memory.toggle", { channel: "audio" });
  assert.match(fire("memory.accept"), /空间不足/);
  assert.equal(mem.audio, false);
  fire("memory.removeFile");
  const expired = control("memory.confirm").action.event.context;
  fire("memory.cancel");
  memoryAction(mem, req, user, "memory.confirm", expired);
  assert.equal(mem.files.length, 1);
  fire("memory.removeFile");
  fire("memory.confirm");
  assert.equal(mem.files.length, 0);
  assert.equal(mem.entries.length, 1);
  enable("audio");
});

test("模拟重新打开只恢复已授权记录，旧录音动作不能命中新文件", () => {
  const { mem, fire, control, enable } = fixture();
  enable("audio");
  fire("memory.mark");
  const old = mem.files[0];
  const oldMark = control("memory.mark").action.event.context;
  fire("memory.reopen");
  assert.equal(mem.audio, true);
  assert.equal(mem.welink, false);
  assert.equal(old.status, "已保存");
  assert.notEqual(mem.files[0].id, old.id);
  assert.match(memoryAction(mem, req, user, "memory.mark", oldMark), /重新选择/);
  assert.equal(mem.entries.length, 1);
  fire("memory.stop");
  memoryAction(mem, req, user, "memory.reopen", oldMark);
  assert.equal(mem.audio, false);
  assert.equal(mem.files.length, 2);
});

test("连续三天的五分钟书签能在有限组件数下翻页回查", () => {
  const { mem, fire, enable, refresh } = fixture();
  enable("audio");
  const file = mem.files[0];
  for (let i = 0; i < 864; i++) memoryAction(mem, req, user, "memory.mark", { file: file.id });
  refresh();
  assert.equal(mem.files.length, 1);
  assert.equal(file.seconds, 259200);
  assert.equal(mem.entries.length, 864);
  assert.ok(compile(memoryView(mem, req, user)).components.length < 300);
  fire("memory.page", { page: 1 });
  assert.equal(mem.selected, mem.entries[20].id);
  fire("memory.page", { page: 0 });
  assert.equal(mem.selected, mem.entries[0].id);
  for (let i = 0; i < 20; i++) memoryAction(mem, req, user, "memory.reopen", { file: mem.files[0].id });
  refresh();
  fire("memory.index");
  fire("memory.page", { page: 1 });
  assert.equal(mem.indexPage, 1);
  fire("memory.removeFile", { file: file.id });
  fire("memory.confirm");
  assert.equal(mem.indexPage, 0);
  assert.equal(mem.files.length, 20);
  assert.equal(mem.entries.length, 864);
});
