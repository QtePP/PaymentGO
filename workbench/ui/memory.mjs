import { box, row, col, txt, title, btn, tap, ico, field, tag, meter } from "./dsl.mjs";

export const memoryIcons = [
  "mic",
  "message-square",
  "square",
  "bookmark",
  "plus",
  "check",
  "arrow-right",
  "hard-drive",
  "download",
  "trash-2",
  "rotate-ccw",
  "x",
  "clock-3",
  "file-audio",
  "circle-check",
];

const channels = {
  audio: [
    "mic",
    "连续录音",
    "麦克风与系统声音合在一个文件，跨日不分段。",
    "已向参与人说明用途和保存范围，并获得同意。应用运行且授权有效时持续录制，可随时停止。",
  ],
  welink: [
    "message-square",
    "WeLink 定向记录",
    "仅限发给员工助手的消息和获授权的卡片。",
    "仅保存本次演练中主动转交的工作摘要。关闭后不再接收，不回补私人消息。",
  ],
};
const pageSize = 20;
const capacity = 2000;
const secondsPerMB = 250;
const scopeKey = (req) => [req.workspaceId, req.id, req.version].join("|");
const displayMB = (seconds) => (seconds / secondsPerMB).toFixed(1);
const elapsed = (seconds) => Math.floor(seconds / 3600) + " 时 " + Math.floor((seconds % 3600) / 60) + " 分";
const storedTime = (mem) => mem.files.reduce((sum, f) => sum + f.seconds, 0);
const currentFile = (mem) => (mem.audio ? mem.files[0] : null);
const belongs = (mem, who) => !!who && (!mem.owner || mem.owner === who);
const entriesFor = (mem, req) => mem.entries.filter((e) => e.scope === scopeKey(req));
const pendingFor = (mem, req) => (mem.pending?.scope === scopeKey(req) ? mem.pending : null);
const selectedFor = (mem, req) => {
  const items = entriesFor(mem, req);
  return items.find((item) => item.id === mem.selected) || items[0];
};

/** Local samples only. No timer, media access, messaging API or disk I/O. */
export function initMemory() {
  return {
    owner: "",
    audio: false,
    welink: false,
    files: [],
    entries: [],
    pending: null,
    selected: "",
    index: false,
    indexPage: 0,
    serial: 0,
  };
}

function stopAudio(mem, state = "已保存") {
  const f = currentFile(mem);
  if (f) f.status = state;
  mem.audio = false;
}
function enableAudio(mem) {
  if (storedTime(mem) >= capacity * secondsPerMB) return "演练空间不足，请先清理已保存的文件索引";
  mem.audio = true;
  mem.indexPage = 0;
  mem.files.unshift({
    id: "PG-M" + String(++mem.serial).padStart(3, "0") + ".webm",
    seconds: 0,
    status: "录制中",
  });
}
function simulateTime(mem, seconds) {
  const f = currentFile(mem);
  if (!f) return;
  const room = capacity * secondsPerMB - storedTime(mem);
  f.seconds += Math.min(room, seconds);
  if (seconds >= room) {
    stopAudio(mem);
    return "模拟容量已满，已保存并停止。请先清理本机索引。";
  }
}
function saveEntry(mem, req, kind) {
  const meeting = kind === "meeting";
  const f = meeting ? currentFile(mem) : null;
  const n = ++mem.serial;
  const condition = req.acceptance?.[0] || req.summary || req.title;
  const item = {
    id: "M-" + String(n).padStart(3, "0"),
    scope: scopeKey(req),
    kind,
    source: meeting ? "会议书签" : kind === "card" ? "WeLink · 定向卡片" : "评审样例",
    ref: f?.id || "",
    time: f?.seconds || 0,
    summary:
      kind === "card"
        ? "员工助手收到复核请求。请核对「" + req.title + "」的验收条件。"
        : "「" + req.title + "」评审建议优先确认以下条件。" + condition,
    todo: kind === "card" ? "请测试复核后补充本次证据" : "与 " + req.owner + " 核对验收条件并更新测试清单",
    done: false,
  };
  mem.entries.unshift(item);
  mem.selected = item.id;
  mem.index = false;
}
function stale() {
  return "当前内容已变化，请重新选择。";
}

/** Each confirmation is bound to one member, workspace, version and item. */
export function memoryAction(mem, req, who, name, ctx = {}) {
  if (!belongs(mem, who)) return "请使用当前成员的工作记忆";
  if (name === "memory.stop") {
    mem.pending = null;
    stopAudio(mem);
    mem.welink = false;
    return "已停止模拟录音和定向记录";
  }
  if (!req?.workspaceId || !req.id || !req.version) return "请先选择需求工作区";
  const scope = scopeKey(req);
  const prev = pendingFor(mem, req);
  const selected = selectedFor(mem, req);
  const current = currentFile(mem);
  const channel = ctx.channel;
  const open = (type, params = {}) => {
    mem.pending = { type, scope, nonce: ++mem.serial, ...params };
  };
  if (ctx.scope && ctx.scope !== scope) return stale();
  mem.owner = who;
  mem.pending = null;
  switch (name) {
    case "memory.toggle":
      if (!Object.hasOwn(channels, channel)) return stale();
      if (mem[channel]) {
        if (channel === "audio") stopAudio(mem);
        else mem.welink = false;
        return "已关闭" + channels[channel][1];
      }
      open("consent", { channel });
      break;
    case "memory.accept":
      if (prev?.type !== "consent" || prev.channel !== channel || ctx.nonce !== prev.nonce || mem[channel])
        return stale();
      if (channel === "audio") return enableAudio(mem);
      mem.welink = true;
      break;
    case "memory.cancel":
      break;
    case "memory.day":
      if (!current || ctx.file !== current.id) return stale();
      return simulateTime(mem, 86400) || "已模拟继续录制 24 小时，仍为同一文件";
    case "memory.reopen":
      if (!current || current.id !== ctx.file) return stale();
      stopAudio(mem);
      return enableAudio(mem) || "模拟重启完成。已保存上一份记录，授权仍有效，自动开始新文件。";
    case "memory.outage":
      if (!current || ctx.file !== current.id) return stale();
      stopAudio(mem, "待恢复");
      mem.welink = false;
      mem.index = true;
      mem.indexPage = 0;
      return "已模拟断电。请核对上次写入的检查点。";
    case "memory.recover": {
      const f = mem.files.find((f) => f.id === ctx.file && f.status === "待恢复");
      if (!f) return stale();
      f.status = "已恢复检查点";
      return "已保留上次确认位置，中断尾部仍需核实。再次开启将使用新文件。";
    }
    case "memory.mark":
      if (!current || ctx.file !== current.id) return stale();
      if (simulateTime(mem, 300)) return "本机容量已满，已停止演练";
      saveEntry(mem, req, "meeting");
      break;
    case "memory.card":
      if (!mem.welink) return "请先开启 WeLink 定向记录";
      saveEntry(mem, req, "card");
      break;
    case "memory.sample":
      saveEntry(mem, req, "sample");
      break;
    case "memory.index":
      mem.index = !mem.index;
      mem.indexPage = 0;
      break;
    case "memory.page":
      if (!Number.isInteger(ctx.page) || ctx.page < 0) return stale();
      if (mem.index) {
        if (ctx.page * pageSize >= mem.files.length) return stale();
        mem.indexPage = ctx.page;
      } else {
        const note = entriesFor(mem, req)[ctx.page * pageSize];
        if (!note) return stale();
        mem.selected = note.id;
      }
      break;
    case "memory.pick":
      if (!entriesFor(mem, req).some((item) => item.id === ctx.item)) return stale();
      mem.selected = ctx.item;
      break;
    case "memory.field": {
      if (!selected || typeof ctx.value !== "string") return stale();
      const key = ["summary", "todo"].find((k) => ctx.field === "memory." + k + "." + selected.id);
      if (!key) return stale();
      selected[key] = ctx.value.slice(0, key === "summary" ? 800 : 200);
      if (key === "todo") selected.done = false;
      break;
    }
    case "memory.done":
      if (!selected || selected.id !== ctx.item || !selected.todo.trim()) return stale();
      selected.done = !selected.done;
      break;
    case "memory.review":
    case "memory.export":
    case "memory.remove":
      if (!selected || selected.id !== ctx.item) return stale();
      if (name !== "memory.remove" && !selected.summary.trim()) return "请先填写摘要";
      open(name.slice(7), { item: selected.id });
      break;
    case "memory.removeFile":
      if (!mem.files.some((f) => f.id === ctx.file && f !== current)) return stale();
      open("removeFile", { file: ctx.file });
      break;
    case "memory.confirm":
      if (!prev || prev.nonce !== ctx.nonce) return stale();
      if (prev.type === "remove" && selected && selected.id === prev.item) {
        mem.entries = mem.entries.filter((e) => e !== selected);
        mem.selected = entriesFor(mem, req)[0]?.id || "";
        return "已删除这条摘要与待办，保留文件索引";
      }
      if (prev.type === "removeFile" && prev.file !== current?.id) {
        mem.files = mem.files.filter((f) => f.id !== prev.file);
        if (mem.indexPage * pageSize >= mem.files.length) mem.indexPage = Math.max(0, mem.indexPage - 1);
        return "已清理模拟文件索引，保留独立摘要";
      }
      return stale();
  }
}

function switchPanel(mem, req, key) {
  const [icon, label, text, disclosure] = channels[key];
  const active = mem[key];
  const pending = pendingFor(mem, req);
  const explaining = pending?.type === "consent" && pending.channel === key;
  const scope = scopeKey(req);
  const file = currentFile(mem)?.id;
  return col(
    "mem-channel gap12",
    row(
      "between",
      row("gap8", ico(icon, 18, "blue"), title(label, 3)),
      btn(active ? "已开启" : "已关闭", "memory.toggle", { channel: key, scope }, "mem-switch", "", {
        pressed: active,
        label: (active ? "关闭" : "开启") + label,
      }),
    ),
    txt(text, "sub"),
    explaining &&
      col(
        "mem-disclose gap8",
        txt(disclosure),
        row(
          "wrap",
          btn(
            "同意并开启演练",
            "memory.accept",
            { channel: key, scope, nonce: pending.nonce },
            "btn primary sm",
            "check",
          ),
          btn("取消", "memory.cancel", {}, "btn sm"),
        ),
      ),
    active &&
      (key === "audio"
        ? row(
            "wrap gap6",
            btn("标记此刻", "memory.mark", { file, scope }, "btn sm", "bookmark"),
            btn("快进 24 小时", "memory.day", { file, scope }, "btn sm", "clock-3"),
            btn("模拟重启", "memory.reopen", { file, scope }, "btn quiet sm", "rotate-ccw"),
            btn("模拟断电", "memory.outage", { file, scope }, "btn quiet sm"),
          )
        : row("wrap", btn("模拟收到定向卡片", "memory.card", { scope }, "btn sm", "message-square"))),
  );
}
function confirmation(pending) {
  return row(
    "wrap",
    btn("确认删除", "memory.confirm", { nonce: pending.nonce }, "btn sm danger", "trash-2"),
    btn("取消", "memory.cancel", {}, "btn sm"),
  );
}
function pager(total, page) {
  const count = Math.ceil(total / pageSize);
  if (count <= 1) return null;
  return row(
    "wrap gap4 between",
    btn("较新", "memory.page", { page: page - 1 }, "btn sm quiet", "", { disabled: page === 0 }),
    txt(page + 1 + " / " + count, "muted small"),
    btn("较早", "memory.page", { page: page + 1 }, "btn sm quiet", "", { disabled: page >= count - 1 }),
  );
}
function fileIndex(mem, pending) {
  const secs = storedTime(mem);
  return col(
    "mem-index gap16",
    row("between wrap", title("本机文件索引", 2), tag("容量演练")),
    col(
      "gap6",
      row(
        "wrap between",
        txt("已用 " + displayMB(secs) + " MB / " + capacity + " MB", "strong"),
        txt("32 kbit/s 估算，每天约 345.6 MB", "muted small"),
      ),
      meter((100 * secs) / (capacity * secondsPerMB)),
    ),
    txt("本机保存至本人清理。这里只显示演练文件名和检查点，不生成音频文件。", "sub"),
    !mem.files.length && txt("还没有录音索引。开启模拟录音后可在此核对。", "mem-hint"),
    pager(mem.files.length, mem.indexPage),
    mem.files
      .slice(mem.indexPage * pageSize, (mem.indexPage + 1) * pageSize)
      .map((f) =>
        col(
          "mem-file gap8",
          row(
            "wrap between",
            row("gap8", ico("file-audio"), txt(f.id, "strong")),
            tag(f.status, f.status === "待恢复" ? "amber" : f === currentFile(mem) ? "red" : "plain"),
          ),
          row(
            "wrap between",
            txt("已确认 " + elapsed(f.seconds) + " · " + displayMB(f.seconds) + " MB", "sub small"),
            row(
              "wrap gap6",
              f.status === "待恢复" && btn("恢复检查点", "memory.recover", { file: f.id }, "btn sm primary"),
              f !== currentFile(mem) &&
                btn("清理索引", "memory.removeFile", { file: f.id }, "btn sm quiet", "trash-2"),
            ),
          ),
          f.status === "已恢复检查点" && txt("待核对中断尾部。下次录制从新文件开始。", "amber small"),
          pending?.type === "removeFile" &&
            pending.file === f.id &&
            row("mem-disclose between wrap", txt("清理这份模拟文件？保留已整理的摘要。"), confirmation(pending)),
        ),
      ),
  );
}
function noteEditor(mem, req, pending, item) {
  const ctx = { item: item.id, scope: scopeKey(req) };
  const review = pending?.item === item.id ? pending.type : "";
  return col(
    "mem-editor gap12",
    row(
      "wrap between",
      row("gap8", title("工作摘要", 3), tag(item.source, "blue")),
      txt(item.id, "small mono muted"),
    ),
    item.ref &&
      txt(
        item.ref + " · " + elapsed(item.time) + (mem.files.some((f) => f.id === item.ref) ? "" : " · 索引已清理"),
        "small muted",
      ),
    field("memory.summary." + item.id, item.summary, "编辑本次摘要", {
      label: "工作摘要",
      multiline: true,
      rows: 3,
      maxLength: 800,
    }),
    row(
      "wrap between",
      title("我的待办", 4),
      btn(
        item.done ? "已完成，重新打开" : "标记完成",
        "memory.done",
        ctx,
        "btn quiet sm",
        item.done ? "circle-check" : "check",
        { pressed: item.done, disabled: !item.todo.trim() },
      ),
    ),
    field("memory.todo." + item.id, item.todo, "写下一个后续动作", { label: "我的待办", maxLength: 200 }),
    review === "review" &&
      col(
        "mem-disclose gap8",
        txt("仅把以下摘要放入 " + req.id + " 的本机会话草稿", "strong"),
        txt(item.summary.trim(), "mem-preview"),
        row(
          "wrap",
          btn(
            "确认填入草稿",
            "memory.insert",
            { id: req.id, text: item.summary.trim() },
            "btn primary sm",
            "arrow-right",
          ),
          btn("取消", "memory.cancel", {}, "btn sm"),
        ),
        txt("不附带录音或待办，发送前仍可修改。", "small sub"),
      ),
    review === "export" &&
      col(
        "mem-disclose gap8",
        row("between wrap", title("导出预览 · 模拟", 4), btn("关闭", "memory.cancel", {}, "btn sm quiet", "x")),
        txt(
          [
            req.id + " · " + req.version,
            item.summary.trim(),
            item.todo.trim() ? (item.done ? "[已完成] " : "[待办] ") + item.todo.trim() : "",
          ].join("\n"),
          "mem-preview",
        ),
        txt("仅预览本条文本，未写入文件。", "small sub"),
      ),
    review === "remove" &&
      row("mem-disclose between wrap", txt("删除这条摘要和待办？录音索引不受影响。"), confirmation(pending)),
    !review &&
      row(
        "wrap gap6",
        btn("预览会话草稿", "memory.review", ctx, "btn primary sm", "arrow-right", {
          disabled: !item.summary.trim(),
        }),
        btn("模拟导出", "memory.export", ctx, "btn sm", "download", { disabled: !item.summary.trim() }),
        btn("删除", "memory.remove", ctx, "btn sm quiet", "trash-2"),
      ),
  );
}
export function memoryView(mem, req, who) {
  if (!belongs(mem, who) || !req?.workspaceId || !req.id || !req.version) return txt("请切换至本人的需求工作区。");
  const file = currentFile(mem);
  const pending = pendingFor(mem, req);
  const selected = selectedFor(mem, req);
  const notes = entriesFor(mem, req);
  const page = selected ? Math.floor(notes.indexOf(selected) / pageSize) : 0;
  const on = mem.audio || mem.welink;
  return col(
    "mem-root gap16",
    row(
      "mem-state between wrap",
      row(
        "wrap gap8",
        title("工作记忆", 2),
        tag("离线演练"),
        file && tag("模拟录音中 · " + elapsed(file.seconds), "red"),
        mem.welink && tag("定向记录已开", "blue"),
      ),
      on && btn("全部停止", "memory.stop", {}, "btn sm danger", "square"),
    ),
    col(
      "gap6",
      txt("演练只使用样例，不访问麦克风、系统声音或实际消息。", "sub"),
      file &&
        txt(
          file.id +
            " · " +
            displayMB(file.seconds) +
            " MB · 应用运行时持续，退出时保存。授权仍有效时，重启后自动开始。",
          "small mono red",
        ),
    ),
    box("mem-channels", switchPanel(mem, req, "audio"), switchPanel(mem, req, "welink")),
    row(
      "wrap between",
      row(
        "wrap gap8",
        title(mem.index ? "本机存储" : "本次需求", 3),
        !mem.index && tag(req.id + " · " + req.version),
      ),
      row(
        "wrap gap6",
        !mem.index && btn("添加评审样例", "memory.sample", { scope: scopeKey(req) }, "btn sm", "plus"),
        btn(
          mem.index ? "回到本次需求" : "存储与恢复 · " + displayMB(storedTime(mem)) + " MB",
          "memory.index",
          {},
          "btn sm",
          mem.index ? "bookmark" : "hard-drive",
        ),
      ),
    ),
    mem.index
      ? fileIndex(mem, pending)
      : selected
        ? box(
            "mem-content",
            col(
              "mem-timeline gap4",
              pager(notes.length, page),
              notes
                .slice(page * pageSize, (page + 1) * pageSize)
                .map((n) =>
                  tap(
                    "mem-item" + (n.id === selected.id ? " is-picked" : ""),
                    "memory.pick",
                    { scope: scopeKey(req), item: n.id },
                    row(
                      "between",
                      txt(n.source, "strong"),
                      txt(n.done ? "已完成" : "待跟进", n.done ? "small green" : "small muted"),
                    ),
                    txt(n.summary || "待填写摘要", "mem-snippet"),
                  ),
                ),
            ),
            noteEditor(mem, req, pending, selected),
          )
        : col(
            "mem-start gap8",
            ico("bookmark", 22, "blue"),
            title("还没有这条需求的摘要", 3),
            txt("先添加一条评审样例，试试编辑摘要、整理待办和确认会话草稿。", "sub"),
          ),
  );
}
