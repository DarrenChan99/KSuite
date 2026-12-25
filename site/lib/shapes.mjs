// Where every library page sits in each of the shape drafts at /library/shapes. No React and no files here, so scripts/shapes.test.mjs can check it.

export const SHAPES = [['robot', 'Robot'], ['loop', 'Loop'], ['branches', 'Branches'], ['map', 'Map']];
/** The one page all four drafts lay out, so they can be compared. */
export const SHOWN = 'falling-lift';

const list = s => s.trim().split(/\s+/);

/** The robot, by part. `at` is the name's middle on the 760 by 570 drawing. */
export const PARTS = [
  { key: 'shooter', name: 'Shooter', at: [205, 200], pages: list('flywheel shot-recovery ball-flight shot-table turret-aim shoot-while-moving') },
  { key: 'camera', name: 'Camera', at: [402, 206], pages: list('camera pick-a-camera camera-model camera-calibration camera-delay apriltags find-a-color pixel-to-floor perspective-n-point') },
  { key: 'lift', name: 'Lift', at: [534, 44], pages: list('lifts falling-lift binding-slides counterbalance gravity motion-profiles switches-and-beam-breaks touch-sensor magnetic-limit-switch') },
  { key: 'arm', name: 'Arm', at: [664, 150], pages: list('arms bouncing-arm servos cascade potentiometers-and-absolute-encoders') },
  { key: 'intake', name: 'Intake', at: [672, 396], pages: list('intakes feel-the-object current-as-a-sensor beam-break color-sensors distance-sensors') },
  { key: 'motor', name: 'Motors', at: [462, 324], pages: list('motor-curve current-and-stalls gear-ratios belts-chains-gears skipping-belts bearings-and-shafts slipping-hubs encoders') },
  { key: 'hub', name: 'Hub and code', at: [338, 306], pages: list('how-a-robot-thinks opmodes loop-time state-machines actions-and-commands robot-structure pid feedforward saturation filters kalman fuse-two-guesses imu heading sensors') },
  { key: 'battery', name: 'Battery', at: [112, 378], pages: list('battery-sag battery-voltage wiring-and-static wire-management') },
  { key: 'frame', name: 'Frame', at: [130, 418], pages: list('center-of-mass tipping-when-braking weight-budget materials bending-parts printed-parts loose-bolts cad-habits') },
  { key: 'wheels', name: 'Wheels', at: [230, 526], pages: list('mecanum field-centric tank-drive swerve traction slip-or-stall wheel-weights') },
  { key: 'pods', name: 'Odometry pods', at: [375, 526], pages: list('odometry dead-wheels measure-your-pods odometry-both-ways pose-exponential coordinates motor-encoder-position optical-odometry line-sensors') },
  { key: 'path', name: 'The path ahead', at: [640, 552], pages: list('path-or-trajectory splines curvature path-around-things pick-a-library pure-pursuit follow-a-path slow-down-in-time turns reset-position plan-an-auto recover-when-it-fails reliable-autos') },
  { key: 'you', name: 'You', at: [74, 540], pages: list('gamepads units-and-signs words debug-method logging test-without-a-robot git-for-teams tune-pid system-identification learn-from-the-last-run five-checks lucky fair-tests repeatable-or-accurate match-checklist safe-robot score-per-second scouting show-your-work') },
];

/** Two loops. The robot's goes round many times a second, yours once a run. Clockwise, from the upper right. */
export const ROBOT_LOOP = [
  { name: 'Pick a target', pages: list('gamepads field-centric state-machines actions-and-commands path-or-trajectory splines curvature path-around-things pick-a-library plan-an-auto recover-when-it-fails motion-profiles shot-table turret-aim shoot-while-moving') },
  { name: 'Set the power', pages: list('how-a-robot-thinks opmodes loop-time robot-structure pid feedforward cascade gravity saturation flywheel pure-pursuit follow-a-path slow-down-in-time turns') },
  { name: 'Motors push', pages: list('motor-curve current-and-stalls servos battery-sag wiring-and-static wire-management gear-ratios belts-chains-gears skipping-belts bearings-and-shafts slipping-hubs') },
  { name: 'The robot moves', pages: list('mecanum tank-drive swerve traction slip-or-stall wheel-weights center-of-mass tipping-when-braking weight-budget materials bending-parts printed-parts loose-bolts cad-habits lifts binding-slides falling-lift arms counterbalance bouncing-arm intakes ball-flight shot-recovery') },
  { name: 'Sensors look', pages: list('encoders imu potentiometers-and-absolute-encoders optical-odometry switches-and-beam-breaks touch-sensor magnetic-limit-switch beam-break distance-sensors color-sensors line-sensors current-as-a-sensor feel-the-object battery-voltage sensors pick-a-camera camera-model camera-calibration camera-delay apriltags find-a-color') },
  { name: 'Work out where it is', pages: list('units-and-signs coordinates odometry dead-wheels heading motor-encoder-position measure-your-pods odometry-both-ways pose-exponential pixel-to-floor perspective-n-point camera fuse-two-guesses reset-position filters kalman') },
];
export const YOUR_LOOP = [
  { name: 'Run it', pages: list('safe-robot match-checklist test-without-a-robot fair-tests reliable-autos') },
  { name: 'See what happened', pages: list('logging debug-method lucky repeatable-or-accurate scouting') },
  { name: 'Choose what matters', pages: list('five-checks score-per-second show-your-work words') },
  { name: 'Change one thing', pages: list('tune-pid system-identification learn-from-the-last-run git-for-teams') },
];

/** What is wrong, by the part of the robot's day it spoils. Each entry is the start of a problem's `say` in problems.mjs. */
export const KINDS = [
  { name: 'Lift, arm or intake', says: ['My lift falls down', 'My arm overshoots', 'My arm or lift shakes', 'It never quite', 'My slides jam', 'My arm bounces', 'A motor gets hot just', 'My intake jams'] },
  { name: 'Driving', says: ['My robot drifts left', "My robot can't strafe", 'My robot overshoots turns', 'My robot turns the wrong', 'My robot feels slow', 'My robot tips', 'My wheels spin', 'My path cuts'] },
  { name: 'Auto and position', says: ['My auto works at home', 'My robot jumps', 'My position drifts', 'My heading is off', 'My auto gets stuck'] },
  { name: 'Shooting', says: ['My shooter speed', 'My shooter is slow', 'My shots miss'] },
  { name: 'Camera and sensors', says: ['My tag position', "My camera doesn't", 'Color detection', 'A sensor reads', 'One button press'] },
  { name: 'Power and code', says: ['My robot disconnects', "My new code didn't", 'My battery dies', 'A motor is hot', 'My servo jitters'] },
  { name: 'Parts that break', says: ['My gears or belt', 'Screws keep', 'A wheel or gear', 'A printed part', 'A plate or tube', 'My robot is too heavy'] },
];

/** Every link one page makes to another, once. `texts` is [slug, the page's own text]. */
export function links(texts) {
  const have = new Set(texts.map(t => t[0]));
  return texts.flatMap(([from, t]) => [...new Set([...t.matchAll(/\]\(\/library\/([\w-]+)/g)].map(m => m[1]))].filter(to => to !== from && have.has(to)).map(to => [from, to]));
}

/** Put linked names near each other with no two covering. Same input, same map. `homes` is where each group starts, as shares of the sheet. */
export function layout(names, pairs, homes, W, H) {
  const n = names.map((d, i) => { const [x, y] = homes[d.group], a = i * 2.4, r = d.head ? 0 : 8 * Math.sqrt(i % 24); return { ...d, hx: x * W, hy: y * H, x: x * W + r * Math.cos(a), y: y * H + r * Math.sin(a) }; });
  const by = new Map(n.map(d => [d.id, d])), ties = pairs.map(([a, b]) => [by.get(a), by.get(b)]);
  const apart = () => { let hit = false; for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) {
    const a = n[i], b = n[j], dx = b.x - a.x, dy = b.y - a.y, ox = (a.w + b.w) / 2 - Math.abs(dx), oy = (a.h + b.h) / 2 - Math.abs(dy);
    if (ox <= 0.01 || oy <= 0.01) continue; hit = true;
    if (oy * 2.2 < ox) { const p = oy / 2 * (dy < 0 ? -1 : 1); a.y -= p; b.y += p; } else { const p = ox / 2 * (dx < 0 ? -1 : 1); a.x -= p; b.x += p; }
  } for (const d of n) { d.x = Math.max(d.w / 2, Math.min(W - d.w / 2, d.x)); d.y = Math.max(d.h / 2, Math.min(H - d.h / 2, d.y)); } return hit; };
  for (let k = 0; k < 260; k++) {
    const cool = 1 - k / 260;
    for (const [a, b] of ties) { const f = 0.035 * cool; const dx = b.x - a.x, dy = b.y - a.y; a.x += dx * f; a.y += dy * f; b.x -= dx * f; b.y -= dy * f; }
    for (const d of n) { const f = d.head ? 0.4 : 0.09; d.x += (d.hx - d.x) * f; d.y += (d.hy - d.y) * f; }
    apart();
  }
  for (let k = 0; k < 1500 && apart(); k++);
  return n.map(({ id, group, x, y, w, h, head }) => ({ id, group, x: Math.round(x), y: Math.round(y), w, h, head }));
}
/** Where each topic starts on the map: across a wide sheet, and down a phone's. */
export const HOMES = {
  wide: { building: [0.17, 0.3], power: [0.13, 0.8], start: [0.4, 0.06], control: [0.45, 0.36], sensors: [0.38, 0.78], code: [0.62, 0.12], team: [0.88, 0.1], shooting: [0.62, 0.5], drive: [0.67, 0.8], paths: [0.87, 0.42], vision: [0.9, 0.82] },
  tall: { start: [0.5, 0.02], building: [0.35, 0.12], power: [0.7, 0.25], sensors: [0.35, 0.36], control: [0.6, 0.46], code: [0.3, 0.56], shooting: [0.7, 0.62], drive: [0.4, 0.71], vision: [0.65, 0.81], paths: [0.35, 0.89], team: [0.6, 0.97] },
};

/** A point on a track with straight sides and round ends, `f` of the way round, clockwise from the middle of the top. */
export function track(f, w, h) { const [x, y] = point(f, w, h); return [Math.round(x * 100) / 100, Math.round(y * 100) / 100]; }
function point(f, w, h) {
  const r = Math.min(w, h) / 2, sx = w - 2 * r, sy = h - 2 * r, arc = Math.PI * r / 2;
  let d = ((f % 1) + 1) % 1 * (2 * sx + 2 * sy + 4 * arc);
  const corner = (cx, cy, from) => { const t = from + d / r; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
  if (d <= sx / 2) return [w / 2 + d, 0]; d -= sx / 2;
  if (d <= arc) return corner(w - r, r, -Math.PI / 2); d -= arc;
  if (d <= sy) return [w, r + d]; d -= sy;
  if (d <= arc) return corner(w - r, h - r, 0); d -= arc;
  if (d <= sx) return [w - r - d, h]; d -= sx;
  if (d <= arc) return corner(r, h - r, Math.PI / 2); d -= arc;
  if (d <= sy) return [0, h - r - d]; d -= sy;
  if (d <= arc) return corner(r, r, Math.PI); d -= arc;
  return [r + d, 0];
}
