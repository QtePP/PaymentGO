import test from "node:test";
import assert from "node:assert/strict";
import routing from "../web/tool-routing.js";
const demo = routing.demoOptions();
const route = (request, opts = demo) => routing.plan(request, opts);
const names = (request, opts) => route(request, opts).steps.map(s => s.tool);

test("按动作而非页面所在平台识别工具，多个阶段保留次序", () => {
  assert.deepEqual(names("查看云龙执行结果，随后读取 WiseDevOps Story"), [
    "mcp__yunlong__read_status", "mcp__wisedevops__read_story",
  ]);
  assert.deepEqual(names("打开测试网页并点击查看报告，然后读取鸿蒙手机控件，最后在电脑上生成测试报告"),
    ["browser_task", "mcp__harmony_device__layout", "bash"]);
  assert.deepEqual(names("读取鸿蒙手机控件，然后查看设备日志"), ["mcp__harmony_device__layout", "mcp__harmony_device__logs"]);
  assert.deepEqual(names("读取本地日志，然后生成报告"), ["read", "bash"]);
  assert.deepEqual(names("读取 https://example.org/open/click/report 的网页正文"), ["web_fetch"]);
  assert.deepEqual(names("使用 API 获取测试报告"), ["bash"]);
  assert.deepEqual(names("用访达打开刚生成的本地报告"), ["cua_run_code"]);
});

test("演示清单不会成为真实能力，ok-use 需要 Windows 及完整工具", () => {
  assert.equal(routing.plan("查看云龙执行状态").status, "blocked");
  assert.equal(route("打开网页点击下一页", { tools: ["web_fetch", "cua_run_code"] }).status, "blocked");
  assert.equal(route("打开计算器", { tools: ["run_code"] }).status, "blocked");
  const windows = routing.demoOptions("win32");
  const partial = { ...windows, tools: windows.tools.filter(n => !n.endsWith("__element_action")) };
  assert.deepEqual(names("打开计算器", windows), ["mcp__ok_use__find_elements"]);
  assert.deepEqual(names("打开计算器", partial), ["cua_run_code"]);
  assert.deepEqual(names("打开计算器", { ...windows, platform: "darwin" }), ["cua_run_code"]);
  assert.deepEqual(names("检查 harmony-device CLI 版本"), ["bash · harmony-device"]);
  assert.deepEqual(names("在鸿蒙手机浏览器里点击按钮"), ["mcp__harmony_device__layout"]);
});

test("当前标签不允许转交其他浏览器或把写入降级为读取", () => {
  for (const part of ["并翻页","并导出","并点击","并关闭","后跳转","并修改数据","，然后打开浏览器"]) {
    const plan = route("读取当前门户标签的状态" + part);
    assert.equal(plan.status, "blocked", part);
    assert.deepEqual(plan.steps.map(s => s.tool), [""]);
    assert.equal(routing.isVisibleReadPlan(plan), false);
  }
  assert.equal(route("在网页中填写表单").status, "blocked");
  assert.equal(route("打开测试网页，下载 HAP，安装到鸿蒙手机").status, "blocked");
  assert.equal(route("查看云龙状态并回写结果").status, "blocked");
});

test("不插入原始外部文本，不为取消、解释和问候生成新提示", () => {
  const r = route("打开网页 https://example.org/x?t=private_user ，点击查看报告");
  assert.doesNotMatch(routing.hint(r), /example|private_user/);
  for (const input of ["停止", "打开网页但别用浏览器", "我手动关闭了浏览器", "你好", "Playwright 和电脑操作有什么区别", "A".repeat(5000)]) {
    assert.equal(routing.hint(route(input)), "");
  }
});
