// Proves the checker both ways: good drawings pass, and the broken one trips every rule it was built to trip.
import { run } from './kdraw.mjs'; import { check } from './check.mjs';
let bad = 0; const ok = (n, v) => { console.log(`${v ? 'ok  ' : 'FAIL'} ${n}`); if (!v) bad++; };
for (const n of ['flywheel', 'drift', 'system']) ok(`${n} passes`, !(await run(`examples/${n}.json`, 'out')).length);
const got = new Set((await run('examples/broken.json', 'out')).map(p => p.rule));
for (const r of ['font', 'contrast', 'text-overlap', 'text-too-small', 'box-grew', 'shape-overlap', 'arrow-through', 'loose-arrow', 'no-message', 'unsourced-number']) ok(`broken trips ${r}`, got.has(r));
const t = (text, o = {}) => ({ id: 't', type: 'text', text, x: 0, y: 0, width: 50, height: 20, fontSize: 20, fontFamily: 5, strokeColor: '#1e1e1e', backgroundColor: 'transparent', ...o }), rules = (e, s, r) => check(e, { message: 'm', ...s }, r).map(p => p.rule);
ok('wrong number in file', rules([t('0.97')], { sources: { 0.97: { file: 'x' } } }, () => 'nope').includes('source-mismatch'));
ok('right number in file', !rules([t('0.97')], { sources: { 0.97: { file: 'x' } } }, () => 'was 0.97').length);
ok('wrong calc', rules([t('200')], { sources: { 200: { calc: '3000*tan(2.5*deg)' } } }).includes('source-mismatch'));
ok('calc cannot run code', rules([t('200')], { sources: { 200: { calc: 'process.exit()' } } }).includes('source-mismatch'));
const r = (id, x) => ({ id, type: 'rectangle', x, y: 0, width: 50, height: 50, strokeColor: '#1e1e1e', backgroundColor: 'transparent' });
ok('too close', rules([r('a', 0), r('b', 58)], {}).includes('too-close'));
const ar = (id, a, b) => ({ id, type: 'arrow', x: a[0], y: a[1], points: [[0, 0], [b[0] - a[0], b[1] - a[1]]] });
ok('crossing arrows', rules([ar('a', [0, 0], [90, 90]), ar('b', [0, 90], [90, 0])], { elements: [{ id: 'a', free: true }, { id: 'b', free: true }] }).includes('arrows-cross'));
const from = (x, id) => ({ ...x, startBinding: { elementId: id } });
ok('branches from one shape may share a trunk', !rules([from(ar('a', [0, 0], [90, 90]), 's'), from(ar('b', [0, 90], [90, 0]), 's')], {}).includes('arrows-cross'));
ok('other bound arrows still may not cross', rules([from(ar('a', [0, 0], [90, 90]), 's'), from(ar('b', [0, 90], [90, 0]), 'q')], {}).includes('arrows-cross'));
process.exit(bad ? 1 : 0);
