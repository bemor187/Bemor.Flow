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
