/** Run only in a foreground PaymentGo test window. Inspect window.paymentGoViewProbe for the result. */
(() => {
  if (window.paymentGoViewProbe?.state === "running") return;
  const report = (window.paymentGoViewProbe = { state: "running", samples: [] });
  const fail = (reason) => Object.assign(report, { state: "failed", reason });
  const nav = () => Array.from(document.querySelectorAll('nav [data-do^="page:"]'));
  const original = document;
  const selected = () => document.querySelector('nav [aria-current="page"]')?.dataset.do;
  const start = selected();
  const names = nav().map((b) => b.dataset.do);
  if (
    !names.includes(start) ||
    names.length !== 13 ||
    document.querySelector("dialog[open]") ||
    document.querySelector("#mic-bar:not(.off)") ||
    window.top !== window ||
    !(
      location.protocol === "file:" ||
      (location.protocol === "http:" && location.hostname === "127.0.0.1")
    ) ||
    document.querySelector("#scope-picker:popover-open, #scope-requirement:disabled") ||
    document.hidden
  ) {
    fail("Open an isolated foreground workbench with data, no modal and capture disabled.");
    return;
  }
  // One warm-up then five rounds of the original 13 modules. Never change the selected scope.
  const rounds = 5;
  const scope = () => ["scope-service", "scope-requirement"].map((id) => document.getElementById(id)?.title);
  const [service, requirement] = scope();
  const rank = (values, q) => values.slice().sort((a, b) => a - b)[Math.ceil(values.length * q) - 1];
  const onHidden = () => {
    if (document.hidden) fail("Window hidden during run.");
  };
  document.addEventListener("visibilitychange", onHidden);
  const measure = async () => {
    try {
      for (let round = 0; round <= rounds; round++) {
        for (const name of names) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          if (report.state !== "running") return;
          if (
            document !== original ||
            document.hidden ||
            document.querySelector("dialog[open], #mic-bar:not(.off)")
          )
            return fail("Window state changed.");
          const button = nav().find((b) => b.dataset.do === name);
          const before = performance.now();
          button.click();
          void document.body.offsetHeight;
          const ms = performance.now() - before;
          if (
            selected() !== name ||
            scope()[0] !== service ||
            scope()[1] !== requirement ||
            document.querySelector("#scope-requirement:disabled")
          )
            return fail("View did not switch.");
          if (round) report.samples.push({ view: name, ms });
        }
      }
      nav()
        .find((b) => b.dataset.do === start)
        .click();
      const values = report.samples.map((x) => x.ms);
      Object.assign(report, {
        state: "complete",
        metric: "click-to-sync-layout",
        views: names.length,
        rounds,
        p50ms: rank(values, 0.5),
        p95ms: rank(values, 0.95),
        sameDocument: document === original,
        navigations: performance.getEntriesByType("navigation").length,
      });
    } catch (error) {
      fail("Unable to finish view changes.");
    } finally {
      document.removeEventListener("visibilitychange", onHidden);
    }
  };
  void measure();
})();
