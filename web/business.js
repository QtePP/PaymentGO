// Payment BU. All members in this synthetic directory can see the five demonstration areas.
window.choosePaymentArea = (member) => {
  const units = [
    {
      id: "distribution",
      name: "服务分发",
      icon: "route",
      title: "弱网重试路由",
      owner: "分发链路专家",
      caseID: 210,
      primary: "核对重试请求的路由结果",
      next: "复测服务分发的超时回退",
      event: "检查下游接收记录",
      release: "核验路由策略部署版本",
      verification: "确认分发重试只执行一次",
      topics: [
        [
          "同一次领取是否重复分发？",
          "先对齐入口请求，再分别看分发次数与下游结果。",
          "相同领取号的两次调用只有一次有效执行。",
          "按领取号聚合入口记录。",
          "逐项核对路由结果及下游回执。",
        ],
        [
          "两次请求是否到了同一服务？",
          "对照目标服务和部署环境，实例不同不等于服务不同。",
          "两次调用都进入同一环境的权益服务。",
          "确认两次请求的目标服务名。",
          "核对目标环境及部署版本。",
        ],
        [
          "重试有没有重复触发下游？",
          "按同一领取号核对下游业务回执，不以入口次数判断。",
          "第二次请求命中去重，没有新增业务结果。",
          "找出重试请求的业务关联号。",
          "比对下游成功记录和重试记录。",
        ],
      ],
    },
    {
      id: "common",
      name: "公共",
      icon: "blocks",
      title: "公共消息投递",
      owner: "公共服务专家",
      caseID: 310,
      primary: "核对公共消息重复投递",
      next: "复现消息重试与补偿",
      event: "检查公共消息的消费回执",
      release: "检查公共组件版本",
      verification: "确认重复通知只处理一次",
      topics: [
        [
          "重复上报发生在公共消息链路吗？",
          "分开核对生产、投递和消费记录。",
          "已对齐消息标识，业务生效一次。",
          "约定业务键和统计窗口。",
          "分别比对发布端与订阅端回执。",
        ],
        [
          "两条记录属于同一条业务消息吗？",
          "按原始消息标识和业务键关联。",
          "两条投递记录使用相同的业务键。",
          "核实是否为同一个消息主题。",
          "比较原消息编号与重投编号。",
        ],
        [
          "重复投递是否造成重复消费？",
          "以消费确认和业务结果为准。",
          "消费端已确认一次，重投没有新增权益。",
          "检查消费端去重记录。",
          "用业务流水核实消费结果。",
        ],
      ],
    },
    {
      id: "wallet",
      name: "钱包",
      icon: "wallet",
      title: "钱包权益到账",
      owner: "钱包账务专家",
      caseID: 410,
      primary: "核对钱包权益到账记录",
      next: "复测弱网后的钱包余额",
      event: "核对权益到账回执",
      release: "检查钱包服务部署版本",
      verification: "确认权益只入账一次",
      topics: [
        [
          "重复领取是否导致钱包多入账？",
          "以钱包流水和权益余额为依据。",
          "本次只有一笔有效入账。",
          "按领取编号定位权益账户。",
          "比对有效流水与领取前后的余额。",
        ],
        [
          "两次请求有几笔有效入账？",
          "同一领取编号下统计不重复的入账流水。",
          "同一领取编号只有一笔 V-318 流水。",
          "查询成功且未冲销的入账明细。",
          "按唯一流水编号复核。",
        ],
        [
          "钱包余额和权益流水一致吗？",
          "对齐入账时点后再看余额差额，排除展示缓存。",
          "可用权益从 2 张增至 3 张，与 V-318 一致。",
          "固定账户和领取时间窗口。",
          "用余额变化核对实际发券数。",
        ],
      ],
    },
    {
      id: "risk",
      name: "风控",
      icon: "shield-check",
      title: "风控重试计数",
      owner: "风控策略专家",
      caseID: 510,
      primary: "核对弱网重试的风控计数",
      next: "复测重复请求的策略判定",
      event: "核对风控事件口径",
      release: "核验风控策略版本",
      verification: "确认重试没有重复计数",
      topics: [
        [
          "同一次领取是否被风控计数两次？",
          "区分调用次数、判定次数与最终风险计数。",
          "示例中只有一次有效计数。",
          "确认同一主体和业务操作。",
          "核对策略版本与最终计数回执。",
        ],
        [
          "两次请求使用相同策略版本吗？",
          "先核验执行环境、策略编号和生效时间。",
          "两次判定都使用测试策略 R-23。",
          "按领取编号查找判定回执。",
          "比对版本号和生效区间。",
        ],
        [
          "重试是否额外占用一次额度？",
          "从同一统计窗口的计数结果核验。",
          "风险计数只增加一次，未重复占用额度。",
          "固定相同的统计对象和窗口。",
          "比对重试前后的计数变化。",
        ],
      ],
    },
    { id: "payment", name: "支付业务", icon: "credit-card", title: "弱网领券" },
  ];
  const idKey = "pg-bu-area-v1:" + member;
  const valid = (x) => units.find((u) => u.id === x);
  let active = valid(new URL(location.href).searchParams.get("bu"));
  if (!active)
    try {
      active = valid(sessionStorage.getItem(idKey)) || valid(localStorage.getItem(idKey));
    } catch (e) {
      /* No browser storage is required for the default workspace. */
    }
  const unit = active || valid("payment");
  const suffix = unit.id === "payment" ? "" : ":" + unit.id;
  const param = "?bu=" + unit.id;
  const textKey = "pg-tree-input:" + member + suffix;
  function restoreMap(name) {
    try {
      const value = JSON.parse(sessionStorage.getItem(textKey + name));
      if (Array.isArray(value))
        return new Map(
          value.filter((row) => Array.isArray(row) && typeof row[1] === "string" && row[1].length <= 240),
        );
    } catch (error) {
      /* Do not reuse malformed temporary input. */
    }
    return new Map();
  }
  function saveMap(name, map) {
    try {
      sessionStorage.setItem(textKey + name, JSON.stringify([...map]));
    } catch (error) {
      window.pgNotify?.("当前标签页无法保留临时输入。");
    }
  }
  function change(id) {
    if (!valid(id) || unit.id === id) return;
    const href = new URL(location.href);
    if (document.getElementById("fw-iTitle") && !document.getElementById("paymentgo-workbench").hidden) {
      if (!confirm("切换业务会关闭未保存的 Issue 表单。继续切换吗？")) return;
    }
    href.searchParams.delete("run");
    href.searchParams.delete("ticket");
    href.searchParams.set("bu", id);
    try {
      sessionStorage.setItem(idKey, id);
      localStorage.setItem(idKey, id);
    } catch (err) {
      /* The current tab can still use its explicit business area. */
    }
    location.replace(href.href);
  }
  const popup = document.getElementById("bu-picker");
  const icon = (name) => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  const trigger = () => document.getElementById("bu-current");
  function close() {
    popup.close();
    trigger()?.setAttribute("aria-expanded", "false");
  }
  function anchor() {
    const button = trigger();
    if (!button || !popup.open) return;
    const r = button.getBoundingClientRect();
    popup.style.left = Math.max(8, Math.min(innerWidth - popup.offsetWidth - 8, r.left - 3)) + "px";
    popup.style.top = Math.max(8, Math.min(innerHeight - popup.offsetHeight - 8, r.bottom + 6)) + "px";
  }
  function show() {
    if (popup.open) {
      close();
      return;
    }
    popup.innerHTML = `<div class="bu-heading"><strong>支付 BU</strong><small>切换业务</small></div>
   <div role="menu" aria-label="支付 BU 业务">${units.map((u) => `<button type="button" role="menuitemradio" aria-checked="${unit.id === u.id}" data-area="${u.id}">${icon(u.icon)}<span>${u.name}</span>${unit.id === u.id ? icon("check") : ""}</button>`).join("")}</div>`;
    popup.showModal();
    trigger().setAttribute("aria-expanded", "true");
    lucide.createIcons({ attrs: { width: 17, height: 17 } });
    anchor();
    popup.querySelector('[aria-checked="true"]').focus({ preventScroll: true });
  }
  popup.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  popup.addEventListener("click", (e) => {
    const item = e.target.closest("[data-area]");
    if (item) {
      close();
      change(item.dataset.area);
    } else if (e.target === popup) {
      const r = popup.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    }
  });
  popup.addEventListener("keydown", (e) => {
    const rows = Array.from(popup.querySelectorAll("button")),
      i = rows.indexOf(document.activeElement);
    const next = {
      ArrowUp: (i + rows.length - 1) % rows.length,
      ArrowDown: (i + 1) % rows.length,
      Home: 0,
      End: rows.length - 1,
    };
    if (Object.hasOwn(next, e.key)) {
      e.preventDefault();
      rows[next[e.key]].focus();
    }
  });
  window.addEventListener("resize", anchor);
  const button = `<span class="dept"><button type="button" id="bu-current" data-act="business" aria-haspopup="menu" aria-controls="bu-picker" aria-expanded="false" title="支付 BU · 切换业务">${unit.name}${icon("chevron-down")}</button>${icon("chevron-right")}</span>`;
  return { unit, suffix, param, button, show, saveMap, restoreMap };
};
