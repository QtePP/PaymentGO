/** Offline examples. Only the contents of raw are passed to the inference engine. */
export const samples = [
  {
    name: "端云回归差异",
    raw: JSON.stringify(
      {
        标题: "折叠屏与直板机 · 消息卡片回归",
        摘要: "工作台收到了两份设备报告，需复核一处字段差异。",
        预期事件: "8 条",
        端侧实报: "8 条",
        云端入库: "7 条",
        对照记录: [
          { 场景: "直板机", 端侧: "卡片曝光 × 4", 云侧: "卡片曝光 × 4", 判定: "一致" },
          { 场景: "折叠屏", 端侧: "入口点击 × 3", 云侧: "入口点击 × 3", 判定: "一致" },
          { 场景: "横竖屏切换", 端侧: "入口重绘 × 1", 云侧: "未见记录", 判定: "待查", 定位: "第 8 个事件" },
        ],
        核查清单: [
          { 事项: "按相同操作序列对齐端云记录", 完成: true },
          { 事项: "检查第 8 个事件的发送批次", 完成: false },
          { 事项: "请测试同事复核来源与统计窗口", 完成: false },
        ],
      },
      null,
      2,
    ),
  },
  {
    name: "SLA 趋势",
    raw: "时段,P95 延迟 (ms),可用率,并发请求\n08:00,85,99.99%,120\n09:00,92,99.98%,218\n10:00,131,99.96%,421\n11:00,204,99.89%,681\n12:00,157,99.94%,529\n13:00,106,99.98%,302\n14:00,80,100%,183",
  },
  {
    name: "版本取舍",
    raw: JSON.stringify(
      {
        标题: "新版入口，先验证哪一种？",
        摘要: "首轮只放一个入口，目标是降低误触。以下是待评估的候选设计。",
        候选方案: [
          { 名称: "就地展开", 优点: "保持阅读位置", 代价: "需要验证列表滚动跳动" },
          { 名称: "底部半屏", 优点: "可预览更多信息", 代价: "需适配软键盘和折叠屏" },
          { 名称: "独立详情页", 优点: "支持独立分享", 代价: "多一次页面切换" },
        ],
        评审清单: ["核对误触率的分母", "覆盖折叠屏内外屏切换", "补齐退出与回退路径"],
      },
      null,
      2,
    ),
  },
  {
    name: "活动排期",
    raw: [
      "# 周末市集 · 展位调整",
      "场地入口临时移至东侧，优先安排需要电源的摊位。",
      "",
      "| 展区 | 已报名 | 有电源 |",
      "| --- | ---: | ---: |",
      "| 插画 | 18 | 4 |",
      "| 咖啡 | 9 | 9 |",
      "| 旧书 | 15 | 1 |",
      "",
      "## 现场准备",
      "- [x] 与主办方确认入口变更",
      "- [ ] 给咖啡区补一张用电图",
      "- [ ] 更新参展指引",
    ].join("\n"),
  },
  {
    name: "发布接力",
    raw: JSON.stringify(
      {
        标题: "城市天气组件 · 灰度窗口",
        进度步骤: [
          { 步骤: "产物核对", 状态: "已完成", 说明: "确认端云版本一致" },
          { 步骤: "小范围灰度", 状态: "执行中", 说明: "10% 设备可见" },
          { 步骤: "扩大范围", 状态: "等待复核", 说明: "需观察 2 小时" },
        ],
        观察指标: { 单位时间请求量: [21, 38, 49, 53, 44, 56, 71], 缓存命中率: "96.20%" },
      },
      null,
      2,
    ),
  },
];

const limit = {
  input: 48_000,
  blocks: 16,
  depth: 5,
  keys: 64,
  cols: 8,
  rows: 20,
  items: 12,
  points: 48,
  text: 500,
};
const isObject = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const scalar = (x) => x === null || typeof x !== "object";
const isId = (key) =>
  /(?:identifier|版本|标识|单号|序号|编号|日期|时间|电话|编码|邮编|工号|(?:^|[_ .-])(?:id|version|year|date|ts|time|code|phone))$/i.test(
    key,
  ) || /(?:Id|ID)$/.test(key);
const isAxis = (key) =>
  /(?:日期|时段|时间|时刻|月份|季度|星期|周次|轮次|年份|天数|序号|时间戳|小时|^日$|^月$|^周$|^(?:t|x|[a-z_]*(?:date|timestamp|time|day|hour|week|month|year|period|round))$)/i.test(
    key,
  );
const optionKey = /方案|候选|选项|备选|可选|options?|choices?|alternatives?|candidates?/i;
const taskKey = /清单|待办|检查项|核对项|待确认|checklist|todos?|tasks?/i;
const stepKey = /步骤|进程|进度|过程|阶段|时间线|流程|工作流|timeline|steps?|stages?|workflow/i;
const stateKey = /^(?:状态|结果|进度|state|status|value|result)$/i;
const labelKey =
  /^(?:方案|任务|事项|检查项|选项|标题|名称|名字|步骤|阶段|动作|title|name|label|task|item|text|step|stage|option|action)$/i;
const checkedKey = /^(?:已选|已勾选|完成|已完成|checked|done|completed)$/i;
const join = (a, b) => (a ? a + " · " + b : b);

function quantity(v) {
  if (typeof v === "number") return Number.isFinite(v) ? { value: v, unit: "" } : null;
  if (typeof v !== "string") return null;
  const m = /^([+-]?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*([%‰°℃\p{L}]+(?:\/[\p{L}]+)?)?$/u.exec(v.trim());
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || Math.abs(n) > Number.MAX_SAFE_INTEGER) return null;
  return { value: n, unit: m[2] || "" };
}

function parseJSON(text) {
  // Preserve long identifiers and formatted decimals when source lexemes are available.
  return JSON.parse(text, (_key, value, ctx) => {
    if (typeof value === "number" && ctx?.source && String(value) !== ctx.source) return ctx.source;
    return value;
  });
}

// RFC-style quoted values, escaped quotes and quoted line breaks. Reject uneven prose.
function delimited(text, separator) {
  let quoted = false,
    closed = false,
    field = "",
    row = [];
  const rows = [];
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          closed = true;
          quoted = false;
        }
      } else if (c === undefined) return null;
      else field += c;
      continue;
    }
    if (c === separator || c === "\n" || c === undefined) {
      row.push(closed ? field : field.trim());
      field = "";
      closed = false;
      if (c !== separator) {
        if (row.length > 1 || row[0]) rows.push(row);
        row = [];
      }
    } else if (c === '"' && !field.trim() && !closed) {
      quoted = true;
      field = "";
    } else if (closed) {
      if (!/\s/.test(c)) return null;
    } else field += c;
  }
  if (rows.length < 2 || rows[0].length < 2 || rows.some((r) => r.length !== rows[0].length)) return null;
  return rows;
}
const cells = (line) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((v) => v.trim().replaceAll("\\|", "|"));
const heading = /^#{1,6}\s+(.+)$/;
const checkLine = /^[-*+]\s+\[([ xX])\]\s+(.+)$/;
const ordered = /^(\d+)[.)、]\s*(.+)$/;
const bullet = /^[-*+•]\s+(.+)$/;
const pair = /^([^:\n：]{1,36})[:：]\s*(.+)$/;
function lineType(line) {
  if (!line) return "blank";
  if (heading.test(line)) return "heading";
  if (checkLine.test(line)) return "check";
  if (ordered.test(line)) return "ordered";
  if (bullet.test(line)) return "bullet";
  if (pair.test(line) && !/^\w+:\/\//.test(line)) return "pairs";
  return "text";
}

/** Turn unknown observations into a bounded display description, never an executable action. */
export function inferBlocks(raw) {
  const blocks = [];
  let truncated = false,
    size = 0;
  const warn = () => {
    truncated = true;
  };
  function slice(a, count) {
    if (a.length > count) warn();
    return a.slice(0, count);
  }
  function display(value) {
    let text;
    if (scalar(value)) text = String(value);
    else {
      try {
        text = JSON.stringify(value);
      } catch {
        text = "[内容无法展开]";
        warn();
      }
    }
    if (text === undefined) return "—";
    return text.length <= limit.text ? text : slice(text, limit.text - 1) + "…";
  }
  function add(type, body) {
    if (blocks.length >= limit.blocks) {
      warn();
      return;
    }
    const block = { type, ...body };
    const length = JSON.stringify(block).length;
    if (size + length > limit.input) {
      warn();
      return;
    }
    size += length;
    blocks.push(block);
  }
  function chart(title, items, labels) {
    if (items.length < 2) return false;
    const vals = slice(items, limit.points).map(quantity);
    if (vals.some((v) => !v || v.unit !== vals[0].unit)) return false;
    const unit = vals[0].unit;
    if (unit && !title.includes(unit)) title += " (" + unit + ")";
    add("chart", {
      title: display(title),
      points: vals.map((v) => v.value),
      ...(labels ? { labels: labels.slice(0, vals.length).map(display) } : {}),
    });
    return true;
  }
  function table(title, head, body) {
    if (!body.length) {
      add("bullets", { title: title || "列名", items: slice(head, limit.items).map(display) });
      return;
    }
    const width = Math.max(head.length, ...body.slice(0, limit.rows).map((r) => r.length));
    if (!width) {
      add("note", { text: display(join(title, display(body))) });
      return;
    }
    if (width > limit.cols) warn();
    const columns = Array.from({ length: Math.min(width, limit.cols) }, (_, i) =>
      display(head[i] || "列 " + (i + 1)),
    );
    const rows = slice(body, limit.rows).map((row) =>
      columns.map((_, i) => (Object.hasOwn(row, i) ? display(row[i]) : "—")),
    );
    const x = columns.findIndex((k) => isAxis(k));
    if (x >= 0) {
      const labels = rows.map((row) => row[x]);
      for (let i = 0; i < columns.length; i++) {
        if (
          i !== x &&
          !isId(columns[i]) &&
          chart(
            join(title, columns[i]),
            rows.map((row) => row[i]),
            labels,
          )
        )
          break;
      }
    }
    add("table", { title: display(title || "明细"), columns, rows });
  }
  function facts(items) {
    const metrics = [],
      pairs = [];
    for (const [k, v] of slice(items, limit.items)) {
      const target = quantity(v) && !isId(k) ? metrics : pairs;
      target.push({ label: display(k), value: display(v) });
    }
    if (metrics.length) add("metrics", { items: metrics });
    if (pairs.length) add("pairs", { title: "字段", items: pairs });
  }
  function sequence(xs, name, depth) {
    const title = display(name || "列表");
    if (!xs.length) {
      add("note", { text: display(join(name, "[]")) });
      return;
    }
    const first = slice(xs, limit.points);
    if (
      !isId(name) &&
      !optionKey.test(name) &&
      !taskKey.test(name) &&
      !stepKey.test(name) &&
      first.every(scalar) &&
      chart(name || "数列", first)
    )
      return;
    if (first.every(Array.isArray)) {
      table(name, [], first);
      return;
    }
    const keyed = first.every(isObject);
    const rows = first.slice(0, limit.items);
    const info = rows.map((item) => {
      const keys = isObject(item) ? Object.keys(item) : [];
      const label = keys.find((k) => labelKey.test(k));
      const state = keys.find((k) => stateKey.test(k));
      const checked = keys.find((k) => checkedKey.test(k) && typeof item[k] === "boolean");
      return { item, keys, label, state, checked };
    });
    const specific = first.every(scalar) || (keyed && info.every((t) => t.label));
    const semantic =
      specific &&
      (taskKey.test(name) || optionKey.test(name) || stepKey.test(name) || info.every((t) => t.checked));
    if (first.length > limit.items && (!keyed || semantic)) warn();
    const text = (t) => display(t.label ? t.item[t.label] : t.item);
    const rest = (t, skip) =>
      display(
        t.keys
          .filter((k) => !skip.includes(k))
          .map((k) => k + " " + display(t.item[k]))
          .join(" · "),
      );
    if (specific && (taskKey.test(name) || info.every((t) => t.checked))) {
      const checked = [];
      const items = info.map((t, i) => {
        if (t.checked && t.item[t.checked]) checked.push(i);
        return display([text(t), rest(t, [t.label, t.checked])].filter(Boolean).join(" · "));
      });
      add("checklist", { title, items, checked });
    } else if (specific && optionKey.test(name)) {
      add("choice", { title, items: info.map((t) => ({ label: text(t), detail: rest(t, [t.label]) })) });
    } else if (specific && stepKey.test(name)) {
      add("steps", {
        title,
        items: info.map((t) => ({
          label: text(t),
          value: t.state ? display(t.item[t.state]) : "",
          sub: rest(t, [t.label, t.state]),
        })),
      });
    } else if (keyed) {
      const keys = Array.from(new Set(first.flatMap((row) => Object.keys(row))));
      const cells = slice(keys, limit.cols);
      if (keys.length) {
        table(
          name,
          keys,
          first.map((item) => {
            const row = [];
            cells.forEach((k, i) => {
              if (Object.hasOwn(item, k)) row[i] = item[k];
            });
            return row;
          }),
        );
      } else add("note", { text: display(join(name, display(xs))) });
    } else if (first.every(scalar)) {
      add("bullets", { title, items: rows.map(display) });
    } else {
      for (const [i, x] of rows.entries()) {
        if (blocks.length >= limit.blocks) {
          warn();
          break;
        }
        visit(x, join(name, "第 " + (i + 1) + " 项"), depth + 1);
      }
    }
  }
  // Pair parallel x/y arrays only if their lengths match. The key is part of the labels' meaning.
  function axes(v, keys) {
    const consumed = new Set();
    const x = keys.find(
      (k) =>
        (isAxis(k) || /^(?:labels|标签|横轴|刻度)$/i.test(k)) &&
        Array.isArray(v[k]) &&
        v[k].length >= 2 &&
        v[k].slice(0, limit.points).every(scalar),
    );
    if (!x) return consumed;
    for (const y of keys) {
      const values = v[y];
      if (
        y === x ||
        !Array.isArray(values) ||
        values.length !== v[x].length ||
        isId(y) ||
        taskKey.test(y) ||
        optionKey.test(y)
      )
        continue;
      if (chart(join(x, y), values, v[x])) {
        consumed.add(x);
        consumed.add(y);
      }
    }
    return consumed;
  }
  function visit(v, name = "", depth = 0) {
    if (blocks.length >= limit.blocks) {
      warn();
      return;
    }
    if (depth > limit.depth) {
      warn();
      add("note", { text: display(join(name, display(v))) });
      return;
    }
    if (Array.isArray(v)) {
      sequence(v, name, depth);
      return;
    }
    if (!isObject(v)) {
      if (name || quantity(v)) facts([[name || "数值", v]]);
      else add("note", { text: display(v) });
      return;
    }
    const keys = slice(Object.keys(v), limit.keys);
    if (!keys.length) {
      add("note", { text: display(join(name, "{}")) });
      return;
    }
    const title = keys.find((k) => /^(?:标题|title)$/i.test(k) && typeof v[k] === "string" && v[k].trim());
    const body = title && keys.find((k) => /^(?:摘要|body|summary)$/i.test(k) && typeof v[k] === "string");
    if (title || name)
      add("heading", {
        title: display(title ? join(name, v[title]) : name),
        ...(body ? { body: display(v[body]) } : {}),
      });
    facts(keys.filter((k) => k !== title && k !== body && scalar(v[k])).map((k) => [k, v[k]]));
    const consumed = axes(v, keys);
    for (const key of keys) {
      if (scalar(v[key]) || consumed.has(key)) continue;
      if (blocks.length >= limit.blocks) {
        warn();
        break;
      }
      visit(v[key], display(key), depth + 1);
    }
  }
  function markdown(text) {
    const lines = text.split("\n").map((line) => line.trim());
    let topic = "";
    const isTable = (i) =>
      lines[i]?.includes("|") &&
      lines[i + 1]?.includes("|") &&
      cells(lines[i + 1]).every((v) => /^:?-{3,}:?$/.test(v));
    for (let i = 0; i < lines.length; ) {
      if (blocks.length >= limit.blocks) {
        warn();
        break;
      }
      if (isTable(i)) {
        const head = cells(lines[i]);
        i += 2;
        const rows = [];
        while (lines[i]?.includes("|") && !isTable(i)) rows.push(cells(lines[i++]));
        table(topic, head, rows);
        continue;
      }
      const kind = lineType(lines[i]);
      if (kind === "blank") {
        i++;
        continue;
      }
      if (kind === "heading") {
        topic = display(lines[i++].match(heading)[1]);
        add("heading", { title: topic });
        continue;
      }
      const group = [lines[i++]];
      while (i < lines.length && lineType(lines[i]) === kind && !isTable(i)) group.push(lines[i++]);
      const subset = slice(group, limit.items);
      if (kind === "check") {
        const checked = [];
        const items = subset.map((line, ix) => {
          const m = line.match(checkLine);
          if (m[1] !== " ") checked.push(ix);
          return display(m[2]);
        });
        add("checklist", { title: topic || "待办", items, checked });
      } else if (kind === "bullet") {
        sequence(
          subset.map((v) => v.match(bullet)[1]),
          topic,
          0,
        );
      } else if (kind === "ordered") {
        add("steps", {
          title: topic || "步骤",
          items: subset.map((line) => {
            const [, label, value] = line.match(ordered);
            return { label, value: display(value) };
          }),
        });
      } else if (kind === "pairs" && group.length >= 2) {
        facts(subset.map((line) => line.match(pair).slice(1)));
      } else add("note", { text: display(group.join("\n")) });
    }
  }
  if (typeof raw === "string") {
    const text = raw
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n")
      .trim();
    if (text.length > limit.input)
      return [{ type: "note", tone: "amber", text: "内容超过 48,000 个字符，请缩小范围再试。" }];
    const fence = /^\x60{3}(?:json|csv|tsv|markdown|md)?\s*\n([\s\S]+)\n\x60{3}$/i.exec(text);
    const value = fence ? fence[1].trim() : text;
    if (!value) return [{ type: "note", text: "暂无内容。" }];
    if (/^[\[{]/.test(value)) {
      let parsed;
      try {
        parsed = parseJSON(value);
      } catch {
        add("note", { text: "内容不是完整 JSON，已按原文显示。", tone: "amber" });
        add("note", { text: display(value) });
      }
      if (!blocks.length) visit(parsed);
    } else {
      const delimitedRows =
        value.includes("\n") && !/^[ \t]*(?:#|\||[-*+]\s)/m.test(value)
          ? ["\t", ",", ";"].reduce((rows, s) => rows || (value.includes(s) && delimited(value, s)), null)
          : null;
      if (delimitedRows) {
        const colNames = delimitedRows[0];
        const hasHeader = colNames.every((v) => v && !quantity(v)) && new Set(colNames).size === colNames.length;
        table("", hasHeader ? colNames : [], hasHeader ? delimitedRows.slice(1) : delimitedRows);
      } else if (quantity(value)) visit(value);
      else markdown(value);
    }
  } else if (raw === undefined) return [{ type: "note", text: "暂无内容。" }];
  else visit(raw);
  if (truncated) {
    blocks.length = Math.min(blocks.length, limit.blocks - 1);
    blocks.push({
      type: "note",
      tone: "amber",
      text: "内容较多，当前只展示部分字段、条目或文本。请缩小范围查看完整内容。",
    });
  }
  return blocks.length ? blocks : [{ type: "note", text: "暂无内容。" }];
}
