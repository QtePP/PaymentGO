# PaymentGo

当前第一入口为 **[统一交付概览 · 浅色 3b1b](workbench/PaymentGo-工作区版.html)**。下载后直接打开。[负一屏实机布局与分发核验](workbench/PaymentGo-负一屏分发.html) · [桌面操作演示](workbench/PaymentGo-演示.mp4) · [平板观察](workbench/tablet/README.md) · [验收记录](workbench/项目范围与验收.md) · [Windows 交接](workbench/Windows交接提示词.md)。另有 [门户库直达](workbench/PaymentGo-门户库.html)、[操作与开发说明](workbench/README.md)、[SE 技术方案](workbench/SE技术方案.md)、[OWL 与团队知识](workbench/本体与案例库.md) 和 [Windows 独立壳](workbench/windows/README.md)。后文保留较早的原型和专项交付物。

**[早期协作工作台](focus/PaymentGo-协作工作台.html)** 将 4 个版本、48 条演练需求放在一张交付看板里。支持 WiseDevOps 模拟导入、需求内原型对话、本机和服务器 Bot、Agent2 API 模型看板。见[演练路径与验证](focus/README.md)。

[终端云服务工作台](delivery/PaymentGo-终端云服务.html)默认打开原有的「交付概览」。顶部可选具体**服务**和**需求**。在 PRD、SE、Story 或测试页面切换时，当前模块和模拟角色保持不变，页面内容随所选需求更新。

工作台演练包含鸿蒙负一屏通勤卡片。云龙 APITest 分别核对推送内容和实际执行结果。端侧暂时只登记材料，通过判据待确认。

下载仓库并解压后，直接用浏览器打开下列单文件原型。所有演练均使用模拟数据。

| 入口 | 内容 |
| --- | --- |
| [交付工作台](delivery/PaymentGo-终端云服务.html) | 顶栏搜索服务、单号或需求名称。在原页面查看选中的需求。见 [Windows 接入回执与只读接口](docs/终端云服务工作台.md) |
| [工具选择](delivery/PaymentGo-工具选择.html) | 输入任务并切换可用工具，预演网页、设备、原生窗口和本地处理的分工。见 [DSH 与 Windows 宿主接入](native-host/工具选择.md) |
| [对话内交互原型](delivery/PaymentGo-交互原型.html) | 在助手回复中试用通勤卡片或支付结果，编辑、引用或导入 DSH 原型，详见[使用与接入](docs/对话内原型.md) |
| [工作记忆](delivery/PaymentGo-工作记忆.html) | 离线浏览时间线、决策、承诺、主动发现与隐私。见 [Windows 保存方案](delivery/memory/README.md) 和 [本机接口](delivery/memory/openapi.json) |
| [负一屏工作台](delivery/PaymentGo-负一屏.html) | 从产品决定到端云并行开发和测试复核 |
| [端侧打点核验](delivery/PaymentGo-端侧核验.html) | 操作序列预测与告警、分支预估、版本对比、离线报告与 [Harmony Device 0.5.0 接入](delivery/端侧接入.md) |
| [测试设计](delivery/PaymentGo-测试设计.html) | [测试方案](delivery/样例交付物/测试方案.md)、[53 列用例表](delivery/样例交付物/测试用例.xlsx) 与 [评审脑图](delivery/样例交付物/评审脑图.xmind) 使用同一组用例编号 |
| [云龙 APITest 专项](delivery/PaymentGo-云龙APITest.html) | 对比目标定义、平台回读与实跑用例，排除参考用例误判 |
| [部门协作演示](delivery/PaymentGo-部门协作演示.mp4) | 带中文字幕的操作演示 |
| [PC 适配与协作方案](delivery/PC适配与协作方案.md) | 角色分工、资料来源、变更范围与证据判据 |
| [运行与开发](delivery/README.md) | 离线构建、同机多窗口和回归测试 |
| [DSH 协议核对](native-host/DSH-0.3.0-rc.1.md) | RC 版本的静态核验结果及 Windows 现场待测项 |

## Windows 前端选型

**首选验证 C# WinForms + WebView2，保留现有 HTML、CSS 和 JavaScript。** 每个主窗口常驻一个工作台视图，内部功能在页面内切换。企业门户按标签独立承载，用户与 DSH 在同一个可见页面上交接控制。

[Windows 前端适配指南](docs/Windows前端适配.md) 包含宿主分工、业界参考和同机验收方法。Windows 侧已反馈工作记忆单页试运行。新版工作台的真实门户、SSO、数据读取与原生性能仍待 Windows 联调。

## 早期支付工作台演练

这是独立的概念验证工程。评审重点是用户如何从一个问题出发，监督多位专家，并决定何时介入。首期不固定产品首页。助理、运行中心、专家讨论共用一份 ST-482 运行数据，看板的 PG-108 卡片展示关联进度，门户和其他模块使用本地样例。没有导入或安装参考产品，也没有更改上游 DSH。

- [Windows 选型与落地差距](docs/Windows选型与落地差距.md) 区分此处的演练包和另一台 Windows 机的现有原生宿主。
- [原生宿主交接](native-host/README.md) 包含可见标签控制模块、随包运行时校验和五项隔离测试。
- [WeLink 跨端决策](docs/WeLink跨端决策.md) 说明定向卡片、责任人、复验和回调处理。
- [低成本开发与 Windows 迁移](docs/低成本开发与Windows迁移.md) 包含单条命令打包、目标机自检和会话介入的适配入口。
- [系统工程方案](docs/PaymentGo-SE.md) 说明产品选择、部署、接口、数据模型、验收和已知限制。
- [交互和集成详规](docs/工作台交互与集成详规.md) 展开原生宿主、Bot、鸿蒙设备、命令行工具及案例库的目标设计。文中的业务命令是设计示例。
- [设计走查与试用记录表](docs/设计走查.md) 记录参考、迭代与试用方法。
- [验证说明](docs/验证说明.md) 区分已跑通的路径和目标环境待验项。

## 支付 BU 与业务选择

顶栏可选择服务分发、公共、钱包、风控、支付业务。每个成员默认从支付业务开始。桌面和窄屏可使用相同入口，方向键切换焦点、Enter 选择、Esc 关闭。切换后保留当前模块。个人会话、看板、Bot 样例、门户入口和浏览器清单按成员与业务区分，专家树追问及未发出的输入只在当前标签页中恢复。

不同业务用各自的专家树和案例核对同一条跨业务演示需求 ST-482。运行中心沿用统一的示例流程，当前业务在 URL 中用 bu 标识。页面切换会重新载入当前模块，未保存的 Issue 表单会在切换前提示。首次打开旧数据时，支付业务使用原始存储键。

服务版请求的业务值为 distribution、common、wallet、risk、payment，默认 payment。服务的原状态文件保存支付业务与公共成员目录，另外四个业务在同目录使用附加业务标识的独立状态文件。每个业务拥有独立的运行序列、请求去重范围与事件流。请把业务标识与运行号一起作为查找条件。演练名单共用，五个选项均开放给演练成员，本功能没有实施企业组织授权。正式系统需在服务端校验成员的可用业务范围。

## 团队成员与模拟登录

演练使用八个虚构成员。产品林芮、SE 高远、端侧开发李沐、云侧开发顾川用于跨端协同。宋宁为管理员，可以邀请、停用成员以及复核投递。沈越为测试执行成员，赵晴初始待邀请。许舟为观察员，只能浏览运行和已共享的讨论。演练不读取公司账号或密码，也不会调用 Windows Hello 或真的发送邀请。

桌面版与 Linux 版使用回环服务做运行权限检查。选择虚构成员等价于假设其身份验证已经成功。客户端岗位选择不会改变团队角色。管理员可撤回待接受邀请、停用已加入成员，停用会终止该成员的服务端会话。私聊备注和工作台使用按演练成员区分的浏览器存储键，这只是页面层面的分开显示，同一台设备上的数据没有加密。

每个浏览器配置文件同一时刻使用一个服务版身份。跨用户同时体验需使用独立的浏览器配置文件。单个离线 HTML 标签里可以顺序切换账号。原型升级前的未分配本地演练数据不自动归入任何个人空间。独立团队身份只代表本产品的成员资格，不等于已核验在职状态。

## 启动

发行目录里的 PaymentGo.html 可独立打开，推荐近期的 Edge 或 Chrome。它不加载外部资源。业务数据均为虚构内容。只输入样例数据。

Mac 或 Linux 可从源码启动，Go 1.24 及以上，无第三方 Go 依赖。使用独立的可写状态路径。不要用两个服务进程同时写同一文件。

```sh
go run . -serve -port 48628 -state ./local-review.json
```

在同一台机器打开 http://127.0.0.1:48628/ 。服务仅监听 IPv4 回环地址。静态资源由 Go 嵌入程序，修改页面后重新构建或重启源码进程。使用 Ctrl+C 停止。已发布的 Server 目录下包含 x86_64 及 aarch64 对应的静态 Linux 二进制，例如以下命令。

```sh
./paymentgo-linux-amd64 -serve -state ./review-run.json
```

本机演练服务未实现真实身份认证、租户隔离、加密存储或集群一致性。不要将端口公开、反向代理给团队或用于生产。HTML 的“服务器 DSH”与“模拟关机”为体验流程。只有运行中心对应的联调程序实际在本机工作。后台推进按约 4 秒一次的服务时钟执行，不是生产日报定时器。

## 运行和存储

| 范围 | 保存位置 | 说明 |
| --- | --- | --- |
| 工作台配置、Issue、演练会话、Bot 管理示例 | 浏览器本地存储 pg-desk-v2 分成员前缀 | 浏览器禁用存储时仅保留在当前页面。自定义门户只在当前页有效。 |
| 离线运行记录 | 标签页会话存储 pg-team-lab-v2 | 同一标签刷新可恢复，关闭后不保证保留。 |
| 单独问答的个人备注 | 当前标签的会话存储 pg-personal-v2 分成员前缀 | 不提交到联调服务。用户主动填写的共享背景会进入群聊与导出文件。 |
| 服务版运行快照 | 指定的 -state 文件，默认系统用户配置目录下 PaymentGoReview/runs.json | 未加密。单实例顺序执行，保留至多 100 次运行，达到上限后可用新状态文件。 |
| 演练观察窗 | 服务版首页加 #observe | 认证角色与观察窗不同。观察窗限制界面，观察员角色的运行写入还会被服务拒绝。 |

关闭运行所在的标签不会撤销已受理的指令。若写入失败，界面不能宣称执行成功。文件破损或版本未知时保留旧文件，检查原因后再恢复副本。可通过新的 -state 文件和不同端口开始完全独立的演练。

## 协同决策

选择「协同决策 → 用样例发起决策」。产品先定验收口径，SE 按需分派端侧和云侧修复，两个回执齐备后测试复验。员工助手卡片和手机详情页均模拟，不向公司员工发消息。点击角色切换后仍需选择模拟登录。演练只使用本机协调服务，正式部署方式与接口见上方交接资料。

## 端侧大脑

选择「端侧大脑 → 演练自动暂停」，或在运行中心启动任务后进入端侧大脑，明确开启托管。关闭托管会恢复启动时设置的推进节奏，手动暂停则阻止后续推进。自动检测基于固定样例规则，疑似重复发券时等待人工判断，重复上报时插入一次额外核验。撤回只影响尚未执行的动作。排队、复核、暂停和恢复均可在运行轨迹核对。补充说明会出现在本次共享轨迹中，请只使用虚构文字。

完成报告后点击「仅存草稿 → 提炼到本机」，选择后续优先核验的内容。个人方法按成员和业务保存在 pg-personal-methods-v1 浏览器存储中。使用「同步到团队」提交受控案例字段，团队版本由管理员复核。再次提炼同场景可以更新本机版本。停用已发布方法会阻止后续推荐，并在执行前检查排队的旧版引导。团队同步使用本机 Go 服务模拟，HTML 版只在当前标签页演练，不会访问真实服务器。

演练会话以运行号和版本确定目标。它不能直接控制真实 DSH Session，不会发送模型请求。服务版调度由本机进程负责，PC 关机后不会在远端自动运行。目标架构与实际范围见系统工程方案第 23 至 25 页。

## 浏览器数据导入

从门户库打开「从浏览器导入」。选择 Chrome 或 Edge 的虚构配置后，可演练分类选择、来源占用提示、取消、完成和重复导入。不会枚举真实用户资料或关闭浏览器。密码与 Cookie 开关仅展示交互，结果明确标为未迁移，本地文件模式会禁用二者。

「浏览器资料」提供搜索、重开、移除和分类清空。记录按成员和业务存放在本标签页的 pg-browser-list-v1 会话存储。扩展只保留名称和版本。重复网址保留已有记录。若打开时已经有同一网址的入口，则使用既有门户。历史清单和已有门户独立管理。

「本地清单文件（JSON）」可下载并回读专用格式示例。只接受 visits（title、url、ISO 访问时间 visitedAt）及 extensions（name、version）两种字段。上限 1 MB、500 条访问记录、100 项扩展名称。只导入预览时手动勾选的行，不能直接读取浏览器的个人配置文件。

通过左下角「书签与网址」选择演示数据、Chrome 或 Edge 导出的 Netscape HTML 书签、逐行粘贴的普通 HTTP(S) 地址均可预览。手动选取的文件和文本默认不勾选。可用 [本地样例](tests/示例书签.html) 验证三个有效入口、一个重复和一个跳过项。

导入器只按文本读取书签链接，不将书签 HTML 插入页面，不读取浏览器配置或密码，不加载网站。单个文件上限 8 MB，最多预览 200 项，每个成员当前最多保留 48 项有效导入入口。带账号、查询参数、片段和非 HTTP(S) 地址会跳过。不会自动识别路径和标题中的业务敏感信息，请只使用获准的演示资料。

默认只在本页保留导入项目。主动选择记住后，在当前成员的 pg-imported-v1 存储项中记录名称、网址、收藏和刷新偏好。浏览器本地存储没有加密，移出门户库后删除对应入口。重新打开已保存的入口需再次确认模拟登录。选中的普通网址只作本机预览，不发往联调服务。

自动刷新只更新当前可见门户的样例状态，每 15 秒一次。手动刷新可随时关闭自动更新后使用。离线、接管、切换页面或模拟授权失效后暂停。重新登录仅为显式演练动作。实际产品应由有权使用的用户在专用门户中完成正常登录，并只使用企业允许的站点授权和数据接口。

## Windows

开发人员从本目录执行 `go run ./cmd/winpack` 即可生成 dist/windows 下的两份免安装试点包。只需本机 Go 工具链。分别展开到获准测试环境，先执行 Check.cmd 再运行 PaymentGo.exe。也可以直接用 `PaymentGo.exe -check` 进行基础自检。通过 `-check-report` 指定一个不存在的新文件生成本机报告，便于自动检查。

按 CPU 选择 x64 或 ARM64。Setup 是当前用户安装器，另一个同架构文件可直接启动。两条路径执行同一个 GUI 版本。演练使用独立的 Edge 应用窗口，预期安装 Microsoft Edge。遇到本机策略强制指定用户目录或无法检查该策略时，程序会停止自动打开窗口并保留原策略。不是正式 Tauri 或 WebView2 容器。打包物未签名，尚未在 Windows 上执行。

- 安装目录为 %LOCALAPPDATA%\Programs\PaymentGoReview，快捷方式在当前用户桌面和开始菜单。
- 独立 Edge 目录为 %LOCALAPPDATA%\PaymentGoReview\EdgeProfile，演练快照默认在 %APPDATA%\PaymentGoReview\runs.json。
- 卸载只清理指定程序、授权文件和快捷方式。退出所有窗口、等待约 90 秒后卸载或更新。用户数据继续保留。
- 对应 Mac 版本为 Apple 芯片二进制与启动脚本，未完成公证。单独分发的命令行工具须同附 Licenses。

## 可复现检查

使用本机 Go、Python 3、Node.js 及 Playwright。发布与测试无需模型密钥、企业账户、联网门户或真实设备。首次安装测试工具时按公司允许的方式准备 Chromium。可用 PW_BIN 指向现有 Chromium，NODE_PATH 指向包含 playwright 依赖的目录。

```sh
go test -race -count=1 ./...
go vet ./...
go build -trimpath -o ./paymentgo .
python3 packaging/offline.py ./PaymentGo.html
node tests/review.cjs ./paymentgo ./PaymentGo.html
node tests/touch.cjs ./PaymentGo.html
node tests/members.cjs ./paymentgo ./PaymentGo.html
node tests/portals.cjs ./paymentgo ./PaymentGo.html
node tests/business.cjs ./paymentgo ./PaymentGo.html
node tests/brain.cjs ./paymentgo ./PaymentGo.html
node tests/decisions.cjs ./paymentgo ./PaymentGo.html
node --test native-host/acceptance.test.mjs
```

浏览器测试临时启动服务，默认使用 48692 端口，可用 PG_TEST_PORT 替换，最后自动退出。给测试脚本增加第三个参数可保存场景截图。成员演练测试另用 48697 端口，门户演练使用 48698，业务选择与资料导入使用 48699，端侧大脑测试使用 48701，协同决策使用 48705。录制带中文说明的演示还需要带 libx264 的 FFmpeg 和空闲的 48695 端口。

```sh
node tests/tour.cjs ./paymentgo ./PaymentGo-Tour.mp4
bash packaging/build.sh ../PaymentGo-Review
```

打包脚本适用于 macOS 或 Linux 构建机，需要 Unicode NSIS、Go 与 Python 3。脚本生成 Windows、Linux、Apple 芯片 Mac 版本以及 HTML 和授权文件。将 SE 的 Word、PDF 和视频放在同一发行目录后，运行 `python3 packaging/release.py ../PaymentGo-Review` 将源码、摘要清单和发行物归档，并逐文件核验。

## 代码入口

| 文件 | 责任 |
| --- | --- |
| cmd/winpack 与 preflight.go | 跨平台生成 Windows 免安装包并在目标机自检 |
| brain.go、web/brain.js 与 tests/brain.cjs | 核验插入、自动暂停、个人方法、团队审核与版本复用 |
| decision.go、web/decisions.js 与 tests/decisions.cjs | 决策流转、交互卡片、移动端确认、并行开发与复验 |
| main.go 与 desktop_*.go | 回环 HTTP、静态资源、事件订阅、桌面进程与窗口 |
| identity.go、web/identity.js 与 identity_test.go | 模拟成员入口、邀请、会话、权限、停用和恢复测试 |
| state.go 与 state_test.go | 运行、复核、去重、状态校验、文件保存、并发和重启测试 |
| web/app.js 与 web/app.css | 目标入口、专家讨论、选择性共享、运行中心、搜索、案例库及离线状态机 |
| web/business.js 与 web/profile-import.js | 支付 BU 选择器、业务场景、浏览记录与扩展名称清单 |
| web/browser.js | 本地书签预览、网址筛选、成员入口保存和刷新状态 |
| web/workbench.js 与 web/workbench.css | 看板、标签页、岗位、服务器演示、Bot 管理、会话树与案例回流 |
| tests/review.cjs | 二进制和离线文件的同路径重放 |
| tests/Windows-Smoke.ps1 | 面向 Windows 的本机服务冒烟测试，未在此环境执行 |
| packaging | HTML 合并、NSIS 安装与卸载、跨平台构建及第三方授权 |

脚本化专家只能处理限定样例。用户随意输入的目标不触发任意命令。Go 服务对动作、版本、已采集证据和重复提交实施检查。前端显示的“批准投递”只改变模拟记录，不向任何群或业务系统发送内容。
