// Bemor.Flow pure logic: naming, prompt lists, building the job queue, cooldowns and contact-sheet layout.
// No browser APIs here, so the same file runs in the side panel and under `node --test`.
(function (root) {
  'use strict';

  const pad = (n, w) => String(n).padStart(w, '0');
  const today = (d = new Date()) =>
    d.getFullYear() + pad(d.getMonth() + 1, 2) + pad(d.getDate(), 2);

  // One folder or file name: no characters Windows refuses, no doubled or dangling separators.
  function cleanSegment(s) {
    return String(s)
      .replace(/[<>:"\\|?*\u0000-\u001f]/g, '')
      .replace(/\s+/g, ' ')
      .replace(/_{2,}/g, '_')
      .replace(/^[\s_.-]+|[\s_.-]+$/g, '');
  }

  // Tokens: {base} source name, {tag} prompt tag, {i} position in the run, {n} prompt number,
  // {date} YYYYMMDD. "/" makes a subfolder. Empty tokens leave no stray "_" behind.
  function applyName(pattern, v) {
    const w = v.width || 2;
    const out = String(pattern || '').trim()
      .split('{base}').join(v.base || '')
      .split('{tag}').join(v.tag || '')
      .split('{i}').join(pad(v.i || 1, w))
      .split('{n}').join(pad(v.n || 1, 2))
      .split('{date}').join(v.date || today())
      .replace(/\\/g, '/');
    return out.split('/').map(cleanSegment).filter(Boolean).join('/');
  }

  const TAG_RE = /^([^\s:]{1,60}):\s*(.*)$/;

  // One prompt per line. Blank lines and lines starting with # are ignored.
  // A first word ending in ":" is the prompt's tag, e.g. "angry: furrowed brows..." or "{base}_studio: ...".
  function parsePrompts(text) {
    const out = [];
    for (const raw of String(text || '').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const m = line.match(TAG_RE);
      let tag = '', body = line;
      if (m && m[2]) {
        tag = cleanSegment(m[1].replace(/\{(base|tag|i|n|date)\}/g, ''));
        body = m[2].trim();
      }
      out.push({ tag, body });
    }
    // With several prompts every result needs its own name: number the untagged ones, dedupe the rest.
    if (out.length > 1) {
      const seen = {};
      out.forEach((p, k) => {
        if (!p.tag) p.tag = 'p' + pad(k + 1, 2);
        const key = p.tag.toLowerCase();
        seen[key] = (seen[key] || 0) + 1;
        if (seen[key] > 1) p.tag += '_' + seen[key];
      });
    }
    return out;
  }

  const lastSegment = (path) => path.split('/').pop();
  function withSerial(path, serial) {
    const parts = path.split('/');
    parts[parts.length - 1] = serial + '_' + parts[parts.length - 1];
    return parts.join('/');
  }

  // Every source image (or none, for text to image) times every prompt.
  // opts: { sources: [{base, ...}] | [], prompts: [{tag, body}], name1, name2, serial, likeness, nameFirst, date }
  function buildJobs(opts) {
    const sources = opts.sources && opts.sources.length ? opts.sources : [null];
    const prompts = opts.prompts || [];
    const total = sources.length * prompts.length;
    const width = Math.max(2, String(total).length);
    const date = opts.date || today();
    const jobs = [];
    let i = 0;
    for (const src of sources) {
      prompts.forEach((p, k) => {
        i++;
        const v = { base: src ? src.base : '', tag: p.tag, i, n: k + 1, date, width };
        let out1 = applyName(opts.name1 || '{base}_{tag}', v);
        if (!out1) out1 = p.tag || (src && src.base) || 'image_' + pad(i, width);
        let out2 = opts.name2 && opts.name2.trim() ? applyName(opts.name2, v) : '';
        if (opts.serial) {
          out1 = withSerial(out1, pad(i, width));
          if (out2) out2 = withSerial(out2, pad(i, width));
        }
        const body = p.body.split('{base}').join(v.base).split('{tag}').join(p.tag);
        const lock = src && opts.likeness && opts.likeness.trim() ? opts.likeness.trim() + ' ' : '';
        const prompt = (opts.nameFirst === false ? '' : lastSegment(out1) + ': ') + lock + body;
        jobs.push({ id: i, source: src, tag: p.tag, n: k + 1, out1, out2, prompt, count: out2 ? 2 : 1 });
      });
    }
    return jobs;
  }

  // Output paths that two jobs would both write (case-insensitive, as on Windows).
  function collisions(jobs) {
    const seen = new Map(), dup = new Set();
    for (const j of jobs) {
      for (const p of [j.out1, j.out2].filter(Boolean)) {
        const k = p.toLowerCase();
        if (seen.has(k)) dup.add(p); else seen.set(k, true);
      }
    }
    return [...dup];
  }

  // Random pause between min and max seconds (zapi-style jitter, so Flow doesn't see a fixed rhythm).
  function cooldownMs(minS, maxS, rand = Math.random) {
    const lo = Math.max(0, Number(minS) || 0);
    const hi = Math.max(lo, Number(maxS) || 0);
    return Math.round((lo + (hi - lo) * rand()) * 1000);
  }

  // Grid for a contact sheet: as square as possible, labels under each cell.
  function sheetLayout(count, cellW, cellH, opts = {}) {
    const gap = opts.gap ?? 16, label = opts.label ?? 40, header = opts.header ?? 64;
    const cols = Math.max(1, Math.ceil(Math.sqrt(count)));
    const rows = Math.max(1, Math.ceil(count / cols));
    const cells = [];
    for (let k = 0; k < count; k++) {
      const c = k % cols, r = Math.floor(k / cols);
      cells.push({ x: gap + c * (cellW + gap), y: header + gap + r * (cellH + label + gap), w: cellW, h: cellH, labelY: 0 });
      cells[k].labelY = cells[k].y + cellH + label * 0.7;
    }
    return { cols, rows, width: gap + cols * (cellW + gap), height: header + gap + rows * (cellH + label + gap), cells };
  }

  const extFor = (type) => (/png/i.test(type) ? '.png' : /webp/i.test(type) ? '.webp' : '.jpg');

  // ---------- agent API ----------
  const AGENT_API_VERSION = 1;
  const IMAGE_TYPES = /^image\/(jpeg|png|webp)$/;
  const MAX_IMAGE_B64 = 20 * 1024 * 1024;   // ~15 MB of image data
  const MAX_PROMPT = 8000;

  // A relative save path: "/" for folders, no "..", no drive letters, nothing Windows refuses. '' when unusable.
  function safeRelPath(p) {
    const parts = String(p || '').replace(/\\/g, '/').split('/');
    if (parts.some((x) => x.trim() === '..')) return '';
    return parts.map(cleanSegment).filter(Boolean).join('/');
  }

  // Checks one job sent by an agent (page API, background API or bridge) and returns the job the runner uses.
  // job: { prompt, image?: { b64, mime?, name? }, count?: 1|2, timeoutSec?, save?: 'folder/name' (no extension) }
  // Throws an Error whose message says what to fix.
  function validateAgentJob(job) {
    if (!job || typeof job !== 'object') throw new Error('job must be an object');
    const prompt = typeof job.prompt === 'string' ? job.prompt.trim() : '';
    if (!prompt) throw new Error('job.prompt is required');
    if (prompt.length > MAX_PROMPT) throw new Error('job.prompt is longer than ' + MAX_PROMPT + ' characters');
    const count = job.count == null ? 1 : Number(job.count);
    if (count !== 1 && count !== 2) throw new Error('job.count must be 1 or 2');
    const timeoutSec = job.timeoutSec == null ? 240 : Number(job.timeoutSec);
    if (!(timeoutSec >= 30 && timeoutSec <= 900)) throw new Error('job.timeoutSec must be between 30 and 900');
    let image = null;
    if (job.image != null) {
      const im = job.image;
      if (typeof im !== 'object' || typeof im.b64 !== 'string' || !im.b64) throw new Error('job.image.b64 must be base64 image data');
      const b64 = im.b64.replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new Error('job.image.b64 is not base64');
      if (b64.length > MAX_IMAGE_B64) throw new Error('job.image is too big (15 MB at most)');
      const mime = im.mime || 'image/jpeg';
      if (!IMAGE_TYPES.test(mime)) throw new Error('job.image.mime must be image/jpeg, image/png or image/webp');
      const base = cleanSegment(String(im.name || 'agent').replace(/\.[^.]+$/, '')) || 'agent';
      image = { b64, mime, base };
    }
    let save = '';
    if (job.save != null && job.save !== '') {
      save = safeRelPath(job.save);
      if (!save) throw new Error('job.save must be a relative path like "folder/name" (no "..")');
    }
    return { prompt, image, count, timeoutSec, save };
  }

  const api = { pad, today, cleanSegment, applyName, parsePrompts, buildJobs, collisions, cooldownMs, sheetLayout, extFor,
    AGENT_API_VERSION, safeRelPath, validateAgentJob };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BF = api;
})(typeof self !== 'undefined' ? self : this);
