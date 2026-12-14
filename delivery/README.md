# PaymentGo 终端云服务协作原型

这是供终端云服务团队做产品评审和 PC 适配的独立原型。界面和流程可离线操作。所有单号、成员、时间、构建、回调和设备结果均为样例。代码未读取公司平台、DSH 数据或用户的浏览器资料。未实现企业身份验证、跨机器持久化、实际消息发送、企业自动调度及发布。

## 服务与需求

打开 [PaymentGo-终端云服务.html](PaymentGo-终端云服务.html)。首次进入沿用「交付概览」、手机预览和原有 13 个模块。顶部「服务」和「需求」可以搜索和切换，左侧的当前模块保持不变。例如在 Story 看板切换到钱包卡包，会直接看到对应的限额 Story。

原通勤卡片 SR-DEMO-217 保留完整演练。其余七条需求用于只读切换和查看关联资料，不沿用原需求的验收记录、导出或决策。离线模式在当前标签页记住选中的服务与需求。协作助手和工具输入按角色、服务和需求隔离，刷新前请保存草稿。

企业入口运行 `node build.mjs` 和 `node memory/server.mjs --workbench`。缺少只读适配器时会显示未接入。详见[首载、门户、只读字段和性能采集](../docs/终端云服务工作台.md)。新模块的本地测试为 `node --test tests/realflow.test.mjs` 和 `node tests/realflow-browser.cjs`。

## 工具选择

从左栏打开「工具选择」，或直接打开 [PaymentGo-工具选择.html](PaymentGo-工具选择.html)。默认任务串联网页、鸿蒙控件和本地报告。取消 MCP 后，设备步骤会改用已配置的命令行。再取消 Harmony Device CLI，该步骤会显示待补能力。也可切换到 Windows 预览已配置 ok-use 的情况。面板不会连接设备、修改权限或启动浏览器。

工作台与 DSH 适配器共用 [工具规则](../web/tool-routing.js)。可见门户标签由原生宿主控制，离线预演不授予任何操作权。见[接入和验证](../native-host/工具选择.md)。

## 对话内交互原型

直接打开 [PaymentGo-交互原型.html](PaymentGo-交互原型.html) 或从交付概览点「试用交互原型」。在消息中尝试「建议 3 分钟」和「刚好到期」，也可点「支付结果」切换到领券场景。选择不同的模拟角色时，草稿和历史原型相互隔离。原型不会确认需求、改动建设计划或更新测试结论。

助手可粘贴或导入 DSH 的完整原型回复和单文件 HTML。离线版仅运行示例和内置控件，输入文字不会调用模型。构建使用仓库同层的 web/ 共享资源，发布后的每个 HTML 可独立打开。完整说明见[对话内原型](../docs/对话内原型.md)，运行浏览器测试用 `node tests/prototype.cjs`。

## 工作记忆和本机保存

打开 `PaymentGo-工作记忆.html` 可演练会议摘录、定向消息、决策与回执。独立 HTML 无法录音。Windows 评审包内置固定 Node，首次需使用者在界面明确开启录音，后续权限有效才随应用自动开始。录音和 WeLink 定向事件是两个独立开关。真实企业连接未接入。详见 [Windows 保存方案](memory/README.md) 和 [OpenAPI](memory/openapi.json)。

## 端侧用例与打点

打开 `PaymentGo-端侧核验.html`，或从用例详情点「核对端侧打点」。内置 4 条用例、10 组可复核样例和 4 套动作模板。先看 TC-41 漏重相抵，再切换合并上报。点开宫格的服务 2 可以定位对应的两条物理记录。TC-42 可复核运维缺参与 H5 的云端证据缺口。TC-31、TC-32 复用原有的刷新和重入编号。

点「预测打点序列」先看预期，再点「仅交换顺序」或「正常顺序」做等量对照。序列复核按需使用 Harmony Device 0.5.0 CLI，兼容 0.4.0 的分支与版本核验、0.2.0 的基础核验与预演。工作台支持分支预估、版本对比和离线报告。单文件 HTML 只展示留存的模拟结果。实际操作设备需另行提供本机配置、预演和确认。详细用法与限制见 [端侧接入说明](端侧接入.md)。

## 测试设计

直接打开 `PaymentGo-测试设计.html`。同一套 19 个用例提供测试方案、53 列中英文 Excel 和评审脑图。按 MGMT、SCHD、ASYNC、API 四个业务分支查看检查点及风险，点开具体用例可对照步骤和预期。端侧 UI 不单设缩写。

独立入口默认采用 3 分钟时限。Excel 与 XMind 是这个快照的固定样例。切换需求后，测试方案和「当前 53 列数据」跟随快照生成。不要把样例文件用于签收另一版本。

在「来源与适配」切换 PRD、平台参考、本地 SDD 归档、Story 和测试设计。五个取数平台与两条文档归档路径分开显示。Git 管理每个仓库的 `.hyper-sdd/{FEATURE_NAME}/plan/design.md` 和测试三件套，无需上传企业数据。

## 云龙 APITest 专项评审

直接打开交接包的 `PaymentGo-云龙APITest.html`。默认反例中，推送与回读吻合，执行任务却跑了参考用例。进入「切换样例」可试验只有执行结果、缺 tcId、复制参考步骤和断言被替换。演练数据与内网无关。两段报告可独立导出。端侧保留三个材料槽位，尚未约定通过规则。

## 离线评审

从交接包直接打开 `PaymentGo-负一屏.html`。不需要安装 Node，不需要账号。推荐用近期 Edge 或 Chrome。左下角的「演练场景」可直接进入任一阶段。右上角「离线演练」打开操作指南。窄屏用左上角菜单。单文件以当前浏览器标签页为单位保存状态，重置前可以导出资料。数据仅供演示，不要填写实际业务信息。

1. 模拟断网 4 分钟，切换「建议 3 分钟」，对比过时估时与刷新提示。
2. 打开 WeLink 预览，同意 3 分钟。先模拟尚未更新，确认没有推进开发。再模拟读到新版 PRD。
3. SE 确认 180 秒方案。进入 Story 看板，选择任一侧开始。端侧选择晚一秒隐藏，云侧提交正常构建。
4. 云龙 APITest 先检查推送与内容，再核对执行结果。可选“结果为 0，实跑参考用例”模拟错跑。点开 TC-20 对照身份、步骤和断言，再选择目标一致的样例。
5. 端侧行为预演可以模拟临界秒偏差。修正 ArkTS 后，云侧两份报告仍有效。勾选端侧材料槽位不会变更通过结论。最终验收保持待确认。
6. 从 PRD 再提一次时限变更，验证旧结果不会抵扣新条件。选择「保留」可试验维持现行规则。

## 单独复核云龙报告

公司 PC 可以用 `evidence.mjs` 的 `assessCloud` 核对归一化样例。将审批过的目标快照、当前构建、回读和实跑证据分别映射后传入。示例中的平台编号、步骤结构与比较符均为演练值，不可直接用于公司查询。目标清单为空、重复或定义不完整时，程序拒绝计算结论。正常返回中的 `contentOK` 与 `outcomeOK` 分别表示内容已核对、云侧可确认通过。服务端仍需独立核验数据来源及业务范围。

```js
import { readFileSync } from "node:fs"
import { assessCloud } from "./evidence.mjs"

const { current } = JSON.parse(readFileSync("./dist/适配样例/clone.json", "utf8"))
const review = assessCloud(current.evidence)
console.log(review.contentOK, review.outcomeOK, review.issue)
```

## 交互模型

| 文件 | 用途 |
| --- | --- |
| `columns.mjs`、`case-design.mjs`、`test-plan.mjs` | 固定表头、层级、编号、步骤与预期校验、测试方案 |
| `sources.mjs` | 五种读取来源、WiseDevOps 基线与独立的 DBOX 归档演练 |
| `harmony.mjs` 与 `hypium_review.py` | 本机插件与已有 Hypium 录制的结束后核验 |
| `tracking.mjs` 与 `harmony-fixtures.mjs` | 打点场景、逐实例明细、演练记录与导出 |
| `model.mjs` | 角色、条件版本、分支依赖、模拟检查、决策前提、事件回放 |
| `cases.mjs` 和 `export.mjs` | 用例详情、端云独立 Story、文档与导出 |
| `scenes.mjs` | 通过命令进入 20 个可重现场景 |
| `evidence.mjs` 与 `report.mjs` | 目标比对、回读与执行判定、报告导出 |
| `adapters.mjs` 和 `ports.d.ts` | 交接简报、只读适配样例与接口提案。公司系统字段须另行映射 |
| `ui/` | 仅依赖模型和图标的页面、弹窗、样式与交互 |
| `demo.mjs` | 只在同一电脑上演练多窗口交接。内存状态，停止即清空 |
| `validation/` | 独立合成回执回归，未接入演练工作台或真实宿主 |
| `vendor/` | Lucide 图标及许可证。构建只嵌入所选图标 |

## 公司 PC 团队复现

在源码文件夹使用 Node 24.22 或以上的本地测试环境运行下列命令。单文件打包和模型用例没有外部依赖。命令仅用于审阅本原型，不启动 DSH。

```sh
node build.mjs
node --test tests/tracking.test.mjs tests/harmony-compat.test.mjs tests/harmony-v04.test.mjs tests/design.test.mjs tests/flow.test.mjs tests/evidence.test.mjs validation/receipts.test.mjs
node demo.mjs
```

终端会列出产品、SE、ArkTS、Java、测试五个地址。用同一电脑的不同窗口分别打开。其他窗口会自动收到进度，旧卡片提交会被拒绝。也可用 `node demo.mjs edge` 从端侧失败开始。端口由系统选择，仅绑定 127.0.0.1。模拟身份可切换，不具备登录或授权能力，不要转发此端口。停止进程后共享记录丢弃。正式 PC 应使用既定的独立运行时，不能要求每位使用者按上述步骤启动演练服务。

可选浏览器回归为 `node tests/browser.cjs`，需要环境中可解析的 Playwright 和 Chromium。可以通过 `PW_BIN` 指定测试浏览器。测试用合成场景覆盖多窗口、手机版式、过期操作、断点恢复与下载。

构建输出在 `dist/`，包含单文件原型、20 组场景 JSON 和一份 53 列结构样例，另有测试方案及端云 Story 明细。交接包中的视频、电子表格与脑图为本轮单独制作的静态样例，不随运行时修改而变化。交接包之外的 PaymentGo 早期演练独立保留，无需迁移历史台账。
