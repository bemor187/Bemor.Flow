// Bemor.Flow content script. Drives the Flow project page: upload the source image, attach it as an
// ingredient, type the prompt, generate, and hand back the new images. Selectors are accessible labels,
// which are the most stable thing on the page.
(() => {
  if (window.__gwFlow) return;
  window.__gwFlow = true;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function waitFor(what, fn, timeout = 30000, step = 200) {
    const t = Date.now();
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() - t > timeout) throw new Error('Timed out waiting for ' + what);
      await sleep(step);
    }
  }
  const btn = (label) =>
    [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || '') === label);
  const btnHas = (label) =>
    [...document.querySelectorAll('button')].find((b) =>
      (b.getAttribute('aria-label') || '').toLowerCase().includes(label.toLowerCase()));
  const byText = (txt) => [...document.querySelectorAll('button')].find((b) => (b.innerText || '').includes(txt));
  const exactText = (txt) => [...document.querySelectorAll('button')].find((b) => (b.innerText || '').trim() === txt);
  // Picker row for an uploaded file. Flow may show the name with or without its extension, or cut it short.
  const rowFor = (name) => {
    const stem = name.replace(/\.[^.]+$/, '');
    return [...document.querySelectorAll('button')].find((b) => {
      const t = b.innerText || '';
      if (!/\bImage\b/.test(t)) return false;
      const first = t.split('\n')[0].trim().replace(/…$/, '').replace(/\.\.\.$/, '');
      return first === name || first === stem || (first.length >= 12 && stem.startsWith(first));
    });
  };
  const CLICKABLE = 'button, [role="button"], [role="option"], [role="gridcell"], [role="listitem"], [tabindex]';
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 16 && r.height > 16; };
  // Find the just-uploaded file in Flow's picker: 1) by its file name anywhere in a clickable element,
  // 2) otherwise by a thumbnail that was not on the page before the upload.
  function findUpload(name, seenSrc) {
    const row = rowFor(name);
    if (row) return { el: row, how: 'name' };
    const stem = name.replace(/\.[^.]+$/, '');
    const byText = [...document.querySelectorAll(CLICKABLE)].find((el) =>
      visible(el) && ((el.innerText || '').includes(stem) || (el.getAttribute('aria-label') || '').includes(stem)));
    if (byText) return { el: byText, how: 'label' };
    const tileSet = new Set(tiles());
    const img = [...document.querySelectorAll('img')].find((i) => {
      const src = i.currentSrc || i.src;
      return src && !seenSrc.has(src) && !tileSet.has(i) && i.complete && i.naturalWidth > 0 && visible(i);
    });
    if (img) return { el: img.closest(CLICKABLE) || img, how: 'new thumbnail' };
    return null;
  }
  // What the picker looks like, for the log when the upload can't be found or attached.
  function pickerReport(seenSrc) {
    const items = [...document.querySelectorAll(CLICKABLE)].filter((el) => visible(el) && el.querySelector('img'));
    const desc = items.slice(0, 6).map((el) => {
      const t = (el.getAttribute('aria-label') || (el.innerText || '').replace(/\s+/g, ' ')).trim().slice(0, 40);
      return `<${el.tagName.toLowerCase()}${el.getAttribute('role') ? ' role=' + el.getAttribute('role') : ''}> "${t}"`;
    });
    const newImgs = [...document.querySelectorAll('img')].filter((i) => !seenSrc.has(i.currentSrc || i.src)).length;
    return `Picker items with pictures: ${items.length} [${desc.join(', ')}]; new pictures since upload: ${newImgs}; ` +
      `Add-to-prompt button: ${exactText('Add to prompt') ? 'yes' : 'no'}; window width: ${innerWidth}px`;
  }
  const uploadBtn = () => btn('Upload media') || byText('Upload media');
  // narrow windows show a full-screen picker, wide ones a popover; both have the same pieces
  function closePicker() {
    const c = btn('Close');
    if (c) c.click();
    else { const t = btn('Add ingredients to the prompt box'); if (t && uploadBtn()) t.click(); }
  }
  const promptBox = () => document.querySelector('[role=textbox][aria-label="What do you want to create?"]');
  const tiles = () => [...document.querySelectorAll('img[alt^="Tile displaying"]')];

  // Flow's Agent mode takes over the prompt box, so a batch must not run while it is on. Flow's markup for it
  // isn't documented: look for a pressed/checked/selected control whose label or text says "Agent".
  function agentModeOn() {
    const els = document.querySelectorAll('[aria-pressed="true"], [aria-checked="true"], [aria-selected="true"]');
    for (const el of els) {
      const txt = ((el.getAttribute('aria-label') || '') + ' ' + (el.innerText || el.textContent || '')).trim();
      if (txt.length < 60 && /\bagent\b/i.test(txt)) return true;
    }
    return false;
  }
  window.__bfAgentModeOn = agentModeOn;   // for tests

  function toB64(blob) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(',')[1]);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  function onceMessage(type, timeout) {
    return new Promise((res, rej) => {
      const t = setTimeout(() => { window.removeEventListener('message', h); rej(new Error('Timed out: ' + type)); }, timeout);
      function h(e) {
        if (e.source === window && e.data && e.data.type === type) {
          clearTimeout(t); window.removeEventListener('message', h); res(e.data);
        }
      }
      window.addEventListener('message', h);
    });
  }

  async function trustedClick(el) {
    const r = el.getBoundingClientRect();
    const res = await chrome.runtime.sendMessage({ cmd: 'trusted-click', x: r.left + r.width / 2, y: r.top + r.height / 2 });
    if (!res || !res.ok) throw new Error('Trusted click failed: ' + (res && res.error));
  }

  async function setPrompt(text) {
    const box = promptBox();
    box.focus();
    document.execCommand('selectAll', false);
    document.execCommand('insertText', false, text);
    await sleep(300);
    if (!box.innerText.trim().startsWith(text.slice(0, 20))) {
      throw new Error('Could not type the prompt into Flow');
    }
  }

  const step = (t) => { try { chrome.runtime.sendMessage({ cmd: 'progress', text: t }); } catch (e) { /* runner closed */ } };

  async function run(job) {
    await waitFor('prompt box', promptBox, 30000);
    step('page ready');
    if (job.b64) await attachImage(job);
    else step('no source image: text to image');
    await setPrompt(job.prompt);
    step('prompt typed');
    return generate(job);
  }

  // Upload the source image through Flow's own button and attach it to the prompt as an ingredient.
  async function attachImage(job) {
    // 1. upload the reference image
    const pend = onceMessage('gw-pending-ok', 5000);
    window.postMessage({ type: 'gw-pending', name: job.name, mime: job.mime, b64: job.b64 }, '*');
    await pend;
    step('file handed to the page');
    await chrome.runtime.sendMessage({ cmd: 'focus-tab' });   // a background tab renders slowly
    await sleep(2500);                                         // let Flow finish wiring its buttons
    const openPicker = async () => {
      let up = uploadBtn();
      for (let tries = 0; tries < 6 && !up; tries++) {
        const add = btn('Add ingredients to the prompt box');
        if (!add) { await sleep(1000); continue; }
        add.click();
        for (let i = 0; i < 12 && !up; i++) { await sleep(250); up = uploadBtn(); }
        if (!up) { closePicker(); await sleep(800); }
      }
      if (!up) {
        const labels = [...document.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') || (b.innerText || '').split('\n')[0]).filter(Boolean).join(' | ');
        throw new Error('Upload media button never appeared. Buttons on the page: ' + labels.slice(-300));
      }
      return up;
    };
    const up = await openPicker();
    step('picker opened');
    // Remember every picture already on the page, so the new upload can be spotted even if Flow
    // does not show its file name.
    const seenSrc = new Set([...document.querySelectorAll('img')].map((i) => i.currentSrc || i.src));
    const uploaded = onceMessage('gw-uploaded', 10000);
    up.click();
    await uploaded;
    step('uploaded; waiting for it in the picker');
    const found = () => findUpload(job.name, seenSrc);
    try {
      await waitFor('uploaded asset ' + job.name, found, 60000);
    } catch (e) {
      throw new Error('Upload never showed up in the picker. ' + pickerReport(seenSrc));
    }
    step('found upload in picker (' + found().how + ')');
    // Attach it. Narrow layout: one click on the row. Wide layout: click the row, then "Add to prompt".
    // A freshly uploaded row can ignore clicks, so if nothing attaches, close and reopen the picker and retry.
    for (let tries = 0; tries < 4 && !btn('Ingredient'); tries++) {
      await sleep(1500);
      let f = found();
      if (!f) { await openPicker(); f = await waitFor('uploaded asset ' + job.name, found, 15000).catch(() => null); }
      if (!f) continue;
      const r = f.el;
      await sleep(600);
      r.scrollIntoView({ block: 'center' });
      await sleep(300);
      // first try a normal click; if Flow ignored it, send a real (trusted) click like Generate needs
      if (tries === 0) r.click(); else await trustedClick(r);
      step('clicked uploaded row (try ' + (tries + 1) + ')');
      await sleep(1200);
      const addTo = exactText('Add to prompt');
      if (addTo) { if (tries === 0) addTo.click(); else await trustedClick(addTo); }
      await sleep(2000);
      if (!btn('Ingredient')) { closePicker(); await sleep(1200); }
    }
    try {
      await waitFor('ingredient chip', () => btn('Ingredient'), 10000);
    } catch (e) {
      throw new Error('Clicked the upload but it never attached. ' + pickerReport(seenSrc));
    }
    step('attached as ingredient');
    if (uploadBtn()) { closePicker(); await sleep(800); }
  }

  // Click Generate and collect the new images.
  async function generate(job) {
    // 4. generate and wait for new tiles
    const before = new Set(tiles().map((i) => i.src));
    const go = await waitFor('Start generation', () => { const b = btn('Start generation'); return b && !b.disabled ? b : null; }, 10000);
    await trustedClick(go);
    step('generate clicked; waiting for images');
    const want = job.count || 2;
    const t0 = Date.now();
    let fresh = [];
    for (;;) {
      fresh = tiles().filter((i) => !before.has(i.src) && i.naturalWidth > 200);
      if (fresh.length >= want) break;
      if (Date.now() - t0 > job.timeout) {
        if (fresh.length) break;
        throw new Error('Generation timed out (no image appeared)');
      }
      await sleep(1000);
    }
    await sleep(1500);
    fresh = tiles().filter((i) => !before.has(i.src) && i.naturalWidth > 200);
    const out = [];
    for (const img of fresh.slice(0, want)) {
      const blob = await (await fetch(img.src)).blob();
      out.push({ type: blob.type || 'image/jpeg', b64: await toB64(blob) });
    }
    return out;
  }

  // One job at a time on this page, whoever asks (the side panel, the background agent API or the page API).
  let busy = false;
  async function runGuarded(job) {
    if (busy) throw new Error('The Flow tab is busy with another job.');
    busy = true;
    try { return await run(job); } finally { busy = false; }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, send) => {
    if (msg.cmd === 'ping') {
      send({ ready: !!promptBox(), url: location.href, agent: agentModeOn(), busy });
      return;
    }
    if (msg.cmd === 'run') {
      runGuarded(msg.job).then((images) => send({ ok: true, images }), (e) => send({ ok: false, error: String(e.message || e) }));
      return true; // async
    }
  });

  // Page API: window.bemorFlow (made by inject.js in the page) posts 'bf-api-call' messages here.
  // Off unless "Let agents use the page API" is ticked in the panel. Runs in place: the page is not reloaded,
  // so the caller should reload between jobs if a previous ingredient could still be attached.
  async function pageApiEnabled() {
    try { return !!(await chrome.storage.local.get('bfAgentPage')).bfAgentPage; } catch (e) { return false; }
  }
  async function pageCall(method, params) {
    if (method === 'status') {
      return { version: chrome.runtime.getManifest().version, api: self.BF.AGENT_API_VERSION,
        ready: !!promptBox(), agentMode: agentModeOn(), busy };
    }
    if (method !== 'run') throw new Error('unknown method ' + method);
    const job = self.BF.validateAgentJob(params);
    if (job.save) throw new Error('job.save is not available from the page API; save the returned images yourself');
    if (agentModeOn()) throw new Error('Agent mode is on in Flow. Turn it off first.');
    const images = await runGuarded({
      name: job.image ? job.image.base + '_src_' + Date.now().toString(36) + '.jpg' : '',
      mime: job.image ? job.image.mime : '',
      b64: job.image ? job.image.b64 : null,
      prompt: job.prompt, count: job.count, timeout: job.timeoutSec * 1000,
    });
    return { ok: true, images };
  }
  window.addEventListener('message', async (e) => {
    const d = e.data;
    if (e.source !== window || !d || d.type !== 'bf-api-call' || d.id == null) return;
    const reply = (body) => window.postMessage(Object.assign({ type: 'bf-api-result', id: d.id }, body), '*');
    if (!(await pageApiEnabled())) {
      reply({ error: 'The Bemor.Flow page API is off. Tick "Let agents use the page API" in the Bemor.Flow panel.' });
      return;
    }
    try { reply({ result: await pageCall(d.method, d.params) }); }
    catch (err) { reply({ error: String(err && err.message || err) }); }
  });
  window.__bfPageCall = pageCall;   // for tests
})();
