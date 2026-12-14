# PaymentGo 对接现有 Windows 原生宿主

适用范围为已有 Windows 原生工作台和随包 Node Host。先接已有视图和现有运行时，保留其 UI 框架、进程模型和目录约定。这里是一个无第三方依赖的接口样例与测试，不是另一个 Windows 浏览器壳。开发机只需用已批准的 Node 从本目录运行测试。

```sh
node --test acceptance.test.mjs prototype-reply.test.mjs
```

## 按任务推荐工具

[工具选择与 DSH 接入](工具选择.md) 说明共享规则、项目作用域、当前标签的只读交接和故障回退。新增测试可在本目录运行 `node --test tool-policy.test.mjs tool-routing.test.mjs`。

## 现场先定位五处代码

| 现有宿主位置 | 需要接出的信息 | 完成标准 |
| --- | --- | --- |
| 原生标签创建、导航和销毁 | 稳定的窗口、标签、原生视图、文档代次及当前可见状态 | 同网址的两个标签也能区分。切换页面、跨域重定向、文档重建和关闭后旧绑定失效。 |
| 用户可见的工具栏 | 当前 URL、运行归属、动作、暂停、接管、明确交还 | 入口由原生层控制，网页不能伪装为接管按钮。页面操作不能遮挡接管入口。 |
| Host 向页面提交动作的末端 | 队列取消、代次核对、受管只读动作 | 从 DSH 发起的每个动作在真正提交时仍指向用户面前的同一原生视图。 |
| DSH profile 与随包 Node 启动点 | 固定可执行路径、版本目录、启动参数、插件清单 | 不探测或改写系统 PATH。先在副本验证 DSH 和插件的兼容，再在隔离环境启动。 |
| 日志、证据与失败恢复 | 任务和步骤编号、动作类型、时间、文档代次、结果、失败原因和经批准的证据引用 | 可按一次运行复盘。普通日志不保存完整网址参数、账号、浏览器资料、原始页面或模型私有推理。 |

## 同标签控制模块

`visible-tab.mjs` 导出的 `createVisibleTabGate(host, identity)` 只消费现有宿主的能力。每次绑定包含 businessId、memberId、sessionId、windowId、tabId、viewId、documentId 七个非空标识。标识来自宿主，不能由模型任意填入。不要根据标题、URL 或当前最后聚焦窗口重新猜测操作目标。

| 宿主方法 | 约束 |
| --- | --- |
| currentView(binding) | 同步返回原生视图实际绑定的七项标识及 visible、foreground。若不可见或不存在，返回空。 |
| grantFromUI(binding, generation) | 只在用户明确开始或交还操作后，由原生 UI 同步建立这一代的操作权限。成功返回 true。 |
| blockNow(binding, generation) | 同步关闭此前代次的所有输入派发和延迟队列，成功返回 true。不得等待网络、模型、IPC 往返或工具自然结束才解除本地控制。 |
| dispatchRead(job) | 只处理约定的 readStory、readStatus、readEvidence。每次异步等待后和每次底层派发前调用 job.assertVisible()，处理 job.signal，并在原生线程校验同一组标识和代次。 |

开始时控制权属于人。用户主动交还后才能调用 read。pause 暂停新动作，takeOver 立即撤销自动化，invalidate 用于换页、身份变更和关闭。旧动作尚未结算时不可重新授权。若宿主未能确认停止，状态为 unconfirmed，界面必须提示停止未确认，禁止自动重启。已提交的外部操作不能承诺被撤销，须单独查证。

跨进程时必须在原生工作台内同步切断输入，随后通知 Node 与 DSH。此模块的代次和取消信号只能辅助拒收迟到结果。单靠 JavaScript 包装函数无法约束绕开该模块的输入。原生端必须把所有 Agent 操作收敛到同一个派发入口，不能给自动化保留绕行路径。

history() 返回最近 200 个内存事件，供对接调试使用。正式失败现场要接现有宿主的脱敏审计存储，保留动作编号、用户接管时间、最后可确认结果和证据引用。用户可见的完整 URL 留在当前原生窗口，证据采集应遵循公司授权范围。

## 把已完成的 DSH 原型回复送到当前对话

[prototype-reply.mjs](prototype-reply.mjs) 是可选的宿主适配模块。公司现有客户端负责订阅 DSH，交付 HTML 保留离线演示与手动导入。此模块不会主动读取会话、调用模型、发送消息或取得页面控制权。公司 Windows 宿主尚未联调。

在 PaymentGo 的受信视图中，等原型区已挂载并可见后捕获一次接收器。协作助手容器为 `#helper-prototype`，SuperAgent 容器为 `#prototype-chat`。以下示例展示同进程调用，`host` 和 `identity` 沿用上方七项绑定与 `currentView`。

```js
import { createPrototypeReply } from "./prototype-reply.mjs";

function attachPrototype(host, identity, container, afterSeq) {
  const receive = window.PaymentGoPrototype.receiver(container);
  if (!receive) return null;
  return createPrototypeReply(host, identity, receive, { afterSeq });
}
```

1. 第一次绑定用宿主已确认的当前会话末尾序号作为 `afterSeq`，空会话用 `-1`。已有 SDK 收到 `session.event` 时调用 `relay.push(notification.params)`。使用其他事件源时，宿主从受信订阅取得 `sessionId`，传入 `{ sessionId, event }`。只用解码后的持久事件，保留连续的 `seq`、`type`、`data` 和原有 `surfaceOp`。不要传流式分片、历史整页或自行补造序号。
2. 适配器从 `turn/start` 起跟随完整步骤。只有最后一步的 `assistant/message` 已追加、步骤已结束且 `turn/end` 原因为 `completed` 才处理。仅拼接可见 `text`，排除推理和工具调用。只有含完整、非空的 `prototype` 或 `dsh-prototype` 顶层代码块的回复才交给页面。页面负责解析与预览。
3. `push` 仅在接收器同步确认时返回 `true`。重复序号忽略，跳号丢弃当前轮。断线重连沿用同一实例，或按会话与身份保存 `relay.cursor()` 后重建，重建后从下一次完整开轮开始。游标只表示已消费的事件，不表示页面已呈现。
4. 切换身份、会话、窗口、标签或文档时调用 `relay.invalidate()` 并取消原订阅。任一绑定项不符、失去可见前台或查询异常会终止该实例。离开原型页或切换角色后，旧接收器返回 `false`。不把旧回复改投新窗口。跨进程时，宿主须在最后一次投递前再次核对视图及代次，只向捕获的受信接收器传入合格正文，原始事件与推理块留在宿主侧。调用异常由现有订阅方捕获并按本地策略报告，不记录正文。

## 私有运行时清单

`runtime-lock.mjs` 面向已完成打包的发行暂存目录。只读取计划中明确列出的文件。为每个架构维护独立计划。以下为字段示例，路径与版本均为占位，需要替换为现有宿主实际打包路径和固定版本。不能把本机用户数据目录、凭据文件或真实个人浏览器配置纳入发行计划。

```json
{
  "arch": "x64",
  "artifacts": [
    {"kind":"host","name":"desktop","version":"1.0.0","path":"host.exe"},
    {"kind":"node","name":"node","version":"24.12.0","path":"runtime/node.exe"},
    {"kind":"dsh","name":"dsh","version":"0.3.0","path":"runtime/dsh.bundle"},
    {"kind":"profile","name":"paymentgo","version":"1.0.0","path":"profiles/paymentgo.yml"},
    {"kind":"plugin","name":"approved-plugins","version":"1.0.0","path":"runtime/plugins.bundle"}
  ]
}
```

```sh
node runtime-lock.mjs record ./staging ./release-plan.json ./release-lock.json
node runtime-lock.mjs verify ./staging ./release-lock.json
```

record 创建新清单，不覆盖已有文件。verify 对照可信发布清单逐文件核验 SHA-256 和字节数，文件缺失或改变则失败。版本与架构是构建系统提供的声明，本工具不运行目标文件，也不替构建系统判断平台、真实版本和漏列文件。依赖若以目录展开，须由构建系统先生成覆盖全部交付文件的清单或封装成独立发行包。清单和安装器须按企业链路签名验证。需在可信安装器或受管引导程序中先验证运行时，再启动目标 Node，不能让待验证文件自证可信。

## 在 Windows 机上执行的首轮验收

1. 用现有允许的免安装版打开一个只读门户和两个同网址标签，分别处于不同页面。保留日常 Edge 或 Chrome 窗口不变。
2. 为一个可见标签绑定一个测试会话。屏幕展示所在业务、URL、操作人、目标和当前动作。状态变化必须出现在被绑定的那一页。
3. 在派发前、请求中、已返回但尚未呈现三个时点分别点暂停与接管。检查原生动作序列。接管确认后自动输入次数必须为零，旧回执不得改回界面或改变焦点。
4. 手工编辑页面，切换标签、重载、关闭并重建。只在用户明确交还且重新核验文档代次后允许继续。连接断开时控制权依旧属于用户。
5. 重启宿主，确认事件只投递一次。保留已授权的脱敏失败现场。在隔离副本中验证错误哈希被拒绝、旧配置可按预案恢复。
6. 带回宿主技术栈、接口签名、测试版本清单、操作计数和通过或失败记录即可。无需发送公司门户地址、凭据、员工标识和实际业务数据。
