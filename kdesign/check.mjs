/* One check for K Design:  node kdesign/check.mjs
   Loads the data, rules, drawings and engine the way the page does, without a browser. */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const here = dirname(fileURLToPath(import.meta.url)), read = f => readFileSync(join(here, f), 'utf8');
const box = vm.createContext({ console, structuredClone });
for (const f of ['core/rough.js', 'core/data.js', 'core/examples.js', 'team/team.js', 'core/engine.js', 'core/ink.js', 'core/thumbs.js', 'core/robot.js']) vm.runInContext(read(f), box, { filename: f });
const { KD_DATA: data, KD_TEAM: team, KD_ENGINE: make, KD_THUMB_IDS: drawn, KD_THUMB: thumb, KD_ROBOT: robot } = box;
const E = make(data, team);
let failed = 0, ran = 0;
const ok = (cond, what) => { ran++; if (!cond) { failed++; console.log('FAIL', what); } };

const all = [];
const walk = d => { all.push(d.id); for (const o of d.options) { all.push(o.id); o.sub.forEach(walk); } };
data.sections.forEach(s => s.decisions.forEach(walk));
ok(new Set(all).size === all.length, 'every decision and option has its own id');
for (const [a, b, why] of [...E.clashes, ...E.goesWith]) ok(E.opt[a] && E.opt[b] && E.opt[a].d !== E.opt[b].d && why, `rule ${a} + ${b} joins two different decisions and says why`);
for (const [a, b] of [...data.clashes, ...data.goesWith]) ok(E.opt[a] && E.opt[b], `rule ${a} + ${b} names real options`);
for (const id in E.opt) { const o = E.opt[id]; ok(o.what && o.watch, `${id} has a description and a watch-out`); ok(o.team || drawn.includes(id), `${id} has a drawing`); ok(!/NaN|undefined/.test(thumb(id)), `${id} drawing has no bad numbers`); }
for (const [id, list] of Object.entries(data.examples)) { ok(E.opt[id], `examples for ${id} belong to an option`); for (const x of list) ok(x.url.startsWith('https://') && x.label && x.shows, `example for ${id} has a link, a name and what it shows`); }

for (const s of data.starts) {
  const P = E.fromIds(s.picks);
  ok(Object.values(P).length === s.picks.length, `start "${s.id}": every pick is real and reachable`);
  ok(!E.conflicts(P).length && !E.over(P).length && !E.open(P).length, `start "${s.id}" is complete, clash free and inside the limits`);
}
/* The engine's rules, on cases that would matter to a builder. */
const P = E.fromIds(['fly', 'claw']);
ok(E.conflicts(P).some(c => c.a === 'fly' && c.b === 'claw'), 'a shooter with a claw is reported');
ok(E.fill(P) === null, 'a clash is never filled around');
ok(Object.keys(E.clean({ wheels: 'plate', out: 'arm' })).join() === 'out', 'a sub-pick is dropped when its parent is not picked');
const full = E.fill({});
ok(full && !E.open(full).length && !E.conflicts(full).length && !E.over(full).length, 'filling an empty robot gives a complete legal one');
const big = E.fromIds(['swerve', 'ext', 'roll', 'slide', 'cas', 'hang']);
ok(E.over(big).some(o => o.kind === 'motors' && o.used > o.limit), 'too many motors is reported');
/* count() takes a shortcut for free decisions, so compare it with a plain walk. */
const seed = E.fromIds(['fly', 'mec', 'one', 'comp', 'belt', 'stop']);
let n = 0; const Q = {};
const go = q => { if (!q.length) { n++; return; } const [d, ...rest] = q; for (const o of d.options) { if (seed[d.id] && seed[d.id] !== o.id) continue; Q[d.id] = o.id; if (!E.conflicts(Q).length) go([...o.sub, ...rest]); delete Q[d.id]; } };
go(E.sections.flatMap(s => s.decisions));
ok(E.count(seed) === n && n > 0, `count() matches a plain walk (${E.count(seed)} vs ${n})`);

/* The robot draws for every option, alone and in a full build. */
for (const id in E.opt) {
  const by = { ...E.fromIds(data.starts[0].picks), ...E.fromIds([id]) };
  const svg = robot(by, { label: x => x });
  ok(svg.startsWith('<svg') && !/NaN|undefined/.test(svg), `robot draws with ${id}`);
}
const team2 = make(data, { options: { out: [{ id: 'catapult', name: 'Catapult', motors: 1 }] }, clashes: [['catapult', 'turret', 'x']] });
ok(team2.opt.catapult?.team && team2.conflicts(team2.fromIds(['catapult', 'turret'])).length === 1, 'team options and rules are merged in');

/* Copies of the shared look must not drift from design/. Skipped when this folder is hosted alone. */
for (const f of ['tokens.css', 'k-copy.js']) if (existsSync(join(here, '../design', f))) ok(read('core/' + f) === read('../design/' + f), `core/${f} matches design/${f}`);
for (const m of read('index.html').matchAll(/(?:src|href)="((?:core|team)\/[^"]+)"/g)) ok(existsSync(join(here, m[1])), `${m[1]} exists`);
ok(Array.isArray(JSON.parse(read('robot.json')).picks), 'robot.json has a picks list');

console.log(failed ? `${failed} of ${ran} checks failed` : `All ${ran} checks passed. ${E.count({}).toLocaleString('en-US')} builds fit the clash rules.`);
process.exit(failed ? 1 : 0);
