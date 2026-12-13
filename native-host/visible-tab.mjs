// Adapter for a trusted local Host. The native UI thread remains the authority
// for visibility, current document and input ownership.
const bindingFields = ["businessId", "memberId", "sessionId", "windowId", "tabId", "viewId", "documentId"];
const actions = new Set(["readStory", "readStatus", "readEvidence"]);
const valid = (id) => typeof id === "string" && id.length > 0 && id.length <= 128;
function matches(expected, actual) {
  return (
    actual?.visible === true &&
    actual.foreground === true &&
    bindingFields.every((k) => valid(expected[k]) && actual[k] === expected[k])
  );
}
function deny(code) {
  throw Object.assign(new Error(code), { code });
}

/**
 * Bind a control gate to one tab chosen in the existing native workbench.
 * Call host.assertVisible and host.dispatchRead only on trusted Host paths.
 * The adapter does not launch a browser or send input itself.
 */
export function createVisibleTabGate(host, identity) {
  const binding = Object.freeze(Object.fromEntries(bindingFields.map((k) => [k, identity?.[k]])));
  if (!bindingFields.every((k) => valid(binding[k]))) deny("invalid-binding");
  let generation = 0,
    owner = "human",
    current = null,
    disposed = false;
  const log = [];
  function record(kind, step = current?.kind) {
    const entry = Object.freeze({
      at: new Date().toISOString(),
      kind,
      step: step || null,
      tabId: binding.tabId,
      documentId: binding.documentId,
      generation,
      owner,
    });
    log.push(entry);
    if (log.length > 200) log.shift();
    return entry;
  }
  function stop(next) {
    if (disposed) return;
    const job = current;
    owner = next;
    generation++;
    // No await here. Revoke before reacting to late acknowledgements.
    try {
      if (host.blockNow(binding, generation) !== true) {
        owner = "unconfirmed";
        deny("native-stop-unconfirmed");
      }
    } catch (error) {
      owner = "unconfirmed";
      throw error;
    } finally {
      job?.abort.abort();
      record(owner === "unconfirmed" ? "stop-unconfirmed" : next);
    }
  }
  function allowByUser() {
    if (disposed) deny("closed");
    if (current) deny("previous-step-unsettled");
    if (owner === "unconfirmed") deny("rebind-required");
    if (!matches(binding, host.currentView(binding))) deny("not-visible-or-changed");
    const token = ++generation;
    owner = "arming";
    try {
      if (
        host.grantFromUI(binding, token) !== true ||
        generation !== token ||
        !matches(binding, host.currentView(binding))
      )
        deny("native-grant-refused");
      owner = "agent";
      record("granted");
    } catch (error) {
      stop("human");
      throw error;
    }
  }
  async function read(kind) {
    if (!actions.has(kind)) deny("unsupported-action");
    if (current || disposed || owner !== "agent") deny("not-agent-turn");
    const token = generation;
    const validNow = () =>
      !disposed && owner === "agent" && generation === token && matches(binding, host.currentView(binding));
    const job = { kind, abort: new AbortController() };
    current = job;
    const assertVisible = () => {
      if (!validNow()) deny("view-or-ownership-changed");
    };
    try {
      assertVisible();
      record("started");
      const result = await host.dispatchRead({
        kind,
        binding,
        generation: token,
        signal: job.abort.signal,
        assertVisible,
      });
      assertVisible();
      record("completed");
      return result;
    } catch (error) {
      if (generation === token && !disposed) stop("human");
      record("discarded");
      throw error;
    } finally {
      if (current === job) current = null;
    }
  }
  return Object.freeze({
    allowByUser,
    read,
    pause: () => stop("paused"),
    takeOver: () => stop("human"),
    invalidate() {
      try {
        stop("human");
      } finally {
        disposed = true;
        record("closed");
      }
    },
    status: () => ({ owner, generation, closed: disposed, step: current?.kind || null }),
    history: () => log.slice(),
  });
}
