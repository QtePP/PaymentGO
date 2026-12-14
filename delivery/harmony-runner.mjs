/** One fixed, operator-selected test plan per server. The web client never supplies device commands. */
import { randomUUID } from "node:crypto";
import { caseNumber } from "./case-design.mjs";
import { gesturePlan, trackCases } from "./harmony-fixtures.mjs";
import { token } from "./model.mjs";
import { runMappedPlan } from "./harmony.mjs";

function mappedPlan(profile) {
  if (
    !profile ||
    !trackCases.includes(profile.traceId) ||
    profile.caseNo !== caseNumber(profile.traceId) ||
    !Number.isSafeInteger(profile.revision) ||
    profile.revision < 1 ||
    typeof profile.arkBuild !== "string" ||
    !profile.arkBuild ||
    typeof profile.device !== "string" ||
    !/^dev-[0-9a-f]{12}$/.test(profile.device) ||
    !profile.controls ||
    typeof profile.controls !== "object" ||
    Array.isArray(profile.controls) ||
    Object.keys(profile).some(
      (k) => !["device", "traceId", "caseNo", "arkBuild", "revision", "controls"].includes(k),
    )
  ) {
    throw Error("设备配置缺少有效设备、用例、端包或需求快照，或包含未知字段。");
  }
  const plan = gesturePlan(profile.traceId);
  const keys = new Set();
  // TC-32 repeats the same entry nodes. Map each occurrence from the original placeholder.
  plan.steps = plan.steps.map((original) => {
    const step = { ...original };
    for (const field of ["id", "container_id"]) {
      if (!step[field]) continue;
      const key = step[field].replace(/^REPLACE_/, "");
      const value = profile.controls[key];
      if (
        !Object.hasOwn(profile.controls, key) ||
        typeof value !== "string" ||
        !value.trim() ||
        value.length > 256 ||
        value.startsWith("REPLACE_") ||
        /[\x00-\x1f]/.test(value)
      ) {
        throw Error("请在本机配置实际控件 ID：" + key);
      }
      keys.add(key);
      step[field] = value;
    }
    return step;
  });
  if (keys.size !== Object.keys(profile.controls).length) throw Error("请删除不属于本模板的控件映射。");
  return { ...plan, device: profile.device };
}

export function deviceRunner(profile) {
  const plan = mappedPlan(profile);
  let permit = null;
  let busy = false;
  const checkScope = (state, request) => {
    if (
      request.role !== "qa" ||
      state.ask ||
      state.plan ||
      request.traceId !== profile.traceId ||
      state.version !== profile.revision ||
      state.ark?.ref !== profile.arkBuild ||
      request.expected !== token(state, "tracking")
    ) {
      throw Error("用例、角色或构建范围已变化，请先核对本机配置。");
    }
  };
  return async function processDevice(request, current) {
    if (busy) throw Error("上一条设备请求尚未完成。");
    checkScope(current(), request);
    busy = true;
    try {
      if (request.op === "preview") {
        permit = null;
        const preview = await runMappedPlan(plan, false);
        checkScope(current(), request);
        permit = { value: randomUUID(), expected: request.expected, expires: Date.now() + 60000 };
        return {
          ...preview,
          traceId: profile.traceId,
          caseNo: profile.caseNo,
          arkBuild: profile.arkBuild,
          revision: profile.revision,
          confirmation: permit.value,
        };
      }
      if (
        request.op !== "execute" ||
        !permit ||
        request.confirmation !== permit.value ||
        request.expected !== permit.expected ||
        Date.now() >= permit.expires
      ) {
        throw Error("确认已失效，请重新预演。");
      }
      permit = null; // Every attempt consumes its confirmation, including failures.
      const receipt = await runMappedPlan(plan, true);
      checkScope(current(), request);
      return receipt;
    } finally {
      busy = false;
    }
  };
}
