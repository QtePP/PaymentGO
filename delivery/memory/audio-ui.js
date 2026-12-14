/** Foreground, opt-in user controls. The standalone HTML cannot access capture hardware. */
const wmKey = document.body.dataset.localMemory || "";
const wmNative = !!wmKey;
let wmFiles = [],
  wmFree = null,
  wmProblem = "",
  wmPreferred = false,
  wmLockRelease = null;
const wmPrefKey = "paymentgo-mic-consent-v1";
const wmSize = (bytes) =>
  bytes >= 1e9
    ? (bytes / 1e9).toFixed(2) + " GB"
    : bytes >= 1e6
      ? (bytes / 1e6).toFixed(1) + " MB"
      : Math.round(bytes / 1024) + " KB";
async function wmRequest(path, payload, headers = {}) {
  if (!wmNative) throw Error("独立 HTML 只作演练，请用本机版。");
  const binary = payload instanceof Blob;
  const response = await fetch("/v1/" + path, {
    method: payload === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: {
      "X-PaymentGo": wmKey,
      ...(payload === undefined
        ? {}
        : { "Content-Type": binary ? "application/octet-stream" : "application/json" }),
      ...headers,
    },
    body: payload === undefined ? undefined : binary ? payload : JSON.stringify(payload),
    signal: AbortSignal.timeout(16000),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(Error(data.error || "本机服务未响应。"), { status: response.status });
  return data;
}
async function wmAcquire(tab, automatic, signal) {
  if (!wmNative || window.top !== window || !isSecureContext || document.visibilityState !== "visible")
    throw Error("只有前台的本机窗口可开始录音。");
  if (
    !navigator.mediaDevices ||
    !globalThis.MediaRecorder ||
    !MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
  )
    throw Error("当前浏览器不支持 WebM / Opus。");
  let context,
    output,
    inputs = [],
    released = false;
  function collect(stream) {
    if (signal.aborted) {
      stream.getTracks().forEach((t) => t.stop());
      throw Error("已取消请求。");
    }
    inputs.push(...stream.getTracks());
  }
  function release() {
    if (released) return;
    released = true;
    for (const track of [...inputs, ...(output?.getTracks() || [])]) track.stop();
    if (context) void context.close().catch(() => {});
  }
  signal.addEventListener("abort", release, { once: true });
  try {
    if (automatic) {
      const permission = await navigator.permissions.query({ name: "microphone" });
      if (permission.state !== "granted") throw Error("麦克风需要使用者重新授权。");
    }
    signal.throwIfAborted();
    if (tab) {
      context = new AudioContext();
      const display = await navigator.mediaDevices.getDisplayMedia({
        audio: true,
        video: true,
        preferCurrentTab: false,
        systemAudio: "exclude",
        selfBrowserSurface: "exclude",
      });
      collect(display);
      const video = display.getVideoTracks()[0];
      const chosen = video?.getSettings().displaySurface;
      display.getVideoTracks().forEach((t) => t.stop());
      inputs = inputs.filter((t) => t.kind === "audio");
      if (chosen !== "browser" || !inputs.length)
        throw Error("仅支持用户选择并共享声音的浏览器标签页，已停止本次请求。");
    }
    const microphone = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 }, video: false });
    collect(microphone);
    if (!wmPreferred || document.visibilityState !== "visible") throw Error("启动请求已取消或窗口已切换。");
    if (tab) {
      await context.resume();
      if (context.state !== "running") throw Error("音频混合器没有启动。");
      const dest = context.createMediaStreamDestination();
      for (const track of inputs) {
        const gain = context.createGain();
        gain.gain.value = 0.58;
        context
          .createMediaStreamSource(new MediaStream([track]))
          .connect(gain)
          .connect(dest);
      }
      output = dest.stream;
    } else output = microphone;
    return { kind: tab ? "microphone+tab" : "microphone", stream: output, tracks: inputs, release };
  } catch (error) {
    release();
    throw error;
  }
}
const wmRecorder = recordingController({
  acquire: wmAcquire,
  create: (stream) =>
    new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 32000 }),
  request: (path, data, meta) =>
    wmRequest(
      "audio/" + path,
      data,
      meta ? { "X-Sequence": String(meta.seq), "X-Elapsed-Ms": String(meta.elapsed) } : {},
    ),
  notify: (snap) => {
    wmPaintBar(snap);
    if (["off", "blocked", "interrupted"].includes(snap.phase)) {
      wmLockRelease?.();
      wmLockRelease = null;
      void wmRefreshFiles();
    }
  },
});
function wmActive() {
  return ["recording", "requesting", "saving"].includes(wmRecorder.snapshot().phase);
}
function wmMicStatus(a) {
  if (!wmNative) return "需本机版";
  if (wmProblem) return wmProblem;
  return {
    off: wmPreferred ? "将随应用启动" : "录音已关闭",
    blocked: "已开启 · 需授权",
    interrupted: "已中断",
    requesting: "请求授权中",
    saving: "正在保存",
    recording: "录音中",
  }[a.phase];
}
function wmPaintBar(a = wmRecorder.snapshot()) {
  const on = a.phase === "recording";
  if (el("mic-bar")) {
    el("mic-bar").className = "mic-bar " + a.phase;
    el("mic-bar").innerHTML =
      `<span class="mic-dot"></span><span>${safe(wmMicStatus(a))}</span>${on ? `<b>${clockLabel(a.elapsed)}</b>` : ""}`;
  }
  if (el("mic-stop")) el("mic-stop").hidden = !["recording", "requesting"].includes(a.phase);
  if (el("wm-timer")) el("wm-timer").textContent = clockLabel(a.elapsed);
  if (el("wm-space")) el("wm-space").textContent = wmSize(a.bytes) + " 已写入";
  if (el("wm-issue")) el("wm-issue").textContent = a.warning || wmProblem;
  if (el("wm-mic-detail"))
    el("wm-mic-detail").textContent =
      wmMicStatus(a) + (on ? (a.source === "microphone+tab" ? " · 麦克风和共享标签页" : " · 麦克风") : "");
  if (el("wm-mic-toggle")) el("wm-mic-toggle").setAttribute("aria-checked", String(wmPreferred));
  if (el("wm-file-name")) el("wm-file-name").textContent = a.filename || "尚无本次录音";
  if (el("wm-retry")) el("wm-retry").hidden = !(wmPreferred && !wmActive());
  if (el("wm-mark")) el("wm-mark").disabled = !on;
  if (el("wm-safe-close")) el("wm-safe-close").disabled = !on;
  if (el("wm-file-name") && a.phase === "off" && a.bytes > 0)
    el("wm-file-name").textContent = "已保存 · " + a.filename;
  if (on) document.title = "● 录音 " + clockLabel(a.elapsed) + " · PaymentGo";
  else if (document.title.startsWith("●")) document.title = "PaymentGo · 工作记忆";
}
async function wmRefreshFiles() {
  if (!wmNative) return;
  try {
    const data = await wmRequest("audio");
    wmFiles = data.recordings;
    wmFree = data.freeBytes;
    if (el("wm-archive")) el("wm-archive").innerHTML = wmArchive();
  } catch (error) {
    if (el("wm-issue")) el("wm-issue").textContent = "无法读取本机索引。";
  }
}
function wmArchive() {
  if (!wmFiles.length) return '<div class="empty">暂无本地文件。</div>';
  return wmFiles
    .map(
      (
        f,
      ) => `<div class="local-row"><div><b>${safe(f.name)}</b><small>${wmSize(f.bytes)}　${clockLabel(f.elapsed)}　${f.marks.filter((m) => m.kind === "bookmark").length} 个书签　${f.integrity === "indexed" ? (f.state === "closed" ? "已关闭" : f.state === "writing" ? "正在写入" : "异常中断") : "需检查文件"}${f.marks.some((m) => m.kind === "possible-gap" || m.kind === "muted") ? " · 可能有缺口" : ""}</small></div>
 ${btn("索引", "wm-index:" + f.id, "link")}${f.state === "writing" ? "" : btn("删除", "wm-delete:" + f.id, "plain")}</div>`,
    )
    .join("");
}
function wmConfirmStart() {
  if (!wmNative) {
    openPanel(
      "在本机版开启录音",
      "<p>此单文件仅演练工作记忆。请在获准的电脑上打开随包的 PaymentGo-Memory.exe。当前页面不会访问声音设备。</p>",
      btn("知道了", "close", "primary"),
    );
    return;
  }
  if (wmActive()) return;
  openPanel(
    "开启随应用自动录音",
    `<p>此后打开本机 PaymentGo，若权限仍有效，将自动使用麦克风。保持窗口运行即可持续录音，跨午夜不切文件。顶部始终显示录音指示与停止键。</p>
 <div class="note"><b>保存到当前 Windows 用户目录</b><p>%LOCALAPPDATA%\\PaymentGo\\Memory</p><p>每次连续录音保存为一个 WebM 文件，约 346 MB / 天。文件未额外加密，默认保留至手动删除。当前剩余 ${wmFree === null ? "空间待检查" : wmSize(wmFree)}。</p></div>
 <label class="option"><input type="checkbox" id="wm-tab-audio"><span>本次同时录入选定的会议标签页声音<small>浏览器会要求手选标签页并共享音频。只保存声音，不保存画面。下次启动只开启麦克风。</small></span></label>
 <label class="option"><input type="checkbox" id="wm-consent"><span>我了解自动录音设置，仅在所有参与者知情同意且获准录音的场合开启。环境变化时我会及时关闭。</span></label>`,
    back() + btn("开启并开始录音", "wm-start", "primary"),
  );
}
async function wmStartAudio(tab = false, automatic = false) {
  if (wmActive() || !wmNative) return;
  wmProblem = "";
  if (!automatic) {
    try {
      localStorage.setItem(wmPrefKey, "on");
      wmPreferred = true;
    } catch (error) {
      throw Error("无法保存本机偏好，录音未开始。");
    }
  }
  if (!wmPreferred) return;
  const run = async (lock) => {
    if (!lock) {
      wmProblem = "其他窗口持有录音任务";
      wmPaintBar();
      return;
    }
    if (!wmPreferred) return;
    const gate = new Promise((resolve) => {
      wmLockRelease = resolve;
    });
    await wmRecorder.start(tab, automatic);
    await gate;
  };
  if (navigator.locks) {
    void navigator.locks.request("PaymentGoMemoryRecorder", { ifAvailable: true }, run).catch(() => {
      wmProblem = "无法获得录音使用权";
      wmPaintBar();
    });
  } else {
    wmProblem = "浏览器缺少窗口互斥能力";
    wmPaintBar();
  }
}
async function wmStopAudio(keep = false) {
  if (!keep) {
    wmPreferred = false;
    wmProblem = "";
    try {
      localStorage.removeItem(wmPrefKey);
    } catch (error) {
      wmProblem = "请检查浏览器中的自动启动偏好。";
    }
  }
  await wmRecorder.stop();
  wmPaintBar();
}
function wmInitAudio() {
  if (!wmNative) return;
  window.addEventListener("storage", (event) => {
    if (event.key === wmPrefKey && !event.newValue) {
      wmPreferred = false;
      void wmStopAudio();
    }
  });
  window.addEventListener("pagehide", () => {
    if (wmActive()) void wmRecorder.stop("exit");
  });
  window.addEventListener("beforeunload", (e) => {
    if (wmActive()) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  setInterval(() => wmRecorder.tick(), 1000);
  setInterval(() => {
    if (page === "memory" && wmTab === "privacy" && wmActive()) void wmRefreshFiles();
  }, 10000);
  void wmRefreshFiles();
  try {
    wmPreferred = localStorage.getItem(wmPrefKey) === "on";
  } catch (error) {
    wmProblem = "本机偏好不可用";
  }
  if (wmPreferred) {
    const boot = () => {
      if (document.visibilityState === "visible") {
        document.removeEventListener("visibilitychange", boot);
        void wmStartAudio(false, true);
      }
    };
    document.addEventListener("visibilitychange", boot);
    boot();
  }
  wmPaintBar();
}
