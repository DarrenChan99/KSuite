// Checks lib/drive-math.ts a second way. Run: node scripts/drive.test.mjs
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const out = await build({ entryPoints: [fileURLToPath(new URL('../lib/drive-math.ts', import.meta.url))], bundle: true, format: 'esm', write: false });
const { squareRun } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const rad = Math.PI / 180, miss = (...a) => { const p = squareRun(...a).at(-1); return Math.hypot(p[0], p[1]); };
for (const turn of [1, -1]) assert.ok(miss(2000, turn, 0, 0) < 1e-6, 'a perfect square comes home');
// Two errors that cancel: home one way round, a miss the other way. The miss has a closed form (four equal chords, each turned by 90° less twice the bend).
for (const b of [1, 4, 7]) {
  const e = b * rad;
  assert.ok(miss(2000, 1, -e, e) < 1e-6, 'the errors cancel counterclockwise');
  const chord = 2000 * Math.sin(e / 2) / (e / 2), want = chord * Math.sin(4 * e) / Math.sin(Math.PI / 4 - e);
  assert.ok(Math.abs(miss(2000, -1, -e, e) - want) < 1e-6, `clockwise miss at ${b}°`);
}
assert.equal(Math.round(miss(2000, -1, -4 * rad, 4 * rad) / 10), 84, 'the 840 mm on the page');
console.log('drive: ok');
