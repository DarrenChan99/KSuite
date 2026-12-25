// Checks the sums behind the library's figures a second way: a slow simulation, exact geometry or a counted answer. Run with `npm run check`.
import assert from 'node:assert/strict';
import { WHEEL, arc, drift, kvOnly, leftover, lucky, pixel, reach, runsFor, settled, spin, swing } from '../lib/physics.ts';
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not within ${tol} of ${b}`);
const hold = (o, v = 0) => { for (let i = 0; i < 4e5; i++) { const p = Math.max(0, Math.min(1, o.kS + o.kV * o.T + o.kP * (o.T - v))) * (o.volts ?? 12) / 12; v = Math.max(0, v + (p - (v > 0 ? WHEEL.kS : Math.min(WHEEL.kS, p)) - WHEEL.kV * v) / WHEEL.kA * 1e-4); } return v; };

// Leftover error = missing power / (kP + kV), against the wheel run for 40 s.
for (const [kS, kV, kP] of [[0, 0.0125, 0.01], [0, 0.0118, 0.02], [0.1, 0.01, 0.1], [WHEEL.kS, WHEEL.kV, 0], [0.2, 0.014, 0.2]]) near(leftover(kS, kV, kP, 33), 33 - hold({ kS, kV, kP, T: 33 }), 0.01, 'leftover');
// Full power, no control: speed follows the exact exponential with time constant kA / kV.
{ const top = (1 - WHEEL.kS) / WHEEL.kV, tau = WHEEL.kA / WHEEL.kV; for (const [t, v] of spin({ kS: 1, kV: 0, kP: 0, target: 33, ball: 99 }).filter((_, i) => i % 100 === 0)) near(v, top * (1 - Math.exp(-t / tau)), 0.02, `spin at ${t}`); }
// A perfect sensor settles at any kP. A hub's sensor swings when kP is too high, and not at the kP the tuner chose.
{ const wobble = (kP, hub) => { const v = spin({ kS: WHEEL.kS, kV: WHEEL.kV, kP, target: 33, hub }).slice(320, 400).map(p => p[1]); return Math.max(...v) - Math.min(...v); }; assert.ok(wobble(1.2, false) < 0.5); assert.ok(wobble(1.2, true) > 3); assert.ok(wobble(0.285, true) < 0.5); }
// Battery.
for (const volts of [10.5, 11, 12, 13.5, 14]) for (const kP of [0, 0.05, 0.3]) near(settled(volts, kP, 33), hold({ kS: WHEEL.kS, kV: WHEEL.kV, kP, T: 33, volts }), 0.01, `battery ${volts} V`);
// kV alone is right only where it was tuned.
near(kvOnly(50, 50).guess, kvOnly(50, 50).need, 1e-12, 'kV only'); near(kvOnly(50, 15).need - kvOnly(50, 15).guess, WHEEL.kS * (1 - 15 / 50), 1e-12, 'kV only at 15');

// The arc formula, against 20,000 tiny straight steps.
for (const [dx, dy, dh] of [[300, 0, 1.2], [100, -40, -0.7], [50, 20, 0]]) { let [x, y, h] = [10, 20, 0.4]; const n = 20000; for (let i = 0; i < n; i++) { const m = h + dh / n / 2; x += (dx * Math.cos(m) - dy * Math.sin(m)) / n; y += (dx * Math.sin(m) + dy * Math.cos(m)) / n; h += dh / n; } const p = arc([10, 20, 0.4], dx, dy, dh); near(p[0], x, 1e-4, 'arc x'); near(p[1], y, 1e-4, 'arc y'); }
// Laps close, and right numbers give no miss.
{ const r = drift({}, 2), e = r.at(-1); near(e.real[0], 0, 1e-6, 'lap x'); near(e.real[1], 0, 1e-6, 'lap y'); near(e.real[2], 4 * Math.PI, 1e-9, 'lap turn'); near(Math.max(...r.map(q => q.miss)), 0, 1e-6, 'no fault'); }
const most = (w, laps) => Math.max(...drift(w, laps).map(q => q.miss));
// Counts per mm: the miss is the fraction times the distance from the start, so it cancels on the way back.
near(drift({ counts: 0.005 }, 1).at(-1).miss, 0, 0.5, 'counts cancel'); { const r = drift({ counts: 0.005 }, 1), far = Math.max(...r.map(q => Math.hypot(q.real[0], q.real[1]))); near(most({ counts: 0.005 }, 1), 0.005 * far, 1.5, 'counts at the far side'); }
// Pod offset: at most twice the offset, however far you drive. Track width: nothing.
near(most({ offset: 30 }, 1), 60, 0.1, 'offset'); near(most({ offset: 30 }, 5), 60, 0.1, 'offset after 5 laps'); assert.equal(most({ track: 30 }, 5) < 1e-6, true);
// Heading scale keeps growing. The turn itself: 1% over one lap is 3.6 degrees.
assert.ok(most({ heading: 0.01 }, 4) > 3 * most({ heading: 0.01 }, 1)); near((drift({ heading: 0.01 }, 1).at(-1).says[2] - 2 * Math.PI) * 180 / Math.PI, 3.6, 1e-6, 'heading per lap');

// Swing around a tag, against turning the point directly.
for (const [z, d] of [[2, 15], [1.2, 2.5], [3, 20]]) { const r = d * Math.PI / 180; near(swing(z, d), Math.hypot(z * 1000 * (1 - Math.cos(r)), z * 1000 * Math.sin(r)), 1e-6, 'swing'); }
// One pixel, against asking the camera formula twice. The short formula is within 4%.
for (const [z, s] of [[2, 0.1651], [3.6, 0.1651], [2, 0.08255]]) { const p = 1200 * s / z, real = 1200 * s / (p - 0.5) - 1200 * s / (p + 0.5); near(pixel(z, 1200, s) / real, 1, 0.04, 'pixel'); }
// The jump of December 11 was 252 degrees per second, so a higher speed limit alone does not catch it.
assert.equal(reach(0, 300), 0); assert.ok(12.6 < reach(0.05, 253) && 12.6 > reach(0.05, 251)); assert.ok(12.6 > reach(0.05, 600, 3000));
// Clean runs, counted with made-up coin tosses.
{ let s = 1, clean = 0; const rnd = () => (s = s * 48271 % 2147483647) / 2147483647, N = 200000; for (let i = 0; i < N; i++) { let ok = true; for (let k = 0; k < 5; k++) if (rnd() < 0.25) ok = false; clean += ok; } near(clean / N, lucky(0.25, 5), 0.004, 'luck'); }
for (const r of [1 / 2, 1 / 4, 1 / 12]) { const n = runsFor(r); assert.ok(lucky(r, n) <= 0.05 && lucky(r, n - 1) > 0.05); }
console.log('figures: every formula agrees with its second check');
