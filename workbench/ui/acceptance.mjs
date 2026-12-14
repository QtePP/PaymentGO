import { col, row, txt, title, btn, ico, tag, tap, empty } from "./dsl.mjs";
import {
  acceptanceTrials,
  reviewOutcomes,
  methodScope,
  canInspect,
  acceptanceSample,
  inspectSample,
} from "../logic/acceptance.mjs";
import { scopeCatalog } from "../logic/knowledge.mjs";
import { allCases } from "../logic/routing.mjs";

function assertion(snapshot) {
  return (
    snapshot?.check_point_list?.map((x) => [x.property, x.comparison, x.value].join(" ")).join(" · ") ||
    "待回读"
  );
}

function line(what, observed, detail, ok) {
  return row(
    "am-check",
    ico(
      ok == null ? "circle" : ok ? "circle-check" : "circle-alert",
      17,
      ok == null ? "muted" : ok ? "green" : "red",
    ),
    col(
      "gap4 grow",
      row("between wrap", txt(what, "strong"), txt(observed, "mono small")),
      txt(detail, "small sub"),
    ),
  );
}

export function acceptancePanel(db, s) {
  const req = db.reqs.find((r) => r.id === "PG-248");
  if (!canInspect(req))
    return empty(
      "未绑定验收本体",
      "在 PG-248 的需求工作区绑定「负一屏端云验收」后，可以对照当前修订。",
      btn("需求工作区", "tab.open", { id: "PG-248", kind: "bindings" }, "btn primary", "folder-git-2"),
    );
  const key = s.acceptanceExample || "current";
  const packet = acceptanceSample(req, db.reviews[req.id], key);
  const { cloud, device, reasons, code } = inspectSample(req, packet);
  const [state, tone] = reviewOutcomes[code];
  const expiry = packet.expiresAfterSec;
  const trial = s.trial?.scope === methodScope(req) ? s.trial : null;
  const ack = req.methodReview?.scope === methodScope(req) ? req.methodReview : null;
  const { target, readback, execution } = packet.cloud || {};
  const rowCase = execution?.caseResults[0];
  const refs = scopeCatalog(req, allCases(db)).filter((c) => ["C138 v1", "C152 v2"].includes(c.id));
  return col(
    "gap16",
    col(
      "panel am-summary gap12",
      row(
        "between wrap",
        row(
          "wrap gap8",
          tag(req.id, "blue"),
          txt(req.title, "strong"),
          txt(req.version + " · R" + packet.revision, "small muted"),
        ),
        btn(
          "查看 PRD",
          "tab.open",
          { id: req.id, kind: "artifacts", section: "prd" },
          "btn quiet sm link",
          "file-text",
        ),
      ),
      row(
        "am-path",
        col("gap4 grow", txt("PRD · 时限", "muted small"), title(expiry ? expiry + " 秒" : "待澄清", 3)),
        ico("arrow-right", 16, "muted"),
        col("gap4 grow", txt("Java · 断言", "muted small"), txt("expiresAfterSec", "mono strong")),
        ico("arrow-right", 16, "muted"),
        col(
          "gap4 grow",
          txt("ArkTS · 边界值", "muted small"),
          title(expiry ? [expiry - 1, expiry, expiry + 1].join(" / ") + " 秒" : "待提取", 3),
        ),
      ),
      txt("按当前修订提取过期时限，关联用例回读、实际执行和端侧序列。变更 PRD 后需要重新核对。", "sub small"),
    ),
    row(
      "onto-proof am-body",
      col(
        "panel gap12",
        row(
          "between wrap",
          title(
            key === "current"
              ? "当前需求材料"
              : "方法回放 · " + acceptanceTrials.find((t) => t.key === key).label,
            2,
          ),
          key === "current"
            ? tag("测试验收页 · 演练")
            : btn("回到当前材料", "method.pick", { key: "current" }, "btn sm", "undo-2"),
        ),
        col(
          "onto-verdict " + tone,
          row("gap8", ico(code === "REVIEW" ? "clipboard-check" : "circle-alert", 17), title(state, 3)),
          txt(reasons[0] || "端云材料一致。是否签收由承担本轮测试的人确认。"),
          reasons.slice(1).map((r) => txt(r, "small")),
        ),
        !packet.stale && [
          line("目标用例", target.number, assertion(target), true),
          line("推送与回读", readback.tcId || "缺少 tcId", assertion(readback), cloud.content),
          line(
            "实际执行",
            execution?.taskId || "未执行",
            rowCase
              ? [rowCase.tcId, "result=" + rowCase.result, assertion(rowCase.executed), rowCase.failureCause]
                  .filter(Boolean)
                  .join(" · ")
              : "只有回读，缺少实跑结果。",
            rowCase ? cloud.execution : null,
          ),
          line(
            "端侧实报",
            packet.device.actual.length + " / " + packet.device.expected.length,
            packet.device.actual.join(" → ") || "待补证",
            device.matched,
          ),
        ],
        row(
          "wrap gap8",
          btn("查看测试验收", "tab.open", { id: req.id, kind: "evidence" }, "btn primary", "clipboard-check"),
          btn("导出复算包", "method.export", { key }, "btn", "download"),
        ),
        txt(
          (key === "current" ? "仅读取当前样例。" : "对照样例不会写入验收页。") +
            "页面用本地规则预检，导出后可独立运行 OWL、SHACL 和 SPARQL。",
          "muted small",
        ),
        refs.length > 0 &&
          row(
            "wrap top-line",
            txt("相关经验", "small muted"),
            refs.map((c) => btn(c.id + " · " + c.history, "case.view", { id: c.id }, "btn sm", "book-open")),
          ),
      ),
      col(
        "panel gap12",
        row(
          "between wrap",
          title("核对判定规则", 2),
          tag(ack ? "已复核" : "候选方法", ack ? "green" : "blue"),
        ),
        txt("用一组正常样例和八组反例检查规则。点任一行查看判断依据。", "sub small"),
        !expiry
          ? txt("需先在 PRD 中明确一个时限。", "amber")
          : [
              btn(
                trial
                  ? "重新回放 · " + trial.checks.filter((c) => c.matched).length + "/9 符合预期"
                  : "回放 9 组样例",
                "method.trial",
                {},
                "btn",
                "play",
              ),
              col(
                "gap0",
                acceptanceTrials.map((t) => {
                  const test = trial?.checks.find((c) => c.key === t.key);
                  return tap(
                    "am-example" + (key === t.key ? " on" : ""),
                    "method.pick",
                    { key: t.key },
                    ico(
                      !test ? "circle" : test.matched ? "circle-check" : "circle-alert",
                      15,
                      !test ? "muted" : test.matched ? "green" : "red",
                    ),
                    txt(t.label, "grow"),
                    test && txt(reviewOutcomes[test.code][0], "small sub"),
                    ico("chevron-right", 13, "muted"),
                  );
                }),
              ),
              ack
                ? txt(ack.reviewer + " 已核对 R" + packet.revision + " 的方法。未替需求签收。", "green small")
                : btn("确认当前核验方法", "method.ack", {}, "btn sm", "check", {
                    disabled: !trial || trial.checks.some((c) => !c.matched),
                  }),
              txt("这一步只记录方法复核，需求或知识源变化后需要重做。", "muted small"),
            ],
      ),
    ),
  );
}
