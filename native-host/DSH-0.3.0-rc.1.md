# Windows 宿主的 DSH 升级核对

本轮核对了 macOS 安装包和上游 `dsh-v0.3.0-rc.1`。未验证 Windows 上的具体构建、DshClient 或 WebView2 页面。对照时先记下实际版本及文件摘要，保留正在使用的配置和运行时。

## 三处容易误判的地方

- [Connection 的单次 RPC 信封](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/connection/src/rpc-schema.ts#L35-L46) 仍有 `client-request`、`rpcId`、`method` 和 `payload`。[Host](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/connection/src/rpc-host.ts#L261-L277) 校验外层信封，[Gateway 客户端](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/api/gateway/src/client/index.ts#L460) 将命名参数放入 `payload.args`。单搜 Gateway 文件无法判断信封是否改变。
- [多路流路径](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/api/gateway/src/stream-protocol.ts#L8) 仍为 `/api/remote.mux`。还需核对跟随请求、首帧、后续事件顺序、取消与重连。
- [Client Modules](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/modules/src/index.ts#L654) 生成 `__DSH_BOOT__`，通过 [webserver/index-inject](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/client/modules/src/index.ts#L737-L739) 注册。仍需在目标宿主中核对页面加载与模块初始化。

## 目标机对照清单

先在获准的隔离环境中用原客户端分别运行旧版与目标版。仅用专门创建的测试数据。下表按 RC 的 [Session Controller](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.1/packages/api/session-controller/src/index.ts) 和随包方法描述生成，其他版本重新核对。

| 方法 | 命名参数 | 验收观察 |
| --- | --- | --- |
| `session/list` | `_request`，可传空对象或字符串游标 | 列表及翻页对应预期测试数据 |
| `session/page` | `request.address` | 历史页和游标与测试会话一致 |
| `session/prompt` | `request` 下的 `requestId`、`sessionId`、`mode`、`content` | 先核对受理结果，再核对后续事件。避免重复提交 |
| `session/follow` | `request.address` | 首次快照、连续事件、取消和断线恢复均可核对 |

单次 RPC 同时检查 HTTP、`server-response`、`rpcId` 对应关系和 `result.ok`。出现差异时先确认影响范围，按最小范围适配。现场验收前不要切换正在使用的 Host。回退演练需考虑运行时、插件、配置和数据兼容性，不能仅依赖切换路径。
