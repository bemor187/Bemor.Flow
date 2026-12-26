#!/usr/bin/env node
// Bemor.Flow headless runner: Chromium + the extension under Playwright, jobs sent straight to the extension's
// background API (self.bemorFlowAgent), results saved to a folder. Works on a desktop or a Raspberry Pi.
//
//   npm i -D playwright && npx playwright install chromium      (once; not installed by this repo)
//   node tools/headless.mjs --login --profile ~/.bemorflow/chromium        (once, opens a window: sign in to Google)
//   node tools/headless.mjs --project <Flow project link> --prompts prompts.txt [--source dir|image] --out out/
//
// Options: --headed, --name1 "{base}_{tag}", --name2 "", --count 1|2, --timeout 240, --pause 8, --limit N,
//          --likeness "text", --no-name-first, --serial. Naming and prompt files work like the side panel.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const BF = require('../extension/lib.js');
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const EXT_DIR = path.resolve(HERE, '..', 'extension');
const IMG = /\.(jpe?g|png|webp)$/i;
const MIME = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const FLOW_PROJECT = /^https:\/\/(flow\.google\.com\/project\/|labs\.google\/fx\/([a-z-]+\/)?tools\/flow\/project\/)/;

export function parseArgs(argv) {
  const o = { headed: false, login: false, nameFirst: true, serial: false, count: 1, timeout: 240, pause: 8,
    name1: '{base}_{tag}', name2: '', profile: path.join(os.homedir(), '.bemorflow', 'chromium') };
  const flags = { '--headed': 'headed', '--login': 'login', '--serial': 'serial' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (flags[a]) o[flags[a]] = true;
    else if (a === '--no-name-first') o.nameFirst = false;
    else if (a === '--help' || a === '-h') o.help = true;
    else if (a.startsWith('--')) {
      const v = argv[++i];
      if (v === undefined) throw new Error(a + ' needs a value');
      o[a.slice(2)] = v;
    } else throw new Error('unknown argument ' + a);
  }
  for (const k of ['count', 'timeout', 'pause', 'limit']) if (o[k] !== undefined) o[k] = Number(o[k]);
  if (o.count !== 1 && o.count !== 2) throw new Error('--count must be 1 or 2');
  if (o.help || o.login) return o;
  if (!o.project || !FLOW_PROJECT.test(o.project)) throw new Error('--project must be a Flow project link');
  if (!o.prompts) throw new Error('--prompts <file> is required (one prompt per line, like the panel)');
  if (!o.out) throw new Error('--out <folder> is required');
  return o;
}

// Sources and jobs exactly as the side panel would build them.
export function planJobs(o, fsImpl = fs) {
  const prompts = BF.parsePrompts(fsImpl.readFileSync(o.prompts, 'utf8'));
  if (!prompts.length) throw new Error('no prompts in ' + o.prompts);
  let sources = [];
  if (o.source) {
    const st = fsImpl.statSync(o.source);
    const files = st.isDirectory()
      ? fsImpl.readdirSync(o.source).filter((f) => IMG.test(f)).map((f) => path.join(o.source, f))
      : [o.source];
    sources = files.map((f) => ({ file: f, base: path.basename(f).replace(/\.[^.]+$/, '') }))
      .sort((a, b) => a.base.localeCompare(b.base, undefined, { numeric: true }));
    if (!sources.length) throw new Error('no jpg/png/webp images in ' + o.source);
  }
  const name2 = o.name2 || (o.count === 2 ? '{base}_{tag}_b' : '');
  let jobs = BF.buildJobs({ sources, prompts, name1: o.name1, name2, serial: o.serial, likeness: o.likeness || '', nameFirst: o.nameFirst });
  const clash = BF.collisions(jobs);
  if (clash.length) throw new Error('two jobs would save to ' + clash[0] + '; add {tag} or {i} to --name1');
  if (o.limit) jobs = jobs.slice(0, o.limit);
  return jobs;
}

export function launchArgs() {
  return [`--disable-extensions-except=${EXT_DIR}`, `--load-extension=${EXT_DIR}`];
}

// What the background API gets for one job.
export function agentJob(job, o, fsImpl = fs) {
  const out = { prompt: job.prompt, count: job.out2 ? 2 : 1, timeoutSec: o.timeout, flowUrl: o.project };
  if (job.source) {
    const ext = path.extname(job.source.file).toLowerCase();
    out.image = { b64: fsImpl.readFileSync(job.source.file).toString('base64'), mime: MIME[ext] || 'image/jpeg', name: path.basename(job.source.file) };
  }
  return out;
}

export function saveResult(outDir, job, images, fsImpl = fs) {
  const saved = [];
  const targets = [job.out1, job.out2].filter(Boolean);
  images.slice(0, targets.length).forEach((img, k) => {
    const rel = BF.safeRelPath(targets[k]);
    if (!rel) return;
    const p = path.join(outDir, rel + BF.extFor(img.type));
    fsImpl.mkdirSync(path.dirname(p), { recursive: true });
    fsImpl.writeFileSync(p, Buffer.from(img.b64, 'base64'));
    saved.push(p);
  });
  return saved;
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).join('\n')); return; }
  let chromium;
  try { ({ chromium } = await import('playwright')); }
  catch (e) { throw new Error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium'); }

  const ctx = await chromium.launchPersistentContext(o.profile, {
    channel: 'chromium',                 // Playwright's Chromium build; its headless mode loads extensions
    headless: !(o.headed || o.login),
    args: launchArgs(),
    viewport: { width: 1400, height: 900 },
  });
  try {
    if (o.login) {
      const page = ctx.pages()[0] || await ctx.newPage();
      await page.goto('https://labs.google/fx/tools/flow');
      console.log('Sign in to Google in the window, open your Flow project, then close the window.');
      await new Promise((r) => ctx.on('close', r));
      return;
    }
    const jobs = planJobs(o);
    const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 30000 });
    const page = ctx.pages()[0] || await ctx.newPage();
    await page.goto(o.project);
    fs.mkdirSync(o.out, { recursive: true });
    let done = 0, failed = 0;
    for (const [k, job] of jobs.entries()) {
      process.stdout.write(`${k + 1}/${jobs.length} ${job.out1} ... `);
      try {
        const res = await sw.evaluate((j) => self.bemorFlowAgent.run(j), agentJob(job, o));
        const saved = saveResult(o.out, job, res.images || []);
        console.log('saved ' + saved.join(', '));
        done++;
      } catch (e) {
        console.log('FAILED: ' + String(e.message || e).split('\n')[0]);
        failed++;
      }
      if (k < jobs.length - 1) await new Promise((r) => setTimeout(r, BF.cooldownMs(o.pause, o.pause * 1.5)));
    }
    console.log(`Finished. ${done} saved, ${failed} failed.`);
    if (failed) process.exitCode = 1;
  } finally {
    await ctx.close().catch(() => {});
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error('Error: ' + e.message); process.exit(1); });
}
