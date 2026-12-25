/** The sums behind the control, drivetrain, shooting and mechanism figures. No React here, so scripts/motion.test.mjs can check every one. */

export const G = 9.81;
const rad = Math.PI / 180;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** goBILDA (MATRIX) bare motor at 12 V, from the motor table on gm0.org: 5,900 RPM free, 0.19 N·m and 11 A stalled. */
export const MOTOR = { rpm: 5900, stall: 0.19, amps: 11 };

// ---- control ----
/** Feedforward for a robot or lift, straight from the motor table. Losses are ignored. kg, wheel or spool radius in m. */
export function gains(mass: number, ratio: number, radius: number, motors: number) {
  const top = MOTOR.rpm / ratio / 60 * 2 * Math.PI * radius, push = motors * MOTOR.stall * ratio / radius;
  return { top, push, kV: 1 / top, kA: mass / push };
}
/** Speed profile: a ramp up, a hold and a ramp down. If the move is short the hold disappears. */
export function trapezoid(dist: number, vmax: number, a: number) {
  const top = Math.min(vmax, Math.sqrt(dist * a)), up = top / a, hold = Math.max(0, dist / top - up), T = 2 * up + hold;
  const at = (t: number) => {
    if (t <= 0) return { x: 0, v: 0, a: 0 }; if (t >= T) return { x: dist, v: 0, a: 0 };
    if (t < up) return { x: a * t * t / 2, v: a * t, a }; if (t < up + hold) return { x: top * (t - up / 2), v: top, a: 0 };
    const r = T - t; return { x: dist - a * r * r / 2, v: a * r, a: -a };
  };
  return { top, up, hold, T, at };
}
/** The same move with the corners rounded: the trapezoid averaged over the last `ease` seconds. The jerk is then a / ease, or twice that when there's no room to hold speed. */
export function sCurve(dist: number, vmax: number, a: number, ease: number) {
  const p = trapezoid(dist, vmax, a);
  return { ...p, T: p.T + ease, jerk: a / ease * (p.hold < ease ? 2 : 1), at: (t: number) => ({ v: (p.at(t).x - p.at(t - ease).x) / ease, a: (p.at(t).v - p.at(t - ease).v) / ease }) };
}
/** An example slide for the tuning figures: 1.2 m/s flat out, 10 m/s² from a stop, and 5% power lost to friction. Level, so no gravity. */
export const SLIDE = { kS: 0.05, kV: 1 / 1.2, kA: 0.1 };
type Hold = { kP: number; kD?: number; kI?: number; target: number; seconds: number; stopWindup?: boolean };
/** Position loop on that slide. 20 ms loop, power acts one loop late, stepped 1 ms at a time. */
export function hold({ kP, kD = 0, kI = 0, target, seconds, stopWindup = false }: Hold) {
  const out: { t: number; x: number; u: number; i: number }[] = [], loop = 0.02; let x = 0, v = 0, u = 0, next = 0, sum = 0, was = 0;
  for (let ms = 0; ms <= seconds * 1000; ms++) {
    if (ms % 20 === 0) {
      u = next; const e = target - x, d = ms ? -(x - was) / loop : 0, pd = kP * e + kD * d; was = x;
      const full = Math.abs(pd + kI * sum) >= 1 && Math.sign(pd + kI * sum) === Math.sign(e);
      if (!stopWindup || !full) sum += e * loop;
      next = clamp(pd + kI * sum, -1, 1);
    }
    if (ms % 10 === 0) out.push({ t: ms / 1000, x, u, i: kI * sum });
    const f = Math.abs(v) > 0.002 ? SLIDE.kS * Math.sign(v) : clamp(u, -SLIDE.kS, SLIDE.kS), a = (u - f - SLIDE.kV * v) / SLIDE.kA;
    const nv = v + a * 0.001; v = v !== 0 && Math.sign(nv) !== Math.sign(v) && Math.abs(u) <= SLIDE.kS ? 0 : nv; x += v * 0.001;
  }
  return out;
}
/** How far past the target it goes, as a share of the target, and when it stays within 2% for good. */
export function score(p: { t: number; x: number }[], target: number) {
  const over = Math.max(0, Math.max(...p.map(q => q.x)) / target - 1); let k = p.length; while (k && Math.abs(p[k - 1].x / target - 1) <= 0.02) k--;
  return { over, settle: k < p.length ? p[k].t : Infinity, end: p[p.length - 1].x };
}
/** Low pass: move part of the way to each new reading. */
export function lowPass(z: number[], alpha: number) { let y = z[0]; return z.map(v => y += alpha * (v - y)); }
/** Median of the last n readings. */
export const median = (z: number[], n: number) => z.map((_, i) => { const w = z.slice(Math.max(0, i - n + 1), i + 1).sort((a, b) => a - b); return w[w.length >> 1]; });
/** Lag behind a steady ramp, in loops. */
export const lagLow = (alpha: number) => (1 - alpha) / alpha, lagMedian = (n: number) => (n - 1) / 2;
/** Invented readings: a real move from 0.3 to 1.0 m, a little noise and three bad ones. Same every time. */
export function readings() {
  let s = 11; const r = () => (s = s * 48271 % 2147483647) / 2147483647, real: number[] = [], seen: number[] = [];
  for (let i = 0; i < 150; i++) { const t = i * 0.02, x = 0.3 + 0.7 * clamp((t - 1) / 0.7, 0, 1); real.push(x); seen.push(i === 22 ? 1.15 : i === 70 ? 0.1 : i === 118 ? 0.35 : x + (r() + r() + r() - 1.5) * 0.09); }
  return { real, seen };
}
/** Two guesses about one number, each with a spread, make a third that beats both. K is how far to move towards b. */
export function blend(a: number, sa: number, b: number, sb: number) { const K = sa * sa / (sa * sa + sb * sb); return { K, x: a + K * (b - a), s: Math.sqrt((1 - K) * sa * sa) }; }
/** Where the Kalman gain ends up when q is added each loop and r is the sensor's variance. */
export function steadyGain(q: number, r: number) { const P = (q + Math.sqrt(q * q + 4 * q * r)) / 2; return P / (P + r); }
/** Power to hold an arm. 0° is level. */
export const armHold = (kG: number, deg: number) => kG * Math.cos(deg * rad);
/** Share of full power that holds a hanging load still, for a spool. */
export const liftHold = (mass: number, radius: number, ratio: number, motors: number) => mass * G * radius / (motors * MOTOR.stall * ratio);

// ---- drivetrain ----
export type Wheels = { fl: number; fr: number; bl: number; br: number };
/** Forward, right and clockwise, as in the SDK's sample. Scaled down together if one passes 1. */
export function mecanum(forward: number, right: number, turn: number): Wheels {
  const w = { fl: forward + right + turn, fr: forward - right - turn, bl: forward - right + turn, br: forward + right - turn }, m = Math.max(1, ...Object.values(w).map(Math.abs));
  return { fl: w.fl / m, fr: w.fr / m, bl: w.bl / m, br: w.br / m };
}
/** What the wheels add up to, with no slip. */
export const mecanumBack = ({ fl, fr, bl, br }: Wheels) => ({ forward: (fl + fr + bl + br) / 4, right: (fl - fr - bl + br) / 4, turn: (fl - fr + bl - br) / 4 });
/** Field stick to robot stick. Heading is counterclockwise, in degrees. */
export const fieldToRobot = (up: number, right: number, deg: number) => { const c = Math.cos(deg * rad), s = Math.sin(deg * rad); return { forward: up * c - right * s, right: right * c + up * s }; };
/** Tank: left and right wheel speed to robot speed, turn rate and the radius of the arc. */
export const tank = (left: number, right: number, track: number) => { const v = (left + right) / 2, w = (right - left) / track; return { v, w, R: v / w }; };
/** One swerve module: x is forward, y is left, w is counterclockwise. Angle in degrees. */
export function module(vx: number, vy: number, w: number, x: number, y: number) { const a = vx - w * y, b = vy + w * x; return { speed: Math.hypot(a, b), deg: Math.atan2(b, a) / rad }; }
export const wrap = (deg: number) => { const d = ((deg + 180) % 360 + 360) % 360 - 180; return d; };
/** Never steer more than 90°: run the wheel backwards instead. */
export function flip(speed: number, deg: number, now: number) { return Math.abs(wrap(deg - now)) > 90 ? { speed: -speed, deg: wrap(deg + 180) } : { speed, deg: wrap(deg) }; }
/** Fastest the floor lets it speed up, and the point where the front lifts. m and m/s². */
export const grip = (mu: number, rollers = false) => mu * G * (rollers ? Math.SQRT1_2 : 1), tip = (halfBase: number, height: number) => G * halfBase / height;

// ---- shooting ----
/** Height of a ball after x metres, with no air. */
export const parabola = (v: number, deg: number, x: number) => x * Math.tan(deg * rad) - G * x * x / (2 * (v * Math.cos(deg * rad)) ** 2);
/** Speed that passes through a point x away and h up. NaN if that angle can never reach it. */
export const speedFor = (x: number, h: number, deg: number) => Math.sqrt(G * x * x / (2 * Math.cos(deg * rad) ** 2 * (x * Math.tan(deg * rad) - h)));
/** Drag divided by mass and speed squared. 0.47 is a smooth ball, air is 1.2 kg/m³. */
export const dragK = (mass: number, diameter: number, cd = 0.47) => 1.2 * cd * Math.PI * diameter ** 2 / 4 / (2 * mass);
/** Flight with drag, until it's back at launch height or lower by `below`. */
export function flight(v: number, deg: number, k: number, below = 0, dt = 0.001) {
  let x = 0, y = 0, a = v * Math.cos(deg * rad), b = v * Math.sin(deg * rad); const out: [number, number][] = [[0, 0]]; let t = 0;
  const f = (p: number, q: number) => { const s = k * Math.hypot(p, q); return [-s * p, -G - s * q]; };
  while (t < 5) { const [p, q] = f(a, b), [m, n] = f(a + p * dt / 2, b + q * dt / 2); x += (a + p * dt / 2) * dt; y += (b + q * dt / 2) * dt; a += m * dt; b += n * dt; t += dt; out.push([x, y]); if (y < -below && b < 0) break; }
  return { path: out, t };
}
/** Straight lines between rows. Outside the table it holds the last row. */
export function table(rows: [number, number][], x: number) { if (x <= rows[0][0]) return rows[0][1]; for (let i = 1; i < rows.length; i++) if (x <= rows[i][0]) { const [a, p] = rows[i - 1], [b, q] = rows[i]; return p + (q - p) * (x - a) / (b - a); } return rows[rows.length - 1][1]; }
/** Where to aim while driving. The ball keeps the robot's speed, so aim at a target moved the other way. Each pass uses the last pass's distance. */
export function lead(tx: number, ty: number, vx: number, vy: number, time: (d: number) => number, passes = 5) {
  let x = tx, y = ty; const steps = [{ x, y, t: time(Math.hypot(x, y)) }];
  for (let i = 0; i < passes; i++) { const t = time(Math.hypot(x, y)); x = tx - vx * t; y = ty - vy * t; steps.push({ x, y, t }); }
  return steps;
}
/** Wheel speed left after it gives away E joules. */
export const after = (w: number, J: number, E: number) => Math.sqrt(Math.max(0, w * w - 2 * E / J));
/** Three shots from a wheel. Speed as a share of the target. free is its top speed as a share of the target, spin is the time constant in s, take is the share of energy each ball takes. */
export function shots(take: number, spin: number, free = 1.25, gap = 0.5, seconds = 2) {
  const out: [number, number][] = []; let v = 1;
  for (let ms = 0; ms <= seconds * 1000; ms++) { if (ms >= 200 && (ms - 200) % (gap * 1000) === 0 && ms <= 200 + 2 * gap * 1000) { out.push([ms / 1000, v]); v *= Math.sqrt(1 - take); } v = Math.min(1, v + (free - v) / spin * 0.001); if (ms % 10 === 0) out.push([ms / 1000, v]); }
  return out;
}

// ---- mechanisms ----
/** Three stage lift. `reel` is string pulled in, as a share of one stage's travel. Returns how far each stage has moved from the one below it. */
export const cascade = (reel: number, n = 3) => Array.from({ length: n }, () => clamp(reel, 0, 1)), continuous = (reel: number, n = 3) => Array.from({ length: n }, (_, i) => clamp(reel - (n - 1 - i), 0, 1));
/** Torque at the pivot from a weight at the end of an arm. N·m, 0° is level. */
export const armTorque = (mass: number, length: number, deg: number) => mass * G * length * Math.cos(deg * rad);
export const surface = (rpm: number, diameter: number) => Math.PI * diameter * rpm / 60;
/** Ball on the floor under a roller. Speed of its middle over the floor, positive is away from the robot. Rolls without slipping. */
export const ballOnFloor = (drive: number, roller: number) => (drive - roller) / 2;
