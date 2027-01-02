const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../extension/i18n.js');

test('six languages, each with every English key', () => {
  assert.deepEqual(Object.keys(I.LANGS).sort(), ['en', 'es', 'ja', 'ko', 'vi', 'zh']);
  const keys = Object.keys(I.STRINGS.en).sort();
  for (const l of Object.keys(I.STRINGS)) assert.deepEqual(Object.keys(I.STRINGS[l]).sort(), keys, l);
});

test('placeholders survive translation', () => {
  for (const l of Object.keys(I.STRINGS)) {
    for (const [k, v] of Object.entries(I.STRINGS.en)) {
      const want = (v.match(/\{\w+\}/g) || []).sort();
      const got = (I.STRINGS[l][k].match(/\{\w+\}/g) || []).sort();
      assert.deepEqual(got, want, `${l}.${k}`);
    }
  }
});

test('language pick falls back to English; t() fills values', () => {
  assert.equal(I.pickLang('ja-JP'), 'ja');
  assert.equal(I.pickLang('fr-FR'), 'en');
  I.setLang('es');
  assert.equal(I.t('count', { p: 3, s: 1, j: 3 }), '3 prompt(s) × 1 imagen(es) = 3 generación(es)');
  I.setLang('en');
});

// The Agents card in runner.html + agents.js must follow the panel language like every other card.
test('switching the panel language relabels the Agents card and its bridge state', async () => {
  const path = require('node:path');
  const { JSDOM, ResourceLoader } = require('jsdom');
  class LocalOnly extends ResourceLoader {
    fetch(url, opts) { return url.startsWith('file:') ? super.fetch(url, opts) : null; }
  }
  const dom = await JSDOM.fromFile(path.join(__dirname, '..', 'extension', 'runner.html'), {
    runScripts: 'dangerously', resources: new LocalOnly(), pretendToBeVisual: true,
    beforeParse(w) {
      const store = { 'bf-lang': 'ja' };
      Object.defineProperty(w, 'localStorage', { value: {
        getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); },
      } });
      w.chrome = {
        runtime: {
          onMessage: { addListener() {} },
          getURL: (p) => 'file://' + path.join(__dirname, '..', 'extension', p),
          getManifest: () => ({ name: 'Bemor.Flow', version: 'test' }),
          sendMessage: async (msg) => (msg.cmd === 'agent-bridge-state' ? { state: 'off' } : { ready: true }),
        },
        tabs: { query: async () => [], reload: async () => {}, sendMessage: async () => ({ ready: true }) },
        storage: { local: { get: async () => ({}), set: async () => {} } },
      };
    },
  });
  const w = dom.window;
  await new Promise((r) => (w.document.readyState === 'complete' ? r() : w.addEventListener('load', r)));
  await new Promise((r) => setTimeout(r, 20));
  const $ = (id) => w.document.getElementById(id);
  assert.equal($('agentsCard').querySelector('h2 span[data-i18n]').textContent, I.STRINGS.ja.agents);
  assert.equal($('agentPage').nextElementSibling.textContent, I.STRINGS.ja.agentPage);
  assert.equal($('bridgeState').textContent, I.STRINGS.ja.bridgeState.replace('{s}', 'off'));
  assert.equal($('bridgeToken').placeholder, I.STRINGS.ja.bridgeTokenPh);
  $('lang').value = 'es';
  $('lang').dispatchEvent(new w.Event('change'));
  await new Promise((r) => setTimeout(r, 20));
  assert.equal($('agentsCard').querySelector('h2 span[data-i18n]').textContent, I.STRINGS.es.agents);
  assert.equal($('agentPage').nextElementSibling.textContent, I.STRINGS.es.agentPage);
  assert.equal($('bridgeState').textContent, I.STRINGS.es.bridgeState.replace('{s}', 'off'));
  assert.equal($('bridgeToken').placeholder, I.STRINGS.es.bridgeTokenPh);
  assert.equal($('bridgeToken').getAttribute('aria-label'), I.STRINGS.es.bridgeTokenLabel);
  w.close();
});
