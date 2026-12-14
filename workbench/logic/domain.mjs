import { initialRequests, candidates, examples } from "./fixtures.mjs";
import { hiBoardTopics, topicByReq } from "./hiboard.mjs";
export const members = [
  ["lead", "宋宁", "全栈", "交付协作"],
  ["qa", "沈越", "测试", "测试工程师"],
  ["pm", "林芮", "产品", "产品经理"],
  ["se", "高远", "SE", "系统工程师"],
  ["client", "李沐", "端侧开发", "鸿蒙开发"],
  ["cloud", "顾川", "云侧开发", "微服务开发"],
  ["ops", "赵晴", "运营", "运营专员"],
  ["reader", "许舟", "全栈", "跨端协作"],
].map(([id, name, role, job]) => ({ id, name, role, job }));
export const stages = {
  discover: "澄清与原型",
  design: "SE 方案",
  build: "端云实现",
  verify: "测试验证",
  release: "交付回看",
};
export const services = ["支付结果", "负一屏", "钱包", "风控", "服务分发", "公共", "测试平台"];
export const businessUnits = ["支付业务", "钱包", "风控", "服务分发", "公共"];
export const runtimeName = { main: "本机", server: "服务器" };
export const shortName = (req) => req.title.split(" · ").at(-1);
export const timeNow = () =>
  new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
export const uid = () => crypto.randomUUID().replaceAll("-", "");
function toService(r) {
  if (r.service) return r.service;
  if (r.title.startsWith("负一屏")) return "负一屏";
  if (/云龙|端侧核验|测试设计/.test(r.title)) return "测试平台";
  return r.business === "支付业务" ? "支付结果" : r.business;
}
export function makeRequest(r) {
  const service = toService(r);
  if (!services.includes(service) || !/^PG-\d{3,8}$/.test(r.id)) throw Error("请指定正确的服务和需求编号");
  const topic = shortName(r);
  const summary = r.summary || `完成「${topic}」，确保端云展示一致，补齐主流程和异常分支的验证记录。`;
  return {
    ...r,
    service,
    workspaceId: "ws-" + r.id.toLowerCase(),
    summary,
    acceptance: r.acceptance || [
      `主流程按预期完成「${topic}」`,
      "异常与重试不重复写入，保留可复核的提示",
      "端侧和云侧回执可关联到同一业务编号",
    ],
    rr: r.source === "WiseDevOps" ? "SR10" + r.id.slice(3) + "DG" : null,
  };
}
export function demoRequests() {
  return initialRequests.map((r) => {
    const topic = topicByReq(r.id);
    const req = makeRequest(
      topic
        ? {
            ...r,
            title: topic.title,
            summary: topic.summary,
            acceptance: [...topic.acceptance],
            signal: topic.signal,
            service: "负一屏",
            business: "服务分发",
            includesPrototype: true,
            topic: topic.topic,
          }
        : { ...r },
    );
    if (r.id === "PG-240") req.includesPrototype = true;
    if (r.id === "PG-239") {
      req.title = "支付结果页 · 退款重试幂等";
      req.proto = {
        variants: ["退款处理中", "退款成功"],
        messages: [
          {
            who: "沈越",
            role: "user",
            text: "退款操作超时后发起重试，怎么核对没有重复入账？",
            time: "10:08",
          },
          {
            who: "测试助手",
            role: "assistant",
            text: "按同一个退款号查请求、入账流水和成功提示。先收齐回执，再核对是否只有一次入账。",
            time: "10:09",
          },
        ],
      };
      req.summary = "退款请求超时后会自动重试。联调需确认一笔退款只入账一次，客户端只展示一条结果。";
      req.acceptance = [
        "同一退款号的重试只生成一条入账流水",
        "原路退款与余额退回的结果分别正确",
        "重试期间不重复展示退款成功提示",
      ];
    }
    if (r.id === "PG-242") {
      req.summary = "一次领券，在弱网下出现两次请求和两条成功事件。分别检查成功页、实际权益与采集记录。";
      req.acceptance = [
        "一次领取只展示一次成功页",
        "按同一领取编号核对发券流水",
        "确认端侧成功事件与运营汇总的去重口径",
      ];
    }
    if (r.id === "PG-248") req.signal = "等待测试复核弱网缓存策略";
    return req;
  });
}
export const importable = candidates.map((r) =>
  makeRequest({ ...r, source: "WiseDevOps", signal: "刚导入，等待分诊", health: "ok" }),
);
export const taskColumns = { todo: "待我处理", doing: "执行中", waiting: "等待协作", done: "已完成" };
export function demoIssues() {
  return [
    [
      "PG-113",
      "PG-239",
      "确认退款重试只入账一次",
      "todo",
      "待验收",
      "服务器",
      "server",
      "evidence",
      ["查询同一退款号下的流水", "复核端云回执与重试后的成功事件"],
    ],
    [
      "PG-114",
      "PG-248",
      "安排鸿蒙端二次回归",
      "todo",
      "待启动",
      "鸿蒙真机助手",
      "smartphone",
      "schedule",
      ["确认实验室机型与系统版本", "复测缓存到期和恢复网络两条路径"],
    ],
    [
      "PG-112",
      "PG-241",
      "检查代码合入与部署版本",
      "doing",
      "顾川 负责",
      "本机",
      "monitor",
      "build",
      ["对比目标 Story 和合并记录", "核对测试环境构建版本"],
    ],
    [
      "PG-115",
      "PG-221",
      "汇总夜间回归结果",
      "doing",
      "",
      "质量日报",
      "bot",
      "report",
      ["汇总失败用例", "标记待复核项"],
    ],
    [
      "PG-108",
      "PG-242",
      "弱网领券重复上报排查",
      "waiting",
      "1 / 3 已完成",
      "等 2 个子任务",
      "git-branch",
      "decision",
      ["检查鸿蒙成功页", "核对发券流水", "核验成功事件"],
    ],
    [
      "PG-110",
      "PG-242",
      "核对云端发券流水",
      "waiting",
      "待验收",
      "顾川 · 开发",
      "user-round",
      "server",
      ["按领取编号关联请求", "查询实际权益数量"],
    ],
    [
      "PG-111",
      "PG-242",
      "核验运营成功事件",
      "waiting",
      "待启动",
      "赵晴 · 运营",
      "user-round",
      "events",
      ["按领取编号关联上报", "核对原始事件与汇总表"],
    ],
    [
      "PG-109",
      "PG-242",
      "核对真机成功页",
      "done",
      "已复核",
      "李沐 · 开发",
      "user-round",
      "device",
      ["对照一次领取的实际展示次数"],
    ],
  ].map(([id, reqId, title, status, hint, actor, icon, kind, steps]) => ({
    id,
    reqId,
    title,
    status,
    hint,
    actor,
    icon,
    kind,
    steps,
    checked: id === "PG-108" ? [0] : status === "done" ? [0] : [],
    memo: "",
    log: [{ at: "09:00", text: "创建任务，绑定 " + reqId }],
    parent: ["PG-109", "PG-110", "PG-111"].includes(id) ? "PG-108" : null,
  }));
}
export function record(issue, text) {
  issue.log.push({ at: timeNow(), text });
}
export function addIssue(db, { reqId, title, steps, source, actor, caseId, history }) {
  title = String(title ?? "").trim();
  if (!title || !db.reqs.some((r) => r.id === reqId)) throw Error("请填写标题并明确所属需求");
  const id = "PG-" + ++db.next;
  const entry = {
    id,
    reqId,
    title,
    steps: [...steps],
    checked: [],
    source: source || "手动创建",
    caseId: caseId || "",
    history: history || "",
    hint: "待启动",
    actor,
    icon: "user-round",
    kind: "custom",
    status: "todo",
    memo: "",
    log: [],
  };
  record(entry, "创建于 " + reqId + (caseId ? "，引用 " + caseId + " 的检查步骤" : ""));
  db.issues.unshift(entry);
  return entry;
}
export function moveIssue(db, issue, target) {
  if (!issue || !Object.hasOwn(taskColumns, target)) throw Error("请先选择任务");
  if (
    issue.kind === "decision" &&
    db.issues.some((i) => i.parent === issue.id && i.status !== "done") &&
    target === "done"
  )
    throw Error("请先收齐子任务回执");
  if (target === "done" && issue.kind === "evidence" && !db.reviews[issue.reqId]?.confirmed)
    throw Error("请先由测试完成证据复核");
  if (target === "done" && issue.checked.length !== issue.steps.length) throw Error("检查项还未复核完整");
  issue.status = target;
  issue.hint = { todo: "待处理", waiting: "待协作", doing: "核验中", done: "已复核" }[target];
  record(issue, "切换到「" + taskColumns[target] + "」");
  if (issue.parent) {
    const parent = db.issues.find((i) => i.id === issue.parent);
    const children = ["PG-109", "PG-110", "PG-111"].map((id) => db.issues.find((i) => i.id === id));
    parent.checked = children.flatMap((c, i) => (c.status === "done" ? [i] : []));
    const n = parent.checked.length;
    parent.status = n === 3 ? "todo" : "waiting";
    parent.hint = n + " / 3 已完成";
    parent.actor = n === 3 ? "等待复核" : "等 " + (3 - n) + " 个子任务";
    record(parent, "子任务 " + issue.id + " 更新");
  }
}
export const caseBook = examples
  .filter((row) => row?.[1]?.startsWith("H-"))
  .map(([id, history, title, lesson, steps]) => ({ id, history, title, lesson, steps }))
  .concat([
    ...hiBoardTopics.map(({ entry, reqId }) => ({ ...entry, reqId, library: "KB-HIBOARD" })),
    {
      id: "C138 v1",
      history: "H-981",
      title: "负一屏弱网通勤时长过期",
      lesson: "缓存时效和首次联网刷新需分开核对。",
      steps: ["构造 4 分钟、10 分钟与超时场景", "检查恢复网络后旧值是否闪回"],
    },
    {
      id: "C146 v3",
      history: "H-983",
      title: "退款重试只应入账一次",
      lesson: "入账次数要看流水与退款号的对应关系。",
      steps: ["核对原始退款号和重试请求", "核对实际入账流水与客户端结果"],
    },
    {
      id: "C152 v2",
      history: "H-991",
      title: "云龙 APITest 执行了参考用例",
      lesson: "成功码只能说明当次执行结果，需另核用例身份。",
      steps: ["回读 tcId、用例编号、步骤和断言", "按 taskId 查目标用例明细与日志"],
    },
    {
      id: "C163 v1",
      history: "H-997",
      title: "夜间质量日报与失败重跑",
      lesson: "同一失败用例重试时保留原始记录。",
      steps: ["汇总本版本失败用例", "按用例 ID 回查补跑任务"],
    },
  ]);
export const memberById = (id) => members.find((m) => m.id === id);
