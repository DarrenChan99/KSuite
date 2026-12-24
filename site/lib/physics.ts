/** The sums behind the library's figures. No React here, so scripts/figures.test.mjs can check every one. */

/** Kalipso's wheel, measured December 23, 2026 (one wheel, one run). The K Dash simulator uses the same three numbers. Speed in motor turns per second, power from 0 to 1 at 12 V. */
export const WHEEL = { kS: 0.17607, kV: 0.01246, kA: 0.02177 };
const rad = Math.PI / 180;

type Spin = { kS: number; kV: number; kP: number; target: number; volts?: number; seconds?: number; ball?: number; hub?: boolean };
/**
 * Spin-up of that wheel, stepped 1 ms at a time. Same equation as dash/sim FlywheelOp.
 * hub: false reads the true speed every 10 ms. true copies the fake motor in tune/test/java/org/ksuite/tune/FakeMotor.java: a 20 ms loop, speed counted over 50 ms, power acting one loop late.
 */
export function spin({ kS, kV, kP, target, volts = 12, seconds = 6, ball = 4, hub = false }: Spin): [number, number][] {
  const out: [number, number][] = [], loop = hub ? 20 : 10; let v = 0, turns = 0, counted = 0, seen = 0, power = 0, next = 0;
  for (let ms = 0; ms <= seconds * 1000; ms++) {
    if (ms === ball * 1000) v *= 0.86;
    if (ms % 10 === 0) out.push([ms / 1000, v]);
    if (hub && ms && ms % 50 === 0) { seen = (turns - counted) / 0.05; counted = turns; }
    if (ms % loop === 0) { if (hub) power = next; next = Math.max(0, Math.min(1, kS + kV * target + kP * (target - (hub ? seen : v)))); if (!hub) power = next; }
    const push = power * volts / 12; v = Math.max(0, v + (push - (v > 0.01 ? WHEEL.kS : Math.min(WHEEL.kS, push)) - WHEEL.kV * v) / WHEEL.kA * 0.001); turns += v * 0.001;
  }
  return out;
}
/** Leftover error with kP alone: the power the guess missed, over kP + the wheel's real kV. */
export const leftover = (kS: number, kV: number, kP: number, target: number) => (WHEEL.kS - kS + (WHEEL.kV - kV) * target) / (kP + WHEEL.kV);
/** Speed the wheel settles at with the right kS and kV, when the battery is not at 12 V and the code does not correct for it. */
export const settled = (volts: number, kP: number, target: number) => { const u = volts / 12; return Math.max(0, (Math.min(u, u * (WHEEL.kS + (WHEEL.kV + kP) * target)) - WHEEL.kS) / (WHEEL.kV + (u * (WHEEL.kS + (WHEEL.kV + kP) * target) > u ? 0 : u * kP))); };

export type Pose = [x: number, y: number, h: number];
/** Two pods and a gyro. x is forward, y is left, both in mm, turns are in radians. */
export const PODS = { side: 120, ahead: -60 };
export type Wrong = { counts?: number; heading?: number; offset?: number; track?: number };
/** Move a pose along the arc the robot drove in one step. */
export function arc([x, y, h]: Pose, dx: number, dy: number, dh: number): Pose {
  const s = Math.abs(dh) < 1e-9 ? 1 : Math.sin(dh) / dh, c = Math.abs(dh) < 1e-9 ? 0 : (1 - Math.cos(dh)) / dh, a = s * dx - c * dy, b = c * dx + s * dy;
  return [x + a * Math.cos(h) - b * Math.sin(h), y + a * Math.sin(h) + b * Math.cos(h), h + dh];
}
/** One lap of a 2.4 m square with round corners, turning left, starting halfway along the bottom. */
export function lap(step = 10): [number, number][] {
  const r = 300, side = 1800, out: [number, number][] = [], line = (d: number) => { const n = Math.round(d / step); for (let i = 0; i < n; i++) out.push([d / n, 0]); }, turn = () => { const n = 48; for (let i = 0; i < n; i++) out.push([r * Math.PI / 2 / n, Math.PI / 2 / n]); };
  line(side / 2); turn(); line(side); turn(); line(side); turn(); line(side); turn(); line(side / 2); return out;
}
/**
 * Drives laps, reads the pods, and adds the readings up with one number wrong.
 * counts and heading are fractions (0.01 is 1% too much). offset and track are mm.
 */
export function drift(wrong: Wrong, laps: number) {
  let real: Pose = [0, 0, 0], says: Pose = [0, 0, 0], d = 0; const rows: { d: number; real: Pose; says: Pose; miss: number }[] = [{ d, real, says, miss: 0 }], one = lap();
  for (let k = 0; k < laps; k++) for (const [dx, dh] of one) {
    // A pod off to the side is carried along by the turn, so it reads more or less than the robot's centre moved.
    const podX = (dx - dh * PODS.side) * (1 + (wrong.counts ?? 0)), podY = (dh * PODS.ahead) * (1 + (wrong.counts ?? 0)), turn = dh * (1 + (wrong.heading ?? 0));
    // Track width is never read here, and that is the point: the gyro gives the turn.
    real = arc(real, dx, 0, dh); says = arc(says, podX + turn * (PODS.side + (wrong.offset ?? 0)), podY - turn * PODS.ahead, turn); d += dx;
    rows.push({ d, real, says, miss: Math.hypot(says[0] - real[0], says[1] - real[1]) });
  }
  return rows;
}
/** A camera knows where the tag is from the robot. With the heading wrong by deg, the robot's place swings around the tag. mm. */
export const swing = (metres: number, deg: number) => 2 * metres * 1000 * Math.sin(Math.abs(deg) * rad / 2);
/** How far one pixel of error moves a distance, in metres. f in pixels, size in metres. */
export const pixel = (z: number, f: number, size: number) => z * z / (f * size);
/** Chance that n runs in a row look clean when nothing was fixed. */
export const lucky = (rate: number, n: number) => (1 - rate) ** n;
export const runsFor = (rate: number, chance = 0.05) => Math.ceil(Math.log(chance) / Math.log(1 - rate) - 1e-9);
/** The biggest turn, in degrees, that a rate limit allows in one step. With a second limit, also from a robot that was turning at `before`. */
export const reach = (dt: number, maxRate: number, maxChange = Infinity, before = 0) => Math.min(maxRate, before + maxChange * dt) * dt;
/** What the wheel needs, and what a guess made only of kV gives when it was tuned at one speed. */
export const kvOnly = (tunedAt: number, v: number) => ({ need: WHEEL.kS + WHEEL.kV * v, guess: (WHEEL.kV + WHEEL.kS / tunedAt) * v });
