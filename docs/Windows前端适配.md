# PaymentGo Windows 前端适配指南

**决策状态　首选验证 C# WinForms + WebView2。** 只面向 Windows。保留现有 HTML、CSS、JavaScript 和前端交互，先用轻量原生宿主验证窗口与多标签性能。当前没有 WinForms 发行版，也没有证据证明它在目标机上一定比 WPF 或 Electron 快。

第一轮只需交付一个可操作的工作台窗口和两个可独立切换的门户标签。打开同一个测试地址两次后，用户应能准确看出 Agent 操作的是哪一页，随时暂停、接管，再明确交还控制。

## 1. 复用已有页面

**当前首载选用[终端云服务工作台](终端云服务工作台.md)。** 原有交付概览和 13 个功能视图沿用同一个主文档。顶栏切换服务和需求时保留当前模块，无须切换 WebView2。Windows 侧反馈已运行工作记忆单页，以下新版入口仍需联调。

[构建脚本](../delivery/build.mjs) 把各个入口从同一份工作台生成，入口参数只决定初始场景或页面。[页面导航](../delivery/ui/shell.js) 已经在同一文档内切换视图。选择一个入口加载一次即可。新增内部功能时扩展导航和视图，不为每个 HTML 创建一个浏览器实例。React 迁移不作为本期前置工作。

| 页面或能力 | 承载位置 | 切换时保留什么 |
| --- | --- | --- |
| 交付概览、PRD、SE、Story、测试设计、端侧核验、云龙报告 | 每个主窗口一个常驻工作台 WebView2 | 保留主文档。普通视图可以重绘，草稿、筛选、选中项和滚动位置按用户与业务显式保存 |
| 对话、工具选择、工作记忆 | 同一工作台内的独立区域 | 对话保留输入和未完成操作。工具面板重新挂载时恢复必要状态。页面变化不应重启后台任务 |
| WiseDevOps、DBOX、日志平台、代码仓等真实门户 | 每个打开的门户标签各有独立内容视图 | 已加载标签切换只改变可见性、范围和焦点，页面状态和文档身份保持不变 |
| DSH、插件、设备适配、文件与索引 | 独立进程或本地服务 | 不阻塞窗口拖动与页面切换。按需要给官方 DSH Web 单独的会话视图 |

```mermaid
flowchart TB
    H["WinForms 主窗口 · 窗口管理、标签、焦点、接管"]
    H --> W["常驻工作台 WebView2"]
    H --> P["门户内容区"]
    P --> A["标签 A · 独立文档"]
    P --> B["标签 B · 独立文档"]
    W <-->|本机 API| N["PaymentGo 本地服务"]
    N <-->|会话和任务事件| D["独立 Node.js / DSH"]
    D -->|申请对当前标签的受管操作| H
```

**一个主窗口常驻一个工作台，外部门户另计。** 例如打开 13 个内部功能视图和 3 个门户，常规布局只需要 1 个工作台视图和 3 个门户视图。额外的原生窗口或独立会话视图按实际需要增加。视图数与操作系统进程数没有一一对应关系。

## 2. Windows 接入顺序

从仓库根目录进入 `delivery`，用项目约定的 Node 运行。构建会引用同一仓库的 `web/` 共享资源，请保留目录结构。

```powershell
cd delivery
node build.mjs
node demo.mjs
```

先在浏览器打开终端给出的角色地址，确认页面本身能运行。接着让 WinForms 中的工作台控件加载同一个本机地址，保持角色、路径和查询参数。用下面的入口区分验证目的。

| 验证目的 | 入口 | 注意事项 |
| --- | --- | --- |
| Windows 工作台首载 | 构建后使用 `node memory/server.mjs --workbench`，现有服务则加载 `dist/PaymentGo-终端云服务.html` | 保留窗口标识与相对 API 路由。未配置只读数据源时展示未接入 |
| 纯页面与布局 | [服务与需求](../delivery/PaymentGo-终端云服务.html) 或[负一屏流程演练](../delivery/PaymentGo-负一屏.html) | 单文件用于离线演练，不代表本机 API 或原生门户已接通 |
| 多窗口协作 | [demo.mjs](../delivery/demo.mjs) 输出的回环地址 | 使用 `/demo/events` 和 `/demo/commands`，保留不同窗口各自的模拟角色 |
| 工作记忆本机接口 | 单独运行 [memory/server.mjs](../delivery/memory/server.mjs)，打开服务打印的地址 | 由服务注入窗口标识并提供 `/v1/` 接口。用独立测试配置，性能基准保持采集关闭 |

多人演练与本机服务各自独立。工作台和工作记忆是同一服务的两种首载选择，同一实例只启动一次。正式宿主管理服务生命周期，等所需服务就绪后再导航。保留工作台的稳定来源与相对 API 地址，避免把一个服务的 HTML 直接指向另一个服务。当前 [Windows 演练启动器](../delivery/memory/launcher/main_windows.go) 使用独立 Edge 应用窗口，可用于页面对照。

### 控件生命周期

1. **初始化。** 工作台和外部门户分开设置 WebView2 环境及专用用户数据目录。门户侧在同一隔离范围内共享 `CoreWebView2Environment`，不同身份按需使用独立配置文件。不要复用员工的日常浏览器目录。参见 [微软多配置文件说明](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/multi-profile-support)。
2. **新建。** 先绘制标签和加载状态，再异步初始化内容视图并导航。记录环境创建、控件就绪、页面首帧和业务可操作四个时刻，分别定位冷启动和门户响应耗时。
3. **切换。** 在原生层先撤销旧页的自动输入权限，再隐藏旧视图并显示目标视图。热切换不调用重新导航或销毁重建。后台长时间闲置的页面可尝试挂起，排除执行中、未保存、持续通信或采集中的视图。恢复后核对页面状态。[微软 WebView2 性能指南](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/performance)
4. **移动与缩放。** 单纯移动窗口时不重绘整份工作台。跨显示器或客户区尺寸实际变化时再更新布局，合并冗余尺寸通知。WebView2 调用留在 UI 线程，文件处理、解析和长任务异步执行，避免在事件回调中同步等待。[WebView2 线程模型](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/threading-model)
5. **关闭。** 取消未完成操作，解除订阅并释放视图。关闭最后一个门户后回到工作台。新窗口、弹窗、下载、文件选择和外链都由宿主显式处理。

### 同页接管与权限

沿用 [同标签控制接口](../native-host/README.md) 和 [可见标签校验模块](../native-host/visible-tab.mjs)。宿主绑定业务、成员、会话、窗口、标签、视图和文档代次。暂停和接管入口由原生层绘制，不能被门户遮挡。切换、失焦、重定向或文档重建时使旧绑定失效。收到接管请求后先停止原生派发，随后通知 DSH。未确认停止时显示待核对，禁止自动继续。

只允许受信任的工作台页面使用获准的本机接口。对宿主消息核对来源、当前文档和允许的操作。外部门户及对话内嵌的原型不继承宿主权限。[微软 WebView2 安全指南](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/security)

## 3. 如何验证流畅度

先用同一台 Windows 测试机、相同缩放和刷新率、相同 WebView2 Runtime、用户配置及页面版本做对照。分别测试独立 Edge 页面、WinForms 宿主和可用的旧版 WPF 宿主。先用本地固定页面排除网络波动，再用获准的真实门户复测。

| 场景 | 测量方法 | 首轮建议目标 |
| --- | --- | --- |
| 已加载标签切换 | 从输入到目标内容首帧可见，记录 P50、P95、是否重新导航及焦点 | P95 不超过 100 ms，无重载、无白屏 |
| 新开标签 | 从点击到可响应输入的本地新标签页。单列记录真实门户首屏和可操作时间 | 本地新标签 P95 不超过 200 ms |
| 拖动窗口与缩放 | 分开测纯移动、连续缩放、跨 DPI 显示器移动。记录帧时间分布、停顿和 UI 线程占用 | 60 Hz 屏幕以接近刷新率为目标，定位持续掉帧或超过 100 ms 的停顿 |
| 多标签和常驻 | 分别加载 1、8、20 个门户，观察 60 分钟和批量关闭后的整棵进程树私有提交量、CPU、句柄 | 核对关页后的资源回落；通过短测后再跑 24 小时 |
| 人工接管 | 两个同网址标签，分别测试切换、导航、暂停、接管和迟到操作 | 接管后自动输入为零，不串页，不抢回焦点 |

冷启动每组单独记录 5 次，热切换和本地新页各采集至少 100 次。保留版本、设备配置、测试负载、原始耗时和失败现场。以上数值是建议的试点目标，尚无 Windows 实测结论。

**已验证的范围。** 在提交 [46c445b](https://github.com/QtePP/PaymentGO/commit/46c445b9d2d4624be7ed5127671aad5e352d19eb) 的独立构建中，6 个单文件入口移除根元素的默认入口标记后内容一致。macOS ARM64、无头 Chromium 153、1440 × 900 下，离线和本机服务模式各预热一轮，再依次切换 13 个视图 5 轮。每组 65 次都保持同一主文档。脚本触发导航到同步布局读取结束的 P95 分别为 4.4 ms 和 4.9 ms。此测量不包含用户输入排队、屏幕绘制、Windows 窗口合成或真实门户网络时间，不能用于判定上述 Windows 指标达标。

## 4. 选择依据与替代条件

| 参考 | 对 PaymentGo 的启发 |
| --- | --- |
| [微软 WinForms 接入示例](https://learn.microsoft.com/en-us/microsoft-edge/webview2/get-started/winforms) 和 [WebView2Browser](https://github.com/MicrosoftEdge/WebView2Browser) | 用 C# 快速承载当前页面。浏览器示例采用 C++ Win32，借鉴其工作台与门户分环境、每个内容标签独立视图的组织方式 |
| [微软 Teams 架构](https://techcommunity.microsoft.com/blog/microsoftteamsblog/microsoft-teams-advantages-of-the-new-architecture/3775704) | 参考 WebView2 宿主与后台数据处理分工。是否引入 React 由页面复杂度决定 |
| [VS Code 的 Electron 架构](https://code.visualstudio.com/blogs/2022/11/28/vscode-sandbox) | 如果关键插件依赖 Electron，评估独立渲染进程与受限宿主通信，再做同机对照 |
| [Spotify 桌面架构](https://engineering.atspotify.com/2021/04/building-the-future-of-our-desktop-apps) | 需要自行控制 Chromium 版本和分发时再评估 CEF，同时计入运行时更新成本 |

如果浏览器和各宿主都慢，先看页面更新与主线程长任务。如果只有 WinForms 窗口拖动或合成慢，保留同一套页面和测试数据，用极简 C++ Win32 + WebView2 验证宿主差异。只有数据支持时才更换容器。
