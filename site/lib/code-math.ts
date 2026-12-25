/** The sums behind figures-code.tsx. No React here, so scripts/code.test.mjs can work each one out a second way. */

/** Bare goBILDA (MATRIX) motor on a dyno at 12 V, from the table in Game Manual 0: 5,900 RPM free, 0.3 A free, 0.19 N m and 11 A at stall. */
export const MOTOR = { rpm: 5900, free: 0.3, torque: 0.19, stall: 11, volts: 12 };
export const G = 9.81;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const radPerSec = (rpm: number) => rpm * 2 * Math.PI / 60;

/** The straight-line motor. load is torque as a share of stall torque, 0 to 1. */
export function motorAt(load: number, volts = MOTOR.volts) {
  const speed = radPerSec(MOTOR.rpm) * (volts / MOTOR.volts - load), amps = MOTOR.free + (MOTOR.stall - MOTOR.free) * load, out = Math.max(0, speed) * MOTOR.torque * load, into = volts * amps;
  return { rpm: speed * 60 / (2 * Math.PI), amps, out, into, heat: into - out };
}

/** A lift: one motor, a spool of radius r (m), a load of m (kg), no friction, steady speed. ratio is motor turns for one spool turn. */
export type Lift = { m: number; r: number; h: number };
export function lift(ratio: number, { m, r, h }: Lift) {
  const load = m * G * r / ratio / MOTOR.torque, at = motorAt(load), speed = at.rpm * 2 * Math.PI / 60 / ratio * r;
  return { load, speed: Math.max(0, speed), seconds: speed > 0 ? h / speed : Infinity, amps: load >= 1 ? MOTOR.stall : at.amps };
}
/** The ratio that lifts fastest puts the motor at half its stall torque. */
export const fastest = ({ m, r }: Lift) => 2 * m * G * r / MOTOR.torque;

/** Voltage left at the robot when the battery gives amps through its own resistance. */
export const sag = (open: number, ohms: number, amps: number) => open - ohms * amps;
/** Power to send so the motor sees the same volts it would get from a 12 V battery. Never above 1. */
export const compensate = (power: number, volts: number) => clamp(power * 12 / volts, -1, 1);

/** Deadband, rescaled so the output starts from 0 at the edge, then a curve. */
export function stick(x: number, dead: number, curve: number) {
  const a = Math.abs(x); return a <= dead ? 0 : Math.sign(x) * ((a - dead) / (1 - dead)) ** curve;
}

/** Hub commands in one loop. Encoder reads cost one each, or one per hub in bulk. ms each is about 2 on a Control Hub (Game Manual 0). */
export function loop({ reads, writes, bulk, hubs = 1, each = 2 }: { reads: number; writes: number; bulk: boolean; hubs?: number; each?: number }) {
  const asks = bulk ? Math.min(reads, hubs) : reads; return { asks, writes, ms: (asks + writes) * each };
}

/** Most tests a bisect needs to find the one bad commit among n. */
export const bisectSteps = (n: number) => Math.ceil(Math.log2(n));
/** Which commits a bisect tries, from 1 to n, when `bad` is the first broken one and n is known bad. */
export function bisect(n: number, bad: number) {
  const tried: { at: number; ok: boolean }[] = []; let good = 0, broken = n;
  while (broken - good > 1) { const at = Math.floor((good + broken) / 2), ok = at < bad; tried.push({ at, ok }); if (ok) good = at; else broken = at; }
  return { tried, found: broken };
}

/** Servo position 0 to 1 to pulse width in microseconds. The SDK's default range is 600 to 2400. */
export const pulse = (position: number, lo = 600, hi = 2400) => lo + position * (hi - lo);

/** Motor current through a start and a jam: speed climbs toward its resting value, then the jam stops it. The spin-up time and load are examples. */
export const RUN = { load: 0.2, tau: 0.15, start: 0.5, jam: 2.5, end: 3.5 };
export function currentAt(t: number) {
  if (t < RUN.start) return 0;
  if (t >= RUN.jam) return MOTOR.stall;
  const rest = 1 - RUN.load, speed = rest * (1 - Math.exp(-(t - RUN.start) / RUN.tau)); // share of free speed
  return MOTOR.free + (MOTOR.stall - MOTOR.free) * (1 - speed);
}
/** Seconds after a start or a jam that current stays above a limit. */
export const above = (limit: number) => { const share = (limit - MOTOR.free) / (MOTOR.stall - MOTOR.free); return -RUN.tau * Math.log(1 - (1 - share) / (1 - RUN.load)); };

/** Encoder ticks per inch of travel. */
export const ticksPerInch = (ticksPerTurn: number, wheelInches: number) => ticksPerTurn / (Math.PI * wheelInches);
/** The short way round, in degrees, from -180 up to 180. */
export const wrap = (deg: number) => { const d = ((deg + 180) % 360 + 360) % 360 - 180; return d; };
