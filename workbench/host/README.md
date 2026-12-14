# 在独立工作台验证 DSH

`sdk.mjs` 由 PaymentGo 宿主进程加载。它通过 `@deepseek-ai/dsh-sdk-client` 启动同版本的 `dsh --profile sdk-minimal`，使用标准输入输出传输 JSON-RPC。页面不依赖 DSH 的 Web 客户端、会话列表或私有路由。

**演练范围。** DSH 实际完成入队、会话、工具调用与返回、历史保存和工作区切换后的会话恢复。`rehearsal.mjs` 是本机脚本化测试模型，使用预设规则决定如何请求工具。执行结果由 DSH 交给模型，模型再生成答复。演练关闭内置模型适配、凭据插件、遥测、文件和终端工具。演练使用合成业务样本和已随包保存的脱敏平板布局快照。运行时不读取个人 DSH 配置或历史，不连接企业网关、真实设备、真实发券账户，也不调用在线模型。请只使用合成输入。

## 复测

从 `workbench` 目录运行。前端单文件不需要安装 SDK。SDK 验证使用 Node 24.24.0，实测组合包括 npm 的 0.3.0-rc.2 和已构建的 0.2.2-alpha.2 源码。SDK、CLI、模型和工具接口版本须一致。已测平台为 macOS arm64，Windows 仍需在获准的测试机复验。

Windows Git Bash 和 macOS 可在独立临时目录安装测试依赖。若已有固定版本的运行包，直接将 `PAYMENTGO_DSH_SDK` 设为其中 SDK 的 `lib/index.js` 绝对路径，跳过安装步骤。无需修改 PATH 或安装全局命令。

```sh
export PG_SDK_HOME="$(node -p "require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'pg-sdk-check-'))")"
npm install --prefix "$PG_SDK_HOME" --ignore-scripts --no-audit --no-fund --save-exact @deepseek-ai/dsh-sdk-client@0.3.0-rc.2
export PAYMENTGO_DSH_SDK="$(node -p "require.resolve('@deepseek-ai/dsh-sdk-client',{paths:[process.env.PG_SDK_HOME]})")"
node --test host/sdk.test.mjs tests/sdk-tools.test.mjs tests/hiboard-sdk.test.mjs
```

测试要求显式设置 `PAYMENTGO_DSH_SDK` 才会拉起真实子进程。使用 0.3.0-rc.2 验证时，检查报告应为十项通过、零跳过。测试会核对两个工作区各自会话文件中的工作目录、合成输入和已完成轮次，并强制只保留一个运行进程来验证切换恢复。个人会话文件不参与检查。平板布局工具仅在 0.3.0-rc.2 上完成 SDK 验证。测试依赖保留在 `PG_SDK_HOME`，可供预览复用。

`tests/sdk-tools.test.mjs` 从测试创建的临时会话文件中读取已完成的合成轮次，按真实的 `seq` 和 `time` 逐项核对界面轨迹与 DSH 事件。它还比对工具名、参数、结果、`callId`、调用耗时和失败标记。共核对五轮十次调用，其中一次预期失败。测试脚本退出前删除临时日志。正常运行仅从 SDK 接收通知，无需扫描日志目录。

`tests/hiboard-sdk.test.mjs` 先检验工作区路由及快照字段的计算，然后在三个隔离工作区执行五轮真实 DSH 调用，核对十组调用与结果，包含一次预期缺数失败和同一会话的恢复。它只读取随包记录和本次运行的 SDK 通知。

## 宿主调用

```js
import { createDshDriver } from "./host/sdk.mjs";

const driver = await createDshDriver();
try {
  const receipt = await driver.run({
    workspaceId: "ws-pg-242-lead-main",
    sessionId: "session-pg-242",
    requestId: "req-demo-1",
    text: "PG-242 弱网领券后出现了两次请求，请核对发券流水和成功事件。",
    onEvent: ({ type, seq }) => console.log(type, seq),
    onTrace: (row) => {
      if (row.tool) console.log(row.seq, row.type, row.tool, row.callId, row.input ?? row.output);
    },
  });
  console.log(driver.version, receipt.text);
} finally {
  await driver.close();
}
```

## 会话轨迹和工具

传入同步的 `onTrace` 时，模型按工作区编号选择工具。省略这个参数时仍使用固定回复，不发出任何工具调用。在演练界面使用同一需求继续对话即可尝试以下分支。每次修改输入都需要新建 `requestId`。

| 工作区与提问 | 工具实际计算 | 可见结果 |
| --- | --- | --- |
| PG-242，核对领券流水 | 两次请求引用同一笔发券流水，对应两条成功事件 | 识别重复上报 |
| PG-242，包含“反例” | 两次请求分别引用两笔流水 | 识别重复发券 |
| PG-233、PG-222、PG-194 | 根据平板布局快照核对快捷入口、服务区行列、两个入口的落地布局及滚动前后的位置 | 6 份快照中有 5 份内容截断，打点及验收均未确认 |
| 其他有样本的工作区，如 PG-248 | 比对已提交和预期提交的证据数量 | 样本有 4 项，缺 1 项 |
| 输入包含“模拟失败” | 第二项工具在执行时报告样本不可用 | 真实的失败回执，`ok=false`、`code=SAMPLE_UNAVAILABLE` |

脚本先发出 `pg_requirement`，取回当前需求随包提供的样例，校对编号后，再发出 `pg_coupon_check`、`pg_coverage_check` 或 `pg_tablet_layout`。四项工具通过 `ctx.tools.register` 注册，均为纯函数。没有样本的自建需求会明确报告缺少证据。需求样本取自 `logic/domain.mjs`、`logic/fixtures.mjs` 和 `logic/hiboard.mjs`，不会跟随浏览器里尚未同步的修改而变化。输入中提到别的需求编号也不会切换工作区。

一次正常工具演练共三步，界面收到 16 条公开记录，包括入队、轮次起止，每步的起止和助手消息，以及两组可按 `callId` 配对的 `tool/call` 和 `tool/result`。每项都有 `workspaceId`、`sessionId`、`requestId`、`seq`、`type`、`at`、`summary`。其中 `at` 为 DSH 记录的毫秒时间戳，`durationMs` 来自调用到结果两条记录的时间差。没有原始提问、内部思考或完整的模型输入输出。工具收到的参数仅含需求编号和限定场景名。

请分别检查工具是否运行成功、样本的业务结论和会话是否已结束。工具报错后，助手仍可返回缺少证据的提示，此时 `turn/end.ok` 可以为真。即使工具本身成功，样本也可能提示重复发券。任何演练结果都不能作为实际验收凭据。

## 平板布局工具的证据范围

`pg_tablet_layout` 仅在 PG-233（游戏推荐）、PG-222（元服务）及 PG-194（内容分发）工作区使用。输入只有需求号和预设场景，无设备参数、文件路径或命令。唯一布局输入是随包 `tablet/geometry.json`。工具根据“服务 · 更多”和“返回顶部后选择元服务”两份独立操作记录定位快照，比较屏幕类型、横幅与分类区域位置及操作列数。只有落地页快照时无法确认此前选择过哪个入口。

当前记录包含 4 个快捷入口、2 行 4 列共 8 个服务位，两个入口所见的服务市场布局一致，操作区有 2 列。滑动前后标题顶部纵坐标从 920 变为 340 像素，`headerDelta` 为 −580。6 份快照中 5 份存在截断，未出现的内容应保留为未知。`sameMarket` 仅表明被比较的布局特征一致，无法确认同一页面实例、目标游戏或元服务成功打开，也无法确认实际曝光和运营上报。工具强制保留 `telemetry=UNVERIFIED` 和 `accepted=false`。缺少独立入口记录或快照自带未经核实的验收结论时，工具中止并报告样本不可用。

## 接入和资源回收

- 宿主创建一次 driver，结束预览时调用 `close()`。创建时只加载 SDK 并准备临时根目录，收到首条有效输入后才为所属工作区创建运行时。模块路径、临时根目录和并发上限只能由宿主配置。浏览器不能指定文件位置。
- 工作区 ID 最长 64 字符，会话和请求 ID 最长 128 字符。首字符使用英文字母或数字，其余可以包含下划线和连字符。禁止会话 ID 使用 Windows 设备保留名。单次消息上限 16,384 个 UTF-16 代码单元。输入按 JSON 编码为工作区、请求编号和正文，避免正文开头的斜杠被解释为客户端指令。正式宿主应先鉴权，再从受信的需求映射得到这些标识。
- 同一会话只能绑定一个工作区。每个工作区使用独立随机目录、工作目录、HOME、DSH_HOME 和子进程。发送前校验 SDK 实际工作目录。工作区内串行，跨工作区可并行，默认最多四个运行进程。`maxActive` 可设为 1 至 32。容量满时等待空闲进程退出，重访旧工作区时调用 `resumeSession`，恢复失败即中止。目录分离不提供系统账户级隔离。
- `requestId` 在当前 driver 有效期内唯一。同请求、同输入、同演练模式复用第一次结果，只向首次调用的监听器发送事件。相同 ID 携带不同输入或切换演练模式时拒绝。`onEvent` 是同步观察函数，仅收到 `workspaceId`、`sessionId`、`requestId`、`type`、`seq`。过滤后序号可以不连续。
- `onEvent` 依次可见 `agent/inbox/spliced`、`turn/start`、`assistant/message`、`turn/end`。最终以 `run` 成功返回的 `{workspaceId, sessionId, text}` 为准。入队和结束通知均不能单独视作业务完成。45 秒未取得结果或遇到回执异常时阻断所属工作区，宿主应报告结果待核对，禁止无条件重发。对页面只展示业务提示，保留底层异常供受控诊断。
- `close()` 拒收新请求、等待在途请求结束、回收子进程并清理演练目录。异常强制退出可能留下临时文件。重启整个预览不继承上一轮会话和请求去重表。企业落地需另行接入身份和工作区授权、持久化映射、受管模型、审计与留存策略。

Windows 运行包需携带 `host/sdk.mjs`、`host/rehearsal.mjs`、`host/rehearsal.cordis.patch.yml`、`host/trace-tools.mjs`、`tablet/geometry.json` 以及原有的业务数据模块。工具使用对应版本 `sdk-minimal` 安装树中的 `@deepseek-ai/dsh-tools`，版本不一致会拒绝加载。
