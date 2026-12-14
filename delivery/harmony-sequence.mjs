/** Only the planned gestures and independent fixture observations determine predictions. */
import { gesturePlan, trackExamples } from "./harmony-fixtures.mjs";

const observationSteps = {
  "TC-41": [
    ["observe", "grid_root", "entry"],
    ["tap", "service_3", "tap3"],
  ],
  "TC-42": [
    ["mark", "核对请求结束事实", "feed"],
    ["wait_for", "gift_root", "open"],
  ],
  "TC-31": [["observe", "commute_card", "visit1"]],
  "TC-32": [
    ["observe", "commute_card", "visit1"],
    ["observe", "commute_card", "visit2"],
  ],
};

export function sequenceInput(key) {
  if (!Object.hasOwn(trackExamples, key)) throw Error("未知序列样例。");
  const {
    traceId,
    input: { rules, facts },
  } = trackExamples[key];
  const anchors = [...observationSteps[traceId]];
  const operations = [],
    bindings = [];
  for (const [i, step] of gesturePlan(traceId).steps.entries()) {
    const anchor = anchors[0];
    const matches =
      anchor && step.op === anchor[0] && (step.id === "REPLACE_" + anchor[1] || step.label === anchor[1]);
    const name = matches ? anchors.shift()[2] : "op" + (i + 1);
    operations.push({ ...step, step: name });
    const when = { op: step.op, step: name };
    for (const k of ["id", "label", "direction", "container_id"]) if (step[k]) when[k] = step[k];
    bindings.push({ when, facts: facts.filter((f) => f.step === name).map(({ step, ...rest }) => rest) });
  }
  if (anchors.length || bindings.flatMap((b) => b.facts).length !== facts.length)
    throw Error("动作与业务观测未能逐项关联。");
  return { operations, bindings, rules, order_scope: "global" };
}

// Order-only fault injection starts from a separate, successful physical batch.
export function sequenceActual(key, variant, predictionId) {
  if (!Object.hasOwn(trackExamples, key)) throw Error("未知序列样例。");
  const { traceId, input } = trackExamples[key];
  if (variant === "sample")
    return { prediction_id: predictionId, ordered: true, sources: input.sources, reports: input.reports };
  if (traceId !== "TC-41" || key !== "equal" || !["normal", "swapped"].includes(variant))
    throw Error("此用例未提供所选实报样例。");
  const baseline = trackExamples.batch.input;
  const reports = baseline.reports.flatMap(({ instances, ...head }) =>
    instances ? instances.map((item) => ({ ...head, ...item })) : [head],
  );
  if (variant === "swapped") {
    const n = reports.length;
    [reports[n - 1], reports[n - 2]] = [reports[n - 2], reports[n - 1]];
  }
  return { prediction_id: predictionId, ordered: true, sources: baseline.sources, reports };
}
