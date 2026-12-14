function draftCriteria(title, goal, svc) {
  const text = title + " " + goal;
  const scenario = [
    [
      /打点|上报|曝光|埋点/,
      "按页面和控件实例分别核对预期与实报。",
      "重复刷新不重复计数，离线补发按事件编号去重。",
      "分别构造一次漏报与一次重复，确保总量相等时仍能识别两处异常。",
    ],
    [
      /支付|退款|额度|卡包|到账/,
      "将页面展示的金额、币种和状态与服务端结果逐项比对。",
      "连续点击和超时重试不会重复记账，未知结果保留查询入口。",
      "核对失败原因与回执，服务确认前不展示成功。",
    ],
    [
      /提醒|通知|定时/,
      "约定时间到达时，仅向开启提醒的用户展示一次。",
      "取消、跨时区或重复调度后，旧提醒不再触发。",
      "通知点击进入对应详情，返回后已读状态同步。",
    ],
    [
      /通勤|路况|弱网|刷新|缓存/,
      "在线状态展示最新结果，标明数据更新时间。",
      "在有效期前一秒、刚到期及后一秒断网，过期数据不得冒充新结果。",
      "恢复网络后只展示最新请求的结果。",
    ],
    [
      /./,
      "正常状态下可以从入口完成目标操作并查看结果。",
      "空数据、权限不足和请求超时时提供明确提示或重试。",
      "切换前后台和重复进入时状态一致，关键事件不重复上报。",
    ],
  ].find(([pattern]) => pattern.test(text));
  return (
    "范围 · " +
    service(svc) +
    " / " +
    title +
    "\n" +
    scenario
      .slice(1)
      .map((x, i) => i + 1 + ". " + x)
      .join("\n")
  );
}
function previewFor(r) {
  return `<!doctype html><html lang="zh-CN"><head><title>${esc(r.title)}</title>
 <style>body{font:14px/1.65 system-ui;color:#182b48;background:#f2f6fc;padding:18px}main{margin:auto;max-width:580px}
 article{margin-top:15px;background:white;border:1px solid #dbe4f4;padding:18px;border-radius:13px}small,summary{color:#315baa}h2{margin:5px 0 12px}
 label{cursor:pointer;margin-right:16px}input{accent-color:#1955bd}.pane{display:none}#normal:checked~article .normal,#empty:checked~article .empty,#offline:checked~article .offline{display:block}
 details{margin-top:16px;white-space:pre-wrap}summary{cursor:pointer}</style></head>
 <body><main><input type="radio" checked name="state" id="normal"><label for="normal">正常</label>
 <input type="radio" name="state" id="empty"><label for="empty">空态</label>
 <input type="radio" name="state" id="offline"><label for="offline">弱网</label>
 <article><small>${service(r.services[0])}</small><h2>${esc(r.title)}</h2>
 <div class="pane normal">${esc(r.goal)}</div><div class="pane empty">暂时没有可展示的内容。</div>
 <div class="pane offline">连接中断，暂时无法更新。<label for="normal"><small>重新加载</small></label></div>
 <details><summary>查看验收条件</summary>${esc(r.check)}</details></article></main></body></html>`;
}
function exportBrief(r) {
  const lines = [
    "# " + r.title,
    "",
    r.id + " · V" + r.version + " · " + r.services.map(service).join("、"),
    "",
    "## 用户目标",
    r.goal,
    "",
    "## 验收条件",
    r.check,
    "",
    "## 原型",
    r.savedAt ? "已保存本地快照 " + r.savedAt : "未附原型",
    "",
    "## 变更记录",
    ...r.history.map((h) => "- " + h.at + " " + h.text),
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = r.id + "-PRD.md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
