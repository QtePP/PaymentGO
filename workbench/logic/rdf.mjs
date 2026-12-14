import { transferableSteps, semanticSource } from "./knowledge.mjs";
import { recipe, toolSet } from "./routing.mjs";

const literal = (value) => JSON.stringify(String(value)).replaceAll("\\b", "\\u0008").replaceAll("\\f", "\\u000c");
/** This is an editable mapping proposal, not an assertion that the proposed tools already ran. */
export function mappingDraft(entry, report) {
  const plan = recipe(entry);
  const use = report.methods.find((m) => m.caseId === entry.id && m.history === entry.history);
  return {
    id: entry.id,
    history: entry.history,
    title: entry.title,
    condition: use?.condition || plan.condition,
    exception: use?.exception || transferableSteps(entry, plan).caveat,
    suggested: !use,
    accepted: false,
    steps: entry.steps.map((text, i) => ({ text, tool: use?.steps[i]?.tool || plan.tools[i] || "" })),
  };
}
export function methodGraph(draft, active) {
  if (!draft.accepted) throw Error("请先核对适用条件、工具和例外");
  if (
    !active ||
    active.history !== draft.history ||
    active.id !== draft.id ||
    JSON.stringify(active.steps) !== JSON.stringify(draft.steps.map((step) => step.text))
  )
    throw Error("案例已改变，请重新核对。");
  if (!/^C\d+ v\d+$/.test(draft.id) || !/^H-(?:\d+|[a-f0-9]{10}-\d+-\d+)$/.test(draft.history))
    throw Error("缺少已复核版本或历史执行编号。");
  if (
    !draft.condition.trim() ||
    !draft.exception.trim() ||
    !draft.steps.length ||
    draft.steps.some((x) => !x.text.trim() || !Object.hasOwn(toolSet, x.tool))
  )
    throw Error("请为每一步选择登记工具，补全条件与例外。");
  const [code, rev] = draft.id.split(" "),
    v = code + "-" + rev;
  return (
    [
      "@prefix pg: <" + semanticSource.iri + "#> .",
      "@prefix ex: <https://paymentgo.example/reviewed/> .",
      "@prefix prov: <http://www.w3.org/ns/prov#> .",
      "@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .",
      "# Reviewed method snapshot. No live execution, approval or raw conversation data.",
      "ex:" + code + " a pg:Case ; pg:identifier " + literal(code) + " .",
      "ex:" + draft.history + " a pg:HistoricalRun ; pg:identifier " + literal(draft.history) + " .",
      "ex:" + v + " a pg:CaseVersion ; pg:versionOf ex:" + code + " ; pg:revision " + literal(rev) + " ;",
      "  rdfs:label " + literal(draft.title) + "@zh ; pg:condition " + literal(draft.condition) + " ;",
      "  pg:exception " + literal(draft.exception) + " ; pg:basedOn ex:" + draft.history + " ;",
      "  prov:wasGeneratedBy ex:" + draft.history + " ;",
      "  pg:hasStep " + draft.steps.map((_, i) => "ex:" + v + "-s" + (i + 1)).join(", ") + " .",
      "ex:" + v + "-example a pg:ExpertNode ; pg:reusesCase ex:" + v + " .",
      ...draft.steps.map(
        ({ text, tool }, i) =>
          "ex:" +
          v +
          "-s" +
          (i + 1) +
          " a pg:MethodStep ; pg:position " +
          (i + 1) +
          " ; pg:usesTool ex:" +
          tool +
          " ; rdfs:label " +
          literal(text) +
          "@zh .",
      ),
      ...Array.from(
        new Set(draft.steps.map((x) => x.tool)),
        (tool) =>
          "ex:" +
          tool +
          " a pg:Tool ; pg:identifier " +
          literal(tool) +
          " ; rdfs:label " +
          literal(toolSet[tool]) +
          "@zh .",
      ),
    ].join("\n") + "\n"
  );
}
