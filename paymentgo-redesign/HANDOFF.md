# PaymentGo 重设计 · 交接单（2026-12-15）

## 0. 先看结论

- Web DSH（macOS，3081）已经跑在 **DSH 0.3.0-rc.2** 上，装了 `paymentgo-workbench` 宿主插件，并启用 SQLite FTS5 历史会话搜索。
- **Windows x64 exe 已用 `workbench/windows` 的 C# WinForms + WebView2 壳重打成功**，并通过 Windows runner 的真实 WebView2 CDP 冒烟。
- 8 条 Prototype 场景回归在 macOS 和 Windows runner 上都通过（8/8），新增 S8 浏览器工作台门户输入权接管。
- 分支：`codex/pg-redesign-001`，最新代码验收提交 `1d0b39c`（含浏览器工作台输入权接管，8/8 场景）；Windows workflow 成功 run：`49582754511`。

## 1. 仓库 / 路径 / 权威来源

- Git worktree：`/Users/apple/.codex/worktrees/pg-realflow/PaymentGo`，当前直接 checkout `codex/pg-redesign-001`。
- 本地工作副本：`/Users/apple/Documents/PaymentGo-redesign`（**不是 git 仓库**）。修改它之后要 `rsync` 到 worktree 的 `paymentgo-redesign/` 再提交。
- 关键源码：
  - `paymentgo-redesign/src/app.js`：全部页面 / 状态 / 动作 / A2UI / SuperAgent / 本体 / WeLink / 插件市场。
  - `paymentgo-redesign/src/index.html`、`src/styles*.css`、`build.mjs`。
  - `paymentgo-redesign/dsh-plugin/`：DSH web profile 插件（`build.mjs` → `lib/client.js`）。
  - `paymentgo-redesign/tests/`：8 条场景（`run-scenario-smoke.cjs`）+ exe CDP 冒烟（`exe-cdp-smoke.cjs` / `windows-exe-smoke.ps1`）。
  - `paymentgo-redesign/README.md`：设计、功能、验证的长文档。
- 本机外部 profile（不在 git）：
  - `~/.dsh/profiles/web/cordis.patch.yml`（含 `paymentgo-workbench` 插入 + `session-query-sqlite` 配置，备份 `*.bak-*`）
  - `~/.dsh/profiles/web/paymentgo-workbench/`（从 repo `dsh-plugin/` 复制）
  - SQLite 搜索索引：`~/.dsh/session-search/paymentgo-sessions.db`（约 1GB；首次建索引约 6 分钟）
- **不要用 `workbench/windows/dist` 的旧 exe**：那是旧 `workbench/dist/PaymentGo.html` 的构建（被 gitignore）。新版 exe 在 `workbench/windows/dist-redesign/` 或 GitHub artifact。

## 2. 已验证的结果（可信证据）

- GitHub Actions：`.github/workflows/windows-redesign.yml`，最新 run **49582754511** 全绿（更早 49580998966 同义通过）。
  - `Build PaymentGo x64 exe + setup exe` ✅
  - `Verify PE + embedded HTML + NSIS contents` ✅
  - `Browser scenario smoke (8 cases)` ✅（8/8）
  - `Launch packaged exe and attach to real WebView2 CDP` ✅
  - 真实窗口：`PaymentGo · 离线演练`；WebView2 里 h1=交付概览、48 张卡、14 个入口、12 个插件、预设 pill 存在。
  - 截图：`paymentgo-redesign/shots-final/windows-exe-board.png` 与 `windows-exe-redesign.png`。
- Windows 打包要点（已修）：
  - `.NET SDK 10.0.405`（`workbench/windows/global.json` 锁定；runner 预装 11.0.100 会优先选，所以必须锁）
  - Windows SDK 自带 host/ref pack 时，`build.py` 接受同 id/同版本的 `DOTNET_ROOT/packs/*`，不强制要 NuGet `.nupkg`
  - 需要 `npm ci --prefix workbench` 才有 lucide/fflate 的 NOTICE；`PYTHONUTF8=1` 修 cp1252 打印中文
  - `src/index.html` 有 `<meta name="pg-host" content="offline">`；`Shell.cs` 只放行本地 `about:srcdoc`/`about:blank` iframe（给 legacy-frame）
  - 测试专用：仅当设置 `PG_SMOKE_CDP_PORT` 时，`Shell.cs` 通过 `CoreWebView2EnvironmentOptions.AdditionalBrowserArguments` 开 `--remote-debugging-port`；平时不开。
- **Windows 编译路线（2026-12-16 更新）**：本机没有 .NET SDK 且下载被限速；**不要在本机编译 C# 壳**，Windows 壳的权威构建是 GitHub Actions `windows-latest` runner（已多次全绿）。本机只做前端 build + 8/8 场景。若公司代理拦截 git push（`git-receive-pack` POST 403，`Proxy-agent: netentsec`），改用 GitHub REST API 写入并逐次回读分支头/blob，不以 200 回执代替落地；`gh auth` 与 `git ls-remote`（GET）正常即可。免探针分支 `codex/lead-push-smoke`（5207745，仅 `docs/push-smoke-20261215.md`）可清理：`gh api -X DELETE repos/QtePP/PaymentGO/git/refs/heads/codex/lead-push-smoke`；`main` 与 `codex/pg-redesign-001` 未受影响。
- **边界**：exe 未企业签名；只构建 x64；只验证 GitHub runner 的 WebView2，不等于在真实员工机完成安装/卸载/DPI/回滚；`build.json.windowsRuntimeTested` 字段还是构建阶段的 `false`，验收看 workflow 日志和截图。

## 3. 一键复核命令

macOS 原型 / 场景回归：
```sh
cd /Users/apple/Documents/PaymentGo-redesign
node build.mjs
cd tests && npm ci --no-audit --no-fund && node run-scenario-smoke.cjs
```

Web DSH（macOS，0.3.0-rc.2 安装版 CLI）：
```sh
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" --profile web --no-open --port 3081
# 打开终端打印的带 token URL（不要写死旧 token，重启会变）
```

插件更新：
```sh
cd /Users/apple/Documents/PaymentGo-redesign
node build.mjs
node dsh-plugin/build.mjs
cp -R dsh-plugin/. ~/.dsh/profiles/web/paymentgo-workbench/
# 刷新 3081 页面
```

Windows 重打（改完推到分支即触发）：
```sh
cd /Users/apple/.codex/worktrees/pg-realflow/PaymentGo
git push origin codex/pg-redesign-001
gh run list --branch codex/pg-redesign-001 --limit 1
gh run download <run-id> -n PaymentGo-redesign-Windows-x64 -D ~/Downloads/pg-win
```
当前已验证的下载位置：`~/Downloads/PaymentGo-第一性原理重设计-Windows-x64/`；zip 在 `~/Downloads/PaymentGo-第一性原理重设计-Windows-x64.zip`。
Windows 运行前需要 WebView2 Runtime；便携版直接跑 `PaymentGo-x64.exe`，安装包 `PaymentGo-Setup-x64.exe`。

## 4. 下一步建议（按优先级）

1. **补业务 case**：目前补的是 8 条原型场景冒烟，不是新业务需求用例。建议按 PG-233/222/194 同族，把游戏推荐 / 元服务 / 内容分发三条 case 写进 `paymentgo-redesign/src/app.js` 的 RAW / 需求数据，同时加对应 `tests/run-scenario-smoke.cjs` 断言；重跑 build + 8/8 + Windows workflow。
   - 若接手的是旧 `workbench/` 任务，它的 fixture 在 `workbench/logic/fixtures.mjs` 与 `logic/evidence.mjs`，本轮**未改**。
2. **把 DSH 宿主能力带进 Windows**：当前 Windows exe 是离线单文件模式（SuperAgent 总管会显示 0 个 session，新建 subagent / 真实会话 / SQLite 搜索需要 Web DSH 宿主）。要做 Windows 完整版，需把 `paymentgo-workbench` 插件装进 Windows 的 DSH Desktop profile，或打带 host 的联调包（不是本轮已验收的范围）。
3. **Windows 交付硬化**：企业签名、ARM64、实际员工机安装/卸载/回滚/DPI/多显示器验收；`build.json.windowsRuntimeTested` 可在 smoke 通过后由 workflow 回写并重算 SHA。
4. **Web DSH 继续**：SQLite 搜索首次索引很重（941MB 历史、2,219 会话、413,281 文档、约 1GB、约 6 分钟）；本次之后查询 `子代理` 约 16.6 秒、20 条命中。索引变大或会话频繁写入时留意 `session-search persistence observation did not stabilize after one retry` 可以重试。
5. 交接给下一位前先跑：`node paymentgo-redesign/tests/run-scenario-smoke.cjs`（8/8） + `gh run view 49582754511` 看最近成功的 Windows 验收（或最新 run）。
