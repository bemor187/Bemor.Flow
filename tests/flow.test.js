// The Agent-mode check in flow.js, against made-up markup. Flow's real markup for Agent mode was not seen.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const src = fs.readFileSync(path.join(__dirname, '..', 'extension', 'flow.js'), 'utf8');

function page(html) {
  const dom = new JSDOM(`<body>${html}</body>`, { runScripts: 'outside-only' });
  dom.window.chrome = { runtime: { onMessage: { addListener() {} }, sendMessage() {} } };
  dom.window.eval(src);
  return dom.window;
}

test('Agent mode is seen when a pressed control says Agent', () => {
  assert.equal(page('<button aria-pressed="true">Agent</button>').__bfAgentModeOn(), true);
  assert.equal(page('<div role="switch" aria-checked="true" aria-label="Agent mode"></div>').__bfAgentModeOn(), true);
});

test('Agent mode is not reported when it is off or only mentioned', () => {
  assert.equal(page('<button aria-pressed="false">Agent</button>').__bfAgentModeOn(), false);
  assert.equal(page('<button aria-pressed="true">Video</button><p>Try our new Agent mode</p>').__bfAgentModeOn(), false);
  assert.equal(page('<button aria-pressed="true">Reagent</button>').__bfAgentModeOn(), false);
});
