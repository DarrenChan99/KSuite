// node scripts/concepts.test.mjs   Checks the concept figures against slower ways to get the same answer.
import assert from 'node:assert/strict';
import { blind, corrected, fuse, uncorrected } from '../lib/concepts.ts';
import { lucky, runsFor, spin, WHEEL } from '../lib/physics.ts';
import { guessIcon } from '../lib/guess-icon.mjs';
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not near ${b}`);

// Fusing: multiply the two bell curves point by point and measure the result.
const bell = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s));
for (const [a, sa, b, sb] of [[0, 80, 120, 50], [0, 20, 300, 140], [0, 60, 10, 60]]) {
  let w = 0, m = 0, v = 0; const xs = Array.from({ length: 20001 }, (_, i) => -1000 + i * 0.1), p = x => bell(x, a, sa) * bell(x, b, sb);
  for (const x of xs) { w += p(x); m += x * p(x); } m /= w; for (const x of xs) v += (x - m) ** 2 * p(x);
  const f = fuse(a, sa, b, sb); near(f.at, m, 0.1, 'fused position'); near(f.spread, Math.sqrt(v / w), 0.1, 'fused spread');
}
// Battery: run the wheel to a stop instead of solving for it. The second run gets its power scaled by 12 / volts.
for (const volts of [9, 10.5, 12, 13.5]) for (const target of [20, 50]) {
  for (const kP of [0, 0.01, 0.05, 0.3]) near(uncorrected(volts, kP, target, WHEEL), spin({ kS: WHEEL.kS, kV: WHEEL.kV, kP, target, volts, seconds: 20, ball: -1 }).at(-1)[1], 0.05, `wheel at ${volts} V`);
  let v = 0; for (let i = 0; i < 20000; i++) { const push = Math.min(1, (WHEEL.kS + WHEEL.kV * target) * 12 / volts) * volts / 12; v = Math.max(0, v + (push - Math.min(WHEEL.kS + WHEEL.kV * v, v > 0.01 ? 9 : push)) / WHEEL.kA * 0.001); }
  near(corrected(volts, target, WHEEL), v, 0.05, `corrected wheel at ${volts} V`);
}
// Luck: count it. A fixed seed keeps the answer the same each time.
let seed = 1; const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
let clean = 0; for (let i = 0; i < 200000; i++) { let ok = true; for (let k = 0; k < 5; k++) if (random() < 0.2) ok = false; if (ok) clean++; }
near(lucky(0.2, 5), clean / 200000, 0.005, 'five clean runs');
for (const rate of [0.05, 0.2, 0.5]) { const n = runsFor(rate); assert.ok(lucky(rate, n) <= 0.05 && lucky(rate, n - 1) > 0.05, `runs needed at ${rate}`); }
// Loop: step a robot along instead of multiplying.
let mm = 0; for (let i = 0; i < 50; i++) mm += 1.5; near(blind(1.5, 50), mm, 1e-9, 'distance in one loop');
// Icons: words inside other words must not match.
assert.equal(guessIcon('What a slow loop costs loop-time'), 'clock');
assert.equal(guessIcon('Charm school'), 'page');
console.log('concept figures and icons: all checks pass');
