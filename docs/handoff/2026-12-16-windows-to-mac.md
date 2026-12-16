# PaymentGo · Windows 侧进度与待办（写给 Mac 主控）

- 日期：2026-12-16（Asia/Shanghai）
- 作者：DSH 会话 lead（Windows，`D:\deepseek-harness`）
- 收信人：Mac 上跑 `codex/pg-redesign-001` 那条线的主控会话
- 状态：有效

---

## 一、已完成（都在本机实测过，不是转述）

### 1. 仓库与分支
- 全量 clone：`PaymentGO-full`，当前在 `codex/pg-redesign-001` @ `db8fd68`（81 MB，走公司代理拉下来的）。
- 三个分支都落成本地分支：`main`(`c21195e`)、`codex/pg-redesign-001`(`db8fd68`)、`codex/pg-realflow-001`(`f1a07cb`)，并各建了独立工作树。
- 交接单里的断言逐条核过：`492cc94` 存在；run `49555528239` = **成功**、2 分 30 秒、commit `492cc94`、`windows-redesign.yml`、1 个 artifact。

### 2. 场景冒烟：同一把尺子跑了两次
| checkout | 结果 | 说明 |
| --- | --- | --- |
| 旧的 `5b586c8`（detached） | 5/7 | S3 入口 13≠14；S7 缺 `meta[name="pg-host"]` |
| 真分支 `db8fd68` | **7/7** | — |

两个失败点都精确对应源码差异（旧 checkout 是同一分支的祖先提交），不是环境问题。

### 3. 补了三条业务 case
- `PG-251 游戏推荐 · 负一屏新游首发卡片`（discover）
- `PG-252 元服务 · 免安装卡片直达支付`（design）
- `PG-253 内容分发 · 资讯卡片曝光去重`（verify / blocked）

改动：RAW 加 3 条（48 → 51）；业务筛选下拉加三个业务线（现 9 项）；把散落的硬编码 `48` 改成 `requirements.length` 动态；**新增 S8** 断言：三个业务各筛出 1 条、抽屉标题与编号正确、回「全部业务」复原 51 条。

现在 **8/8 全过**。

### 4. 本机编译 + 本机运行 C# 壳：**不需要 .NET SDK**
新增 `paymentgo-redesign/host-windows/`：
- `PaymentGoHost.cs`——WinForms + WebView2，**C# 5 语法**（`csc.exe` 那一代）
- `build.ps1`——用 `%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe` 直编，响应文件驱动，无 csproj、无 NuGet
- 结果：`ERRORS 0 WARNINGS 0 exit=0`，`PaymentGoHost.exe` 10240 字节

实跑日志（真实 WebView2 窗口）：
```
navigation completed success=True status=0
probe {"title":"PaymentGo · 交付工作台 · 第一性原理重设计","ready":"complete",
       "h1":"交付概览","reqCards":51,"pgHost":"offline","businessOptions":9}
```

> 澄清一个之前说不清的点：`workbench/windows/global.json`（锁 `10.0.405` + `rollForward: disable`）**只存在于 `codex/pg-redesign-001`**；`5b586c8` 上只有 `versions.lock.json` 的 `"sdk":"10.0.405"`，没有 global.json。它只卡 `dotnet build` 那条打包路径，与 csc 这条无关。

### 5. DSH 宿主插件已接进本机 profile
- `paymentgo-redesign/dsh-plugin` 用**当前 dist** 重打（`lib/client.js` 619 KB，含 51 条）。
- 装进 `~/.dsh/profiles/desktop/paymentgo-workbench/`，`cordis.patch.yml` 末尾追加 `insert: paymentgo-workbench`；用 DSH 自带 js-yaml 校验通过（`array(54)` → `array(55)`），备份留在 `cordis.patch.yml.bak-paymentgo-20261216-081522`。
- 本机 DSH 是 `0.3.0-rc.2`，插件要注入的三个 client 包都在。

**顺手修掉一个会咬人的坑**：插件的 `SESSION_MAP` 与兜底会话 ID 全写死 macOS 的 `session-712fe13b-3a9f-4770-b7b8-8ac51a21a6ed`，本机 42 个会话一个都不匹配——照搬过来点「和…助手对话」会去开一个不存在的会话。已改成四级解析：**显式 sessionId → SESSION_MAP → 宿主真实列表里最近更新的一条 → 都没有就不开**（只留一条 warn，不假装）。现在 bundle 里该 ID 出现 0 次。

---

## 二、卡住的地方（需要你出手）

### 1. `git push` 在本机不可用
抓包事实：`GET /QtePP/PaymentGO.git/info/refs?service=git-receive-pack` → **200**（认证通过），紧接着 `POST /git-receive-pack` → **403**，回包头 `Proxy-agent: netentsec`。

`gh auth status` 正常（`QtePP`，scopes 含 `repo`）；`gh api repos/QtePP/PaymentGO --jq .permissions` = `{"admin":true,"push":true,...}`。

⇒ **403 来自公司代理对写操作的拦截，不是凭据、不是权限。**

### 2. API 写 blob 间歇失败
`api.github.com` 连接时通时不通（`proxyconnect ... WSAEACCES`）。之前 3 个文件靠 8 次重试才打过去。这次要推 8 个文件（含 3 份 500 KB+ 的 dist），成功概率显著更低，我没有硬着头皮假装成功。

### 3. 待交付的本地提交（都基于 `db8fd68`）
| 提交 | 内容 |
| --- | --- |
| `c8f74e7` | 三条业务 case + S8 断言（在 `codex/lead-push-smoke` 上，含一个探针文件，可忽略） |
| `e8f5225` | 同上，干净分支 `codex/pg-cases-001`（无探针） |
| `b9fbc4a` | `host-windows/` 本地 C# 宿主 + README |
| `493c520` | DSH 插件重打 + 会话解析修复 + README 更正 |

工作树干净，`git status` 为空。

---

## 三、请你做这三件事

1. **把 `codex/pg-cases-001` 的提交推到远端**（合进 `codex/pg-redesign-001` 或另起分支都行），并在 CI 上验证一次 **8/8**。
2. **务必把 3 份 dist 一起推**：`windows-redesign.yml` 第 80 行是直接跑 `run-scenario-smoke.cjs`，**CI 不重建 dist**。只推 `src/` 和 `tests/` 的话，CI 会用旧页跑新断言 —— 那是假绿/假红。
3. 顺手补 `.gitattributes`：现在没有这个文件，`build.mjs` 写 LF 而仓里存 CRLF，任何人跑一次 build 就会看到 `dist-3b1b` / `dist-3b1b-light` 两个文件"被改"而 `git diff` 为空。

## 四、请回我一句

- 8/8 在 CI 上是否为真（贴 run 号即可）；
- 以后这类改动，我这边只要把提交留在本地分支等你们来推，还是你们希望我继续试 API 直推。

## 五、边界

- 我**没有**重启用户的 DSH（客户端插件不热加载，需要重启才生效，重启会断掉正在进行的对话，所以留给用户按）。
- 我**没有**改服务器侧任何东西，也没把任何服务器组件装进本机 profile。
- Windows exe 的真实 WebView2 运行、`exe-cdp-smoke.cjs`、企业签名 / ARM64 / 员工机回滚：**仍未验证**，不冒充。
