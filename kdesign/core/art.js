/* The small pictures. KD_ART[id] = [box, draw(u)], u is 0..1 and .rest is the still frame.
   A part reuses its moving drawing without the words, cropped. Where that reads badly small, it is drawn here. */
(() => {
const I = KD_INK, G = KD_GEOM, { line, poly, path, circle, rect } = I, TAU = Math.PI * 2;
const f = n => n.toFixed(1);
const run = (pts, cls) => `<polyline class="run ${cls}" points="${pts.map(p => p.map(f).join(',')).join(' ')}"/>`;
const at = (t, x, y, deg = 0) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)})">${t}</g>`;
const spoke = (x, y, r, a, cls = 's', n = 4) => circle(x, y, r, cls) + Array.from({ length: n }, (_, i) => { const t = a + i * TAU / n; return line([[x, y], [x + r * .8 * Math.cos(t), y + r * .8 * Math.sin(t)]], cls); }).join('');
const gear = (x, y, n, r, a, cls = 's') => `<polygon class="gear ${cls}" points="${Array.from({ length: n * 4 }, (_, i) => { const k = [-.3, -.17, .17, .3][i % 4], rr = [r - 6, r + 5, r + 5, r - 6][i % 4], t = a + (Math.floor(i / 4) + k) * TAU / n; return f(x + rr * Math.cos(t)) + ',' + f(y + rr * Math.sin(t)); }).join(' ')}"/>` + circle(x, y, r * .28, cls);
const ball = (x, y, r = 13) => circle(x, y, r, 'p');
const arrow = (x1, y1, x2, y2, cls = 'm') => { const a = Math.atan2(y2 - y1, x2 - x1), h = k => [x2 - 10 * Math.cos(a + k), y2 - 10 * Math.sin(a + k)]; return line([[x1, y1], [x2, y2]], cls) + line([h(.55), [x2, y2], h(-.55)], cls); };
const ART = {};
const add = (id, rest, draw, box = [0, 0, 200, 150]) => { ART[id] = Object.assign([box, draw], { rest }); };

/* ---------- the robot and its subsystems ---------- */
add('robot', .5, u => rect(30, 92, 140, 30, 's') + [52, 100, 148].map(x => spoke(x, 124, 17, u * TAU + .4, 's')).join('')
  + rect(62, 30, 12, 62, 's') + rect(74, 30 - u * 14, 11, 62, 'm') + line([[85, 34 - u * 14], [132, 46 - u * 14]], 'm') + path(`M132 ${f(40 - u * 14)}q18 2 16 20M132 ${f(52 - u * 14)}q4 8 14 10`, 'm')
  + rect(98, 68, 52, 24, 's') + circle(110, 80, 3, 'm') + circle(122, 80, 3, 's'));
add('slides', .65, u => { const h = u * 34; return rect(58, 74, 26, 70, 's') + rect(86, 74 - h, 26, 66, 's') + rect(114, 74 - 2 * h, 26, 62, 'm') + rect(140, 74 - 2 * h, 38, 13, 'm') + line([[40, 144], [170, 144]], 's') + arrow(32, 100, 32, 40); });
add('arms', .6, u => { const a = .1 + u * .9, o = [52, 108], e = [o[0] + 100 * Math.cos(a), o[1] - 100 * Math.sin(a)];
  return line([[20, 144], [130, 144]], 's') + rect(40, 108, 24, 36, 's') + line([o, e], 'm') + circle(o[0], o[1], 9, 's') + at(path('M0 0L14 -4M14 -4Q28 -26 46 -14M14 -4Q30 16 46 6', 'm') + circle(14, -4, 4, 's') + ball(36, -4, 9), e[0], e[1]); });
const slant = (x, y, dir, shift) => rect(x, y, 34, 52, 's') + [0, 1, 2].map(k => { const c = y + 11 + ((k * 16 + shift) % 48); return line([[x + 4, c - 8 * dir], [x + 30, c + 8 * dir]], 'm'); }).join('');
add('drive', 0, u => rect(58, 22, 84, 106, 's') + [[24, 12, 1], [142, 12, -1], [24, 86, -1], [142, 86, 1]].map(([x, y, d]) => slant(x, y, d, u * 48)).join(''));   // seen from above, the top rollers make an X
add('cables', .5, u => { const x = 70 + u * 60, bend = x / 2 + 20, L = [];
  for (let i = 0; i < 6; i++) L.push(at(rect(-9, -10, 18, 20, 'm', 3), 30 + i * (bend - 30) / 5.4, 118));
  for (let i = 1; i < 6; i++) { const t = Math.PI / 2 - i * Math.PI / 6; L.push(at(rect(-9, -10, 18, 20, 'm', 3), bend + 36 * Math.cos(t), 82 + 36 * Math.sin(t), t * 180 / Math.PI + 90)); }
  for (let i = 0; i < 4; i++) L.push(at(rect(-9, -10, 18, 20, 'm', 3), bend - i * (bend - x) / 3, 46));
  return L.join('') + rect(x - 40, 32, 30, 28, 's') + rect(14, 132, 170, 10, 's') + path(`M${f(x - 40)} 46q-18 0 -26 -26`, 'p'); });
add('intake', .3, u => line([[10, 140], [190, 140]], 's') + at(Array.from({ length: 7 }, (_, i) => { const a = -u * TAU + i * TAU / 7; return path(`M${f(14 * Math.cos(a))} ${f(14 * Math.sin(a))}Q${f(34 * Math.cos(a))} ${f(34 * Math.sin(a))} ${f(46 * Math.cos(a + .5))} ${f(46 * Math.sin(a + .5))}`, 'm'); }).join('') + circle(0, 0, 14, 's'), 118, 72) + line([[118, 72], [184, 42]], 's') + ball(52 + u * 40, 118, 22) + arrow(14, 112, 30 + u * 10, 112));
add('transfer', .3, u => { const a = [30, 128], b = [170, 40], P = q => [a[0] + (b[0] - a[0]) * q - 10, a[1] + (b[1] - a[1]) * q - 24];
  return line([[a[0] - 6, a[1] - 9], [b[0] - 6, b[1] - 9]], 'ret') + line([[a[0] + 7, a[1] + 11], [b[0] + 7, b[1] + 11]], 'm') + circle(a[0], a[1], 12, 'm') + circle(b[0], b[1], 12, 'm') + [0, 1, 2].map(i => ball(...P((u + i / 3) % 1), 17)).join(''); });
add('shooter', .55, u => spoke(62, 98, 36, u * TAU * 2, 'm') + path('M18 108C6 62 34 36 78 40', 's') + path('M8 112C-6 54 30 24 80 28', 's') + run(Array.from({ length: 12 }, (_, i) => [78 + i * 10, 48 - i * 6 + i * i * .55]), 'aim') + ball(88 + u * 80, 41 - u * 48 + u * u * 43, 15) + rect(30, 140, 90, 6, 's'));
add('turret', .6, u => { const a = -24 - (u - .5) * 40; return path('M22 108v16q78 34 156 0v-16', 's') + path('M22 108q78 34 156 0q-78 -34 -156 0Z', 's', { solid: true }) + Array.from({ length: 11 }, (_, i) => { const x = 34 + i * 13.2, y = 121 + 9 * Math.sin(i / 10 * Math.PI); return line([[x, y], [x, y + 13]], 'm'); }).join('') + rect(74, 68, 46, 42, 's') + at(rect(0, -11, 92, 22, 'm') + ball(104, 0, 9), 100, 74, a); });
add('power', .2, u => gear(70, 86, 14, 44, u * TAU / 7, 'm') + gear(148, 62, 9, 29, -u * TAU / 7 * 14 / 9 + .12, 's'));
add('structure', 0, () => { const q = (x, y) => [x, y]; return poly([q(14, 112), q(150, 44), q(186, 62), q(50, 130)], 's') + poly([q(14, 112), q(14, 74), q(150, 6), q(150, 44)], 's') + poly([q(50, 130), q(50, 92), q(186, 24), q(186, 62)], 's') + [0, 1, 2, 3].map(i => circle(68 + i * 30, 101 - i * 15, 6, 'm')).join('') + line([[50, 130], [50, 92]], 'm') + line([[14, 112], [14, 74]], 'm'); });
const trail = q => [(1 - q) * (1 - q) * 26 + 2 * q * (1 - q) * 40 + q * q * 146, (1 - q) * (1 - q) * 128 + 2 * q * (1 - q) * 30 + q * q * 56];
add('odometry', .8, u => { const q = .25 + u * .75, [x, y] = trail(q), [x0, y0] = trail(q - .02), deg = Math.atan2(y - y0, x - x0) * 180 / Math.PI;
  return line([[12, 10], [12, 142], [192, 142]], 's') + Array.from({ length: Math.floor(q * 11) }, (_, i) => circle(...trail(i / 11), 3, 'p')).join('') + at(rect(-27, -27, 54, 54, 's') + rect(-12, -21, 24, 10, 'm') + rect(-21, -4, 10, 24, 'm') + line([[8, 4], [20, 4]], 'p') + line([[14, -2], [20, 4], [14, 10]], 'p'), x, y, deg); });

/* ---------- lifts: the stages are quiet, the string that tells them apart is bold ---------- */
/* [extend stringing, return]. Every run goes to a pulley or an anchor on the part that carries it. */
const LIFTS = { cont: ['cont'], casc: ['casc'], retString: ['cont', 'string'], retBig: ['casc', 'big'], retCascade: ['casc', 'mirror'], retElastic: ['cont', 'spring'] };
for (const [id, [rig, back]] of Object.entries(LIFTS)) add(id, back ? .95 : .75, u => {
  const L = 70, S = 28, B = 134, T = B - L, casc = rig === 'casc';
  const h1 = casc ? u * S : Math.max(0, u * 2 * S - S), h2 = casc ? 2 * h1 : h1 + Math.min(S, u * 2 * S);   // continuous: the last stage goes first
  const y1 = B - h1, y2 = B - h2, ext = back ? 'ext quiet' : 'ext bold', wheel = (x, y, r, a) => spoke(x, y, r, a, back ? 's' : 'm', 3), pin = (x, y) => circle(x, y, 3.5, 'p');
  let s = [[36, B], [82, y1], [128, y2]].map(([x, y]) => `<g class="dim">${rect(x, y - L, 16, L, 's')}</g>`).join('') + rect(144, y2 - L, 26, 11, 's') + line([[6, 144], [196, 144]], 's') + wheel(16, 126, 11, u * 8);
  if (casc) s += run([[27, 126], [27, T], [64, T], [64, y1], [82, y1]], ext) + run([[52, T + 14], [72, T + 14], [72, y1 - L], [110, y1 - L], [110, y2], [128, y2]], back ? ext : 'two bold') + pin(64, T) + pin(72, y1 - L) + pin(52, T + 14) + pin(82, y1) + pin(128, y2);
  else s += run([[27, 126], [27, T], [64, T], [64, y1], [76, y1], [76, y1 - L], [110, y1 - L], [110, y2], [128, y2]], ext) + pin(64, T) + pin(76, y1) + pin(110, y1 - L) + pin(128, y2);
  if (back === 'string') s += run([[170, y2 - L + 6], [170, 126]], 'ret bold') + pin(170, y2 - L + 6) + spoke(181, 126, 11, u * 8, 'm', 3);
  if (back === 'big') s += run([[154, y2 - L + 11], [154, 118]], 'ret bold') + pin(154, y2 - L + 11) + spoke(176, 118, 22, u * 4, 'm', 5);   // twice the extend spool
  if (back === 'mirror') s += line([[98, y1], [180, y1]], 's') + run([[180, y1], [180, 126]], 'ret bold') + run([[168, T], [168, y1], [156, y1], [156, y2], [144, y2]], 'ret bold') + pin(168, T) + pin(168, y1) + pin(156, y1) + spoke(169, 126, 11, u * 8, 'm', 3);
  if (back === 'spring') s += run(Array.from({ length: 17 }, (_, i) => [166 + (i % 16 ? (i % 2 ? 13 : -13) : 0), y2 - L + 11 + (199 - y2) * i / 16]), 'ext bold') + pin(166, y2 - L + 11) + line([[150, 140], [182, 140]], 'p');
  return s;
});

/* ---------- parts drawn for the small size ---------- */
add('passive', .5, u => { const open = 20 - u * 14, side = d => path(`M${150 + d * 8} 62L${f(150 + d * (26 + open))} 92L${f(150 + d * (8 + open))} 128`, 'm');
  return spoke(48, 76, 30, -u * 7, 'm') + path('M80 62Q74 24 34 36', 'p') + arrow(44, 33, 32, 38, 'p') + ball(56, 122, 18) + line([[8, 142], [192, 142]], 's') + line([[100, 14], [100, 134]], 'dash') + line([[150, 10], [150, 44]], 's') + rect(134, 44, 32, 18, 's') + side(-1) + side(1) + ball(150, 118, 18); });
add('grate', .5, u => { const up = u * 30; return [0, 1, 2].map(i => line([[36 + i * 44, 70], [36 + i * 44, 126]], 's')).join('') + line([[36, 126], [124, 126]], 's') + [0, 1, 2].map(i => line([[58 + i * 44, 92 - up], [58 + i * 44, 140 - up]], 'm')).join('') + line([[58, 140 - up], [176, 140 - up]], 'm') + ball(102, 70 - Math.max(0, up - 14), 22); });
add('hood', .4, u => spoke(84, 100, 34, u * 6, 's') + path(`M32 110C22 60 52 36 ${f(84 + u * 24)} ${f(40 + u * 8)}`, 'm') + path('M38 66Q52 34 100 34', 'dash') + run([[96, 40], [134, 14 + u * 36], [178, 6 + u * 66]], 'aim') + arrow(132, 16 + u * 34, 160, 4 + u * 56, 's') + ball(100, 56, 13));
add('channel', 0, () => ART.structure[1](0));
add('extBeam', 0, () => { const sq = (x, y) => [[x, y], [x + 17, y], [x + 17, y + 12], [x + 33, y + 12], [x + 33, y], [x + 50, y], [x + 50, y + 17], [x + 38, y + 17], [x + 38, y + 33], [x + 50, y + 33], [x + 50, y + 50], [x + 33, y + 50], [x + 33, y + 38], [x + 17, y + 38], [x + 17, y + 50], [x, y + 50], [x, y + 33], [x + 12, y + 33], [x + 12, y + 17], [x, y + 17]];
  return line([[20, 76], [132, 16]], 's') + line([[70, 76], [182, 16]], 's') + line([[70, 126], [182, 66]], 's') + line([[182, 16], [182, 66]], 's') + line([[132, 16], [182, 16]], 's') + line([[45, 76], [157, 16]], 's') + line([[70, 101], [182, 41]], 's') + poly(sq(20, 76), 'm') + circle(45, 101, 6, 'm'); });
add('plates', .5, u => { const d = u * 14; return rect(34, 126, 132, 14, 's') + line([[50, 126], [50 + d / 5, 34]], 'm') + line([[150, 126], [150 + d / 5, 34]], 'm') + line([[50, 126], [150 + d / 5, 34]], 'p') + rect(34 + d / 5, 20, 132, 14, 's') + arrow(6, 27, 30, 27, 's'); });
const top = (wheels, pods) => u => rect(52, 24, 96, 112, 's') + wheels.map(([x, y]) => rect(x, y, 22, 40, pods.length ? 's' : 'm')).join('') + pods.map(([x, y, a]) => at(rect(-8, -18, 16, 36, 'm') + line([[-8, -6 + u * 8], [8, -6 + u * 8]], 's'), x, y, a)).join('') + arrow(100, 58, 100, 36, 's');
const four = [[24, 28], [154, 28], [24, 92], [154, 92]];
add('odoEnc', .5, top(four, []));
add('odoTwo', .5, top(four, [[78, 80, 0], [112, 108, 90]]));
add('odoThree', .5, top(four, [[72, 80, 0], [128, 80, 0], [100, 112, 90]]));

add('cableChain', .5, u => ART.cables[1](u));
add('coil', .3, u => { const x = 126 + u * 34, n = 6; return rect(12, 58, 30, 34, 's') + rect(x + 14, 58, 30, 34, 'm') + run(Array.from({ length: n * 20 + 1 }, (_, i) => { const q = i / (n * 20), t = q * n * TAU; return [42 + (x - 28) * q + 15 * Math.sin(t), 75 - 30 * Math.cos(t) + (i < 1 || i > n * 20 - 1 ? 30 : 0)]; }), 'ret'); });
add('reel', .4, u => { const x = 120 + u * 40; return circle(48, 98, 34, 's') + circle(48, 98, 12, 'm') + rect(40, 132, 16, 14, 's') + line([[48, 64], [96, 40 + u * 8]], 'm') + path(`M12 26Q70 14 96 ${f(40 + u * 8)}Q126 72 ${f(x)} 58`, 'p') + rect(x, 44, 32, 28, 'm') + circle(96, 40 + u * 8, 5, 'p'); });

const bucket = (x, y, cls = 's') => path(`M${f(x - 24)} ${f(y - 24)}L${f(x - 18)} ${f(y + 16)}H${f(x + 18)}L${f(x + 24)} ${f(y - 24)}`, cls);
/* The roller throws straight into the scorer, which rides a slide right behind it. */
add('direct', .7, u => { const q = Math.min(1, u * 1.4), lift = Math.max(0, u - .72) * 130, t = Math.max(0, q - .45) / .55, x = q < .45 ? 20 + q / .45 * 62 : (1 - t) * (1 - t) * 82 + 2 * t * (1 - t) * 116 + t * t * 154, y = (q < .45 ? 127 : (1 - t) * (1 - t) * 127 + 2 * t * (1 - t) * 34 + t * t * 116) - lift;
  return line([[8, 142], [192, 142]], 's') + spoke(58, 89, 24, -u * 16, 'm') + line([[190, 142], [190, 10]], 's') + rect(180, 112 - lift, 14, 22, 's') + line([[176, 122 - lift], [180, 122 - lift]], 's') + bucket(152, 118 - lift, 'm') + path('M82 127Q116 34 154 116', 'dash') + arrow(142, 86, 151, 104, 'p') + ball(x, y, 15); });
/* Down on the floor (faint), then swung over its pivot to spit into the scorer. */
add('flip', .8, u => { const o = [96, 126], arm = (a, cls, piece) => { const e = [o[0] - 64 * Math.cos(a), o[1] - 64 * Math.sin(a)]; return line([o, e], cls) + spoke(e[0], e[1], 18, a * 4, cls) + (piece ? ball(e[0] - 3, e[1] - 3, 10) : ''); };
  return line([[8, 144], [192, 144]], 's') + `<g class="dim">${arm(0, 's')}</g>` + arm(.1 + u * 2.1, 'm', true) + circle(o[0], o[1], 8, 'p') + bucket(170, 118) + path('M26 90Q34 10 118 30', 'p') + arrow(104, 26, 122, 33, 'p'); });
/* A heavy block behind the joint, the load in front of it. */
add('counter', .5, u => { const a = -.25 + u * .5, o = [84, 70], P = r => [o[0] + r * Math.cos(a), o[1] - r * Math.sin(a)], w = P(-50), e = P(96);
  return line([[20, 144], [180, 144]], 's') + poly([o, [o[0] - 18, 144], [o[0] + 18, 144]], 's') + line([w, e], 'p') + path(`M${f(w[0] - 17)} ${f(w[1] + 2)}H${f(w[0] + 17)}L${f(w[0] + 29)} ${f(w[1] + 46)}H${f(w[0] - 29)}Z`, 'm', { fill: '#000', fillStyle: 'hachure', hachureGap: 5 }) + ball(e[0], e[1] - 12, 12) + circle(o[0], o[1], 7, 's'); });
/* A big spring from a post down to the arm. */
add('armSpring', .5, u => { const a = -.1 + u * .7, o = [48, 110], P = r => [o[0] + r * Math.cos(a), o[1] - r * Math.sin(a)], top = [48, 14], b = P(80), e = P(134), dx = b[0] - top[0], dy = b[1] - top[1], n = Math.hypot(dx, dy);
  const coil = Array.from({ length: 17 }, (_, i) => { const q = i / 16, k = i < 2 || i > 14 ? 0 : i % 2 ? 14 : -14; return [top[0] + dx * q - dy / n * k, top[1] + dy * q + dx / n * k]; });
  return line([[14, 144], [130, 144]], 's') + line([[48, 144], top], 's') + run(coil, 'ext bold') + line([o, e], 'p') + circle(o[0], o[1], 7, 's') + circle(top[0], top[1], 5, 'p') + ball(e[0], e[1] - 12, 12); });
/* Pieces waiting on a ramp, a gate, then the flywheel. */
add('feeder', .3, u => { const open = u > .5, x = 58 + Math.max(0, u - .5) * 130;
  return line([[8, 86], [120, 86]], 's') + [18, 45].map(c => ball(c, 73, 12)).join('') + ball(open ? x + 14 : 72, 73, 12) + at(line([[0, 0], [0, -44]], 'm') + circle(0, 0, 4, 'p'), 90, 86, open ? 90 : 0) + spoke(152, 114, 28, u * 14, 'm') + path('M112 60Q156 30 192 92', 's'); });

const meet = wheel => line([[8, 142], [192, 142]], 's') + wheel + arrow(20, 122, 46, 122, 'p');
add('roller', .5, u => meet(circle(112, 66, 46, 'm') + circle(112, 66, 38, 'm') + spoke(112, 66, 14, -u * 6, 's') + ball(78, 119, 22)));
add('compliant', .5, u => meet(circle(112, 66, 46, 'm') + circle(112, 66, 13, 's') + Array.from({ length: 7 }, (_, i) => { const a = -u * 6 + i * TAU / 7, p = (r, t) => `${f(112 + r * Math.cos(t))} ${f(66 + r * Math.sin(t))}`; return path(`M${p(13, a)}Q${p(36, a)} ${p(46, a + .8)}`, 'm'); }).join('') + ball(82, 119, 22)));

/* ---------- parts that reuse their moving drawing, cropped to the thing itself ---------- */
const bare = svg => svg.replace(/<text[^>]*>[^<]*<\/text>/g, '').replace(/<path class="tick"[^>]*\/>/g, '');
const crop = {   // [x, y, width, height] in the drawing's own 400 x 300. None means the whole drawing.
  rack: [150, 60, 130, 180], screw: [130, 40, 140, 225], beltLift: [110, 40, 130, 222], assist: [90, 10, 220, 230],
  drawer: [55, 128, 270, 70], extrusion: [55, 110, 270, 92], mgn: [70, 118, 250, 74],
  tubing: [145, 160, 110, 92], diff: [50, 55, 165, 130],
  support: [215, 92, 162, 140], wheelBearings: [85, 172, 232, 100], fasteners: [55, 66, 130, 140], hubs: [45, 75, 140, 130],
  strain: [52, 185, 250, 90],
};
for (const id in KD_SCENES) if (!ART[id]) {
  const [, rest, draw] = KD_SCENES[id];
  add(id, rest, u => bare(draw(u, { t: u * 4 }).s), crop[id] || null);
}
globalThis.KD_ART = ART;
})();
