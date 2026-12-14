# 服务器 Bot 与团队案例演练

用独立 Node 进程复现一条链路。Bot 在指定工作区完成试跑，模拟员工助手接收人确认后发布。随后 PC 离线，服务器到点运行，投递故障时保存消息，渠道恢复后补发，员工从卡片追问。方法经过独立复核后，本机可以按 Issue 重新核验。

**全程离线。** 进程仅使用标准输入输出、临时 SQLite 文件和本地模拟投递目录。无监听端口、无常驻服务、无真实消息、无设备读取。模拟时钟从北京时间 2026 年 12 月 15 日 08:55 开始。脚本中的命令和身份仅用于虚构数据。独立 HTML 与这里各自保存演练状态，工作台未连接企业服务器。

## 直接运行

在工作台 `workbench` 目录运行。默认用 Node 自带模块，已在 macOS arm64、Node 24.24.0 验证。EulerOS 和 Windows 需分别验证可用 Node、内置 `node:sqlite`、文件权限和硬链接支持。

```sh
node team/demo.mjs
node team/revise-demo.mjs
node --test team/runtime.test.mjs
```

`demo.mjs` 启动多个独立进程，跑完七步后清理自己的临时目录。可看到 2 次运行、3 份投递文件、0 条外部消息。测试包含 21 项，未提供 SDK 时仅跳过真实 DSH 一项。

需要验证 DSH 时，按[隔离 SDK 的复测说明](../host/README.md)设置 `PAYMENTGO_DSH_SDK`，再执行下列命令。

```sh
node team/demo.mjs --dsh
node team/revise-demo.mjs --dsh
node --test team/runtime.test.mjs
```

带 `--dsh` 的服务器任务用 `sdk-minimal` 创建独立 DSH 会话，每个运行编号对应一条会话。模型只返回固定回执。卡片里的检查结果来自 [registry.mjs](registry.mjs) 的本地样例。工作进程关闭后 SDK 临时目录释放，团队服务保留运行、事件序号和投递状态。首次 `work` 固定该目录使用的 SDK 版本或纯样例模式，重启后模式不一致会拒绝继续。

## PC 离线后用员工助手修订质量日报

运行 [revise-demo.mjs](revise-demo.mjs) 可单独复验这条流程。每次请求都启动独立进程。质量日报 v1 上线后将本机标为离线，此后所有动作只使用模拟员工助手和服务器运行进程。收件人和发布人分别由两个演练身份扮演，状态快照只供测试脚本查证。

1. 在 `ws-pg-248` 中，指定收件人 `welink.qa` 通过 `ask` 说「以后日报加上失败重试」。服务器为已启用的日报生成 `retry` 卡片，询问最多重试几次，线上版保持 v1。
2. 对卡片调用 `reply`，只接受字符串 `"1"`、`"2"`、`"3"`，自动创建并试跑草稿。演示选择 2 次。工作区、技能、收件人和计划沿用原版本。自由文本不能替换程序、改权限或调用外部工具。
3. 指定人员在新的试跑卡回复 `confirm` 后，负责人 `welink.lead` 收到独立的 `publication` 卡。回复 `publish` 后才切到 v2。回复 `cancel`、退回试跑或超时均保留 v1。只有当前试跑能用于当前修订，旧版卡片不抵扣复核。
4. 指定收件人或负责人在员工助手调用 `trigger`，附上 `botId` 和当前 `revision`。同一条只读用例初跑得到 `PENDING`，第 1 次补跑得到预期的 `READY`，随即停止。`run.report.original` 和 `run.report.retries` 分别保留用例编号、任务号、断言、结果和失败原因。初跑仍记 11/12，补跑记录单独呈现。
5. 演示从本地投递目录回读正式报告，核对 `delivery`、`deliveredAt` 和运行编号，最后模拟接收人确认。没有向真实员工发送消息，复跑结果不会自动触发业务验收。

带 `--dsh` 时，v1 首次试跑、v2 修订试跑和 v2 正式触发都使用独立 DSH 运行记录。日报的失败和补跑由固定只读样例生成，未执行真实云龙请求。

## 分步看回执

下列示例用于 Git Bash 或 Linux shell。每次执行 `worker.mjs` 都启动一个新进程，标准输入关闭时退出。`--state` 使用新建的演练目录。此示例保留文件供复核，使用后可删除该演练目录。

```sh
PG_STATE="$(mktemp -d)"
node team/worker.mjs --state "$PG_STATE" --as lead <<'JSONL'
{"op":"draft","requestId":"draft1","workspaceId":"ws-pg-242","botId":"BOT-01","revision":0,"config":{"name":"埋点巡检","goal":"核对上报","workspaceId":"ws-pg-242","req":"PG-242","skill":"events","when":"每天 09:00","where":"server","to":"qa"}}
{"op":"trial","requestId":"trial1","workspaceId":"ws-pg-242","botId":"BOT-01","revision":1}
JSONL

node team/worker.mjs --state "$PG_STATE" --as service <<'JSONL'
{"op":"work"}
{"op":"flush"}
JSONL

node team/worker.mjs --state "$PG_STATE" --as welink.qa <<'JSONL'
{"op":"inbox","workspaceId":"ws-pg-242"}
{"op":"reply","requestId":"receipt1","workspaceId":"ws-pg-242","messageId":"M-2","revision":1,"answer":"confirm"}
JSONL

node team/worker.mjs --state "$PG_STATE" --as lead <<'JSONL'
{"op":"publish","requestId":"publish1","workspaceId":"ws-pg-242","botId":"BOT-01","revision":1}
JSONL

node team/worker.mjs --state "$PG_STATE" --as service <<'JSONL'
{"op":"power","requestId":"offline1","online":false}
JSONL

node team/worker.mjs --state "$PG_STATE" --as service --ticks 5 --batch morning
node team/worker.mjs --state "$PG_STATE" --as lead <<'JSONL'
{"op":"snapshot","workspaceId":"ws-pg-242"}
JSONL
```

首次运行时员工助手收件箱会出现 `M-2`。其它路径以 `inbox` 返回的编号为准。`--ticks 5` 让服务独立推进五个模拟分钟，逐分钟执行排程、领取和投递，然后结束。重放同一个 `--batch` 不重复推进时间，开始新一轮时更换批次号。仅演练机时钟推进，未修改系统时钟。

## 工作台对接

[worker.mjs](worker.mjs) 每行接收一个 JSON 对象，每行返回 `{ok:true,result}` 或 `{ok:false,code}`。同进程调用可通过 [coordinator.mjs](coordinator.mjs) 的 `openTeam(folder, principal, driver)` 创建实例，使用 `await team.request(command)`。进程所有者关闭实例并单独释放可选的 SDK driver。调用者按 `workspaceId` 和 `requestId` 关联结果，不从页面标题推断工作区。

| 入口 | 演练主体 | 操作与约束 |
| --- | --- | --- |
| Bot 对话 | `lead` 等工作区成员 | `draft` 保存已通过对话补齐的配置。`trial` 试跑，`publish` 启用当前版本。`run` 手动触发，`disable` 停用。调用方传预期 `revision`，修改草稿后要重新试跑。已发布版本在新版本通过前继续生效。 |
| 运行轨迹 | Bot 创建人 | `snapshot` 读取当前工作区自己管理的 Bot、运行、通知和事件。用 `runId` 找运行，用 `messageId` 找卡片。跨工作区同名 Bot 分开存储。 |
| 员工助手 | `welink.qa` 等模拟可信身份 | `inbox` 查看本人收到的卡片和答复。`ask` 带 `botId` 与 `text` 查询时间或最近正式运行的结果。`reply` 带 `messageId`、`revision` 和 `answer`，试跑和结果卡的选项为 `detail`、`return`、`confirm`。补充详情不会替代确认。 |
| 服务进程 | `service` | `advance` 带 `minutes` 推进时间，`signal` 按工作区、Bot 和版本触发异常订阅，`work` 处理待执行任务，`flush` 投递到本地 outbox。`status` 读取当前时钟和可用性，`power`、`channel` 分别用 `online` 模拟 PC 与投递渠道。`tool` 用 `tool` 和 `enabled` 控制本地工具可用性。 |
| 案例回流 | 已确认卡片的接收人和独立复核人 | `case.propose` 带 `caseId`、`base`、`runId`、`title`、`condition` 和 `tools`。只收正式运行中用过的登记工具。另一位获准的 `lead` 或 `qa` 用 `case.approve` 复核后分配历史成功 ID。 |
| 本机引用 | 同工作区成员 | `case.search` 用 `query` 搜索已发布版本，`case.pull` 用 `id` 取案例版本、历史编号、适用条件、步骤和工具名。`case.apply` 再带 `issueId`，对本次 Issue 重新生成观察记录，返回待复核或阻塞。案例不下发代码、脚本、原始对话或上次的验收结论。 |

成员命令和员工助手命令都要指定 `workspaceId`。工作区 `ws-pg-242` 允许 `lead`、`qa`、`ops`，对应 `PG-108` 到 `PG-111`。`ws-pg-248` 允许 `lead`、`qa`、`client`、`pm`，对应 `PG-114`。`snapshot`、`inbox`、`status`、`work`、`flush`、`case.search`、`case.pull` 无需请求号，其余命令必须给唯一 `requestId`。相同主体、工作区和请求号重复提交相同内容会返回原收条，重复卡片回调会被拒绝，更改请求内容会冲突。

## 恢复与适配边界

- `phase=completed` 表示演练工作已完成。`delivery=delivered` 表示生成了模拟投递文件。只有 `ack=confirmed` 才表示指定接收人对该卡片已确认。这三项均不代替实际测试验收。
- 卡片有效期为创建后 15 个模拟分钟。错误工作区、非指定人员、旧版本、过期、重复及夹带身份字段的回复均不能推进。`--as` 由本机演练者显式选择，任何能运行 CLI 的人都能选身份。企业适配时要用可信员工助手回调和已授权会话注入身份，先验证来源、时效与成员关系。不要直接把 CLI 暴露给网页。
- 本机离线时，本机 Bot 跳过当期触发。已经投递的本机卡片回复会暂存，重连时再核对版本和时效。服务器 Bot 继续接单并能回答问题。依赖本机 USB 的步骤保持阻塞，设备恢复后再执行 `work`。
- `team.sqlite` 将领取、执行、待投递消息与幂等收条保存在本轮演练目录。模拟投递使用 `outbox/M-*.json`。渠道不可用时保留原消息号，恢复后 `flush` 先核对同号文件，内容相同才补齐记录。冲突时停止并保留现场。卡片过期后不补发。测试验证了多进程竞争和文件落盘后事务中断的重放。
- 未取得可确认的 DSH 结果就标记 `unknown`。进程中断留下的 `running` 在 60 个模拟分钟后再次 `work` 时标为待核对，禁止自动重发。运行期间修订草稿时，旧版迟到结果失效。
- 这套演练用单个 SQLite 快照和进程间写锁便于复现。正式服务需要受管租户、持久会话映射、可恢复的调度和消息存储、真实渠道回查、审批留痕及数据保留策略。EulerOS 实机、跨网 WeLink、云龙、受管模型与真机接入均未验证。
