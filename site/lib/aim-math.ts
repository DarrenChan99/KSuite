/** The sums behind the figures in components/figures-aim.tsx. No React here: scripts/aim.test.mjs checks them a second way. */
const rad = Math.PI / 180;

/** A level square tag, side s, centre x to the right and z ahead of the camera, turned by yaw degrees.
 *  Its four corners in pixels from the middle of the picture, going round from the top left. Size and distance in the same unit. */
export const corners = (yaw: number, x: number, z: number, s: number, f: number): [number, number][] =>
  ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => { const Z = z + i * s / 2 * Math.sin(yaw * rad); return [f * (x + i * s / 2 * Math.cos(yaw * rad)) / Z, f * j * s / 2 / Z]; });
/** Reprojection error: root mean square distance, in pixels, between two sets of corners. */
export const reprojection = (a: [number, number][], b: [number, number][]) => Math.sqrt(a.reduce((t, p, i) => t + (p[0] - b[i][0]) ** 2 + (p[1] - b[i][1]) ** 2, 0) / a.length);

function solve3(A: number[][], b: number[]) {
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) if (r !== c) { const k = M[r][c] / M[c][c]; M[r] = M[r].map((v, j) => v - k * M[c][j]); }
  return M.map((r, i) => r[3] / r[i]);
}
/** The second answer: start from the tag turned the other way and slide downhill until the corners fit as well as they can.
 *  err is its reprojection error in pixels. own is false when the fit slides back to the truth instead of stopping there.
 *  Then there is no separate second answer, and what comes back is the best fit with the turn held the other way. */
export function otherAnswer(yaw: number, z: number, s: number, f: number): { yaw: number; x: number; z: number; err: number; own: boolean } {
  const free = fit(yaw, z, s, f, false), slid = Math.abs(yaw) > 0.5 && Math.sign(free.yaw) === Math.sign(yaw);
  return slid ? { ...fit(yaw, z, s, f, true), own: false } : { ...free, own: true };
}
function fit(yaw: number, z: number, s: number, f: number, hold: boolean) {
  const seen = corners(yaw, 0, z, s, f), miss = ([a, x, d]: number[]) => corners(a, x, d, s, f).flatMap((p, i) => [p[0] - seen[i][0], p[1] - seen[i][1]]), cost = (r: number[]) => r.reduce((t, v) => t + v * v, 0);
  let p = [-yaw, 0, z], r = miss(p), damp = 1e-3;
  for (let k = 0; k < 200 && damp < 1e9; k++) {
    const J = [1e-4, 1e-6, 1e-6].map((h, i) => { const q = [...p]; if (!(hold && i === 0)) q[i] += h; return miss(q).map((v, n) => (v - r[n]) / h); });
    const A = J.map((a, i) => J.map((b, j) => hold && i === 0 && j === 0 ? 1 : a.reduce((t, v, n) => t + v * b[n], 0) * (i === j ? 1 + damp : 1))), g = J.map(a => -a.reduce((t, v, n) => t + v * r[n], 0));
    const step = solve3(A, g), q = p.map((v, i) => v + step[i]), next = miss(q);
    if (cost(next) < cost(r)) { p = q; r = next; damp /= 4; } else damp *= 8;
  }
  return { yaw: p[0], x: p[1], z: p[2], err: Math.sqrt(cost(r) / 4) };
}

/** Every turn-by-360 copy of the wanted angle that is inside the limits, and of those the one closest to now. NaN when none is. */
export function reachable(want: number, now: number, lo: number, hi: number) {
  let best = NaN;
  for (let k = -2; k <= 2; k++) { const a = want + 360 * k; if (a >= lo && a <= hi && !(Math.abs(a - now) >= Math.abs(best - now))) best = a; }
  return best;
}
/** A turret following a goal that circles the robot once every `seconds`, turning at most `rate` degrees per second. One row each 20 ms. */
export function turretRun(seconds: number, lo = -170, hi = 170, rate = 300) {
  const out: { t: number; goal: number; want: number; at: number }[] = []; let at = 0;
  for (let i = 0; i <= seconds * 50; i++) {
    const t = i / 50, goal = 360 * t / seconds, want = reachable(goal, at, lo, hi);
    if (!Number.isNaN(want)) at += Math.max(-rate / 50, Math.min(rate / 50, want - at)); // in the blind spot it stays put
    out.push({ t, goal, want, at });
  }
  return out;
}
