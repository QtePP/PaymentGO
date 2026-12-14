import { projectTrace } from "./trace-tools.mjs";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const patch = fileURLToPath(new URL("./rehearsal.cordis.patch.yml", import.meta.url));
const receipts = ["agent/inbox/spliced", "turn/start", "assistant/message", "turn/end"];
const id = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const workspace = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/** Only host configuration may specify module paths. Never take these from a web request. */
async function loadSdk(sdkPath) {
  const entry = sdkPath ?? createRequire(import.meta.url).resolve("@deepseek-ai/dsh-sdk-client");
  if (typeof entry !== "string" || !isAbsolute(entry)) throw new Error("需要 SDK 入口的绝对路径");
  const require = createRequire(entry);
  const { version } = require("@deepseek-ai/dsh-sdk-client/package.json");
  const cli = createRequire(require.resolve("@deepseek-ai/dsh/package.json"));
  const bundle = createRequire(cli.resolve("@deepseek-ai/dsh-sdk-minimal/package.json"));
  if (
    version !== require("@deepseek-ai/dsh/package.json").version ||
    version !== bundle("@deepseek-ai/dsh-tools/package.json").version ||
    version !== require("@deepseek-ai/dsh-llm/package.json").version
  ) {
    throw new Error("SDK、DSH 与模型接口版本不匹配");
  }
  const tools = pathToFileURL(bundle.resolve("@deepseek-ai/dsh-tools")).href;
  const llm = pathToFileURL(require.resolve("@deepseek-ai/dsh-llm")).href;
  const { DeepSeekHarness } = await import(pathToFileURL(entry));
  if (typeof DeepSeekHarness !== "function") throw new Error("SDK 缺少 DeepSeekHarness");
  return { DeepSeekHarness, llm, tools, version };
}

function childOptions(root, llm, tools) {
  const cwd = join(root, "work");
  const home = join(root, "home");
  const temp = join(root, "temp");
  const env = {
    HOME: home,
    USERPROFILE: home,
    PWD: cwd,
    TMPDIR: temp,
    TMP: temp,
    TEMP: temp,
    PATH: dirname(process.execPath),
    DSH_TELEMETRY_DISABLED: "1",
    PAYMENTGO_DSH_LLM: llm,
    PAYMENTGO_DSH_TOOLS: tools,
  };
  if (process.platform === "win32") {
    env.SystemRoot = process.env.SystemRoot ?? "C:\\Windows";
    env.APPDATA = join(home, "AppData", "Roaming");
    env.LOCALAPPDATA = join(home, "AppData", "Local");
  }
  return {
    env,
    cwd,
    processCwd: cwd,
    dshHome: join(home, "dsh"),
    profile: "sdk-minimal",
    patches: [patch],
    provider: "paymentgo-rehearsal",
    model: "local-receipt",
    initializeTimeoutMs: 15000,
    requestTimeoutMs: 15000,
  };
}

function validate({ workspaceId, sessionId, requestId, text, onEvent, onTrace }) {
  if (typeof workspaceId !== "string" || !workspace.test(workspaceId)) throw new Error("工作区编号无效");
  if (
    typeof sessionId !== "string" ||
    !id.test(sessionId) ||
    /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(sessionId)
  )
    throw new Error("会话编号无效");
  if (typeof requestId !== "string" || !id.test(requestId)) throw new Error("请求编号无效");
  if (typeof text !== "string" || !text.trim() || text.length > 16384) throw new Error("消息为空或超过长度限制");
  if (onTrace !== undefined && typeof onTrace !== "function") throw new Error("轨迹处理器无效");
  if (onEvent !== undefined && typeof onEvent !== "function") throw new Error("事件处理器无效");
}

// Each SDK session tree gets a single writer. No raw events, prompt data or model internals reach the UI.
async function send(worker, { workspaceId, sessionId, requestId, text, onEvent, onTrace }) {
  const session =
    worker.saved.has(sessionId) && !worker.loaded.has(sessionId)
      ? await worker.harness.resumeSession(sessionId)
      : worker.harness.session(sessionId);
  worker.loaded.add(sessionId);
  const cwd = await session.getWorkingDirectory();
  if ((await realpath(cwd)) !== worker.cwd) throw new Error("会话的实际目录与已绑定工作区不一致");

  // Keep user input as data even on SDKs that recognize a leading slash as a command.
  const trace = onTrace && projectTrace({ workspaceId, sessionId, requestId, onTrace });
  const prompt = JSON.stringify({ workspaceId, requestId, text, ...(trace && { mode: "trace" }) });
  let next = 0;
  let previousSeq = -1;
  const result = await session.run(prompt, {
    onNotification({ method, params }) {
      if (method !== "session.event" || params.sessionId !== sessionId) return;
      trace?.(params.event);
      const { type, seq } = params.event;
      if (
        type === "assistant/message" &&
        params.event.data.message.content.some((block) => block.type === "tool-call")
      )
        return;
      if (type !== receipts[next]) return;
      if (!Number.isSafeInteger(seq) || seq <= previousSeq) throw new Error("会话事件顺序异常");
      previousSeq = seq;
      next++;
      onEvent?.({ workspaceId, sessionId, requestId, type, seq });
    },
  });
  const end = result.events.findLast((event) => event.type === "turn/end");
  if (
    result.sessionId !== sessionId ||
    next !== receipts.length ||
    end?.data.reason.kind !== "completed" ||
    !result.finalResponse?.trim()
  ) {
    throw new Error("没有收到完整且成功的会话回执");
  }
  worker.saved.add(sessionId);
  return Object.freeze({ sessionId, workspaceId, text: result.finalResponse });
}

/**
 * Create a local fixture backed by real DSH processes. All roots live under a temporary directory.
 * @param {{sdkPath?: string, tempRoot?: string, maxActive?: number}} [options] Host-only configuration.
 * @returns {Promise<object>} A driver with run and close methods.
 */
export async function createDshDriver({
  sdkPath = process.env.PAYMENTGO_DSH_SDK,
  tempRoot = tmpdir(),
  maxActive = 4,
} = {}) {
  if (!isAbsolute(tempRoot)) throw new Error("临时目录需要绝对路径");
  if (!Number.isSafeInteger(maxActive) || maxActive < 1 || maxActive > 32) throw new Error("工作区并发上限无效");
  const { DeepSeekHarness, llm, tools, version } = await loadSdk(sdkPath);
  const root = await mkdtemp(join(tempRoot, "paymentgo-sdk-"));
  const workspaces = new Map();
  const bindings = new Map();
  const requests = new Map();
  const active = new Set();
  let allocating = Promise.resolve();
  let closing;

  async function suspend(worker) {
    // A failed close leaves the slot occupied, preventing a second writer over the same files.
    await worker.harness.close();
    worker.harness = undefined;
    worker.loaded.clear();
    active.delete(worker);
  }

  async function reserve(worker) {
    if (worker.failure) throw worker.failure;
    if (!worker.harness) {
      if (active.size >= maxActive) {
        const idle = Array.from(active).find((other) => !other.inFlight);
        if (!idle) await Promise.race(Array.from(active, (other) => other.inFlight));
        await suspend(idle ?? Array.from(active).find((other) => !other.inFlight));
      }
      if (!worker.options) {
        const options = childOptions(await mkdtemp(join(root, "space-")), llm, tools);
        await Promise.all([options.cwd, options.env.HOME, options.env.TMP].map((path) => mkdir(path)));
        worker.cwd = await realpath(options.cwd);
        worker.options = options;
      }
      worker.harness = new DeepSeekHarness(worker.options);
      active.add(worker);
    }
    const lease = Promise.withResolvers();
    worker.inFlight = lease.promise;
    return () => {
      worker.inFlight = null;
      lease.resolve();
    };
  }

  async function execute(worker, request) {
    // Serialize slot assignment only. Separate workspaces can run in parallel.
    const assignment = allocating.then(() => reserve(worker));
    // execute() reports the original error. Keep the next unrelated allocation runnable.
    allocating = assignment.catch(() => undefined);
    const release = await assignment;
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("运行超时，结果待核对")), 45000);
      });
      return await Promise.race([send(worker, request), timeout]);
    } catch (error) {
      // Receipt unknown. Block replay and further prompts in this workspace until the driver is closed.
      worker.failure = new Error("此工作区的运行结果待核对，已停止后续请求", { cause: error });
      await worker.harness.close();
      throw worker.failure;
    } finally {
      clearTimeout(timer);
      release();
    }
  }

  async function run({ workspaceId, sessionId, requestId, text, onEvent, onTrace }) {
    if (closing) throw new Error("演练运行时已关闭");
    const request = { workspaceId, sessionId, requestId, text, onEvent, onTrace };
    validate(request);
    const key = sessionId.toLowerCase();
    const binding = bindings.get(key);
    if (binding && (binding.workspaceId !== workspaceId || binding.sessionId !== sessionId)) {
      throw new Error("会话已绑定其他工作区，或会话编号大小写不一致");
    }
    const fingerprint = createHash("sha256")
      .update(JSON.stringify([workspaceId, sessionId, text, !!onTrace]))
      .digest("hex");
    const prior = requests.get(requestId);
    if (prior) {
      if (prior.fingerprint !== fingerprint) throw new Error("请求编号已用于其他输入");
      return prior.result;
    }
    bindings.set(key, { workspaceId, sessionId });
    if (!workspaces.has(workspaceId)) {
      workspaces.set(workspaceId, { saved: new Set(), loaded: new Set(), tail: Promise.resolve() });
    }
    const worker = workspaces.get(workspaceId);
    const result = worker.tail.then(() => execute(worker, request));
    // Preserve the original rejection in the request ledger but let the next queued operation check worker.failure.
    worker.tail = result.catch(() => undefined);
    requests.set(requestId, { fingerprint, result });
    return result;
  }

  async function dispose() {
    await Promise.all(Array.from(workspaces.values(), (worker) => worker.tail));
    const settled = await Promise.allSettled(Array.from(active, suspend));
    const failures = settled.filter((record) => record.status === "rejected");
    if (failures.length)
      throw new AggregateError(
        failures.map((record) => record.reason),
        "子进程清理未完成",
      );
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
    workspaces.clear();
    requests.clear();
    bindings.clear();
  }

  return { version, run, close: () => (closing ??= dispose()) };
}
