// Loads the real side panel (runner.html + its scripts) in jsdom with a fake Chrome API and a fake Flow tab,
// then drives it the way a user would. Flow itself is not involved: the fake tab answers like flow.js does.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { JSDOM, ResourceLoader } = require('jsdom');

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

class LocalOnly extends ResourceLoader {   // load the extension's own scripts, nothing from the network
  fetch(url, opts) { return url.startsWith('file:') ? super.fetch(url, opts) : null; }
}

async function openPanel({ agent = false, lang = 'en' } = {}) {
  const calls = { runs: [], downloads: [], reloads: 0 };
  const dom = await JSDOM.fromFile(path.join(__dirname, '..', 'extension', 'runner.html'), {
    runScripts: 'dangerously', resources: new LocalOnly(), pretendToBeVisual: true,
    beforeParse(w) {
      const store = { 'bf-lang': lang };     // file: pages get no real localStorage in jsdom
      Object.defineProperty(w, 'localStorage', { value: {
        getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); },
      } });
      w.URL.createObjectURL = () => 'blob:fake'; w.URL.revokeObjectURL = () => {};
      w.chrome = {
        runtime: {
          onMessage: { addListener() {} },
          getURL: (p) => 'file://' + path.join(__dirname, '..', 'extension', p),
          getManifest: () => ({ name: 'Bemor.Flow', version: 'test' }),
        },
        tabs: {
          query: async () => [{ id: 1, url: 'https://flow.google.com/project/abc', active: true }],
          reload: async () => { calls.reloads++; },
          sendMessage: async (_id, msg) => {
            if (msg.cmd === 'ping') return { ready: true, agent };
            calls.runs.push(msg.job);
            return { ok: true, images: [{ type: 'image/png', b64: PNG }, { type: 'image/png', b64: PNG }] };
          },
        },
        downloads: { download: async (o) => { calls.downloads.push(o.filename); return 1; } },
      };
    },
  });
  const w = dom.window;
  await new Promise((r) => (w.document.readyState === 'complete' ? r() : w.addEventListener('load', r)));
  w.fetch = async () => ({ json: async () => ({}) });          // renamemap.json
  const $ = (id) => w.document.getElementById(id);
  const set = (id, v, ev = 'input') => { $(id).value = v; $(id).dispatchEvent(new w.Event(ev)); };
  const check = (id, on) => { $(id).checked = on; $(id).dispatchEvent(new w.Event('change')); };
  const pickMode = (m) => { const r = w.document.querySelector(`input[name=mode][value=${m}]`); r.checked = true; r.dispatchEvent(new w.Event('change')); };
  const pickImage = (name) => {
    const f = new w.File([Buffer.from(PNG, 'base64')], name, { type: 'image/png' });
    Object.defineProperty($('imgFile'), 'files', { value: [f], configurable: true });
    $('imgFile').dispatchEvent(new w.Event('change'));
  };
  const fast = () => { set('pause', '0'); set('pauseMax', '0'); check('sheet', false); };
  const waitDone = async () => {
    for (let k = 0; k < 400; k++) {
      await new Promise((r) => setTimeout(r, 50));
      if ([...$('log').children].some((d) => d.textContent.includes('Finished.'))) return;
    }
    throw new Error('run never finished: ' + $('log').textContent);
  };
  return { dom, w, $, set, check, pickMode, pickImage, fast, waitDone, calls };
}

test('panel boots with six languages and the built-in prompt sets', async () => {
  const p = await openPanel();
  assert.equal(p.$('lang').options.length, 6);
  assert.ok([...p.$('presetSel').options].some((o) => o.value === 'b:Emotions (character sheet)'));
  assert.equal(p.$('start').disabled, true);           // no folder picked yet
  p.dom.window.close();
});

test('loading the Emotions set gives 12 prompts and no name clashes', async () => {
  const p = await openPanel();
  p.pickMode('image');
  p.$('presetSel').value = 'b:Emotions (character sheet)';
  p.$('presetLoad').click();
  assert.match(p.$('promptCount').textContent, /^12 prompt/);
  assert.equal(p.$('nameWarn').textContent, '');
  p.dom.window.close();
});

test('a pattern without {tag} is flagged and Start stays off', async () => {
  const p = await openPanel();
  p.pickMode('image'); p.pickImage('hero.png');
  p.set('prompt', 'a: one\nb: two');
  p.set('name1', '{base}');
  assert.notEqual(p.$('nameWarn').textContent, '');
  assert.equal(p.$('start').disabled, true);
  p.set('name1', '{base}_{tag}');
  assert.equal(p.$('start').disabled, false);
  p.dom.window.close();
});

test('one image x three prompts: three generations, each saved under its own name', async () => {
  const p = await openPanel();
  p.pickMode('image'); p.pickImage('hero.png'); p.fast();
  p.set('prompt', 'happy: big smile\nangry: furrowed brows\nsad: tears');
  p.set('limit', '3');
  p.$('start').click();
  await p.waitDone();
  assert.equal(p.calls.runs.length, 3);
  assert.ok(p.calls.runs.every((j) => j.b64 && j.name.startsWith('hero_src_')));
  assert.ok(p.calls.runs[0].prompt.startsWith('hero_happy: Keep the exact same character'));
  assert.ok(p.calls.runs[2].prompt.endsWith('Change only this: tears'));
  assert.deepEqual(p.calls.downloads, [
    'Bemor.Flow/hero_happy.png', 'Bemor.Flow/alt/hero_happy_b.png',
    'Bemor.Flow/hero_angry.png', 'Bemor.Flow/alt/hero_angry_b.png',
    'Bemor.Flow/hero_sad.png', 'Bemor.Flow/alt/hero_sad_b.png',
  ]);
  const rows = [...p.$('queue').children];
  assert.equal(rows.length, 3);
  assert.ok(rows.every((r) => r.classList.contains('done')));
  assert.equal(p.$('bar').style.width, '100%');
  p.dom.window.close();
});

test('text to image: prompts only, no upload', async () => {
  const p = await openPanel();
  p.pickMode('none'); p.fast();
  p.set('name2', '');
  p.set('prompt', 'cat: a cat on a skateboard\ndog: a dog in a hat');
  p.set('limit', '5');
  p.$('start').click();
  await p.waitDone();
  assert.deepEqual(p.calls.runs.map((j) => [j.b64, j.prompt, j.count]), [
    [null, 'cat: a cat on a skateboard', 1], [null, 'dog: a dog in a hat', 1]]);
  assert.deepEqual(p.calls.downloads, ['Bemor.Flow/cat.png', 'Bemor.Flow/dog.png']);
  p.dom.window.close();
});

test('Agent mode on in Flow stops the run before anything is generated', async () => {
  const p = await openPanel({ agent: true });
  p.pickMode('none'); p.fast();
  p.set('prompt', 'a: one\nb: two');
  p.set('limit', '2');
  p.$('start').click();
  await p.waitDone();
  assert.equal(p.calls.runs.length, 0);
  assert.match(p.$('log').textContent, /Agent mode is on/);
  assert.equal(p.calls.reloads, 1);
  p.dom.window.close();
});

test('switching to Japanese relabels the panel', async () => {
  const p = await openPanel();
  p.set('lang', 'ja', 'change');
  assert.equal(p.$('start').textContent, '発進');
  assert.equal(p.w.document.documentElement.lang, 'ja');
  p.dom.window.close();
});

test('sponsor slot: hidden with no link; labeled, opens in a new tab and can be hidden once a link is set', async () => {
  const p = await openPanel();
  const slot = p.w.document.querySelector('.sponsor-slot');
  const setting = p.w.document.querySelector('.sponsor-setting');
  assert.equal(slot.hidden, true);            // shipped build: LINK is empty
  assert.equal(setting.hidden, true);
  assert.equal(slot.textContent, '');

  assert.equal(p.w.BFSponsor.mount(p.w.document, 'https://uship.pxf.io/abc123'), true);
  assert.equal(slot.hidden, false);
  const a = slot.querySelector('a');
  assert.equal(a.href, 'https://uship.pxf.io/abc123');
  assert.equal(a.target, '_blank');
  assert.match(a.rel, /sponsored/);
  assert.match(slot.textContent, /Sponsored · uShip/);

  slot.querySelector('.sp-hide').click();     // the person hides it
  assert.equal(slot.hidden, true);
  assert.equal(p.w.localStorage.getItem('bf-hideSponsor'), '1');
  const box = setting.querySelector('input');
  assert.equal(setting.hidden, false);
  assert.equal(box.checked, false);
  box.checked = true; box.dispatchEvent(new p.w.Event('change'));
  assert.equal(slot.hidden, false);

  p.set('lang', 'ja', 'change');              // follows the panel language
  assert.match(slot.textContent, /スポンサー/);
  p.dom.window.close();
});

test('sponsor slot refuses a link that is not uShip', async () => {
  const p = await openPanel();
  assert.equal(p.w.BFSponsor.mount(p.w.document, 'https://example.com/'), false);
  assert.equal(p.w.document.querySelector('.sponsor-slot').hidden, true);
  p.dom.window.close();
});
