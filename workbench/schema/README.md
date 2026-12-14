# A2UI 1.0 消息校验

PaymentGo 使用[官方 A2UI 1.0 消息结构](https://a2ui.org/specification/v1.0/schemas/)和两套本地目录。`urn:paymentgo:workbench:1` 定义 [16 种工作台组件](catalog.json)。`urn:paymentgo:blocks:1` 定义 [7 种组合组件](blocks.json)，用于表达 18 类区块。前端只实现工作台所需子集。未知组件或动作不会执行。不能下发任意页面脚本、外部函数或可执行代码。

输入侧接受经过解析的 JSON、CSV、Markdown 与限定 JSONL。组合组件先匹配已登记区块，再由本地工作台目录生成可交互页面。上行操作由工作台组件发起。两种目录各自使用独立的 surfaceId，旧实例不会接收新会话的事件。

`tests/wire.mjs` 使用 JSON Schema 2020-12 校验组件目录和消息。在 `workbench` 下提前准备四个官方 JSON 文件。若公司网络不可访问外部文档，可把通过核对的四个文件离线带到开发机。以下步骤把文件放在忽略提交的构建目录中。

```sh
mkdir -p dist/a2ui
for schema in agent_to_renderer renderer_to_agent catalog_definition common_types
do
  curl -fsSL "https://a2ui.org/specification/v1_0/$schema.json" -o "dist/a2ui/$schema.json"
done
(cd dist/a2ui && sha256sum -c ../../schema/SHA256SUMS.txt)
node tests/wire.mjs --schemas dist/a2ui --sample
node tests/wire.mjs --schemas dist/a2ui --wire dist/wire.json
node tests/wire.mjs --schemas dist/a2ui --wire dist/cross-wire.json
node tests/wire.mjs --schemas dist/a2ui --wire dist/host-wire.json
node tests/wire.mjs --schemas dist/a2ui --wire dist/knowledge-wire.json
node tests/wire.mjs --schemas dist/a2ui --wire dist/binding-wire.json
node tests/wire.mjs --schemas dist/a2ui --wire dist/generative-wire.json
node tests/wire.mjs --schemas dist/a2ui --wire dist/hiboard-wire.json
node tests/wire.mjs --schemas dist/a2ui --wire dist/exported-panel.jsonl
A2UI_SCHEMAS=dist/a2ui node --test tests/blocks-wire.test.mjs
```

macOS 上可以用 `shasum -a 256 -c`。校验不一致时先比较上游变更。浏览器的各份样例由 `npm run test:ui` 生成，宿主消息由 `npm run test:sdk` 生成。测试模式仅供合成数据。消息可能含本地输入，禁止将原始演练记录当作正式遥测上传。

原型通过 `createSurface` 下发根组件和初始数据，`updateDataModel` 更新字段，`updateComponents` 替换对应组件定义，`deleteSurface` 回收离开的页面。`action` 携带组件 ID、时间和操作参数。运行位置、工作区和会话标识在适配器外层核对，不扩展官方消息的顶层字段。
