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
add('drive', 0, u => {   // a mecanum wheel from the front: separate slanted barrel rollers between two side plates
  const step = 34, shift = (u * step * 2) % step;
  let t = '';
  for (let k = 0; k < 4; k++) { const y = 22 + k * step + shift; if (y > 134) continue; const w = y < 30 || y > 118 ? 26 : 36; t += at(path(`M${-w} 0Q${-w * .6} -15 0 -11Q${w * .6} -8 ${w} 0Q${w * .6} 15 0 11Q${-w * .6} 8 ${-w} 0Z`, 'm', { solid: true }), 100, y, 36); }
  return t + rect(50, 14, 10, 122, 's') + rect(140, 14, 10, 122, 's') + rect(32, 62, 18, 26, 's') + rect(150, 62, 18, 26, 's') + line([[14, 75], [32, 75]], 'p') + line([[168, 75], [186, 75]], 'p'); });
add('cables', .5, u => { const x = 70 + u * 60, bend = x / 2 + 20, L = [];
  for (let i = 0; i < 6; i++) L.push(at(rect(-9, -10, 18, 20, 'm', 3), 30 + i * (bend - 30) / 5.4, 118));
  for (let i = 1; i < 6; i++) { const t = Math.PI / 2 - i * Math.PI / 6; L.push(at(rect(-9, -10, 18, 20, 'm', 3), bend + 36 * Math.cos(t), 82 + 36 * Math.sin(t), t * 180 / Math.PI + 90)); }
  for (let i = 0; i < 4; i++) L.push(at(rect(-9, -10, 18, 20, 'm', 3), bend - i * (bend - x) / 3, 46));
  return L.join('') + rect(x - 40, 32, 30, 28, 's') + rect(14, 132, 170, 10, 's') + path(`M${f(x - 40)} 46q-18 0 -26 -26`, 'p'); });
add('intake', .3, u => line([[10, 140], [190, 140]], 's') + at(Array.from({ length: 7 }, (_, i) => { const a = u * TAU + i * TAU / 7; return path(`M${f(14 * Math.cos(a))} ${f(14 * Math.sin(a))}Q${f(34 * Math.cos(a))} ${f(34 * Math.sin(a))} ${f(46 * Math.cos(a + .5))} ${f(46 * Math.sin(a + .5))}`, 'm'); }).join('') + circle(0, 0, 14, 's'), 118, 72) + line([[118, 72], [184, 42]], 's') + ball(52 + u * 40, 118, 22) + arrow(14, 112, 30 + u * 10, 112));
add('transfer', .3, u => { const a = [30, 128], b = [170, 40], P = q => [a[0] + (b[0] - a[0]) * q - 10, a[1] + (b[1] - a[1]) * q - 24];
  return line([[a[0] - 6, a[1] - 9], [b[0] - 6, b[1] - 9]], 'ret') + line([[a[0] + 7, a[1] + 11], [b[0] + 7, b[1] + 11]], 'm') + circle(a[0], a[1], 12, 'm') + circle(b[0], b[1], 12, 'm') + [0, 1, 2].map(i => ball(...P((u + i / 3) % 1), 17)).join(''); });
add('shooter', .55, u => spoke(62, 98, 36, u * TAU * 2, 'm') + path('M18 108C6 62 34 36 78 40', 's') + path('M8 112C-6 54 30 24 80 28', 's') + run(Array.from({ length: 12 }, (_, i) => [78 + i * 10, 48 - i * 6 + i * i * .55]), 'aim') + ball(88 + u * 80, 41 - u * 48 + u * u * 43, 15) + rect(30, 140, 90, 6, 's'));
add('turret', .6, u => { const a = -24 - (u - .5) * 40; return path('M22 108v16q78 34 156 0v-16', 's') + path('M22 108q78 34 156 0q-78 -34 -156 0Z', 's', { solid: true }) + Array.from({ length: 11 }, (_, i) => { const x = 34 + i * 13.2, y = 121 + 9 * Math.sin(i / 10 * Math.PI); return line([[x, y], [x, y + 13]], 'm'); }).join('') + rect(74, 68, 46, 42, 's') + at(rect(0, -11, 92, 22, 'm') + ball(104, 0, 9), 100, 74, a); });
add('power', .2, u => gear(70, 86, 14, 44, u * TAU / 7, 'm') + gear(148, 62, 9, 29, -u * TAU / 7 * 14 / 9 + .12, 's'));
add('structure', 0, () => { const q = (x, y) => [x, y]; return poly([q(14, 112), q(150, 44), q(186, 62), q(50, 130)], 's') + poly([q(14, 112), q(14, 74), q(150, 6), q(150, 44)], 's') + poly([q(50, 130), q(50, 92), q(186, 24), q(186, 62)], 's') + [0, 1, 2, 3].map(i => circle(68 + i * 30, 101 - i * 15, 6, 'm')).join('') + line([[50, 130], [50, 92]], 'm') + line([[14, 112], [14, 74]], 'm'); });
add('odometry', 0, u => rect(46, 12, 108, 18, 's') + line([[78, 30], [70, 80]], 's') + line([[122, 30], [130, 80]], 's') + path('M62 30l12 10l-14 10l14 10l-12 10', 's') + spoke(100, 98, 40, u * TAU, 'm', 3) + [0, 1, 2, 3, 4, 5, 6, 7].map(i => circle(100 + 40 * Math.cos(u * TAU + i * TAU / 8), 98 + 40 * Math.sin(u * TAU + i * TAU / 8), 6, 's')).join('') + line([[20, 144], [180, 144]], 's'));

/* ---------- lifts: the stages are alike, so the string is drawn big ---------- */
function liftArt(id, kind) {
  add(id, .7, u => {
    const h = u * 30, one = kind === 'cont' || kind === 'elastic', casc = kind === 'casc' || kind === 'retCascade' || kind === 'retBig';
    const y1 = 70 - (casc ? h : Math.max(0, h * 2 - 30)), y2 = casc ? y1 - h : y1 - Math.min(30, h * 2);
    let s = rect(40, 70, 16, 68, 's') + rect(68, y1, 16, 68, 's') + rect(96, y2, 16, 68, 'm') + rect(112, y2, 30, 12, 'm');
    if (kind === 'casc') s += run([[30, 132], [48, 70], [62, 70], [62, y1 + 68], [68, y1 + 68]], 'ext') + run([[56, 138], [56, 70], [76, y1], [90, y1], [90, y2 + 68], [96, y2 + 68]], 'two') + spoke(30, 130, 12, u * 8, 'm', 3);
    else s += run([[30, 132], [48, 70], [62, 70], [62, y1 + 62], [76, y1], [90, y1], [90, y2 + 62], [104, y2 + 62]], 'ext') + circle(48, 70, 4, 's') + circle(76, y1, 4, 's') + spoke(30, 130, 12, u * 8, 'm', 3);
    if (kind === 'elastic') s += run(Array.from({ length: 15 }, (_, i) => [130 + (i % 14 ? (i % 2 ? 9 : -9) : 0), y2 + 12 + (134 - y2 - 12) * i / 14]), 'ret') + line([[118, 136], [142, 136]], 's');
    if (kind === 'retString') s += run([[134, y2 + 12], [134, 130]], 'ret') + spoke(146, 130, 12, u * 8, 'm', 3);
    if (kind === 'retBig') s += run([[134, y2 + 12], [134, 118]], 'ret') + spoke(158, 114, 24, u * 4, 'm', 5);
    if (kind === 'retCascade') s += run([[134, y2 + 12], [134, y1], [122, y1], [122, y1 + 60]], 'ret') + run([[120, y1 + 20], [120, 70], [152, 70], [152, 124]], 'ret') + circle(134, y1, 5, 's') + spoke(152, 130, 10, u * 8, 'm', 3);
    return s + line([[10, 144], [180, 144]], 's');
  });
}
for (const [id, kind] of [['cont', 'cont'], ['casc', 'casc'], ['retString', 'retString'], ['retBig', 'retBig'], ['retCascade', 'retCascade'], ['retElastic', 'elastic']]) liftArt(id, kind);

/* ---------- parts drawn for the small size ---------- */
add('passive', .4, u => spoke(50, 80, 30, u * 9, 'm') + ball(68, 122, 18) + line([[10, 140], [190, 140]], 's') + line([[104, 20], [104, 130]], 'dash') + rect(134, 36, 40, 22, 's') + line([[154, 36], [154, 8]], 's') + path('M140 58Q120 92 134 120M168 58Q188 92 174 120', 'm') + ball(154, 118, 18));
add('grate', .5, u => { const up = u * 30; return [0, 1, 2].map(i => line([[36 + i * 44, 70], [36 + i * 44, 126]], 's')).join('') + line([[36, 126], [124, 126]], 's') + [0, 1, 2].map(i => line([[58 + i * 44, 92 - up], [58 + i * 44, 140 - up]], 'm')).join('') + line([[58, 140 - up], [176, 140 - up]], 'm') + ball(102, 70 - Math.max(0, up - 14), 22); });
add('hood', .4, u => spoke(84, 100, 34, u * 6, 's') + path(`M32 110C22 60 52 36 ${f(84 + u * 24)} ${f(40 + u * 8)}`, 'm') + path('M38 66Q52 34 100 34', 'dash') + run([[96, 40], [134, 14 + u * 36], [178, 6 + u * 66]], 'aim') + arrow(132, 16 + u * 34, 160, 4 + u * 56, 's') + ball(100, 56, 13));
add('channel', 0, () => ART.structure[1](0));
add('extBeam', 0, () => { const sq = (x, y) => [[x, y], [x + 17, y], [x + 17, y + 12], [x + 33, y + 12], [x + 33, y], [x + 50, y], [x + 50, y + 17], [x + 38, y + 17], [x + 38, y + 33], [x + 50, y + 33], [x + 50, y + 50], [x + 33, y + 50], [x + 33, y + 38], [x + 17, y + 38], [x + 17, y + 50], [x, y + 50], [x, y + 33], [x + 12, y + 33], [x + 12, y + 17], [x, y + 17]];
  return line([[20, 76], [132, 16]], 's') + line([[70, 76], [182, 16]], 's') + line([[70, 126], [182, 66]], 's') + line([[182, 16], [182, 66]], 's') + line([[132, 16], [182, 16]], 's') + line([[45, 76], [157, 16]], 's') + line([[70, 101], [182, 41]], 's') + poly(sq(20, 76), 'm') + circle(45, 101, 6, 'm'); });
const top = (wheels, pods) => u => rect(52, 24, 96, 112, 's') + wheels.map(([x, y]) => rect(x, y, 22, 40, pods.length ? 's' : 'm')).join('') + pods.map(([x, y, a]) => at(rect(-8, -18, 16, 36, 'm') + line([[-8, -6 + u * 8], [8, -6 + u * 8]], 's'), x, y, a)).join('') + arrow(100, 58, 100, 36, 's');
const four = [[24, 28], [154, 28], [24, 92], [154, 92]];
add('odoEnc', .5, top(four, []));
add('odoTwo', .5, top(four, [[78, 80, 0], [112, 108, 90]]));
add('odoThree', .5, top(four, [[72, 80, 0], [128, 80, 0], [100, 112, 90]]));

add('cableChain', .5, u => ART.cables[1](u));
add('coil', .3, u => { const x = 126 + u * 34, n = 6; return rect(12, 58, 30, 34, 's') + rect(x + 14, 58, 30, 34, 'm') + run(Array.from({ length: n * 20 + 1 }, (_, i) => { const q = i / (n * 20), t = q * n * TAU; return [42 + (x - 28) * q + 15 * Math.sin(t), 75 - 30 * Math.cos(t) + (i < 1 || i > n * 20 - 1 ? 30 : 0)]; }), 'ret'); });
add('reel', .4, u => { const x = 120 + u * 40; return circle(48, 98, 34, 's') + circle(48, 98, 12, 'm') + rect(40, 132, 16, 14, 's') + line([[48, 64], [96, 40 + u * 8]], 'm') + path(`M12 26Q70 14 96 ${f(40 + u * 8)}Q126 72 ${f(x)} 58`, 'p') + rect(x, 44, 32, 28, 'm') + circle(96, 40 + u * 8, 5, 'p'); });

const bucket = (x, y) => path(`M${f(x - 24)} ${f(y - 18)}L${f(x - 17)} ${f(y + 14)}H${f(x + 17)}L${f(x + 24)} ${f(y - 18)}`, 's');
add('direct', .7, u => { const x = 20 + u * 112; return spoke(72, 80, 34, -u * 14, 'm') + line([[10, 140], [190, 140]], 's') + bucket(138, 108) + ball(Math.min(x, 138), x < 96 ? 122 : 122 - (Math.min(x, 138) - 96) * .25, 16) + arrow(20, 104, 46, 104, 's') + line([[172, 140], [172, 20]], 's') + rect(156, 98, 16, 22, 's'); });
add('flip', .45, u => { const a = .15 + u * 2.2, o = [100, 126], e = [o[0] - 70 * Math.cos(a), o[1] - 70 * Math.sin(a)];
  return line([[10, 140], [190, 140]], 's') + rect(88, 126, 24, 14, 's') + line([o, e], 'm') + spoke(e[0], e[1], 22, u * 9, 'm') + ball(e[0] - 4, e[1] - 4, 11) + bucket(164, 110) + path('M42 58Q80 0 144 56', 'dash') + arrow(132, 44, 150, 64, 's'); });

/* ---------- parts that reuse their moving drawing, cropped to the thing itself ---------- */
const bare = svg => svg.replace(/<text[^>]*>[^<]*<\/text>/g, '').replace(/<path class="tick"[^>]*\/>/g, '');
const crop = {   // [x, y, width, height] in the drawing's own 400 x 300. None means the whole drawing.
  rack: [150, 60, 130, 180], screw: [130, 40, 140, 225], beltLift: [110, 40, 130, 222], assist: [90, 10, 220, 230],
  drawer: [55, 128, 270, 70], extrusion: [55, 110, 270, 92], mgn: [70, 118, 250, 74],
  roller: [145, 160, 110, 92], compliant: [145, 160, 110, 92], tubing: [145, 160, 110, 92], diff: [50, 55, 165, 130],
  support: [215, 92, 162, 140], wheelBearings: [85, 165, 215, 100], fasteners: [55, 66, 130, 140], hubs: [45, 75, 140, 130],
  plates: [198, 62, 190, 175], strain: [52, 185, 250, 90], feeder: [30, 80, 210, 130],
};
for (const id in KD_SCENES) if (!ART[id]) {
  const [, rest, draw] = KD_SCENES[id];
  add(id, rest, u => { const s = bare(draw(u, { t: u * 4 }).s); return id === 'feeder' ? s.replace(/<polyline class="run (ghost|ext)"[^>]*\/>/g, '') : s; }, crop[id] || null);
}
globalThis.KD_ART = ART;
})();
