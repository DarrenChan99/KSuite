// The math behind figures-learn.tsx. Every motor, piece and noise number here is invented unless a comment says where it came from.
// Checked by scripts/learn.test.mjs.

/** The same seed gives the same noise, so a drawing stays put and the server and browser agree. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const flat = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { flat, between: (lo: number, hi: number) => lo + (hi - lo) * flat(), normal: () => Math.sqrt(-2 * Math.log(flat() || 1e-12)) * Math.cos(2 * Math.PI * flat()) };
}
export const rms = (x: number[]) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / (x.length || 1));

// ---- system identification ----

export type Gains = { kS: number; kV: number; kA: number };
/** The invented mechanism: volts, turns per second, turns per second squared. */
export const TRUE: Gains = { kS: 1.2, kV: 0.15, kA: 0.08 };
export const DT = 0.02;
export type Test = 'ramp' | 'step' | 'unseen';
export type Trouble = 'none' | 'sag' | 'coarse' | 'still';
/** The volts the code asks for. The third run is a different shape, kept out of the fit. */
export const asked = (test: Test, t: number) => test === 'ramp' ? Math.min(7, t) : test === 'step' ? (t < 0.2 ? 0 : 6) : t < 0.2 ? 0 : t < 1.6 ? 4.5 : t < 3 ? 2.6 : 5.5;
export const LENGTH: Record<Test, number> = { ramp: 7, step: 2.5, unseen: 4.5 };
/** Speed of a mechanism with these gains, spinning one way, under these volts. */
export function drive(g: Gains, volts: number[], dt = DT) {
  const out: number[] = []; let v = 0; const n = 20, h = dt / n;
  for (const V of volts) { out.push(v); for (let i = 0; i < n; i++) v = Math.max(0, v + (V - g.kS - g.kV * v) / Math.max(g.kA, 0.004) * h); }
  return out;
}
export type Log = { t: number[]; V: number[]; v: number[] };
/** One logged run. `V` is what the log believes was applied, `v` is what the sensor said. */
export function record(test: Test, trouble: Trouble = 'none', seed = 1, truth = TRUE, noise = 0.25): Log {
  const r = rng(seed * 97 + test.length), t = Array.from({ length: Math.round(LENGTH[test] / DT) }, (_, i) => i * DT), V = t.map(s => asked(test, s));
  // a tired battery: the motor gets less than asked, and less still the harder it works
  const real = drive(truth, trouble === 'sag' ? V.map(x => x * (0.92 - 0.012 * x)) : V);
  const v = real.map(x => { const read = x + noise * r.normal(); return trouble === 'coarse' ? Math.round(read / 4) * 4 : read; });
  return { t, V, v };
}
/** Solves a small square system by elimination. */
function solve(A: number[][], b: number[]) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; for (let k = i + 1; k < n; k++) { const m = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= m * M[i][j]; } }
  const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) x[i] = (M[i][n] - M[i].slice(i + 1, n).reduce((s, a, j) => s + a * x[i + 1 + j], 0)) / M[i][i];
  return x as number[];
}
/** Least squares on V = kS + kV v + kA a. Acceleration comes from the speed 5 samples either side. Samples slower than `moving` are dropped. */
export function fit(logs: Log[], moving = 1, k = 5): Gains {
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
  for (const { V, v } of logs) for (let i = k; i < v.length - k; i++) {
    if (v[i] < moving) continue;
    const x = [1, v[i], (v[i + k] - v[i - k]) / (2 * k * DT)];
    for (let p = 0; p < 3; p++) { for (let q = 0; q < 3; q++) A[p][q] += x[p] * x[q]; b[p] += x[p] * V[i]; }
  }
  const [kS, kV, kA] = solve(A, b); return { kS, kV, kA };
}
/** Run the model forward from the logged volts and compare with the logged speed. Turns per second. */
export function misses(g: Gains, log: Log) { const sim = drive(g, log.V); return sim.map((s, i) => log.v[i] - s); }

// ---- iterative learning ----

/** y[t] = a y[t-1] + (1 - a) p u[t - delay]: a mechanism that lags and answers late. */
export type Plant = { a: number; delay: number; p: number };
export const PLANT: Plant = { a: 0.8, delay: 3, p: 1 };
export const N = 100;
/** Speed wanted over one 2 s move, sampled every 20 ms. */
export const WANT = Array.from({ length: N }, (_, t) => t < 5 ? 0 : t < 30 ? 0.5 - 0.5 * Math.cos(Math.PI * (t - 5) / 25) : t < 65 ? 1 : t < 90 ? 0.5 + 0.5 * Math.cos(Math.PI * (t - 65) / 25) : 0);
/** Q: a smoothing filter run over the whole finished run, so it adds no lag. [1 2 1]/4 twice. */
export function smooth(x: number[]) { let y = x; for (let k = 0; k < 2; k++) y = y.map((v, i) => (y[Math.max(0, i - 1)] + 2 * v + y[Math.min(y.length - 1, i + 1)]) / 4); return y; }
export type Learn = { gain: number; random: number; lead: number; filter: boolean; runs?: number; plant?: Plant; want?: number[]; seed?: number };
/** Drive the same move again and again. `random` from 0 to 1 moves the error from the same-every-time kind to the fresh-every-time kind. */
export function learn({ gain, random, lead, filter, runs = 10, plant = PLANT, want = WANT, seed = 3 }: Learn) {
  const n = want.length, r = rng(seed), out: { y: number[]; e: number[]; miss: number }[] = []; let u = want.slice();
  for (let k = 0; k <= runs; k++) {
    let y = 0; const seen: number[] = [];
    for (let t = 0; t < n; t++) {
      y = plant.a * y + (1 - plant.a) * plant.p * (t >= plant.delay ? u[t - plant.delay] : 0);
      // the same drag in the same part of every move, plus noise that is new every run
      const same = t > 40 && t < 75 ? -0.3 * (1 - random) * Math.sin(Math.PI * (t - 40) / 35) : 0;
      seen.push(y + same + 0.12 * random * r.normal());
    }
    const e = want.map((w, t) => w - seen[t]); out.push({ y: seen, e, miss: rms(e) });
    const next = u.map((x, t) => x + gain * (t + lead < n ? e[t + lead] : 0));
    u = filter ? smooth(next) : next;
  }
  return out;
}
/** The largest |Q (1 - gain z^lead P)| over all frequencies. Under 1 means every run's repeating error is smaller than the last. */
export function worst(gain: number, lead: number, filter: boolean, plant = PLANT, steps = 720) {
  let top = 0;
  for (let i = 0; i <= steps; i++) {
    const w = Math.PI * i / steps, dr = 1 - plant.a * Math.cos(w), di = plant.a * Math.sin(w), m = dr * dr + di * di, c = Math.cos((lead - plant.delay) * w), s = Math.sin((lead - plant.delay) * w), g = gain * plant.p * (1 - plant.a) / m;
    // z^lead P = (1 - a) p e^{jw(lead - delay)} conj(den) / |den|^2
    const re = 1 - g * (c * dr + s * di), im = -g * (s * dr - c * di), q = filter ? Math.cos(w / 2) ** 4 : 1;
    top = Math.max(top, q * Math.hypot(re, im));
  }
  return top;
}

// ---- current in a roller intake ----

/** goBILDA 5203 19.2:1 at 12 V, from the maker's table: 9.2 A stall, 24.3 kg·cm stall, 0.25 A and 312 RPM with no load. J and the pieces are invented. */
export const MOTOR = (() => { const R = 12 / 9.2, Kt = 24.3 * 0.0980665 / 9.2, Kv = 312 * Math.PI / 30 / (12 - 0.25 * R); return { R, Kt, Kv, drag: Kt * 0.25, J: 0.004 }; })();
export const POWER = 0.8, EVERY = 20, RUN = 1600;
/** The "empty run" the drawing compares with is one old log, not a perfect twin: taken on one battery, before the roller got stiffer. */
export const LOGGED = { battery: 12.6, friction: 0.7 };
type Push = { from: number; to: number; torque: number };
export type Roll = { I: number[]; free: number[]; rpm: number[]; piece: Push | null };
/** J dw/dt = Kt I - drag - load, I = (V - w/Kv) / R. One sample every 20 ms, with sensor noise. */
export function roll(pushes: Push[], battery: number, seed: number, piece: Push | null = null, noise = 0.12): Roll {
  const r = rng(seed), { R, Kt, Kv, drag, J } = MOTOR, I: number[] = [], free: number[] = [], rpm: number[] = []; let w = 0, w0 = 0;
  const amps = (speed: number, volts = battery) => (POWER * volts - speed / Kv) / R;
  for (let ms = 0; ms < RUN; ms++) {
    if (ms % EVERY === 0) { I.push(amps(w) + noise * r.normal()); free.push(amps(w0, LOGGED.battery)); rpm.push(w * 30 / Math.PI); }
    let load = drag; for (const p of pushes) if (ms >= p.from && ms < p.to) load += p.torque * Math.min(1, (ms - p.from) / 30, (p.to - ms) / 30);
    w = Math.max(0, w + (Kt * amps(w) - load) / J / 1000); w0 += (Kt * amps(w0, LOGGED.battery) - drag * LOGGED.friction) / J / 1000;
  }
  return { I, free, rpm, piece };
}
const touch = (r: ReturnType<typeof rng>): Push => { const from = Math.round(r.between(550, 950) / 20) * 20; return { from, to: from + Math.round(r.between(140, 320)), torque: r.between(0.14, 0.6) }; };
const bumps = (r: ReturnType<typeof rng>): Push[] => Array.from({ length: Math.floor(r.between(0, 3)) }, () => { const from = r.between(400, 1400); return { from, to: from + r.between(60, 130), torque: r.between(0.08, 0.42) }; });
/** Labelled runs, like a team would log: half with a piece, half without. Both halves get the odd bump. */
export function batch(each = 30) {
  return Array.from({ length: each * 2 }, (_, i) => { const r = rng(1000 + i), battery = r.between(12, 13.2), p = i < each ? touch(r) : null; return roll(p ? [p, ...bumps(r).filter(b => b.to < p.from || b.from > p.to)] : bumps(r), battery, 5000 + i, p); });
}
export const SHOW = {
  piece: () => roll([{ from: 760, to: 1040, torque: 0.45 }], 12.6, 11, { from: 760, to: 1040, torque: 0.45 }),
  empty: () => roll([{ from: 620, to: 700, torque: 0.3 }, { from: 1150, to: 1230, torque: 0.22 }], 12.6, 12),
  jam: () => roll([{ from: 760, to: RUN, torque: 3 }], 12.6, 13, { from: 760, to: RUN, torque: 3 }),
  tired: () => roll([{ from: 760, to: 1040, torque: 0.45 }], 10.8, 11, { from: 760, to: 1040, torque: 0.45 }),
};
/** CUSUM: add up what is over the allowance, never going below zero. In amp-seconds. */
export function cusum(x: number[], allowance: number, dt = EVERY / 1000) { let s = 0; return x.map(v => s = Math.max(0, s + (v - allowance) * dt)); }
export const ALLOW = 0.5;
/** What gets compared with the threshold. 0: raw current. 1: current minus the logged empty run. 2: a running total of that. */
export const signal = (r: Roll, how: number) => { if (!how) return r.I; const extra = r.I.map((x, i) => x - r.free[i]); return how === 1 ? extra : cusum(extra, ALLOW); };
const need = (holdMs: number) => Math.floor(holdMs / EVERY) + 1;
/** First sample, from `from` on, where the signal has been over the threshold for the hold time. -1 if never. */
export function detect(x: number[], threshold: number, holdMs: number, from = 0) {
  let run = 0; for (let i = from; i < x.length; i++) { run = x[i] > threshold ? run + 1 : 0; if (run >= need(holdMs)) return i; } return -1;
}
/** The highest level the signal stayed over for the whole hold time. `detect` fires exactly when this is over the threshold. */
export function held(x: number[], holdMs: number, from = 0) {
  const n = need(holdMs); let best = -Infinity; for (let i = from; i + n <= x.length; i++) { let low = Infinity; for (let j = i; j < i + n; j++) low = Math.min(low, x[j]); best = Math.max(best, low); } return best;
}
/** One number per run: with a piece, look from the touch on. Without one, look at the whole run. */
export const scores = (runs: Roll[], holdMs: number, how: number) => ({
  piece: runs.filter(r => r.piece).map(r => held(signal(r, how), holdMs, Math.ceil(r.piece!.from / EVERY))),
  empty: runs.filter(r => !r.piece).map(r => held(signal(r, how), holdMs)),
});
