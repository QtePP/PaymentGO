/** Local integration for Harmony Device 0.2.0 and 0.4.0. Only offline checks and fixed dry-run plans. */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { trackExamples, trackCases, gesturePlan } from "./harmony-fixtures.mjs";
import { trackChecks } from "./harmony-records.mjs";
import { caseNumber } from "./case-design.mjs";

const versions = new Set(["0.2.0", "0.4.0"]);
const counters = ["expected", "logical_reports", "physical_reports", "matched", "missing", "duplicate", "unexpected", "invalid_params"];
const count = (v) => Number.isSafeInteger(v) && v >= 0;
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
function checkData(version, data) {
  if (!["FAIL", "PASS", "UNVERIFIED"].includes(data.verdict) || !counters.every((k) => count(data[k])) ||
      !isObject(data.evidence) || !count(data.skipped_by_threshold) || !Array.isArray(data.instances) ||
      !Array.isArray(data.issues) || !Array.isArray(data.needs_review) || !Object.hasOwn(data, "match_percent"))
    throw Error();
  if (version === "0.4.0" && (!isObject(data.context) || !isObject(data.by_channel) ||
      !Array.isArray(data.by_step) || !Array.isArray(data.excluded) || !Object.hasOwn(data, "count_coverage_percent") ||
      !["count_matched", "time_window", "out_of_order", "review", "deduplicated"].every((k) => count(data[k]))))
    throw Error();
}

// Only the ten fixed samples are compared against the 0.2.0 archive. They do not
// use timing, sequence or deduplication rules. Keep all fields on local reviews.
function fixtureView({ version, data }) {
  if (version === "0.2.0") return data;
  const { count_matched, count_coverage_percent, time_window, out_of_order, review, by_channel, by_step,
    context, deduplicated, excluded, ...original } = data;
  if (![...Object.values(by_channel), ...by_step, ...excluded].every(isObject) ||
      by_step.some((row) => !Object.hasOwn(by_channel, row.channel) || typeof row.step !== "string"))
    throw Error("插件分组明细不完整。");
  const channelEvidence = Object.fromEntries(Object.entries(by_channel).map(([k, row]) => [k, row.evidence]));
  const summaryKeys = [...counters, "count_matched", "time_window", "out_of_order", "review"];
  const agrees = (rows) => {
    const statuses = new Set(rows.map((row) => row.verdict));
    const combined = statuses.has("FAIL") ? "FAIL" : statuses.has("UNVERIFIED") ? "UNVERIFIED" : "PASS";
    return combined === original.verdict && rows.every((row) => ["FAIL", "UNVERIFIED", "PASS"].includes(row.verdict)) &&
      summaryKeys.every((key) => rows.every((row) => count(row[key])) &&
        rows.reduce((sum, row) => sum + row[key], 0) === data[key]);
  };
  if (time_window || out_of_order || deduplicated || Object.keys(context).length ||
      count_matched !== original.matched + original.invalid_params || count_coverage_percent !== original.match_percent ||
      review !== original.needs_review.length || excluded.length !== original.skipped_by_threshold ||
      excluded.some((item) => item.reason !== "BELOW_THRESHOLD") ||
      !isDeepStrictEqual(channelEvidence, original.evidence) || !agrees(Object.values(by_channel)) || !agrees(by_step))
    throw Error("插件扩展明细和固定样例不符。");
  return original;
}

function callPlugin(op, payload) {
  const script = process.env.PAYMENTGO_HARMONY_PY;
  const program = script
    ? process.env.HARMONY_PYTHON || (process.platform === "win32" ? "python" : "python3")
    : "harmony-device";
  const args = script ? ["-I", "-B", "-X", "utf8", script] : [];
  const input = JSON.stringify(payload);
  if (Buffer.byteLength(input) > 1024 * 1024) throw Error("核验输入超过 1 MiB。请按独立用例拆分。");
  return new Promise((done, fail) => {
    const sub = spawn(program, [...args, "--json", op, "--file", "-"], {
      shell: false,
      windowsHide: true,
      timeout: 15000,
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
        if (code !== 0 || result.op !== op || result.ok !== true || !versions.has(result.version) || !result.data)
          throw Error();
        if (op === "run" && (result.data.preview !== true || result.data.device_contacted !== false))
          throw Error();
        if (op === "check") checkData(result.version, result.data);
        done(result);
      } catch {
        fail(Error("插件回执不完整、版本不匹配或执行异常，未采信结果。"));
      }
    });
    sub.stdin.end(input);
  });
}
export async function checkFixture(key) {
  if (!Object.hasOwn(trackExamples, key)) throw Error("未知核验样例。");
  const fresh = fixtureView(await callPlugin("check", trackExamples[key].input));
  if (!isDeepStrictEqual(fresh, trackChecks[key])) throw Error("插件返回与留存样例不一致，请核对契约与版本。");
  return fresh;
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
export async function localReview(id, record) {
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
  const { rules, facts, reports, sources } = record.input || {};
  if (
    ![rules, facts, reports].every(Array.isArray) ||
    !rules.length ||
    !facts.length ||
    !sources ||
    typeof sources !== "object"
  )
    throw Error("需要完整规则、独立事实、上报数组和分链路来源。");
  // A caller cannot elevate imported data into a verified HA or cloud receipt by changing a flag.
  const downgraded = Object.fromEntries(
    Object.entries(sources).map(([k, v]) => [k, ["ha_verified", "cloud_verified"].includes(v) ? "partial" : v]),
  );
  const { data } = await callPlugin("check", { rules, facts, reports, sources: downgraded });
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
    sourceRecheckRequired: !isDeepStrictEqual(downgraded, sources),
  };
}
async function main([op, id, file]) {
  if (op === "verify") {
    for (const key of Object.keys(trackExamples)) await checkFixture(key);
    for (const trace of trackCases) await previewPlan(trace);
    return { checked: Object.keys(trackExamples).length, previewed: trackCases.length, deviceContacted: false };
  }
  if (op === "preview") return previewPlan(id);
  if (op === "check") return localReview(id, JSON.parse(readFileSync(file === "-" ? 0 : file, "utf8")));
  throw Error("使用 verify、preview TC-41 或 check TC-41 <input.json>。");
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await main(process.argv.slice(2));
    console.log(JSON.stringify(result, null, 2));
    if (result.data && result.data.verdict !== "PASS") process.exitCode = 3;
  } catch (err) {
    console.error(err instanceof SyntaxError ? "JSON 解析失败。" : err.message);
    process.exitCode = 2;
  }
}
