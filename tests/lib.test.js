const test = require('node:test');
const assert = require('node:assert/strict');
const BF = require('../extension/lib.js');
const { LIKENESS, PRESETS } = require('../extension/presets.js');

const D = '20261216';

test('applyName fills tokens and drops empty ones cleanly', () => {
  assert.equal(BF.applyName('{base}_{tag}', { base: 'hero', tag: 'angry', i: 3, date: D }), 'hero_angry');
  assert.equal(BF.applyName('{base}_{tag}', { base: 'hero', tag: '', i: 1, date: D }), 'hero');
  assert.equal(BF.applyName('{base}_{tag}', { base: '', tag: 'cat', i: 1, date: D }), 'cat');
  assert.equal(BF.applyName('{date}/{i}_{base}', { base: 'x', i: 7, date: D }), '20261216/07_x');
  assert.equal(BF.applyName('alt\\{base}_b', { base: 'x', date: D }), 'alt/x_b');
  assert.equal(BF.applyName('a:b?/c*', { date: D }), 'ab/c');
});

test('parsePrompts: one per line, tags, comments, blank lines', () => {
  const p = BF.parsePrompts('# comment\nhappy: smile\n\nsad: frown\nno tag here at all');
  assert.deepEqual(p.map((x) => x.tag), ['happy', 'sad', 'p03']);
  assert.equal(p[0].body, 'smile');
  assert.equal(p[2].body, 'no tag here at all');
});

test('parsePrompts: a single prompt keeps an empty tag, {base}_studio becomes "studio"', () => {
  assert.deepEqual(BF.parsePrompts('Make it red'), [{ tag: '', body: 'Make it red' }]);
  assert.deepEqual(BF.parsePrompts('{base}_studio: White background'), [{ tag: 'studio', body: 'White background' }]);
});

test('parsePrompts: duplicate tags get a suffix', () => {
  assert.deepEqual(BF.parsePrompts('a: one\na: two\nA: three').map((x) => x.tag), ['a', 'a_2', 'A_3']);
});

test('one image x many prompts: distinct names, name-first prompts, likeness lock', () => {
  const jobs = BF.buildJobs({
    sources: [{ base: 'hero' }],
    prompts: BF.parsePrompts('happy: big smile\nangry: furrowed brows\nsad: frown'),
    name1: '{base}_{tag}', name2: '', likeness: LIKENESS, nameFirst: true, date: D,
  });
  assert.deepEqual(jobs.map((j) => j.out1), ['hero_happy', 'hero_angry', 'hero_sad']);
  assert.ok(jobs[0].prompt.startsWith('hero_happy: Keep the exact same character'));
  assert.ok(jobs[0].prompt.endsWith('Change only this: big smile'));
  assert.equal(jobs[1].count, 1);
  assert.deepEqual(BF.collisions(jobs), []);
});

test('folder x one prompt keeps the v0.3 behaviour', () => {
  const jobs = BF.buildJobs({
    sources: [{ base: 'a' }, { base: 'b' }],
    prompts: BF.parsePrompts('{base}_studio: white background'),
    name1: '{base}', name2: 'alt/{base}_b', nameFirst: true, date: D,
  });
  assert.deepEqual(jobs.map((j) => [j.out1, j.out2, j.count]), [['a', 'alt/a_b', 2], ['b', 'alt/b_b', 2]]);
  assert.equal(jobs[0].prompt, 'a: white background');
});

test('likeness lock and name-first can be turned off', () => {
  const [j] = BF.buildJobs({ sources: [{ base: 'x' }], prompts: BF.parsePrompts('t: do {base}'), name1: '{base}_{tag}', likeness: '', nameFirst: false, date: D });
  assert.equal(j.prompt, 'do x');
});

test('text to image: no sources, likeness is not added', () => {
  const jobs = BF.buildJobs({ sources: [], prompts: BF.parsePrompts('cat: a cat\ndog: a dog'), name1: '{base}_{tag}', likeness: LIKENESS, nameFirst: true, date: D });
  assert.deepEqual(jobs.map((j) => j.out1), ['cat', 'dog']);
  assert.equal(jobs[0].prompt, 'cat: a cat');
  assert.equal(jobs[0].source, null);
});

test('serial numbers prefix the file name, padded to the job count', () => {
  const prompts = BF.parsePrompts(Array.from({ length: 12 }, (_, k) => `t${k}: x`).join('\n'));
  const jobs = BF.buildJobs({ sources: [{ base: 'h' }], prompts, name1: 'out/{base}_{tag}', name2: 'alt/{tag}', serial: true, date: D });
  assert.equal(jobs[0].out1, 'out/01_h_t0');
  assert.equal(jobs[11].out2, 'alt/12_t11');
});

test('folder x many prompts makes every combination', () => {
  const jobs = BF.buildJobs({ sources: [{ base: 'a' }, { base: 'b' }], prompts: BF.parsePrompts('x: 1\ny: 2'), name1: '{base}_{tag}', date: D });
  assert.deepEqual(jobs.map((j) => j.out1), ['a_x', 'a_y', 'b_x', 'b_y']);
  assert.deepEqual(jobs.map((j) => j.n), [1, 2, 1, 2]);
});

test('collisions are found, case-insensitively', () => {
  const jobs = BF.buildJobs({ sources: [{ base: 'A' }, { base: 'a' }], prompts: BF.parsePrompts('x'), name1: '{base}', date: D });
  assert.deepEqual(BF.collisions(jobs), ['a']);
  const multi = BF.buildJobs({ sources: [{ base: 'h' }], prompts: BF.parsePrompts('a: 1\nb: 2'), name1: '{base}', date: D });
  assert.equal(BF.collisions(multi).length, 1);
});

test('cooldownMs stays within min..max and handles bad input', () => {
  assert.equal(BF.cooldownMs(8, 15, () => 0), 8000);
  assert.equal(BF.cooldownMs(8, 15, () => 1), 15000);
  assert.equal(BF.cooldownMs(10, 2, () => 0.5), 10000);   // max below min: use min
  assert.equal(BF.cooldownMs('', '', () => 0.5), 0);
});

test('sheetLayout makes a near-square grid that holds every cell', () => {
  const L = BF.sheetLayout(12, 100, 80);
  assert.equal(L.cols, 4); assert.equal(L.rows, 3); assert.equal(L.cells.length, 12);
  for (const c of L.cells) { assert.ok(c.x + c.w <= L.width); assert.ok(c.labelY <= L.height); }
  assert.equal(BF.sheetLayout(1, 10, 10).cols, 1);
});

test('built-in prompt sets parse into tagged prompts with unique names', () => {
  for (const [name, text] of Object.entries(PRESETS)) {
    const p = BF.parsePrompts(text);
    assert.ok(p.length >= 4, name);
    assert.ok(p.every((x) => /^[a-z_]+$/.test(x.tag)), name);
    const jobs = BF.buildJobs({ sources: [{ base: 'h' }], prompts: p, name1: '{base}_{tag}', date: D });
    assert.deepEqual(BF.collisions(jobs), [], name);
  }
  assert.equal(BF.parsePrompts(PRESETS['Emotions (character sheet)']).length, 12);
});
