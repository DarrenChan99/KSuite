/* The mechanism math, with no drawing, so check.mjs can test it.
   Lifts use (x, h) points: h is height above the bottom of the base stage, up is positive. */
(() => {
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const L = 100, S = 70, N = 2;          // stage length, one stage's stroke, moving stages

/* u is 0..1 of the lift's own travel. d is string reeled in by the extend spool. */
function lift(rig, u) {
  if (rig === 'cascade') { const d = u * S; return { y: [0, d, 2 * d], d }; }
  const d = u * N * S, top = clamp(d, 0, S), mid = clamp(d - S, 0, S);   // continuous: the last stage goes first
  return { y: [0, mid, mid + top], d };
}
const full = rig => (rig === 'cascade' ? S : N * S);   // string the extend spool takes in for full height

/* Every run is straight up, down or across a pulley, so lengths add exactly. */
function extendStrings(rig, y) {
  const [, y1, y2] = y;
  if (rig === 'cascade') return [
    [[96, 0], [96, L], [112, L], [112, y1]],                        // spool, over the base top, down to stage 1
    [[120, L], [120, y1 + L], [136, y1 + L], [136, y2]]];           // base top, over stage 1 top, down to stage 2
  return [[[96, 0], [96, L], [112, L], [112, y1], [122, y1], [122, y1 + L], [136, y1 + L], [136, y2]]];
}
/* 'string': one string straight from the top stage. 'cascade': a mirrored second set. */
function returnStrings(kind, y) {
  const [, y1, y2] = y;
  if (kind === 'cascade') return [
    [[172, y1], [172, 0]],
    [[160, L], [160, y1], [148, y1], [148, y2]]];
  return [[[172, y2], [172, 0]]];
}
const length = pts => pts.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

/* Cable chain: one end fixed at height hf, the other rides the carriage at height y. */
const chain = (y, len = 220, hf = 130, r = 14) => ({ bend: (hf + y + Math.PI * r - len) / 2, r, len, hf });

/* Gears. Angles in radians. */
const meshed = (a, n1, n2) => -a * n1 / n2;                 // external gears turn opposite ways
const wrapped = (a, n1, n2) => a * n1 / n2;                 // belt or chain keeps the direction
function planetary(sunAngle, s, p) {                        // ring held still, sun drives, carrier is the output
  const r = s + 2 * p, carrier = sunAngle * s / (s + r);
  return { ring: r, carrier, planet: carrier - (sunAngle - carrier) * s / p };
}
const diffWrist = (a, b, side = 1, end = 1) => ({ pitch: (a + b) / 2, roll: (a - b) / 2 * side / end });
const virtualBar = (arm, nFixed, nEnd) => arm * (1 - nFixed / nEnd);   // angle of the end, fixed sprocket held level
/* Wheel speeds for mecanum: forward, right, turn (clockwise), each -1..1. Order: front left, front right, back left, back right. */
function mecanum(f, r, t) {
  const w = [f + r + t, f - r - t, f - r + t, f + r - t], m = Math.max(1, ...w.map(Math.abs));
  return w.map(v => v / m);
}
/* One wheel against a still hood: the ball's centre moves at the average of its two contact speeds. */
const exitSpeed = (top, bottom) => (top + bottom) / 2;

globalThis.KD_GEOM = { clamp, L, S, N, lift, full, extendStrings, returnStrings, length, chain, meshed, wrapped, planetary, diffWrist, virtualBar, mecanum, exitSpeed };
})();
