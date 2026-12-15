# @local/paymentgo-workbench

DSH 客户端插件（**底座是 DSH**）：在 DSH 侧栏提供 **DSH 看板** 主面板。宿主推送真实 session list 后自动进入「DSH 对话」看板（A2UI `DshSessionCard` 只读摘要），点击卡片用 `ctx.uiWorkspace.openSession(sessionId)` 打开对应 DSH 对话。面板里同时嵌入 PaymentGo 样例业务页（A2UI 工作台 / 案例回流等）。

## 它做什么

- `main` + `sidebar.panellist`：在 DSH 侧栏出现 **DSH 看板** 入口；主面板用 `srcdoc` 载入构建时嵌入的单文件原型（`dist-3b1b-light/index.html`）。
- `inject: ["slots","uiWorkspace","sessions"]`：读取宿主 `ctx.sessions.list.getSnapshot()`（真实 session list，过滤 blank、按更新时间排序，最多 36 个），通过 `{type:"paymentgo:dsh-sessions", source:"paymentgo-host", sessions}` 推给 iframe；iframe 首包后自动进入「DSH 对话」看板，每个真实会话由 A2UI `DshSessionCard` 呈现，点击卡片带真实 `sessionId` 回来并调用 `openSession`。
- iframe 里的聊天入口（标题栏「对话」、阶段工具 / A2UI 工作台的「和…助手对话」、原型工坊的对话进度看板）不再只切换页面内模拟 chat，而是向父窗口 postMessage：

  ```json
  { "type": "paymentgo:open-dsh-session", "source": "paymentgo-redesign", "reqId": "PG-247", "sessionId": null }
  ```

- 插件监听消息，用 `SESSION_MAP[reqId]` 或消息里的 `sessionId` 取出会话 ID，调用 DSH 客户端 API **`ctx.uiWorkspace.openSession(sessionId)`**，切到对应真实 DSH 对话。
- **宿主级常驻左栏**：插件在 `shell.overlay` 注册 `PaymentGoHostRail`（固定 210px 的 PaymentGo 左栏：品牌 + 7 项 + 林芮），并持续把宿主 `[data-slot="sidebar"]` 设为 `visibility:hidden`、宿主 frame grid 设为 `210px minmax(0,1fr) 0px`。所以**无论 PaymentGo 面板还是真实 DSH 会话页，左侧都是 PaymentGo 左栏**，原宿主侧栏不再显示（DOM 保留，以便宿主门户入口可程序化点击原按钮）。
- **iframe 去双栏与导航桥**：`PaymentGoPanel` 在 iframe 就绪后发 `paymentgo:host-mode`（app 给 `<html>` 设 `data-host-rail="1"`，CSS 隐藏内部 `.rail`）、`paymentgo:navigate`（切指定 page）与 `paymentgo:dsh-sessions`。左栏点击通过 `ctx.layout.selectPanel('paymentgo-workbench')` + `iframeNavHandlers` 通知 iframe；iframe 每页 `renderApp()` 回 `paymentgo:page-changed`（当前 page + DSH 对话 / 我的待办 数量徽标）。打开真实 DSH 会话后 iframe 卸载，宿主级左栏与 `activePage` 保留，回来时按该页签恢复。
- **默认入口**：插件导出 `inject` 增加 `layout`，在 `main` 槽注册后 `queueMicrotask` 调 `ctx.layout.selectPanel('paymentgo-workbench')`；Web DSH 首屏直接进入 DSH 对话看板。
- **原宿主 → 门户库「DSH 宿主」tab**：宿主侧栏隐藏后，门户库新增 `DSH 宿主` 门户卡（「宿主」分类）；点开是 tab，内有 4 个入口：新会话（`ctx.uiWorkspace.startSession()`）、插件 / 自动化任务 / 更多（`paymentgo:host-command` → `runHostCommand` 在 DOM 里找宿主原按钮 `aria-label` 并 `.click()`，调起宿主原面板，PaymentGo 左栏全程不动）。
- 直接双击 HTML（没有父窗口）仍退回原型内模拟 chat，方便离线预览；不会假装打开了 DSH 会话。

## 改会话绑定

在 `src/client.js` 里改 `SESSION_MAP`（reqId → DSH sessionId）和 `FALLBACK_SESSION_ID`。当前演示 bundle 的六个 mock 对话都指向本机当前设计会话 `session-712fe13b-3a9f-4770-b7b8-8ac51a21a6ed`，只用于验证跳转链路；真实环境请换成后端给每个 PG-… 的 sessionId。

改完源文件后，在 `PaymentGo-redesign/` 目录执行：

```sh
node dsh-plugin/build.mjs
```

它会把 `dist-3b1b-light/index.html` 重新嵌入 `lib/client.js`。

## 安装到 DSH Desktop profile

1. 备份 `<profile>/cordis.patch.yml`。
2. 把整个 `dsh-plugin` 目录复制到 `<profile>/paymentgo-workbench/`（至少保留 `index.js`、`lib/client.js`、`package.json`、`cordis.patch.yml`、`README.md`）。
3. 在 `<profile>/cordis.patch.yml` 末尾追加：

   ```yaml
   - insert:
       - id: paymentgo-workbench
         name: './paymentgo-workbench/index.js'
   ```

4. 重新启动 DSH（若 HMR 没有自动拾取这个本地目录）。左侧会出现 **DSH 看板**；打开后应自动进入「DSH 对话」并列出真实 session list；点击会话卡片应切到对应的 DSH 对话。

macOS 的 Desktop profile 通常是 `~/.dsh/profiles/desktop`；Windows 通常是 `%USERPROFILE%\.dsh\profiles\desktop`。

## 验证过什么

- 客户 bundle 能被 DSH 的 `window.__ModuleLoader__.load` 格式加载；`main` / `sidebar.panellist` 注册成功；iframe 的 `srcDoc` 含完整 PaymentGo HTML。
- 模拟消息验证：`PG-247`、`PG-243` 分别解析到 `SESSION_MAP` ID；带显式 `sessionId` 的消息优先用显式值；非 `paymentgo-redesign` 的消息忽略。
- iframe 宿主测试（Playwright）：父窗口收到三条 `paymentgo:open-dsh-session`（标题栏对话、工作台 A2UI 按钮、原型工坊进度看板），iframe 内不再打开模拟 chat。
- **未在 Windows DSH 实例里实装走查**；`ctx.uiWorkspace.openSession` 按本仓库 `packages/client/ui-workspace/src/client/navigation.ts` 的公开方法接入。装进目标 DSH 后需要做一次真实会话跳转验收。
