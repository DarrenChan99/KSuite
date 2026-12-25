/* One moving drawing per component. A scene is [slider label, rest position, draw(u, opts)].
   draw returns { s: svg inside a 400x300 box, r: [[label, value]] }. u is 0..1. */
(() => {
const G = KD_GEOM, I = KD_INK, { clamp, L, S } = G, TAU = Math.PI * 2;
const f = (n, d = 0) => n.toFixed(d), pct = n => f(n * 100) + '%';
/* Lengths in a drawing have no unit, so readouts say them as a share of something in the same drawing. */
const times = n => n.toFixed(2) + ' &times;';
const { line, poly, circle, rect } = I;
const g = (t, tr) => `<g transform="${tr}">${t}</g>`;
const at = (t, x, y, deg = 0) => g(t, `translate(${f(x, 2)} ${f(y, 2)}) rotate(${f(deg, 2)})`);
const text = (x, y, s, cls = 'lbl', anchor = 'middle') => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;
/* Exact paths: strings, belts and chains are not wobbled, so what you see is what is measured. */
const run = (pts, cls, dash) => `<polyline class="run ${cls}" points="${pts.map(p => p.map(v => f(v, 2)).join(',')).join(' ')}"${dash == null ? '' : ` style="stroke-dashoffset:${f(dash, 2)}"`}/>`;
const ring = (x, y, r, cls, dash) => `<circle class="run ${cls}" cx="${x}" cy="${y}" r="${r}"${dash == null ? '' : ` style="stroke-dashoffset:${f(dash, 2)}"`}/>`;
const spoke = (x, y, r, a, cls = 's', n = 3) => circle(x, y, r, cls) + Array.from({ length: n }, (_, i) => { const t = a + i * TAU / n; return line([[x, y], [x + r * .82 * Math.cos(t), y + r * .82 * Math.sin(t)]], cls); }).join('');
const ball = (x, y, r = 11) => circle(x, y, r, 'p');
const arrow = (x1, y1, x2, y2, cls = 'm') => { if (Math.hypot(x2 - x1, y2 - y1) < 3) return ''; const a = Math.atan2(y2 - y1, x2 - x1), h = k => [x2 - 8 * Math.cos(a + k), y2 - 8 * Math.sin(a + k)]; return line([[x1, y1], [x2, y2]], cls) + line([h(.5), [x2, y2], h(-.5)], cls); };
/* Point a share q along a polyline. */
const along = (pts, q) => { let d = clamp(q, 0, 1) * G.length(pts); for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], s = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= s) return [a[0] + (b[0] - a[0]) * d / s, a[1] + (b[1] - a[1]) * d / s]; d -= s; } return pts.at(-1); };
/* A belt or chain round two pulleys: two straight runs and the wrap on the far side of each. It moves clockwise for a positive dash shift of -angle*radius. */
function belt(x1, y1, r1, x2, y2, r2) {
  const D = Math.hypot(x2 - x1, y2 - y1), dir = Math.atan2(y2 - y1, x2 - x1), t = Math.asin((r1 - r2) / D);
  const arc = (x, y, r, a0, a1) => Array.from({ length: 25 }, (_, i) => { const a = dir + a0 + (a1 - a0) * i / 24; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
  const top = arc(x1, y1, r1, t - Math.PI / 2, t - Math.PI / 2)[0];
  return [top, ...arc(x2, y2, r2, t - Math.PI / 2, Math.PI / 2 - t), ...arc(x1, y1, r1, Math.PI / 2 - t, 3 * Math.PI / 2 + t)];
}
/* Rotation of a gear that meshes with one turned th, contact in direction beta: a tooth meets a gap. */
const mate = (th, n1, beta, n2) => beta + Math.PI - (.5 - (((beta - th) * n1 / TAU) % 1)) * TAU / n2;
/* A loose wire of fixed length between two points: find how far the loop must bulge (in directions u and v). */
function hang(p, q, len, u, v) {
  const bez = k => { const c = [p[0] + u[0] * k, p[1] + u[1] * k], d = [q[0] + v[0] * k, q[1] + v[1] * k]; return Array.from({ length: 33 }, (_, i) => { const t = i / 32, m = 1 - t; return [0, 1].map(j => m * m * m * p[j] + 3 * m * m * t * c[j] + 3 * m * t * t * d[j] + t * t * t * q[j]); }); };
  let lo = 0, hi = len * 2; for (let i = 0; i < 24; i++) { const k = (lo + hi) / 2; if (G.length(bez(k)) < len) lo = k; else hi = k; }
  return bez(lo);
}
/* A spur gear with n teeth and module m: pitch radius m*n/2, so two gears touch when centres are r1+r2 apart. */
function gear(x, y, n, m, a, cls = 's', mark = true) {
  const r = m * n / 2, ro = r + m, ri = r - 1.15 * m, step = TAU / n, pts = [];
  for (let i = 0; i < n; i++) for (const [q, rr] of [[-.30, ri], [-.17, ro], [.17, ro], [.30, ri]]) pts.push(f(x + rr * Math.cos(a + (i + q) * step), 2) + ',' + f(y + rr * Math.sin(a + (i + q) * step), 2));
  return `<polygon class="gear ${cls}" points="${pts.join(' ')}"/>` + (mark ? line([[x, y], [x + ri * .8 * Math.cos(a), y + ri * .8 * Math.sin(a)]], cls) : '') + circle(x, y, 3, cls);
}

/* ---------- slides ---------- */
const Y = h => 258 - h;                              // height to screen
const sx = x => x * 1.15 + 20;
const flip = pts => pts.map(([x, h]) => [sx(x), Y(h)]);
const stages = y => [100, 122, 146].map((x, i) => rect(sx(x), Y(y[i] + L), 10, L, i ? 'm' : 's')).join('');
/* [x, height, radius in x units, side]: side 1 means the string runs over the top of the pulley, -1 under it. */
const pulleys = list => list.map(([x, h, r, side]) => circle(sx(x), Y(h) + side * sx(r) - side * sx(0), sx(r) - sx(0), 's')).join('');
const marks = y => `<path class="tick" d="M${sx(182)} ${Y(L)}H${sx(196)}M${sx(182)} ${Y(y[2] + L)}H${sx(196)}M${sx(189)} ${Y(L)}V${Y(y[2] + L)}"/>`;
function lift(rig, back) {
  return ['Height', .6, (u, o = {}) => {
    /* sameDrive: every lift gets the same string from the same spool, so cascade tops out at half the slider. */
    const q = o.sameDrive && rig === 'cascade' ? clamp(u * G.N, 0, 1) : u, { y, d } = G.lift(rig, q), full = G.full(rig), a = d / 9;
    let s = line([[30, 262], [370, 262]], 's') + stages(y) + marks(y);
    s += pulleys(rig === 'cascade' ? [[104, L, 8, 1], [128, y[1] + L, 8, 1]] : [[104, L, 8, 1], [117, y[1], 5, -1], [129, y[1] + L, 7, 1]]);
    if (back === 'cascade') s += pulleys([[154, y[1], 6, -1]]);
    s += G.extendStrings(rig, y).map(p => run(flip(p), 'ext')).join('') + spoke(sx(96) - 11, Y(0), 11, d / 11, 'm');
    const r = [['Stage 1 risen', times(y[1] / S) + ' one stage travel'], ['Top stage risen', times(y[2] / S) + ' one stage travel'], ['String taken in', times(d / S) + ' one stage travel']];
    if (back === 'elastic') { const n = 14, x = sx(172), top = Y(y[2]), bot = Y(0), zig = Array.from({ length: n + 1 }, (_, i) => [x + (i % n ? (i % 2 ? 4 : -4) : 0), bot - (bot - top) * i / n]); s += line([[sx(156), top], [x, top]], 's') + (y[2] > 4 ? run(zig, 'ret') : ''); r.push(['Pull back down', y[2] ? pct(y[2] / (G.N * S)) + ' of its most' : 'slack']); }
    else if (back) {
      const paths = G.returnStrings(back, y), ratio = back === 'cascade' ? (rig === 'cascade' ? 1 : 1 / G.N) : (rig === 'cascade' ? G.N : 1);
      const hb = back === 'cascade' ? y[1] : y[2], from = sx(back === 'cascade' ? 132 : 156);
      s += paths.map(p => run(flip(p), 'ret')).join('') + line([[from, Y(hb)], [sx(172), Y(hb)]], 's');
      s += spoke(sx(172) + 11 * ratio, Y(0), 11 * ratio, d / 11, 'm');
      r.push(['Return spool gives out', times((back === 'cascade' ? y[1] : y[2]) / S) + ' one stage travel'], ['Its size vs the extend spool', f(ratio, ratio < 1 ? 1 : 0) + '×']);
    }
    s += text(sx(105), 282, 'base') + text(sx(128), 282, '1') + text(sx(152), 282, '2');
    if (back) s += text(396, 24, 'extend string', 'lbl ext', 'end') + text(396, 42, back === 'elastic' ? 'surgical tubing' : 'return string', 'lbl ret', 'end');
    return { s, r };
  }];
}
const beltLift = ['Height', .5, u => {
  const h = u * 150, x = 170, top = Y(190), bot = Y(4), R = 14;
  return { s: line([[30, 262], [370, 262]], 's') + rect(x - 34, top - 6, 10, bot - top + 12, 's') + run(belt(x, bot, R, x, top, R), 'belt', h) + spoke(x, top, R, -h / R, 's') + spoke(x, bot, R, -h / R, 'm') + rect(x + R - 3, Y(h + 34), 56, 30, 'm') + ball(x + R + 30, Y(h + 48), 12) + line([[x - 24, top], [x, top]], 's') + line([[x - 24, bot], [x, bot]], 's'),
    r: [['Carriage', pct(u) + ' of travel'], ['Pulley turns', f(h / (TAU * R), 2)]] };
}];
const rack = ['Height', .5, u => {
  const h = u * 80, m = 6, n = 14, r = m * n / 2, x = 190, cy = 170, p = Math.PI * m, back = x + r + 20;
  const teeth = []; for (let i = -4; i <= 4; i++) { const t = cy - h + i * p; teeth.push([x + r + m, t - 5], [x + r - m, t - 2], [x + r - m, t + 2], [x + r + m, t + 5]); }
  const top = teeth[0][1] - 4, bot = teeth.at(-1)[1] + 4;
  return { s: line([[30, 262], [370, 262]], 's') + rect(x - 6, cy, 12, 92, 's') + run([[x + r + m, top], ...teeth, [x + r + m, bot], [back, bot], [back, top], [x + r + m, top]], 'rack') + gear(x, cy, n, m, Math.PI / n - h / r, 'm') + rect(back, cy - h - 60, 46, 22, 'm'),
    r: [['Rack moved', pct(u) + ' of travel'], ['Pinion turns', f(h / (TAU * r), 2)], ['Per turn', '&pi; &times; module &times; teeth']] };
}];
const screw = ['Turns of the screw', .5, u => {
  const turns = u * 12, lead = 12, h = turns * lead, x = 200, top = 40, bot = 236;
  /* The nut rides in the thread, so the thread must look like it climbs with the nut. */
  let t = ''; for (let k = top + lead - (turns % 1) * lead; k <= bot; k += lead) t += run([[x - 12, k], [x + 12, k - 6]], 's');
  return { s: line([[30, 262], [370, 262]], 's') + rect(x - 10, top, 20, bot - top, 's') + t + rect(x - 30, bot - 26 - h, 60, 22, 'm') + rect(x + 34, bot - 32 - h, 60, 10, 'm') + rect(x - 28, bot, 56, 26, 'm'),
    r: [['Screw turns', f(turns, 1)], ['Nut moved', pct(u) + ' of travel'], ['Nut moves per turn', 'one lead']] };
}];
const assist = ['Spring pull, as a share of the weight', .7, u => {
  const n = 18, x = 130, top = 60, car = 180, zig = Array.from({ length: n + 1 }, (_, i) => [x + (i % n ? (i % 2 ? 6 : -6) : 0), top + (car - top) * i / n]);
  const W = 80, F = u * W;
  return { s: line([[90, top], [310, top]], 's') + run(zig, 'ret') + run([[250, top], [250, car]], 'ext') + circle(250, top, 10, 's') + rect(105, car, 170, 26, 'm') + arrow(190, car + 30, 190, car + 30 + W, 's') + text(214, car + 80, 'weight', 'lbl', 'start') + arrow(130, top - 6, 130, top - 6 - F * .6) + text(120, 30, 'spring', 'lbl', 'end') + arrow(270, car - 8, 270, car - 8 - (W - F)) + text(280, car - 40, 'motor', 'lbl', 'start'),
    r: [['Spring holds', pct(u)], ['Motor holds', pct(1 - u)]] };
}];
function slideKind(kind) {
  return ['Extension', .55, u => {
    const e = u * 130, x = 60, y = 150;
    let s = line([[30, 230], [370, 230]], 's');
    if (kind === 'drawer') { s += rect(x, y, 170, 36, 's', 3) + rect(x + e * .5, y + 7, 170, 22, 's', 3) + rect(x + e, y + 13, 170, 10, 'm', 2); for (const [bx, gap] of [[x + 85 + e * .25, 3.5], [x + 85 + e * .75, 10]]) for (let i = -1; i <= 1; i++) for (const by of [gap, 36 - gap]) s += circle(bx + i * 14, y + by, 3, 'm'); }
    else if (kind === 'extrusion') { s += rect(x, y + 18, 190, 24, 's', 2) + line([[x, y + 30], [x + 190, y + 30]], 's') + rect(x + e, y - 8, 190, 24, 'm', 2) + line([[x + e, y + 4], [x + e + 190, y + 4]], 'm'); for (const wx of [x + 175, x + e + 15]) s += spoke(wx, y + 17, 9, wx + e / 9, 's'); }
    else { s += rect(x, y + 20, 300, 14, 's', 2) + rect(x + 20 + e, y - 4, 80, 24, 'm', 4); /* The loaded balls roll between rail and block, so they fall behind it and come back over the top. */
      for (let i = 0; i < 6; i++) { const k = (((i * 11 - e * .5) % 66) + 66) % 66; s += circle(x + 27 + e + k, y + 16, 3, 'm') + circle(x + 27 + e + 66 - k, y + 2, 3, 's'); } }
    return { s: s + ball(x + (kind === 'mgn' ? 60 + e : e + (kind === 'drawer' ? 160 : 180)), y - (kind === 'mgn' ? 15 : kind === 'drawer' ? -4 : 19), 9), r: [['Extended', pct(u)], ['Balls or wheels move', kind === 'drawer' ? 'half as far as the stage' : kind === 'mgn' ? 'round a loop in the block' : 'with their stage']] };
  }];
}

/* ---------- arms ---------- */
const bar = (a, b, cls = 'm') => line([a, b], cls) + circle(a[0], a[1], 5, 's') + circle(b[0], b[1], 5, 's');
const tray = (p, deg = 0) => at(rect(-4, -30, 8, 34, 's') + rect(0, -2, 44, 8, 's') + ball(24, -14), p[0], p[1], deg);
const pol = (o, len, a) => [o[0] + len * Math.cos(a), o[1] - len * Math.sin(a)];
const post = o => rect(o[0] - 12, o[1], 24, 262 - o[1], 's') + line([[30, 262], [370, 262]], 's');
const pivot = ['Arm angle', .55, u => {
  const a = -.35 + u * 1.75, o = [130, 190], e = pol(o, 130, a);
  return { s: post(o) + bar(o, e) + tray(e, -a * 180 / Math.PI) + arrow((o[0] + e[0]) / 2, (o[1] + e[1]) / 2 + 6, (o[0] + e[0]) / 2, (o[1] + e[1]) / 2 + 52, 's') + text(e[0], e[1] - 46, 'tray', 'lbl watch'),
    r: [['Arm', f(a * 180 / Math.PI) + '&deg;'], ['Tray tilts', f(a * 180 / Math.PI) + '&deg;, with the arm'], ['Torque needed', pct(Math.cos(a)) + ' of the most']] };
}];
const fourbar = ['Arm angle', .55, u => {
  const a = -.5 + u * 1.6, o = [130, 200], o2 = [130, 150], e = pol(o, 130, a), e2 = pol(o2, 130, a);
  return { s: post(o2) + bar(o, e) + bar(o2, e2) + line([e, e2], 's') + tray(e, 0), r: [['Arm', f(a * 180 / Math.PI) + '&deg;'], ['Tray tilts', '0&deg;, both bars stay parallel'], ['Height gained', times(Math.sin(a) - Math.sin(-.5)) + ' arm length']] };
}];
const dr4b = ['Height', .5, u => {
  const a = .2 + u * 1.05, l = 74, px = 240, py = 252;
  /* lower bars turn about two pins in the base, upper bars about two pins in the middle piece; the gears tie the halves */
  const p = [px, py], p2 = [px, py - 36], m = pol(p, l, Math.PI - a), m2 = pol(p2, l, Math.PI - a), q = [m[0], m[1] - 72], q2 = [m[0], m[1] - 108], e = pol(q, l, a), e2 = pol(q2, l, a);
  return { s: line([[30, 262], [370, 262]], 's') + `<path class="tick" d="M${px} 262V20"/>` + rect(p[0] - 8, p2[1] - 8, 16, 262 - p2[1] + 8, 's') + rect(m[0] - 8, q2[1] - 8, 16, m[1] - q2[1] + 16, 's')
    + gear(m2[0], m2[1], 12, 3, -a, 's') + gear(q[0], q[1], 12, 3, mate(-a, 12, -Math.PI / 2, 12), 's') + bar(p, m) + bar(p2, m2) + bar(q, e) + bar(q2, e2)
    + rect(e[0] - 7, e2[1] - 7, 14, 50, 's') + rect(e[0], e[1] - 8, 40, 8, 's') + ball(e[0] + 22, e[1] - 20) + text(m[0] - 30, m2[1] - 14, 'middle piece', 'lbl', 'end') + text(e[0] + 46, e[1] + 14, 'straight up', 'lbl watch', 'start'),
    r: [['Each arm', f(a * 180 / Math.PI) + '&deg;'], ['Sideways drift', '0, the two halves cancel'], ['Height gained', times(2 * (Math.sin(a) - Math.sin(.2))) + ' arm length']] };
}];
const v4b = ['Arm angle', .55, u => {
  const a = -.4 + u * 2.4, o = [190, 190], e = pol(o, 120, a), end = G.virtualBar(a, 1, 1), R = 24;
  return { s: post(o) + line([o, e], 's') + gear(o[0], o[1], 16, 3, 0) + gear(e[0], e[1], 16, 3, end, 'm') + run(belt(o[0], o[1], R, e[0], e[1], R), 'belt', -a * R) + tray(e, -end * 180 / Math.PI) + text(o[0] - 36, o[1] + 40, 'fixed to the post', 'lbl', 'end'),
    r: [['Arm', f(a * 180 / Math.PI) + '&deg;'], ['Sprockets', 'equal, so 1:1'], ['Tray tilts', f(end * 180 / Math.PI) + '&deg;']] };
}];
const diff = ['Move', .35, u => {
  /* first half: both sides turn the same way (pitch). second half: opposite ways (roll). */
  const k = clamp(u * 2, 0, 1), j = clamp(u * 2 - 1, 0, 1), a = k * 1.1 - .55 + j * 1.6, b = k * 1.1 - .55 - j * 1.6, w = G.diffWrist(a, b);
  /* Front view: the side gears are seen edge on (their teeth slide up or down), the output gear end on. */
  const R = 46, cx = 130, cy = 120, c = Math.cos(w.pitch), oy = cy + R * Math.sin(w.pitch);
  const side = (x, dir, ang) => { let t = poly([[x - 11 * dir, cy - R], [x + 11 * dir, cy - R + 14], [x + 11 * dir, cy + R - 14], [x - 11 * dir, cy + R]], 's'); for (let i = 0; i < 12; i++) { const p = ang + i * TAU / 12; if (Math.cos(p) > .15) t += line([[x - 11 * dir, cy + R * Math.sin(p)], [x + 11 * dir, cy + (R - 14) * Math.sin(p)]], 'm'); } return t; };
  const out = circle(0, 0, 32, 's') + Array.from({ length: 12 }, (_, i) => { const p = -w.roll + i * TAU / 12; return line([[24 * Math.cos(p), 24 * Math.sin(p)], [32 * Math.cos(p), 32 * Math.sin(p)]], 'm'); }).join('') + line([[0, 0], [20 * Math.sin(w.roll), -20 * Math.cos(w.roll)]], 'm') + circle(0, 0, 4, 'p');
  return { s: line([[cx - R - 30, cy], [cx + R + 30, cy]], 's') + side(cx - R, 1, a) + side(cx + R, -1, b) + g(out, `translate(${cx} ${f(oy, 2)}) scale(1 ${f(c, 3)})`)
    + text(cx - R - 8, cy + R + 24, 'left servo') + text(cx + R + 8, cy + R + 24, 'right servo') + text(cx, cy - R - 24, 'seen from the front')
    + at(rect(-64, -10, 52, 20, 's') + line([[-64, -16], [-64, 16]], 'm') + circle(0, 0, 7, 'p'), 345, cy, -w.pitch * 180 / Math.PI) + text(316, cy - R - 24, 'from the side') + text(316, cy + R + 24, 'pitch'),
    r: [['Left', f(a * 57.3) + '&deg;'], ['Right', f(b * 57.3) + '&deg;'], ['Pitch = half the sum', f(w.pitch * 57.3) + '&deg;'], ['Roll = half the difference', f(w.roll * 57.3) + '&deg;']] };
}];
const counter = ['Counterweight, as a share of the arm', .6, u => {
  const a = .35, o = [170, 160], e = pol(o, 150, a), c = pol(o, -60, a), r = 6 + Math.sqrt(u) * 18;
  return { s: post(o) + bar(c, e) + rect(e[0] - 4, e[1] - 30, 30, 30, 'm') + (u > .02 ? circle(c[0], c[1], r, 'm') : '') + arrow(e[0] + 12, e[1] + 8, e[0] + 12, e[1] + 78, 's') + (u > .02 ? arrow(c[0], c[1] + r + 2, c[0], c[1] + r + 2 + 70 * u, 's') : ''),
    r: [['Motor torque needed', pct(1 - u)], ['Extra mass if 40% as far out', f(u * 2.5, 2) + ' × the load'], ['Balanced at every angle', 'yes, both sides use cos θ']] };
}];

/* ---------- intake ---------- */
const floor = line([[10, 250], [390, 250]], 's');
function intake(kind) {
  return ['Time', .45, u => {
    const R = kind === 'tubing' ? 26 : 32, cx = 200, cy = 250 - 2 * 16 - R + 8, a = -u * TAU * 4;
    const path = [[30, 234], [cx - 40, 234], [cx, 242], [260, 232], [340, 205]], [bx, by] = along(path, u);
    const near = clamp(1 - Math.abs(bx - cx) / 40, 0, 1);
    let roller = '';
    if (kind === 'tubing') roller = circle(cx, cy, 8, 's') + Array.from({ length: 6 }, (_, i) => { const t = a + i * TAU / 6, bend = near * clamp(Math.sin(t), 0, 1) * .9, tip = t + .3 + bend; return `<path class="flap" d="M${f(cx + 8 * Math.cos(t))} ${f(cy + 8 * Math.sin(t))}Q${f(cx + 22 * Math.cos(t))} ${f(cy + 22 * Math.sin(t))} ${f(cx + 34 * Math.cos(tip))} ${f(cy + 34 * Math.sin(tip))}"/>`; }).join('');
    else if (kind === 'compliant') roller = g(spoke(0, 0, R, a, 'm', 8), `translate(${cx} ${cy + near * 4}) scale(${1 + near * .06} ${1 - near * .18})`);
    else roller = spoke(cx, cy, R, a, 'm', 4);
    return { s: floor + line([[cx, cy], [330, 140]], 's') + line([[232, 250], [360, 204]], 's') + roller + ball(bx, by, 16) + arrow(cx - 46, cy + 4, cx - 22, cy + 34),
      r: [['Roller turns', f(u * 4, 1)], ['Surface per turn', '&pi; &times; diameter'], ['Contact', near > .2 ? (kind === 'roller' ? 'hard wheel: the gap must be right' : 'soft: it gives, and keeps gripping') : 'not touching yet']] };
  }];
}
const vector = ['Time', .4, u => {
  /* Seen from above. We see the top of each roller; the piece touches the underside, where the axle points the other way. */
  const y = 30 + u * 200, pull = clamp((y - 100) / 90, 0, 1), x1 = 60 + pull * 135, x2 = 345 - pull * 135;
  let s = '';
  for (let i = 0; i < 8; i++) { const x = 46 + i * 44, side = i < 4 ? -1 : 1; s += rect(x - 18, 130, 36, 50, 's'); for (let k = 0; k < 3; k++) { const yy = 134 + ((k * 16 + u * 200) % 44); s += run([[x - 13 * side, yy - 6], [x + 13 * side, yy + 6]], 'ext'); } }
  return { s: s + ball(x1, y, 16) + ball(x2, Math.max(30, y - 40), 16) + arrow(80, 108, 140, 118) + arrow(320, 108, 260, 118) + text(200, 290, 'into the robot') + arrow(200, 250, 200, 275),
    r: [['Left piece', pull < 1 ? 'moving to the middle' : 'centred'], ['Right piece', 'mirrored rollers push the other way']] };
}];
const claw = ['Close', .55, u => {
  const open = (1 - clamp(u / .6, 0, 1)) * 28, lift = clamp((u - .6) / .4, 0, 1) * 70, y = 190 - lift;
  const finger = s => at(line([[0, 0], [s * 18, 32], [s * 8, 68]], 'm') + circle(0, 0, 5, 's'), 200 + s * 22, y - 30, -s * open);
  return { s: floor + rect(176, y - 66, 48, 30, 's') + line([[200, y - 66], [200, 20]], 's') + finger(-1) + finger(1) + ball(200, 232 - lift, 28) + (u > .55 ? arrow(130, y + 16, 156, y + 16) + arrow(270, y + 16, 244, y + 16) : ''),
    r: [['Fingers', u < .6 ? 'closing' : 'holding'], ['Lift', lift ? 'lifting' : 'on the floor']] };
}];
const passive = ['Time', .4, u => {
  const bx = 40 + clamp(u * 1.6, 0, 1) * 70, inX = bx + clamp((u - .3) / .7, 0, 1) * 70;
  const hx = 150 + clamp(u / .55, 0, 1) * 110, cy = 200, pinch = clamp((u - .55) / .25, 0, 1), yc = 236 - clamp((u - .8) / .2, 0, 1) * 50, open = (1 - pinch) * 16;
  return { s: line([[10, 110], [390, 110]], 'dash') + text(40, 24, 'active: the part moves the piece', 'lbl', 'start') + line([[30, 100], [190, 100]], 's') + spoke(110, 50, 24, -u * TAU * 3, 'm', 4) + ball(inX - 10, 86, 13)
      + text(40, 132, 'passive: you bring the part to the piece', 'lbl', 'start') + line([[30, 280], [370, 280]], 's') + ball(260, yc + 28, 16) + g(line([[0, 0], [-18, 20], [-14, 46]], 'm'), `translate(${f(hx - 12 - open)} ${f(yc - 4)})`) + g(line([[0, 0], [18, 20], [14, 46]], 'm'), `translate(${f(hx + 12 + open)} ${f(yc - 4)})`) + rect(hx - 18, yc - 24, 36, 20, 's') + arrow(150, cy - 20, 215, cy - 20),
    r: [['Active', inX > 120 ? 'has it, still driving' : 'reaching'], ['Passive', pinch < 1 ? 'still lining up' : 'gripped']] };
}];

/* ---------- transfer ---------- */
const direct = ['Time', .4, u => {
  const path = [[30, 232], [150, 232], [200, 205], [240, 196]], [x, y] = along(path, u * 1.4), up = clamp((u - .75) / .25, 0, 1) * 90;
  return { s: floor + spoke(150, 190, 30, -u * TAU * 3, 'm', 4) + line([[150, 190], [215, 225]], 's') + at(line([[-34, -30], [-30, 14], [34, 14], [40, -30]], 's'), 240, 196 - up) + ball(x, y - up, 14) + line([[300, 250], [300, 60]], 's') + rect(274, 188 - up, 26, 20, 's'), r: [['Parts between intake and scorer', '0'], ['State', u < .72 ? 'collecting' : 'already in the scorer']] };
}];
const flipT = ['Time', .5, u => {
  const a = clamp((u - .2) / .5, 0, 1) * 2.3, o = [200, 224], e = pol(o, 100, Math.PI - a), shot = clamp((u - .72) / .28, 0, 1);
  const turn = a, hx = e[0] + 22 * Math.sin(turn), hy = e[1] - 22 * Math.cos(turn);
  const [x, y] = shot ? along([e, [e[0] + 30, e[1] + 10], [e[0] + 70, e[1] + 44]], shot) : (u < .2 ? along([[30, 232], e], u / .2) : e);
  return { s: floor + post(o) + bar(o, e) + spoke(hx, hy, 16, shot ? u * 40 : -u * 40, 'm', 4) + at(line([[-30, -26], [-24, 12], [28, 12], [34, -26]], 's'), 318, 210) + ball(x, y, 13), r: [['Intake angle', f(a * 57.3) + '&deg;'], ['State', u < .2 ? 'intake on the floor' : u < .72 ? 'flipping over' : 'spitting it out']] };
}];
const conveyor = ['Time', .45, u => {
  const a = [70, 230], b = [300, 100], d = u * 1.7 * Math.hypot(b[0] - a[0], b[1] - a[1]);
  const piece = k => { const q = u * 1.7 - k * .34; return q < 0 || q > 1 ? '' : ball(a[0] + (b[0] - a[0]) * q - 8, a[1] + (b[1] - a[1]) * q - 17, 14); };
  return { s: floor + run(belt(a[0] + 4, a[1] + 7, 8, b[0] + 4, b[1] + 7, 8), 'belt', -d) + spoke(a[0] + 4, a[1] + 7, 8, d / 8, 'm') + spoke(b[0] + 4, b[1] + 7, 8, d / 8, 's') + line([[60, 180], [286, 52]], 's') + piece(0) + piece(1) + piece(2), r: [['Belt', 'carries each piece the same speed'], ['Pieces held in a line', String([0, 1, 2].filter(k => { const q = u * 1.7 - k * .34; return q >= 0 && q <= 1; }).length)]] };
}];
const grate = ['Time', .4, u => {
  const inn = clamp(u * 1.8, 0, 1), up = clamp((u - .55) / .45, 0, 1) * 130, cx = 80 + inn * 120, by = up > 14 ? 188 - up : 188;
  const forks = (x, y, cls, off) => [0, 1, 2].map(i => line([[x - 39 + i * 28 + off, y], [x - 39 + i * 28 + off, y + 40]], cls)).join('');
  return { s: floor + forks(cx, 202, 'm', 0) + forks(200, 216 - up, 's', 14) + line([[cx - 50, 242], [cx + 40, 242]], 'm') + line([[160, 256 - up], [260, 256 - up]], 's') + ball(cx, by, 15) + text(40, 40, 'one set of fingers passes between the other', 'lbl', 'start'), r: [['State', u < .55 ? 'intake brings it' : up > 14 ? 'lifted out by the scorer' : 'fingers interleave']] };
}];

/* ---------- shooter ---------- */
function shooter(two) {
  return [two ? 'Bottom wheel speed' : 'Wheel speed', two ? .8 : .7, u => {
    const top = two ? 1 : 0, vb = two ? u : 0, vw = two ? top : u, v = G.exitSpeed(vw, vb), R = 40, spin = two ? top - u : u;
    /* Two wheels squeeze the ball from both sides. One wheel rolls it up a still hood, 76 = wheel + ball across. */
    const c = [170, 210], P = (r, deg) => [c[0] + r * Math.cos(deg * Math.PI / 180), c[1] - r * Math.sin(deg * Math.PI / 180)];
    const off = two ? [210, 150] : P(58, 128), rise = two ? .25 : .78;
    const flight = v ? Array.from({ length: 30 }, (_, i) => { const d = i * 10; return [off[0] + d, off[1] - d * rise + d * d / (700 * v * v + 80)]; }).filter(p => p[0] < 395 && p[1] < 262 && p[1] > 8) : [];
    const k = u * 20;
    let s = floor + (two ? spoke(160, 94, R, -k, 'm', 4) + spoke(160, 206, R, k * u, 'm', 4) : spoke(c[0], c[1], R, k, 'm', 4) + run(Array.from({ length: 16 }, (_, i) => P(76, 180 - i * 52 / 15)), 'hoodline'));
    if (flight.length > 1) s += run(flight, 'aim');
    s += (two ? ball(120, 150, 18) : ball(...P(58, 180), 18)) + ball(...(flight[6] || off), 18);
    return { s, r: two ? [['Top rim speed', '100%'], ['Bottom rim speed', pct(u)], ['Ball leaves at', pct(v)], ['Spin', spin < .02 ? 'none' : 'topspin, ' + pct(spin) + ' of rim speed']] : [['Rim speed', pct(u)], ['Ball leaves at about', pct(v)], ['Spin', u ? 'backspin' : 'none']] };
  }];
}
const hood = ['Hood angle', .45, u => {
  const ang = 25 + u * 45, a = ang * Math.PI / 180, c = [110, 200], R = 51, exit = [c[0] + R * Math.cos(a + Math.PI / 2), c[1] - R * Math.sin(a + Math.PI / 2)];
  const v = 8.4, pts = []; for (let t = 0; t < 2.6; t += .06) { const x = exit[0] + v * Math.cos(a) * t * 22, y = exit[1] - (v * Math.sin(a) * t - 4.9 * t * t) * 22; if (x > 395 || y > 250) break; pts.push([x, y]); }
  const arc = Array.from({ length: 20 }, (_, i) => { const t = Math.PI + .35 - i / 19 * (Math.PI / 2 + .35 - a); return [c[0] + (R + 15) * Math.cos(t), c[1] - (R + 15) * Math.sin(t)]; });
  return { s: floor + spoke(c[0], c[1], 36, u * 9, 's', 4) + run(arc, 'hoodline') + run(pts.filter(p => p[1] > 4), 'aim') + ball(exit[0], exit[1], 15), r: [['Launch angle', f(ang) + '&deg;'], ['Same speed', 'only the angle changes'], ['No air in this drawing', 'real shots fall shorter']] };
}];
const feeder = ['Time', .5, u => {
  const shots = [.18, .5, .82], speed = 1 - shots.reduce((n, t) => n + (u > t ? .3 * Math.exp(-(u - t) * 14) : 0), 0);
  const gate = shots.some(t => Math.abs(u - (t - .06)) < .06);
  const balls = shots.map((t, i) => { const q = (u - (t - .12)) / .24; if (q < 0) return ball(70 - i * 30, 120, 13); if (q > 1) return ''; return ball(...along([[70, 120], [150, 120], [230, 110], [330, 40]], q), 13); }).join('');
  const trace = Array.from({ length: 101 }, (_, i) => { const t = i / 100, w = 1 - shots.reduce((n, s) => n + (t > s ? .3 * Math.exp(-(t - s) * 14) : 0), 0); return [40 + t * 320, 300 - w * 80]; });
  return { s: line([[10, 136], [180, 136]], 's') + at(line([[0, 0], [0, -34]], 'm'), 136, 136, gate ? 92 : 0) + spoke(196, 169, 34, u * 70, 'm', 4) + balls + run(trace, 'ghost') + run(trace.slice(0, Math.round(u * 100) + 1), 'ext') + circle(40 + u * 320, 300 - speed * 80, 4, 'm') + text(40, 206, 'wheel speed', 'lbl', 'start'), r: [['Wheel speed', pct(speed)], ['Gate', gate ? 'open' : 'closed']] };
}];

/* ---------- turret ---------- */
const pointer = deg => at(rect(-20, -20, 40, 40, 's') + rect(10, -9, 58, 18, 'm'), 150, 150, deg);
const ringGear = ['Turret angle', .65, u => {
  const a = (u - .5) * Math.PI * 1.6, m = 4, nr = 50, np = 14, R = m * nr / 2, r = m * np / 2, pa = G.meshed(a, nr, np);
  return { s: gear(150, 150, nr, m, a) + pointer(a * 57.3) + gear(150 + R + r, 150, np, m, mate(a, nr, 0, np), 'm') + text(150 + R + r, 210, 'motor'), r: [['Turret', f(a * 57.3) + '&deg;'], ['Motor gear', f(pa * 57.3) + '&deg;'], ['Ratio', f(nr / np, 2) + ' : 1']] };
}];
const tbelt = ['Turret angle', .65, u => {
  const a = (u - .5) * Math.PI * 1.6, R = 78, r = 22, x = 150, x2 = 320;
  return { s: run(belt(x, 150, R, x2, 150, r), 'belt', -a * R) + pointer(a * 57.3) + spoke(x2, 150, r - 4, G.wrapped(a, R, r), 'm') + text(x2, 196, 'motor'), r: [['Turret', f(a * 57.3) + '&deg;'], ['Motor pulley', f(a * R / r * 57.3) + '&deg;'], ['Ratio', f(R / r, 2) + ' : 1']] };
}];
const support = ['Sideways push', .5, u => {
  const tilt = u * 6, F = u * 70;
  const half = (x, label, wide) => at(rect(-70, -8, 140, 14, 'm') + rect(-8, -86, 16, 78, 's'), x, 190, tilt * (wide ? .15 : 1)) + (wide ? [-55, 55].map(d => circle(x + d, 208, 10, 's')).join('') : circle(x, 208, 13, 's')) + rect(x - 75, 220, 150, 12, 's') + (F > 3 ? arrow(x - 20 - F, 108, x - 20, 108) : '') + text(x, 260, label);
  return { s: half(105, 'one centre bearing', false) + half(295, 'wide support', true), r: [['Push at the top', pct(u)], ['Lean', 'the narrow support leans more (sketch, not to scale)']] };
}];
/* A wire of fixed length from a fixed point (radius 100) to the turret hub (radius 30): the spare makes waves that pull out as it winds. */
const wirePath = (a, wave) => Array.from({ length: 70 }, (_, i) => { const q = i / 69, rr = 30 + 70 * q, t = Math.PI / 2 + a * (1 - q) + wave * Math.sin(TAU * q) * Math.sin(Math.PI * q); return [200 + rr * Math.cos(t), 150 + rr * Math.sin(t)]; });
const LIMIT = 200 * Math.PI / 180, WIRE = G.length(wirePath(LIMIT, 0));
const wires = ['Turret angle', .8, u => {
  const deg = (u - .5) * 400, a = deg * Math.PI / 180;
  let lo = 0, hi = 3; for (let i = 0; i < 24; i++) { const k = (lo + hi) / 2; if (G.length(wirePath(a, k)) < WIRE) lo = k; else hi = k; }
  return { s: circle(200, 150, 118, 's', { fill: undefined }) + at(rect(10, -9, 58, 18, 's'), 200, 150, deg - 90) + circle(200, 150, 18, 's') + run(wirePath(a, lo), 'ret') + circle(200, 250, 6, 'm') + text(200, 290, 'fixed end'), r: [['Turret', f(deg) + '&deg;'], ['Wire wound', f(Math.abs(deg) / 360, 2) + ' turns'], ['Room left', f(200 - Math.abs(deg)) + '&deg; before the software stop']] };
}];

const armSpring = ['Arm angle', .5, u => {
  const a = -.2 + u * 1.5, o = [150, 190], e = pol(o, 160, a), post_ = [o[0], o[1] - 90], hook = pol(o, 100, a);
  const dx = hook[0] - post_[0], dy = hook[1] - post_[1], len = Math.hypot(dx, dy), n = 16;
  const zig = Array.from({ length: n + 1 }, (_, i) => { const k = i % n ? (i % 2 ? 6 : -6) : 0; return [post_[0] + dx * i / n - dy / len * k, post_[1] + dy * i / n + dx / len * k]; });
  return { s: post(o) + line([o, post_], 's') + bar(o, e) + run(zig, 'ret') + circle(post_[0], post_[1], 5, 's') + rect(e[0] - 4, e[1] - 28, 28, 28, 's') + arrow(e[0] + 10, e[1] + 6, e[0] + 10, e[1] + 6 + 55 * Math.cos(a), 's'),
    r: [['Arm', f(a * 57.3) + '&deg;'], ['Spring', len > 100 ? 'stretched more' : 'stretched less']] };
}];

/* ---------- cable routing ---------- */
const guide = ['Extension', .5, u => {
  const x = 180 + u * 130, loop = hang([160, 100], [x, 160], 200, [0, 1], [0, 1]);
  return { s: line([[30, 250], [370, 250]], 's') + rect(50, 88, 110, 24, 's', 4) + rect(x, 145, 60, 30, 'm') + run([[30, 100], [160, 100]], 'ext') + run(loop, 'ext') + circle(30, 100, 5, 's'), r: [['Path inside the tube', 'never changes'], ['Slack', 'all of it sits past the mouth']] };
}];
const serviceLoop = ['Extension', .5, u => {
  const x = 140 + u * 200, pts = hang([80, 105], [x, 105], 290, [0, 1], [0, 1]), low = Math.max(...pts.map(p => p[1]));
  return { s: line([[30, 250], [370, 250]], 's') + rect(40, 90, 40, 30, 's') + rect(x, 90, 40, 30, 'm') + run(pts, 'ext'), r: [['Ties apart', pct((x - 140) / 200) + ' of travel'], ['Loop', low > 190 ? 'hangs low: it can snag' : 'pulled up, less to catch']] };
}];
const chainArm = ['Arm angle', .4, u => {
  const a = u * 1.9 - .3, o = [180, 190], e = pol(o, 150, a), p = [o[0] - 10, o[1] + 46], q = pol(o, 54, a);
  return { s: post(o) + bar(o, e) + run(hang(p, q, 170, [-1, 0], [-Math.sin(a), -Math.cos(a)]), 'chain') + circle(p[0], p[1], 6, 's') + circle(q[0], q[1], 6, 'm'), r: [['Wire', 'bends by the joint, not through it'], ['Arm', f(a * 57.3) + '&deg;']] };
}];
const chainTurret = ['Turret angle', .65, u => {
  /* flat circular chain, fixed at 200 degrees on the inner wall. Constant length puts the fold about halfway. */
  const a = u * 300, end = a + 70, ri = 84, ro = 104, len = 16000, fold = (len + ri * 200 + ro * end) / (ri + ro);
  const P = (r, d) => [200 + r * Math.cos(d * Math.PI / 180), 150 + r * Math.sin(d * Math.PI / 180)];
  const arc = (r, d0, d1) => Array.from({ length: 40 }, (_, i) => P(r, d0 + (d1 - d0) * i / 39));
  const mid = P((ri + ro) / 2, fold), half = (ro - ri) / 2, turn = Array.from({ length: 9 }, (_, i) => { const t = fold * Math.PI / 180, s = i * Math.PI / 8; return [mid[0] - half * Math.cos(t) * Math.cos(s) - half * Math.sin(t) * Math.sin(s), mid[1] - half * Math.sin(t) * Math.cos(s) + half * Math.cos(t) * Math.sin(s)]; });
  return { s: circle(200, 150, 118, 's', { fill: undefined }) + circle(200, 150, 66, 's', { fill: undefined }) + at(rect(10, -9, 48, 18, 's'), 200, 150, end) + run([...arc(ri, 200, fold), ...turn, ...arc(ro, fold, end)], 'chain') + circle(...P(ri, 200), 6, 's') + circle(...P(ro, end), 6, 'm'), r: [['Turret turned', f(a) + '&deg;'], ['Fold moved', f(a * ro / (ri + ro)) + '&deg;, about half as far']] };
}];
const chainSide = ['Free run', .6, u => {
  /* horizontal chain: fixed end on the floor, moving end on top; constant length puts the bend at (130 + fixed + moving) / 2 */
  const x = 320 - u * 240, bend = (330 + x) / 2, free = bend - x, sag = Math.pow(free / 125, 4) * 26, R = 30;
  const turn = Array.from({ length: 13 }, (_, i) => { const t = Math.PI / 2 - i * Math.PI / 12; return [bend + R * Math.cos(t), 180 + R * Math.sin(t)]; });
  const upper = Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [bend - free * t, 150 + sag * Math.sin(Math.PI * t)]; });
  return { s: line([[40, 230], [370, 230]], 's') + rect(190, 216, 170, 12, 's', 2) + run([[200, 210], ...turn, ...upper], 'chain') + rect(x - 40, 135, 40, 24, 'm') + circle(200, 210, 6, 's'), r: [['Free upper run', pct(free / 125) + ' of its longest'], ['Sag', sag > 12 ? 'dragging soon: support it' : 'holding its shape']] };
}];
const fill_ = ['Wire size', .5, u => {
  const d = 14 + u * 48, ok = d * 1.1 <= 56;
  return { s: rect(90, 110, 220, 72, 's', 6) + rect(98, 118, 204, 56, 's', 3) + [0, 1, 2].map(i => circle(132 + i * 68, 174 - d / 2, d / 2, i ? 'm' : 'p')).join('') + line([[200 - 34, 118], [200 - 34, 174]], 's') + text(200, 215, ok ? 'fits, with room to move' : 'too tight', ok ? 'lbl good' : 'lbl bad'), r: [['Wire', f(d / 56 * 100) + '% of the inside height'], ['igus asks', '10% clearance round cables']] };
}];

/* ---------- drive (seen from above, front is up) ---------- */
const chassis = rect(140, 70, 120, 160, 's') + arrow(200, 140, 200, 95, 's');
const corners = [[120, 100], [280, 100], [120, 200], [280, 200]];
function wheel(x, y, v, angle, roller, travel, omni) {
  let in_ = rect(-16, -32, 32, 64, 's', 6);
  for (let k = 0; k < 5; k++) { const yy = -24 + ((k * 13 - travel * v) % 52 + 52) % 52 - 2; if (yy > -30 && yy < 28) in_ += omni ? run([[-8, yy - 4], [-8, yy + 4]], 'ext') + run([[8, yy - 4], [8, yy + 4]], 'ext') : run(roller ? [[-12, yy - 6 * roller], [12, yy + 6 * roller]] : [[-12, yy], [12, yy]], 'ext'); }
  const ax = x + (x < 200 ? -36 : 36), dx = 24 * v * Math.sin(angle * Math.PI / 180), dy = -24 * v * Math.cos(angle * Math.PI / 180);
  return at(in_, x, y, angle) + (Math.abs(v) > .02 ? arrow(ax - dx, y - dy, ax + dx, y + dy) : '');
}
const moves = u => { const t = u * Math.PI / 2; return { f: Math.cos(t), r: Math.sin(t) }; };
const mecanum = ['Stick: forward to right', .5, (u, o) => {
  const m = moves(u), w = G.mecanum(m.f, m.r, 0), roll = [1, -1, -1, 1];   // seen from above, the top rollers make an X
  return { s: chassis + corners.map(([x, y], i) => wheel(x, y, w[i], 0, roll[i], o.t * 40)).join('') + arrow(200, 180, 200 + 45 * m.r, 180 - 45 * m.f), r: [['Front left', pct(w[0])], ['Front right', pct(w[1])], ['Back left', pct(w[2])], ['Back right', pct(w[3])]] };
}];
const tank = ['Stick: straight to spin', .3, (u, o) => {
  const l = 1, r = 1 - 2 * u;
  return { s: chassis + corners.map(([x, y], i) => wheel(x, y, i % 2 ? r : l, 0, 0, o.t * 40)).join(''), r: [['Left side', pct(l)], ['Right side', pct(r)], ['Path', u < .02 ? 'straight' : u > .98 ? 'spins in place' : 'an arc']] };
}];
const swerve = ['Stick direction', .35, (u, o) => {
  const d = u * 360, t = d * Math.PI / 180;
  return { s: chassis + corners.map(([x, y]) => circle(x, y, 34, 's', { fill: undefined }) + wheel(x, y, 1, d, 0, o.t * 40)).join('') + arrow(200, 165, 200 + 45 * Math.sin(t), 165 - 45 * Math.cos(t)), r: [['All four modules point', f(d) + '&deg;'], ['Body faces', 'still forward']] };
}];
const xdrive = ['Stick: forward to right', .5, (u, o) => {
  const m = moves(u), at4 = [[130, 80, 45], [270, 80, -45], [130, 220, -45], [270, 220, 45]];
  const v = [m.f + m.r, m.f - m.r, m.f - m.r, m.f + m.r].map(x => x / Math.SQRT2);
  return { s: rect(140, 90, 120, 120, 's') + at4.map(([x, y, a], i) => wheel(x, y, v[i], a, 0, o.t * 40, true)).join('') + arrow(200, 150, 200 + 50 * m.r, 150 - 50 * m.f), r: [['Front left and back right', pct(v[0])], ['Front right and back left', pct(v[1])]] };
}];
const wheelBearings = ['Load on the wheel', .6, u => {
  const F = u * 70;
  /* One bearing holds no moment, so the shaft tips. Two hold it, and only the overhang bends. */
  const half = (y, two) => { const drop = two ? u * 3 : u * 34, pl = two ? [110, 190] : [150];
    return pl.map(x => rect(x - 7, y - 30, 14, 60, 's') + circle(x, y, 9, 'm')).join('') + `<path class="shaft" d="${two ? `M96 ${y}H190Q226 ${y} 262 ${f(y + drop)}` : `M96 ${f(y - drop * .48)}L262 ${f(y + drop)}`}"/>` + spoke(262, y + drop, 26, u * 6, 'm', 4) + (F > 3 ? arrow(300, y - 20 - F * .4, 300, y + 10 + F * .3) : '') + text(60, y - 40, two ? 'two plates' : 'one bearing'); };
  return { s: half(80, false) + half(215, true), r: [['Load', pct(u)], ['Held on one side', 'the shaft tips'], ['Held on both sides', 'much less bend (sketch, not to scale)']] };
}];
const direct_ = ['Hit on the wheel', .4, u => {
  const k = Math.sin(u * Math.PI) * 9;
  return { s: rect(60, 120, 90, 60, 's') + text(105, 155, 'motor') + `<path class="shaft" d="M150 150Q190 150 236 ${150 - k}"/>` + spoke(236, 150 - k, 56, u * 12, 'm', 4) + (u > .02 && u < .98 ? arrow(350, 150, 298, 150 - k) : '') + text(200, 260, 'the gearbox shaft takes every hit'), r: [['Parts in between', '0'], ['Ratio', 'only what the gearbox has']] };
}];
const beltDrive = ['Turns', .4, u => {
  const a = u * TAU * 2;
  return { s: rect(30, 125, 60, 50, 's') + spoke(260, 150, 62, a, 's', 6) + run(belt(60, 150, 22, 260, 150, 22), 'belt', -a * 22) + spoke(60, 150, 22, a, 'm') + spoke(260, 150, 22, a, 'm') + text(60, 210, 'motor') + text(344, 154, 'wheel') + text(260, 236, 'shaft on its own bearings'), r: [['Motor turns', f(u * 2, 2)], ['Wheel turns', f(u * 2, 2)], ['Wheel shaft', 'held by its own bearings']] };
}];

/* ---------- power ---------- */
const gears = ['Turn the small gear', .3, u => {
  const a = u * TAU, n1 = 12, n2 = 36, m = 5.5, r1 = m * n1 / 2, r2 = m * n2 / 2, x = 90, b = G.meshed(a, n1, n2);
  return { s: gear(x, 150, n1, m, a, 'm') + gear(x + r1 + r2, 150, n2, m, mate(a, n1, 0, n2)), r: [['Small, ' + n1 + ' teeth', f(u * 360) + '&deg;'], ['Big, ' + n2 + ' teeth', f(-b * 57.3) + '&deg;, the other way'], ['Ratio', n2 / n1 + ' : 1']] };
}];
function loop(kind) {
  return ['Turn the small wheel', .3, u => {
    const a = u * TAU, r1 = 30, r2 = 75, x = 80, x2 = 290, cls = kind === 'chain' ? 'chain' : 'belt';
    const b = G.wrapped(a, r1, r2), n1 = 8, wheel_ = (cx, r, ang, c) => kind === 'chain' ? gear(cx, 150, Math.round(n1 * r / r1), 2 * r1 / n1, ang, c) : spoke(cx, 150, r - 4, ang, c, 5);
    return { s: wheel_(x, r1, a, 'm') + wheel_(x2, r2, b, 's') + run(belt(x, 150, r1, x2, 150, r2), cls, -a * r1), r: [['Small wheel', f(u * 360) + '&deg;'], ['Big wheel', f(b * 57.3) + '&deg;, the same way'], ['Ratio', f(r2 / r1, 1) + ' : 1']] };
  }];
}
const planet = ['Turn the sun gear', .3, u => {
  const s = 12, p = 12, m = 5, a = u * TAU * 2, q = G.planetary(a, s, p), cx = 200, cy = 150, d = m * (s + p) / 2, R = m * q.ring / 2;
  let out = circle(cx, cy, R + 14, 's', { fill: undefined }) + `<polygon class="gear ring" points="${Array.from({ length: q.ring * 4 }, (_, i) => { const n = Math.floor(i / 4), k = [-.3, -.17, .17, .3][i % 4], rr = [R + m * 1.1, R - m, R - m, R + m * 1.1][i % 4], t = (n + k) * TAU / q.ring; return f(cx + rr * Math.cos(t), 2) + ',' + f(cy + rr * Math.sin(t), 2); }).join(' ')}"/>`;
  for (let i = 0; i < 3; i++) { const t = q.carrier + i * TAU / 3, px = cx + d * Math.cos(t), py = cy + d * Math.sin(t); out += line([[cx, cy], [px, py]], 'arm') + gear(px, py, p, m, q.planet + Math.PI / p, 's'); }
  return { s: out + gear(cx, cy, s, m, a, 'm'), r: [['Sun, ' + s + ' teeth', f(a * 57.3) + '&deg;'], ['Carrier (output)', f(q.carrier * 57.3) + '&deg;'], ['Ring, ' + q.ring + ' teeth', 'held still'], ['Ratio', f((s + q.ring) / s, 2) + ' : 1']] };
}];
const worm = ['Turns of the worm', .25, u => {
  const turns = u * 5, n = 28, m = 6, R = m * n / 2, pitch = Math.PI * m, cy = 80 + R + 12;
  let t = ''; for (let i = -1; i < 7; i++) { const x = 140 + (i + turns % 1) * pitch; if (x > 138 && x < 252) t += run([[x + 7, 62], [x - 7, 92]], 's'); }
  return { s: rect(138, 64, 124, 26, 'm') + t + line([[110, 77], [138, 77]], 's') + line([[262, 77], [292, 77]], 's') + gear(200, cy, n, m, -Math.PI / 2 + turns * TAU / n), r: [['Worm turns', f(turns, 2)], ['Wheel turns', f(turns / n, 3)], ['Ratio', n + ' : 1']] };
}];
const servoGear = ['Servo position', .7, u => {
  const range = 270, a = (u - .5) * range * Math.PI / 180, n1 = 30, n2 = 15, m = 5, r1 = m * n1 / 2, r2 = m * n2 / 2, b = G.meshed(a, n1, n2);
  return { s: rect(70, 120, 70, 110, 's') + gear(105, 150, n1, m, a - Math.PI / 2, 'm') + gear(105 + r1 + r2, 150, n2, m, mate(a - Math.PI / 2, n1, 0, n2), 's', false) + at(rect(0, -5, 90, 10, 's'), 105 + r1 + r2, 150, b * 57.3 - 90) + text(105, 250, 'servo'), r: [['Servo', f(a * 57.3) + '&deg; of ' + range + '&deg;'], ['Output', f(b * 57.3) + '&deg;'], ['Range', f(range * n1 / n2) + '&deg;'], ['Torque', pct(n2 / n1)]] };
}];

/* ---------- structure ---------- */
function beam(kind) {
  return ['Load at the end', .6, u => {
    const k = kind === 'channel' ? 8 : 34, sag = u * k;
    const body = w => `<path class="beam" d="M80 ${130}Q220 130 330 ${130 + sag}L330 ${130 + sag + w}Q220 ${130 + w} 80 ${130 + w}Z"/>`;
    const section = kind === 'channel' ? line([[42, 224], [42, 268], [86, 268], [86, 224]], 'm') : rect(50, 240, 28, 28, 'm', 2) + line([[64, 240], [64, 250]], 's') + line([[50, 254], [60, 254]], 's') + line([[78, 254], [68, 254]], 's');
    return { s: rect(50, 90, 30, 120, 's') + body(kind === 'channel' ? 34 : 16) + section + (u > .05 ? arrow(330, 60 + sag, 330, 125 + sag) : '') + text(64, 290, 'cross section'), r: [['Load', pct(u)], ['Sag', 'sketch only: deeper shapes sag far less']] };
  }];
}
const plates = ['Push sideways', .5, u => {
  const d = u * 30;
  const frame = (x, lean, brace) => rect(x, 220, 140, 14, 's') + [20, 120].map(p => line([[x + p, 220], [x + p + lean, 90]], 'm')).join('') + rect(x + lean, 76, 140, 14, 's') + (brace ? line([[x + 20, 220], [x + 120 + lean, 90]], 's') : '') + (d > 2 ? arrow(x - 30 + lean, 83, x - 6 + lean, 83) : '') + text(x + 70, 258, brace ? 'with a diagonal' : 'no diagonal');
  return { s: frame(40, d, false) + frame(230, d * .07, true), r: [['Push', pct(u)], ['Without a diagonal', 'the box leans (sketch)']] };
}];
const standoff = ['Tighten', .5, u => {
  const gap = (1 - u) * 18;
  return { s: rect(80, 210, 240, 16, 's') + rect(185, 210 - gap - 130, 30, 130, 'm') + rect(80, 64 - gap * 2, 240, 16, 's') + [0, 1].map(i => rect(190, i ? 228 : 46 - gap * 2, 20, 18, 'm') + line([[200, i ? 228 : 62 - gap * 2], [200, i ? 200 : 96 - gap * 2]], 's')).join('') + text(200, 280, 'the standoff sets the gap; the screws clamp it'), r: [['Clamped', u > .97 ? 'yes' : 'not yet'], ['Plate spacing', 'exactly the standoff length, once tight']] };
}];
const hubs = ['Tighten', .5, u => {
  const gap = (1 - u) * 14, shaft = x => circle(x, 150, 34, 's', { fill: undefined });
  return { s: shaft(112) + `<path class="hubring" d="M${f(114 + gap)} 104A46 46 0 1 1 ${f(110 - gap)} 104"/>` + line([[90 - gap, 101], [134 + gap, 101]], 'm') + line([[90 - gap, 92], [90 - gap, 110]], 'm') + circle(292, 150, 58, 's') + shaft(292) + rect(286, 58 + u * 26, 12, 34, 'm') + text(112, 250, 'clamping hub') + text(292, 250, 'set screw'), r: [['Clamping hub', 'grips all round the shaft'], ['Set screw', 'presses on one spot and marks it']] };
}];
const fasteners = ['Vibration', .5, u => {
  const back = u * 30, w = Math.sin(u * 40) * 2;
  const bolt = (x, nylon) => { const y = nylon ? 0 : back; return at(rect(-16, -20, 32, 20, 's') + rect(-7, 0, 14, 110, 's'), x + w, 92) + rect(x - 55, 92, 110, 24, 's') + rect(x - 55, 118, 110, 24, 's') + rect(x - 18, 141 + y, 36, 22, 'm') + (nylon ? line([[x - 18, 157], [x + 18, 157]], 'ret') : '') + text(x, 240, nylon ? 'lock nut' : 'plain nut'); };
  return { s: bolt(120, false) + bolt(290, true), r: [['Shaking', pct(u)], ['Plain nut', back > 4 ? 'backing off, joint loose' : 'still tight'], ['Lock nut', 'nylon ring holds (sketch)']] };
}];

/* ---------- odometry (seen from above) ---------- */
function odo(kind) {
  return ['Drive an arc', .6, u => {
    const th = u * 1.5, R = 150, x = 90 + R * (1 - Math.cos(th)), y = 250 - R * Math.sin(th);
    const pods = kind === 'enc' ? [[-34, -28, 0], [34, -28, 0], [-34, 28, 0], [34, 28, 0]] : kind === 'two' ? [[-16, 0, 0], [0, 22, 90]] : [[-24, 0, 0], [24, 0, 0], [0, 24, 90]];
    const robot = rect(-30, -40, 60, 80, 's') + arrow(0, 10, 0, -30, 's') + pods.map(([px, py, a]) => at(rect(-5, -11, 10, 22, 'm', 2), px, py, a)).join('');
    const path = k => Array.from({ length: 30 }, (_, i) => { const t = th * i / 29; return [90 + R * k * (1 - Math.cos(t)), 250 - R * Math.sin(t) * (kind === 'enc' ? 1 + (1 - k) : 1)]; });
    let s = run(path(1), 'ext') + at(robot, x, y, th * 57.3);
    if (kind === 'enc') s += run(path(.82), 'ret') + text(385, 30, 'where it went', 'lbl ext', 'end') + text(385, 48, 'where the code thinks (made-up slip)', 'lbl ret', 'end');
    const track = 48, dl = (R + track / 2) * th, dr = (R - track / 2) * th;
    return { s, r: kind === 'enc' ? [['Wheels that are measured', 'the driven ones, which slip']] : kind === 'two' ? [['Forward pod', f(R * th)], ['Heading', f(th * 57.3) + '&deg;, from the IMU']] : [['Left pod', f(dl)], ['Right pod', f(dr)], ['Heading = (left − right) / width', f((dl - dr) / track * 57.3) + '&deg;']] };
  }];
}

/* ---------- wiring ---------- */
const chain = ['Carriage height', .5, u => {
  const h = 70 + u * 170, c = G.chain(h, 220, 130), x1 = 150, x2 = x1 + 2 * c.r, sy = v => 275 - v;
  const pts = [[x1, sy(c.hf)], [x1, sy(c.bend)], ...Array.from({ length: 13 }, (_, i) => { const t = Math.PI + i * Math.PI / 12; return [x1 + c.r + c.r * Math.cos(t), sy(c.bend + c.r * Math.sin(t))]; }), [x2, sy(h)]];
  return { s: rect(x2 + 20, 20, 12, 260, 's') + rect(x2 + 6, sy(h) - 16, 44, 30, 'm') + run(pts, 'chain', 0) + circle(x1, sy(c.hf), 6, 's') + text(x1 - 10, sy(c.hf) + 4, 'fixed end', 'lbl', 'end'), r: [['Carriage', pct(u) + ' of travel'], ['Bend moves', 'half as far as the carriage'], ['Chain length', 'always the same']] };
}];
const coil = ['Carriage height', .5, u => {
  const top = 200 - u * 160, n = 9, pts = Array.from({ length: n * 16 + 1 }, (_, i) => { const q = i / (n * 16), t = q * n * TAU; return [180 + 16 * Math.sin(t), 260 + (top - 260) * q + 6 * Math.cos(t)]; });
  return { s: rect(225, 20, 12, 250, 's') + rect(212, top - 14, 44, 28, 'm') + run(pts, 'ret') + line([[180, 260], [180, 272]], 's'), r: [['Stretch', pct(u)], ['Turns', 'spread apart as it stretches']] };
}];
const reel = ['Carriage height', .5, u => {
  /* reel at the base of the slide (as Game Manual 0 mounts it): its string holds the bottom of the wire's loop down */
  const top = 190 - u * 135, fixed = [100, 250], hub = [180, 238], end = [217, top], len = 230, d = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  /* lowest the wire lets the reel pull it */
  let lo = 60, hi = 212; for (let i = 0; i < 24; i++) { const y = (lo + hi) / 2, t = [hub[0], y]; if (d(fixed, t) + d(t, end) > len) hi = y; else lo = y; }
  const tie = [hub[0], lo], upper = hang(tie, end, len - d(fixed, tie), [1, 0], [-1, 0]);
  return { s: line([[30, 262], [370, 262]], 's') + rect(230, 20, 12, 242, 's') + rect(217, top - 14, 44, 28, 'm') + spoke(hub[0], hub[1], 18, u * 9, 'm') + run([[hub[0], hub[1] - 18], tie], 'ext') + run([fixed, tie], 'ret') + run(upper, 'ret') + circle(tie[0], tie[1], 4, 'p') + circle(fixed[0], fixed[1], 5, 's'), r: [['Reel string', tie[1] < 208 ? 'pulled out by the wire' : 'wound in'], ['Wire', 'its slack is held by the slide']] };
}];
const strain = ['Yank on the cable', .5, u => {
  const k = Math.sin(u * Math.PI) * 34;
  const half = (y, tied) => { const d = tied ? 0 : k * .5; return rect(60, y - 26, 80, 52, 's') + rect(140 + d, y - 10, 20, 20, 'm') + `<path class="run ret" d="M${f(160 + d)} ${y}Q205 ${y} 230 ${y}Q290 ${f(y + 40 - k)} 370 ${y + 30}"/>` + (tied ? rect(212, y - 12, 10, 24, 'm') + line([[216, y + 12], [216, y + 34]], 's') + line([[60, y + 34], [240, y + 34]], 's') : '') + text(60, y - 36, tied ? 'tied down' : 'loose', 'lbl', 'start'); };
  return { s: half(80, false) + half(220, true), r: [['Pull', f(Math.sin(u * Math.PI) * 100) + '%'], ['Loose', k > 10 ? 'the plug starts to come out' : 'holding'], ['Tied down', 'the tie takes the pull']] };
}];

globalThis.KD_SCENES = {
  cont: lift('continuous'), casc: lift('cascade'), retString: lift('continuous', 'string'), retCascade: lift('cascade', 'cascade'), retElastic: lift('continuous', 'elastic'), retBig: lift('cascade', 'string'),
  beltLift, rack, screw, assist, drawer: slideKind('drawer'), extrusion: slideKind('extrusion'), mgn: slideKind('mgn'),
  pivot, fourbar, dr4b, v4b, diff, counter,
  roller: intake('roller'), compliant: intake('compliant'), tubing: intake('tubing'), vector, claw, passive,
  direct, flip: flipT, conveyor, grate,
  one: shooter(false), two: shooter(true), hood, feeder,
  ringGear, tbelt, support, wires,
  mecanum, tank, swerve, xdrive, wheelBearings, directDrive: direct_, beltDrive,
  gears, belts: loop('belt'), chainDrive: loop('chain'), planet, worm, servoGear,
  channel: beam('channel'), extBeam: beam('extrusion'), plates, standoff, hubs, fasteners,
  odoEnc: odo('enc'), odoTwo: odo('two'), odoThree: odo('three'),
  cableChain: chain, coil, reel, strain, guide, loop: serviceLoop, chainArm, chainTurret, chainSide, fill: fill_, armSpring,
};
/* Names written next to the parts, at most four, for drawings that don't place their own. [x, y, text, class] */
const TAGS = {
  cont: [[84, 200, 'one string', 'ext'], [72, 258, 'spool']],
  casc: [[88, 200, 'string 1', 'ext'], [246, 200, 'string 2', 'ext'], [72, 258, 'spool']],
  beltLift: [[104, 150, 'belt', 'ext'], [92, 250, 'drive pulley']],
  rack: [[300, 190, 'rack moves'], [120, 140, 'pinion']], screw: [[304, 150, 'nut', 'watch'], [140, 70, 'screw'], [272, 254, 'motor']],
  assist: [], drawer: [[110, 210, 'fixed rail'], [280, 126, 'moving stage', 'watch']], extrusion: [[120, 215, 'fixed bar'], [260, 120, 'moving bar', 'watch']], mgn: [[90, 205, 'rail'], [250, 115, 'block', 'watch']],
  pivot: [[96, 214, 'joint']], fourbar: [[90, 130, 'post'], [310, 60, 'tray stays level', 'watch']], dr4b: [[282, 244, 'base']], v4b: [[330, 60, 'tray', 'watch']],
  diff: [], counter: [[108, 108, 'counterweight', 'watch'], [344, 70, 'arm load']], armSpring: [[104, 70, 'spring', 'watch'], [330, 90, 'load']],
  roller: [[200, 160, 'hard wheel', 'watch'], [330, 110, 'into the robot']], compliant: [[200, 150, 'soft wheel', 'watch']], tubing: [[200, 160, 'flaps', 'watch']], vector: [[64, 215, 'angled rollers', 'watch']], claw: [[292, 130, 'fingers', 'watch']],
  direct: [[150, 140, 'intake'], [342, 120, 'scorer slide']], flip: [[200, 275, 'pivot'], [330, 170, 'scorer']], conveyor: [[320, 84, 'belt', 'watch'], [110, 100, 'back plate']], grate: [[84, 275, 'intake fork', 'watch'], [258, 275, 'scorer fork']],
  one: [[170, 276, 'wheel', 'watch'], [64, 150, 'hood']], two: [[70, 50, 'top wheel'], [84, 274, 'bottom wheel', 'watch']], hood: [[56, 140, 'hood', 'watch'], [112, 270, 'wheel']], feeder: [[136, 92, 'gate', 'watch'], [260, 176, 'wheel']],
  ringGear: [[92, 40, 'ring gear'], ], tbelt: [[240, 92, 'belt', 'watch'], [150, 252, 'turret pulley']], wires: [[316, 222, 'wire', 'watch']], support: [],
  mecanum: [[80, 30, 'rollers make an X']], tank: [[60, 40, 'left side'], [340, 40, 'right side', 'watch']], swerve: [[60, 40, 'module', 'watch']], xdrive: [[64, 40, 'omni wheel', 'watch']],
  wheelBearings: [], directDrive: [[236, 72, 'wheel on the motor shaft', 'watch']], beltDrive: [[160, 112, 'belt', 'watch']],
  gears: [[90, 240, 'small', 'watch'], [222, 278, 'big']], belts: [[80, 100, 'small', 'watch'], [290, 50, 'big']], chainDrive: [[80, 100, 'small', 'watch'], [290, 50, 'big']], planet: [[200, 154, ''], [52, 40, 'ring, still'], [348, 40, 'sun, driven', 'watch'], [56, 280, 'arms: carrier']], worm: [[330, 70, 'worm', 'watch'], [70, 200, 'wheel']], servoGear: [[240, 70, 'output', 'watch']],
  channel: [[210, 100, 'channel', 'watch']], extBeam: [[210, 100, 'extrusion', 'watch']], plates: [], standoff: [[248, 140, 'standoff', 'watch']], hubs: [], fasteners: [],
  odoEnc: [], odoTwo: [[320, 250, 'amber parts: pods', 'watch']], odoThree: [[320, 250, 'amber parts: pods', 'watch']],
  cableChain: [[300, 40, 'slide'], [100, 130, 'e-chain', 'watch']], coil: [[120, 120, 'coil cord', 'watch'], [290, 40, 'slide']], reel: [[94, 280, 'wire', 'watch'], [190, 282, 'badge reel'], [290, 40, 'slide']], strain: [], guide: [[105, 76, 'guide tube'], [300, 130, 'moving part', 'watch']], loop: [[60, 76, 'fixed'], [200, 230, 'loose wire', 'watch']], chainArm: [[60, 170, 'short chain', 'watch'], [330, 100, 'arm']], chainTurret: [[350, 40, 'moving end', 'watch'], [52, 150, 'fixed end']], chainSide: [[300, 254, 'flat floor'], [200, 254, 'fixed end']],
};
for (const id in KD_SCENES) {
  const draw = KD_SCENES[id][2], tags = (TAGS[id] || (id.startsWith('ret') ? [[68, 256, 'spools']] : [])).filter(t => t && t[2]);
  if (tags.length) KD_SCENES[id][2] = (u, o) => { const out = draw(u, o); return { ...out, s: out.s + tags.map(([x, y, t, c = '']) => text(x, y, t, 'lbl ' + c)).join('') }; };
}
/* These draw moving wheels, so they redraw while time passes even if the slider is still. */
globalThis.KD_TIMED = ['mecanum', 'tank', 'swerve', 'xdrive'];
})();
