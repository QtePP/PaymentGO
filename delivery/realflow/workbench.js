/** The selectors belong to the existing header. They never change the current module or role. */
const companyWorkspace =
  document.documentElement.dataset.entry === "department" && location.protocol !== "file:";
const scopeKey = cacheKey + ":selection:" + location.pathname;
const picker = el("scope-picker");
const scopeErrors = {
  unconfigured: ["尚未接入 WiseDevOps", "请在 Windows 宿主中配置只读数据源，然后刷新。"],
  unauthenticated: ["未登录 WiseDevOps", "请在独立门户标签完成企业登录，然后刷新。"],
  stale: ["WiseDevOps 未登录", "上次登录已过期，请重新登录。"],
  blocked: ["当前身份无权读取", "请在门户核对组织和访问范围。"],
  expired: ["数据已过期", "已隐藏上次读取的内容，请刷新。"],
  unavailable: ["数据暂不可用", "请检查本机服务与企业网络，然后重试。"],
  invalid: ["无法核实数据来源或内容", "请核对读取时间、数据范围与服务关联。"],
};
let scopeData,
  selection,
  scopeRequest = 0,
  scopeTimer;
const originalTicket = () => !companyWorkspace && selection?.item?.id === ticket;
function scopeCaption() {
  const service = selection.service;
  if (originalTicket() && service?.id === "commute") return "";
  const name = service ? service.name + " · " + flowTypes[service.type] : "全部服务";
  return `<span></span><small class="scope-caption" title="${safe(name)}">${safe(name)}</small>`;
}
const workKey = () => JSON.stringify([who, selection?.ids.serviceId, selection?.ids.requirementId]);
const scopeDate = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const scopeTime = (stamp) =>
  `<time datetime="${safe(stamp)}" title="${safe(stamp)}">${scopeDate.format(new Date(stamp))}</time>`;
function scopeStart() {
  if (companyWorkspace) {
    if (!wmNative) scopeData = { state: "unconfigured" };
    else if (document.hidden) scopeData = { state: "hidden" };
    else void readWorkspace();
    return;
  }
  scopeData = flowSample();
  let initial;
  try {
    if (!live) initial = JSON.parse(sessionStorage.getItem(scopeKey));
  } catch (error) {
    // This tab can still switch using the in-memory sample.
  }
  if (
    !scopeData.items.some(
      (r) =>
        r.id === initial?.requirementId &&
        (initial.serviceId === "" || r.serviceIds.includes(initial.serviceId)),
    )
  )
    initial = { serviceId: "commute", requirementId: ticket };
  selection = workSelection(scopeData, initial);
}
function resetScope() {
  if (companyWorkspace) return;
  selection = workSelection(scopeData, { serviceId: "commute", requirementId: ticket });
  if (!live) {
    try {
      sessionStorage.removeItem(scopeKey);
    } catch (error) {
      storageOK = false;
    }
  }
}
function clearCompanyScope(state) {
  clearTimeout(scopeTimer);
  scopeRequest++;
  scopedFilters.clear();
  hidePicker();
  if (dialogCtx?.scope) closePanel();
  selection = null;
  scopeData = { state };
  render();
}
function scopeExpired() {
  if (!companyWorkspace || scopeData.state !== "ok" || Date.parse(scopeData.expiresAt) > Date.now())
    return false;
  clearCompanyScope("expired");
  return true;
}
async function readWorkspace() {
  if (!companyWorkspace || !wmNative || document.hidden) return;
  const previous = selection?.ids;
  clearCompanyScope("loading");
  const request = scopeRequest;
  let packet;
  try {
    packet = companyBoard(await wmRequest("wisedevops/board"));
  } catch (error) {
    packet = { state: "unavailable" };
  }
  if (request !== scopeRequest) return;
  scopeData = packet;
  if (packet.state === "ok") {
    selection = workSelection(packet, previous);
    scopeTimer = setTimeout(scopeExpired, Date.parse(packet.expiresAt) - Date.now() + 1);
  }
  render();
}
document.addEventListener("visibilitychange", () => {
  if (!companyWorkspace || !wmNative) return;
  if (document.hidden) clearCompanyScope("hidden");
  else void readWorkspace();
});

function scopeButtons() {
  const control = (key, label, value, detail, off) =>
    btn(
      `<span class="scope-label">${label}</span><span class="scope-value">${safe(value)}</span>${icon("ChevronDown", 14)}`,
      "scope:" + key,
      "scope-button",
      "",
      `id="scope-${key}" aria-label="切换${label}，${safe(detail)}" title="${safe(detail)}" aria-haspopup="dialog" popovertarget="scope-picker" aria-controls="scope-picker" aria-expanded="false" ${off ? "disabled" : ""}`,
    );
  const item = selection?.item,
    name = selection?.service?.name || (selection ? "全部服务" : "未选择");
  return `<span class="scope-pair">
  ${control("service", "服务", name, name, !selection?.services.size)}
  ${icon("ChevronRight", 13)}
  ${control("requirement", "需求", item?.id || "暂无需求", item ? item.id + " · " + item.title : "暂无需求", !scopeData?.items?.length)}
  </span>`;
}
function hidePicker() {
  if (picker.matches(":popover-open")) picker.hidePopover();
  document.querySelectorAll(".scope-button").forEach((b) => b.setAttribute("aria-expanded", "false"));
  picker.replaceChildren();
}
function positionPicker() {
  const anchor = el("scope-" + picker.dataset.kind);
  if (!anchor || !picker.matches(":popover-open")) return;
  const rect = anchor.getBoundingClientRect();
  if (rect.bottom < 0) return hidePicker();
  picker.style.left = Math.max(8, Math.min(rect.left - 4, innerWidth - picker.offsetWidth - 8)) + "px";
  picker.style.top = Math.min(rect.bottom + 5, innerHeight - picker.offsetHeight - 8) + "px";
}
window.addEventListener("resize", positionPicker);
window.addEventListener("scroll", positionPicker, { passive: true });
picker.addEventListener("toggle", () => {
  if (!picker.matches(":popover-open")) hidePicker();
});
function openScopePicker(kind) {
  if (!selection || submitting || scopeExpired()) return;
  const button = el("scope-" + kind),
    service = kind === "service";
  if (!button || button.disabled) return;
  if (picker.matches(":popover-open") && picker.dataset.kind === kind) return hidePicker();
  hidePicker();
  const label = service ? "服务" : "需求";
  picker.dataset.kind = kind;
  picker.setAttribute("aria-label", "切换" + label);
  picker.innerHTML = `<label class="scope-search">${icon("Search", 16)}<input type="search" maxlength="120"
    autocomplete="off" aria-label="搜索${label}" placeholder="${service ? "搜索服务或业务" : "搜索需求名称或单号"}"></label>
    <div class="scope-options"></div>`;
  const input = picker.querySelector("input"),
    list = picker.querySelector(".scope-options");
  const row = (id, main, info, selected, glyph) =>
    btn(
      `${icon(glyph, 16)}<span><b>${safe(main)}</b><small>${safe(info)}</small></span>${selected ? icon("Check", 16) : ""}`,
      "choose:" + id,
      "scope-option",
      "",
      `aria-pressed="${selected}"`,
    );
  function draw() {
    const query = input.value.trim().toLowerCase();
    const match = (...fields) => fields.join(" ").toLowerCase().includes(query);
    if (service) {
      list.innerHTML =
        (!query
          ? row("", "全部服务", scopeData.items.length + " 条需求", !selection.service, "Network")
          : "") +
        [...selection.services.values()]
          .filter((s) => match(s.area, s.name, s.id, flowTypes[s.type]))
          .map((s) =>
            row(
              s.id,
              s.name,
              s.area + " · " + flowTypes[s.type] + " · " + s.requirements.length + " 条需求",
              s.id === selection.service?.id,
              { ark: "Smartphone", java: "Server", shared: "Box" }[s.type],
            ),
          )
          .join("");
    } else {
      const options = scopeData.items.filter((r) =>
        match(r.id, r.title, ...r.serviceIds.map((id) => selection.services.get(id).name)),
      );
      const local = new Set(selection.choices);
      const itemRow = (r) => {
        const inScope = local.has(r);
        const stage =
          !companyWorkspace && r.id === ticket ? status(s) : flowStages[r.stage]?.[0] || "阶段未核实";
        const hint =
          inScope && selection.service
            ? stage
            : selection.services.get(r.serviceIds[0])?.name || "待关联服务";
        return row(r.id, r.title, r.id + " · " + hint, r === selection.item, "FileText");
      };
      const more = options.filter((r) => !local.has(r));
      list.innerHTML =
        options
          .filter((r) => local.has(r))
          .map(itemRow)
          .join("") +
        (more.length ? `<div class="scope-subhead">其他需求</div>` + more.map(itemRow).join("") : "");
    }
    if (!list.childElementCount) list.innerHTML = `<p class="empty">没有匹配的${label}</p>`;
    list.scrollTop = 0;
    positionPicker();
  }
  input.oninput = draw;
  draw();
  button.setAttribute("aria-expanded", "true");
  picker.showPopover();
  positionPicker();
  input.focus({ preventScroll: true });
  list.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
}
picker.addEventListener("keydown", (event) => {
  if (event.isComposing) return;
  const rows = [...picker.querySelectorAll(".scope-option")],
    i = rows.indexOf(event.target);
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    hidePicker();
    el("scope-" + picker.dataset.kind)?.focus({ preventScroll: true });
    return;
  }
  if (!rows.length) return;
  if (event.key === "Enter" && i < 0) {
    event.preventDefault();
    (event.target.value.trim()
      ? rows[0]
      : rows.find((r) => r.getAttribute("aria-pressed") === "true") || rows[0]
    ).click();
  } else if (["ArrowUp", "ArrowDown"].includes(event.key)) {
    event.preventDefault();
    const index = event.key === "ArrowDown" ? (i + 1) % rows.length : i <= 0 ? rows.length - 1 : i - 1;
    rows[index].focus();
  }
});
function changeScope(kind, id, preferred) {
  if (!selection || submitting || scopeExpired()) return;
  const before = workKey();
  hidePicker();
  if (kind === "service") selection.selectService(id, preferred);
  else selection.selectRequirement(id);
  if (before !== workKey()) {
    helperPrototype?.collapse();
    if (!companyWorkspace && !live) {
      try {
        sessionStorage.setItem(scopeKey, JSON.stringify(selection.ids));
      } catch (error) {
        storageOK = false;
      }
    }
    render();
  }
  el("scope-" + kind)?.focus({ preventScroll: true });
}
