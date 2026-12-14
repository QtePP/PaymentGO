# 领券核验的 OWL 本体与案例回放

**PG-242 要解决一个具体问题。一次领券触发两次请求，究竟发了几张券？** 领取、请求、发券流水和成功事件在模型中是四种对象。这里把一次真实的隔离 DSH 进程录制与两份虚构的团队经验结合，检查判断依据是否足够。模型、业务数据和团队成员均为演练样例。

## 对应的其他业务

在「团队知识库 → 业务本体 · OWL」可以切换[游戏推荐、元服务、内容分发](hiboard/README.md)、[通勤卡片端云验收](acceptance/README.md)与本文的领券核验。三者的演练前提与约束独立。Java 团队可用 [Apache Jena 复核](jena/README.md)本页的三轮判断和案例工具关系。

## 先看三次结果

| 回放轮次 | 请求 | 发券流水 | 成功事件 | SHACL 材料检查 | SPARQL 业务判断 |
| --- | ---: | ---: | ---: | --- | --- |
| 1 | 2 | 1 | 2 | 完整 | 重复上报。还要查运营汇总是否多计 |
| 2 | 未知 | 未知 | 未知 | 工具失败且缺少三项计数 | 待补证。不能把缺失值当成零 |
| 3 | 2 | 2 | 2 | 完整 | 疑似重复发券，阻断验收 |

[验证报告](results.json) 的 `runs[].conforms` 仅表示本轮图满足这里的材料约束。第三轮说明材料齐全也会暴露业务异常。所有轮次的 `accepted` 均为 `false`。人工测试签收由交付工作台单独记录。

这里采用一项明确的演练前提。每轮核对同一次业务领取，预期只发一张券，原始事件按同一领取和事件名统计。工具只返回汇总计数，所以每轮单独建立演练范围，保留回执序号和调用 ID，不生成逐笔业务流水、领取号或事件明细。接入真实企业数据时，必须独立取得关联键、去重依据、采集窗口及来源完整性。无法验证单次领取的前提时，要保留“待补证”。

## 在本机复测

网页读取已构建的两个 JSON 文件。只有复算本体和校验资产时才需要 Python。以下命令在 `workbench/ontology` 目录执行，验证环境为 macOS arm64 与 Python 3.12。

Windows Git Bash 使用隔离虚拟环境。

```sh
py -3.12 -m venv .venv
PY=.venv/Scripts/python.exe
"$PY" -m pip install --only-binary=:all: -r requirements.txt
"$PY" verify.py --check
"$PY" -m unittest -v test_verify
```

macOS 或 Linux 使用相同脚本。

```sh
python3.12 -m venv .venv
PY=.venv/bin/python
"$PY" -m pip install --only-binary=:all: -r requirements.txt
"$PY" verify.py --check
"$PY" -m unittest -v test_verify
```

依赖安装可使用企业审核过的镜像。无法访问镜像时，在同操作系统、架构和 Python 版本的获准设备先运行 `"$PY" -m pip download --only-binary=:all: -r requirements.txt -d wheels`，再在目标机用 `"$PY" -m pip install --no-index --find-links wheels -r requirements.txt`。安装完成后，核验只读取仓内文件，不启动 DSH、企业连接器或网络服务。

`--check` 会重新推理与校验，核对发布的 JSON 内容和两张导出 RDF 图。显式运行 `"$PY" verify.py` 才会重建四项发布物。若重录了 [DSH 工具回执](../fixtures/runtime-replay.json)，先重建再运行 `--check` 和测试，随后在上一级执行 `node build.mjs` 更新 HTML。预期结果为 6 个能力问题与 12 个测试全部通过。错误范围、工具配对或录制轮次不会自动修补。

## 资产及语义

| 文件 | 用途 |
| --- | --- |
| [paymentgo.ttl](paymentgo.ttl) | 定义本体词汇与推理公理的 TBox 源文件。包含 15 个类、16 条对象关系、16 个数据属性 |
| [paymentgo.owl](paymentgo.owl) | 同一 TBox 的 RDF/XML 交换版。两种格式经图同构校验，导入本体工具时任选一种 |
| [examples.ttl](examples.ttl) | 手工维护的演练 ABox。固定需求版本、业务前提、专家树、复核步骤与历史案例 |
| [runtime.ttl](runtime.ttl) | 从 DSH 录制中按白名单投影的事实，保留每轮独立证据与源文件摘要 |
| [shapes.ttl](shapes.ttl) | 本例的 SHACL 约束，检查当前归属、计数字段、工具状态、方法版本和历史编号 |
| [method.rq](method.rq) | 在完成推理的图中，按专家节点查历史案例、步骤及可建议工具 |
| [classify.rq](classify.rq) | 材料校验通过后，由程序绑定当前运行 IRI，按当前计数核对异常 |
| [catalog.json](catalog.json) | 从 TBox 提取的前端词汇投影。每个词条的 IRI 由本体标识、井号与局部名组成 |
| [results.json](results.json) | 录制来源、引擎版本、两份核验方法、三轮结论、证据缺口和六个能力问题 |

本体标识为 `https://paymentgo.example/ontology/delivery`，版本 IRI 为 `https://paymentgo.example/ontology/delivery/1.0.0`。示例域名只作为标识使用。语义变更采用新版本并回放既有案例。工作台的动作权限独立于本体。

## 专家经验如何复用

1. **明确引用范围。** 领券流水专家引用 C42 v2 与成功记录 H-736。事件专家引用 C86 v1 与 H-612。两份案例记录条件、步骤、工具、例外。这里的案例映射由演练数据显式声明，不能据此声称 DSH 在录制时自行检索过案例。
2. **推出候选工具。** RDFLib 载入两张图。owlrl 执行 [OWL 2 RL 属性链规则](https://www.w3.org/TR/owl2-profiles/#Reasoning_in_OWL_2_RL_and_RDF_Graphs)，从 `reusesCase → hasStep → usesTool` 推出 `suggestsTool`。建议中的日志检索和流水核对与实际录制的 `pg_coupon_check` 分开显示。仅出现建议不产生权限、调用或结果。
3. **核对本轮证据。** 按工作区、会话、请求、轮次、步骤、工具名、调用 ID 和事件序号配对。保留工具成功标记、受控错误码和三个整型计数。忽略提示原文、回答文本和工具自带的判断。来源用 [PROV-O](https://www.w3.org/TR/prov-o/) 的生成与派生关系记录，文件摘要对 UTF-8 原始内容统一 CRLF 为 LF 后计算 SHA-256。
4. **分别处理未知和异常。** [OWL 开放世界语义](https://www.w3.org/TR/owl2-primer/)允许事实尚未被观察。每轮分别将基础图与本轮事实合并推理，pySHACL 按 [W3C SHACL](https://www.w3.org/TR/shacl/) 检查材料。工具未返回时保持未知并列明缺口。材料完整后才对当前运行执行 SPARQL。所有步骤可脱离模型复算。
5. **复核再发布。** 新经验先作为候选，保留来源与例外，加入校验问题和反例，经过独立复核后再供其他成员引用。公开材料限核验依据、操作步骤与证据摘要。原始会话和私有推理不进入此发布物。

这套样例只验证固定的 PG-242 工作区、v1.9 快照和三轮合成业务数据。Windows、EulerOS 的 Python 环境、真实流水口径、数据质量和企业授权均需单独复验。
