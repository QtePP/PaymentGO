# Java 服务复核 PG-242

这个小工程让 Java 团队直接检查 Python 生成的回放结论。只加载仓内本体和静态回执，无需在 JVM 内嵌 Python、启动 DSH 或连接业务系统。演练假设每轮只涉及一次领取，按当前业务口径预期发放一张券。

## 运行

在 `workbench/ontology/jena` 目录执行。默认使用 JDK 17 与 Apache Jena 5.6.0，依赖和插件通过项目 POM 解析。首次构建请使用获准的 Maven 仓库或企业镜像。

```sh
mvn -B -C -ntp clean test exec:java
```

[Jena 6](https://jena.apache.org/download/) 需要 JDK 21 或以上。换用已批准的相应 JDK 后运行同一份源码。

```sh
mvn -B -C -ntp -Djena.version=6.3.0 -Dmaven.compiler.release=21 clean test exec:java
```

两条命令在对应依赖已缓存时均可加 `-o` 离线执行。运行目录要保留父级的本体资产、实例、约束、查询和参考报告。切换运行版本时保留 `clean`，避免沿用上一版字节码。

## 已复测组合

在 macOS arm64 使用 Apache Maven 3.9.16 验证了两套组合。OpenJDK 17.0.21.1 搭配 Jena 5.6.0，编译目标 17。JBR 25.0.2 搭配 Jena 6.3.0，编译目标 21。两套都通过 6 项 JUnit 测试，均重建并离线复核过三轮。未在实际 Java 21 虚拟机、公司 Windows 或 EulerOS 环境运行。

## 应看到的差异

| 轮次 | 材料是否完整 | 业务代码 | 判断 |
| --- | --- | --- | --- |
| 1 | 是 | DUPLICATE_EVENT | 两次请求对应一笔发券流水和两条成功事件，原始上报重复 |
| 2 | 否 | EVIDENCE_REQUIRED | 工具取证失败，计数保持未知，不借用相邻轮的记录 |
| 3 | 是 | MULTIPLE_ISSUANCES | 两笔实际发券流水触发疑似重复发券，阻断验收 |

C42 v2 的历史成功 ID 为 H-736。工具建议依次为日志检索 `logs` 和流水核对 `ledger`。这些只是方法建议，实际回执指向 `pg_coupon_check`。任何一轮都不会自行签收。

## Java 与 Python 的分工

1. [Replay.java](src/main/java/example/paymentgo/Replay.java) 用图同构校验确认 [Turtle](../paymentgo.ttl) 与 [RDF/XML](../paymentgo.owl) 一致，再核对本体版本与 [Python 参考报告](../results.json)。
2. 在 [演练知识图](../examples.ttl) 上读取 TBox 所声明的固定属性链，使用 SPARQL CONSTRUCT 投影 `reusesCase → hasStep → usesTool` 对应的 `suggestsTool`。同一查询也投影本例的回执逆关系、来源子属性和父类型。Java 版只实现这些选定规则，未实现完整的 OWL 2 RL 规范。Python 版使用 owlrl 执行规则闭包。变更公理后应先复核两端的规则覆盖。
3. 对 [runtime.ttl](../runtime.ttl) 只取当前运行、领取范围、本轮回执和来源。Java 侧逐轮核对会话、轮号、回执来源、调用标识、成功标记与三个计数，避免使用历史执行或其他轮的成功回执。原始录制字段的校验与 RDF 投影由上层 [verify.py](../verify.py) 执行。
4. 通过 [Jena SHACL](https://jena.apache.org/documentation/shacl/) 执行 [同一套检查约束](../shapes.ttl)。材料缺失直接返回待补证，只有材料完整时才将当前运行绑定到 [分类查询](../classify.rq)。方法和工具建议另从 [方法查询](../method.rq) 取得。测试中检查业务代码和完整性两个字段，验收签名始终独立。
5. [JUnit 测试](src/test/java/example/paymentgo/ReplayTest.java) 覆盖实际三轮、建议工具、跨轮混用、缺少流水数、擅自写入验收状态和回执多重归属。这里不验证实际企业鉴权、数据源或生产数据库。
