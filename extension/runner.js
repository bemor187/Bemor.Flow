// Bemor.Flow runner (side panel). Builds a queue of jobs (every source image × every prompt, or prompts
// alone for text to image), drives the Flow tab one job at a time and saves each result under a name
// pattern. Pure logic lives in lib.js, prompt sets in presets.js, panel languages in i18n.js.
const { buildJobs, parsePrompts, collisions, cooldownMs, sheetLayout, extFor } = BF;
const { PRESETS, LIKENESS } = BFPresets;
const t = BFi18n.t;

const DEFAULT_PROMPT =
  '{base}_edit: Edit this image. Keep the same subject, framing and background. Describe the change you want here.';
const DEFAULTS = { name1: '{base}_{tag}', name2: 'alt/{base}_{tag}_b' };
const FLOW_TABS = ['https://flow.google.com/project/*', 'https://labs.google/fx/*'];

const $ = (id) => document.getElementById(id);
let inDir = null, inCount = 0, imgFile = null, outDir = null, stopFlag = false, running = false;
let queue = [];
let blocked = false;

function load(key, def) { try { return localStorage.getItem(key) ?? def; } catch (e) { return def; } }
function keep(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* storage off */ } }
const mode = () => document.querySelector('input[name=mode]:checked').value;

// ---------- language ----------
BFi18n.setLang(load('bf-lang', navigator.language));
for (const [code, label] of Object.entries(BFi18n.LANGS)) $('lang').add(new Option(label, code));
$('lang').value = BFi18n.lang;
$('lang').onchange = () => { BFi18n.setLang($('lang').value); keep('bf-lang', BFi18n.lang); applyLang(); };
function applyLang() {
  BFi18n.apply(document);
  $('queue').dataset.empty = t('queueEmpty');
  $('presetName').placeholder = t('setName');
  if (inDir) $('inInfo').textContent = `${inDir.name} (${inCount})`;
  if (imgFile) $('imgInfo').textContent = imgFile.name;
  if (outDir) $('outInfo').textContent = outDir.name;
  fillPresets();
  for (const j of queue) paintRow(j);
  update();
}

// ---------- saved fields ----------
// gw-prompt is the key older versions used. v0.3 treated the whole box as one prompt, so join its lines once.
let saved = load('gw-prompt', DEFAULT_PROMPT);
if (load('bf-v04', '') !== '1') {
  if (/\n/.test(saved.trim())) saved = saved.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).join(' ');
  keep('gw-prompt', saved); keep('bf-v04', '1');
}
$('prompt').value = saved;
$('prompt').addEventListener('input', () => { keep('gw-prompt', $('prompt').value); update(); });
$('likenessText').value = load('bf-likeness', LIKENESS);
$('likenessText').addEventListener('input', () => keep('bf-likeness', $('likenessText').value));
for (const k of ['name1', 'name2']) {
  $(k).value = load('bf-' + k, DEFAULTS[k]);
  $(k).addEventListener('input', () => { keep('bf-' + k, $(k).value); update(); });
}
for (const k of ['likeness', 'nameFirst', 'serial', 'sheet', 'skip']) {
  const v = load('bf-' + k, null);
  if (v !== null) $(k).checked = v === '1';
  $(k).addEventListener('change', () => { keep('bf-' + k, $(k).checked ? '1' : '0'); update(); });
}
for (const k of ['pause', 'pauseMax', 'tmo', 'retries']) {
  const v = load('bf-' + k, null);
  if (v !== null) $(k).value = v;
  $(k).addEventListener('input', () => keep('bf-' + k, $(k).value));
}
const savedMode = load('bf-mode', 'folder');
const modeEl = document.querySelector(`input[name=mode][value="${savedMode}"]`);
if (modeEl) modeEl.checked = true;
document.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', () => { keep('bf-mode', mode()); update(); }));

// ---------- log ----------
function log(msg, cls) {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  d.textContent = new Date().toLocaleTimeString() + '  ' + msg;
  $('log').appendChild(d);
  $('log').scrollTop = $('log').scrollHeight;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
chrome.runtime.onMessage.addListener((m) => { if (m && m.cmd === 'progress') log('   ' + m.text); });

// ---------- sources ----------
$('pickIn').onclick = async () => {
  try {
    inDir = await showDirectoryPicker({ mode: 'read' });
    inCount = (await listSources()).length;
    $('inInfo').textContent = `${inDir.name} (${inCount})`; $('inInfo').classList.add('set');
  } catch (e) { /* cancelled */ }
  update();
};
$('pickImg').onclick = () => $('imgFile').click();
$('imgFile').onchange = () => {
  const f = $('imgFile').files[0];
  if (f) { imgFile = f; $('imgInfo').textContent = f.name; $('imgInfo').classList.add('set'); }
  update();
};
$('pickOut').onclick = async () => {
  try { outDir = await showDirectoryPicker({ mode: 'readwrite' }); $('outInfo').textContent = outDir.name; $('outInfo').classList.add('set'); } catch (e) { /* cancelled */ }
  update();
};
$('stop').onclick = () => { stopFlag = true; log('Stop requested; finishing the current job...'); };

async function renameMap() {
  try { return await (await fetch(chrome.runtime.getURL('renamemap.json'))).json(); } catch (e) { return {}; }
}
const stem = (name) => name.replace(/\.[^.]+$/, '');
async function listSources() {
  const map = await renameMap();
  const out = [];
  for await (const [name, handle] of inDir.entries()) {
    if (handle.kind !== 'file' || !/\.(jpe?g|png|webp)$/i.test(name)) continue;
    out.push({ srcName: name, base: stem(map[name] || name), handle });   // renamemap.json: source -> preferred name
  }
  out.sort((a, b) => a.base.localeCompare(b.base, undefined, { numeric: true }));
  return out;
}
async function sources() {
  if (mode() === 'folder') return inDir ? listSources() : [];
  if (mode() === 'image') {
    if (!imgFile) return [];
    const map = await renameMap();
    return [{ srcName: imgFile.name, base: stem(map[imgFile.name] || imgFile.name), file: imgFile }];
  }
  return [];
}
const sourceReady = () => (mode() === 'folder' ? !!inDir : mode() === 'image' ? !!imgFile : true);

function jobOpts(srcs) {
  return {
    sources: srcs,
    prompts: parsePrompts($('prompt').value),
    name1: $('name1').value, name2: $('name2').value,
    serial: $('serial').checked,
    likeness: $('likeness').checked ? $('likenessText').value : '',
    nameFirst: $('nameFirst').checked,
  };
}

// ---------- live preview, counts and name clashes ----------
function update() {
  $('folderPick').hidden = mode() !== 'folder';
  $('imagePick').hidden = mode() !== 'image';
  $('likenessText').hidden = !$('likeness').checked;
  const prompts = parsePrompts($('prompt').value);
  const s = mode() === 'folder' ? inCount : 1;
  $('promptCount').textContent = mode() === 'none'
    ? t('countNone', { p: prompts.length, j: prompts.length })
    : t('count', { p: prompts.length, s, j: prompts.length * s });
  // a two-image sample catches patterns that leave out {base}; the real prompts catch a missing {tag}
  const sample = mode() === 'none' ? [] : mode() === 'image' ? [{ base: 'my_photo' }] : [{ base: 'my_photo' }, { base: 'my_photo2' }];
  const jobs = prompts.length ? buildJobs(jobOpts(sample)) : [];
  $('namePreview').textContent = jobs.slice(0, 2)
    .map((j) => `${j.source ? j.source.base + '.png' : '“' + (j.tag || 'prompt') + '”'} → ${j.out1}.jpg${j.out2 ? '  +  ' + j.out2 + '.jpg' : ''}`)
    .join('\n') || '—';
  blocked = collisions(jobs).length > 0;
  $('nameWarn').textContent = blocked ? t('dupNames') : '';
  refresh();
}
function refresh() {
  const ok = sourceReady() && parsePrompts($('prompt').value).length > 0 && !blocked;
  $('start').disabled = !ok || running;
  $('stop').disabled = !running;
  $('retryFailed').disabled = running || !queue.some((j) => j.status === 'failed');
  for (const j of queue) if (j.el) j.el.querySelector('button').disabled = running;
}

// ---------- prompt sets (built-in + your own) ----------
function mySets() { try { return JSON.parse(load('bf-presets', '{}')) || {}; } catch (e) { return {}; } }
function fillPresets() {
  const sel = $('presetSel'), cur = sel.value;
  sel.textContent = '';
  sel.add(new Option(t('presetPick'), ''));
  const g1 = document.createElement('optgroup'); g1.label = t('builtIn');
  for (const name of Object.keys(PRESETS)) g1.appendChild(new Option(name, 'b:' + name));
  sel.appendChild(g1);
  const mine = mySets();
  if (Object.keys(mine).length) {
    const g2 = document.createElement('optgroup'); g2.label = t('mine');
    for (const name of Object.keys(mine).sort()) g2.appendChild(new Option(name, 'u:' + name));
    sel.appendChild(g2);
  }
  sel.value = [...sel.options].some((o) => o.value === cur) ? cur : '';
}
// a small name box sits next to the buttons, so no browser dialogs are needed in the side panel
const nameBox = document.createElement('input');
nameBox.type = 'text'; nameBox.id = 'presetName'; nameBox.style.flex = '1 1 100%';
$('presetSel').after(nameBox);
$('presetLoad').onclick = () => {
  const v = $('presetSel').value;
  if (!v) return;
  const text = v.startsWith('b:') ? PRESETS[v.slice(2)] : mySets()[v.slice(2)];
  if (text == null) return;
  $('prompt').value = text; keep('gw-prompt', text);
  log(`Loaded prompt set "${v.slice(2)}" (${parsePrompts(text).length} prompts).`);
  update();
};
$('presetSave').onclick = () => {
  const name = nameBox.value.trim();
  if (!name) { nameBox.focus(); return; }
  const mine = mySets(); mine[name] = $('prompt').value;
  keep('bf-presets', JSON.stringify(mine));
  nameBox.value = ''; fillPresets(); $('presetSel').value = 'u:' + name;
  log(`Saved prompt set "${name}".`);
};
let delArmed = null;
$('presetDel').onclick = () => {
  const v = $('presetSel').value;
  if (!v.startsWith('u:')) return;                      // built-in sets can't be deleted
  if (delArmed !== v) {                                 // a second click within 3 s deletes
    delArmed = v; $('presetDel').textContent = t('sure');
    setTimeout(() => { delArmed = null; $('presetDel').textContent = t('del'); }, 3000);
    return;
  }
  const mine = mySets(); delete mine[v.slice(2)];
  keep('bf-presets', JSON.stringify(mine));
  delArmed = null; $('presetDel').textContent = t('del'); fillPresets();
  log(`Deleted prompt set "${v.slice(2)}".`);
};
function downloadText(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('presetExport').onclick = () => downloadText('bemor-flow-prompt-sets.json', JSON.stringify(mySets(), null, 2), 'application/json');
$('presetImport').onclick = () => $('presetFile').click();
$('presetFile').onchange = async () => {
  const f = $('presetFile').files[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    const mine = mySets(); let n = 0;
    for (const [k, v] of Object.entries(data)) if (typeof v === 'string') { mine[k] = v; n++; }
    keep('bf-presets', JSON.stringify(mine)); fillPresets();
    log(`Imported ${n} prompt set(s).`, 'ok');
  } catch (e) { log('Import failed: ' + e.message, 'err'); }
  $('presetFile').value = '';
};

// ---------- saving ----------
const resolvePath = async (dir, path, create) => {
  const parts = path.split('/').filter(Boolean);
  const file = parts.pop();
  for (const p of parts) dir = await dir.getDirectoryHandle(p, { create });
  return [dir, file];
};
async function readExisting(stemPath) {
  if (!outDir) return null;
  try {
    const [d, s] = await resolvePath(outDir, stemPath, false);
    for (const ext of ['.jpg', '.png', '.webp', '.jpeg']) {
      try { return await (await d.getFileHandle(s + ext)).getFile(); } catch (e) { /* try next */ }
    }
  } catch (e) { /* folder missing */ }
  return null;
}
function b64Blob(b64, type) {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: type || 'image/jpeg' });
}
// To the picked folder, or Chrome's Downloads/Bemor.Flow when no folder was picked.
async function save(path, blob) {
  if (outDir) {
    const [d, name] = await resolvePath(outDir, path, true);
    const w = await (await d.getFileHandle(name, { create: true })).createWritable();
    await w.write(blob); await w.close();
    return;
  }
  const url = URL.createObjectURL(blob);
  try {
    await chrome.downloads.download({ url, filename: 'Bemor.Flow/' + path, conflictAction: 'overwrite', saveAs: false });
  } finally { setTimeout(() => URL.revokeObjectURL(url), 60000); }
}
function fileB64(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(file); });
}

// ---------- Flow tab ----------
async function flowTab() {
  const tabs = (await chrome.tabs.query({ url: FLOW_TABS })).filter((tb) => /\/project\//.test(tb.url || ''));
  return tabs.find((tb) => tb.active) || tabs[0];
}
async function waitReady(tabId, timeout = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { const r = await chrome.tabs.sendMessage(tabId, { cmd: 'ping' }); if (r && r.ready) return r; } catch (e) { /* not loaded yet */ }
    await sleep(1000);
  }
  throw new Error('Flow page did not become ready');
}

// ---------- queue view ----------
function paintRow(j) {
  if (!j.el) return;
  j.el.className = 'qrow ' + j.status;
  j.el.querySelector('.st').textContent = t('st_' + j.status) + (j.note ? ' · ' + j.note : '');
  const btn = j.el.querySelector('button');
  btn.textContent = t('redo');
  btn.hidden = !(j.status === 'done' || j.status === 'failed' || j.status === 'skipped');
  if (j.thumb) {
    const old = j.el.firstChild;
    if (old.tagName !== 'IMG' || old.src !== j.thumb) { const im = new Image(); im.src = j.thumb; im.alt = ''; old.replaceWith(im); }
  }
}
function renderQueue(jobs) {
  for (const j of queue) if (j.thumb) URL.revokeObjectURL(j.thumb);
  queue = jobs;
  $('queue').textContent = '';
  for (const j of jobs) {
    const row = document.createElement('div');
    row.innerHTML = '<span class="ph"></span><div><div class="nm"></div><div class="st"></div></div><button></button>';
    row.querySelector('.nm').textContent = j.out1;
    row.querySelector('.nm').title = j.prompt;
    row.querySelector('button').onclick = () => { if (!running) runJobs([j]); };
    j.el = row; paintRow(j);
    $('queue').appendChild(row);
  }
  refresh();
}
function setStatus(j, status, note) {
  j.status = status; j.note = note || '';
  paintRow(j); refresh();
}
function setProgress(done, total) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  $('bar').style.width = pct + '%';
  $('progress').setAttribute('aria-valuenow', pct);
}

// ---------- contact sheet ----------
// One labelled grid per source (or one for a text-to-image run), saved next to the image 1 results.
async function buildSheet(group) {
  const items = [];
  for (const j of group) {
    const blob = j.blob1 || (await readExisting(j.out1));
    if (blob) items.push({ tag: j.tag || j.out1, bmp: await createImageBitmap(blob) });
  }
  if (items.length < 2) return;
  const cellW = 384, cellH = Math.round(cellW * items[0].bmp.height / items[0].bmp.width);
  const L = sheetLayout(items.length, cellW, cellH);
  const cv = document.createElement('canvas');
  cv.width = L.width; cv.height = L.height;
  const g = cv.getContext('2d');
  g.fillStyle = '#17181c'; g.fillRect(0, 0, L.width, L.height);
  const src = group[0].source;
  g.fillStyle = '#f5c518'; g.font = 'bold 28px sans-serif';
  g.fillText((src ? src.base : 'Prompts') + '  ·  Bemor.Flow', 16, 42);
  g.font = '18px sans-serif'; g.fillStyle = '#f2efe6'; g.textAlign = 'center';
  items.forEach((it, k) => {
    const c = L.cells[k];
    // fit each result into its cell without stretching
    const s = Math.min(c.w / it.bmp.width, c.h / it.bmp.height);
    const w = it.bmp.width * s, h = it.bmp.height * s;
    g.drawImage(it.bmp, c.x + (c.w - w) / 2, c.y + (c.h - h) / 2, w, h);
    g.fillText(it.tag, c.x + c.w / 2, c.labelY, c.w);
  });
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  const dir = group[0].out1.includes('/') ? group[0].out1.replace(/\/[^/]*$/, '/') : '';
  const path = dir + (src ? src.base : 'prompts') + '_sheet.png';
  await save(path, blob);
  log(`Contact sheet saved: ${path} (${items.length} images)`, 'ok');
}

// ---------- the run ----------
async function runJobs(jobs) {
  running = true; stopFlag = false; refresh();
  let done = 0, failed = 0, n = 0;
  setProgress(0, jobs.length);
  try {
    const tab = await flowTab();
    if (!tab) throw new Error('Open your Flow project (flow.google.com/project/... or labs.google/fx/.../flow/project/...) in a tab first.');
    for (const [k, job] of jobs.entries()) {
      if (stopFlag) break;
      $('status').textContent = `${k + 1}/${jobs.length}  ${job.out1}`;
      setStatus(job, 'generating');
      const tries = 1 + Math.max(0, parseInt($('retries').value, 10) || 0);
      for (let attempt = 1; attempt <= tries; attempt++) {
        try {
          log(`${job.out1}: preparing...${attempt > 1 ? ` (retry ${attempt - 1} of ${tries - 1})` : ''}`);
          await chrome.tabs.reload(tab.id);          // fresh prompt box: no leftover ingredient
          await sleep(2500);
          const ping = await waitReady(tab.id);
          if (ping.agent) { stopFlag = true; throw Object.assign(new Error('Agent mode is on in Flow. Turn it off, then start again.'), { fatal: true }); }
          const file = job.source ? (job.source.handle ? await job.source.handle.getFile() : job.source.file) : null;
          const res = await chrome.tabs.sendMessage(tab.id, {
            cmd: 'run',
            job: {
              // unique per run: an older upload with the same name would otherwise be picked instead of the new one
              name: file ? job.source.base + '_src_' + Date.now().toString(36) + '.jpg' : '',
              mime: file ? file.type || 'image/jpeg' : '',
              b64: file ? await fileB64(file) : null,
              prompt: job.prompt,
              count: job.count,
              timeout: (parseInt($('tmo').value, 10) || 240) * 1000,
            },
          });
          if (!res || !res.ok) throw new Error(res ? res.error : 'no answer from the Flow tab');
          const b1 = b64Blob(res.images[0].b64, res.images[0].type);
          const n1 = job.out1 + extFor(res.images[0].type);
          await save(n1, b1);
          job.blob1 = b1;
          if (job.thumb) URL.revokeObjectURL(job.thumb);
          job.thumb = URL.createObjectURL(b1);
          let n2 = '';
          if (job.out2 && res.images[1]) {
            n2 = job.out2 + extFor(res.images[1].type);
            await save(n2, b64Blob(res.images[1].b64, res.images[1].type));
          }
          done++;
          setStatus(job, 'done');
          log(`${job.out1}: saved ${n1}${n2 ? ' + ' + n2 : ''}`, 'ok');
          break;
        } catch (e) {
          const last = attempt >= tries || stopFlag || e.fatal;
          log(`${job.out1}: ${last ? 'FAILED' : 'failed, will retry'} - ${e.message}`, 'err');
          if (last) { failed++; setStatus(job, 'failed', e.fatal ? 'Agent mode' : ''); break; }
          await sleep(5000);                         // let Flow settle before the retry
        }
      }
      setProgress(++n, jobs.length);
      if (k < jobs.length - 1 && !stopFlag) {
        const ms = cooldownMs($('pause').value, $('pauseMax').value);
        log(`   cooldown ${(ms / 1000).toFixed(1)}s`);
        await sleep(ms);
      }
    }
    // contact sheets: group the queue by source; a source with 2+ prompts and a new result gets a sheet
    if ($('sheet').checked && !stopFlag) {
      const groups = new Map();
      for (const j of queue) {
        const key = j.source ? j.source.srcName : '';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(j);
      }
      for (const g of groups.values()) {
        if (g.length < 2 || !g.some((j) => jobs.includes(j) && j.status === 'done')) continue;
        try { await buildSheet(g); } catch (e) { log('Contact sheet failed: ' + e.message, 'err'); }
      }
    }
  } catch (e) {
    log('Error: ' + e.message, 'err');
  }
  log(`Finished. ${done} saved, ${failed} failed.`, failed ? 'err' : 'ok');
  if (failed) log('Press "Retry failed" in the queue to run only the failures again.', 'err');
  $('status').textContent = '';
  running = false; refresh();
}

$('start').onclick = async () => {
  try {
    if (!$('name1').value.trim()) throw new Error('Give image 1 a name pattern, e.g. {base}_{tag}');
    let jobs = buildJobs(jobOpts(await sources()));
    const only = $('only').value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (only.length) jobs = jobs.filter((j) => only.some((o) => ((j.source ? j.source.base : '') + ' ' + j.tag).toLowerCase().includes(o)));
    const clash = collisions(jobs);
    if (clash.length) throw new Error('Two jobs would save to ' + clash[0] + '. Add {tag} or {i} to the name pattern.');
    for (const j of jobs) j.status = 'pending';
    if ($('skip').checked) {
      if (!outDir) log('No output folder picked, so "skip existing" cannot check Downloads; every job runs.');
      else for (const j of jobs) if (await readExisting(j.out1)) j.status = 'skipped';
    }
    const limit = Math.max(1, parseInt($('limit').value, 10) || 1);
    const todo = jobs.filter((j) => j.status === 'pending').slice(0, limit);
    const shown = jobs.filter((j) => j.status === 'skipped' || todo.includes(j));
    log(`Mode: ${mode()}. ${jobs.length} job(s) planned, ${jobs.filter((j) => j.status === 'skipped').length} already done, ${todo.length} to run now.`);
    renderQueue(shown);
    if (todo.length) await runJobs(todo);
  } catch (e) {
    log('Error: ' + e.message, 'err');
  }
};
$('retryFailed').onclick = () => { if (!running) runJobs(queue.filter((j) => j.status === 'failed')); };

// ---------- log tools: download / copy / clear, for bug reports ----------
function logText() {
  const m = chrome.runtime.getManifest();
  const head = [
    `${m.name} ${m.version} log`,
    `Saved: ${new Date().toString()}`,
    `Browser: ${navigator.userAgent}`,
    `Mode: ${mode()} lang=${BFi18n.lang}`,
    `Settings: jobs=${$('limit').value} cooldown=${$('pause').value}-${$('pauseMax').value}s giveUp=${$('tmo').value}s retries=${$('retries').value} skip=${$('skip').checked} sheet=${$('sheet').checked}`,
    `Naming: image1="${$('name1').value}" image2="${$('name2').value}" serial=${$('serial').checked} nameFirst=${$('nameFirst').checked} only="${$('only').value}"`,
    `Likeness: ${$('likeness').checked ? $('likenessText').value : 'off'}`,
    `Prompts:\n${$('prompt').value}`,
    '-'.repeat(60),
  ];
  return head.concat([...$('log').children].map((d) => d.textContent)).join('\n') + '\n';
}
$('dlLog').onclick = () => {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  downloadText(`bemor-flow-log-${stamp}.txt`, logText(), 'text/plain');
};
$('copyLog').onclick = async () => {
  try { await navigator.clipboard.writeText(logText()); $('copyLog').textContent = 'Copied!'; }
  catch (e) { $('copyLog').textContent = 'Copy failed'; }
  setTimeout(() => { $('copyLog').textContent = t('copyLog'); }, 1500);
};
$('clearLog').onclick = () => { if (!running) $('log').textContent = ''; };

applyLang();
