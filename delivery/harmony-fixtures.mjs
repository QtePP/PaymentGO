/** Harmony Device 0.2.0 的三份合成输入，附加样例由固定数据变体产生。 */
const grid = {
  rules: [
    { action: "show", module: "showcase", channel: "OPERATION", event: "S003", min_ratio: 0.5, min_ms: 500 },
    { action: "show", module: "grid_module", channel: "OPERATION", event: "S002", min_ratio: 0.5, min_ms: 500 },
    { action: "show", module: "grid", channel: "OPERATION", event: "S003", min_ratio: 0.5, min_ms: 500 },
    { action: "click", module: "grid", channel: "OPERATION", event: "C001" },
  ],
  facts: [
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "showcase",
      object: "card_a",
      slot: "1",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid_module",
      object: "grid_root",
      slot: "1",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_1",
      slot: "1",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_2",
      slot: "2",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_3",
      slot: "3",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_4",
      slot: "4",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_5",
      slot: "5",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_6",
      slot: "6",
      ratio: 0.45,
      continuous_ms: 750,
    },
    { action: "click", step: "tap3", page: "P001", module: "grid", object: "svc_3", slot: "3" },
  ],
  reports: [
    {
      channel: "OPERATION",
      event: "S003",
      step: "entry",
      page: "P001",
      module: "showcase",
      object: "card_a",
      slot: "1",
    },
    {
      channel: "OPERATION",
      event: "S002",
      step: "entry",
      page: "P001",
      module: "grid_module",
      object: "grid_root",
      slot: "1",
    },
    {
      channel: "OPERATION",
      event: "S003",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_1",
      slot: "1",
    },
    {
      channel: "OPERATION",
      event: "S003",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_2",
      slot: "2",
    },
    {
      channel: "OPERATION",
      event: "S003",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_3",
      slot: "3",
    },
    {
      channel: "OPERATION",
      event: "S003",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_2",
      slot: "2",
    },
    {
      channel: "OPERATION",
      event: "S003",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_5",
      slot: "5",
    },
    {
      channel: "OPERATION",
      event: "C001",
      step: "tap3",
      page: "P001",
      module: "grid",
      object: "svc_3",
      slot: "3",
    },
  ],
  sources: { OPERATION: "fixture" },
};
const batch = {
  rules: [
    { action: "show", module: "showcase", channel: "OPERATION", event: "S003", min_ratio: 0.5, min_ms: 500 },
    { action: "show", module: "grid_module", channel: "OPERATION", event: "S002", min_ratio: 0.5, min_ms: 500 },
    { action: "show", module: "grid", channel: "OPERATION", event: "S003", min_ratio: 0.5, min_ms: 500 },
    { action: "click", module: "grid", channel: "OPERATION", event: "C001" },
  ],
  facts: [
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "showcase",
      object: "card_a",
      slot: "1",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid_module",
      object: "grid_root",
      slot: "1",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_1",
      slot: "1",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_2",
      slot: "2",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_3",
      slot: "3",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_4",
      slot: "4",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_5",
      slot: "5",
      ratio: 0.8,
      continuous_ms: 750,
    },
    {
      action: "show",
      step: "entry",
      page: "P001",
      module: "grid",
      object: "svc_6",
      slot: "6",
      ratio: 0.45,
      continuous_ms: 750,
    },
    { action: "click", step: "tap3", page: "P001", module: "grid", object: "svc_3", slot: "3" },
  ],
  reports: [
    {
      channel: "OPERATION",
      event: "S003",
      step: "entry",
      page: "P001",
      module: "showcase",
      object: "card_a",
      slot: "1",
    },
    {
      channel: "OPERATION",
      event: "S002",
      step: "entry",
      page: "P001",
      module: "grid_module",
      object: "grid_root",
      slot: "1",
    },
    {
      channel: "OPERATION",
      event: "S003",
      step: "entry",
      page: "P001",
      module: "grid",
      instances: [
        { object: "svc_1", slot: "1" },
        { object: "svc_2", slot: "2" },
        { object: "svc_3", slot: "3" },
        { object: "svc_4", slot: "4" },
        { object: "svc_5", slot: "5" },
      ],
    },
    {
      channel: "OPERATION",
      event: "C001",
      step: "tap3",
      page: "P001",
      module: "grid",
      object: "svc_3",
      slot: "3",
    },
  ],
  sources: { OPERATION: "fixture" },
};
const signals = {
  rules: [
    {
      action: "request_end",
      module: "grid",
      channel: "MAINTENANCE",
      event: "demo_result",
      required: ["funcId", "subFuncId", "innerEventID", "transId", "requestId"],
      params: { funcResult: "success" },
    },
    { action: "enter", module: "gift", channel: "H5", event: "demo_gift_open" },
  ],
  facts: [
    { step: "feed", action: "request_end", page: "P001", module: "grid", object: "grid_root", slot: "1" },
    { step: "open", action: "enter", page: "H5_page", module: "gift", object: "gift_home", slot: "1" },
  ],
  reports: [
    {
      channel: "MAINTENANCE",
      step: "feed",
      event: "demo_result",
      page: "P001",
      module: "grid",
      object: "grid_root",
      slot: "1",
      params: {
        funcId: "demo_func",
        subFuncId: "demo_sub",
        innerEventID: "demo_inner",
        transId: "tx_a",
        requestId: "rq_a",
        funcResult: "success",
      },
    },
  ],
  sources: { MAINTENANCE: "fixture", H5: "unavailable" },
};

const cloneInput = (x) => structuredClone(x);
const complete = cloneInput(grid);
complete.reports[5] = { ...complete.reports[5], object: "svc_4", slot: "4" };
const unknown = cloneInput(complete);
delete unknown.facts[2].continuous_ms;
const clue = cloneInput(complete);
clue.sources.OPERATION = "hilog";
const invalid = cloneInput(signals);
delete invalid.reports[0].params.requestId;
const extra = cloneInput(complete);
extra.reports.push({ ...extra.reports[2], object: "svc_6", slot: "6" });
function commute(reentry, duplicate) {
  const rule = {
    action: "show",
    channel: "OPERATION",
    module: "commute",
    event: "demo_commute_visible",
    min_ratio: 0.5,
    min_ms: 500,
  };
  const visits = reentry ? ["visit1", "visit2"] : ["visit1"];
  // The independent driver emits a single qualified fact per visit, even across refreshes.
  const facts = visits.map((step) => ({
    step,
    action: "show",
    page: "P001",
    module: "commute",
    object: "commute_card",
    slot: "1",
    ratio: 0.75,
    continuous_ms: 800,
  }));
  const record = {
    step: "visit1",
    event: rule.event,
    channel: rule.channel,
    page: "P001",
    module: "commute",
    object: "commute_card",
    slot: "1",
  };
  const reports = [record];
  if (reentry) reports.push({ ...record, step: "visit2" });
  if (duplicate) reports.push({ ...record });
  return { rules: [rule], facts, reports, sources: { OPERATION: "fixture" } };
}
export const trackExamples = {
  equal: { traceId: "TC-41", label: "漏报与重报相抵", input: grid },
  batch: { traceId: "TC-41", label: "合并上报", input: batch },
  exposure: { traceId: "TC-41", label: "连续时长未知", input: unknown },
  hilog: { traceId: "TC-41", label: "仅有 HiLog", input: clue },
  extra: { traceId: "TC-41", label: "未达标却上报", input: extra },
  h5: { traceId: "TC-42", label: "缺少 H5 云端凭证", input: signals },
  param: { traceId: "TC-42", label: "运维参数缺失", input: invalid },
  refresh: { traceId: "TC-31", label: "同次刷新去重", input: commute(false, false) },
  repeated: { traceId: "TC-31", label: "刷新重复曝光", input: commute(false, true) },
  reenter: { traceId: "TC-32", label: "退出后重新进入", input: commute(true, false) },
};
export const trackCases = ["TC-41", "TC-42", "TC-31", "TC-32"];
export function trackDefault(id) {
  return Object.keys(trackExamples).find((key) => trackExamples[key].traceId === id);
}
const seeControl = (id) => ({ op: "wait_for", id: "REPLACE_" + id, timeout_ms: 8000 });
const markStep = (label) => ({ op: "mark", label });
const tapControl = (id) => ({ op: "tap", id: "REPLACE_" + id });
const observeControl = (id) => ({ op: "observe", id: "REPLACE_" + id, samples: 3, interval_ms: 250 });
const backStep = { op: "back" };
const entry = [
  markStep("开始记录"),
  seeControl("home_root"),
  { op: "swipe", direction: "right" },
  seeControl("feed_root"),
];
const leave = [{ op: "swipe", direction: "left" }, seeControl("home_root"), markStep("结束记录")];
const showGrid = {
  op: "swipe_until",
  container_id: "REPLACE_feed_root",
  direction: "up",
  id: "REPLACE_grid_root",
  max_swipes: 4,
};
const refreshSteps = () => [
  { op: "swipe", container_id: "REPLACE_feed_root", direction: "down" },
  seeControl("commute_card"),
];
const plans = {
  "TC-41": [
    showGrid,
    seeControl("grid_root"),
    observeControl("grid_root"),
    seeControl("service_3"),
    tapControl("service_3"),
    seeControl("service_detail"),
    backStep,
    seeControl("grid_root"),
  ],
  "TC-42": [
    showGrid,
    seeControl("grid_root"),
    markStep("核对请求结束事实"),
    seeControl("gift_entry"),
    tapControl("gift_entry"),
    seeControl("gift_root"),
    backStep,
    seeControl("feed_root"),
  ],
  "TC-31": [
    seeControl("commute_card"),
    observeControl("commute_card"),
    ...refreshSteps(),
    ...refreshSteps(),
    ...refreshSteps(),
    markStep("核对访问周期与曝光"),
  ],
  "TC-32": [
    seeControl("commute_card"),
    observeControl("commute_card"),
    ...leave,
    ...entry,
    seeControl("commute_card"),
    observeControl("commute_card"),
  ],
};
/** Built-in templates are for offline preview. The caller must map controls and capture separate facts. */
export function gesturePlan(id) {
  if (!Object.hasOwn(plans, id)) throw Error("未绑定此端侧用例。");
  return { name: "PaymentGo-" + id, steps: structuredClone([...entry, ...plans[id], ...leave]) };
}
