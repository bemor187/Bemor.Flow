// The local bridge: an HTTP API for agents and a WebSocket the extension connects to. Here a Node WebSocket
// stands in for the extension and answers like agent.js does.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const TOKEN = 'test-token-123';

async function start(opts = {}) {
  const B = await import('../bridge/bemorflow-bridge.mjs');
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-out-'));
  const { server, connected } = B.createBridge({ token: TOKEN, outDir, allowOrigin: () => true, ...opts });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const api = (method, p, body, headers = {}) => fetch(base + p, {
    method, headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  }).then(async (r) => ({ status: r.status, body: await r.json() }));
  return { B, server, base, api, outDir, connected };
}

function fakeExtension(base, { token = TOKEN, answer } = {}) {
  const ws = new WebSocket(base.replace('http', 'ws') + '/ext?token=' + token);
  const seen = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    seen.push(msg);
    const reply = answer ? answer(msg) : msg.method === 'status'
      ? { id: msg.id, result: { version: 't', ready: true } }
      : { id: msg.id, result: { ok: true, images: Array.from({ length: msg.params.count || 1 }, () => ({ type: 'image/png', b64: PNG })) } };
    ws.send(JSON.stringify(reply));
  };
  const open = new Promise((res, rej) => { ws.onopen = () => { ws.send('{"hello":"bemor.flow","version":"t"}'); res(); }; ws.onerror = rej; });
  return { ws, seen, open };
}
const until = async (fn) => { for (let i = 0; i < 100 && !fn(); i++) await new Promise((r) => setTimeout(r, 10)); };

test('refuses calls without the token or from a web page', async () => {
  const { api, server } = await start();
  assert.equal((await api('GET', '/v1/status', null, { authorization: 'Bearer nope' })).status, 401);
  assert.equal((await api('GET', '/v1/status', null, { origin: 'https://evil.example' })).status, 403);
  server.close();
});

test('status says when the extension is not connected; run then fails with 503', async () => {
  const { api, server } = await start();
  assert.deepEqual((await api('GET', '/v1/status')).body, { extension: false });
  const r = await api('POST', '/v1/run', { prompt: 'x' });
  assert.equal(r.status, 503); assert.match(r.body.error, /not connected/);
  server.close();
});

test('run goes through the extension and saves under the output folder', async () => {
  const { api, server, base, outDir, connected } = await start();
  const ext = fakeExtension(base); await ext.open; await until(connected);
  const st = await api('GET', '/v1/status');
  assert.equal(st.body.extension, true); assert.equal(st.body.ready, true);
  const r = await api('POST', '/v1/run', { prompt: 'a fox', count: 2, out: 'hero/fox' });
  assert.equal(r.status, 200);
  assert.equal(r.body.images.length, 2);
  assert.deepEqual(r.body.files, [path.join(outDir, 'hero', 'fox.png'), path.join(outDir, 'hero', 'fox_2.png')]);
  assert.ok(fs.existsSync(r.body.files[1]));
  assert.equal(ext.seen.find((m) => m.method === 'run').params.prompt, 'a fox');
  assert.equal(ext.seen.find((m) => m.method === 'run').params.out, undefined, 'out stays on the bridge');
  ext.ws.close(); server.close();
});

test('bad jobs and paths that leave the folder get 400 without reaching the extension', async () => {
  const { api, server, base, connected } = await start();
  const ext = fakeExtension(base); await ext.open; await until(connected);
  assert.equal((await api('POST', '/v1/run', { prompt: '' })).status, 400);
  assert.equal((await api('POST', '/v1/run', { prompt: 'x', out: '../../x' })).status, 400);
  assert.equal((await api('POST', '/v1/run', { prompt: 'x', count: 5 })).status, 400);
  assert.equal(ext.seen.filter((m) => m.method === 'run').length, 0);
  ext.ws.close(); server.close();
});

test('an error from the extension comes back to the caller', async () => {
  const { api, server, base, connected } = await start();
  const ext = fakeExtension(base, { answer: (m) => ({ id: m.id, error: 'Agent mode is on in Flow. Turn it off first.' }) });
  await ext.open; await until(connected);
  const r = await api('POST', '/v1/run', { prompt: 'x' });
  assert.equal(r.status, 502); assert.match(r.body.error, /Agent mode/);
  ext.ws.close(); server.close();
});

test('big images make it through both ways (64-bit WebSocket frames)', async () => {
  const { api, server, base, connected } = await start();
  const big = Buffer.alloc(3 * 1024 * 1024, 7).toString('base64');
  const ext = fakeExtension(base, { answer: (m) => ({ id: m.id, result: { ok: true, images: [{ type: 'image/jpeg', b64: m.params.image.b64 }] } }) });
  await ext.open; await until(connected);
  const r = await api('POST', '/v1/run', { prompt: 'x', image: { b64: big, mime: 'image/jpeg' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.images[0].b64.length, big.length);
  ext.ws.close(); server.close();
});

test('the extension socket needs the token and, by default, a chrome-extension:// origin', async () => {
  const { server, base, connected } = await start();
  const bad = fakeExtension(base, { token: 'wrong' });
  const code = await new Promise((r) => { bad.ws.onclose = (ev) => r(ev.code); });
  assert.equal(code, 4001);
  assert.equal(connected(), false);
  server.close();

  const strict = await start({ allowOrigin: undefined });   // real origin check; Node's WebSocket is no extension
  const ws = new WebSocket(strict.base.replace('http', 'ws') + '/ext?token=' + TOKEN);
  const failed = await new Promise((r) => { ws.onopen = () => r(false); ws.onerror = () => r(true); });
  assert.equal(failed, true);
  strict.server.close();
});

test('token: flag, then env, then a saved file made on first start', async () => {
  const { loadToken } = await import('../bridge/bemorflow-bridge.mjs');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bf-tok-')), 'token');
  assert.equal(loadToken({ token: 'flag', env: { BEMORFLOW_TOKEN: 'env' }, file }), 'flag');
  assert.equal(loadToken({ env: { BEMORFLOW_TOKEN: 'env' }, file }), 'env');
  assert.equal(loadToken({ env: {}, file, create: false }), '');
  const made = loadToken({ env: {}, file });
  assert.ok(made.length >= 30);
  assert.equal(loadToken({ env: {}, file }), made);
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
});

test('outPath stays inside the output folder', async () => {
  const { outPath } = await import('../bridge/bemorflow-bridge.mjs');
  assert.equal(outPath('/tmp/o', 'a/b', 'image/webp'), path.resolve('/tmp/o/a/b.webp'));
  assert.equal(outPath('/tmp/o', '../x', 'image/png'), '');
});
