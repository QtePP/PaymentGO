/* Offline examples for the PaymentGo conversation. Only validated minute counts enter the document. */
(() => {
  "use strict";

  const base = `
:root{color-scheme:light dark;--page:#f4f8ff;--paper:#fff;--ink:#162943;--dim:#4c627b;--line:#d5e1f1;--blue:#174fb9;--wash:#eaf2ff;--teal:#007462;--mint:#dff6ee;--warn:#9a4a0b;--peach:#fff0db;--sky:#dbeaff}
@media(prefers-color-scheme:dark){:root{--page:#121c2b;--paper:#1b2a40;--ink:#eff5ff;--dim:#b7c7de;--line:#3c506b;--blue:#a1c2ff;--wash:#243f6b;--teal:#89e3cc;--mint:#164239;--warn:#ffbf7f;--peach:#50351f;--sky:#1a355c}}
*{box-sizing:border-box}
body{margin:0;color:var(--ink);background:var(--page);font:14px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei UI",sans-serif;font-variant-numeric:tabular-nums}
h1,h2,p,figure,fieldset,legend{margin:0;padding:0;border:0}
h1{font-size:18px;line-height:1.35;letter-spacing:-.3px}
h2,legend{font-size:14px;font-weight:600}
small{color:var(--dim);font-size:12px}
main{padding:clamp(14px,2.8vw,24px);display:grid;grid-template-columns:minmax(0, .96fr) minmax(0, 1.04fr);gap:clamp(16px,3vw,32px);align-items:center;max-width:1050px;margin:auto}
.preview{border:1px solid var(--line);background:var(--paper);border-radius:22px;overflow:hidden;box-shadow:0 8px 22px #1840670a}
.head,.pair,.identity{display:flex;align-items:center;justify-content:space-between;gap:8px}
.identity{justify-content:flex-start;gap:6px}
.identity svg{width:16px;height:16px;flex:none}
.head>small{background:var(--wash);color:var(--blue);border-radius:7px;padding:3px 7px;white-space:nowrap}
section{display:grid;min-width:0;gap:15px}
fieldset{min-width:0}
legend{margin-bottom:7px}
.choices{display:grid;gap:6px;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column}
label{display:flex;position:relative;align-items:center;justify-content:center;min-height:44px;padding:6px 2px;border:1px solid var(--line);border-radius:10px;color:var(--dim);background:var(--paper);font-size:13px;cursor:pointer;touch-action:manipulation;transition:background .16s,border-color .16s}
label input{appearance:none;opacity:0;cursor:pointer;position:absolute;inset:0;margin:0;width:100%;height:100%}
label:has(:checked){color:var(--blue);border-color:var(--blue);background:var(--wash);font-weight:600}
label:has(:focus-visible){outline:2px solid var(--blue);outline-offset:2px}
@media(hover:hover){label:hover{border-color:var(--blue)}}
.feedback{background:var(--mint);color:var(--teal);border-radius:12px;padding:11px 13px;font-weight:500;line-height:1.45}
.feedback small{display:block;color:inherit;margin-top:3px}
.warn{color:var(--warn);background:var(--peach)}
.variant{display:none}
@media(max-width:559px){main{grid-template-columns:minmax(0,1fr);max-width:435px;gap:12px;padding:12px}section{gap:11px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}`;

  function documentHTML(title, style, markup) {
    return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>${base}${style}</style>
</head><body><main>${markup}</main></body></html>`;
  }

  function option(name, id, text, checked) {
    return `<label for="${id}"><input type="radio" name="${name}" id="${id}"${checked ? " checked" : ""}>${text}</label>`;
  }

  const street = `<svg class="map" viewBox="0 0 310 116" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
<rect x="-165" y="-50" width="640" height="216" fill="#e6edf3"/>
<path fill="#c7e7d6" d="M0 0h81l6 23-40 4-10 20H0ZM193 64h45v31h-42ZM74 84h53v32H60Z"/>
<path fill="#aadbf6" d="M406-72 271-6l-54 29q-20 10-39 9l-45 1q-23 3-30 19L92 70q-7 10-33 11L-2 87l-188 12v12l188-12 67-6q26-2 37-17l14-21q5-8 19-9l49-1q26-1 47-13l75-38 135-66Z"/>
<g stroke="#fff" fill="none" stroke-linejoin="round">
<path stroke-width="4" d="M-4 32l92-8 30-3 97 2 99-3M-3 58l93-9 96 2 132 4M-1 73l93-8 34 8 193 2M-1 105l93-11 91 3 130-4M29-4l12 126M77-3l21 123m39-122-9 122m49-122 8 124m45-129 8 125m37-127 12 122"/>
<path stroke-width="7" d="M-175 56-2 45l61-5 60 2 63 32 129-1 178-39M30-46 42-2l8 28 17 27 11 67 8 53M238-56 242-6l8 64-10 58-11 66"/>
<path stroke-width="4" d="M-170 26-4 32m-173 52L-3 58m-170 23L-1 73m-170 32H-1M314 20l163 12M318 55l168-21M319 75l176 16M315 93l164 12M-83-30l8 183m21-184 11 185m407-184-9 171m68-189-6 171M29-4l-7-62m19 188 9 51m37-193 11-37m1 177-4 59m42-181 3-64m-12 186-4 58M177-2l-4-74m12 198 6 61M230-7l-1-60m9 185 4 63M275-9l-5-65m17 181 6 72"/>
</g>
<g class="route">
<path d="M66 85 61 52 49 32l65-5 42 1 3 31 71 2 18-12-2-25" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round"/>
<path d="M66 85 61 52 49 32l65-5 42 1 3 31 71 2 18-12-2-25" fill="none" stroke="#2565d6" stroke-width="5" stroke-linejoin="round"/>
<path d="m159 59 51 1.5" stroke="#009f87" stroke-width="5" stroke-linecap="round"/>
<circle cx="66" cy="85" r="13" fill="#2565d6" opacity=".2"/><circle cx="66" cy="85" r="6" stroke="#fff" stroke-width="3" fill="#2565d6"/>
<path d="M235 20a11 11 0 1 1 22 0q0 6-11 17-11-11-11-17Z" fill="#008571" stroke="#fff" stroke-width="2"/>
<circle cx="246" cy="20" r="4" fill="#fff"/>
</g>
<g class="refresh"><circle cx="155" cy="58" r="21" fill="#fff"/><path d="M164 58a9 9 0 1 1-2-6l2 2v-8m0 8h-8" fill="none" stroke="#415b78" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/></g>
</svg>`;

  const byMinute = (n) => Number.isInteger(n) && n >= 1 && n <= 10;

  function commute(options = {}) {
    const active = byMinute(options.minutes) ? options.minutes : 5;
    const proposed = options.proposed === undefined && options.minutes === undefined ? 3 : options.proposed;
    const policies = [{ id: "current", label: "现行", minutes: active }];
    if (byMinute(proposed) && proposed !== active) policies.push({ id: "proposed", label: "建议", minutes: proposed });

    const ages = [
      { id: "sample", label: "断网 4 分钟", seconds: () => 240 },
      { id: "before", label: "到期前 1 秒", seconds: (ttl) => ttl - 1 },
      { id: "due", label: "刚好到期", seconds: (ttl) => ttl },
      { id: "after", label: "到期后 1 秒", seconds: (ttl) => ttl + 1 },
    ];
    const rules = [], feedback = [], stale = [];
    for (const policy of policies) {
      const ttl = policy.minutes * 60;
      for (const age of ages) {
        const seconds = age.seconds(ttl);
        const state = `${policy.id}-${age.id}`;
        const selector = `body:has(#${policy.id}:checked):has(#${age.id}:checked)`;
        rules.push(`${selector} .${state}{display:block}`);
        if (seconds >= ttl) stale.push(selector);
        const result = seconds < ttl ? `再过 ${ttl - seconds} 秒隐藏估时` :
          seconds === ttl ? "恰好达到时限，隐藏估时" : `已过期 ${seconds - ttl} 秒，隐藏估时`;
        feedback.push(`<div class="variant ${state} feedback${seconds >= ttl ? " warn" : ""}">${result}<small>缓存 ${seconds} 秒 · 时限 ${ttl} 秒</small></div>`);
      }
    }
    const style = `
.phone{padding:16px;background:linear-gradient(145deg,var(--sky),var(--paper) 88%)}
.clock{font-weight:600;font-size:13px}
.greeting{margin:14px 0 11px}
.greeting b{font-size:21px;letter-spacing:-.5px}
.weather{display:flex;align-items:center;gap:5px}
.route-card{background:var(--paper);border-radius:16px;padding:14px;box-shadow:0 3px 16px #2649790e}
.route-card .identity{color:var(--blue);font-weight:600}
.estimate{min-height:58px;margin:6px 0 11px;display:grid;align-content:center}
.estimate strong{font-size:28px;letter-spacing:-.6px;line-height:1.3}
.estimate .expired b{font-size:20px;line-height:1.85}
.map{display:block;width:100%;height:clamp(104px,14vw,120px);border-radius:9px}
.expired,.refresh{display:none}
.test-points{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row}
:where(${stale.join(",")}) .route,:where(${stale.join(",")}) .fresh{display:none}
:where(${stale.join(",")}) .refresh,:where(${stale.join(",")}) .expired{display:block}
:where(${stale.join(",")}) .map{filter:grayscale(.8)}
@media(max-width:559px){.phone{padding:10px}.clock,.greeting{display:none}.map{height:86px}.route-card{padding:9px}.estimate{min-height:48px;margin:1px 0 6px}.estimate strong{font-size:24px}.estimate .expired b{font-size:18px;line-height:1.7}}
${rules.join("\n")}`;
    const ttlOptions = policies.map((item, i) =>
      option("limit", item.id, `${item.label} ${item.minutes} 分钟`, i === 0)).join("");
    const timeOptions = ages.map((age, i) => option("age", age.id, age.label, i === 0)).join("");
    const title = "负一屏通勤 · 弱网预览";
    const compare = policies.length > 1 ? `对比现行 ${active} 分钟和建议 ${proposed} 分钟` : `检查现行 ${active} 分钟时限`;
    return {
      title,
      prompt: `做一张负一屏通勤路况卡片，${compare}，可以切换断网时长和到期前后的状态。`,
      intro: `${compare}。切换断网时长，查看哪一秒开始隐藏估时。`,
      html: documentHTML(title, style, `
<figure class="preview phone" aria-label="通勤卡片">
  <div class="pair clock">08:26<span class="identity"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 3l16 14M2 8l2-1m3-2q6-2 11 3M5 11l3-1m4-1 3 2m-6 4 1-1 1 1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>86%</span></div>
  <div class="pair greeting"><b>早上好</b><span class="weather"><svg width="25" height="22" viewBox="0 0 25 22" aria-hidden="true"><circle cx="15" cy="9" r="7" fill="#f9bc49"/><path d="M6 20a5 5 0 1 1 1-10 6.2 6.2 0 0 1 11 3 3.5 3.5 0 1 1 0 7Z" fill="#fff" stroke="#82a9cf"/></svg>14°</span></div>
  <div class="route-card">
    <div class="pair"><span class="identity"><svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M17 2 2 8l6.5 2.8L11 18Z"/></svg>去公司</span><small>弱网</small></div>
    <div class="estimate" aria-live="polite">
      <div class="fresh"><strong>32</strong> 分钟<br><small>途经湖滨路 · 缓存估时</small></div>
      <div class="expired"><b>路况已过期</b><br><small>网络恢复后请刷新</small></div>
    </div>
    ${street}
  </div>
</figure>
<section>
  <div class="head"><h1>通勤路况卡片</h1><small>离线模拟</small></div>
  <fieldset><legend>缓存时限</legend><div class="choices">${ttlOptions}</div></fieldset>
  <fieldset><legend>模拟断网时长</legend><div class="choices test-points">${timeOptions}</div></fieldset>
  <div aria-live="polite">${feedback.join("")}</div>
</section>`),
    };
  }

  function payment() {
    const title = "支付结果 · 弱网领券";
    const states = [
      { id: "normal", label: "正常领取", requests: 1, events: 1, verdict: "发券和上报均为一次", note: "首次请求完成，权益已到账。" },
      { id: "retry", label: "弱网重试", requests: 2, events: 2, verdict: "只发了一张券，成功事件多报一次", note: "重试沿用 R218，发券服务已去重。" },
      { id: "fixed", label: "修复预期", requests: 2, events: 1, verdict: "同一领取编号只计一次", note: "按 R218 去重，修复效果待复验。" },
    ];
    const style = `
.receipt{text-align:center;padding:24px 18px 17px;background:linear-gradient(180deg,var(--sky),var(--paper) 60%)}
.check{display:block;margin:0 auto 9px;width:68px;height:68px}
.receipt h2{font-size:21px;letter-spacing:-.5px}
.receipt p{margin-top:4px;color:var(--dim);font-size:13px}
.ticket{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:22px 0 20px;padding:18px;text-align:left;color:white;position:relative;border-radius:14px;background:linear-gradient(112deg,#164ab1,#2068d8 60%,#18878e);overflow:hidden}
.ticket:before,.ticket:after{content:"";position:absolute;right:-32px;top:-54px;width:144px;height:144px;border:1px solid #fff4;border-radius:50%}
.ticket:after{right:-6px;top:-67px}
.ticket strong{font-size:17px}
.ticket small{display:block;color:#e5f1ff}
.ticket b{border-left:1px dashed #ffffffaa;padding-left:14px;display:flex;align-items:baseline;gap:4px;font-size:26px;line-height:1.4}
.ticket b small{font-size:13px}
.steps{display:grid;grid-template-columns:repeat(3,1fr);font-size:12px;color:var(--teal)}
.steps span{position:relative;display:grid;justify-items:center;gap:6px}
.steps span:before{content:"";width:12px;height:12px;border:3px solid var(--paper);border-radius:50%;background:var(--teal);box-shadow:0 0 0 1px var(--teal)}
.steps span+span:after{content:"";position:absolute;right:calc(50% + 12px);width:calc(100% - 24px);height:2px;top:8px;background:var(--teal)}
.checks{display:grid;gap:0}
.checks .pair{padding:7px 0;border-bottom:1px solid var(--line)}
.checks b{font-weight:600}
.checks small{margin-left:auto}
.checks .event{color:var(--warn)}
.outcome{min-height:68px}
@media(max-width:559px){.receipt{padding:13px;display:grid;grid-template-columns:48px 1fr;column-gap:8px;text-align:left}.receipt h2{font-size:18px}.receipt p{margin:0;font-size:12px}.check{width:46px;height:46px;grid-row:1/3;margin:auto}.ticket,.steps{grid-column:1/-1}.ticket{margin:12px 0;padding:11px 14px}.ticket strong{font-size:15px}.ticket b{font-size:23px}.checks .pair{padding:5px 0}.steps{text-align:center}.outcome{min-height:0}}
${states.map(item => `body:has(#${item.id}:checked) .${item.id}{display:block}`).join("\n")}`;
    const controls = states.map(item => option("scene", item.id, item.label, item.id === "retry")).join("");
    const checks = states.map(item => `
<div class="variant ${item.id}">
  <div class="checks">
    <div class="pair">领取请求<small>R218</small><b>${item.requests} 次</b></div>
    <div class="pair">实际发券<small>服务流水</small><b>1 张</b></div>
    <div class="pair">成功页展示<small>HM-07</small><b>1 次</b></div>
    <div class="pair">成功事件<small>运营埋点</small><b class="${item.events > 1 ? "event" : ""}">${item.events} 条</b></div>
  </div>
</div>`).join("");
    const verdict = states.map(item =>
      `<div class="variant ${item.id} feedback${item.events > 1 ? " warn" : ""}">${item.verdict}<small>${item.note}</small></div>`).join("");
    return {
      title,
      prompt: "做一个 ST-482 支付结果和领券到账原型，对比正常领取、断网重试和修复预期。",
      intro: "切换领券场景，对照 R218 的请求、发券流水和成功事件。所有结果均为模拟。",
      html: documentHTML(title, style, `
<figure class="preview receipt" aria-label="支付结果模拟">
  <svg class="check" viewBox="0 0 68 68" aria-hidden="true"><circle cx="34" cy="34" r="33" fill="var(--mint)"/><circle cx="34" cy="34" r="25" fill="var(--teal)"/><path d="m22 34 8 8 16-17" fill="none" stroke="var(--paper)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>
  <h2>支付成功</h2>
  <p>模拟结果，不产生真实交易</p>
  <div class="ticket"><div><strong>支付优惠券</strong><small>已到账 · 领取编号 R218</small></div><b>1<small>张</small></b></div>
  <div class="steps"><span>支付成功</span><span>发券完成</span><span>权益到账</span></div>
</figure>
<section>
  <div class="head"><h1>弱网领券核对</h1><small>ST-482 模拟</small></div>
  <fieldset><legend>领券场景</legend><div class="choices">${controls}</div></fieldset>
  <div aria-live="polite">${checks}</div>
  <div class="outcome" aria-live="polite">${verdict}</div>
</section>`),
    };
  }

  window.PaymentGoExamples = Object.freeze({ commute, payment });
})();
