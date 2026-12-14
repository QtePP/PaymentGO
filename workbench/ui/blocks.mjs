import { box, col, row, node, title, btn, tap, check, tag, txt, ico, avatar, meter } from "./dsl.mjs";

const toTab = {
  prototype: "交互原型",
  artifacts: "需求交付物",
  evidence: "测试验收",
  device: "真机联调",
  trace: "运行轨迹",
  decision: "协同决策",
  session: "继续对话",
  tree: "层级专家树",
  library: "门户库",
};
const tones = { passed: "green", failed: "red", warning: "amber", ok: "green" };
const toneFor = (text) =>
  tones[text] ||
  (/未通过|不一致|失败|缺失|超时|异常|阻塞|错误|错序/.test(text)
    ? "red"
    : /待|需核|等待/.test(text)
      ? "amber"
      : /确认|成功|已|通过|完成|就绪/.test(text)
        ? "green"
        : "plain");
export function blockAction(state, name, c) {
  const key = c.path;
  if (!/^[0-9.]+$/.test(key)) return;
  state[key] ??= {};
  const part = state[key];
  if (name === "block.choose") part.selected = c.index;
  if (name === "block.check") {
    part.done ??= {};
    part.done[c.index] = !c.checked;
  }
  if (name === "block.row") part.row = part.row === c.index ? null : c.index;
  if (name === "block.sort") {
    part.asc = part.sort === c.index ? !part.asc : true;
    part.sort = c.index;
    part.row = null;
  }
  if (name === "block.chart") part.bar = !part.bar;
  if (name === "block.page") part.page = c.page;
}
const progress = (n, count) =>
  row(
    "ab-pips",
    Array.from({ length: count }, (_, i) => txt("", "ab-pip " + (i < n ? "lit" : ""))),
  );
function part(b, state, scope, path, preview) {
  const own = state[path] || {},
    ctx = { ...scope, path };
  const klass = "ab-" + b.type + " accent-" + b.tone;
  const h = b.title && title(b.title, 3);
  const items = b.items;
  const field = (action, context) => (preview ? { ...context, preview: true } : context);
  switch (b.type) {
    case "heading":
      return col("ab-heading gap4", title(b.title, 2), b.text && txt(b.text, "sub"));
    case "note":
      return row(klass + " start", ico("info", 16), col("gap4", h, txt(b.text)));
    case "code":
      return col("ab-block gap6", h, node("Code", { text: b.text, cls: "ab-code" }));
    case "hero":
      return row(
        klass + " between",
        col(
          "grow gap8",
          row("wrap gap6", tag(b.badge, "ab-theme"), txt(b.body, "small sub")),
          title(b.title, 2),
          row(
            "wrap gap4",
            b.tags.map((v) => txt(v, "ab-chip")),
          ),
        ),
        col("ab-figure center gap4", txt(b.value, "ab-number"), txt(b.caption, "small sub")),
      );
    case "split":
      return box(
        klass + " ab-cols-" + b.cols.length,
        b.cols.map((children, i) =>
          col(
            "gap12",
            children.map((child, k) => part(child, state, scope, path + "." + i + "." + k, preview)),
          ),
        ),
      );
    case "chips":
      return row(
        klass + " wrap",
        h,
        items.map((it) => tag(it, b.tone)),
      );
    case "metrics":
      return col(
        "gap8",
        h,
        box(
          "ab-metrics",
          items.map((it) =>
            col(
              "ab-stat gap4",
              txt(it.label, "small sub"),
              txt(it.value, "ab-number " + toneFor(it.value)),
              it.sub && txt(it.sub, "small muted"),
            ),
          ),
        ),
      );
    case "progress":
      return col("ab-block", row("between", h, tag(b.value + "%", b.tone)), meter(b.value));
    case "chart": {
      const range = Math.max(...b.points.map(Math.abs)) || 1;
      return col(
        "ab-block ab-chart gap8",
        row(
          "between wrap",
          h,
          btn(
            own.bar ? "折线图" : "柱状图",
            "block.chart",
            field("chart", ctx),
            "btn sm quiet",
            own.bar ? "chart-line" : "chart-column",
          ),
        ),
        own.bar
          ? box(
              "ab-bars",
              b.points.map((v, i) =>
                col(
                  "gap4 grow",
                  txt(v, "mono small"),
                  meter((100 * Math.abs(v)) / range),
                  txt(b.labels?.[i] || i + 1, "small muted"),
                ),
              ),
            )
          : [
              node("Sparkline", { points: b.points, cls: "trend-graph" }),
              row(
                "between wrap",
                b.points.length <= 10
                  ? b.points.map((v, i) =>
                      col("gap0 center", txt(v, "strong"), txt(b.labels?.[i] || i + 1, "muted small")),
                    )
                  : [
                      txt(b.labels?.[0] || b.points[0], "muted"),
                      txt(b.points.length + " 个采样点", "small sub"),
                      txt(b.labels?.at(-1) || b.points.at(-1), "muted"),
                    ],
              ),
            ],
      );
    }
    case "tool": {
      const destination = Object.hasOwn(toTab, b.target) && b.target;
      return col(
        klass + " gap12",
        row(
          "between wrap",
          row("gap6", box("ab-live"), txt("阶段工具", "ab-kicker"), tag(scope.phase || "演练", "blue")),
          btn(
            "对话轨迹",
            "tab.open",
            { id: scope.id, kind: "trace", key: scope.key || "main" },
            "btn quiet sm link",
            "activity",
          ),
        ),
        row("wrap start", title(b.title, 2), b.body && txt(b.body, "sub small grow")),
        col(
          "gap6",
          items.map((it) =>
            row(
              "ab-tool-row",
              box("ab-live"),
              txt(it.label, "strong"),
              txt(it.value, "sub grow"),
              it.sub && txt(it.sub, "small " + toneFor(it.sub)),
            ),
          ),
        ),
        destination &&
          row(
            "wrap gap6",
            btn(
              "打开" + toTab[destination],
              "tab.open",
              { id: scope.id, kind: destination },
              "btn sm primary",
              "layers",
            ),
            btn(
              "和助手对话",
              "tab.open",
              { id: scope.id, kind: "session", key: scope.key || "main", demo: true },
              "btn quiet sm link",
              "messages-square",
            ),
          ),
      );
    }
    case "people":
      return col(
        "ab-block",
        h,
        items.map((it) =>
          col(
            "ab-person gap4",
            txt(it.label, "muted small"),
            row("gap8", avatar(it.value), col("gap0", txt(it.value, "strong"), txt(it.sub, "sub small"))),
          ),
        ),
      );
    case "versions":
    case "steps":
      return col(
        "ab-block " + klass,
        h,
        items.map((it, n) =>
          row(
            "ab-step start",
            txt(b.type === "versions" ? "" : String(n + 1).padStart(2, "0"), "ab-step-no"),
            col(
              "gap4 grow",
              row("between wrap", txt(it.label, "strong"), it.value && tag(it.value, toneFor(it.value))),
              it.sub && txt(it.sub, "small sub"),
            ),
          ),
        ),
      );
    case "bullets":
      return col(
        "ab-block gap8",
        h,
        items.map((v, n) => row("start gap8", txt(n + 1, "ab-index"), txt(v, "sub"))),
      );
    case "pairs":
      return col(
        "ab-block gap6",
        h,
        items.map((it) =>
          row(
            "ab-pair between start",
            txt(it.label, "sub small"),
            col("gap0", txt(it.value, "strong"), it.sub && txt(it.sub, "small muted")),
          ),
        ),
      );
    case "checklist": {
      const checked = items.map((_, i) => own.done?.[i] ?? b.checked?.includes(i) ?? false);
      const count = checked.filter(Boolean).length;
      return col(
        "ab-block gap12",
        row(
          "between",
          h,
          row("gap6", progress(count, items.length), txt(count + " / " + items.length, "muted small")),
        ),
        items.map((item, i) =>
          check(
            item,
            checked[i],
            "block.check",
            field("check", { ...ctx, index: i, checked: checked[i] }),
            "check ab-check",
          ),
        ),
      );
    }
    case "choice":
      return col(
        "ab-block gap12",
        h,
        b.body && txt(b.body, "sub"),
        box(
          "ab-choice",
          items.map((item, i) =>
            tap(
              (own.selected ?? b.selected) === i ? "ab-selected" : "",
              "block.choose",
              field("choose", { ...ctx, index: i }),
              row(
                "between",
                txt(item.label, "strong"),
                ico((own.selected ?? b.selected) === i ? "circle-check" : "circle", 16),
              ),
              (item.sub || item.value) && txt(item.sub || item.value, "small sub"),
            ),
          ),
        ),
      );
    case "table": {
      let list = b.rows.map((v, i) => ({ v, i }));
      if (own.sort !== undefined)
        list.sort(
          (a, z) => a.v[own.sort].localeCompare(z.v[own.sort], "zh-CN", { numeric: true }) * (own.asc ? 1 : -1),
        );
      const n = Math.min(own.page || 0, Math.max(0, Math.ceil(list.length / 6) - 1));
      const page = list.slice(6 * n, 6 * n + 6);
      return col(
        "ab-block gap8",
        row("between", h, txt("共 " + list.length + " 行", "small muted")),
        box(
          "ab-scroll",
          box(
            "ab-table ab-width-" + b.columns.length,
            b.columns.map((name, i) =>
              tap(
                "ab-th",
                "block.sort",
                field("sort", { ...ctx, index: i }),
                txt(name),
                ico(i === own.sort ? (own.asc ? "arrow-up" : "arrow-down") : "chevrons-up-down", 13),
              ),
            ),
            page.map(({ v, i }) =>
              v.map((val) =>
                tap(
                  "ab-td " + (i === own.row ? "ab-is-selected" : ""),
                  "block.row",
                  field("row", { ...ctx, index: i }),
                  txt(val, toneFor(val)),
                ),
              ),
            ),
          ),
        ),
        list.length > 6 &&
          row(
            "end",
            btn("上一页", "block.page", { ...ctx, page: n - 1 }, "btn sm", "chevron-left", { disabled: n === 0 }),
            btn("下一页", "block.page", { ...ctx, page: n + 1 }, "btn sm", "chevron-right", {
              disabled: 6 * (n + 1) >= list.length,
            }),
          ),
        b.rows[own.row] &&
          col(
            "soft-block gap6",
            b.columns.map((label, i) => row("between wrap", txt(label, "muted small"), txt(b.rows[own.row][i]))),
          ),
      );
    }
    default:
      return null;
  }
}
export function panelView(blocks, state, scope, preview = false) {
  return col(
    "ab-root gap12",
    blocks.map((b, i) => part(b, state, scope, "" + i, preview)),
  );
}
