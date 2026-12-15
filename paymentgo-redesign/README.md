# PaymentGo · 第一性原理重设计（v5 · A2UI-first）

单文件原型：默认是浅色 3b1b 版 `dist-3b1b-light/index.html`（同步在 `~/Downloads/PaymentGo-第一性原理重设计.html`）。全部为本地模拟数据，离线可用；刷新即回到初始状态。

## 第一性原理

1. **工作单位是需求，不是功能。** 每条需求从澄清、方案、实现、验证到交付只有一条链路；看板可按阶段或按版本查看，点开需求在同一个抽屉里看完全部上下文。
2. **只看例外，不盯正常。** 48 条需求里只有 3 条待你决定、3 条外部等待，其余 42 条安静推进；焦点条和「我的待办」只浮现需要你出手的事。
3. **助手进入需求，默认直接操作 A2UI 工作台。** 产品需求助手、原型助手都围绕一条需求展开；需求里默认是 A2UI 的「测试方案 / 原型 / 澄清稿」工作台，可以直接勾选、切换、看预览。**对话不再是默认 Tab，只有用户点击「和助手对话」才会出现**。
4. **工具跟着需求走，按阶段自动出现，并且不再跳回旧页面。** 打开或推进一条需求时，按「需求模板 × 当前阶段」自动带出该用的工具；所有工具、交付物、交付回看都在新版界面内原生渲染。每次 AI 运行都可以打开**对话轨迹**，看到读入什么、命中了哪个服务器上的 few-shot、调用什么模型、改写了哪些界面。

## 信息架构（一级导航 7 项）

| 入口 | 内容 |
| --- | --- |
| SuperAgent 总管 | 一个 DSH 对话 = 一个 SuperAgent（ID 即 sessionId）；总管是「用户分身」，用本体建模（8 组 15 个事实）代表用户，可派任务 / 新建 / 停止真实 SuperAgent。每张 A2UI `DshSessionCard` 是 SuperAgent 摘要，点击真实 `openSession` |
| 交付概览（默认） | 焦点条 + 五阶段看板 / 四版本轨道 + 业务筛选、版本筛选、搜索、只看需我处理；**列 / 版本轨道 / 卡片全部由 A2UI surface 生成** |
| 我的待办 | 需要你决定、我在跟进、今天已完成 |
| 快捷入口 | tab 化的常用门户：WiseDevOps / 鸿蒙真机 / 云服务 / 埋点等 11 个门户 + `DSH 宿主` tab（新会话 / 插件 / 自动化任务 / 更多 4 个宿主入口），共 14 个（含 WeLink 消息、内部精选插件市场）；搜索、分类、收藏、添加、从浏览器导入、打开研发联调组 |
| 原型工坊 | 产品需求助手、原型助手，以及每个对话一张 A2UI `ConversationProgress` 进度看板；点看板在 DSH 插件里打开对应真实 DSH 会话（独立预览为模拟对话） |
| 案例回流 | 把一次成功核验沉淀为团队可复用的 few-shot 案例；带已发布案例列表 |
| 运行中心 | Bot 运行（本机 / 服务器）与 Agent2 API 模型看板；模型看板支持近 24 小时 / 7 天 / 30 天 |

「新建需求」可选 **产品需求助手**（PRD 草稿）或 **原型助手**（首版原型 + A2UI 原型工作台）；主路径仍是顶部「导入需求」，从 **WiseDevOps** 勾选导入。

### 快捷入口

侧栏「按需进入」第一项是 **快捷入口**，对齐门户工作台截图并适配 3b1b 浅色视觉：

- **顶部标签条**：`快捷入口` + 已打开的 4 个门户（WiseDevOps / 鸿蒙真机 / 云服务 / 埋点），每个可单独关闭；「全部 4」显示已打开数量。点击标签切换门户页；门户页有地址栏与离线占位内容，外部门户可「在新窗口打开地址」。
- **11 张门户卡**全部由 A2UI **`PortalCard`** surface 渲染：WiseDevOps、代码仓、测试用例平台、日志平台、WiseDBA、鸿蒙真机、云服务、埋点、Bot 平台、Google、Bilibili。卡片有彩色图标（`--pc-accent`）、分类、收藏星标与「已打开 1 页 / 描述」状态。
- **搜索**实时过滤名称 / 描述 / 地址；**分类**：全部 / 收藏 / 研发 / 测试 / 运维 / 运营 / 团队 / 外部 / 自定义。
- **收藏**点星标切换，收藏筛选即时重算；**添加门户**弹窗校验名称 / 去重 / 网址 / 分类并新增卡片；**从浏览器导入**列 4 个模拟发现（WeLink 协作评审版 / 接口调试台 / 埋点实时流 / 内网发布单）逐条导入。
- **打开研发联调组**一键打开 WiseDevOps + 代码仓 + 测试用例平台 + 日志平台 4 个标签。

### 焦点条背后的「注意力坐标」

焦点卡右侧的坐标系不再是装饰曲线，而是一张真正的 2×2 注意力地图：


- **横轴**：左 = `自动推进`（助手 / 团队可自推），右 = `你决定`（只能你出手）；**纵轴**：上 = `现在`，下 = `稍后`。
- **右上**：需你决定（待拍板 / 待验收）——进入焦点条，「先看右上」；**左上**：外部等待回执，不用你操作但标明卡在哪；**左下**：安静推进，不用盯；**右下**：稍后处理（目前不占用焦点条）。
- **逐条需求，不再是聚类示意**：图上的 48 个点是 48 条真实需求（3 个琥珀 / 3 个青蓝 / 42 个绿），每个点带需求 id / 标题 tooltip，自动布局在对应象限；右下「稍后处理」当前 0 条。
- **A2UI 数据**：焦点条仍是 `pg-board-focus`（`FocusBand`）；说明弹窗是 `pg-attention-map`（`AttentionMap`），数据里带 `attnCount / blockedCount / okCount / laterCount / selectedQuadrant / selectedReq / groups{象限: [需求 id]}`，选择变化会重建 surface。DSL 封装库列出 `FocusBand · AttentionMap` 模板。
- **交互**：点任意需求点 → 弹窗打开并选中该需求（列表高亮 + 滚动到该行）；点象限空白 / 三张图例 / 「需你决定 / 外部等待 / 安静推进 / 稍后处理」4 个 tab → 切换下方「坐标轴中的对话」列表。默认是「需你决定 3 条」。每行有需求 id / 负责人 / 信号 / 标题 + 三个按钮：**需求**（关弹窗打开需求抽屉）、**原型对话**（关弹窗后强制调用 `openChatFor` → 打开需求内的原型 / SE 助手对话，即使嵌在 DSH 里也留在面板内）、**工作区对话**（关弹窗后调 `openWorkspaceConversationFor` → 打开「选择要对话的工作区 Session」选择器，列真实 DSH Session）。
- **工作区 Session 选择器**：数据来自宿主 `paymentgo:dsh-sessions` 的真实 session list，按 `updatedAt` 倒序；
  - 上半：**最近在用的工作区 Session**（最近 3 条，直接点）；
  - 下半：**之前的 Session**（其余全部，按 `cwd` 工作区分组，显示工作区标题 + 数量）；
  - 每条显示标题、工作区、更新时间、主对话/子代理对话/运行中、session id 后 8 位；点任意一条 → 关弹窗 → `openDshSessionById` → `paymentgo:open-dsh-session` → 宿主 `openSession`，进入真实工作区会话，宿主级 PaymentGo 左栏继续常驻；
  - 独立 HTML 没有宿主 session list → 选择器显示空态「还没有连接 DSH 工作区 Session」，不再回退到原型对话或固定 fallback；
  - 「返回注意力坐标」回到之前选中的象限列表。当前不再用 `SESSION_MAP / FALLBACK_SESSION_ID` 作为「工作区对话」的入口——固定 fallback 只保留给旧的其它 DSH 跳转入口。
- 列表是带滚动条的 250px 区域（安静推进 42 条可滚动），切到「稍后处理」显示空态；点图表内的点/象限会直接打开说明弹窗并定位到那个象限，不再只是装饰图。
- 当前演示：3 件需要你决定、3 条外部等待、42 条安静推进；点开 PG-243 并确认后，焦点数字 3 → 2、右上点数 3 → 2、列表与点一起更新。
- 当前演示：3 件需要你决定、3 条外部等待、42 条安静推进；点开 PG-243 并确认后，焦点数字 3 → 2、右上点数 3 → 2，实时联动。

## 阶段工具：需求在什么阶段，就自动出现什么界面

每个需求有内容模板（通勤卡片 / 支付结果页 / 风控确认 / 钱包乘车码 / 服务分发 / 公共组件 / 交付专项 / 通用需求）。打开需求或点击「推进到下一阶段」后，抽屉概览顶部自动出现 **「阶段工具 · 自动出现」** 区块：

| 需求模板 × 阶段 | 自动出现的工具界面 | 能直接做什么 |
| --- | --- | --- |
| 澄清 · 已有原型 | **原型工作台**（A2UI） | 选择方案、切换调整项、即时手机预览；需要时点「和原型助手对话」 |
| 澄清 · 无原型 | 产品需求助手 | 目标 / 验收口径 / 边界待补清单；展开原生 **需求澄清稿** |
| **方案（所有模板）** | **SE · 测试方案**（A2UI） | 覆盖率 + 可点击的检查点 / 测试范围 / 端云分工；进入 **测试方案工作台**、打开测试设计；需要时点「和 SE 助手对话」 |
| 实现 | 端云实现进度 | 端侧 / 云侧进度条、外部依赖、展开原生 **端云实现** 视图 |
| 验证 · 通勤 / 钱包 / 公共 / 专项 | **端侧核验** | 预期 / 实际序列对比、模拟回执切换；展开原生 **端侧核验** 完整视图（3 个用例 + 序列比对） |
| 验证 · 支付 / 风控 / 服务分发 / 通用 | **云龙 APITest** | 三类证据卡；展开原生 **云龙 APITest** 视图（断言表 + 回读 + 实跑结果） |
| 交付 | 交付回看 · 工作记忆 | 展开原生 **交付回看** 视图（版本 / 阶段时间线 / 回看要点） |

### A2UI 工作台优先，chat 只在点击后出现

默认抽屉 Tab 只有：**概览 / 测试方案或原型或澄清稿 / 证据 / 对话轨迹 / A2UI DSL**。没有「原型对话」或「SE 对话」Tab；只有用户点击明确的「和 SE 助手对话 / 和原型助手对话」按钮，才会临时出现第六个 `和 … 助手对话` Tab（左侧消息、右侧预览）。进入对话后有「← 返回 A2UI 工作台」，返回后对话 Tab 消失；打开新需求或点击其他 Tab 也会收起对话。

**随时能跳到 chat**：有原型或方案阶段的需求，抽屉标题栏右上角常驻 **「对话」** 按钮；阶段工具、A2UI 工作台的「和 SE 助手对话 / 和原型助手对话」也都是真实可点的入口；无原型的澄清稿先「让原型助手生成首版」后也会出现「对话」入口。进入后是带历史消息与输入框的完整对话（顶部保留 few-shot 条与「查看对话轨迹」），不是只读占位。

- **方案阶段 · 测试方案工作台（A2UI）**：`PlanProgress` 覆盖率 + `PlanCheck` 检查点清单（点击勾选/取消，覆盖率与提示实时变化）+ `PlanScope` 主流程 / 边界条件 / 回滚（点击切换）+ `RoleItem` 端侧 / 云侧 / 测试分工 + A2UI `Button` 动作「打开测试设计」「和 SE 助手对话」「查看对话轨迹」。
- **已有原型 · 原型工作台（A2UI）**：`ProtoVariant` 方案单选项 + `ProtoKnob` 当前方案调整项（如通勤的缓存时间 / 静默降级，风控的分级提醒 / 强确认）+ `ProtoPhone` 手机预览；选方案或切换调整项即时重绘。底部同样只有按需的「和原型助手对话」和「查看对话轨迹」。
- **无原型 · 澄清稿（A2UI）**：目标 + 验收口径 + 待补信息；A2UI `Button`「让原型助手生成首版」会生成首版原型并直接落在**原型工作台**（不是 chat）。
- **「原型工坊」= 每个对话的 A2UI 进度看板**：6 个对话各一张 `ConversationProgress` surface，展开实际阶段（5 步）、进度条、当前进度、下一步、已完成 / 待补证据与 health 标签。整张卡可点击，点击后**在插件里打开对应真实 DSH 对话**（独立 HTML 预览则退回模拟对话 Tab）；PG-247 / 其他需求通过 `SESSION_MAP` 绑定到各自的 DSH sessionId。
- **DSL 封装库**：工坊标题旁「DSL 封装库」打开弹窗，列出已封装模板（`ConversationProgress`、`Blocks · 生成式`、`PortalCard`、`FocusBand · AttentionMap`、`RequirementCard × 8`、`TestPlanWorkbench`、`ProtoWorkbench`、`RequirementOverview`）与 PG-247 的对话进度看板 JSONL：**3 条消息 / 1 个根组件**，只下发 `updateDataModel` 数据字段；不需要模型每次从 0 生成整棵组件树。交付概览的 48 张卡、方案 / 原型工作台也使用同样的封装方式。
- 底部「对话轨迹」是运行分析（读入 / few-shot / 模型 / 工具 / 回写），不是聊天记录；始终可用。

**旧页面跳转已经移除**：阶段工具里的「展开…」按钮现在全部打开新版原生全屏工具视图；交付物标签（PRD / SE / Story / 测试设计 / 端侧核验 / 云龙 APITest）也全部是原生视图。原先内嵌的 B09 / C16 旧版工作台不再进入页面，`dist` 产物不含旧版 iframe 包；需要看旧版原文件时，可直接在下载目录打开历史原型合集或原文件。

## SuperAgent 总管 · 用户分身 + 本体建模

- **一个 DSH 对话 = 一个 SuperAgent**：SuperAgent 的 ID 就是 sessionId（例如 `session-b407bd8e-faed-4dab-9bf2-24c597507ea0`）；标题 / 工作区 / 运行状态 / 更新时间来自宿主真实 session list。SuperAgent 页每张卡的 tag 是 `SuperAgent`，点卡进入它自己的真实会话。
- **DSH SuperAgent 总管 = 用户分身**，不是管理员：总管用本体建模来代表用户。页面顶部总管卡显示 `DSH SuperAgent · 用户分身` / 总管全部 N 个 SuperAgent / N 个运行中 / N 个工作区 / 本体版本；三个入口：**用户分身本体**、**派任务 / 控制**、**新建 SuperAgent**。
- **按工作区分组**：SuperAgent 页把 36 个 SuperAgent 按 `cwd` 分组（当前：大肥鱼 33 个 / deepseek-harness 3 个）；每组是可折叠的 `<details>`，标题显示工作区名、完整路径、数量与运行中数量；总管弹窗的选择列表同样按工作区分组，全选/勾选/派任务仍然覆盖全量。
- **本体建模（ontology，`SUPERAGENT_ONTOLOGY`）**：8 组 15 个事实，使用 predicate 记法（`identity.role` / `goal.active` / `pref.comm` / `decision.style` / `risk.boundary` / `habit.morning` 等），每条带来源（演练画像 / 交付看板 / 历史对话 / 验收流程 / 红线…）。本体弹窗显示全部事实 + 派单时注入的分身口径：**先给结论，再给可回查证据；不要替用户确认验收；需要用户拍板时先列选项。**
- **派任务**：总管弹窗列出全部 SuperAgent，可勾选多个 / 全选 / 清空，写任务 → `paymentgo:superagent-command {command:"prompt", ids, text}` → 插件用 `ctx.sessions.retain(...,{source:"controllerOperation"})` → `session.prompt([{type:"text",text}],"queue")` 发给每个真实 Session。任务文本自动注入用户分身本体口径。结果 toast `总管已派发 x/y 个 SuperAgent`（失败也报数）。
- **新建**：`新建 SuperAgent` 弹窗写首任务（可空）→ `command:"new"` → 插件 `ctx.sessions.create({cwd: recent.cwd})` → 如有首任务立即 `session.prompt(..., "queue")` → `ctx.uiWorkspace.openSession(newId)`。新会话就是新的 SuperAgent；返回左栏 SuperAgent 能看到它（运行中 / 空闲）。
- **控制**：总管弹窗勾选运行中的 SuperAgent → `command:"cancel"` → `session.cancel()`；结果 toast `总管已停止 x/y 个 SuperAgent`。停止按钮只统计当前运行中的选中项。
- 以上都走 DSH 0.3 客户端会话 API（`ctx.sessions.retain` / `session.prompt` / `session.cancel` / `ctx.sessions.create` / `ctx.uiWorkspace.openSession`），不读写 session 文件，不伪造回执；独立 HTML 预览没有宿主时只显示内联错误，不假装派任务。
- **边界**：本体目前是离线演练的静态 ontology（不是从 DSH 历史里真实抽取）；总管目前是「用户分身界面 + 命令桥」，没有另一个独立 session 的模型推理——分身口径是在派单文本里显式注入的。真实环境可把本体替换为从对话 / 决策沉淀的本体，并由 DSH 总管 agent 做路由。

- **Bot = SuperAgent Bot；WeLink 助手只是多出来的渠道身份**：`BOT_SUPERAGENT_LINKS` 把 11 个演示 Bot 运行绑定到真实 `sessionId`；3 个 `channel: "welink"`（通勤助手 / 截图回归助手 / 回执值班助手），另 8 个是普通 SuperAgent Bot。字段：`channel`（`bot` / `welink`）、`weLinkAssistant`、`superagentSessionId`、`bot`。
- **SuperAgent 来源筛选**：全部 36 / DSH 25 / SuperAgent Bot 8 / WeLink 助手 3；卡片带来源徽标（`WeLink 助手 · 通勤助手` / `SuperAgent Bot · 分诊 Bot` / `DSH`），保留按工作区分组、折叠、总管派任务 / 停止。总管弹窗的选择行也显示来源。
- **运行中心 → Bot 运行**：每行有 `SuperAgent Bot` chip + 可选的 `WeLink 助手 · …` chip + session 尾号可点链接；点链接 → `paymentgo:open-dsh-session` → 打开这个 Bot 对应的真实 SuperAgent session，宿主左栏高亮切到 SuperAgent。本机 5 行（2 个 WeLink）/ 服务器 6 行（1 个 WeLink），11 行全部都有 SuperAgent 链接。
- **边界**：这是演示绑定——`BOT_SUPERAGENT_LINKS` 把演示 Bot 运行接到当前可见的 DSH session；真实环境应由后端给每个 Bot / WeLink 会话返回其 `superagentSessionId`。一个 WeLink 线程 = 一个 SuperAgent session 的模型已在设计里；当前仍是静态映射与 UI，不是 WeLink 网关实时收消息。

## 快捷入口 · 活跃对话与门户共用一条标签栏

原「门户库」改名为 **快捷入口**：因为这条标签栏现在不只放门户标签，也会放活跃的 SuperAgent 对话。

- **标签条**：`快捷入口`（默认 tab）→ 已打开的门户 tabs（WiseDevOps / 鸿蒙真机 / 云服务 / 埋点）→ 分隔线 → **活跃对话** 分组 + 最近的 SuperAgent 对话 tabs（标题 + `#session尾号` + 状态点 + ×）。
- **活跃对话定义**：运行中优先，再按 `updatedAt` 倒序取前 4 条；关闭某条的 tab 只是从活跃条「移出」（`state.saActiveHidden`），不删 Session，下一条会自动补位。
- 标签条右侧计数变成 `门户 4 · 活跃对话 4`；页面内容顶部也有 **活跃对话** 卡片区（标题 + 尾号 / 工作区 / 更新时间 / 来源 / 运行状态），点标签或卡片都走 `open-dsh-session` → `openSession` 打开该 SuperAgent，宿主左栏继续常驻。
- **全部 36 个 SuperAgent →** 跳到 SuperAgent 总管页；没有宿主 session（独立 HTML）时活跃对话区块和标签自动不显示。
- 门户搜索 / 分类 / 收藏 / 添加 / 导入 / 研发联调组不变。

## 浏览器工作台门户 · Agent 输入权接管（对齐 DSH 0.3.0）

标准门户页（WiseDevOps / 代码仓 / 测试用例平台 / 日志平台 / 鸿蒙真机 / 云服务 / 埋点 / Bot 平台…）顶部的浏览器工作台条里，新增「输入权」状态机，语义对齐 DSH 0.3.0 终端：

- **Agent 持有输入权（默认）**：`Agent 正在操作这个门户` + `Agent` 徽标 + 当前任务（如 `读取需求列表 · 定位 PG-243`）；按钮「我来接管」；演示输入框提示「Agent 的页面输入 / 在这里输入会立即接管输入权…」。
- **你已接管**：点「我来接管」后，状态变 `你已接管这个门户`，`Agent 已暂停输入，不会抢回焦点`，主按钮变成蓝色 **「交还给 Agent」**；门户标签出现琥珀小点，边框也变琥珀色。
- **交还给 Agent**：点「交还给 Agent」→ 校验当前仍是同门户标签（`portalTab === id`）→ 切回 Agent 持有输入权，按钮恢复「我来接管」；toast `已交还给 Agent · Agent 的输入权已恢复；你再次输入会重新接管`。
- **你再次输入就重新接管**：在演示输入框里输入会立刻把 owner 切回 user，保持焦点与光标位置；不需要再点「我来接管」。
- **按标签隔离**：`state.portalInputOwner[id]` / `state.portalDemoValue[id]` 按门户 id 存；切到另一个门户标签仍是它自己的 Agent 状态；关闭门户标签会清掉该门户的 owner 与输入值。
- 专属页（WeLink 消息 / 内部精选插件市场 / DSH 宿主）不走这条通用输入权条。
- 这是离线原型的状态机演练（没有真实浏览器控制协议），但交互契约与 DSH 终端一致：接管后 Agent 暂停、必须显式交还、交还前不执行 Agent 输入、再次输入会重新接管。

## 内部精选插件市场

- **入口**：快捷入口页顶部新增横幅「内部精选插件市场」（`12 个插件 · 已安装 6 · SQLite 搜索 / WeLink 接入 / 本体代办`），以及新的门户卡 `内部精选插件市场`（分类 `内部精选`、收藏，快捷入口共 14 个门户）。
- **内容**：12 个团队评审过的插件 —— SQLite 会话搜索 / WeLink 消息接入 / 用户分身·本体对话 / 本体代办 / 交付优先·全局预设 / 验收边界守卫 / SubAgent 编排 / 会话分叉 / Sidechat / Agent 预设切换 / 周报摘要 / 会话证据导出 / 鸿蒙真机巡检。
- **卡片**：名称、团队 · 版本、内部审核、描述、「解决」、tags、用途计数；`SQLite 会话搜索` 带「本周编辑精选」；4 个 0.3.0 新特性插件带 `0.3.0` 徽标。
- **统计**：内部精选 12 / 已安装 6 / 内部审核 12/12 / 0.3.0 新特性 4。
- **筛选**：全部分类 + 已安装 + 数据 3 + 协作 3 + 效率 4 + 质量 2；搜索 `SQLite` → 1 张卡；插件详情弹窗显示「解决什么 / 边界·权限」与 tags。
- **安装**：按钮只是离线演示 —— `state.marketInstalled` Set 切换已安装 / 未安装（初始 6 个已安装），横幅和统计跟着更新；不执行真实 DSH 插件安装。卸载 SQLite → 已安装 6 → 5；再安装 → 6。
- 数据：`MARKET_PLUGINS` / `MARKET_CATEGORIES`；state：`marketQuery` / `marketFilter` / `marketInstalled` / `marketDetailId`。

## WeLink 消息（把 WeLink 当微信；WeLinkCLI 适配器）

在快捷入口页顶部点 **WeLink 消息**（带未读徽标）或门户里的 `WeLink 消息` 卡；它是一个门户 tab，界面是微信式布局：左侧会话列表（4 个线程 + 未读），中间消息气泡 + 回复框，右侧「本体候选 / 待办候选」。

- **WeLinkCLI 接口**（`window.WeLinkCLI`，演示实现；换成真实 welinkcli 只需替换这 4 个方法）：
  - `listThreads()` → 线程列表
  - `listMessages({ threadId, sinceSeq })` → 某线程的消息
  - `pullSince(cursor)` → 断线恢复 / 新消息拉取（返回 seq > cursor 的待同步消息）
  - `sendMessage({ threadId, text })` → 通过 WeLink 助手回复
- **微信式交互**：4 个线程（高远 / 沈越 / 顾川 / 支付交付群）；点线程切到对话，未读清零，消息气泡区分对方 / 我；「分身起草」用线程预设草稿填入回复框（可改），点「发送回复」才发送；发送前由你确认，总管不自动外发。
- **辅助本体建模**：右侧「本体候选」来自当前线程的消息，带 `predicate` / 候选值 / 来源（人 + 时间）/ 置信度；点「采纳」→ `addOntologyFactFromWeLink` 把事实写入 `SUPERAGENT_ONTOLOGY` 对应组，来源记为 `WeLink · 高远` 等；「忽略」只标记忽略。只有你点采纳才写入本体。
- **生成待办**：右侧「待办候选」点「＋ 加入待办」→ 追加进 `PERSONAL_TODOS`（id `wlt-…`，tag `WeLink`，保留 meta），在「我的待办」立刻能看到；不自动替你做。
- **恢复 / 新消息**：顶部「同步新消息 · cursor #11」→ `WeLinkCLI.pullSince(11)` 拉取待同步队列（seq 12/13：高远补充 PG-243 第 4 个检查点；沈越补传云侧回执）；按 messageId 去重，更新 `welinkCursor` → #13、未读 +1（非当前线程），随后当前线程多出消息且右侧出现依赖新消息的候选（`needsMessage`）：`risk.boundary · PG-243 未确认前不进入发布` 与「确认 PG-243 新增的第 4 个检查点」。再点「已是最新 · 没有新的 WeLink 消息」。
- **当前演示范围**：WeLinkCLI 是本地适配器 + 静态种子消息，不是真接入；没有自动轮询 / 真正发送到 WeLink；`WeLink 助手` 仍是 Bot 的渠道身份（不是另一个 agent）。真实环境通过 welinkcli 的 messageId / seq / threadId 做恢复游标与去重。

## 全局预设：交付优先 · 例外驱动

- SuperAgent 总管卡上增加 **`预设：交付优先 · 例外驱动`** 的 pill（旁注「唯一全局预设」），点击打开预设说明弹窗。
- 预设说明弹窗：
  - 全局默认：先结论后证据 / 没证据不拍板 / 不替你确认验收 / 不伪造回执 / A2UI、直接操作优先 / WeLink 先候选再确认
  - **创造 · 局部入口**：新建需求、原型工坊（只在新建 / 探索时用）
  - **极简 · 局部入口**：交付概览「只看需我处理」（只是视图过滤，不是全局模式）
  - **证据优先 · 阶段预设**：验收 / 发布时自动带出
  - **深度复盘 · 局部入口**：案例回流
- 没有全局「创造 / 极简模式」切换；创造和极简保持局部入口。弹窗里的「去原型工坊 / 新建需求 / 只看需我处理 / 看交付概览 / 案例回流 / 运行中心」可直接跳转；实测极简入口 → 交付概览 & 只看需我处理 = 勾选，显示 3 张需处理卡。
- 边界：模式不可覆盖本体边界；当前只是演示静态预设。

## 和本体对话（直接聊天）

- **入口**：SuperAgent 总管卡上的 `和本体对话`，以及「用户分身本体」弹窗底部的主按钮。
- **对话内容**：用户分身本体只引用 `SUPERAGENT_ONTOLOGY` 里已确认的事实，回答带分组、predicate、来源；例如问「我的沟通偏好是什么？」→ 命中 `pref.comm` / `pref.attention`；「哪些事不该替我做？」→ 命中 `risk.boundary`；「我定过哪些决定？」→ `decision.style`；「我是谁？」→ 身份。快捷问题 chips：沟通偏好 / 定过哪些决定 / 哪些事不该替我 / 我是谁；输入框支持 Enter 发送（Shift+Enter 换行）。
- **写回**：输入 `记住：pref.comm = 周报只发结论和风险`（或 `记住：……` 自由文本，默认 predicate `habit.note`）→ 先成为 pending 候选，必须点「确认写入本体」才写入对应分组（来源 `用户对话 · 刚刚`）；点「先不」丢弃候选。写入后马上能在同一对话再问出来，总管卡上的本体事实数同步增加（实测 15 → 16）。
- **没有匹配**：本体里找不到相关事实时，回答会明确说没有，并提示可按身份 / 目标 / 判断 / 偏好 / 决策 / 关系 / 边界 / 习惯提问，不编造。
- **本体也能代办（用户分身）**：
  - 在对话里说 `回复高远：收到，我下午确认…` / 点快捷 chip「代回高远」→ 本体识别 WeLink 线程，生成 `分身动作待确认` 条（WeLink 代回「高远」：…）；点「确认发送」→ `WeLinkCLI.sendMessage` → 对应线程多一条「我（用户分身） · 刚刚」的消息；「先不」不执行。
  - 说 `新建 SuperAgent：核对 PG-243 的 4 个检查点` / 点「新建一个 subagent」→ `分身动作待确认` 条；点「确认新建」→ `paymentgo:superagent-command {command:"new"}` → 总管新建真实 DSH Session 并打开（继承本体），实测进入新会话「核对 PG-243 的四个检查点」。
  - **边界拦截**：如果代回内容包含「验收通过 / 确认验收 / 同意验收 / 批准发布」等字样，本体拒绝生成待确认动作，要求本人处理。实测 `回复高远：验收通过，同意发布` → 被拦下，无 pending 动作。
  - WeLink 页面底部也加了 **「分身代回」** 按钮：按本体 + 当前对话直接以「我（用户分身）」回复并等待回执（与需要先改稿的「分身起草」并列；守卫同样生效）。
- **边界**：这是原型内的确定性检索 + 模板回答（不是独立 LLM session 的推理）；不自动写入未确认的新事实；`pref.comm` 等 predicate 必须在现有 8 个本体分组里。所有代回 / 新建动作都有确认条，验收确认 / 发布确认禁止代做。

## DSH 0.3.0-rc.2 运行时 + SQLite FTS5 历史检索

- Web DSH 3081 已从本地 0.2.2 checkout 切到安装版 **0.3.0-rc.2** CLI：
  `/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh --profile web --no-open --port 3081`
  （旧 0.2.2 进程已停；3081 token 已随重启更换）
- web profile `~/.dsh/profiles/web/cordis.patch.yml` 新增（备份 `cordis.patch.yml.bak-rc2-…`）：
  ```yaml
  - id: session-query-sqlite
    config:
      path: /Users/apple/.dsh/session-search/paymentgo-sessions.db
      openAt: first-search
  ```
  `first-search` 把 `node:sqlite` import / 打开推迟到首次搜索；索引是独立派生库，不改 session 持久化。
- **SuperAgent 总管页**新增历史会话搜索条：placeholder「搜索全部历史 SuperAgent 对话内容（SQLite FTS5）…」，右侧 `SQLite FTS5 · 0.3.0-rc.2`。
  - 输入关键词按 Enter / 点「搜索历史」→ iframe 发 `paymentgo:search-sessions` → 插件调 **`ctx.sessions.search(query, signal)`**（0.3.0 客户端 API）→ 宿主 `session-query-sqlite` → 回 `paymentgo:session-search-result` → 结果列表。
  - 每条结果：会话标题 / 工作区 · 更新时间 / snippet；点结果用 `open-dsh-session` 打开真实会话。
  - 查询是字面短语（FTS5 token / phrase 匹配，不是任意子串）；只读派生索引；连续搜索会用 AbortController 取消前一次 + requestId 防串结果。
  - 独立 HTML 无宿主 → toast「独立 HTML 没有宿主 SQLite FTS5 索引；请在 DSH 插件里搜索」，不伪造结果。
  - 首次搜索需要为历史会话建立 FTS5 索引，可能等待较久；之后命中更快。**实测**：2026-12-15 首次在 941MB 历史上建索引，处理 **2,219 个会话 / 413,281 条文档**，索引约 **1GB**，耗时约 6 分钟；随后同一查询 `子代理` → **20 条命中、约 16.6 秒**。首次索引期间若会话仍在写入，可能返回 `session-search persistence observation did not stabilize after one retry`（`gateway/internal`），重试即可；建完索引后结果正常。
  - 实测点第一条结果 → 进入真实 DSH Session `session-23da9efa-…`，宿主左栏仍常驻并高亮 SuperAgent；0 console errors。搜索结果是跨全部历史（不止当前 36 条），不在当前列表里的结果会显示 sessionId + 片段。

### DSH 新特性 · 持续关注

后续每个 DSH release 到来时先看：`docs/upgrade-guide` 的 breaking changes；`session-query` / `session-controller` / `preset` / `team` / CUA 的新 surfaces；以及它是否能让「交付优先 · 例外驱动」更省注意力、更可信、更可验。

- 0.3.0-rc.2 已用：**SQLite FTS5 `session-query-sqlite` + `ctx.sessions.search`**（历史会话全文搜索，覆盖全部历史，不只看当前列表）。
- 待评估：Agent preset / chat mode（新建 SuperAgent 时选 preset）、Agent Teams / subagent tree、session fork / sidechat、SQLite 更多过滤条件与中文分词、CUA native、插件管理新入口。
- 取舍原则：先小范围 dry-run；每个新特性必须说清「解决哪个现有问题」；不增加全局模式；不突破本体边界（不代确认验收等）。

## DSH 插件：从看板跳到真实 DSH 对话

**DSH 是底座**：会话 / session list、工作区、对话与打开会话（`ctx.uiWorkspace.openSession`）都来自 DSH；A2UI 看板只是构建在 DSH 上的视图层，PaymentGo 是目前挂载的样例业务内容，不是独立应用。这版前端是 **DSH（Windows 下）的客户端插件**。A2UI 看板只承载从对话里派生的**可枚举确定事项**（阶段、进度、清单、证据）；开放式讨论、判断和跨需求修改仍必须回到对应的 **DSH 对话** 继续。因此所有「对话 / 和 SE 助手对话 / 和原型助手对话」入口在插件里都打开真实 DSH 会话，而不是停在原型内模拟 chat。

- **插件包**：`dsh-plugin/`（`@local/paymentgo-workbench`，纯 JS 客户端 bundle，无需构建依赖）。`node dsh-plugin/build.mjs` 会把当前 `dist-3b1b-light/index.html` 原样嵌入 bundle 并生成 `lib/client.js`。
- **DSH 内行为**：插件通过 `main` + `sidebar.panellist` 注册「PaymentGo」面板，用 `srcdoc` 承载这份单文件原型。原型检测到自己在 iframe 里，点击任何对话入口就 `postMessage({ type: "paymentgo:open-dsh-session", source: "paymentgo-redesign", reqId, title, sessionId })`；插件监听消息后调用 DSH 0.3 客户端 API **`ctx.uiWorkspace.openSession(sessionId)`**，直接切到对应的真实 DSH 会话。
- **独立 HTML 预览**（浏览器直接打开文件、没有父窗口）：没有 DSH Host 时才退回页面内模拟 chat，供离线演示；不会假装已经打开了 DSH 会话。
- **宿主级常驻 PaymentGo 左栏（原宿主侧栏不再显示）**：插件在 `shell.overlay` 注册 React 组件 `PaymentGoHostRail`，画一个 `position:fixed` 的 210px PaymentGo 左栏（PaymentGo 品牌 / 每天看 3 项 / 按需进入 4 项 / 林芮）；同时把宿主 `[data-slot="sidebar"]` 设为 `visibility:hidden`、把宿主 frame grid 改成 `210px minmax(0,1fr) 0px`。**所有视图（包括真实 DSH 会话页）都保持这个左栏**；iframe 内部 `.rail` 由 `paymentgo:host-mode` 隐藏，避免双左栏。真实 DSH 会话页里 iframe 会卸载、但宿主级左栏仍在；点击左栏通过 `ctx.layout.selectPanel('paymentgo-workbench')` + `paymentgo:navigate` 回到面板的指定页，`paymentgo:page-changed` 回传当前页与徽标（DSH 对话 36 / 我的待办 3）。
- **进入 Web DSH 默认就是 PaymentGo 左栏**：插件 `inject` 增加 `layout`，在 `main` 槽注册后 `queueMicrotask` 调 `ctx.layout.selectPanel('paymentgo-workbench')`；打开 Web DSH 无需点击就直接进入 DSH 对话看板，首屏就是宿主的 PaymentGo 常驻左栏。
- **原宿主功能收进快捷入口 → 「DSH 宿主」tab**：快捷入口新增「宿主」分类与 `DSH 宿主` 门户卡（当时 13 个门户，后加 WeLink 消息与内部精选插件市场共 14 个）；点开是一个 tab，内含 4 个新宿主入口：新会话（`ctx.uiWorkspace.startSession()`）、插件 / 自动化任务 / 更多（`paymentgo:host-command` 桥 → 对宿主原生侧栏里被 `visibility:hidden` 但仍存在的按钮执行 `click()` 调起原宿主面板）。宿主左栏全程不动。
- **会话对应关系**：`dsh-plugin/src/client.js` 的 `SESSION_MAP`（reqId → DSH sessionId）。当前演示 bundle 的六个对话绑到本机当前设计会话 `session-712fe13b-3a9f-4770-b7b8-8ac51a21a6ed`；真实环境把每个 PG-… 换后端给的 sessionId 即可。消息里带 `sessionId` 时优先使用该值。
- **安装到 profile（Desktop）**：把 `dsh-plugin` 文件夹复制为 `<profile>/paymentgo-workbench/`，备份 `cordis.patch.yml` 后追加：

```yaml
- insert:
    - id: paymentgo-workbench
      name: './paymentgo-workbench/index.js'
```

  重新启动 DSH 后左侧出现 **DSH 看板**；宿主会推送真实 session list，面板自动进入 **DSH 对话** 看板（真实对话用 `DshSessionCard` A2UI 只读摘要呈现，点击卡片直接 `openSession` 到对应会话）。其它页面是 PaymentGo 样例业务层。Host 入口 `index.js` 是空壳，界面与跳转都在客户端 bundle 里。

## 对话轨迹 + few-shot 服务器溯源

- 抽屉新增 **「对话轨迹」** Tab，入口包括：抽屉顶部的 few-shot 标签、阶段工具标题右侧「对话轨迹」、A2UI 工作台里的「查看对话轨迹」按钮、可选对话顶部的 few-shot 条、测试设计中的「对话轨迹」等。
- 轨迹包含 6 步：上下文装载 → 意图路由 → Few-shot 检索与匹配 → 模型调用 → 工具调用（阶段工具 / A2UI）→ 结果校验与回写；点任一步可看分析明细。
- 顶部 4 张卡片直接显示：运行编号、模型与 token、**Few-shot 服务器 / 案例 / 相似度**、耗时与费用。
- 点击「Few-shot 检索与匹配」步骤，能看到检索 query、命中案例 id、**来源服务器**、所属池、相似度、命中原因与备选排名。
- 可选对话顶部也直接显示本次 few-shot：例如 PG-248 为 `fs-commute-0412 @ srv-gz-03 · 0.91`。
- 方案阶段的对话会切到 **SE 测试方案池**：`fs-se-testplan-0301 @ srv-sh-03 · 0.87`（备选 `srv-gz-01`、`srv-bj-02`），轨迹意图为 `se.testplan.edit`，运行号以 `S` 结尾；其他阶段的模板来源：通勤 → srv-gz-03，支付结果页 → srv-sh-02，风控 → srv-gz-01，钱包 → srv-bj-04，服务分发 → srv-sh-01，公共 → srv-gz-02，交付专项 → srv-bj-02。

## 原生交付物 / 工具视图

点击交付物或「展开…」会在新版全屏工具视图内打开（顶部有「对话轨迹」和「关闭，回到需求」）：

- **端侧核验**：TC-01 正常 / TC-02 错序 / TC-03 漏报 三个用例切换，预测与实际序列对比、差异定位；标注预测来源 few-shot。
- **云龙 APITest**：目标定义 / 平台回读 / 实跑用例三张卡 + 断言表。
- **端云实现**：端侧 / 云侧进度、分支与自测、外部依赖提示。
- **产品需求助手 · 需求澄清稿**：目标、验收口径、边界与待补信息；可一键生成首版原型（进入原型工作台，不会自动进入 chat）。
- **交付回看**：版本、信号、5 步时间线、验收与证据摘要。
- **PRD 需求 / SE 方案 / Story 看板 / 测试设计 · 53 列**：原生文档与用例表；测试设计内可继续打开端侧核验 / 云龙 APITest。

### 案例回流（原生）

左侧「案例回流」是新版原生页面，不再跳回旧版 B09。4 步流程：**调研取证 → 沉淀本机 → 审核发布 → 团队复用**。

- 调研取证：同事 A 的弱网领券核验 ST-482，三份证据（真机 / 发券 / 采集），确认调研成功保存到本机。
- 沉淀本机：显示 8 条成功记录（5 新案例 / 2 修订 / 1 补证）；可勾选「附上用户纠正的摘要」；可「提交团队大脑提炼」或「仅存本机」。
- 审核发布：服务器 DSH 审核 C120 v2 → v3，展示适用范围、提炼要点、候选工作流；可发布或撤回。
- 团队复用：团队大脑按题检索（项目授权 / 场景条件 / 关联条件三条匹配），显示 **团队示例 Few-shot C120 v3 @ srv-gz-02 · 匹配度 0.89**；可「采用方法，复核新数据」或「跳过示例」。
- 采用后：同事 B 的新证据（实际发券 2 次 vs 上次 1 次）触发案例回流为 **C120 v4**；跳过时成功记录数不变，可重新查看示例或重新演练。
- **本地案例库 + 一键同步**：页面顶部有「本地案例库 · N 个案例」同步条，底部列出具体案例卡片与状态（「仅本机」/「已同步」）。点 **「一键同步到服务器（N）」** 把所有未同步的本地案例一起同步；全部同步后按钮变为「全部已同步」并禁用，条目变绿。若当前在「沉淀本机」阶段，一键同步会把 C120 一起送入「审核发布」。
- **案例详情（细粒度）**：点击本地案例库任一条，右侧显示案例详情：
  - **概览**：摘要、适用范围 tags、关联 few-shot 标签（C120 为 `fs-weaknet-coupon-031 @ srv-gz-02 · 0.89`）、提炼要点与三份证据。
  - **IoT 上下文**：设备（HM-07 · HarmonyOS 5.0）、网络（5G → 弱网 RTT 1.2s → Wi-Fi 恢复）、端侧运行时（缓存 4 分钟 / 重试沿用领取编号）、传感器 / 信号表（网络 RTT / 前台页面 / 重试次数 / 缓存年龄，带时间）以及原始采样文件路径。
  - **工具调用链**：6 步（`case.context` → `iot.device.snapshot` → `hilog.pull` → `apiTest.readback` → `evidence.attach` → `brain.shareCase`），每步展示中文名称、耗时、IN / OUT 与状态；未同步时最后一步 `brain.shareCase` 为「待同步」，同步后变「已调用」。其它案例（C119 / C117 / C121 / C118）有各自的 IoT 与工具链（钱包离线队列、设备指纹、服务卡片直达、计价回放等）。

## A2UI DSL 动态渲染

- **看板本身也是 A2UI**：`BoardColumns → StageColumn → CommuteCard / PaymentCard / RiskCard / WalletCard / ServiceCard / PublicCard / OpsCard / GenericCard`；切「按版本」时结构变为 `BoardVersion → VersionLane → Card`，只看需我 / 筛选 / 搜索时重新生成 surface。每张卡片的数据从 `/cards/{id}` 绑定，`health` 决定注意力强调（attention 琥珀左线 / blocked 珊瑚左线），需求模板决定用哪个 Card 组件与模板小标签（通勤 / 支付 / 风控 / 钱包 / 服务 / 公共 / 专项 / 通用），信号行始终是具体需求的具体下一步或阻塞原因。
- 看板工具栏的 **「A2UI 看板」** 按钮可以查看当前看板的 JSONL 消息（含实际的需求卡数据、列组件与模板卡片组件类型）。
- 需求抽屉内容由 **A2UI 0.9 风格的 JSONL** 生成：`createSurface → updateDataModel → updateComponents`；组件为扁平 `id` 表，属性用 `{ path: "/…" }` 绑定数据模型，列表用 `{ componentId, path }` 模板，不执行表达式。
- **生成式 Blocks（应对不确定形状）**：`对话轨迹` 与 `案例详情` 不再写死 HTML，统一走 `Blocks` 根组件消费 `blocks[]`：`heading / kpiGrid / chips / split / navList / detailPanel / candidateList / sectionTitle / keyValueGrid / dataTable / rawLine / toolChain / bullets / note` 共 14 种块；遇到未知 block 会落成 JSON 兜底卡片而不是崩溃。对话轨迹的 6 步切换、few-shot 候选、案例 IoT 信号表 / 6 步工具链都由数据生成；新增一种 agent 产物只需加数据块或一个块组件，不用重做页面。
- 每条需求带内容模板；同一需求在不同阶段生成不同的布局（澄清、方案、实现、验证、交付不同）。
- 抽屉「A2UI DSL」Tab 可查看完整 JSONL；修改后点「应用 DSL 并渲染」只重绘当前需求；可恢复模板默认，无效 JSON 会提示错误并保留编辑内容。

## 可体验路径

1. 首屏点 **PG-248** → 概览自动出现「端侧核验」阶段工具，点「模拟正常回执」看错序消失 → 点「展开完整端侧核验」进入**新版原生**端侧核验视图，切换 TC-01 / TC-02 / TC-03。
2. 点抽屉顶部 few-shot 标签（`srv-gz-03 · 0.91`）或阶段工具右上「对话轨迹」→ 看「Few-shot 检索与匹配」步骤：来源服务器、案例 id、相似度、备选排名。
3. 点 **PG-243**（澄清 · 已有原型）→ 默认没有对话 Tab；在「概览」看焦点条，点「原型」Tab 进入 **A2UI 原型工作台**：切方案 / 勾选调整项，看手机预览变化；只有点「和原型助手对话」才出现对话。
4. 点 **PG-247**（方案）→ 自动出现「SE · 测试方案」→ 点「打开测试方案」或「测试方案」Tab：取消一个检查点看覆盖率变 2/3，切测试范围，再看端云分工；点「和 SE 助手对话」才会进入 SE 对话，点「← 返回 A2UI 工作台」回来。**PG-243** 同样体感「默认工作台、对话按需」；**PG-245**（实现）→ 端云实现进度 → 展开原生端云实现；**PG-238**（澄清无原型）→ 产品需求助手 → 展开原生澄清稿。
5. 点 **PG-239**（验证）→ 云龙 APITest → 展开原生断言表；点「推进到下一阶段」→ 布局与阶段工具切为交付回看。
6. 点交付物标签 PRD / SE / Story / 测试设计，查看原生交付物；测试设计内再进端侧核验 / 云龙 APITest。
7. 打开「A2UI DSL」Tab 修改 `"需求摘要"` 并应用，观察当前需求重绘。
8. 左侧「案例回流」按步骤点「确认调研成功，保存到本机」→ 勾选用户纠正 →「提交团队大脑提炼」→「审核通过并发布 v3」→「采用方法，复核新数据」，看 C120 v3 → v4。
9. 运行中心切换本机 / 服务器 Bot、暂停 / 重试任务；Agent2 API 模型看板切换统计周期与默认模型。
10. 左侧「原型工坊」→ 看 6 张 A2UI 对话进度看板（ConversationProgress，含阶段 / 当前进度 / 下一步 / 证据）；点 PG-247 看板直接进入「和 SE 助手对话」Tab，返回回到测试方案工作台；点标题旁「DSL 封装库」看 3 条消息 / 1 个根组件的封装示例。

## 主题

- 浅色 3b1b（默认）：`dist-3b1b-light/index.html`（下载目录 `PaymentGo-第一性原理重设计.html`、`PaymentGo-第一性原理重设计-3b1b浅色.html`）
- 深色 3b1b：`dist-3b1b/index.html`（下载目录 `PaymentGo-第一性原理重设计-3b1b.html`）
- 原浅色：`dist/index.html`（下载目录 `PaymentGo-第一性原理重设计-原浅色.html`）
- 主题覆盖在 `src/styles-3b1b-light.css` / `src/styles-3b1b.css`；共用 `src/app.js`。`build.mjs` 一次生成三个主题。

## 文件与构建

- `src/`：`index.html`、`styles.css`、`styles-3b1b.css`、`styles-3b1b-light.css`、`app.js`
- `vendor/`：`b09-weilink.html`、`c16-delivery.html`（历史原版文件，仅保留参考，不再注入产物）
- `build.mjs`：内联 CSS / JS，生成三个主题的 `dist` 单文件
- 截图：`shots-focus-coord/`（注意力坐标）、`shots-portals/`（快捷入口）、`shots-trace/`（轨迹、few-shot、原生工具视图）、`shots-a2ui-work/`（A2UI 工作台与可选对话）、`shots-reflow/`（案例回流与案例详情）、`shots-3b1b-light/`、`shots3/` 等

```sh
node build.mjs
```

### Windows x64 exe（C# WinForms + WebView2）

- 用 `workbench/windows` 现有的 C# **WinForms + WebView2** 壳嵌入 `paymentgo-redesign/dist-3b1b-light/index.html`（只把 C# 当窗口/边界壳，原型 UI 不重写）。
- 兼容处理：`src/index.html` 增加 `<meta name="pg-host" content="offline">`；`Shell.cs` 只放行 `about:srcdoc` / `about:blank` 的本地 iframe（原版功能 `legacy-frame` 用 srcdoc 嵌入），其他 frame / 新窗口 / 外链仍被拦截；`build.py` 允许唯一的 `legacy-frame` iframe。
- GitHub Actions：`.github/workflows/windows-redesign.yml`（push `codex/pg-redesign-001` 或手动）。在 `windows-latest` 上：.NET SDK **10.0.405** → NSIS → `python windows/build.py --arch x64 --html ../paymentgo-redesign/dist-3b1b-light/index.html --out windows/dist-redesign` → `verify.py` 静态校验 PE / 内嵌 HTML / NSIS 内容 → npm ci → 跑 8 组浏览器场景 → 启动打包后的 `PaymentGo-x64.exe`，通过 `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9223` 连上真实 WebView2（CDP）验首屏；产出 artifact `PaymentGo-redesign-Windows-x64`，含 `PaymentGo-x64.exe`、`PaymentGo-Setup-x64.exe`、`build.json`、`SHA256SUMS.txt`、`NOTICE.txt`、`versions.lock.json` 与 exe 截图。
- 旧 `workbench/windows/dist` 的 exe 内嵌的是旧 `workbench/dist/PaymentGo.html`（且被 `.gitignore` 忽略、不在 git），不能拿来当新版 exe；必须用新 HTML 重新走 C# 打包链。
- 本机没有 dotnet SDK / NSIS，无法直接生成本地新版 exe；Windows 打包由 GitHub Actions windows runner 完成。
- 场景用例：`paymentgo-redesign/tests/run-scenario-smoke.cjs`（8 组：首屏/注意力坐标/插件市场/WeLink/本体对话/本体代办/无宿主降级/浏览器工作台输入权接管）；`exe-cdp-smoke.cjs` + `windows-exe-smoke.ps1` 验真实 exe。本地（macOS）实测 **8/8 PASS**。
- 本地跑：`cd paymentgo-redesign/tests && npm ci --no-audit --no-fund && node run-scenario-smoke.cjs`；可用 `PG_BROWSER_CHANNEL=msedge` 或 `PG_CHROME_PATH=…` 指定浏览器。
- **Windows 实机结果（2026-12-15 23:57，Actions run 49582754511，全部绿）**：`Build PaymentGo x64 exe + setup exe`、`Verify PE + embedded HTML + NSIS contents`、`Browser scenario smoke (8 cases) 8/8`、`Launch packaged exe and attach to real WebView2 CDP` 全部成功。真实窗口标题 `PaymentGo · 离线演练`；WebView2 中 h1 = 交付概览、48 张需求卡、14 个门户、12 个插件、预设 pill「预设：交付优先 · 例外驱动」；CDP 断言通过（见 `shots-final/windows-exe-redesign.png` 和 `shots-final/windows-exe-board.png`）。CDP 端口只在测试环境变量 `PG_SMOKE_CDP_PORT` 设置时开启（通过 `CoreWebView2EnvironmentOptions.AdditionalBrowserArguments` 显式传递）。
- 产物下载（本次）：`~/Downloads/PaymentGo-redesign-Windows-x64/workbench/windows/dist-redesign/` 含 `PaymentGo-x64.exe`（50MB 便携版）、`PaymentGo-Setup-x64.exe`（51MB 安装包）、`NOTICE.txt`、`SHA256SUMS.txt`、`build.json`、`versions.lock.json`。构建未企业签名；`build.json.windowsRuntimeTested` 是 build.py 构建时写的 `false`，应以本段运行日志 + 截图为准。

## 验证与假设

- Chromium（Playwright，离线）自动走查通过：48 张卡片由 A2UI surface 渲染（5 列 / 4 版本轨道 / 模板 widget 标签 48 个、搜索 1 条、只看需我 3 条 3 列）；看板「A2UI 看板」弹窗包含 BoardColumns / CommuteCard / PaymentCard / VersionLane 与过滤后的实时数据；**默认没有 chat Tab**：PG-247 方案 Tab = 概览 / 测试方案 / 证据 / 对话轨迹 / A2UI DSL，测试方案工作台 3 个检查点可点击（取消后覆盖率 3/3 → 2/3）、3 个测试范围可切换、3 个角色、A2UI Button 打开测试设计与「和 SE 助手对话」；点击对话按钮才出现第六个 Tab（thread=1），「返回 A2UI 工作台」后 Tab 收起（thread=0）；**抽屉标题栏「对话」、阶段工具「和 SE 助手对话」、工作台 A2UI「和 SE 助手对话」三条入口都成功跳到 chat（thread=1）**；PG-243 原型工作台 3 个方案选项 + 3 个调整项 + 手机预览可交互且无对话，**标题栏 / 工作台 / 阶段工具三处也都可跳原型 chat**；PG-248 验证阶段标题栏可跳原型 chat；PG-238 无原型时没有对话入口，生成首版后出现；PG-238 澄清稿点「让原型助手生成首版」后直接进入原型工作台（不是 chat）；**Blocks 生成式渲染：对话轨迹 6 个 navList 项 / 4 个 kpi / 3 条 few-shot 候选，点击 route 步后 active 切到 route、候选卡片消失；案例详情为 gen-blocks 单 surface（6 个工具调用项 / 5 行信号表 / 1 个键值网格），旧 trace-step HTML 为 0**；**原型工坊 6 张 A2UI ConversationProgress 对话进度看板（6 个 surface / 30 个阶段节点 / 5 个 health 标签）；点 PG-247 看板直接进入「和 SE 助手对话」Tab（thread=1），点 PG-243 看板进入「和原型助手对话」Tab，返回后回到对应工作台；「DSL 封装库」弹窗 8 个已封装模板 + PG-247 看板 3 条消息 / 1 个根组件 / 959 字符载荷**；**对话轨迹 6 步**、`.fs-chip`、工具视图打开测试设计 / 原生端侧核验 3 用例切换 / PRD / 测试设计 / 云龙 APITest 原生视图 / 端云实现 / 交付回看；**案例回流 4 步、采用 / 跳过 / 重新查看 / 重置**；**本地案例库初始 4 条、保存到本机后 5 条、一键同步全部变「已同步」且按钮禁用**；**案例详情切换（C119 / C117 / C120）、IoT 信号行、6 步工具调用链、待同步 → 已调用状态变化**；推进阶段后布局与阶段工具切换；页面 DOM 中旧版跳转按钮为 0；浅色 / 深色 3b1b 工作台均检查；无控制台错误。**DSH 桥接：独立打开仍在页面内模拟对话；放进 iframe 父页面后，点击标题栏对话 / 工作台 A2UI 按钮 / 对话进度看板，父窗口依次收到 `{type:"paymentgo:open-dsh-session", reqId:"PG-247"}`, `{reqId:"PG-247"}`, `{reqId:"PG-243"}`，内部不再打开 chat（thread=0）；插件 bundle smoke 验证 main / sidebar 注册、iframe HTML 嵌入、`ctx.uiWorkspace.openSession` 收到 `PG-247 → session-712…`、`PG-243 → session-712…` 与显式 `sessionId` 覆盖，共 3 次调用**；**真实 DSH 会话看板：宿主推送 4 个 session 后 iframe 自动切到「DSH 对话」，生成 4 张 DshSessionCard（运行中/空闲、主对话/子代理对话、工作区、时间、sessionId）；点第一张发出 `{type:"paymentgo:open-dsh-session", source:"paymentgo-redesign", reqId:null, sessionId:"session-demo-running"}`，不打开模拟 drawer；插件列表从 `ctx.sessions.list` 过滤 blank 并按 updatedAt 排序（s3,s1,s2），`inject: ["slots","uiWorkspace","sessions"]`，侧栏标题「DSH 看板」**；**快捷入口：11 张 A2UI PortalCard surface、4 个已打开 tab、9 个分类；研发筛选 2 张、研发+wise 搜索 1 张，取消收藏后收藏 2 张；打开 WiseDevOps 显示 portal frame，关闭后 tab 3 张；添加「接口调试台」到 12 张；从浏览器导入 WeLink 协作评审版到 13 张；打开研发联调组后 tab 7 张**；**注意力坐标：焦点卡内有 1 个可点图表（3 个琥珀点 / 3 个青蓝点 / 10 个绿色聚类点）、坐标轴标签 现在 / 稍后 / 自动推进 / 你决定；点击打开说明弹窗（3 张图例卡 + 4 条规则 + 大图）；确认 PG-243 后焦点数字 3 → 2 且琥珀点 3 → 2；深色 / 390px 移动端各一份截图，无报错**；**焦点条是独立 A2UI surface `pg-board-focus`（FocusBand）与说明弹窗图表 `pg-attention-map`（AttentionMap），均从 counts 数据生成；确认 PG-243 后焦点数字 3→2、琥珀点 3→2，结构仍为 A2UI surface**；**Web DSH 首屏实测：新浏览器打开 3081 无点击即出现宿主级 `.pghr-root` 左栏（7 项，DSH 对话 36 / 我的待办 3 徽标，iframe 内 `.rail` 隐藏）；宿主 sidebar `visibility:hidden`、frame grid `210px minmax(0px,1fr) 0px`、PaymentGo iframe 位于 x=210 宽 1230；点左栏「快捷入口」→ iframe h1 快捷入口；打开一张 DSH 会话卡后 iframe 卸载但 `.pghr-root` 仍在且 active=DSH 对话；再点「交付概览」成功回到 PaymentGo 面板；快捷入口中的 DSH 宿主 portal 打开 tab 含 4 个宿主入口，点「插件」成功打开宿主插件面板且左栏仍在**；**SuperAgent 总管实测：h1「SuperAgent 总管」/ 总管卡 36 个 SuperAgent / 0 运行中 / 2 工作区 / 本体 v0.1 8 组 15 个事实 / 卡片 tag=SuperAgent；本体弹窗 8 张卡 15 个事实；总管弹窗 36 行，勾选第 1 行 → 已选 1/36；新建并填首任务 → 新会话「SuperAgent 总管自检」运行中；返回 SuperAgent 页 → 1 个运行中，首行选中派任务 → toast「总管已派发 1/1 个 SuperAgent」；再发 sleep 40 长任务 → 运行中，选中 → 停止按钮计数 1 → toast「总管已停止 1/1 个 SuperAgent」→ 总管卡 0 运行中；0 console errors**；**Bot / WeLink 统一实测：来源 tab「全部 36 / DSH 25 / SuperAgent Bot 8 / WeLink 助手 3」；卡片来源徽标计数 dsh 25 / bot 8 / welink 3；切 WeLink 筛选 → 3 张卡（首张徽标「WeLink 助手 · 通勤助手」），切 Bot → 8 张，DSH → 25 张；运行中心本机 5 行（2 个 WeLink chip、5 个 SuperAgent 链接）/ 服务器 6 行（1 个 WeLink、6 个链接）；点本机首行 SuperAgent 链接 → iframe 卸载进入「SuperAgent 总管自检」会话、左栏高亮 SuperAgent；0 console errors**；**快捷入口活跃对话实测：标签条首 tab「快捷入口」、4 个门户 tab、分隔「活跃对话」+ 4 个 session tab（标题+尾号+×），右侧「门户 4 · 活跃对话 4」；内容区 4 张活跃卡片（运行中优先、updatedAt 倒序）；点第一条 × → 原 session 从 tab 消失、下一条补位，session list 仍 36；点第一个 session tab → iframe 卸载进入真实会话、宿主左栏高亮 SuperAgent；0 console errors**；**WeLink 消息实测：快捷入口 → WeLink 消息 tab，4 个线程、3 条未读、当前线程 3 条消息；首屏本体候选 1 条 / 待办候选 1 条；点采纳 → 本体 8 组 16 个事实（原 15）；点加入待办 → 我的待办 4 条且出现「确认 PG-243 分级提醒方向与测试口径」；分身起草填入草稿，发送后消息 4 条（最后一条「我（用户分身）· 刚刚」）；同步新消息 → 5 条消息、cursor #13、未读 4、本体候选 2 / 待办候选 2，再同步提示已是最新；0 console errors**；**和本体对话实测：总管卡按钮「和本体对话」进入弹窗；快捷问题「我的沟通偏好是什么？」→ 回答引用 pref.comm / pref.attention（来源历史对话 / 焦点条）；「哪些事不该替我做？」→ risk.boundary 两条；输入「记住：pref.comm = 周报只发结论和风险」→ pending 条出现；点「确认写入本体」→ 回答写入成功、再问包含新事实、总管卡本体事实 15 → 16；0 console errors**；**本体代办实测：快捷 chip 扩为 6 个（含「代回高远」「新建一个 subagent」）；输入验收确认文案被边界拦截（无 pending 动作）；点「代回高远」→ 待确认条 → 确认发送 → WeLink 高远线程 3 → 4 条（「我（用户分身）· 刚刚」）；点「新建一个 subagent」→ 待确认条 → 确认新建 → iframe 卸载进入新会话「核对 PG-243 的四个检查点」；WeLink 页面「分身代回」→ 消息 3 → 4 条、toast「分身已代你回复 高远」；0 console errors**；**预设实测：SuperAgent 总管卡 pill 文本「预设：交付优先 · 例外驱动 | 唯一全局预设」；点开弹窗 h2 同文案，4 张局部卡（创造 / 极简 / 证据优先 / 深度复盘）；点「去原型工坊」→ 弹窗关闭、h1 原型工坊；回 SuperAgent → 预设 → 点「只看需我处理」→ h1 交付概览、#focus-toggle 勾选、3 张需处理卡、toast「极简：只看需要你处理的事」；0 console errors**；**0.3.0-rc.2 + SQLite FTS5 实测：安装版 rc2 CLI 重启 Web DSH（3081）成功，PaymentGo 插件正常加载（36 SuperAgent 卡）；SuperAgent 总管页搜索框 + `SQLite FTS5 · 0.3.0-rc.2` 标识；搜索 `子代理` → 20 条命中（首次建索引 2,219 会话 / 413,281 文档 / ~1GB / ~6 分钟；之后 ~16.6 秒）；点第一条结果 → iframe 卸载进入真实 session，宿主左栏仍常驻且 active=SuperAgent；0 console errors**；**内部精选插件市场实测：快捷入口横幅显示「12 个插件 · 已安装 6 · SQLite 搜索 / WeLink 接入 / 本体代办」；门户卡 1 张、分类 chip 1 个；进入 h1 内部精选插件市场，统计 12 / 6 / 12/12 / 4，12 张卡、1 个本周编辑精选、12 个内部审核；已安装筛选 6 张、卸载 SQLite 后 5 张（toast 已卸载 SQLite 会话搜索（离线演示））；搜索 SQLite → 1 张卡；详情弹窗 h2 SQLite 会话搜索、2 个 sections；弹窗内安装 → 已安装；清空搜索 12 张；0 console errors**；**SuperAgent 工作区分组实测：.sa-ws-group=2，大肥鱼 33 张卡 + deepseek-harness 3 张卡 = 36；每组 header 显示路径与数量「33 个 SuperAgent」/「3 个 SuperAgent」；总管弹窗选择列表分组「大肥鱼 33 / deepseek-harness 3」共 36 行；点第一组 summary 折叠后组内卡片不可见；footer icon folder 正常显示；0 console errors**；**注意力坐标交互：焦点条小图 48 个点（attn 3 / blocked 3 / ok 42）；点 blocked 点 → 弹窗定位「外部等待 · 3 条」3 行；点安静推进 tab → 42 行；点 ok 点 PG-223 → 选中行 PG-223；稍后处理 tab → 0 行空态；独立 HTML 首行三个按钮 = 需求 / 原型对话 / 工作区对话；点原型对话 → drawer tab「和原型助手对话」；点工作区对话 → 弹窗「选择要对话的工作区 Session」空态「还没有连接 DSH 工作区 Session」，返回可回注意力坐标；Web DSH 中工作区对话 → 选择器显示「最近在用的工作区 Session」3 条 +「之前的 Session · 33 条」按大肥鱼 30 / deepseek-harness 3 分组共 36 条，点第 2 条 → 弹窗关闭、iframe 卸载、进入该真实 session、宿主级 PaymentGo 左栏仍常驻且 active=DSH 对话**；
- 「WiseDevOps」按前对话确认的命名统一。
- 未找到原版 Agent2 API 页面，模型看板按可用模型、请求量、成功率、P95 延迟、Token 用量和默认模型重建，支持 24 小时 / 7 天 / 30 天周期。
- 这是可直接点击的设计原型，未合并进 PaymentGo 仓库的生产实现；所有草稿、对话、默认模型、轨迹数据都只在当前页面内存中（轨迹为模拟运行）。
