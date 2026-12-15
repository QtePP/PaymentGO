# PaymentGo 重设计 · 场景冒烟用例

这些用例跑在提交的 `dist-3b1b-light/index.html` 单文件上（`file://`），不依赖 DSH 宿主。

- `run-scenario-smoke.cjs`：8 组原型场景（首屏 / 注意力坐标 / 插件市场 / WeLink / 本体对话 / 本体代办 / 独立 HTML 无宿主降级 / 浏览器工作台输入权接管）
- `exe-cdp-smoke.cjs`：Windows exe 启动后，通过 WebView2 CDP 检验页面真的加载
- `windows-exe-smoke.ps1`：在 Windows CI 上启动 `PaymentGo-x64.exe` 并把 CDP 端点交给 Node 用例

## 本地运行

```sh
cd paymentgo-redesign/tests
npm install --no-audit --no-fund
node run-scenario-smoke.cjs
```

可用环境变量：`PG_BROWSER_CHANNEL=msedge`（Windows CI）或 `PG_CHROME_PATH=/path/to/chrome`（macOS）。
