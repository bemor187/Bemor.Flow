// The agent API: job checks in lib.js and the background runner in agent.js, against a fake Chrome and a fake
// Flow tab that answers like flow.js. No real Chrome or Flow page is involved.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const BF = require('../extension/lib.js');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'extension', 'agent.js'), 'utf8');
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function setup({ tabs = [{ id: 7, url: 'https://flow.google.com/project/abc', active: true }], agent = false, busy = false,
  storage = {}, runDelay = 0, wired = false } = {}) {
  const calls = { runs: [], reloads: 0, downloads: [], created: [], sockets: [], active: 0, maxActive: 0 };
  class FakeWS {
    constructor(url) { this.url = url; this.readyState = 0; this.sent = []; calls.sockets.push(this); }
    send(s) { this.sent.push(s); }
    close() { this.readyState = 3; }
  }
  const chrome = {
    runtime: { id: wired ? 'x' : undefined, getManifest: () => ({ version: '9.9.9' }), onMessage: { addListener() {} } },
    tabs: {
      query: async () => tabs,
      get: async (id) => tabs.find((t) => t.id === id) || { id, url: 'https://example.com/' },
      create: async (o) => { calls.created.push(o.url); const t = { id: 99, url: o.url, active: true }; tabs.push(t); return t; },
      reload: async () => { calls.reloads++; },
      sendMessage: async (_id, msg) => {
        if (msg.cmd === 'ping') return { ready: true, agent, busy };
        calls.active++; calls.maxActive = Math.max(calls.maxActive, calls.active);
        calls.runs.push(msg.job);
        await new Promise((r) => setTimeout(r, runDelay));
        calls.active--;
        return { ok: true, images: Array.from({ length: msg.job.count }, () => ({ type: 'image/png', b64: PNG })) };
      },
    },
    downloads: { download: async (o) => { calls.downloads.push(o.filename); return 1; } },
    storage: { local: { get: async (keys) => Object.fromEntries(keys.filter((k) => k in storage).map((k) => [k, storage[k]])) },
      onChanged: { addListener() {} } },
    alarms: { create() {}, onAlarm: { addListener() {} } },
  };
  const ctx = { BF, chrome, setTimeout, clearTimeout, setInterval, clearInterval, URL, WebSocket: FakeWS, console };
  ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  const A = ctx.bemorFlowAgent;
  A._pollMs = 1; A._settleMs = 0;
  return { A, calls, FakeWS };
}

test('validateAgentJob: defaults, cleaning and refusals', () => {
  const j = BF.validateAgentJob({ prompt: '  hero: smile  ', image: { b64: 'data:image/png;base64,' + PNG, mime: 'image/png', name: 'my hero?.png' } });
  assert.equal(j.prompt, 'hero: smile');
  assert.equal(j.count, 1); assert.equal(j.timeoutSec, 240);
  assert.equal(j.image.base, 'my hero'); assert.equal(j.image.b64, PNG);
  assert.throws(() => BF.validateAgentJob({}), /prompt is required/);
  assert.throws(() => BF.validateAgentJob({ prompt: 'x', count: 3 }), /count must be 1 or 2/);
  assert.throws(() => BF.validateAgentJob({ prompt: 'x', timeoutSec: 5 }), /timeoutSec/);
  assert.throws(() => BF.validateAgentJob({ prompt: 'x', image: { b64: 'not base64!' } }), /not base64/);
  assert.throws(() => BF.validateAgentJob({ prompt: 'x', image: { b64: PNG, mime: 'image/gif' } }), /mime/);
  assert.throws(() => BF.validateAgentJob({ prompt: 'x', save: '../../etc/x' }), /relative path/);
  assert.equal(BF.validateAgentJob({ prompt: 'x', save: 'a\\b/c:d' }).save, 'a/b/cd');
});

test('safeRelPath keeps folders, drops "..", drive letters and bad characters', () => {
  assert.equal(BF.safeRelPath('hero/angry'), 'hero/angry');
  assert.equal(BF.safeRelPath('/abs/x'), 'abs/x');
  assert.equal(BF.safeRelPath('C:/x'), 'C/x');
  assert.equal(BF.safeRelPath('a/../b'), '');
  assert.equal(BF.safeRelPath(''), '');
});

test('run reloads the Flow tab, sends the job and returns the images', async () => {
  const { A, calls } = setup();
  const r = await A.run({ prompt: 'a red fox', count: 2, image: { b64: PNG, mime: 'image/png', name: 'fox.png' } });
  assert.equal(r.ok, true);
  assert.equal(r.images.length, 2);
  assert.equal(calls.reloads, 1);
  assert.equal(calls.runs[0].prompt, 'a red fox');
  assert.equal(calls.runs[0].count, 2);
  assert.equal(calls.runs[0].b64, PNG);
  assert.match(calls.runs[0].name, /^fox_src_/);
  assert.equal(calls.runs[0].timeout, 240000);
});

test('save puts results in Downloads/Bemor.Flow under the given name', async () => {
  const { A, calls } = setup();
  const r = await A.run({ prompt: 'x', count: 2, save: 'hero/angry' });
  assert.deepEqual(calls.downloads, ['Bemor.Flow/hero/angry.png', 'Bemor.Flow/hero/angry_2.png']);
  assert.deepEqual([...r.saved], calls.downloads);
});

test('a bad job is refused before Flow is touched', async () => {
  const { A, calls } = setup();
  await assert.rejects(A.run({ prompt: '' }), /prompt is required/);
  assert.equal(calls.reloads, 0);
});

test('Agent mode and a busy tab stop the job', async () => {
  await assert.rejects(setup({ agent: true }).A.run({ prompt: 'x' }), /Agent mode/);
  await assert.rejects(setup({ busy: true }).A.run({ prompt: 'x' }), /busy/);
});

test('with no Flow tab, flowUrl opens one; other links are refused', async () => {
  const { A, calls } = setup({ tabs: [] });
  await A.run({ prompt: 'x', flowUrl: 'https://labs.google/fx/tools/flow/project/abc' });
  assert.deepEqual(calls.created, ['https://labs.google/fx/tools/flow/project/abc']);
  await assert.rejects(setup({ tabs: [] }).A.run({ prompt: 'x' }), /No Flow project tab/);
  await assert.rejects(setup({ tabs: [] }).A.run({ prompt: 'x', flowUrl: 'https://evil.example/project/x' }), /flowUrl must be/);
  await assert.rejects(setup().A.run({ prompt: 'x', tabId: 3 }), /not a Flow project page/);
});

test('jobs run one at a time', async () => {
  const { A, calls } = setup({ runDelay: 20 });
  await Promise.all([A.run({ prompt: 'a' }), A.run({ prompt: 'b' }), A.run({ prompt: 'c' })]);
  assert.equal(calls.runs.length, 3);
  assert.equal(calls.maxActive, 1);
});

test('status reports the tab, readiness and version', async () => {
  const s = await setup().A.status();
  assert.equal(s.version, '9.9.9'); assert.equal(s.api, 1);
  assert.equal(s.ready, true); assert.equal(s.tab.id, 7);
});

test('bridge stays off until ticked', async () => {
  const { calls } = setup({ wired: true });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(calls.sockets.length, 0);
});

test('bridge: connects with the token, answers calls, refuses ws:// to other hosts', async () => {
  const { A, calls } = setup({ wired: true, storage: { bfBridge: true, bfBridgeToken: 'T0K' } });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(calls.sockets.length, 1);
  const s = calls.sockets[0];
  assert.equal(s.url, 'ws://127.0.0.1:8787/ext?token=T0K');
  s.readyState = 1; s.onopen();
  assert.match(s.sent[0], /"hello":"bemor.flow"/);
  await s.onmessage({ data: JSON.stringify({ id: 5, method: 'run', params: { prompt: 'hi' } }) });
  const reply = JSON.parse(s.sent[1]);
  assert.equal(reply.id, 5); assert.equal(reply.result.ok, true); assert.equal(reply.result.images.length, 1);
  await s.onmessage({ data: JSON.stringify({ id: 6, method: 'run', params: {} }) });
  assert.match(JSON.parse(s.sent[2]).error, /prompt is required/);
  await s.onmessage({ data: JSON.stringify({ id: 7, method: 'eval', params: {} }) });
  assert.match(JSON.parse(s.sent[3]).error, /unknown method/);
  A.closeBridge();

  const far = setup({ wired: true, storage: { bfBridge: true, bfBridgeUrl: 'ws://192.168.1.5:8787/ext' } });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(far.calls.sockets.length, 0);
  assert.match(far.A.bridgeState().error, /only allowed to this computer/);
});
