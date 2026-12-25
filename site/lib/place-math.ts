/** The sums behind the position, path and autonomous figures. No React here, so scripts/place.test.mjs can check each one a second way. x is forward, y is left, turns are counterclockwise and in radians unless a name says deg. */
export type XY = [x: number, y: number];
export type Pose3 = [x: number, y: number, h: number];
const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

// ---- position ----
/** A step seen from the robot (forward, left) as a step on the field. */
export const toField = ([f, l]: XY, h: number): XY => [f * Math.cos(h) - l * Math.sin(h), f * Math.sin(h) + l * Math.cos(h)];
/** The same turn backwards: a field step as the robot sees it. */
export const toRobot = ([x, y]: XY, h: number): XY => toField([x, y], -h);

/** Where three pods sit, in mm. yL and yR are how far left of the tracking point the forward pods are, xS how far ahead the sideways pod is. */
export type Pods = { yL: number; yR: number; xS: number };
/** What each pod reads when the robot makes one small step. */
export const podReads = ([dx, dy, dh]: Pose3, p: Pods) => ({ left: dx - p.yL * dh, right: dx - p.yR * dh, side: dy + p.xS * dh });
/** And back: the step, from the three readings. */
export const threeWheel = (r: { left: number; right: number; side: number }, p: Pods): Pose3 => { const w = p.yL - p.yR, dh = (r.right - r.left) / w; return [(p.yL * r.right - p.yR * r.left) / w, r.side - p.xS * dh, dh]; };
/** Two pods, with the turn from a gyro. */
export const twoWheel = (forward: number, side: number, dh: number, yF: number, xS: number): Pose3 => [forward + yF * dh, side - xS * dh, dh];

/** One step along the arc. Close to zero turn it uses the first terms of the series, so nothing is divided by zero. */
export function arcStep([x, y, h]: Pose3, [dx, dy, dh]: Pose3): Pose3 {
  const small = Math.abs(dh) < 1e-6, s = small ? 1 - dh * dh / 6 : Math.sin(dh) / dh, c = small ? dh / 2 : (1 - Math.cos(dh)) / dh, [a, b] = toField([s * dx - c * dy, c * dx + s * dy], h);
  return [x + a, y + b, h + dh];
}
/** A straight step in the direction the robot faced at the start (part 0) or halfway through (part 0.5). */
export const straightStep = ([x, y, h]: Pose3, [dx, dy, dh]: Pose3, part = 0): Pose3 => { const [a, b] = toField([dx, dy], h + dh * part); return [x + a, y + b, h + dh]; };
/** Drives a circular corner in n equal loops and returns every place the maths thinks it was. */
export function corner(n: number, radius: number, turn: number, how: 'arc' | 'start' | 'middle'): Pose3[] {
  const one: Pose3 = [radius * turn / n, 0, turn / n], out: Pose3[] = [[0, 0, 0]];
  for (let i = 0; i < n; i++) out.push(how === 'arc' ? arcStep(out[i], one) : straightStep(out[i], one, how === 'middle' ? 0.5 : 0));
  return out;
}

/** An angle in degrees brought into -180 up to 180. */
export const wrap = (deg: number) => deg - 360 * Math.round(deg / 360);
/** What odometry draws when the robot spins in place and the pod offsets are wrong by (ex, ey) mm. Same step rule, many small steps. */
export function spinTrace(ex: number, ey: number, turn = 2 * Math.PI, n = 120): XY[] {
  let p: Pose3 = [0, 0, 0]; const out: XY[] = [[0, 0]], d = turn / n;
  for (let i = 0; i < n; i++) { p = arcStep(p, [ey * d, -ex * d, d]); out.push([p[0], p[1]]); }
  return out;
}
/** Encoder ticks for each mm a wheel rolls. */
export const ticksPerMm = (ticksPerTurn: number, diameter: number) => ticksPerTurn / (Math.PI * diameter);

/** Two guesses of one number, each with its spread. gain is how far to move from the first towards the second. */
export function blend(a: number, sa: number, b: number, sb: number) { const gain = sa * sa / (sa * sa + sb * sb); return { gain, at: a + gain * (b - a), spread: Math.sqrt((1 - gain) * sa * sa) }; }
export const bell = (x: number, at: number, spread: number) => Math.exp(-(((x - at) / spread) ** 2) / 2) / (spread * Math.sqrt(2 * Math.PI));

/** Mecanum wheels to robot motion, all in mm of wheel travel. reach is half the wheelbase plus half the track width. */
export const mecanum = (fl: number, fr: number, bl: number, br: number, reach: number): Pose3 => [(fl + fr + bl + br) / 4, (-fl + fr + bl - br) / 4, (-fl + fr - bl + br) / (4 * reach)];
export const wheels = ([f, l, t]: Pose3, reach: number) => ({ fl: f - l - reach * t, fr: f + l + reach * t, bl: f + l - reach * t, br: f - l + reach * t });

// ---- paths ----
/** Time to cover a distance (or an angle) from rest to rest, with a top speed and one limit for speeding up and slowing down. */
export function moveTime(d: number, v: number, a: number) { const top = Math.min(v, Math.sqrt(a * d)); return { top, time: top < v ? 2 * Math.sqrt(d / a) : d / v + v / a, flat: Math.max(0, d - v * v / a) / v }; }
/** Where the plan says you are at time t, and how fast. */
export function planAt(t: number, d: number, v: number, a: number) {
  const { top, time, flat } = moveTime(d, v, a), up = top / a; if (t <= 0) return { s: 0, v: 0 }; if (t >= time) return { s: d, v: 0 };
  if (t < up) return { s: a * t * t / 2, v: a * t }; if (t < up + flat) return { s: a * up * up / 2 + top * (t - up), v: top };
  const left = time - t; return { s: d - a * left * left / 2, v: a * left };
}

export type Four = [XY, XY, XY, XY];
const mix = (p: Four, k: number[]): XY => [sum(p.map((q, i) => q[0] * k[i])), sum(p.map((q, i) => q[1] * k[i]))];
export const bezier = (p: Four, t: number) => { const u = 1 - t; return mix(p, [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3]); };
export const bezierV = (p: Four, t: number) => { const u = 1 - t; return mix(p, [-3 * u * u, 3 * u * u - 6 * u * t, 6 * u * t - 3 * t * t, 3 * t * t]); };
export const bezierA = (p: Four, t: number) => { const u = 1 - t; return mix(p, [6 * u, 6 * t - 12 * u, 6 * u - 12 * t, 6 * t]); };
/** A Hermite curve gives two ends and the velocity at each. This finds the Bezier points that draw the same curve. */
export const hermite = (a: XY, va: XY, b: XY, vb: XY): Four => [a, [a[0] + va[0] / 3, a[1] + va[1] / 3], [b[0] - vb[0] / 3, b[1] - vb[1] / 3], b];
/** Bend of a curve: 1 over the radius. Positive bends left. */
export const bend = (v: XY, a: XY) => (v[0] * a[1] - v[1] * a[0]) / Math.hypot(...v) ** 3;
/** Fastest you can take a bend: sideways grip, and the outside wheel running out of speed. Radius in m, grip in m/s², speeds in m/s, reach in m. */
export const cornerSpeed = (radius: number, grip: number, wheelTop: number, reach: number) => ({ grip: Math.sqrt(grip * radius), wheel: wheelTop / (1 + reach / radius) });

/** Bend of the circle that leaves along the robot's nose and passes through a point (forward, left) of the robot. */
export const chase = ([f, l]: XY) => 2 * l / (f * f + l * l);
/** The last point where a circle round the robot meets the path, from piece `from` on. With no meeting point, the nearest point of the path. */
export function lookAhead(path: XY[], [x, y]: XY, r: number, from = 0): { at: XY; i: number } {
  let hit: { at: XY; i: number } | undefined, near = { at: path[0], i: from }, best = Infinity;
  for (let i = from; i < path.length - 1; i++) {
    const [ax, ay] = path[i], dx = path[i + 1][0] - ax, dy = path[i + 1][1] - ay, fx = ax - x, fy = ay - y, A = dx * dx + dy * dy, B = 2 * (fx * dx + fy * dy), D = B * B - 4 * A * (fx * fx + fy * fy - r * r);
    const u = Math.max(0, Math.min(1, -B / (2 * A))), d = Math.hypot(fx + u * dx, fy + u * dy); if (d < best) { best = d; near = { at: [ax + u * dx, ay + u * dy], i }; }
    if (D >= 0) { const k = (-B + Math.sqrt(D)) / (2 * A); if (k >= 0 && k <= 1) hit = { at: [ax + k * dx, ay + k * dy], i }; }
  }
  const end = path.at(-1)!; return Math.hypot(end[0] - x, end[1] - y) <= r ? { at: end, i: path.length - 2 } : hit ?? near;
}
/** A robot that can only drive forward and steer, chasing the point. tightest is the smallest radius it can turn. */
export function pursue(path: XY[], start: Pose3, r: number, step = 10, tightest = 120) {
  let p = start, i = 0; const out: Pose3[] = [p], end = path.at(-1)!;
  for (let k = 0; k < 900 && Math.hypot(end[0] - p[0], end[1] - p[1]) > step; k++) {
    const t = lookAhead(path, [p[0], p[1]], r, i); i = Math.max(i, Math.min(t.i, i + 1)); const c = Math.max(-1 / tightest, Math.min(1 / tightest, chase(toRobot([t.at[0] - p[0], t.at[1] - p[1]], p[2]))));
    p = arcStep(p, [step, 0, c * step]); out.push(p);
  }
  return out;
}
/** Distance from a point to the nearest place on a path made of straight pieces. */
export const offPath = (path: XY[], [x, y]: XY) => Math.min(...path.slice(1).map((b, i) => { const a = path[i], dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(a[0] + u * dx - x, a[1] + u * dy - y); }));
/** An error (target minus robot) split along a path direction and across it. Positive across means the target is to the left. */
export const split = ([ex, ey]: XY, dir: number) => ({ along: ex * Math.cos(dir) + ey * Math.sin(dir), across: -ex * Math.sin(dir) + ey * Math.cos(dir) });

/** Distance to stop: what you cover before the brakes act, and then while they do. m, m/s, m/s², s. */
export const stopIn = (v: number, a: number, wait = 0) => v * wait + v * v / (2 * a);
/** Fastest you may go with d left. */
export const mayGo = (d: number, a: number, wait = 0) => Math.sqrt((a * wait) ** 2 + 2 * a * Math.max(0, d)) - a * wait;

export type Block = { x: number; y: number; w: number; h: number };
/** Squares whose middle is closer than `margin` to a block, or to the wall. Sizes are in squares. */
export const blocked = (cols: number, rows: number, blocks: Block[], margin: number) => Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => { const x = c + 0.5, y = r + 0.5; return Math.min(x, y, cols - x, rows - y) < margin || blocks.some(b => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)) < margin || (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)); }));
/** A* on a grid. Straight steps cost 1, slanted ones √2, and it never cuts a corner. Set guess to 0 and it becomes Dijkstra. */
export function astar(shut: boolean[][], from: XY, to: XY, guess = 1) {
  const rows = shut.length, cols = shut[0].length, id = (c: number, r: number) => r * cols + c, g = new Map<number, number>(), back = new Map<number, number>(), done = new Set<number>(), open = new Set<number>();
  const free = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && !shut[r][c], h = (n: number) => { const a = Math.abs(n % cols - to[0]), b = Math.abs(Math.floor(n / cols) - to[1]); return guess * (Math.max(a, b) + (Math.SQRT2 - 1) * Math.min(a, b)); };
  const s = id(...from), e = id(...to); if (!free(...from) || !free(...to)) return { path: null, cost: Infinity, seen: 0 }; g.set(s, 0); open.add(s);
  while (open.size) {
    let n = -1, f = Infinity; for (const k of open) { const v = g.get(k)! + h(k); if (v < f - 1e-12) { f = v; n = k; } } open.delete(n); done.add(n);
    if (n === e) { const path: XY[] = []; for (let k: number | undefined = e; k !== undefined; k = back.get(k)) path.unshift([k % cols, Math.floor(k / cols)]); return { path, cost: g.get(e)!, seen: done.size }; }
    const c = n % cols, r = Math.floor(n / cols);
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) { if (!dc && !dr || !free(c + dc, r + dr) || !free(c + dc, r) || !free(c, r + dr)) continue; const m = id(c + dc, r + dr), cost = g.get(n)! + Math.hypot(dc, dr); if (!done.has(m) && cost < (g.get(m) ?? Infinity) - 1e-12) { g.set(m, cost); back.set(m, n); open.add(m); } }
  }
  return { path: null, cost: Infinity, seen: done.size };
}

// ---- autonomous ----
/** Average points of steps done in order, where a failed step ends the run. */
export const expected = (steps: { p: number; points: number }[]) => { let alive = 1, total = 0; for (const s of steps) { alive *= s.p; total += alive * s.points; } return total; };
/** How often a risky extra must work before it is worth trying. */
export const worthIt = (gain: number, loss: number) => loss / (gain + loss);
/** Chance that every one of n steps works. */
export const allOf = (p: number, n: number) => p ** n;
export const perStep = (whole: number, n: number) => whole ** (1 / n);
/** Chance of k or more good runs out of n. */
export function atLeast(k: number, n: number, p: number) { let c = 1, s = 0; for (let i = 0; i <= n; i++) { if (i >= k) s += c * p ** i * (1 - p) ** (n - i); c = c * (n - i) / (i + 1); } return s; }
/** The success rates that k good runs out of n leave open, at 95%. Below low, a result this good would come up under 1 time in 40. Above high, a result this bad would. */
export function openRates(k: number, n: number, out = 0.025) {
  const solve = (f: (p: number) => boolean) => { let a = 0, b = 1; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (f(m)) a = m; else b = m; } return (a + b) / 2; };
  return { low: k ? solve(p => atLeast(k, n, p) < out) : 0, high: k < n ? solve(p => 1 - atLeast(k + 1, n, p) > out) : 1 };
}

/** A 2 m drive where something holds the robot still at 0.8 s. clock: the target keeps moving on a stopwatch and the robot chases it with a little spare speed. Otherwise the target waits for the robot. Example robot: plan 1.5 m/s and 2 m/s², real limits 1.8 m/s and 3 m/s². */
export const HOLD = { d: 2, v: 1.5, a: 2, top: 1.8, push: 3, at: 0.8 };
export function held(seconds: number, clock: boolean, dt = 0.002) {
  const H = HOLD, line: XY[] = [[0, 0]]; let s = 0, v = 0, t = 0, gap = 0;
  while (t < 6 && (H.d - s > 0.005 || v > 0.02)) {
    const stuck = t >= H.at && t < H.at + seconds, plan = planAt(t, H.d, H.v, H.a), want = clock ? Math.min(H.top, Math.max(0, plan.v + 6 * (plan.s - s))) : Math.min(H.v, v + H.a * dt, mayGo(H.d - s, H.a));
    v = stuck ? 0 : clock ? Math.max(v - H.push * 2 * dt, Math.min(v + H.push * dt, want)) : want; s += v * dt; t += dt; if (clock) gap = Math.max(gap, plan.s - s); line.push([t, s]);
  }
  return { line, time: t, gap };
}
