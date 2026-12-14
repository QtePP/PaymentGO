/** Optional consumer of an existing DSH session.event subscription. No stream or UI is opened here. */
const fields = ["businessId", "memberId", "sessionId", "windowId", "tabId", "viewId", "documentId"];
const positive = (n) => Number.isSafeInteger(n) && n > 0;

// Check the outer fence only. PaymentGo owns extraction, sanitization and rendering.
function hasPrototype(markdown) {
  let marker, target, body, found = false;
  for (const line of markdown.split(/\r\n?|\n/)) {
    const fence = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (!marker) {
      if (!fence || (fence[1][0] === "`" && fence[2].includes("`"))) continue;
      marker = fence[1];
      target = /^(?:dsh-)?prototype(?:\s|$)/i.test(fence[2].trim());
      body = false;
    } else if (fence?.[1].startsWith(marker) && !fence[2].trim()) {
      if (target && body) found = true;
      marker = undefined;
    } else if (line.trim()) body = true;
  }
  return found && !(marker && target);
}

function visibleText(event) {
  const { message, interrupted } = event.data;
  if (event.surfaceOp !== "append" || interrupted || message?.role !== "assistant" || !Array.isArray(message.content))
    return "";
  let text = "";
  for (const block of message.content) {
    if (block?.type === "reasoning") continue;
    if (block?.type !== "text" || typeof block.text !== "string") return "";
    text += block.text;
  }
  return text;
}

/**
 * Bind one ordered, gap-free Session stream to a captured PaymentGo receiver.
 * @param {object} host Native authority exposing synchronous currentView(binding).
 * @param {object} identity Trusted seven-field binding, captured by value.
 * @param {(markdown: string) => boolean} receive Receiver for this view generation only.
 * @param {{afterSeq?: number}} options Last consumed Session seq for this binding, or -1 before the first event.
 * @returns An event sink, a resume cursor and an irreversible disposer. push returns true only on acceptance.
 */
export function createPrototypeReply(host, identity, receive, { afterSeq = -1 } = {}) {
  const binding = Object.freeze(Object.fromEntries(fields.map((key) => [key, identity?.[key]])));
  if (!fields.every((key) => typeof binding[key] === "string" && binding[key].length > 0 && binding[key].length <= 128))
    throw new TypeError("invalid-binding");
  if (typeof host?.currentView !== "function" || typeof receive !== "function") throw new TypeError("missing-receiver");
  if (!Number.isSafeInteger(afterSeq) || afterSeq < -1) throw new TypeError("invalid-cursor");

  let cursor = afterSeq, turn = null, closed = false;
  function invalidate() {
    closed = true;
    turn = null;
  }

  function push(packet) {
    if (closed || packet?.sessionId !== binding.sessionId) return false;
    const event = packet.event;
    if (event?.type === "assistant/live-chunk") return false;
    if (!Number.isSafeInteger(event?.seq) || event.seq < 0) {
      turn = null;
      return false;
    }
    if (event.seq <= cursor) return false;
    if (event.seq !== cursor + 1) turn = null;
    cursor = event.seq;
    let view;
    try {
      view = host.currentView(binding);
    } catch (error) {
      invalidate();
      throw error;
    }
    if (closed || view?.visible !== true || view.foreground !== true || !fields.every((key) => view[key] === binding[key])) {
      invalidate();
      return false;
    }
    const { type, data } = event;
    if (type === "turn/start") {
      turn = positive(data?.turn) ? { id: data.turn, step: 0, open: false, text: "" } : null;
      return false;
    }
    if (!turn) return false;
    if (type === "turn/end") {
      const final = turn;
      turn = null;
      return !final.open && data?.turn === final.id && data.reason?.kind === "completed" &&
        hasPrototype(final.text) && receive(final.text) === true;
    }
    if (type === "step/start") {
      turn = !turn.open && data?.turn === turn.id && data.step === turn.step + 1
        ? { id: turn.id, step: data.step, open: true, text: "" } : null;
    } else if (type === "assistant/message" || type === "step/end") {
      if (!turn.open || data?.turn !== turn.id || data.step !== turn.step) turn = null;
      else if (type === "step/end") turn.open = false;
      else turn.text = visibleText(event);
    } else if (type === "tool/call" || type === "tool/result" || type === "assistant/attempt" || type === "llm/retry") {
      turn.text = "";
    }
    return false;
  }
  return Object.freeze({ push, cursor: () => cursor, invalidate });
}
