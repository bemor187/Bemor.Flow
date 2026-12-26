// The page API wiring (inject.js in the page, flow.js in the extension), with a tiny fake window instead of a
// browser: window.bemorFlow posts a call, flow.js answers only when the panel switch is on. No Flow page involved.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const BF = require('../extension/lib.js');
const ext = (f) => fs.readFileSync(path.join(__dirname, '..', 'extension', f), 'utf8');

function page({ enabled }) {
  const listeners = [];
  let inner = null;   // the page's own window object, as scripts inside the context see it
  const win = {
    addEventListener: (type, fn) => { if (type === 'message') listeners.push(fn); },
    postMessage: (data) => setTimeout(() => { for (const fn of listeners) fn({ source: inner, data }); }, 0),
    location: { href: 'https://flow.google.com/project/x' },
    innerWidth: 1400,
  };
  Object.assign(win, {
    window: win, self: win, BF, setTimeout, clearTimeout, atob, File: class {}, DataTransfer: class {},
    HTMLInputElement: function () {}, Event: class {}, console,
    document: { querySelector: () => null, querySelectorAll: () => [] },
    chrome: {
      runtime: { onMessage: { addListener() {} }, sendMessage() {}, getManifest: () => ({ version: '0.6.0' }) },
      storage: { local: { get: async () => ({ bfAgentPage: enabled }) } },
    },
  });
  win.HTMLInputElement.prototype = { click() {} };
  vm.createContext(win);
  inner = vm.runInContext('globalThis', win);
  vm.runInContext(ext('inject.js'), win);
  vm.runInContext(ext('flow.js'), win);
  return win;
}

test('window.bemorFlow is there but refuses while the panel switch is off', async () => {
  const w = page({ enabled: false });
  assert.equal(typeof w.bemorFlow.run, 'function');
  await assert.rejects(w.bemorFlow.status(), /page API is off/);
});

test('with the switch on: status answers, bad jobs and save are refused', async () => {
  const w = page({ enabled: true });
  const s = await w.bemorFlow.status();
  assert.equal(s.api, 1); assert.equal(s.version, '0.6.0'); assert.equal(s.ready, false); assert.equal(s.busy, false);
  await assert.rejects(w.bemorFlow.run({}), /prompt is required/);
  await assert.rejects(w.bemorFlow.run({ prompt: 'x', save: 'a' }), /not available from the page API/);
  assert.throws(() => vm.runInContext('"use strict"; window.bemorFlow = null;', w), /read only|Cannot assign/);
});
