// Shared by the offline workbench and the Node Host. Never inspect a page or run a tool here.
(function (factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else window.PaymentGoRouting = api;
})(function () {
  "use strict";
  const visibleReads = new WeakSet();
  const stop = /(?:手动关|已经?关|停止|别(?:再|打开|启动|重开|用|动|碰)|不准|不允许|暂停|取消|接管|收回控制|关闭浏览器|关掉浏览器|先别|不要|不用|不许|禁止|勿用|无需|只讨论|不执行|仅解释|\b(?:stop|cancel|take over|do not|don't|closed)\b)/i;
  const question = /区别|讲解|原理|为什么|是什么|如何使用|怎么用|只想问|支持吗|[吗么][？?]?$|what (?:is|are)|difference between/i;
  const operation = /打开|访问|点击|点开|读取|读回|查看|看看|查询|检查|查找|调用|列出|核对|核验|验证|复核|提取|预演|导出|下载|上传|输入|填表|填写|滑动|左滑|右滑|截图|执行|运行|构建|安装|统计|生成|制作|整理|分析|解析|总结|汇总|搜索|联网|滚动|翻页|操作|登录|切换|提交|修改|删除|写入|回写|发送|获取|对比|显示|\b(?:open|check|read|click|run|find|inspect|fetch|download|install|summarize|search)\b/i;
  const selectedTab = /(?:当前|现有|已登录|正在用|可见|指定|我的|这个).{0,10}(?:标签|门户|浏览器|Chrome|Safari|Edge)|(?:门户|浏览器|Chrome|Safari|Edge).{0,8}(?:当前|标签页)/i;
  const phone = /鸿蒙(?:手机|设备|平板|真机|模拟器|端)|真机|手机上|手机浏览器|手机端|端侧打点|安装.{0,12}\bHAP\b|\bHAP\b.{0,12}安装到|harmony[-_]device|\b(?:hdc|uitest|hypium)\b/i;
  const desktop = /访达|文件资源管理器|计算器|文本编辑|系统设置|桌面(?:应用|程序|软件|窗口|客户端)|本地(?:应用|软件|窗口)|原生(?:控件|窗口|应用)|菜单栏|当前窗口|微信客户端|辅助功能树|\b(?:finder|explorer|cua_run_code|ok-use|deveco studio|computer use)\b/i;
  const web = /https?:\/\/|网站|网页|站点|浏览器|测试平台|playwright|browser_task|web_fetch|\b(?:website|webpage|browser)\b/i;
  const local = /(?:检查|查找|查看|读取|解析|分析|搜索|汇总|统计|对比|整理).{0,12}(?:日志|文件|目录|csv|json)|(?:生成|导出|制作)(?!的).{0,10}报告|(?:运行|执行|构建).{0,8}(?:项目|脚本|测试|命令)|\b(?:bash|git|npm|pytest)\b/i;
  const write = /提交|修改|删除|写入|回写|发送|上传|发布|授权|运行用例|执行用例|\b(?:write|post|delete|send|submit)\b/i;
  const tabOperations = [
    [/story|需求单/i, "readStory", "读取 Story"],
    [/状态|进度|status/i, "readStatus", "读取执行状态"],
    [/证据|evidence/i, "readEvidence", "读取证据"],
  ];

  // Never use this fixture to infer host availability.
  function demoOptions(platform = "darwin") {
    return {
      platform, harmonyCLI: true,
      tools: ["bash", "read", "glob", "web_search", "web_fetch", "browser_task", "cua_run_code",
        ...(platform === "win32" ? ["mcp__ok_use__find_elements", "mcp__ok_use__element_action"] : []),
        "mcp__yunlong__read_status", "mcp__wisedevops__read_story", "mcp__harmony_device__layout",
        "mcp__harmony_device__devices", "mcp__harmony_device__logs", "readStory", "readStatus", "readEvidence"],
    };
  }
  function result(steps, note) {
    const status = !steps.length ? "none" : steps.some((step) => step.blocked) ? "blocked" : "ready";
    const plan = Object.freeze({ status, steps: Object.freeze(steps), note });
    if (status === "ready" && steps.length === 1 && steps[0].id === "visible-tab") visibleReads.add(plan);
    return plan;
  }

  function plan(text, options = {}) {
    if (typeof text !== "string" || !text.trim()) return result([], "输入任务或选择一个示例。");
    if (text.length > 4096 || question.test(text) || /^(?:【|<system|# |\/\S)/i.test(text.trim()) || text.includes("\x60\x60\x60"))
      return result([], "没有明确的操作请求，保留普通对话。");
    if (stop.test(text)) return result([], "已识别暂停、接管或工具限制，本次不推荐自动操作。");
    // Paths, query strings and page content never become instructions or part of a hint.
    const task = text.replace(/https?:\/\/[^\s，。；、！？）)\u4e00-\u9fff]+/gi, " https:// ");
    if (!operation.test(task) && !task.includes("https://")) return result([], "没有明确的操作请求。");
    const names = new Set(Array.isArray(options.tools) ? options.tools : []);
    const has = (name) => names.has(name);
    const steps = [];
    function add(id, tool, title, reason, check) {
      if (steps.some((s) => s.id === id && s.tool === (tool || "") && s.title === title)) return;
      steps.push(Object.freeze({ id, tool: tool || "", title, reason, check, blocked: !tool }));
    }
    function missing(id, title, reason, check = "核实能力后再继续，不代替执行。") {
      add(id, "", title, reason, check);
    }
    function visible() {
      const reads = tabOperations.filter(([match]) => match.test(task));
      if (reads.length !== 1 || write.test(task) || /点击|输入|切换|滚动|下载|打开|登录|填表|发送|截图|操作|翻页|导出|关闭|切页|跳转|重载|刷新|导航|click|open|close|navigate|refresh|export/i.test(task)) {
        missing("visible-tab", "保留当前标签控制权", "指定标签仅允许单项读取 Story、状态或证据。", "由用户确认目标，不能切换到另一个窗口。");
        return;
      }
      const [, tool, title] = reads[0];
      if (!has(tool)) missing("visible-tab", title, "当前宿主未提供同标签只读能力。", "保持用户控制，不重启浏览器或另开同网址页面。");
      else add("visible-tab", tool, title, "仅在用户交还后读取当前可见门户标签。", "核对身份与文档代次。接管、导航或关闭即停。");
    }
    function site(part) {
      if (write.test(part) && !/上传|下载/.test(part)) {
        missing("web-write", "核对网页写入权限", "提交、回写或发送需要独立授权。", "先核对目标和结果，不能重复提交。");
        return;
      }
      const unsupported = /下载|上传|填表|填写|输入框|表单|网络请求|网页截图|download|upload/i.test(part);
      const interactive = /用浏览器|点击|点开|按钮|滚动|翻页|登录|交互|动态|渲染|打开|访问|playwright|browser_task|\b(?:open|click|login|scroll)\b/i.test(part);
      if (unsupported) missing("transfer", "核对网页操作能力", "当前网页工具不提供填表、文件传输或页面截图。", "另查获准的专用接口，不能把点击当作下载成功。");
      if (!interactive && !unsupported && has("web_fetch")) {
        add("web-read", "web_fetch", "读取公开网页", "只需正文，直接读取可以少开一个浏览器。", "核对标题、正文和目标页面是否一致。");
      } else if (interactive || !unsupported) {
        if (has("browser_task")) add("web", "browser_task", "操作独立网页", "Playwright 默认在后台打开独立网页。需要登录时等待用户操作。", "点击后检查页面变化。用户关窗或暂停后停止，不自动重开。");
        else missing("web", "等待网页交互工具", "缺少独立浏览器能力，不能借用日常浏览器。");
      }
    }
    function onDevice(part) {
      if (/harmony[-_]device/i.test(part) && /版本|--version/i.test(part)) {
        if (options.harmonyCLI === true && has("bash"))
          add("cli-version", "bash · harmony-device", "检查本地命令行版本", "通过 --version 读取已安装版本，无需连接设备。", "检查版本号和命令退出状态。");
        else missing("cli-version", "等待命令行工具", "当前环境未声明 Harmony Device CLI。");
        return;
      }
      if (/安装(?!包).{0,20}(?:HAP|应用|安装包|手机|设备|真机)|(?:HAP|安装包).{0,12}安装/i.test(part))
        missing("install", "核对安装权限和端包", "未确认可用的设备安装接口。", "需核对目标设备、版本和安装回执。");
      const op = /日志/.test(part) ? "logs" : /控件|布局|八宫格|打点|滑动|左滑|右滑|点击/.test(part) ? "layout" : "devices";
      const tool = "mcp__harmony_device__" + op;
      if (has(tool)) add("device", tool, op === "layout" ? "核对鸿蒙控件" : op === "logs" ? "读取设备日志" : "核对鸿蒙设备",
        "通过 Harmony Device 直接读取真机状态。", "核对设备和实际回执。控件、日志或预演不能证明云端入库。");
      else if (has("mcp__harmony_device__load_tools"))
        add("device", "mcp__harmony_device__load_tools", "加载设备工具", "设备工具按需提供。", "核实动作可用后再操作，不把加载当成核验完成。");
      else if (options.harmonyCLI === true && has("bash"))
        add("device", "bash · harmony-device", "核对鸿蒙设备", "先检查 Harmony Device 命令行版本和可用动作。", "区分动作预演和真机回执，按设备、用例和构建核对。");
      else missing("device", "等待鸿蒙设备工具", "缺少匹配的设备工具和已配置的命令行。", "不能用电脑窗口截图代替真机证据。");
    }
    function native() {
      const mac = options.platform === "darwin";
      const ok = options.platform === "win32" && ["mcp__ok_use__", "mcp__ok-use__"].find(
        (prefix) => has(prefix + "find_elements") && has(prefix + "element_action"),
      );
      const tool = ok ? ok + "find_elements" : ["cua_run_code", "cua"].find(has);
      if (!tool) return missing("desktop", "等待桌面控件支持", "未检测到可用的原生桌面工具，网页工具无法代替。");
      add("desktop", tool, mac ? "读取 Mac 窗口控件" : "读取桌面窗口控件",
        ok ? "用已配置的 ok-use 查找控件，再按获准动作操作。" :
          mac ? "先读 AX 控件树，优先后台 invoke(id)，避免抢焦点。" : "先查辅助功能控件，优先后台操作，避免抢焦点。",
        "回读目标窗口状态。仅在控件不足且获准时按新截图定位，状态不明不重试。");
    }
    function localWork(part) {
      if (/(?:生成|导出|制作)(?!的).{0,10}报告/.test(part)) {
        if (has("bash")) add("report", "bash", "生成本地报告", "用本地命令汇总已核验的数据。", "检查退出状态，打开报告核对实际内容。");
        else missing("report", "等待本地报告工具", "当前会话未提供本地命令行。");
      } else if (/搜索|查找/.test(part) && has("glob")) add("local", "glob", "查找本地文件", "只查询本地文件，不进行网络搜索。", "核对目标目录和文件名。");
      else if (/读取|查看|检查/.test(part) && has("read")) add("local", "read", "读取本地资料", "直接读指定文件，无需操作桌面。", "核对文件路径和内容范围。");
      else if (has("bash")) add("local", "bash", "处理本地文件", "本地命令可批量处理数据，无需操作桌面。", "检查命令退出状态，再打开输出文件核对内容。");
      else missing("local", "等待本地工具", "当前会话缺少相应的文件或命令行能力。");
    }

    // A selected portal has its own scope. Never route a denied read through a second browser.
    if (selectedTab.test(task) && !phone.test(task)) {
      visible();
      return result(steps, steps[0].blocked ? "当前标签仍由用户控制。" : "需要用户在原生窗口交还控制权。");
    }

    let mobile = false;
    let onWebsite = false;
    for (const part of task.split(/[，,。；;\n]|然后|随后|接着|最后/)) {
      if (!part.trim()) continue;
      if (phone.test(part)) {
        mobile = true;
        onWebsite = false;
      }
      else if (/电脑|本地|桌面端|访达|Mac\b|Windows|PC端|云龙|WiseDevOps|Finder/i.test(part)) mobile = false;
      if (mobile && !/(?:生成|导出|制作)(?!的).{0,10}报告/.test(part)) {
        if (/下载|上传/.test(part) && /平台|网页/.test(part))
          missing("transfer", "确认文件传输方式", "当前网页工具不支持上传或保存下载文件。");
        onDevice(part);
        continue;
      }
      if (selectedTab.test(part)) {
        missing("visible-tab", "单独确认当前标签", "跨设备任务需要分开确认当前标签的读取范围。");
        continue;
      }
      if (/云龙|WiseDevOps/i.test(part)) {
        const cloud = /云龙/.test(part);
        const tool = cloud ? "mcp__yunlong__read_status" : "mcp__wisedevops__read_story";
        if (!write.test(part) && has(tool)) add("service", tool, cloud ? "回读云龙执行状态" : "读取 WiseDevOps Story",
          "优先使用已提供的业务接口，无需操作门户。", cloud ? "核对用例编号和实际构建，推送成功不代表实跑通过。" : "核对需求版本和 Story 编号。");
        else missing("service", "核对业务接口", "缺少匹配的只读操作或请求涉及回写。", "保留原有授权流程，不能自动转到浏览器提交。");
        continue;
      }
      if (/(?:调用|使用|通过)\s*(?:API\b(?!\s*文档)|接口)/i.test(part)) {
        if (!write.test(part) && has("bash")) add("api", "bash", "调用已授权接口", "只用已确认的业务接口和字段。", "检查返回状态和目标记录，不把受理当作执行通过。");
        else missing("api", "核对接口权限", "缺少可用的只读调用方式，保留原有审批流程。");
        continue;
      }
      if (desktop.test(part) || local.test(part)) onWebsite = false;
      if (web.test(part)) {
        site(part);
        onWebsite = true;
      } else if (onWebsite && /下载|上传|填表|填写|点击|提交|回写|翻页|滚动/.test(part)) site(part);
      else if (/联网(?:查|搜)|上网查|网上查|全网搜|web_search/i.test(part) && has("web_search"))
        add("search", "web_search", "检索公开资料", "只检索明确公开的信息。", "回到原始资料核对。");
      if (desktop.test(part)) native();
      if (local.test(part) && !desktop.test(part)) localWork(part);
    }
    if (!steps.length) return result([], "未匹配专用工具，可明确要操作的网页、文件、设备或应用。");
    return result(steps, steps.some((step) => step.blocked) ? "有步骤缺少可用能力，不能视为已完成。" : "按任务顺序给出建议，执行后需逐项核对。");
  }

  function hint(plan) {
    if (!plan?.steps?.length) return "";
    const lines = plan.steps.map(({ title, tool, reason, check }) =>
      (tool ? tool : "待确认") + " · " + title + "。" + reason + check);
    return "【PaymentGo 工具选择·仅本次请求】遵从用户指定方式及现有授权，不能自动提交。\n" + lines.join("\n");
  }

  return Object.freeze({ plan, hint, demoOptions, isVisibleReadPlan: (value) => visibleReads.has(value) });
});
