// The MCP server (stdio) and the headless runner's planning and saving. Neither needs Chrome for these checks;
// the headless runner's browser part (Playwright) is not run here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const ROOT = path.join(__dirname, '..');

test('MCP: initialize, tools/list and tools/call map onto the bridge', async () => {
  const M = await import('../bridge/mcp.mjs');
  const calls = [];
  const bridge = async (method, p, body) => {
    calls.push([method, p, body]);
    return p === '/v1/status' ? { extension: true, ready: true } : { ok: true, images: [{ type: 'image/png', b64: PNG }], files: ['/o/a.png'] };
  };
  const init = await M.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, bridge);
  assert.equal(init.result.serverInfo.name, 'bemorflow');
  assert.equal(await M.handle({ jsonrpc: '2.0', method: 'notifications/initialized' }, bridge), null);
  const list = await M.handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, bridge);
  assert.deepEqual(list.result.tools.map((t) => t.name), ['bemorflow_status', 'bemorflow_generate']);

  const img = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bf-mcp-')), 'src.png');
  fs.writeFileSync(img, Buffer.from(PNG, 'base64'));
  const gen = await M.handle({ jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: { name: 'bemorflow_generate', arguments: { prompt: 'smile', image_path: img, out: 'a' } } }, bridge);
  const [, p, body] = calls.at(-1);
  assert.equal(p, '/v1/run'); assert.equal(body.prompt, 'smile'); assert.equal(body.out, 'a');
  assert.equal(body.image.mime, 'image/png'); assert.equal(body.image.b64, PNG);
  assert.equal(gen.result.content[1].type, 'image');
  assert.match(gen.result.content[0].text, /Saved: \/o\/a.png/);

  const bad = await M.handle({ jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'bemorflow_generate', arguments: { prompt: 'x', image_path: '/tmp/a.gif' } } }, bridge);
  assert.equal(bad.result.isError, true);
  const nope = await M.handle({ jsonrpc: '2.0', id: 5, method: 'resources/list' }, bridge);
  assert.equal(nope.error.code, -32601);
});

test('MCP: the stdio process answers line-delimited JSON-RPC', async () => {
  const p = spawn(process.execPath, [path.join(ROOT, 'bridge', 'mcp.mjs')], { env: { ...process.env, BEMORFLOW_TOKEN: 't' } });
  const lines = [];
  p.stdout.on('data', (d) => lines.push(...String(d).split('\n').filter(Boolean)));
  p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n');
  p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n');
  for (let i = 0; i < 200 && lines.length < 2; i++) await new Promise((r) => setTimeout(r, 10));
  p.kill();
  assert.equal(JSON.parse(lines[0]).result.serverInfo.name, 'bemorflow');
  assert.equal(JSON.parse(lines[1]).result.tools.length, 2);
});

test('headless: arguments are checked', async () => {
  const H = await import('../tools/headless.mjs');
  assert.throws(() => H.parseArgs([]), /--project/);
  assert.throws(() => H.parseArgs(['--project', 'https://example.com/project/x']), /--project/);
  assert.throws(() => H.parseArgs(['--project', 'https://flow.google.com/project/x']), /--prompts/);
  assert.throws(() => H.parseArgs(['--count', '3', '--login']), /count/);
  assert.equal(H.parseArgs(['--login']).login, true);
  const o = H.parseArgs(['--project', 'https://labs.google/fx/tools/flow/project/x', '--prompts', 'p.txt', '--out', 'o', '--count', '2', '--no-name-first']);
  assert.equal(o.count, 2); assert.equal(o.nameFirst, false);
  assert.deepEqual(H.launchArgs().map((a) => a.split('=')[0]), ['--disable-extensions-except', '--load-extension']);
});

test('headless: jobs and names match the panel; results save under --out', async () => {
  const H = await import('../tools/headless.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bf-hl-'));
  fs.mkdirSync(path.join(dir, 'src'));
  for (const f of ['b.png', 'a.jpg', 'notes.txt']) fs.writeFileSync(path.join(dir, 'src', f), Buffer.from(PNG, 'base64'));
  fs.writeFileSync(path.join(dir, 'p.txt'), '# emotions\nhappy: big smile\nsad: tears\n');
  const o = H.parseArgs(['--project', 'https://flow.google.com/project/x', '--prompts', path.join(dir, 'p.txt'),
    '--source', path.join(dir, 'src'), '--out', path.join(dir, 'out')]);
  const jobs = H.planJobs(o);
  assert.deepEqual(jobs.map((j) => j.out1), ['a_happy', 'a_sad', 'b_happy', 'b_sad']);
  assert.equal(jobs[0].prompt, 'a_happy: ' + 'big smile');
  const aj = H.agentJob(jobs[2], o);
  assert.equal(aj.image.mime, 'image/png'); assert.equal(aj.flowUrl, 'https://flow.google.com/project/x');
  assert.equal(aj.count, 1); assert.equal(aj.timeoutSec, 240);
  const saved = H.saveResult(o.out, jobs[0], [{ type: 'image/png', b64: PNG }]);
  assert.deepEqual(saved, [path.join(dir, 'out', 'a_happy.png')]);
  assert.ok(fs.existsSync(saved[0]));
  assert.equal(H.planJobs({ ...o, limit: 1 }).length, 1);
});
