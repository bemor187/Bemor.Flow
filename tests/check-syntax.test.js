const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..');

test('check-syntax checks every extension, bridge and tool file', () => {
  const res = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'check-syntax.mjs')], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr || res.stdout);
  const m = res.stdout.match(/checked (\d+) files/);
  assert.ok(m, 'output says how many files were checked: ' + res.stdout);
  assert.ok(Number(m[1]) >= 13, 'expected at least 13 files, got ' + m[1]);
});
