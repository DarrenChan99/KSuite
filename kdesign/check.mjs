/* node check.mjs : the data, the geometry, the calculators and the files. No packages, no browser. */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url)), read = f => readFileSync(join(here, f), 'utf8');
const ctx = vm.createContext({ console });
for (const f of ['core/rough.js', 'core/data.js', 'team/team.js', 'core/tex.js', 'core/geom.js', 'core/ink.js', 'core/scenes.js', 'core/art.js', 'core/calc.js']) vm.runInContext(read(f), ctx, { filename: f });
const { KD_DATA: D, KD_TEAM: TEAM, KD_TEX: TEX, KD_GEOM: G, KD_SCENES: S, KD_CALC: C, KD_PHYS: P, KD_ART: ART } = vm.runInContext('globalThis', ctx);
const near = (a, b, what, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what}: ${a} is not ${b}`);
const plain = x => JSON.parse(JSON.stringify(x));   // drop the other realm's prototypes
let n = 0; const ok = name => { n++; console.log('ok  ' + name); };

/* ---------- the tree ---------- */
const nodes = [], walk = (x, up) => { nodes.push({ ...x, up }); (x.kids || []).forEach(k => walk(k, x)); };
walk(D.tree);
const ids = nodes.map(x => x.id), leaves = nodes.filter(x => !x.kids);
assert.equal(new Set(ids).size, ids.length, 'two nodes share an id');
for (const must of ['slides', 'arms', 'drive', 'cables', 'intake', 'transfer', 'shooter', 'turret', 'power', 'structure', 'odometry']) assert.ok(D.tree.kids.some(k => k.id === must), 'missing subsystem ' + must);
ok(`${nodes.length} nodes, ${leaves.length} components, ids unique`);

for (const [k, [title, url]] of Object.entries(D.sources)) assert.ok(title && /^https:\/\//.test(url), 'bad source ' + k);
for (const x of nodes) {
  for (const k of x.src || []) assert.ok(D.sources[k], `${x.id}: unknown source ${k}`);
  assert.ok(x.src?.length || x.guess || x.ours, `${x.id}: no source and not marked as our guess`);
  if (!x.kids && !x.src?.length) for (const part of ['what', 'how', 'gain', 'pay', 'breaks']) assert.ok(x.ours?.includes(part), `${x.id}: ${part} has no source and no "our guess"`);
  assert.ok(!/kalipso|23346/i.test(JSON.stringify(x, (k, v) => k === 'up' ? undefined : v)), x.id + ': names our team');
}
const used = new Set(nodes.flatMap(x => x.src || []));
assert.deepEqual(Object.keys(D.sources).filter(k => !used.has(k)), [], 'sources nobody cites');
ok('every node has a real source or says "our guess"');

const lib = join(here, '../site/content/library');
for (const x of leaves) {
  for (const k of ['name', 'what', 'how', 'eq', 'sym', 'see', 'gain', 'pay', 'breaks', 'parts']) assert.ok(x[k]?.length, `${x.id}: no ${k}`);
  assert.ok(S[x.scene], `${x.id}: no drawing "${x.scene}"`);
  if (x.calc) assert.ok(C[x.calc], `${x.id}: no calculator "${x.calc}"`);
  assert.deepEqual(plain(TEX.unknown(x.eq)), [], `${x.id}: unknown TeX`);
  for (const slug of x.lib || []) if (existsSync(lib)) assert.ok(existsSync(join(lib, slug + '.mdx')), `${x.id}: no library page ${slug}`);
}
ok('every component has its words, drawing, equation and library links');

const hit = q => leaves.filter(x => q.split(' ').every(t => `${x.name} ${x.aka || ''}`.toLowerCase().includes(t))).map(x => x.id);
assert.deepEqual(hit('reverse stringing'), ['cont']);
ok('a search for "reverse stringing" finds continuous stringing');
for (const t of TEAM.nodes || []) assert.ok(t.id && t.name && nodes.some(x => x.id === t.parent && x.kids), 'team/team.js: a node needs id, name and the id of a branch as parent');
ok('team nodes');

/* ---------- drawings ---------- */
for (const x of leaves) for (let u = 0; u <= 1.0001; u += .05) for (const sameDrive of [false, true]) {
  const out = S[x.scene][2](Math.min(u, 1), { sameDrive, t: u * 3 });
  assert.ok(!/NaN|undefined|Infinity/.test(out.s + JSON.stringify(out.r)), `${x.scene} at ${u.toFixed(2)} draws nonsense`);
}
ok('every drawing renders over its whole slider');

/* ---------- small pictures and their labels ---------- */
for (const x of nodes) {
  const label = x.short || x.name;
  assert.ok(label.trim().split(/\s+/).length <= 3, `${x.id}: label "${label}" is over three words`);
  const branch = x.kids && x.up && x.up.id !== 'robot';
  if (branch) continue;
  const key = x.kids ? x.id : x.scene;
  assert.ok(ART[key], `${x.id}: no picture`);
  for (let u = 0; u <= 1.0001; u += .1) {
    const s = ART[key][1](Math.min(u, 1));
    assert.ok(/<(path|polyline|polygon|circle)\b/.test(s), `${x.id}: empty picture`);
    assert.ok(!/NaN|undefined|Infinity|<text/.test(s), `${x.id}: picture draws nonsense or words at ${u.toFixed(1)}`);
  }
}
ok('every subsystem and component has a picture, every label is three words or fewer');

/* ---------- geometry ---------- */
const { S: T, N } = G;
for (const rig of ['cont', 'casc']) {
  const name = rig === 'casc' ? 'cascade' : 'continuous';
  const total = u => { const { y, d } = G.lift(name, u); return G.extendStrings(name, y).map(p => G.length(p)).map((len, i) => len + (i === 0 ? d : 0)); };
  const start = plain(total(0));
  for (let u = 0; u <= 1; u += .02) total(u).forEach((len, i) => near(len, start[i], `${name} string ${i + 1} stretched at ${u.toFixed(2)}`));
}
ok('no drawn lift string changes length');
for (let u = .05; u <= 1; u += .05) {
  const c = G.lift('cascade', u), k = G.lift('continuous', u);
  near(c.y[2], 2 * c.y[1], 'cascade: the second stage climbs twice the first'); near(c.y[2], 2 * c.d, 'cascade: top is twice the string');
  near(k.y[2], k.d, 'continuous: top rises by the string taken in');
  assert.ok(k.y[1] === 0 || Math.abs(k.y[2] - k.y[1] - T) < 1e-9, 'continuous: top stage moves first');
}
near(G.lift('cascade', 1).y[2], N * T, 'full height');
ok('stage ratios: cascade and continuous');
/* A return string is safe only if what one spool gives out matches what the carriage does. */
for (let u = 0; u <= 1; u += .05) {
  const casc = G.lift('cascade', u).y;
  const [, b] = G.returnStrings('cascade', casc);
  near(G.length(b), G.length(G.returnStrings('cascade', G.lift('cascade', 0).y)[1]), 'cascade return: the second string keeps its length');
  near(G.length(G.returnStrings('string', casc)[0]), casc[2], 'string return: gives out the top height');
}
ok('return strings');
near(G.meshed(90, 12, 36), -30, '12:36 gear'); const pl = G.planetary(360, 12, 12); near(pl.ring, 36, 'planetary ring = sun + 2 planets'); near(pl.carrier, 90, 'planetary 4:1');
near(G.virtualBar(1, 1, 1), 0, '1:1 chain keeps the tray level');
near(G.diffWrist(30, 30, 1, 1).roll, 0, 'differential: same way is pure tilt'); near(G.diffWrist(30, -30, 1, 1).pitch, 0, 'differential: opposite is pure twist');
for (const h of [70, 150, 240]) { const c = G.chain(h); near((c.hf - c.bend) + (h - c.bend) + Math.PI * c.r, c.len, 'e-chain keeps its length'); assert.ok(c.bend < Math.min(h, c.hf) && c.bend > 0, 'e-chain bend stays below both ends and above the floor'); }
ok('gears, planetary, virtual four-bar, differential, e-chain');

/* ---------- calculators ---------- */
for (const [id, c] of Object.entries(C)) {
  const base = Object.fromEntries(c.inputs.map(i => [i.key, i.value]));
  for (const i of c.inputs) assert.ok(i.value >= i.min && i.value <= i.max, `${id}.${i.key}: default outside its slider`);
  for (const v of [base, ...c.inputs.flatMap(i => [{ ...base, [i.key]: i.min }, { ...base, [i.key]: i.max }])]) {
    const out = c.run(v);
    assert.ok(!/NaN|undefined/.test(JSON.stringify(out)), `${id} gives nonsense at ${JSON.stringify(v)}`);
    for (const eq of out.eq) assert.deepEqual(plain(TEX.unknown(eq)), [], `${id}: unknown TeX`);
  }
}
ok('every calculator works at the ends of every slider');
/* Work in must equal height energy out: integrate the string tension over the string taken in. */
for (const rig of ['cascade', 'cont']) {
  const v = { load: .7, stage: .3, stages: 3, stroke: .25 }, H = v.stages * v.stroke, steps = 3000;
  let work = 0; for (let i = 0; i < steps; i++) work += P.tension(rig, H * (i + .5) / steps, v) * H / steps / (rig === 'cascade' ? v.stages : 1);
  const heights = [1, 2, 3].map(k => k * v.stroke);   // stage k ends k strokes up, however it is strung
  const energy = P.g * (heights.reduce((s, h) => s + v.stage * h, 0) + v.load * H);
  near(work, energy, rig + ' lift: work in is not energy out', 1e-3);
}
ok('both lifts conserve energy');
{ const v = { load: .5, L: .3, am: .3, a: .1, b: .12, l0: 0 }; v.k = P.g * v.L * (v.load + v.am / 2) / (v.a * v.b);
  for (const a of [-20, 0, 45, 80]) near(P.springTorque(a, v), P.g * Math.cos(a * Math.PI / 180) * v.L * (v.load + v.am / 2), 'zero length spring balances the arm at ' + a); }
near(P.screwTorque(100, .008, .007, 0), 100 * .008 / (2 * Math.PI), 'frictionless screw');
near(P.chainLength(500, 30, 15, 0), 250 + Math.PI * 30 + 15, 'e-chain length');
assert.ok(P.chainLength(500, 30, 15, 80) > P.chainLength(500, 30, 15, 0));
near(P.omega(0), 312 * 2 * Math.PI / 60, 'free speed'); near(P.amps(P.MOTOR.stall), 9.2, 'stall current');
ok('spring balance, screw, e-chain and motor model');

/* Each calculator against a number worked out by hand. */
let shownTo = 1e-9;
const run = (id, over = {}) => C[id].run({ ...Object.fromEntries(C[id].inputs.map(i => [i.key, i.value])), ...over });
const val = (id, row, over) => { const r = run(id, over).rows.find(x => x[0] === row); assert.ok(r, `${id}: no row "${row}"`); const txt = r[1].replace(/^[^-\d]*/, '').match(/^-?\d+(\.\d+)?/); shownTo = .501 * 10 ** -(txt[1] ? txt[1].length - 1 : 0); return +txt[0]; };
const g = 9.81, stall = 24.3 * g / 100, free = 312 * 2 * Math.PI / 60;
const two = (a, b, what) => { assert.ok(Math.abs(a - b) <= shownTo, `${what}: shows ${a}, worked out ${b}`); shownTo = 1e-9; };
two(val('liftCont', 'String tension, worst'), g * (.5 + 2 * .3), 'continuous tension: load and both stages');
two(val('liftCasc', 'String tension, worst'), g * (.3 * 3 + 2 * .5), 'cascade tension: g (ms n(n+1)/2 + n ml)');
{ const r = .0175, T = g * 1.9, w = free * (1 - T * r / .8 / stall); two(val('liftCasc', 'Top speed going up'), w * r * 2, 'cascade speed is twice the string speed'); two(val('liftCasc', 'Current holding, each motor'), 9.2 * T * r * .8 / stall, 'holding current has no free running part'); two(val('liftCasc', 'Current going up, each motor'), .25 + 8.95 * T * r / .8 / stall, 'running current'); }
near(P.holdAmps(0), 0, 'no torque, no holding current'); near(P.holdAmps(stall), 9.2, 'stall');
{ const W = 1.3 * g;   // load .5 + stages .8
  two(val('counter', 'Holding at the top', { fb: 20, ft: 6 }), W - 6, 'counter spring takes weight off');
  two(val('counter', 'Going up at the top', { fb: 20, ft: 6 }), W + 3 - 6, 'friction adds going up');
  two(val('counter', 'Going down at the bottom', { fb: 20, ft: 6 }), W - 3 - 20, 'negative: must pull down');
  two(val('elastic', 'Holding at the top'), W + 15 * .5, 'return tubing adds to the weight');
  two(val('retString', 'Going up at the top'), W + 3, 'return string adds no force');
  two(val('retString', 'Going down at the bottom'), W - 3, 'return string, going down'); }
two(val('belt', 'String tension, worst'), g * .8, 'belt');
two(val('rack', 'Motor torque going up'), .5 * g * .015 / .8, 'rack: F r / efficiency');
two(val('screw', 'Motor torque going up'), P.screwTorque(.5 * g, .008, .007, .2), 'screw');
two(val('overlap', 'Sticking out flat: end nearer the load'), .5 * g * (.3 + .08) / .08, 'overlap near end');
two(val('overlap', 'Sticking out flat: end farther from it'), .5 * g * .3 / .08, 'overlap far end');
two(val('arm', 'Torque at the joint here'), g * .3 * (.5 + .15), 'arm level');
two(val('armDr4b', 'Torque at the joint here'), 2 * g * .3 * (.5 + .15), 'double reverse rises twice as far');
two(val('armWeight', 'Left for the motor when level'), g * (.5 * .3 + .3 * .15 - .5 * .1), 'counterweight');
two(val('armWeight', 'Exact balance needs'), (.5 * .3 + .3 * .15) / .1, 'balance mass');
{ const a = val('diff', 'Left servo gives', { gr: 2 }), b = val('diff', 'Right servo gives', { gr: 2 });
  /* work in = work out for any pair of side angles */
  for (const [x, y] of [[1, 1], [1, -1], [.3, .9]]) { const w = G.diffWrist(x, y, 2, 1); near(a * x + b * y, .8 * w.pitch + .2 * w.roll, 'differential: work in is work out'); } }
for (const id of ['mecanum', 'xdrive']) { const k = id === 'xdrive' ? Math.SQRT2 : 1, r = .048;
  two(val(id, 'Free speed forward'), free * r * k, id + ' speed');
  two(val(id, 'Push the motors could make', { mu: 1.5 }), Math.round(4 * stall * .8 / r / k), id + ' push from motors');
  two(val(id, 'Push the floor allows'), Math.round(.7 * 12 * g / k), id + ' push from grip');
  /* power: push x speed at any point of the motor line equals four wheels' torque x turning speed */
  near((4 * stall * .8 / r / k) * (free * r * k), 4 * stall * .8 * free, id + ' power'); }
two(val('bearing', 'Near bearing carries'), 60 * 65 / 40, 'bearing near'); two(val('bearing', 'Far bearing carries'), 60 * 25 / 40, 'bearing far');
two(val('fill', 'Height needed'), 6.6, 'fill height'); two(val('fill', 'Width needed, one layer'), 26.4, 'fill width');
two(val('circle', 'Arc the moving end travels'), Math.round(100 * 2 * Math.PI), 'arc'); two(val('circle', 'Chain length, about'), Math.round(100 * Math.PI + 20 * Math.PI), 'circular chain');
two(val('echain', 'Chain length needed'), Math.round(250 + Math.PI * 28 + 30), 'e-chain');
ok('calculators match numbers worked out by hand');

/* ---------- files ---------- */
const html = read('index.html');
for (const [, ref] of html.matchAll(/(?:src|href)="((?:core|team)\/[^"]+)"/g)) assert.ok(existsSync(join(here, ref)), 'index.html points at a missing file: ' + ref);
assert.ok(!/(src|href)="(https?:|\/)/.test(html), 'index.html must work by double-click: relative files only');
for (const f of ['index.html', 'core/app.js', 'core/data.js', 'core/style.css']) assert.ok(!/copy to agent|k-copy/i.test(read(f)), f + ': Copy to agent is gone');
if (existsSync(join(here, '../design/tokens.css'))) assert.equal(read('core/tokens.css'), read('../design/tokens.css'), 'run sh design/sync.sh');
const fonts = [...read('core/style.css').matchAll(/url\((fonts\/[^)]+)\)/g)];
assert.equal(fonts.length, 4, 'the folder must bring its own fonts');
for (const [, ref] of fonts) assert.ok(existsSync(join(here, 'core', ref)), 'missing font ' + ref);
JSON.parse(read('robot.json'));
ok('files');
console.log(`\n${n} checks passed`);
