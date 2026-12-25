/* The robot your picks make, as an angled hand-drawn view. A sketch of the idea, not a CAD model and not to scale.
   World: x toward the front, y across, z up. The viewer stands front-left. */
(() => {
const { line, poly, path, circle } = KD_INK;
const C = 0.866, P = ([x, y, z]) => [(x - y) * C, (x + y) * 0.5 - z];
const L = (pts, cls, o) => line(pts.map(P), cls, o), F = (pts, cls, o) => poly(pts.map(P), cls, o);
const box = (x0, x1, y0, y1, z0, z1, cls) =>
  F([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], cls) + F([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], cls) + F([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], cls);
/* Circle standing upright along direction (ux,uy), or flat when u is 'flat'. */
const ring = (c, r, u = [1, 0], n = 22) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return u === 'flat' ? [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2]] : [c[0] + r * Math.cos(a) * u[0], c[1] + r * Math.cos(a) * u[1], c[2] + r * Math.sin(a)]; });
const disc = (c, r, cls, u) => F(ring(c, r, u), cls, { roughness: .35, disableMultiStroke: true });
const spoke = (c, r, a, cls, u = [1, 0]) => L([c, [c[0] + r * Math.cos(a) * u[0], c[1] + r * Math.cos(a) * u[1], c[2] + r * Math.sin(a)]], cls);
/* A wheel with some thickness. n is across the wheel. */
const wheel = (c, r, cls, { u = [1, 0], w = 9, spokes = 3 } = {}) => {
  const n = [-u[1], u[0]], far = [c[0] - n[0] * w / 2, c[1] - n[1] * w / 2, c[2]], near = [c[0] + n[0] * w / 2, c[1] + n[1] * w / 2, c[2]];
  return disc(far, r, cls, u) + L([[far[0], far[1], far[2] + r], [near[0], near[1], near[2] + r]], cls) + L([[far[0] - r * u[0], far[1] - r * u[1], far[2]], [near[0] - r * u[0], near[1] - r * u[1], near[2]]], cls) + disc(near, r, cls, u) + Array.from({ length: spokes }, (_, i) => spoke(near, r * .7, .5 + i * Math.PI * 2 / spokes, cls, u)).join('') + disc(near, r * .16, cls, u);
};
const piece = c => { const [x, y] = P(c); return circle(x, y, 9, 'p', { roughness: .4 }); };

function drive(k) {
  const far = [], near = [];
  if (k === 'tank') { for (const x of [18, 60, 102]) { far.push(wheel([x, -8, 17], 17, 'm', { w: 10 })); near.push(wheel([x, 108, 17], 17, 'm', { w: 10 })); } }
  else for (const x of [22, 98]) for (const [y, list] of [[-9, far], [109, near]]) {
    if (!k) { list.push(L([...ring([x, y, 19], 19), ring([x, y, 19], 19)[0]], 'ghost')); continue; }
    const sx = x < 60 ? 1 : -1, sy = y < 50 ? 1 : -1;
    if (k === 'xd') { list.push(wheel([x, y, 19], 19, 'm', { u: [Math.SQRT1_2, -Math.SQRT1_2 * sx * sy], w: 10 })); continue; }
    let w = wheel([x, y, 19], 19, 'm', { w: k === 'mec' ? 13 : 9, spokes: k === 'mec' ? 0 : 3 });
    if (k === 'mec') w += [-10, 0, 10].map(d => L([[x + d - 6, y + 7, 30], [x + d + 6, y + 7, 9]], 'm')).join('');
    if (k === 'swerve') w += disc([x, y, 42], 19, 'm', 'flat') + L([[x, y, 42], [x, y, 38]], 'm') + disc([x, y, 47], 7, 'm', 'flat');
    list.push(w);
  }
  return [far.join(''), near.join('')];
}
/* One intake. dir 1 is the front, -1 the back. */
function intake(dir, ext, surf, ghost) {
  const edge = dir > 0 ? 120 : 0, x = edge + dir * (ext ? 66 : 26), z = 18, root = edge - dir * 10, ys = [14, 86];
  let s = '';
  if (ghost) return L([[root, 14, 34], [x, 14, z]], 'ghost') + L([[x, 14, z], [x, 86, z]], 'ghost') + L([[root, 86, 34], [x, 86, z]], 'ghost');
  if (ext) for (const y of ys) s += box(Math.min(edge - 40, edge + 20), Math.max(edge - 40, edge + 20), y - 3, y + 3, 30, 36, 's') + L([[edge + 14, y, 33], [x, y, z]], 'm') + L([[edge + 14, y, 29], [x, y, z - 4]], 'm');
  else for (const y of ys) s += L([[root, y, 34], [x, y, z]], 'm') + L([[root, y, 26], [x, y, z - 6]], 'm');
  s += L([[x, 14, z], [x, 86, z]], 'm');
  if (surf === 'tube') for (const y of [26, 42, 58, 74]) { s += disc([x, y, z], 4, 'm'); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; s += L([[x, y, z], [x + 11 * Math.cos(a), y, z + 11 * Math.sin(a)], [x + 16 * Math.cos(a + .6), y, z + 16 * Math.sin(a + .6)]], 'm'); } }
  else if (surf === 'vec') for (const y of [24, 41, 59, 76]) s += wheel([x, y, z], 13, 'm', { u: [Math.cos(y < 50 ? -.5 : .5), Math.sin(y < 50 ? -.5 : .5)], w: 6, spokes: 0 });
  else for (const y of [24, 41, 59, 76]) s += wheel([x, y, z], surf ? 14 : 8, surf ? 'm' : 'ghost', { w: 8, spokes: surf ? 4 : 0 });
  return s;
}
function transfer(k) {
  if (k === 'belt') return F([[108, 24, 22], [108, 76, 22], [46, 76, 66], [46, 24, 66]], 'm') + [.2, .4, .6, .8].map(t => L([[108 - 62 * t, 24, 22 + 44 * t], [108 - 62 * t, 76, 22 + 44 * t]], 's')).join('') + L([[108, 80, 22], [46, 80, 66]], 'm') + disc([108, 80, 22], 6, 'm') + disc([46, 80, 66], 6, 'm');
  if (k === 'star') { const curve = y => [0, .25, .5, .75, 1].map(t => [108 - 68 * t, y, 16 + 66 * t * t]); return L(curve(22), 's') + L(curve(78), 's') + [[96, 34], [76, 46], [56, 66]].map(([x, z]) => [26, 74].map(y => Array.from({ length: 6 }, (_, i) => spoke([x, y, z], 14, i * Math.PI / 3 + .3, 'm')).join('') + disc([x, y, z], 4, 'm')).join('')).join(''); }
  if (k === 'elev') return [[44, 24], [70, 24], [44, 76], [70, 76]].map(([x, y]) => L([[x, y, 28], [x, y, 100]], 's')).join('') + [42, 68, 94].map(z => wheel([57, 24, z], 9, 'm', { w: 6 }) + wheel([57, 76, z], 9, 'm', { w: 6 })).join('') + L([[48, 76, 42], [48, 76, 94]], 'm') + L([[66, 76, 42], [66, 76, 94]], 'm');
  if (k === 'hand') return box(68, 100, 32, 68, 30, 34, 's') + L([[108, 50, 42], [92, 50, 52], [70, 50, 54]], 'dash') + L([[78, 50, 60], [68, 50, 54], [78, 50, 48]], 'm');
  return '';
}
function gate(k) {
  if (k === 'stop') return box(46, 56, 80, 90, 64, 78, 's') + L([[51, 80, 74], [51, 40, 74]], 'm') + L([[51, 44, 74], [51, 40, 60]], 'm');
  if (k === 'sort') return disc([70, 50, 62], 30, 's', 'flat') + disc([70, 50, 70], 30, 'm', 'flat') + [0, 2.1, 4.2].map((a, i) => disc([70 + 17 * Math.cos(a), 50 + 17 * Math.sin(a), 70], 9, i < 2 ? 'p' : 's', 'flat')).join('');
  return '';
}
function shooter(P_) {
  const { wheels, hood, turret } = P_, x = 32, z = 82, base = turret ? 46 : 30;
  const arc = (y, r, a0, a1) => Array.from({ length: 9 }, (_, i) => { const a = a0 + (a1 - a0) * i / 8; return [x + r * Math.cos(a), y, z + r * Math.sin(a)]; });
  const side = y => F([[x - 16, y, base], [x + 18, y, base], [x + 8, y, z + 6], [x - 8, y, z + 6]], 's');
  let s = side(28) + wheel([x, 50, z], 22, 'm', { w: 24, spokes: 4 });
  if (wheels === 'twin') s += wheel([x + 6, 50, z + 50], 18, 'm', { w: 24, spokes: 4 }) + L([[x, 28, z], [x + 6, 28, z + 50]], 's');
  if (wheels === 'plate' || !wheels) {
    const cls = wheels ? 'm' : 'ghost', a = arc(34, 36, 3.5, 1.35), b = arc(66, 36, 3.5, 1.35);
    s += F([...a, ...b.slice().reverse()], cls, { roughness: .3 }) + L([b[0], [x, 66, z]], 's');
    if (hood === 'movh') s += L([[x - 12, 72, z - 24], [x - 30, 73, z - 22]], 's') + box(x - 34, x - 22, 68, 78, z - 26, z - 14, 'm') + L([[x - 28, 70, z - 14], b[2]], 'm');
  }
  s += side(72) + L([[x, 72, z], [x, 66, z]], 's') + disc([x, 74, z], 6, 'm');
  return s;
}
function lift(rig) {
  const col = y => {
    let s = box(34, 44, y - 4, y + 4, 28, 98, 's');
    s += box(36, 42, y - 3, y + 3, 70, 138, 'm');
    if (rig !== 'cont') s += box(38, 41, y - 2, y + 2, 112, 170, 'm');
    else s += L([[34, y + 5, 36], [44, y + 5, 96], [34, y + 5, 74], [44, y + 5, 136]], 'dash');
    return s;
  };
  const top = rig === 'cont' ? 138 : 170;
  return { back: col(18), front: col(82) + box(38, 46, 14, 86, top - 6, top + 2, 'm'), end: [70, 50, top - 4], bridge: L([[44, 50, top - 4], [66, 50, top - 4]], 'm') };
}
function arm(joint) {
  const base = y => F([[38, y, 30], [70, y, 30], [59, y, 76], [49, y, 76]], 's') + disc([54, y, 70], 6, 'm');
  const end = [128, 50, 126];
  const bars = y => joint === 'four' ? L([[54, y, 70], [118, y, 122]], 'm') + L([[54, y, 54], [118, y, 106]], 'm') + L([[118, y, 106], [118, y, 128]], 'm') : L([[54, y, 74], [124, y, 130]], 'm') + L([[54, y, 64], [124, y, 120]], 'm');
  return { back: base(30) + bars(30), front: bars(70) + base(70) + L([[120, 30, 123], [120, 70, 123]], 'm'), end, bridge: '' };
}
function tool(k, [x, y, z], wrist) {
  let s = '';
  if (!k) return disc([x, y, z], 12, 'ghost', [1, 0]);
  if (wrist === 'spin') s += wheel([x - 2, y, z], 8, 'm', { u: [0, 1], w: 7, spokes: 2 });
  if (wrist === 'diff') s += wheel([x - 6, y - 12, z], 10, 'm', { w: 5 }) + wheel([x - 6, y + 12, z], 10, 'm', { w: 5 });
  if (k === 'claw') return s + box(x - 4, x + 8, y - 12, y + 12, z - 6, z + 6, 'm') + [-1, 1].map(d => L([[x + 8, y + d * 9, z], [x + 22, y + d * 18, z - 6], [x + 34, y + d * 8, z - 14]], 'm')).join('') + piece([x + 28, y, z - 14]);
  if (k === 'rclaw') return s + box(x - 6, x + 8, y - 16, y + 16, z - 4, z + 8, 'm') + wheel([x + 18, y - 15, z - 6], 10, 'm') + piece([x + 22, y, z - 8]) + wheel([x + 18, y + 15, z - 6], 10, 'm');
  if (k === 'bucket') return s + F([[x - 2, y - 24, z + 14], [x + 34, y - 24, z + 14], [x + 24, y - 20, z - 10], [x + 4, y - 20, z - 10]], 'm') + piece([x + 14, y - 8, z + 6]) + piece([x + 20, y + 8, z + 4]) + F([[x - 2, y + 24, z + 14], [x + 34, y + 24, z + 14], [x + 24, y + 20, z - 10], [x + 4, y + 20, z - 10]], 'm') + F([[x + 34, y - 24, z + 14], [x + 34, y + 24, z + 14], [x + 24, y + 20, z - 10], [x + 24, y - 20, z - 10]], 'm');
  return s + box(x - 6, x + 12, y - 12, y + 12, z - 6, z + 6, 'm');
}

/* by is { decisionId: optionId } for the picks that are active. */
function robot(by, { focus, clash = new Set(), changed = new Set(), label = () => '', labels = true } = {}) {
  const parts = [], add = (sec, s, key = sec) => { if (s) parts.push(`<g class="part${focus && focus !== sec ? ' dim' : ''}${clash.has(sec) ? ' clash' : ''}${changed.has(key) ? ' new' : ''}" data-s="${sec}">${s}</g>`); };
  const { dt, reach, pick, surf, tool: tl, wrist, path: way, gate: gt, out, wheels, hood, rig, joint, aim, pos, end } = by;
  const [farW, nearW] = drive(dt), turret = aim === 'turret';
  const floorPts = ring([60, 50, -2], 118, 'flat', 40);
  parts.push(`<g class="floor">${F(floorPts, 'floor', { roughness: .2, disableMultiStroke: true })}</g>`);
  if (end === 'hang') add('extra', [14, 86].map(y => L([[10, y, 30], [10, y, 168], [16, y, 182], [28, y, 180], [30, y, 168]], 'm') + L([[10, y, 30], [30, y, 30]], 's')).join(''), 'end');
  add('drive', farW, 'dt');
  if (reach === 'both' && pick !== 'grab') add('intake', intake(-1, false, surf), 'intake');
  parts.push(`<g class="part${focus && focus !== 'drive' ? ' dim' : ''}" data-s="drive">${box(0, 120, 0, 10, 14, 30, 's') + F([[4, 10, 15], [116, 10, 15], [116, 90, 15], [4, 90, 15]], 's') + box(0, 8, 10, 90, 14, 26, 's')}</g>`);
  if (pos === 'odo' || pos === 'cam') add('extra', wheel([60, 104, 7], 7, 'm', { w: 4, spokes: 2 }), 'pos');
  const score = out === 'slide' ? lift(rig) : out === 'arm' ? arm(joint) : null;
  if (score) add('score', score.back, 'out');
  add('transfer', transfer(way), 'path');
  if (turret) add('extra', disc([x0(), 50, 34], 36, 'm', 'flat') + disc([x0(), 50, 43], 36, 'm', 'flat') + [0, 1, 2, 3, 4, 5].map(i => L([[x0() + 36 * Math.cos(i), 50 + 36 * Math.sin(i), 34], [x0() + 36 * Math.cos(i), 50 + 36 * Math.sin(i), 43]], 'm')).join(''), 'aim');
  function x0() { return 34; }
  if (out === 'fly') add('score', shooter({ wheels, hood, turret }), 'out');
  if (!out) add('score', L([...ring([34, 50, 72], 26), ring([34, 50, 72], 26)[0]], 'ghost') + L([[34, 30, 30], [34, 50, 72], [34, 70, 30]], 'ghost'), 'out');
  if (score) add('score', score.front + score.bridge, 'out');
  add('transfer', gate(gt), 'gate');
  if (tl !== 'noee') {
    if (score) add('hold', tool(tl, score.end, wrist), 'tool');
    else if (tl) add('hold', L([[84, 50, 16], [84, 50, 78], [100, 50, 80]], 's') + tool(tl, [104, 50, 80], wrist), 'tool');
  }
  parts.push(`<g class="part${focus && focus !== 'drive' ? ' dim' : ''}" data-s="drive">${box(0, 120, 90, 100, 14, 30, 's')}</g>`);
  if (pos === 'cam') add('extra', box(96, 112, 84, 102, 46, 62, 'm') + disc([113, 93, 54], 6, 'm', [0, 1]) + L([[104, 93, 30], [104, 93, 46]], 's'), 'pos');
  add('drive', nearW, 'dt');
  if (pick !== 'grab') add('intake', intake(1, reach === 'ext', surf, !pick && !reach), 'intake');

  /* a game piece riding through the robot */
  const front = reach === 'ext' ? 220 : 180;
  const way3 = [[front, 50, 9], [pick === 'grab' ? 130 : 118, 50, 20]];
  if (way === 'belt' || way === 'star') way3.push([78, 50, 52], [46, 50, 78]);
  else if (way === 'elev') way3.push([57, 50, 40], [57, 50, 110]);
  else if (way === 'hand') way3.push([84, 50, 46]);
  else if (way === 'nopath' && !score) way3.push([104, 50, 80]);
  if (out === 'fly' && way && way !== 'nopath') way3.push([6, 50, 92], [30, 50, 124], [100, 50, 176], [196, 50, 190]);
  else if (score) way3.push([score.end[0] + 20, 50, score.end[2]]);
  if (way && out) parts.push(`<circle class="p ride flow" r="7" style="offset-path:path('M${way3.map(p => P(p).map(n => n.toFixed(0)).join(' ')).join('L')}')"/>`);

  if (labels) {
    const tag = (sec, at, to, text) => { if (!text) return; const [ax, ay] = P(at); // the leader stops at whichever end of the word faces the part
      const word = label(text), wide = word.length * 7.2, x0 = to[2] === 'end' ? to[0] - wide : to[0], x1 = x0 + wide;
      const stop = ax < x0 ? [x0 - 5, to[1] - 5] : ax > x1 ? [x1 + 5, to[1] - 5] : [(x0 + x1) / 2, ay < to[1] ? to[1] - 16 : to[1] + 6];
      parts.push(`<g class="tag${focus && focus !== sec ? ' dim' : ''}${clash.has(sec) ? ' clash' : ''}" data-s="${sec}">${line([[ax, ay], stop], 'lead')}<circle cx="${ax}" cy="${ay}" r="2.2"/><text x="${to[0]}" y="${to[1]}" text-anchor="${to[2] || 'start'}">${word}</text></g>`); };
    tag('drive', [98, 109, 4], [-62, 134, 'end'], dt);
    tag('intake', pick === 'grab' ? [120, 90, 26] : [reach === 'ext' ? 186 : 146, 76, 20], [178, 142, 'end'], pick === 'grab' ? 'grab' : surf || pick || reach);
    tag('score', out === 'slide' ? [38, 82, 120] : out === 'arm' ? [80, 70, 98] : [20, 40, 104], [-150, -96], out);
    tag('transfer', way === 'elev' ? [57, 76, 66] : [76, 76, 44], [-164, -46], way && way !== 'nopath' ? way : null);
    tag('hold', score ? [score.end[0] + 14, 62, score.end[2]] : [118, 62, 80], [176, -92, 'end'], tl && tl !== 'noee' ? tl : null);
    tag('extra', turret ? [62, 78, 40] : pos === 'cam' ? [112, 98, 60] : [10, 14, 170], turret ? [-164, -12] : [196, -34, 'end'], turret ? 'turret' : pos === 'cam' ? 'cam' : end === 'hang' ? 'hang' : null);
  }
  const tall = out === 'slide' || end === 'hang';
  // nothing to point at (say "No tool"), so do not grey out the whole robot
  const shown = parts.some(p => p.startsWith('<g class="part"') && p.includes(`data-s="${focus}"`));
  if (focus && !shown) for (let i = 0; i < parts.length; i++) parts[i] = parts[i].replace(' dim', '');
  return `<svg class="art robot" viewBox="-168 ${tall ? -168 : -122} 366 ${tall ? 318 : 272}">${parts.join('')}</svg>`;
}
globalThis.KD_ROBOT = robot;
})();
