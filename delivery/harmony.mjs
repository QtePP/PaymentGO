/** Local integration for Harmony Device 0.2.0, 0.4.0 and 0.5.0. CLI on demand. No device actions without a local, explicitly enabled profile. */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { trackExamples, trackCases, gesturePlan } from "./harmony-fixtures.mjs";
import { trackChecks } from "./harmony-records.mjs";
import { caseNumber } from "./case-design.mjs";
import { branchInput, samplePair, summarizeAnalysis } from "./harmony-analysis.mjs";
import { harmony04 } from "./harmony-v04.mjs";

import { sequenceInput, sequenceActual } from "./harmony-sequence.mjs";
import { sequenceRecords } from "./harmony-sequence-records.mjs";

const versions = new Set(["0.2.0", "0.4.0", "0.5.0"]);
const extended = (version) => version === "0.4.0" || version === "0.5.0";
const counters = [
  "expected",
  "logical_reports",
  "physical_reports",
  "matched",
  "missing",
  "duplicate",
  "unexpected",
  "invalid_params",
];
const count = (v) => Number.isSafeInteger(v) && v >= 0;
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
function checkData(version, data) {
  if (
    !["FAIL", "PASS", "UNVERIFIED"].includes(data.verdict) ||
    !counters.every((k) => count(data[k])) ||
    !isObject(data.evidence) ||
    !count(data.skipped_by_threshold) ||
    !Array.isArray(data.instances) ||
    !Array.isArray(data.issues) ||
    !Array.isArray(data.needs_review) ||
    !Object.hasOwn(data, "match_percent")
  )
    throw Error();
  if (
    extended(version) &&
    (!isObject(data.context) ||
      !isObject(data.by_channel) ||
      !Array.isArray(data.by_step) ||
      !Array.isArray(data.excluded) ||
      !Object.hasOwn(data, "count_coverage_percent") ||
      !["count_matched", "time_window", "out_of_order", "review", "deduplicated"].every((k) =>
        count(data[k]),
      ))
  )
    throw Error();
}

function callPlugin(op, payload, { out, execute = false } = {}) {
  if (execute && op !== "run") throw Error("只有已批准的设备计划可以执行。");
  // Native Windows spawn cannot directly run a Git Bash launcher or .cmd with shell:false.
  const installed = resolve(homedir(), ".local/share/harmony-device/harmony.py");
  const script =
    process.env.PAYMENTGO_HARMONY_PY ||
    (process.platform === "win32" && existsSync(installed) ? installed : null);
  const program = script
    ? process.env.HARMONY_PYTHON || (process.platform === "win32" ? "python" : "python3")
    : "harmony-device";
  const args = script ? ["-I", "-B", "-X", "utf8", script] : [];
  const command = ["diff", "sequence"].includes(op) ? "call" : op;
  const input = JSON.stringify(command === "call" ? { ...payload, op } : payload);
  args.push("--json", command, "--file", "-");
  if (out) args.push("--out", resolve(out));
  if (execute) args.push("--execute");
  if (Buffer.byteLength(input) > 1024 * 1024) throw Error("核验输入超过 1 MiB。请按独立用例拆分。");
  return new Promise((done, fail) => {
    const sub = spawn(program, args, {
      shell: false,
      windowsHide: true,
      timeout: execute ? 120000 : 15000,
      stdio: ["pipe", "pipe", "ignore"],
    });
    let text = "";
    sub.stdout.setEncoding("utf8");
    sub.stdout.on("data", (chunk) => {
      text += chunk;
      if (text.length > 2000000) sub.kill();
    });
    sub.stdin.on("error", () => fail(Error("插件未接收输入。")));
    sub.on("error", () => fail(Error("Harmony Device 不可用。请检查本地安装或 PAYMENTGO_HARMONY_PY。")));
    sub.on("close", (code) => {
      try {
        const result = JSON.parse(text);
        if (
          (code !== 0 && !(code === 3 && op === "sequence" && result.data?.alert === true)) ||
          result.op !== op ||
          result.ok !== true ||
          !versions.has(result.version) ||
          !result.data
        )
          throw Error();
        if ((out || op === "plan" || op === "diff" || execute) && !extended(result.version)) throw Error();
        if (out && !["html", "csv", "json"].every((ext) => typeof result.data.artifacts?.[ext] === "string"))
          throw Error();
        if (
          op === "plan" &&
          (!Array.isArray(result.data.branches) ||
            !isDeepStrictEqual(
              result.data.branches.map((b) => b.name),
              payload.branches.map((b) => b.name),
            ))
        )
          throw Error();
        if (op === "diff") {
          checkData(result.version, result.data.before);
          checkData(result.version, result.data.after);
          if (
            typeof result.data.comparable !== "boolean" ||
            !Array.isArray(result.data.reasons) ||
            result.data.verdict !== (result.data.comparable ? result.data.after.verdict : "UNVERIFIED")
          )
            throw Error();
        }
        if (
          execute &&
          (result.data.execution !== "completed" ||
            result.data.device !== payload.device ||
            result.data.steps !== payload.steps.length ||
            typeof result.data.run_id !== "string" ||
            !/^[a-zA-Z0-9_-]{1,96}$/.test(result.data.run_id))
        )
          throw Error();
        if (
          op === "run" &&
          !execute &&
          (result.data.preview !== true || result.data.device_contacted !== false)
        )
          throw Error();
        if (op === "check") checkData(result.version, result.data);
        if (op === "sequence") {
          const d = result.data;
          if (
            result.version !== "0.5.0" ||
            !/^[a-f0-9]{64}$/.test(d.prediction_id) ||
            !Array.isArray(d.predicted) ||
            !Array.isArray(d.steps) ||
            !Array.isArray(d.alerts) ||
            d.expected !== d.predicted.length ||
            d.alert !== Boolean(d.alerts.length) ||
            d.alert !== (d.verdict === "FAIL") ||
            d.phase !== (payload.actual ? "comparison" : "forecast") ||
            (payload.actual &&
              (!Array.isArray(d.observed) ||
                d.logical_reports !== d.observed.length ||
                !["FAIL", "PASS", "UNVERIFIED"].includes(d.verdict) ||
                d.prediction_id !== payload.actual.prediction_id)) ||
            (!payload.actual && !["PREDICTED", "UNVERIFIED"].includes(d.verdict))
          )
            throw Error();
        }
        done(result);
      } catch {
        fail(
          Error(
            execute
              ? "真机执行未确认，部分动作可能已完成。请先在本机检查轨迹，勿直接重试。"
              : "插件回执不完整、版本不匹配或执行异常，未采信结果。",
          ),
        );
      }
    });
    sub.stdin.end(input);
  });
}
export async function checkedSample(key) {
  if (!Object.hasOwn(trackExamples, key)) throw Error("未知核验样例。");
  const result = await callPlugin("check", trackExamples[key].input);
  const expected = extended(result.version)
    ? { ...trackChecks[key], ...harmony04.extra[key] }
    : trackChecks[key];
  if (!isDeepStrictEqual(result.data, expected)) throw Error("插件返回与留存样例不一致，请核对契约与版本。");
  return result;
}
export async function checkFixture(key) {
  await checkedSample(key);
  // Preserve the legacy shape for the existing replay API.
  return structuredClone(trackChecks[key]);
}

export async function sampleAnalysis(id) {
  const [a, b, before, after] = samplePair(id);
  const plan = await callPlugin("plan", branchInput(id));
  const diff = await callPlugin("diff", { before, after });
  const view = summarizeAnalysis(plan.data, diff.data, a, b);
  if (!isDeepStrictEqual(view, harmony04.cases[id])) throw Error("分支或版本差异与留存样例不一致。");
  return view;
}

/** Only the local profile may supply a mapped plan. Never return host paths to the page. */
export async function runMappedPlan(plan, execute) {
  const { version, data } = await callPlugin("run", plan, { execute });
  if (!extended(version)) throw Error("真机执行需要 Harmony Device 0.4.0 或 0.5.0。");
  if (!execute) {
    if (data.device !== plan.device || !isDeepStrictEqual(data.steps, plan.steps))
      throw Error("预演动作或设备不一致。");
    return { version, device: data.device, steps: data.steps, preview: true, deviceContacted: false };
  }
  return {
    version,
    device: data.device,
    runId: data.run_id,
    steps: data.steps,
    deviceContacted: true,
    execution: data.execution,
    automationAccepted: false,
  };
}
export async function previewPlan(id) {
  const plan = gesturePlan(id);
  const { data } = await callPlugin("run", plan);
  if (
    !isDeepStrictEqual(
      plan.steps.map((step) => step.op),
      data.operations,
    )
  )
    throw Error("预演步骤与现场模板不符。");
  return { operations: data.operations, preview: true, deviceContacted: false };
}
/** Bind the normalized report to the requested case. Trusted adapters must verify device/run identity separately. */
function validateRecord(id, record) {
  if (!trackCases.includes(id) || record?.caseNo !== caseNumber(id) || record.traceId !== id)
    throw Error("用例身份不匹配。");
  if (
    ![record.runRef, record.arkBuild, record.ruleRef].every(
      (v) => typeof v === "string" && /^[a-zA-Z0-9_.:-]{1,96}$/.test(v),
    ) ||
    !Number.isSafeInteger(record.revision) ||
    record.revision < 1
  )
    throw Error("缺少有效的执行、构建、规则或需求版本引用。");
}
function downrank(sources) {
  if (!isObject(sources)) throw Error("需要分链路的采集来源。");
  return Object.fromEntries(
    Object.entries(sources).map(([k, v]) => [
      k,
      ["ha_verified", "cloud_verified"].includes(v) ? "partial" : v,
    ]),
  );
}
function normalized(id, record) {
  validateRecord(id, record);
  const { rules, facts, reports, sources } = record.input || {};
  if (![rules, facts, reports].every(Array.isArray) || !rules.length || !facts.length || !isObject(sources))
    throw Error("需要完整规则、独立事实、上报数组和分链路来源。");
  // A caller cannot elevate imported data into a verified HA or cloud receipt by changing a flag.
  const downgraded = downrank(sources);
  const input = { rules, facts, reports, sources: downgraded };
  if (record.input.context !== undefined) {
    if (!isObject(record.input.context)) throw Error("对照条件无效。");
    input.context = { ...record.input.context, case_id: id, version: record.arkBuild };
  }
  return { input, sourceRecheckRequired: !isDeepStrictEqual(downgraded, sources) };
}

export async function localReview(id, record, out) {
  const { input, sourceRecheckRequired } = normalized(id, record);
  const { data, version } = await callPlugin("check", input, { out });
  return {
    traceId: id,
    caseNo: record.caseNo,
    runRef: record.runRef,
    ruleRef: record.ruleRef,
    arkBuild: record.arkBuild,
    revision: record.revision,
    mode: "local-review",
    data,
    automationAccepted: false,
    engine: "Harmony Device " + version,
    sourceRecheckRequired,
  };
}
export async function compareRecords(id, left, right, out) {
  const a = normalized(id, left),
    b = normalized(id, right);
  if (left.ruleRef !== right.ruleRef || left.revision !== right.revision)
    throw Error("规则或需求快照不同，请分别核验。");
  const { data, version } = await callPlugin("diff", { before: a.input, after: b.input }, { out });
  return {
    traceId: id,
    caseNo: caseNumber(id),
    engine: "Harmony Device " + version,
    beforeBuild: left.arkBuild,
    afterBuild: right.arkBuild,
    sourceRecheckRequired: a.sourceRecheckRequired || b.sourceRecheckRequired,
    data,
    automationAccepted: false,
  };
}

/** Local files never execute device actions. A completed result must identify its frozen forecast. */
export async function localSequence(id, record, actual, out) {
  validateRecord(id, record);
  if (!isObject(record.input) || Object.hasOwn(record.input, "actual"))
    throw Error("预测输入不能包含实际打点。");
  const payload = { ...record.input };
  let sourceRecheckRequired = false;
  if (actual !== undefined) {
    if (!isObject(actual) || !actual.prediction_id) throw Error("请先预测，再用预测编号关联实报。");
    const sources = downrank(actual.sources);
    sourceRecheckRequired = !isDeepStrictEqual(sources, actual.sources);
    payload.actual = { ...actual, sources };
  }
  const { data, version } = await callPlugin("sequence", payload, { out });
  return {
    mode: "local-sequence",
    traceId: id,
    caseNo: record.caseNo,
    revision: record.revision,
    arkBuild: record.arkBuild,
    ruleRef: record.ruleRef,
    runRef: record.runRef,
    engine: "Harmony Device " + version,
    automationAccepted: false,
    sourceRecheckRequired,
    data,
  };
}

export async function sampleSequence(key, variant = "forecast", predictionId) {
  const input = sequenceInput(key);
  const saved = sequenceRecords[key];
  if (variant !== "forecast") {
    if (predictionId !== saved.forecast.prediction_id) throw Error("预测编号与用例不符，请重新预测。");
    input.actual = sequenceActual(key, variant, predictionId);
  }
  const result = await callPlugin("sequence", input);
  const expected = variant === "forecast" ? saved.forecast : { ...saved.forecast, ...saved[variant] };
  if (!isDeepStrictEqual(result.data, expected)) throw Error("序列核验结果与留存数据不一致。");
  return result.data;
}

async function main(argv) {
  const flags = argv.indexOf("--out");
  if (flags >= 0 && (flags !== argv.length - 2 || !argv[flags + 1])) throw Error("--out 需要输出目录。");
  const out = flags < 0 ? undefined : argv.splice(flags, 2)[1];
  const [op, id, file, other] = argv;
  const read = (name) => JSON.parse(readFileSync(name === "-" ? 0 : name, "utf8").replace(/^\uFEFF/, ""));
  if (op === "verify" && argv.length === 1 && !out) {
    let version;
    for (const key of Object.keys(trackExamples)) {
      const fresh = await checkedSample(key);
      if (version && version !== fresh.version) throw Error("复核期间插件版本发生变化。");
      version = fresh.version;
    }
    for (const trace of trackCases) await previewPlan(trace);
    if (extended(version)) for (const trace of trackCases) await sampleAnalysis(trace);
    let sequences = 0;
    if (version === "0.5.0")
      for (const key of Object.keys(trackExamples)) {
        const forecast = await sampleSequence(key);
        for (const variant of Object.keys(sequenceRecords[key]).filter((k) => k !== "forecast")) {
          await sampleSequence(key, variant, forecast.prediction_id);
          sequences++;
        }
      }
    return {
      version,
      checked: Object.keys(trackExamples).length,
      previewed: trackCases.length,
      plansAndDiffs: extended(version) ? trackCases.length : 0,
      sequences,
      deviceContacted: false,
    };
  }
  if (op === "sequence" && [3, 4].includes(argv.length) && !(file === "-" && other === "-"))
    return localSequence(id, read(file), other ? read(other) : undefined, out);
  if (op === "preview" && argv.length === 2 && !out) return previewPlan(id);
  if (op === "check" && argv.length === 3) return localReview(id, read(file), out);
  if (op === "plan" && argv.length === 2) return callPlugin("plan", branchInput(id), { out });
  if (op === "diff" && argv.length === 4 && !(file === "-" && other === "-"))
    return compareRecords(id, read(file), read(other), out);
  if (op === "diff" && argv.length === 2) {
    const [, , before, after] = samplePair(id);
    return callPlugin("diff", { before, after }, { out });
  }
  throw Error(
    "使用 sequence TC-41 操作.json [实报.json]、verify、preview TC-41、plan TC-41、check TC-41 输入.json 或 diff TC-41 [旧.json 新.json]。核验可追加 --out 目录。",
  );
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await main(process.argv.slice(2));
    console.log(JSON.stringify(result, null, 2));
    if (result.data?.verdict && !["PASS", "PREDICTED"].includes(result.data.verdict)) process.exitCode = 3;
  } catch (err) {
    console.error(err instanceof SyntaxError ? "JSON 解析失败。" : err.message);
    process.exitCode = 2;
  }
}
