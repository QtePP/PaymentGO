import { ontologyView, reasoningGuide } from "./semantic.mjs";
import { caseSources, accepts } from "../logic/knowledge.mjs";
import { col, row, box, txt, title, tap, btn, ico, check, tag, field, select, head, empty } from "./dsl.mjs";
import { reqOptions, searchBox, segmented } from "./board.mjs";
import { allCases, findCases, recipe, toolSet } from "../logic/routing.mjs";
import { taskColumns, stages } from "../logic/domain.mjs";

const matches = (q, ...terms) => terms.join(" ").toLowerCase().includes(q.trim().toLowerCase());
export function caseView(db, p, s) {
  const catalog = allCases(db);
  const lib = caseSources.find((x) => x.ref === s.caseGroup);
  const items = catalog.filter(
    (c) => (!lib || accepts(lib, c)) && matches(s.caseSearch, c.id, c.history, c.title, c.lesson, ...c.steps),
  );
  const active = items.find((c) => c.id === s.caseId) || items[0];
  const cached = (id) => p.brain.cache.some((c) => c.id === id);
  const used = db.issues.filter((i) => i.caseId === active?.id || i.run?.caseId === active?.id);
  const tabs = segmented(
    [
      ["team", "团队案例", "book-open"],
      ["ontology", "业务本体 · OWL", "network"],
      ["drafts", "案例回流", "repeat-2"],
      ["local", "本机方法", "hard-drive"],
    ],
    s.caseView,
    "case.switch",
  );
  if (s.caseView === "ontology") return ontologyView(db, s, tabs);
  if (s.caseView === "drafts") {
    return col(
      "gap20",
      head("案例回流", "先核对本次证据，再把能复用的步骤分享给同事。", tabs),
      db.proposals.length
        ? db.proposals.map((d) =>
            col(
              "panel",
              row("between", tag(d.baseId ? "修订 " + d.baseId : "新增案例", "blue"), txt(d.status, "sub")),
              title(d.title, 3),
              txt(d.condition, "muted"),
              txt(d.lesson),
              d.steps.map((t) => row("gap6", ico("check", 14), txt(t))),
              txt(d.reqId + " · " + d.author + " · " + d.history, "small muted"),
              d.status === "待复核" &&
                row(
                  "wrap",
                  btn("复核并发布", "case.publish", { id: d.id }, "btn primary", "check"),
                  btn("退回修改", "case.return", { id: d.id }),
                ),
            ),
          )
        : empty(
            "暂无待复核方法",
            "在专家树中完成子问题的复核，就可以提交新案例或修订版。",
            btn("打开领券专家树", "tab.open", { id: "PG-242", kind: "tree" }),
          ),
    );
  }
  if (s.caseView === "local") {
    return col(
      "gap20",
      head("本机方法", "按需从团队库取回可复用的方法和工具名称。", tabs),
      row(
        "wrap",
        btn("一键同步已复核案例", "case.sync", {}, "btn primary", "refresh-cw", {
          disabled: !p.brain.serverOnline,
        }),
        btn("自动推进设置", "brain.settings", {}, "btn", "settings-2"),
        txt("本机缓存 " + p.brain.cache.length + " / " + catalog.length, "muted"),
      ),
      col(
        "plain-list gap0",
        p.brain.cache.map((c) =>
          tap(
            "case-local",
            "case.view",
            { id: c.id },
            tag(c.id, "blue"),
            txt(c.title, "strong grow"),
            txt(c.tools.map((k) => toolSet[k]).join(" · "), "muted small"),
            ico("chevron-right"),
          ),
        ),
      ),
    );
  }
  const method = active && recipe(active);
  return col(
    "gap20 cases-page",
    head("已复核的团队案例", "按业务条件检索，复用时重新核验本次证据。", tabs),
    box(
      "case-split",
      col(
        "case-search panel gap8",
        select(
          "caseGroup",
          s.caseGroup || "",
          [["", "全部案例库"], ...caseSources.map((c) => [c.ref, c.label])],
          "选择案例库",
        ),
        searchBox("caseSearch", s.caseSearch, "编号、问题或关键词"),
        col(
          "case-rows gap0",
          items.length
            ? items.map((c) =>
                tap(
                  "case-row " + (active === c ? "selected" : ""),
                  "case.select",
                  { id: c.id },
                  txt(c.id + "   ·   " + c.history, "sub small"),
                  txt(c.title),
                ),
              )
            : txt("未找到匹配的案例", "muted pad"),
        ),
      ),
      !active
        ? empty("没有找到方法", "请更换关键词或检查编号。", btn("清空搜索", "case.clear"))
        : col(
            "case-detail panel gap20",
            row(
              "wrap",
              tag(active.id, "blue"),
              txt("成功记录 " + active.history, "sub small"),
              txt(cached(active.id) ? "本机已缓存" : "团队共享 · 样例", "muted small"),
            ),
            title(active.title, 2),
            txt(active.lesson, "sub"),
            reasoningGuide(active, method),
            col(
              "gap8",
              title("引用记录", 3),
              txt("创建任务时只带入案例版本和检查步骤。每次运行单独记录结果。", "sub"),
              used.map((i) =>
                btn(i.id + "  " + i.title, "issue.open", { id: i.id }, "btn quiet link left", "arrow-up-right"),
              ),
            ),
            row(
              "wrap",
              btn("从案例创建 Issue", "issue.new", { caseId: active.id }, "btn primary", "plus"),
              btn("查看会话", "case.history", { id: active.id }, "btn", "git-branch"),
            ),
            row(
              "wrap top-line",
              txt("只读工具", "small sub"),
              method.tools.map((k) => tag(toolSet[k])),
              btn(
                cached(active.id) ? "已缓存" : "取回本机",
                "case.pull",
                { id: active.id },
                "btn quiet sm",
                "download",
                { disabled: cached(active.id) || !p.brain.serverOnline },
              ),
            ),
          ),
    ),
  );
}
export function caseHistory(entry) {
  return col(
    "gap16",
    row("wrap", tag(entry.id, "blue"), txt(entry.history + " · 历史复核摘要", "sub")),
    col(
      "transcript",
      txt("当时的问题", "muted small"),
      title(entry.title, 3),
      txt("当时的复核结果", "muted small"),
      txt(entry.lesson),
      txt("留下的核验步骤", "muted small"),
      entry.steps.map((v) => txt(v)),
    ),
    txt("这里展示经复核的共享摘要，原始会话明细留在来源工作区。", "small muted"),
    row("end", btn("从案例创建 Issue", "issue.new", { caseId: entry.id }, "btn primary", "plus")),
  );
}
export function issueForm(db, d) {
  const item = allCases(db).find((c) => c.id === d.caseId);
  const matched = findCases(d.title, allCases(db))[0];
  return col(
    "gap16",
    col(
      "gap6",
      txt("任务标题", "strong"),
      field("form.title", d.title, "例如，检查弱网领券是否重复发券", { autofocus: true, maxLength: 100 }),
    ),
    col(
      "gap6",
      txt("归属工作区", "strong"),
      select("form.id", d.id, [["", "选择具体需求"], ...reqOptions(db.reqs)], "归属工作区"),
    ),
    item
      ? col(
          "soft-block",
          row("between", tag(item.id, "blue"), txt("成功记录 " + item.history, "small muted")),
          item.steps.map((v, i) => txt(i + 1 + ". " + v)),
          txt("新任务从未核验状态开始。", "small sub"),
        )
      : matched?.score >= 3
        ? row("hint", ico("book-open"), txt("推荐 " + matched.entry.id + " · " + matched.entry.title))
        : null,
    col(
      "gap6",
      txt("补充说明"),
      field("form.note", d.note, "目标、需要核对的证据或验收要求", { multiline: true, rows: 2, maxLength: 600 }),
    ),
    check("创建后由本机自动匹配方法，执行只读检查", d.auto, "form.auto"),
    row("end", btn("取消", "modal.close"), btn("创建 Issue", "issue.apply", {}, "btn primary", "plus")),
  );
}
export function localSettings(p) {
  return col(
    "gap16",
    check("新建本机 Issue 自动推进", p.brain.enabled, "brain.toggle", { key: "enabled" }),
    check("团队案例服务器在线", p.brain.serverOnline, "brain.toggle", { key: "serverOnline" }),
    txt("自动推进只核对本次任务。缺少工具或需要验收时转为待我处理。", "small sub"),
    title("允许使用的只读演练工具", 3),
    box(
      "two-cols tight",
      Object.entries(toolSet).map(([id, label]) =>
        check(label, p.brain.enabledTools.includes(id), "brain.tool", { id }),
      ),
    ),
    row("end", btn("完成", "modal.close", {}, "btn primary")),
  );
}
export function runView(db, p, req, i) {
  const run = i.run;
  const entry = run?.caseId || i.caseId;
  const method = run?.method;
  const self = run?.actor === p.id;
  const isDone = i.status === "done";
  return col(
    "panel gap16",
    row(
      "between wrap",
      row("", ico("brain-circuit", 19, "blue"), title("本机自动推进", 3)),
      btn("设置", "brain.settings", {}, "btn quiet sm", "settings-2"),
    ),
    !run && txt("先匹配成功案例，再按当前需求逐项核对。遇到缺项会停下来等你。", "sub"),
    run &&
      row(
        "wrap",
        tag(run.id),
        tag(run.running ? "核验中" : i.hint, run.running ? "green" : "amber"),
        txt(run.source || "检索中", "small sub"),
      ),
    entry && btn("查看 " + entry, "case.view", { id: entry }, "btn quiet left link", "book-open"),
    method &&
      col(
        "soft-block gap8",
        row("between", txt("本轮核验方法", "strong"), txt(method.history, "mono small")),
        txt(method.condition, "sub"),
        method.steps.map((v, n) => txt(n + 1 + ". " + v)),
        row(
          "wrap",
          method.tools.map((t) => tag(toolSet[t])),
        ),
      ),
    run &&
      col(
        "activity-list gap8",
        run.log.map((l) => row("start gap8", txt(l.at, "muted small mono"), txt(l.text, "small"))),
      ),
    run?.outputs.length > 0 &&
      col(
        "gap8",
        title("本次只读结果", 4),
        run.outputs.map((o) => txt(o.result, "sub")),
      ),
    row(
      "wrap",
      !isDone &&
        !i.parent &&
        (!run || run.stage === "review" || run.stage === "manual") &&
        btn(run ? "重新匹配" : "自动推进", "brain.start", { id: i.id }, "btn sm", "play"),
      !isDone &&
        self &&
        run &&
        !["review", "manual"].includes(run.stage) &&
        btn("补充指导", "brain.guide", { id: i.id }, "btn sm", "message-square"),
      !isDone && self && run?.running && btn("暂停", "brain.pause", { id: i.id }, "btn sm", "pause"),
      !isDone &&
        self &&
        run &&
        !run.running &&
        !["review", "manual"].includes(run.stage) &&
        btn("继续核验", "brain.resume", { id: i.id }, "btn sm", "play"),
      !isDone && !run?.running && !i.parent && btn("选择案例", "issue.match", { id: i.id }, "btn sm", "search"),
      btn(
        "层级专家树",
        "tab.open",
        {
          id: req.id,
          kind: "tree",
          ...(self && run?.sessionId ? { sessionId: run.sessionId, nodeId: run.node || "" } : {}),
        },
        "btn sm",
        "network",
      ),
    ),
  );
}
export function issueView(db, p, req, i) {
  if (!i || req.id !== i.reqId) return empty("任务不属于当前工作区", "请回看板重新选择。");
  const kids = db.issues.filter((child) => child.parent === i.id);
  const done = i.status === "done";
  const review = i.kind === "evidence";
  const ev = db.reviews[req.id];
  return col(
    "gap20",
    head(
      i.title,
      i.id + "  ·  " + taskColumns[i.status] + "  ·  " + i.actor,
      btn(
        "继续对话",
        "tab.open",
        { id: req.id, kind: "session", key: i.icon === "server" ? "server" : "main" },
        "btn",
        "messages-square",
      ),
    ),
    box(
      "task-detail-grid",
      col(
        "gap16",
        col(
          "panel gap16",
          row(
            "wrap between",
            title(kids.length ? "子任务" : "本次检查", 3),
            txt(i.checked.length + " / " + i.steps.length + " 已完成", "small sub"),
          ),
          i.note && txt(i.note, "sub"),
          kids.length
            ? ["PG-109", "PG-110", "PG-111"]
                .map((id) => kids.find((k) => k.id === id))
                .map((child) =>
                  tap(
                    "route-row",
                    "issue.open",
                    { id: child.id },
                    ico(child.status === "done" ? "circle-check" : "clock-3", 16),
                    txt(child.title, "grow"),
                    tag(taskColumns[child.status]),
                    ico("chevron-right"),
                  ),
                )
            : i.steps.map((t, n) =>
                done
                  ? row("", ico("circle-check", 16, "green"), txt(t))
                  : check(t, i.checked.includes(n), "issue.check", { id: i.id, n }),
              ),
          review &&
            row(
              "hint wrap",
              ico("clipboard-check"),
              txt(ev?.confirmed ? "测试已复核" : "等待测试核对本次证据", "grow"),
              btn("查看证据", "tab.open", { id: req.id, kind: "evidence" }, "btn sm primary"),
            ),
          i.kind === "schedule" &&
            row(
              "hint wrap",
              txt("鸿蒙实验室 · 弱网与网络恢复", "grow"),
              btn("查看真机", "tab.open", { id: req.id, kind: "portal", key: "device" }, "btn sm"),
            ),
          i.kind === "decision" &&
            btn("打开协同决策", "tab.open", { id: req.id, kind: "decision" }, "btn primary", "workflow"),
          !done &&
            field("issue.memo", i.memo, "本轮核验记录或下一步安排", { multiline: true, rows: 2, maxLength: 1000 }),
          done && i.memo && txt(i.memo, "sub"),
          row(
            "wrap",
            !done &&
              i.status !== "doing" &&
              btn("开始处理", "issue.move", { id: i.id, target: "doing" }, "btn", "play"),
            !done &&
              i.status !== "waiting" &&
              btn("请求协作", "issue.move", { id: i.id, target: "waiting" }, "btn", "users"),
            done
              ? btn("重新打开", "issue.move", { id: i.id, target: "todo" }, "btn", "rotate-ccw")
              : btn("确认完成", "issue.move", { id: i.id, target: "done" }, "btn primary", "check", {
                  disabled: !!i.run?.running || i.steps.length !== i.checked.length || (review && !ev?.confirmed),
                }),
          ),
        ),
        col(
          "panel",
          title("任务动态", 3),
          i.log
            .slice()
            .reverse()
            .map((l) => row("start", txt(l.at, "mono sub small"), txt(l.text))),
        ),
        row(
          "wrap",
          txt(req.id + " · " + req.service + " · " + stages[req.stage], "muted small"),
          btn("需求概览", "tab.open", { id: req.id, kind: "overview" }, "btn quiet sm", "arrow-up-right"),
        ),
      ),
      runView(db, p, req, i),
    ),
  );
}
