// Runs inside the Flow page (MAIN world). Flow's upload button creates an <input type=file> and
// calls click(); while a file is pending we hand it over instead of opening the native dialog.
(() => {
  if (window.__gwInstalled) return;
  window.__gwInstalled = true;
  window.__gwPending = null;
  window.addEventListener('message', (e) => {
    const d = e.data;
    if (e.source !== window || !d || d.type !== 'gw-pending') return;
    const bin = atob(d.b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    window.__gwPending = new File([u], d.name, { type: d.mime || 'image/jpeg' });
    window.postMessage({ type: 'gw-pending-ok' }, '*');
  });
  const origClick = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (this.type === 'file' && window.__gwPending) {
      const f = window.__gwPending;
      window.__gwPending = null;
      const dt = new DataTransfer();
      dt.items.add(f);
      this.files = dt.files;
      this.dispatchEvent(new Event('input', { bubbles: true }));
      this.dispatchEvent(new Event('change', { bubbles: true }));
      window.postMessage({ type: 'gw-uploaded', name: f.name }, '*');
      return;
    }
    return origClick.call(this);
  };

  // Page API for agents (Playwright, Puppeteer, Claude in Chrome): await window.bemorFlow.run({ prompt }).
  // The extension answers only when "Let agents use the page API" is ticked in its panel. See docs/API.md.
  let seq = 0;
  const calls = new Map();
  window.addEventListener('message', (e) => {
    const d = e.data;
    if (e.source !== window || !d || d.type !== 'bf-api-result' || !calls.has(d.id)) return;
    const { res, rej } = calls.get(d.id);
    calls.delete(d.id);
    if (d.error) rej(new Error(d.error)); else res(d.result);
  });
  const call = (method, params) => new Promise((res, rej) => {
    const id = 'bf' + (++seq) + '_' + Date.now().toString(36);
    calls.set(id, { res, rej });
    window.postMessage({ type: 'bf-api-call', id, method, params }, '*');
  });
  Object.defineProperty(window, 'bemorFlow', {
    value: Object.freeze({ api: 1, status: () => call('status'), run: (job) => call('run', job) }),
    enumerable: false, configurable: false, writable: false,
  });
})();
