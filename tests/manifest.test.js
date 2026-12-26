const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ext = path.join(__dirname, '..', 'extension');
const m = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));

test('manifest loads in Chrome: description within 132 characters, files exist', () => {
  assert.ok(m.description.length <= 132, 'Chrome refuses descriptions over 132 characters');
  const files = [m.background.service_worker, m.side_panel.default_path, ...Object.values(m.icons),
    ...m.content_scripts.flatMap((c) => c.js)];
  for (const f of files) assert.ok(fs.existsSync(path.join(ext, f)), f);
});

test('panel loads its scripts in dependency order', () => {
  const html = fs.readFileSync(path.join(ext, 'runner.html'), 'utf8');
  const order = [...html.matchAll(/<script src="([^"]+)"/g)].map((x) => x[1]);
  assert.deepEqual(order, ['lib.js', 'presets.js', 'i18n.js', 'runner.js', 'agents.js', 'sponsor.js']);
  for (const f of order) assert.ok(fs.existsSync(path.join(ext, f)), f);
});

test('Flow on both hosts; downloads permission for the fallback', () => {
  assert.ok(m.permissions.includes('downloads'));
  for (const cs of m.content_scripts) {
    assert.ok(cs.matches.includes('https://flow.google.com/project/*'));
    assert.ok(cs.matches.some((x) => x.startsWith('https://labs.google/fx/')));
  }
});

test('versions agree', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.equal(pkg.version, m.version);
});

test('every extension page carries the sponsor slot and loads sponsor.js', () => {
  const pages = fs.readdirSync(ext).filter((f) => f.endsWith('.html'));
  assert.ok(pages.length >= 1);
  for (const f of pages) {
    const html = fs.readFileSync(path.join(ext, f), 'utf8');
    assert.match(html, /class="sponsor-slot"[^>]*hidden/, f);
    assert.match(html, /class="sponsor-setting"[^>]*hidden/, f);
    assert.match(html, /<script src="sponsor.js"><\/script>/, f);
  }
});
