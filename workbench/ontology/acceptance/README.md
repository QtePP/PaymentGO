# PG-248 · 负一屏通勤卡片端云验收

同一次演练中有三份云侧用例快照，分别是评审目标、平台回读和实际执行。工具返回成功码时，仍要证明跑了当前修订的目标步骤和断言。端侧预测在操作前固定，按顺序逐条比对实报。所有材料均为本地演练，复算不会给需求签收。

## 本地复算

在解压后的语义包目录执行。需要 Python 3.12 和同包的 `requirements.txt`。在源码的 `workbench/ontology/acceptance` 目录执行时，将安装命令的文件名替换成 `../requirements.txt`。已有隔离环境可跳过创建和安装。

```sh
# Windows Git Bash
py -3.12 -m venv .venv
PY=.venv/Scripts/python.exe
"$PY" -m pip install --only-binary=:all: -r requirements.txt
"$PY" verify.py sample.json
```

在 macOS 或 Linux 上通过 `python3.12 -m venv .venv` 创建环境，设置 `PY=.venv/bin/python`。依赖可通过企业审核过的镜像或预备好的离线 wheel 安装。复算只读本地文件，既不调用模型，也不查询设备或平台。

标准输出只有一份 UTF-8 JSON。退出码 0 表示完成复算。退出码 2 表示输入格式或文件异常，按待补证处理。任何异常退出都不能作为验收依据。源码附有 R1 的 [sample.json](sample.json) 和 13 组单元测试，可用 `"$PY" -m unittest -v test_verify` 复测。工作台导出的同名样本随当前场景变化。

## 结果口径

| code | conforms | 含义 |
| --- | --- | --- |
| EVIDENCE_REQUIRED | false | 缺少关键字段、身份、完整报告或缓存期限，或者版本、工作区和凭证修订不符 |
| CLOUD_MISMATCH | true | 当前材料齐备，但云侧用例身份、操作步骤、断言、执行值或日志不符合要求 |
| DEVICE_MISMATCH | true | 云侧核对无误，端侧预测或实报与已评审的四步序列不一致，包括错序和漏重相抵 |
| REVIEW | true | 当前演练条件满足，仍需本人复核端侧效果与云侧结果 |

判断按上表顺序进行。任何结果都保留 `accepted=false`。例如把 R1 样本的 `cloud.execution.caseResults[0].tcId` 改成 `YL-REF-01-01`，保留 `result=0`，会得到 CLOUD_MISMATCH。只删除 `cloud.readback.tcId` 会得到 EVIDENCE_REQUIRED。若云侧保持原样，仅交换 `device.actual` 的第 2 和第 3 项，则得到 DEVICE_MISMATCH。

## 规则与来源

1. [verify.py](verify.py) 接收 `urn:paymentgo:acceptance:1` 格式的 PG-248、ws-pg-248、v2.2 演练快照。只投影已登记的字段，拒绝重复键、额外字段、外部结论和未知结构。每次复算单独创建 RDF 图，保留每条步骤与断言的实例、值类型及断言顺序。端侧用有序数组保留重复项，日志只保留非空条目数。
2. [acceptance.ttl](acceptance.ttl) 定义版本 1.0.0 的独立本体，包含 6 个类、9 个对象属性和 29 个数据属性。它沿用交付本体的证据和工具回执概念，无需联网加载其他本体。OWL 2 RL 用 `execution → executed` 推导 `actualCase`，再从三个子属性归纳出本轮需检查的三份快照。JSON 不能自行提供这条关系。
3. [shapes.ttl](shapes.ttl) 核对范围、批次和材料。R1 固定 600 秒，不附修订字段。R2 起使用工作台提供的正整数有效期，步骤带修订号，断言补充 `criteriaRevision`。回读与任务编号也必须带当前修订。若 `stale=true` 或期限无法确定，始终待补证。端侧三种文件引用可留空，提供时须符合本次文件名和修订。脚本不访问引用文件。
4. [classify.rq](classify.rq) 在材料齐备后，逐项比对目标、回读及实跑用例的 `tcId`、`number`、`aw_instance`、`check_point_list`。结果只接受整数 0 或字符串 "0"，失败原因字段须显式为空字符串、null 或空数组，日志须有非空内容。预测与实报都要依次包含通勤卡片曝光、弱网命中缓存、缓存过期、联网刷新。

这里只覆盖指定模板及单项云龙结果。真实接入还需从受信的需求快照独立获取修订和期限，校验执行报告来源、设备、时间窗口和日志归属。文件名只作演练关联。端侧自动通过所需凭证仍由部门确认。
