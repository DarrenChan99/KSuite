// The rules behind components/figures-start.tsx, and the pages that quote them. node scripts/start.test.mjs
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { transformSync } from 'esbuild';
const M = await import('data:text/javascript,' + encodeURIComponent(transformSync(readFileSync(new URL('../lib/start-math.ts', import.meta.url), 'utf8'), { loader: 'ts', format: 'esm' }).code));
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok  ' + name); };
const name = s => M.STATES[s];
ok('lift demo: the second press is ignored, and a jam still ends at the bottom', () => {
  assert.equal(name(M.stateAfter(1)), 'RAISING'); assert.equal(name(M.stateAfter(2)), 'RAISING'); assert.equal(name(M.stateAfter(5)), 'WAITING');
  assert.equal(name(M.stateAfter(7)), 'LOWERING'); assert.equal(name(M.stateAfter(M.DEMO.length)), 'WAITING');
});
ok('lift: every state that moves has a way out when it takes too long', () => { const late = M.EVENTS.find(e => e[0] === 'took too long')[1]; assert.notEqual(late[1], null); assert.notEqual(late[3], null); });
ok('button: held for four loops flips four times, the edge flips once', () => {
  const r = M.presses([false, true, true, true, true, false]); assert.deepEqual(r.map(x => x.held), [false, true, false, true, false, false]); assert.deepEqual(r.map(x => x.edge), [false, true, true, true, true, true]);
});
ok('signs: each push moves only its own number', () => { assert.deepEqual(M.pushed(1), { x: 300, y: 0, heading: 0 }); assert.deepEqual(M.pushed(1.5), { x: 300, y: 150, heading: 0 }); assert.deepEqual(M.pushed(3), { x: 300, y: 300, heading: 90 }); });
ok('pre-match line: a dead battery reading is a problem', () => { assert.deepEqual(M.problems(13, true, true), []); assert.deepEqual(M.problems(NaN, true, true), ['battery']); assert.deepEqual(M.problems(0, false, false), ['battery', 'camera', 'arm not home']); });
console.log(`${n} start checks passed.`);
