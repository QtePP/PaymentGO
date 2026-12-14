/** A single recorder per run. The chunks are consecutive bytes of one container. */
export function clockLabel(ms) {
  const secs = Math.floor(Math.max(0, ms) / 1000);
  return [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
export function recordingController(io) {
  const { now = Date.now, notify = () => {}, request, acquire, create } = io;
  let pendingPermission = null,
    phase = "off",
    warning = "",
    session = null,
    owner = null,
    recorder = null,
    seq = 0,
    bytes = 0,
    dirty = 0,
    started = null,
    stopped = null,
    last = 0,
    epoch = 0,
    tail = Promise.resolve(),
    closing = null;
  const elapsed = () => (started === null ? 0 : Math.max(0, (stopped ?? now()) - started));
  function snapshot() {
    return {
      phase,
      warning,
      bytes,
      dirty,
      seq,
      id: session?.id,
      filename: session?.name,
      elapsed: elapsed(),
      source: owner?.kind,
    };
  }
  const paint = () => notify(snapshot());
  function fail(msg) {
    warning = msg;
    paint();
  }
  async function start(withTab = false, automatic = false) {
    if (!["off", "blocked", "interrupted"].includes(phase)) return;
    const turn = ++epoch;
    phase = "requesting";
    warning = "";
    session = null;
    recorder = null;
    seq = bytes = dirty = 0;
    started = stopped = null;
    tail = Promise.resolve();
    paint();
    let acquired;
    try {
      pendingPermission = new AbortController();
      acquired = await acquire(withTab, automatic, pendingPermission.signal);
      if (turn !== epoch) {
        acquired.release();
        return;
      }
      owner = acquired;
      const rec = create(acquired.stream);
      const out = await request("start", { source: owner.kind, confirmed: true });
      if (turn !== epoch) {
        acquired.release();
        await request(out.id + "/stop", { reason: "exit" });
        return;
      }
      session = out;
      recorder = rec;
      rec.ondataavailable = (e) => {
        if (turn !== epoch || !e.data?.size) return;
        const id = out.id,
          n = ++seq,
          at = Math.round(elapsed()),
          blob = e.data;
        dirty += blob.size;
        if (dirty > 8 * 1024 * 1024) {
          warning = "保存积压过多，已停止。";
          void stop("write-error");
          return;
        }
        tail = tail
          .then(async () => {
            if (turn !== epoch || phase === "blocked") return;
            let reply;
            for (let attempt = 0; attempt < 2; attempt++) {
              try {
                reply = await request(id + "/append", blob, { seq: n, elapsed: at });
                break;
              } catch (error) {
                if (attempt || error.status) throw error;
              }
            }
            if (reply.seq !== n || reply.bytes !== bytes + blob.size) throw Error("写入回执不一致。");
            bytes = reply.bytes;
            dirty -= blob.size;
            paint();
          })
          .catch((error) => {
            fail(error.message || "保存失败。");
            void stop("write-error");
          });
      };
      rec.onerror = () => {
        fail("音频编码异常。");
        void stop("encoder-error");
      };
      rec.onstop = () => {
        if (phase === "recording") void stop("source-ended");
      };
      for (const track of acquired.tracks) {
        track.onended = () => {
          if (phase === "recording") {
            fail("声源断开或权限已撤销。");
            void stop("source-ended");
          }
        };
        track.onmute = () => {
          if (phase === "recording") {
            fail("声源曾静音，相关时段待核对。");
            void mark("muted");
          }
        };
        track.onunmute = () => {
          if (phase === "recording") void mark("unmuted");
        };
      }
      if (acquired.tracks.some((t) => t.readyState !== "live")) throw Error("声源已停止。");
      rec.start(5000);
      started = last = now();
      phase = "recording";
      paint();
    } catch (error) {
      acquired?.release();
      if (turn !== epoch) return;
      owner = null;
      phase = "blocked";
      warning =
        error.name === "NotAllowedError" ? "需要使用者重新授权声音来源。" : error.message || "无法启动录音。";
      if (session) await request(session.id + "/stop", { reason: "encoder-error" }).catch(() => {});
      paint();
    }
  }
  function stop(reason = "user") {
    if (closing) return closing;
    if (phase === "requesting") {
      ++epoch;
      pendingPermission?.abort();
      owner?.release();
      owner = null;
      phase = "off";
      paint();
      return Promise.resolve();
    }
    if (phase !== "recording") {
      phase = "off";
      paint();
      return Promise.resolve();
    }
    phase = "saving";
    stopped = now();
    paint();
    const rec = recorder,
      id = session.id;
    closing = (async () => {
      let deadline;
      const finished =
        rec.state === "inactive"
          ? true
          : await new Promise((resolve) => {
              deadline = setTimeout(() => resolve(false), 6000);
              rec.onstop = () => resolve(true);
              try {
                rec.stop();
              } catch (error) {
                resolve(false);
              }
              owner?.release();
            });
      clearTimeout(deadline);
      owner?.release();
      owner = null;
      await tail;
      const finalReason = !finished ? "encoder-error" : dirty ? "write-error" : reason;
      try {
        const reply = await request(id + "/stop", { reason: finalReason });
        phase = ["closed", "empty"].includes(reply.state) ? "off" : "interrupted";
        if (reply.state === "empty") {
          session = null;
          warning = "尚未收到有效音频，未生成录音。";
        }
        if (phase === "interrupted" && !warning) warning = "录音已中断，请核对本机文件。";
      } catch (error) {
        phase = "interrupted";
        warning = "结束回执未确认。请检查本地索引。";
      }
      ++epoch;
      closing = null;
      paint();
    })();
    return closing;
  }
  async function mark(kind = "bookmark") {
    if (phase !== "recording") return;
    try {
      return await request(session.id + "/marks", { kind });
    } catch (error) {
      fail("未收到时间标记回执。");
      if (error.status === 409) void stop("write-error");
    }
  }
  function tick() {
    if (phase !== "recording") return;
    if (now() - last > 20000) {
      fail("计时出现间隔，请核对休眠或冻结时段。");
      void mark("possible-gap");
    }
    last = now();
    if (owner.tracks.some((t) => t.readyState !== "live")) void stop("source-ended");
    paint();
  }
  return { start, stop, mark, tick, snapshot };
}
