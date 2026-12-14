// The same controller is served as a file in Go and embedded in the offline HTML.
(function () {
  "use strict";
  function controls() {
    "use strict";
    /** Fixed local interaction vocabulary. This file runs inside the opaque preview frame. */
    const pages = Array.from(document.querySelectorAll('[data-page]'));
    const buttons = Array.from(document.querySelectorAll('[data-go]'));
    const results = document.querySelectorAll('output[data-text],output[data-sum],output[data-product]');
    function showPage(id) {
        if (!pages.some(page => page.dataset.page === id))
            return;
        for (const page of pages)
            page.hidden = page.dataset.page !== id;
        for (const button of buttons)
            button.setAttribute('aria-pressed', String(button.dataset.go === id));
    }
    function value(id) {
        const node = document.getElementById(id);
        if (node instanceof HTMLInputElement) {
            if (node.type === 'checkbox' || node.type === 'radio')
                return node.checked ? node.value : '0';
            if (node.type === 'password' || node.type === 'file')
                return '';
            return node.value;
        }
        return node instanceof HTMLSelectElement || node instanceof HTMLTextAreaElement ? node.value : '';
    }
    function refresh() {
        for (const output of results) {
            const { text, sum, product } = output.dataset;
            if (text !== undefined) {
                output.textContent = value(text);
                continue;
            }
            const values = (sum ?? product ?? '').trim().split(/\s+/).map(value);
            if (values.length < 2 || values.some(item => item.trim() === '')) {
                output.textContent = '—';
                continue;
            }
            const number = values.map(Number).reduce((a, b) => sum === undefined ? a * b : a + b);
            output.textContent = Number.isFinite(number) ? String(Number(number.toFixed(8))) : '—';
        }
    }
    document.addEventListener('click', event => {
        if (!(event.target instanceof Element))
            return;
        const button = event.target.closest('[data-go], [data-toggle], [data-step]');
        if (!button)
            return;
        event.preventDefault();
        const { go, toggle, step, by } = button.dataset;
        if (go)
            showPage(go);
        if (toggle) {
            const target = document.getElementById(toggle);
            if (target) {
                target.hidden = !target.hidden;
                button.setAttribute('aria-expanded', String(!target.hidden));
            }
        }
        if (step) {
            const field = document.getElementById(step);
            const count = Number(by ?? 1);
            if (field instanceof HTMLInputElement && (field.type === 'number' || field.type === 'range')
                && !field.readOnly && !field.disabled && field.step !== 'any' && Number.isSafeInteger(count)) {
                field.stepUp(count);
                field.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }
    });
    document.addEventListener('input', refresh);
    document.addEventListener('change', refresh);
    document.addEventListener('reset', () => requestAnimationFrame(refresh));
    document.addEventListener('submit', event => event.preventDefault());
    if (pages[0]?.dataset.page)
        showPage(pages[0].dataset.page);
    refresh();
    // The embedding card accepts only a size or an execution failure from this frame.
    if (parent !== window) {
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && !event.isComposing && !event.defaultPrevented) {
                parent.postMessage({ kind: "paymentgo-prototype/escape" }, "*");
            }
        });
        let height = 0;
        const observer = new ResizeObserver(() => {
            const body = document.body;
            const style = getComputedStyle(body);
            const next = Math.ceil(Math.max(body.scrollHeight, body.getBoundingClientRect().height)
                + parseFloat(style.marginBlockStart) + parseFloat(style.marginBlockEnd));
            if (next !== height && Number.isFinite(next)) {
                height = next;
                parent.postMessage({ kind: 'paymentgo-prototype/height', height }, '*');
            }
        });
        observer.observe(document.body);
        const failed = () => parent.postMessage({ kind: 'paymentgo-prototype/error' }, '*');
        window.addEventListener('error', failed);
        window.addEventListener('unhandledrejection', failed);
    }
  }
  if (window === window.parent || !document.currentScript?.hasAttribute("data-pg-controls")) {
    window.PaymentGoFrame = Object.freeze({
      url: document.currentScript?.src || "",
      source: "(" + controls.toString() + ")();",
    });
  } else {
    controls();
  }
})();
