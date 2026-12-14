import { col, row, box, txt, title, btn, ico, tag, tap, empty } from "./dsl.mjs";
import { rehearsal, groupFor } from "../logic/distribution.mjs";
import { topicByReq } from "../logic/hiboard.mjs";
import { usesOntology, distributionSource, scopeCatalog } from "../logic/knowledge.mjs";
import { allCases } from "../logic/routing.mjs";

const kind = {
  "PG-233": ["gamepad-2", "GameRun", "点了推荐，真的到了目标游戏吗？"],
  "PG-222": ["blocks", "ServiceRun", "有「重试」入口，能算服务打开成功吗？"],
  "PG-194": ["newspaper", "ContentRun", "总数对得上，为什么仍有漏报？"],
};
function relations(reqId, term) {
  const source = kind[reqId][1];
  const cls = (id) => rehearsal.classes.find((c) => c.id === id);
  const edges = rehearsal.relations.filter((r) => r.from === source);
  const active = edges.find((r) => r.id === term) || edges[0];
  return col(
    "gap12",
    row("between wrap", title("核验关系", 3), tag("OWL · " + rehearsal.version)),
    col(
      "onto-map gap8",
      edges.map((edge) =>
        tap(
          "hb-path" + (edge === active ? " active" : ""),
          "onto.relation",
          { id: edge.id },
          txt(cls(edge.from).label, "small"),
          col("onto-relation", txt(edge.label, "small"), box("edge-line")),
          txt(cls(edge.to).label, "strong small"),
        ),
      ),
    ),
    col(
      "gap4",
      txt(active.id + " → " + active.to, "mono small blue"),
      txt(cls(active.to).description, "small sub"),
    ),
  );
}

export function distributionPanel(db, s) {
  const group = groupFor(s.hiGroup) || rehearsal.groups[0];
  const selected = group.runs.find((x) => x.id === s.hiRun) || group.runs[0];
  const id = group.reqId;
  const req = db.reqs.find((r) => r.id === id);
  const tone = !selected.conforms
    ? "amber"
    : ["CONTENT_COUNTS", "GAME_OPENED", "SERVICE_OPENED"].includes(selected.code)
      ? "green"
      : "red";
  const topic = topicByReq(id);
  const method = req && scopeCatalog(req, allCases(db)).find((c) => c.id === topic.entry.id);
  const bound = req && usesOntology(req, distributionSource);
  return col(
    "gap16",
    box(
      "hb-groups",
      rehearsal.groups.map((g) =>
        tap(
          "hb-group" + (g === group ? " selected" : ""),
          "onto.group",
          { id: g.reqId },
          box("hb-badge hb-" + kind[g.reqId][1], ico(kind[g.reqId][0], 21)),
          col(
            "grow gap4",
            row("between", txt(g.label, "strong"), txt(g.reqId, "muted small mono")),
            txt(g.rule, "small sub"),
          ),
        ),
      ),
    ),
    !bound
      ? empty(
          "需求尚未绑定分发本体",
          "绑定后可对照演练材料。",
          btn("查看需求工作区", "tab.open", { id, kind: "bindings" }, "btn primary"),
        )
      : box(
          "onto-proof hb-report",
          col(
            "panel gap16",
            row("wrap between", title(kind[id][2], 2), tag("演练回放", "blue")),
            row(
              "wrap gap6",
              group.runs.map((r) =>
                btn(r.label, "onto.example-run", { id: r.id }, "btn sm", "", { pressed: r === selected }),
              ),
            ),
            col(
              "gap0",
              selected.evidence.map(({ label, value }) =>
                row("between am-check wrap", txt(label, "sub"), txt(value, "strong small hb-value")),
              ),
            ),
            col(
              "onto-verdict " + tone,
              row(
                "gap8",
                ico(tone === "green" ? "circle-check" : "circle-alert", 17),
                title(selected.decision, 3),
              ),
              txt(selected.reason),
              selected.gaps.map((m) => txt(m, "small")),
            ),
            row(
              "wrap gap6",
              tag(
                selected.conforms ? "SHACL 材料齐备" : "SHACL 有缺口",
                selected.conforms ? "green" : "amber",
              ),
              txt("样例规则待业务确认，不能用于本次签收。", "small sub"),
            ),
            row(
              "wrap",
              btn("查看需求", "delivery.detail", { id }, "btn primary", "arrow-up-right"),
              btn("操作原型", "tab.open", { id, kind: "prototype" }, "btn", "smartphone"),
              btn("真机联调", "tab.open", { id, kind: "device" }, "btn", "tablet"),
              btn("查看交付物", "tab.open", { id, kind: "artifacts" }, "btn quiet link", "files"),
            ),
          ),
          col(
            "panel gap16",
            relations(id, s.hiRelation),
            method &&
              col(
                "top-line gap8",
                row("between", title("相关专家经验", 3), txt(method.history, "mono small muted")),
                tap(
                  "route-row",
                  "case.view",
                  { id: method.id },
                  tag(method.id, "blue"),
                  txt(method.title, "grow"),
                  ico("chevron-right", 14),
                ),
                txt(method.exception, "small sub"),
              ),
            btn("导出 9 组复算样例", "onto.distribution-export", {}, "btn sm", "download"),
          ),
        ),
  );
}
