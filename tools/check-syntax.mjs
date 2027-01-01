// Syntax-check every .js, .mjs and .cjs file under extension/, bridge/ and tools/.
// Used by `npm run check`; no dependencies beyond Node itself.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['extension', 'bridge', 'tools'];
const EXTS = new Set(['.js', '.mjs', '.cjs']);

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      walk(full, out);
    } else if (entry.isFile() && EXTS.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
}

const files = [];
for (const dir of DIRS) {
  const full = path.join(ROOT, dir);
  if (fs.existsSync(full)) walk(full, files);
}
files.sort();

let failed = 0;
for (const file of files) {
  const res = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (res.status !== 0) {
    failed++;
    const msg = (res.stderr || res.stdout || `exit ${res.status}`).trim();
    console.log(`FAIL ${path.relative(ROOT, file)}\n${msg.split('\n').map((l) => `  ${l}`).join('\n')}`);
  }
}

console.log(`checked ${files.length} files`);
if (failed > 0) {
  console.log(`${failed} file(s) failed`);
  process.exit(1);
}
