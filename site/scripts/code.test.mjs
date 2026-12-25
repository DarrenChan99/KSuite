// Works out every sum in lib/code-math.ts a second way. node scripts/code.test.mjs
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { transformSync } from 'esbuild';
const M = await import('data:text/javascript,' + encodeURIComponent(transformSync(readFileSync(new URL('../lib/code-math.ts', import.meta.url), 'utf8'), { loader: 'ts', format: 'esm' }).code));
let n = 0; const ok = (name, f) => { f(); n++; console.log('ok  ' + name); }, near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`), page = f => readFileSync(new URL(`../content/library/${f}.mdx`, import.meta.url), 'utf8'), says = (f, ...t) => t.forEach(x => assert.ok(page(f).replace(/\$/g, '').includes(x), `${f} should say "${x}"`));
const L = { m: 3, r: 0.02, h: 0.9 };
ok('motor: ends of the line, and the peak found by search is half load', () => {
  near(M.motorAt(0).rpm, 5900, 1e-9); near(M.motorAt(1).rpm, 0, 1e-9); near(M.motorAt(0).amps, 0.3); near(M.motorAt(1).amps, 11);
  let best = 0; for (let i = 0; i <= 1000; i++) if (M.motorAt(i / 1000).out > M.motorAt(best).out) best = i / 1000; near(best, 0.5, 1e-9);
  near(M.motorAt(0.5).out, 0.25 * 0.19 * 5900 / 9.549297, 1e-3); near(M.motorAt(0.5).out, 29.3, 0.05); // the dyno table says 29 W
  near(M.motorAt(0.5).amps, 5.65); near(M.motorAt(0.5).into, 67.8); near(M.motorAt(1).heat, 132); near(M.motorAt(0.5).out / M.motorAt(0.5).into, 0.43, 0.005); says('motor-curve', '29.3 W', '67.8 W', '43%');
});
ok('motor: energy never appears from nowhere', () => { for (let i = 0; i <= 100; i++) assert.ok(M.motorAt(i / 100).heat > 0); });
ok('lift: a search over ratios finds the formula, and work over time equals motor power', () => {
  let best = 1; for (let g = 1; g < 60; g += 0.01) if (M.lift(g, L).seconds < M.lift(best, L).seconds) best = g; near(best, M.fastest(L), 0.02); near(M.fastest(L), 6.2, 0.01);
  for (const g of [5, 13.7, 19.2, 50.9]) { const a = M.lift(g, L); near(3 * 9.81 * 0.9 / a.seconds, M.motorAt(a.load).out, 1e-9); }
  const a = M.lift(6.2, L), b = M.lift(19.2, L); near(a.seconds, 0.9, 0.01); near(a.amps, 5.65, 0.02); near(b.seconds, 1.67, 0.005); near(b.amps, 2.03, 0.005); assert.equal(M.lift(3, L).seconds, Infinity); says('gear-ratios', '6.2', '0.90 s', '1.67 s', '2.0 A', '5.7 A');
});
ok('drive: free speed and the force that slips a wheel', () => { near(5900 / 19.2, 307.3, 0.05); near(5900 / 19.2 / 60 * Math.PI * 4, 64.4, 0.05); says('gear-ratios', '307 RPM', '64 inches per second'); });
ok('battery: Ohm\'s law from the lost power, and the compensated motor voltage', () => { near(M.sag(13, 0.1, 20), 11); near((13 - M.sag(13, 0.1, 20)) * 20, 20 * 20 * 0.1); near(M.compensate(0.5, 13) * 13, 6); near(M.compensate(0.5, 10) * 10, 6); near(M.compensate(1, 11), 1); near(M.compensate(-0.9, 10), -1); near(M.compensate(0.8, 9.6), 1); says('battery-sag', '11 V', '0.462', '0.545'); near(M.compensate(.5, 13), .462, 5e-4); near(M.compensate(.5, 11), .545, 5e-4); });
ok('stick: no jump at the edge, full power at the end, same both ways', () => { near(M.stick(0.05, 0.05, 1), 0); near(M.stick(0.0501, 0.05, 1), 0, 2e-4); near(M.stick(1, 0.05, 3), 1); near(M.stick(-1, 0.2, 2), -1); for (const x of [0.1, 0.4, 0.9]) near(M.stick(-x, 0.05, 2), -M.stick(x, 0.05, 2)); near(M.stick(0.5, 0.05, 2), (0.45 / 0.95) ** 2); near(M.stick(0.5, 0.05, 2), 0.224, 5e-4); says('gamepads', '0.22'); });
ok('loop: counted by hand', () => { assert.equal(M.loop({ reads: 8, writes: 4, bulk: false }).ms, 24); assert.equal(M.loop({ reads: 8, writes: 4, bulk: true }).ms, 10); assert.equal(M.loop({ reads: 0, writes: 4, bulk: true }).ms, 8); near(1500 * 0.024, 36); near(1500 * 0.010, 15); says('loop-time', '24 ms', '10 ms', '36 mm', '15 mm'); });
ok('bisect: finds every possible first bad commit in no more than the promised tests', () => { for (const n of [2, 7, 16, 32, 100]) for (let bad = 1; bad <= n; bad++) { const r = M.bisect(n, bad); assert.equal(r.found, bad); assert.ok(r.tried.length <= M.bisectSteps(n)); } assert.equal(M.bisectSteps(32), 5); assert.equal(M.bisectSteps(100), 7); says('debug-method', '5 tests', 'at most 7'); });
ok('luck: 14 clean runs is the first count under 5%, by multiplying', () => { let p = 1, k = 0; while (p >= 0.05) { p *= 0.8; k++; } assert.equal(k, 14); says('debug-method', '14 clean runs'); near(1500 * 0.020, 30); says('how-a-robot-thinks', '30 mm'); });
ok('servo: pulse ends and middle, and 0.01 is 18 us', () => { near(M.pulse(0), 600); near(M.pulse(1), 2400); near(M.pulse(0.5), 1500); near(M.pulse(0.51) - M.pulse(0.5), 18, 1e-9); near(M.pulse(0.5, 500, 2500), 1500); near(300 * 1800 / 2000, 270); near(180 / 60 * 0.14, 0.42); says('servos', '0.42 s'); says('servos', '18 µs', '270'); });
ok('current: the time over the limit, found by stepping, matches the formula', () => { let t = M.RUN.start; while (M.currentAt(t) > 8) t += 1e-5; near(t - M.RUN.start, M.above(8), 2e-5); near(M.above(8), 0.065, 0.005); near(M.currentAt(2.4), 0.3 + 10.7 * 0.2, 1e-3); near(12 / 11, 1.09, 0.001); assert.equal(4 * 11, 44); says('current-and-stalls', '132 W', '44 A'); });
ok('units: ticks per inch by hand, field, and the short way round', () => { near(M.ticksPerInch(537.7, 4), 537.7 / 12.566370614, 1e-6); near(M.ticksPerInch(537.7, 4), 42.8, 0.05); near(5900 / 19.2, 307, 0.5); for (let a = -720; a <= 720; a += 7) { const w = M.wrap(a); assert.ok(w >= -180 && w < 180); near(Math.sin(w * Math.PI / 180), Math.sin(a * Math.PI / 180), 1e-9); near(Math.cos(w * Math.PI / 180), Math.cos(a * Math.PI / 180), 1e-9); } near(M.wrap(-170 - 170), 20); near(3580 / 25.4, 140.9, 0.05); says('units-and-signs', '42.8', '140.9', '340°', '20°'); });
ok('lift states: a press while busy is forgotten, and a jam either way ends', () => {
  // The SDK latches a press until it is asked about (GamepadStateChanges).
  const run = ask => { let latch = false, s = 0; const wasPressed = () => { const p = latch; latch = false; return p; }; for (let i = 0; i < 9; i++) { if (i === 0 || i === 2) latch = true; const p = ask === 'always' ? wasPressed() : s === 0 && wasPressed(); if (s === 0) { if (p) s = 1; } else if (i % 2 === 0) s = (s + 1) % 4; } return s; };
  assert.equal(run('always'), 0); assert.notEqual(run('only when waiting'), 0);
  const java = page('state-machines'); assert.ok(java.indexOf('gamepad2.xWasPressed()') < java.indexOf('switch (state)')); assert.equal(java.split('inState.seconds() > 2.0').length, 3);
  assert.match(readFileSync(new URL('../components/figures-code.tsx', import.meta.url), 'utf8'), /'took too long', \[null, 3, null, 0\]/);
});
ok('jam: letting go must last, or the motor sits at stall nearly all the time', () => {
  const stalled = latch => { let since = 0, jam = false, on = true, hot = 0; for (let i = 0; i < 500; i++) { if (!on) since = 0; const over = since > 0.3; jam = latch ? jam || over : over; on = !jam; if (on) hot++; since += 0.02; } return hot / 500; };
  assert.ok(stalled(false) > 0.9); assert.ok(stalled(true) < 0.05); assert.match(page('current-and-stalls'), /if \(sinceNormal\.seconds\(\) > 0\.3\) jammed = true;/);
});
ok('battery picture: stays where the code on the page can correct', () => { const floor = +page('battery-sag').match(/Math\.max\(volts, (\d+)\)/)[1], pic = readFileSync(new URL('../components/concepts.tsx', import.meta.url), 'utf8'); assert.ok(+pic.match(/set=\{setU\} min=\{([\d.]+)\}/)[1] >= floor); });
console.log(`${n} code and power checks passed.`);
