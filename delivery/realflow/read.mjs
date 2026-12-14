import { companyBoard } from "./board.mjs";

/** The Windows host binds the reader to one authorized identity. No client-supplied selector. */
export async function readBoard(readWiseDevOps, { now = Date.now, timeoutMs = 10000 } = {}) {
  if (!readWiseDevOps) return { state: "unconfigured" };
  const controller = new AbortController();
  let timer;
  try {
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => {
        resolve({ state: "unavailable" });
        controller.abort();
      }, timeoutMs);
    });
    const packet = await Promise.race([readWiseDevOps({ signal: controller.signal }), timeout]);
    return companyBoard(packet, now());
  } catch (error) {
    // Provider exceptions may contain internal addresses or other confidential details.
    return { state: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

/** Project one explicitly approved, independently identified platform event. No persistence or decisions. */
export function wiseContextEvent(packet, event, approval, now = Date.now()) {
  const board = companyBoard(packet, now);
  if (
    board.state !== "ok" ||
    !event ||
    !approval ||
    approval.confirmed !== true ||
    typeof event.eventId !== "string" ||
    !/^[A-Za-z0-9_.-]{1,100}$/.test(event.eventId) ||
    !["stage", "baseline", "receipt"].includes(event.kind) ||
    !["ticket", "eventId", "kind", "ref", "fetchedAt"].every((key) => event[key] === approval[key])
  )
    return null;
  const row = board.items.find((item) => item.id === event.ticket);
  if (!row || row.fetchedAt !== event.fetchedAt || !event.ref) return null;
  if (event.kind === "stage" && row.stage !== event.ref) return null;
  if (
    event.kind === "baseline" &&
    !row.artifacts.some((a) => a.kind === "baseline" && a.ref === event.ref && a.status === "ready")
  )
    return null;
  if (event.kind === "receipt" && row.receiptRef !== event.ref) return null;
  return {
    source: "wisedevops",
    eventId: event.eventId,
    ticket: row.id,
    kind: event.kind,
    ref: event.ref,
    fetchedAt: row.fetchedAt,
    effect: "review-only",
  };
}
