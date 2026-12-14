# PaymentGo Windows 工作台

这是一套供获准测试机使用的评审包。WinForms 常驻一个 WebView2 窗口，页面来自 PaymentGo 自己的构建。业务标签、案例、员工助手和门户以页面内演练呈现。应用不会打开用户的 Edge 或 Chrome，不导入登录数据，不申请麦克风或摄像头权限。

## 同事怎么选

| 目的 | x64 文件 | 启动方式 |
| --- | --- | --- |
| 一键安装本机 DSH 联调环境 | `with-sdk/PaymentGo-DSH-Setup-x64.exe` | 当前用户安装，包含 Node、DSH 和工作台。启动入口与卸载项带独立构建编号 |
| 快速看界面 | `PaymentGo-x64.exe` | 直接运行，不需安装 Node、DSH 或 .NET |
| 固定到桌面 | `PaymentGo-Setup-x64.exe` | 安装到当前用户目录，创建桌面和开始菜单快捷方式，支持“已安装的应用”卸载 |
| 核对 DSH 会话 | `PaymentGo-DSH-x64.zip` | 完整解压到短路径，如 `C:\PG`，运行 `PaymentGo-DSH.exe`；勿单独移动这个 EXE |

ARM 电脑选同名的 ARM64 文件。先看系统设置中的“系统类型”。离线应用和安装版内置同一份工作台，不运行 Node。联调 ZIP 额外含固定的 Node、DSH 及其传递依赖，体积较大。所有版本需要可用的 [Microsoft WebView2 Runtime](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution)。若缺失，请通过企业软件中心或 IT 支持安装或更新运行时。

这些构建未做企业签名。请保留 Windows 提示并遵守公司软件管理流程。正式上架前需用企业签名链签署主程序和安装程序，在目标设备上验证安装、卸载和回滚。签名后重新计算交付哈希。请带上 `NOTICE.txt`、`versions.lock.json`、`build.json`、`SHA256SUMS.txt` 分发。

## DSH 一键安装与回滚

运营和测试同事在获准的测试机上使用 `with-sdk` 版时，直接运行与处理器架构对应的联调安装程序即可。保留同目录的 `NOTICE.txt`、`setup.json`、`SHA256SUMS.txt`。安装程序直接使用已核验的联调 ZIP 内容，不要求另行下载或解压该 ZIP。仍然需要本机已有 WebView2 Runtime。安装程序将展开约 4 万个文件，请预留至少 2 GB 可用空间并等待进度窗口关闭。

每个构建的目录是 `%LOCALAPPDATA%\Programs\PGD\<架构>-<ZIP 摘要前 12 位>`。新构建与旧构建并排保存。开始菜单、桌面和当前用户的卸载项以同样的构建编号区分。同一构建不覆盖已有目录或快捷方式。回滚时先关掉新版窗口，等待所属服务退出，再从开始菜单打开旧编号。工作台的用户数据目录保留，联调会话与本机临时端口会重新创建。

卸载前请关闭目标版本。卸载器校验写入安装程序的摘要和本版文件清单，先检查所有现存受管文件。清单、文件或目录发生异常变更时停止，并在详情中报告路径。新增文件不在清单中，会留在原目录；已被用户改过的快捷方式也会保留。卸载只尝试移除本版空目录，其他版本、浏览器资料和用户额外添加的文档保持原状。若有其他进程仍占用文件，解除占用后重试。不要清空整个 PGD 目录。

按照下文的步骤构建 DSH 联调 ZIP 后，在 `workbench` 目录另行运行下列命令。只要 x64 可省略 `--arch all`。构建额外需要 Go 1.26.12，可通过 `GO` 指定 go 程序位置。服务端文件和 Node 均沿用原 ZIP。安装程序脚本仅向 `windows/dist/with-sdk` 写入独立产物，不改动原有离线版和 ZIP。

```sh
python3 windows/sdk_setup.py --arch all
python3 windows/sdk_setup.py --arch all --verify-only
```

构建在主机临时目录用实际 ZIP 跑一轮解包、哈希比对、保留额外用户文件和卸载检查。另有重复安装拒绝、旧版本保留、清单篡改、目录重定向和失败回退用例。独立校验用 7-Zip 解开 NSIS 安装程序，对照原 ZIP 的 SHA-256、已编译校验器、Node 架构、工作台 HTML、每个打包文件和版本元数据。校验无需运行 Windows 程序，也不安装本机服务。企业验收还应覆盖 Windows 的快捷方式、实际 WebView2 首次启动、安装与卸载、正在运行时关闭、旧版回滚和签名。实际签名须在生成最终交付清单前完成。

## 隔离与数据

- 离线模式从程序内存返回唯一的 HTML，固定虚拟来源为 `https://workbench.paymentgo.invalid/`。本地存储可跨次打开保留。便携版与当前用户安装版共用离线演练数据。
- 联调模式只启动安装目录里的 `node\node.exe`，以 `workbench` 为工作目录运行 `server.mjs --stdio`。启动只接受这个子进程返回的本机临时端口。就绪前不加载页面，不读取公司模型配置或个人 DSH 配置。返回地址非法、启动超时或服务退出时停止使用该视图。
- 页面只允许访问该模式的当前来源，不允许新开外部窗口、嵌套页面或外部 URI 跳转。WebView2 独立数据目录为 `%LOCALAPPDATA%\PaymentGoWorkbench\Offline\WebView2` 和 `%LOCALAPPDATA%\PaymentGoWorkbench\SdkPreview\WebView2`。若企业策略强制使用其他路径，应用停止加载。应用卸载保留演练资料。
- 联调服务使用每次启动分配的端口。浏览器存储按来源划分，重启后可能变更。DSH 通过 `sdk-minimal` 在独立临时目录运行，对话使用本地脚本模型与隔离的只读工具。负一屏入口读取随包脱敏布局，不会实时访问设备。关闭窗口先通知服务退出，若退出未完整确认会提示检查。Windows Job Object 负责在宿主退出时回收所属进程。详细限制见 [DSH 适配说明](../host/README.md)。
- 静态 HTML、离线版和联调版均不提供企业身份隔离。请仅使用合成数据。原生真实门户的独立视图、可见标签控制权和暂停验证仍需公司适配，见 [Windows 宿主验收](../../native-host/README.md)。

## 测试机验收

1. 先核对交付包的 SHA-256。验证过的哈希清单应通过独立可信的分发渠道取得。PowerShell 可用 `Get-FileHash .\PaymentGo-x64.exe -Algorithm SHA256`。
2. 在非管理员账号上启动便携 EXE。验证模拟登录、需求切换、当前工作区的最后一个标签关闭、门户暂停与接管。观察日常浏览器是否保持原状。重复启动、拖放窗口、切换显示器和 125% / 150% 缩放，记录冷启动、切换时间和峰值工作集。
3. 关闭便携版后安装，确认桌面及开始菜单入口。验证重新安装、运行时缺失提示、关闭后卸载及上个版本重新安装。安装程序在当前用户安装目录写入文件，创建快捷方式，在当前用户注册表登记卸载入口。应用在自身数据路径和 .NET 的正常临时展开目录写入运行数据。安装程序不改变系统 PATH 或 DSH 版本。
4. 对联调包执行 `.\Check.cmd`。看到 PASS 且进程返回 0 表示随包服务接受了两个工作区的三轮合成对话、拒绝映射冲突并正常退出。此脚本不启动图形窗口。该脚本还核对 `pg_tablet_layout` 观察的八个服务位、未核实入库和未自动签收。再单独运行 `PaymentGo-DSH.exe`，确认工作台实际收到对应会话的运行回执，退出后没有残留本次启动的服务和 DSH 进程。测试请记录机器架构与操作系统、WebView2 版本和交付包哈希。

5. 对联调包执行 `.\Check-Team.cmd`，在独立团队进程演练 PC 离线、模拟收件人确认、负责人发布和日报重跑。预期 `pcOnline=false`、`revision=2`、`ack=confirmed`、`externalMessages=0`。只对合成输入运行，结果不会自动写入工作台。
6. 如已准备获准的平板测试环境，可用 [单帧读取步骤](../tablet/README.md)独立核对负一屏布局。应用不会主动接管设备，设备观察也不会自动变为测试通过凭证。

## 复现构建

在仓库的 `workbench` 目录执行。需要 Python 3.9+、.NET SDK 10.0.405、NSIS 3.13、7-Zip 和前端构建工具。联调包构建使用 Node 24.24.0、npm 11 和 curl。首次构建要从 NuGet、Node 官网和 npm 注册表恢复公开依赖。构建机和最终用户的安装条件不同。

```sh
npm ci --no-audit --no-fund
node build.mjs
python3 windows/build.py --with-sdk
python3 windows/verify.py
```

只构建离线评审包可省略 `--with-sdk`，只构建一个架构可加 `--arch x64` 或 `--arch arm64`。使用 `--cache` 指向自有临时缓存可以复用已核对的包。默认输出在 `windows/dist`，请只交付本次 `SHA256SUMS.txt` 中登记的文件。可以通过进程环境变量 `DOTNET`、`MAKENSIS`、`SEVENZIP`、`NPM` 指定构建工具的绝对路径。需要固定构建用的 Node 时，设置 `PG_BUILD_NODE`，此时 `NPM` 应指向 `npm-cli.js`。

构建使用 [微软自包含单文件发布](https://learn.microsoft.com/dotnet/core/deploying/single-file/overview)，独立核对 NuGet 签名、锁定版本、Windows PE 架构、被打包的程序集、WebView2Loader 文件和 HTML 原文，解开 NSIS 再比较主程序。安装器引导程序为 NSIS Unicode x86，内部应用按 x64 与 ARM64 分别构建。联调归档验证每个文件的 SHA-256 及 Windows 原生依赖，随包的 `workbench/package-lock.json` 记录 npm 来源与完整性。Node 24.24.0 的归档和 node.exe 摘要取自[官方发布清单](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt)，本版锁定前使用 [Node 发布公钥](https://github.com/nodejs/release-keys) 验证了清单签名。更新版本需要重新验证来源，并同步修改版本锁定文件、WebView2 加载器哈希及运行测试。

本目录的构建与静态校验不会执行 Windows 程序。macOS 上复核合成会话的结果也不能替代真实 Windows 图形、安装和性能验收。
