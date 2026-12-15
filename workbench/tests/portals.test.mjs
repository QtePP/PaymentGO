import test from "node:test";
import assert from "node:assert/strict";
import { demoRequests } from "../logic/domain.mjs";
import { changes, compile, createMessage, eventFor, receive } from "../logic/protocol.mjs";
import {
  initPortals,
  portalList,
  portalLibraryView,
  portalAction,
  initPortalDoc,
  portalView,
  portalTick,
  pausePortal,
} from "../ui/portals.mjs";

const requests = demoRequests();
const req = requests.find((r) => r.id === "PG-242");
const alternate = requests.find((r) => r.id === "PG-248");

function open(library, key, target = req) {
  return { kind: "portal", id: crypto.randomUUID(), key, doc: initPortalDoc(library, target, key) };
}

function screen(library = initPortals(), tab = { kind: "library" }, tabs = [], target = req) {
  let layout, snapshot;
  function view() {
    const tree =
      tab.kind === "library" ? portalLibraryView(library, target, tabs) : portalView(library, target, tab);
    const compiled = compile(tree);
    const messages = snapshot ? changes(snapshot.surfaceId, layout, compiled) : [createMessage("pt", compiled)];
    if (messages.length) snapshot = receive(snapshot, messages);
    layout = compiled;
    return layout;
  }
  const controls = () => view().components.filter((n) => n.action?.event);
  function select(name, props = {}) {
    const c = controls().find(
      (n) =>
        n.action.event.name === name && Object.entries(props).every(([k, v]) => n.action.event.context[k] === v),
    );
    assert.ok(c, "missing " + name + " " + JSON.stringify(props));
    return c;
  }
  function invoke(name, props = {}, value) {
    const control = select(name, props);
    const request = eventFor(snapshot, control.id, value).action;
    return portalAction(library, target, tab, name === "field" ? "portal.field" : request.name, request.context);
  }
  return {
    library,
    tab,
    select,
    view,
    controls,
    invoke,
    input: (field, value) => invoke("field", { field: "portal." + field }, value),
    strings: () =>
      Object.values(view().dataModel.values)
        .map((v) => v.text)
        .filter(Boolean)
        .join(" "),
  };
}

test("门户库显示原来 11 个站点，已打开数只统计门户，点击携带当前需求", () => {
  const lib = initPortals();
  const old = ["wise", "device", "cloud", "events"].map((key) => open(lib, key));
  const page = screen(lib, { kind: "library" }, [{ kind: "overview" }, ...old]);
  const keys = portalList(lib).map((p) => p.id);
  assert.deepEqual(keys, [
    "wise",
    "code",
    "tests",
    "logs",
    "dba",
    "device",
    "cloud",
    "events",
    "bots",
    "google",
    "bilibili",
  ]);
  assert.match(page.strings(), /已打开 4/);
  assert.match(page.strings(), /11 个门户/);
  for (const key of keys) assert.equal(page.select("tab.open", { key }).action.event.context.id, req.id);
  assert.equal(page.select("portal.group").action.event.context.keys, "wise,code,tests,logs,dba");
  page.select("tab.all");
});

test("收藏和搜索按成员保留，类别与名称、网址和别名联合筛选", () => {
  const page = screen();
  page.invoke("portal.filter", { category: "收藏" });
  assert.match(page.strings(), /3 个门户/);
  page.invoke("portal.star", { key: "wise" });
  assert.match(page.strings(), /2 个门户/);
  assert.equal(screen().library.stars.includes("wise"), true);
  page.input("search", "云龙");
  assert.match(page.strings(), /测试用例平台/);
  page.input("search", "git");
  assert.match(page.strings(), /暂未找到门户/);
  page.invoke("portal.reset");
  page.input("search", "Git.examplE");
  assert.match(page.strings(), /代码仓/);
  assert.match(page.strings(), /1 个门户/);
});

test("用户添加的门户保存为本地演练入口，拒绝参数和重复网址", () => {
  const page = screen();
  page.invoke("portal.compose", { kind: "add" });
  page.input("name", "版本发布台");
  page.input("alias", "升级");
  for (const input of ["缺少网址", "file:///example", "https://portal.example/?demo=1", "https://wise.example/"]) {
    page.input("url", input);
    page.invoke("portal.save");
    assert.ok(page.library.form.error);
    assert.deepEqual(page.library.custom, []);
  }
  page.input("url", "https://release.example/");
  assert.equal(page.invoke("portal.save"), "已添加 1 个门户");
  assert.equal(page.library.category, "自定义");
  page.input("search", "升级");
  page.select("tab.open", { key: "custom-1" });
  const tab = open(page.library, "custom-1");
  assert.match(screen(page.library, tab).strings(), /https:\/\/release.example\//);
  assert.throws(() => open(page.library, "nonexistent"));
});

test("从公开样例书签导入，切换来源不带入已不可见的选择", () => {
  const page = screen();
  page.invoke("portal.compose", { kind: "import" });
  assert.throws(() => page.invoke("portal.save"), /操作已失效/);
  page.invoke("portal.pick", { key: "docs" });
  page.input("source", "Edge");
  assert.deepEqual(page.library.form.selected, []);
  page.invoke("portal.pick", { key: "webview" });
  page.invoke("portal.pick", { key: "java" });
  assert.equal(page.invoke("portal.save"), "已添加 2 个门户");
  assert.match(page.strings(), /WebView2/);
  page.invoke("portal.compose", { kind: "import" });
  page.invoke("portal.pick", { key: "java" });
  page.invoke("portal.save");
  assert.equal(page.library.custom.length, 2);
  assert.match(page.strings(), /已存在/);
  page.invoke("portal.cancel");
  assert.equal(page.library.form, null);
});

test("每个内置门户都能逐步核对，显示当前页的轨迹且结束后停止", () => {
  const lib = initPortals();
  for (const { id } of portalList(lib)) {
    const tab = open(lib, id);
    const page = screen(lib, tab);
    page.invoke("portal.run");
    assert.equal(tab.doc.mode, "running");
    for (let i = 0; i < 5; i++) {
      assert.equal(portalTick(req, tab), true);
      page.view();
    }
    assert.equal(tab.doc.mode, "done");
    assert.match(page.strings(), /核对结束/);
    assert.equal(portalTick(req, tab), false);
    assert.equal(tab.doc.history.length, 6);
    assert.deepEqual(JSON.parse(JSON.stringify(tab)), tab);
  }
});

test("手工暂停、页面切出均冻结进度，迟到的继续和交还不能抢控制权", () => {
  const lib = initPortals();
  const tab = open(lib, "events");
  const page = screen(lib, tab);
  const staleRun = page.select("portal.run").action.event.context;
  page.invoke("portal.run");
  portalTick(req, tab);
  page.invoke("portal.pause");
  assert.equal(portalTick(req, tab), false);
  assert.equal(tab.doc.step, 1);
  page.invoke("portal.resume");
  assert.equal(portalTick(req, tab), true);
  assert.equal(pausePortal(tab), true);
  assert.equal(pausePortal(tab), false);
  assert.equal(portalTick(req, tab), false);
  const staleResume = page.select("portal.resume").action.event.context;
  page.invoke("portal.take");
  for (const [action, context] of [
    ["portal.run", staleRun],
    ["portal.resume", staleResume],
  ]) {
    assert.match(portalAction(lib, req, tab, action, context), /页面已更新/);
    assert.equal(tab.doc.mode, "human");
    assert.equal(portalTick(req, tab), false);
  }
  page.input("find." + tab.doc.id, "领券");
  page.invoke("portal.select", { index: 1 });
  assert.match(page.strings(), /2 条原始成功事件/);
  page.input("note." + tab.doc.id, "需复核汇总");
  page.invoke("portal.write");
  assert.equal(tab.doc.memo, "需复核汇总");
  assert.match(page.strings(), /交还给 Agent/);
  page.invoke("portal.run");
  assert.equal(tab.doc.mode, "running");
  assert.equal(tab.doc.step, 0);
  portalTick(req, tab);
  assert.equal(tab.doc.query, "领券");
  assert.equal(tab.doc.selected, 1);
  assert.equal(tab.doc.memo, "需复核汇总");
  assert.throws(() => page.input("find." + tab.doc.id, "test"), /操作已失效/);
});

test("同一网址不同标签、需求、工作区和版本互不串写", () => {
  const lib = initPortals();
  const a = open(lib, "wise");
  const b = open(lib, "wise");
  const page = screen(lib, a);
  const context = page.select("portal.run").action.event.context;
  page.invoke("portal.run");
  assert.match(portalAction(lib, req, b, "portal.run", context), /页面已更新/);
  portalAction(lib, req, b, "portal.field", { field: "portal.note." + a.doc.id, value: "只属于 A" });
  assert.equal(b.doc.note, "");
  assert.equal(b.doc.mode, "human");
  for (const other of [alternate, { ...req, version: "v3.1" }, { ...req, workspaceId: "another-workspace" }]) {
    assert.match(screen(lib, a, [], other).strings(), /已失效/);
    assert.equal(portalTick(other, a), false);
    assert.match(portalAction(lib, other, a, "portal.take", { doc: a.doc.id, rev: 1 }), /工作区已变更/);
  }
  assert.equal(a.doc.step, 0);
  assert.equal(portalTick(req, a), true);
  assert.equal(portalTick(req, { ...a, key: "device" }), false);
});

test("切换和关闭走宿主标签逻辑，恢复同一网址不自动续跑或继承旧页面操作", async () => {
  const { addTab, closeTab, activateTab, reopenTab, freshSpace, visibleFor } =
    await import("../logic/workspaces.mjs");
  const profile = { id: "qa", portals: initPortals(), spaces: {} };
  const ws = freshSpace(req, profile);
  profile.spaces[ws.id] = ws;
  const a = addTab(profile, ws, req, "portal", "events");
  const page = screen(profile.portals, a);
  page.invoke("portal.run");
  assert.equal(visibleFor(profile, ws.id, a.id, a.doc.id), true);
  const b = addTab(profile, ws, req, "portal", "events", true);
  assert.equal(visibleFor(profile, ws.id, a.id, a.doc.id), false);
  assert.equal(a.doc.mode, "paused");
  assert.notEqual(a.doc.id, b.doc.id);
  activateTab(ws, a.id);
  assert.equal(portalTick(req, a), false);
  page.invoke("portal.resume");
  closeTab(ws, a.id);
  assert.equal(a.doc.mode, "paused");
  assert.equal(ws.active, b.id);
  const reopened = reopenTab(profile, ws, req);
  assert.notEqual(reopened.doc.id, a.doc.id);
  assert.equal(reopened.doc.mode, "human");
  assert.equal(visibleFor(profile, ws.id, reopened.id, a.doc.id), false);
  assert.equal(portalTick(req, { ...a, workspaceId: alternate.workspaceId }), false);
  closeTab(ws, reopened.id);
  closeTab(ws, b.id);
  assert.equal(ws.active, null);
});

test("原筛选交还后续跑，不接受上次的交还动作", () => {
  const lib = initPortals();
  const tab = open(lib, "events");
  const page = screen(lib, tab);
  page.invoke("portal.run");
  portalTick(req, tab);
  portalTick(req, tab);
  page.invoke("portal.take");
  const stale = page.select("portal.run").action.event.context;
  page.invoke("portal.run");
  assert.equal(tab.doc.step, 2);
  portalTick(req, tab);
  assert.equal(tab.doc.selected, 1);
  page.invoke("portal.take");
  assert.match(portalAction(lib, req, tab, "portal.run", stale), /页面已更新/);
  assert.equal(tab.doc.mode, "human");
  page.input("find." + tab.doc.id, "完全没有此结果");
  page.invoke("portal.run");
  portalTick(req, tab);
  portalTick(req, tab);
  assert.equal(tab.doc.mode, "done");
  assert.equal(tab.doc.selected, -1);
  assert.match(page.strings(), /当前筛选没有匹配记录/);
});
