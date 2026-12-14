import { cacheLimit } from "../logic/limits.mjs";
import { box, row, col, btn, txt, head, ico, title, tag, meter, field, check } from "./dsl.mjs";

export const artifactIcons = [
  "message-square",
  "clipboard-check",
  "pencil",
  "save",
  "history",
  "file-text",
  "git-branch",
  "list-checks",
  "smartphone",
  "cloud",
  "circle-check",
  "arrow-right",
];

const sections = { prd: "PRD", se: "SE 方案", story: "端云 Story", plan: "测试设计" };
const documents = { outline: "测试方案", sheet: "测试用例.xlsx", mind: "评审脑图.xmind" };
const branches = { MGMT: "运营管理台", SCHD: "定时任务", ASYNC: "异步任务", API: "接口" };
const keys = Object.keys(branches);

export function example(req) {
  if (req.id === "PG-233")
    return {
      goal: "负一屏游戏推荐演练。核对卡片曝光、点击和详情落地，确认打开的游戏与点击目标一致。",
      risk: "卡片复用或推荐位刷新后，点击记录的游戏与实际落地游戏不一致。",
      client: "游戏卡片可见时记录曝光。点击时保留当时的游戏编号，详情页到达后再核对实际游戏。",
      server: "分发游戏推荐位与落地目标。按同一次点击关联详情回执，未收到回执时保留待核对状态。",
      boundary: "演练顺序为游戏卡片曝光 → 游戏推荐点击 → 游戏详情到达 → 落地游戏核对。仅点击不能确认落地。",
      tests: [
        ["切换游戏推荐位配置", "仅演练分组出现目标游戏，未展示的卡片不计曝光"],
        ["点击后跨越推荐位轮换时刻", "详情仍对应点击时的游戏，轮换后的新卡片独立记录曝光"],
        ["延迟返回上一次游戏点击的详情回执", "按点击关联回执，不把先前的落地记到本次点击"],
        ["查询游戏推荐与落地目标", "演练断言 gameId 和 landingGameId 均为 game-A，任一缺失时待核对"],
      ],
    };
  if (req.id === "PG-222")
    return {
      goal: "负一屏元服务入口分发演练。核对入口可见性、打开结果与失败后的重试入口。",
      risk: "将点击当作打开成功，或旧的成功回调覆盖本次失败提示。",
      client: "卡片可见时记录曝光，点击后按本次打开结果展示元服务或重试入口。失败时保留当前卡片。",
      server: "返回元服务标识与失败兜底动作。按打开次数分别记录结果，避免重试覆盖首轮回执。",
      boundary: "演练顺序为元服务卡片曝光 → 元服务入口点击 → 首次打开成功 → 再次打开失败 → 兜底入口展示。",
      tests: [
        ["在演练分组启用元服务入口", "目标卡片可见且可点击，对照分组保持原状"],
        ["跨元服务入口投放截止时间刷新", "到期后不再分发该入口，已完成的打开记录仍可核对"],
        ["首次打开成功，再模拟第二次打开失败", "失败后显示重试入口，延迟到达的旧回执不能将本次改为成功"],
        ["查询元服务入口与失败兜底", "演练断言 serviceId 为 service-A，fallbackAction 为 retry"],
      ],
    };
  if (req.id === "PG-194")
    return {
      goal: "负一屏内容分发演练。逐卡位核对原始曝光，另按内容去重，切换后确认详情目标。",
      risk: "位置 1 重报且位置 2 漏报时，曝光总数与内容种数仍可能一致，须逐位置核对。",
      client: "位置 1 和位置 2 展示同一内容 A 时分别上报曝光。切换后记录位置 3 的内容 B 曝光，再核对 B 的详情。",
      server: "保留 3 条原始曝光，按位置检查漏报和重报。同一访问内按内容编号去重得到 A、B 两种内容。",
      boundary: "演练顺序为位置 1 · A 曝光 → 位置 2 · A 曝光 → 切换至内容 B → 位置 3 · B 曝光 → 内容 B 详情到达。",
      tests: [
        ["将内容 A 配置到位置 1 和位置 2", "两处原始曝光均保留，按内容去重为一种"],
        ["到达投放切换时间后展示位置 3 的内容 B", "新增一次曝光，点击后到达内容 B 详情"],
        ["模拟位置 1 重报并漏掉位置 2 的曝光", "即便总数仍为 3 条且包含 2 种内容，也需标出两处位置差异"],
        [
          "查询内容分发与详情目标",
          "演练断言 contentId 和 detailContentId 均为 content-B，rawExposureCount 为 3，distinctContentCount 为 2",
        ],
      ],
    };
  const limit = cacheLimit(req);
  if (/退款/.test(req.title))
    return {
      goal: "退款请求重试时，同一退款号只产生一笔有效入账。",
      risk: "接口已成功但端侧超时，重试和补偿任务先后发起重复入账。",
      client: "超时后按原退款号查询处理状态，只展示一次退款结果。",
      server: "按退款号关联多次请求和同一笔入账流水，分别核对原路退款与余额退回。",
      boundary: "端侧成功提示和实际入账分开核对，缺少入账流水时保留待查状态。",
      tests: [
        ["分别启用原路退款与余额退款配置", "每个场景只进入对应渠道"],
        ["重试与定时补偿在同一时刻触发", "同一退款号只产生一笔入账"],
        ["模拟退款结果重复回调", "客户端只展示一次成功结果"],
        ["以同一退款号重试并查询流水", "重复请求关联同一笔有效入账流水"],
      ],
    };
  if (req.id === "PG-248")
    return {
      goal: "弱网时仍可查看近期通勤信息，过期后明确提示刷新。",
      risk: "重读缓存延长有效期，或重连时旧响应覆盖新估时。",
      client: "显示缓存年龄，在到期瞬间隐藏旧估时，重连后只展示新响应。",
      server: "保留原始生成时间和有效时长，缓存命中时不重置计时。",
      boundary: limit
        ? "端云统一用秒计算缓存年龄，达到 " + limit + " 秒即过期。"
        : "过期时限待产品确认，确认前不能签收。",
      tests: [
        ["切换缓存时限", "仅目标分组生效，空配置不覆盖原值"],
        [
          limit ? "比较 " + [limit - 1, limit, limit + 1].join("、") + " 秒" : "确认过期时限",
          limit ? limit - 1 + " 秒仍可见，到期及之后隐藏估时" : "待明确边界",
        ],
        ["模拟重连后旧响应晚到", "刷新保持最新结果，曝光不重复"],
        ["校验 expiresAfterSec", limit ? "有效时长为 " + limit + " 秒，重读不改变生成时间" : "时限待确认"],
      ],
    };
  if (req.id === "PG-247")
    return {
      goal: "统一结果页与支付横幅的实付金额，明确展示多券优惠。",
      risk: "把预估金额当作实付金额，或展开多券明细时重复扣减。",
      client: "实付金额优先展示，券包默认折叠，展开后显示明细。",
      server: "统一返回实付金额、优惠总额和券明细，展示层不重复计算。",
      boundary: "以订单的实付金额为准。优惠明细失败时保留实付值。",
      tests: [
        ["切换券包展示配置", "只改变明细展开方式，实付金额不变"],
        ["跨越优惠到期时刻", "已支付订单保留支付时的结算金额"],
        ["延迟返回多券明细", "优惠合计只展示一次，展开收起不重算"],
        ["核对 displayPriceSource", "金额源为 paid，列表与结果页实付值一致"],
      ],
    };
  if (req.id === "PG-242" || /领券|发券|领取编号/.test(req.title))
    return {
      goal: "弱网领券失败后可再次尝试，保留支付成功状态。",
      risk: "重试导致重复发券，或同一领取编号重复上报成功事件。",
      client: "失败券位提供内联重试，等待时锁定入口，支付状态保持不变。",
      server: "按领取编号去重，重复请求返回同一次发券结果。",
      boundary: "按领取编号关联端云记录，分开核对请求、实际权益和成功事件。",
      tests: [
        ["调整重试入口配置", "已领取订单不再次显示重试按钮"],
        ["跨补偿任务窗口重试", "补偿与人工重试只产生一次有效权益"],
        ["弱网连续点击后重连", "支付成功状态不变，成功事件只上报一次"],
        ["重复提交同一领取编号", "两次调用只对应一笔发券流水"],
      ],
    };
  if (req.id === "PG-243")
    return {
      goal: "按风险分级提醒，避免频繁打扰常用设备用户。",
      risk: "高风险场景被降级，或同一请求反复弹出确认。",
      client: "高风险展示强确认，中低风险按策略展示提醒。",
      server: "返回风险等级和确认有效期，按请求编号记录一次选择。",
      boundary: "风险未知时保留强确认，过期请求不接受操作。",
      tests: [
        ["下发不同城市的提醒策略", "高风险仍强确认"],
        ["确认在有效期结束后到达", "提示重新发起，无重复确认"],
        ["重复送达同一提醒", "同一请求仅出现一次提示"],
        ["检查风险等级为空的响应", "缺失等级时不会降低确认要求"],
      ],
    };
  const target = req.title.split("·").at(-1).trim() || req.title;
  const scope = req.service || req.business || "当前服务";
  return {
    goal: `核对「${target}」在${scope}的预期表现和异常处理。`,
    risk: "配置范围超出预期，旧版本或晚到的响应覆盖新状态。",
    client: `核对「${target}」的入口、结果展示与异常提示。`,
    server: `梳理${scope}关联接口的输入、响应和重复请求处理。`,
    boundary: "核对两端使用的版本和关联编号，明确异常时保留哪一侧的状态。",
    tests: [
      [`核对${scope}配置范围`, "仅预期分组生效，撤回后可恢复"],
      ["核对任务触发与补偿窗口", "到期只处理一次，未涉及定时任务时记录适用性"],
      ["模拟旧消息晚到和重复送达", "最终状态不回退，重复事件可识别"],
      [`核对「${target}」接口结果`, "响应与本次请求编号匹配，错误原因可定位"],
    ],
  };
}

function criteriaFor(req) {
  if (Array.isArray(req.acceptance) && req.acceptance.length) return [...req.acceptance];
  const sample = example(req);
  return [sample.client, sample.server, sample.boundary];
}

/** Independent local draft. A PRD revision invalidates downstream rehearsal checklists. */
export function initArtifacts(req) {
  return {
    reqId: req.id,
    workspaceId: req.workspaceId,
    version: req.version,
    section: "prd",
    doc: "outline",
    branch: "MGMT",
    editing: false,
    draft: "",
    revisions: [criteriaFor(req)],
    storyDone: [],
    checks: [],
  };
}

function matches(req, art) {
  return art.reqId === req.id && art.workspaceId === req.workspaceId && art.version === req.version;
}

const current = (art) => art.revisions.at(-1);
const sameLines = (a, b) => a.length === b.length && a.every((line, i) => line === b[i]);
const toggle = (items, key) => (items.includes(key) ? items.filter((k) => k !== key) : [...items, key]);
const steps = ["方案拆分", "实现与自测", "联调记录"];

/** Press actions include their workspace binding. Text field changes use the active input. */
export function artifactsAction(req, art, name, context = {}) {
  if (
    !matches(req, art) ||
    (name !== "art.field" && (context.reqId !== req.id || context.workspaceId !== req.workspaceId)) ||
    (context.revision !== undefined && context.revision !== art.revisions.length)
  )
    return "已切换需求，请重新打开当前交付物";
  const { key } = context;
  if (name === "art.section" && Object.hasOwn(sections, key)) {
    art.section = key;
    return;
  }
  if (name === "art.document" && Object.hasOwn(documents, key)) {
    art.doc = key;
    return;
  }
  if (name === "art.branch" && keys.includes(key)) {
    art.branch = key;
    return;
  }
  if (req.stage === "release") return "已交付的记录仅供查看";
  if (name === "art.edit" && !art.editing) {
    art.draft = current(art).join("\n");
    art.editing = true;
  } else if (
    name === "art.field" &&
    art.editing &&
    context.field === "art.draft" &&
    typeof context.value === "string"
  ) {
    art.draft = context.value;
  } else if (name === "art.cancel") {
    art.editing = false;
    art.draft = "";
  } else if (
    name === "art.history" &&
    Number.isInteger(key) &&
    key >= 0 &&
    key < art.revisions.length - 1 &&
    !art.editing
  ) {
    art.draft = art.revisions[key].join("\n");
    art.editing = true;
    return "已载入历史口径，保存后生成新修订";
  } else if (name === "art.save" && art.editing) {
    const lines = art.draft
      .split(/\r?\n/)
      .map((v) => v.trim())
      .filter(Boolean);
    if (!lines.length) return "至少保留一条验收口径";
    if (lines.length > 12 || art.draft.length > 1500) return "最多 12 条验收口径，合计不超过 1500 个字符";
    if (sameLines(lines, current(art))) return "验收口径尚未修改";
    art.revisions.push(lines);
    art.editing = false;
    art.draft = "";
    art.storyDone = [];
    art.checks = [];
    return `已保存工作区修订 R${art.revisions.length}，请重新核对 Story 与测试设计`;
  } else if (name === "art.story" && /^(?:client|server)-[012]$/.test(key)) {
    art.storyDone = toggle(art.storyDone, key);
  } else if (name === "art.review" && keys.includes(key)) {
    art.checks = toggle(art.checks, key);
  }
}

function bind(art, key) {
  return { reqId: art.reqId, workspaceId: art.workspaceId, key, revision: art.revisions.length };
}

function tabs(art, items, active, action) {
  return row(
    "art-tabs wrap gap4",
    Object.entries(items).map(([key, label]) =>
      btn(label, action, bind(art, key), "btn sm quiet" + (active === key ? " selected" : ""), "", {
        pressed: active === key,
      }),
    ),
  );
}

function line(label, text) {
  return box("art-line", txt(label, "small sub"), txt(text, "art-prose"));
}

function criteria(art) {
  return col(
    "gap0",
    current(art).map((value, index) => line(`AC-${String(index + 1).padStart(2, "0")}`, value)),
  );
}

function next(art, key) {
  return btn(`查看${sections[key]}`, "art.section", bind(art, key), "btn sm quiet", "arrow-right");
}

function prd(req, art, sample, frozen) {
  return box(
    "art-grid",
    col(
      "panel gap16",
      row("between wrap", title("产品需求"), tag(req.source === "WiseDevOps" ? "WiseDevOps · 样例" : "本地草稿")),
      txt(req.summary || sample.goal, "art-prose"),
      row(
        "between wrap art-sep",
        title("验收口径", 3),
        !frozen && !art.editing && btn("修订口径", "art.edit", bind(art, "edit"), "btn sm", "pencil"),
      ),
      art.editing && !frozen
        ? [
            field("art.draft", art.draft, "每行一条验收口径", {
              label: "验收口径，每行一条",
              multiline: true,
              rows: 6,
              maxLength: 1500,
              cls: "art-draft",
            }),
            txt("每行一条。保存后请重新核对 Story、测试设计与验收记录。", "small sub"),
            row(
              "wrap",
              btn("保存修订", "art.save", bind(art, "save"), "btn primary sm", "save"),
              btn("取消", "art.cancel", bind(art, "cancel"), "btn quiet sm"),
            ),
          ]
        : criteria(art),
      next(art, "se"),
    ),
    col(
      "panel gap12",
      row("gap8", ico("history", 17, "sub"), title("工作区修订", 3)),
      txt("仅保存在当前演练工作区，不回写需求单。", "small sub"),
      col(
        "art-history gap0",
        art.revisions
          .map((rev, i) =>
            row(
              "between art-commit wrap",
              col(
                "gap4 grow",
                txt(`R${i + 1} · ${i === 0 ? "初始口径" : "本地修订"}`, "strong"),
                txt(`${rev.length} 条 · ${rev[0]}`, "small muted art-preview"),
              ),
              i === art.revisions.length - 1
                ? tag("当前", "blue")
                : !frozen &&
                    btn("载入草稿", "art.history", bind(art, i), "btn sm quiet", "", {
                      disabled: art.editing,
                    }),
            ),
          )
          .reverse(),
      ),
    ),
  );
}

const sides = [
  ["client", "smartphone", "端侧 · ArkTS"],
  ["server", "cloud", "云侧 · Java 微服务"],
];

function se(req, art, sample) {
  return box(
    "art-grid",
    col(
      "panel gap16",
      row("gap8", ico("file-text", 18, "blue"), title("需求设计说明书")),
      txt(sample.goal, "art-prose"),
      sides.map(([key, icon, label]) =>
        col("art-sep gap6", row("gap8", ico(icon, 16, "sub"), title(label, 3)), txt(sample[key], "art-prose")),
      ),
      col(
        "art-sep gap0",
        line("端云约定", sample.boundary),
        line("回退方案", "暂停扩大生效范围，恢复上一版配置与构建，再复核端云结果。"),
      ),
      next(art, "story"),
    ),
    col(
      "panel gap12",
      row("between wrap", title("关联验收口径", 3), tag(`R${art.revisions.length}`)),
      criteria(art),
      txt("同步调整端云分工前，请核对本次修订。", "muted small"),
      next(art, "prd"),
    ),
  );
}

function progress(done, total, label) {
  return col(
    "gap8",
    row("between", txt(label, "small sub"), txt(`${done} / ${total}`, "strong small")),
    meter((done * 100) / total),
  );
}

function stories(req, art, sample, frozen) {
  return col(
    "gap16",
    box(
      "art-stories",
      sides.map(([key, icon, label]) => {
        const done = art.storyDone.filter((s) => s.startsWith(key + "-")).length;
        return col(
          "panel gap16",
          row(
            "between wrap",
            row("gap8", ico(icon, 18, "blue"), title(label, 3)),
            txt(`story-${key}.md`, "mono small muted"),
          ),
          txt(sample[key], "art-prose"),
          frozen && !done ? txt("无本地 Story 进度记录", "small sub") : progress(done, steps.length, "Story 进度"),
          steps.map((step, i) => {
            const id = `${key}-${i}`;
            return frozen
              ? row("gap8", ico(art.storyDone.includes(id) ? "circle-check" : "list-checks"), txt(step))
              : check(step, art.storyDone.includes(id), "art.story", bind(art, id));
          }),
        );
      }),
    ),
    col(
      "panel gap8",
      row("between wrap", row("gap8", ico("git-branch", 17, "sub"), title("端云联调", 3)), next(art, "plan")),
      txt(sample.boundary, "art-prose"),
      txt("文件名和勾选进度仅供演练。代码合入、部署与执行结果另行核验。", "small muted"),
    ),
  );
}

function testDesign(req, art, sample, frozen) {
  const branch = art.branch;
  const [scenario, expect] = sample.tests[keys.indexOf(branch)];
  const caseId = `${req.id}_${branch}_001`;
  const detail =
    art.doc === "outline"
      ? [
          line("测试目标", sample.goal),
          line("主要风险", sample.risk),
          line("测试范围", "覆盖端侧体验与云侧接口，检查配置、时间边界和异步结果。"),
          line("检查点", scenario),
          line("预期", expect),
        ]
      : art.doc === "sheet"
        ? [
            line("需求编号", req.id),
            line("用例编号", caseId),
            line("前置条件", `准备 ${req.version} 的演练数据并核对端云构建版本。`),
            line("测试步骤", scenario),
            line("预期结果", expect),
            txt("53 列模板节选，仅预览演练字段。", "small muted"),
          ]
        : col(
            "art-map gap12",
            title(req.title, 3),
            keys.map((k, i) =>
              box(
                "art-leaf" + (branch === k ? " current" : ""),
                txt(branches[k], "strong"),
                txt(sample.tests[i][0], "sub"),
                txt(sample.tests[i][1], "small muted"),
              ),
            ),
          );
  return box(
    "art-grid art-test",
    col(
      "panel gap16",
      title("测试分支", 3),
      frozen && !art.checks.length
        ? txt("无本地设计复核记录", "small sub")
        : progress(art.checks.length, keys.length, "已核对设计"),
      col(
        "gap6",
        keys.map((key) =>
          btn(
            `${branches[key]} · ${key}`,
            "art.branch",
            bind(art, key),
            "art-branch" + (branch === key ? " selected" : ""),
            art.checks.includes(key) ? "circle-check" : "list-checks",
            { pressed: branch === key },
          ),
        ),
      ),
      txt("核对设计后，仍需单独执行与验收。", "small sub"),
    ),
    col(
      "panel gap16",
      tabs(art, documents, art.doc, "art.document"),
      row("between wrap", title(branches[branch], 3), txt(caseId, "small mono sub")),
      col("gap0", detail),
      row(
        "wrap between art-sep",
        frozen
          ? txt("交付记录 · 只读", "sub")
          : check("已核对本分支测试设计", art.checks.includes(branch), "art.review", bind(art, branch)),
        btn("查看测试验收", "tab.open", { id: req.id, kind: "evidence" }, "btn sm", "clipboard-check"),
      ),
    ),
  );
}

/** One view per workspace; all interactions stay within the selected requirement. */
export function artifactsView(req, art) {
  if (!matches(req, art)) return txt("交付物与当前工作区或版本不匹配。", "red");
  const sample = example(req);
  const frozen = req.stage === "release";
  const render = { prd, se, story: stories, plan: testDesign };
  return col(
    "art-root gap16",
    head(
      "需求交付物",
      `${req.id} · ${req.title} · ${req.version}`,
      btn("导出本版交付包", "delivery.zip", { id: req.id }, "btn primary", "download", {
        disabled: art.editing,
        title: art.editing ? "请先完成当前编辑" : "PRD、SE、端云 Story、测试三件套和报告",
      }),
      btn("在会话中讨论", "tab.open", { id: req.id, kind: "session", key: "main" }, "btn", "message-square"),
    ),
    row(
      "between wrap",
      tabs(art, sections, art.section, "art.section"),
      tag(frozen ? "交付记录 · 只读" : `工作区修订 R${art.revisions.length}`),
    ),
    render[art.section](req, art, sample, frozen),
  );
}
