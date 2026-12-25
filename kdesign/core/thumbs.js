/* One small moving drawing per option, viewBox 0 0 120 80. Classes: s structure, m the part that matters, p game piece. */
(() => {
const { line, poly, path, circle, rect } = KD_INK;
const g = (cls, t, style = '') => `<g class="${cls}"${style ? ` style="${style}"` : ''}>${t}</g>`;
const spin = (x, y, t, rev) => g(rev ? 'spin rev' : 'spin', t, `transform-origin:${x}px ${y}px`);
const rock = (x, y, deg, t) => g('rock', t, `transform-origin:${x}px ${y}px;--r:${deg}deg`);
const slide = (dx, dy, t) => g('move', t, `--x:${dx}px;--y:${dy}px`);
const wheel = (x, y, r, cls = 'm', rev) => spin(x, y, circle(x, y, r, cls) + line([[x - r * .6, y], [x + r * .6, y]], cls) + line([[x, y - r * .6], [x, y + r * .6]], cls), rev);
const piece = (x, y, r = 6) => circle(x, y, r, 'p');
/* A piece that travels along d. It rests partway when still. */
const ride = (d, rest, r = 5.5) => `<circle class="p ride" r="${r}" style="offset-path:path('${d}');--at:${rest}%"/>`;
const floor = line([[6, 72], [114, 72]], 's');
const dir = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), h = k => [x2 - 6 * Math.cos(a + k), y2 - 6 * Math.sin(a + k)]; return line([[x1, y1], [x2, y2]], 'm') + line([h(.55), [x2, y2], h(-.55)], 'm'); };
const topDown = (w) => rect(36, 14, 48, 52, 's') + w(27, 12) + w(81, 12) + w(27, 46) + w(81, 46);
const motor = (x, y, w, h) => rect(x, y, w, h, 's', 3);
const roller = (kind) => {
  const x = [30, 60, 90];
  if (kind === 'comp') return line([[10, 40], [110, 40]], 'm') + x.map(c => spin(c, 40, circle(c, 40, 14, 'm') + [0, 60, 120].map(a => { const r = a * Math.PI / 180; return line([[c - 9 * Math.cos(r), 40 - 9 * Math.sin(r)], [c + 9 * Math.cos(r), 40 + 9 * Math.sin(r)]], 's'); }).join(''))).join('') + piece(60, 66, 9);
  if (kind === 'tube') return line([[10, 36], [110, 36]], 's') + x.map(c => spin(c, 36, circle(c, 36, 6, 's') + [0, 72, 144, 216, 288].map(a => { const r = a * Math.PI / 180, q = r + .8; return path(`M${c + 6 * Math.cos(r)} ${36 + 6 * Math.sin(r)}Q${c + 15 * Math.cos(r)} ${36 + 15 * Math.sin(r)} ${c + 16 * Math.cos(q)} ${36 + 16 * Math.sin(q)}`, 'm'); }).join(''))).join('') + piece(60, 66, 9);
  return line([[10, 26], [110, 26]], 's') + [[28, -28], [46, -16], [74, 16], [92, 28]].map(([c, a]) => `<g transform="rotate(${a} ${c} 26)">${rect(c - 5, 12, 10, 28, 'm', 4)}</g>`).join('') + ride('M20 76L56 46', 35) + ride('M100 76L64 46', 35);
};
const claw = (x, y, open = 14) => rock(x - 5, y, open, line([[x - 5, y], [x - 19, y + 17], [x - 11, y + 32]], 'm')) + rock(x + 5, y, -open, line([[x + 5, y], [x + 19, y + 17], [x + 11, y + 32]], 'm'));
const T = {
  mec: () => topDown((x, y) => rect(x, y, 12, 22, 'm', 3) + line([[x + 2, y + 9], [x + 9, y + 2]], 's') + line([[x + 2, y + 16], [x + 10, y + 8]], 's') + line([[x + 4, y + 20], [x + 10, y + 14]], 's')) + slide(12, 0, dir(50, 40, 70, 40)),
  tank: () => rect(36, 12, 48, 56, 's') + [10, 31, 52].map(y => rect(24, y, 12, 18, 'm', 3) + rect(84, y, 12, 18, 'm', 3)).join('') + slide(0, -7, dir(60, 52, 60, 28)),
  swerve: () => topDown((x, y) => spin(x + 6, y + 11, circle(x + 6, y + 11, 12, 's') + rect(x + 2, y + 3, 8, 16, 'm', 3))),
  xd: () => rect(40, 20, 40, 40, 's') + [[36, 18, -45], [84, 18, 45], [36, 62, 45], [84, 62, -45]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${rect(x - 12, y - 6, 24, 12, 'm', 3)}</g>`).join('') + slide(7, -7, dir(52, 48, 68, 32)),
  one: () => floor + rect(48, 36, 56, 24, 's') + wheel(60, 63, 9, 's') + wheel(92, 63, 9, 's') + line([[52, 46], [32, 60]], 's') + wheel(30, 60, 11, 'm', true) + ride('M5 65L48 50', 20),
  both: () => floor + rect(38, 36, 44, 24, 's') + wheel(48, 63, 9, 's') + wheel(72, 63, 9, 's') + line([[40, 46], [24, 60]], 's') + line([[80, 46], [96, 60]], 's') + wheel(22, 60, 11, 'm', true) + wheel(98, 60, 11, 'm') + ride('M3 66L40 52', 12, 4.5) + ride('M117 66L80 52', 12, 4.5),
  ext: () => floor + rect(62, 36, 48, 24, 's') + wheel(72, 63, 9, 's') + wheel(100, 63, 9, 's') + slide(-22, 0, line([[46, 48], [70, 48]], 'm') + line([[46, 54], [70, 54]], 'm') + wheel(42, 58, 11, 'm', true)) + piece(10, 66),
  roll: () => floor + rect(78, 24, 32, 40, 's') + line([[80, 32], [46, 48]], 's') + wheel(44, 53, 17, 'm', true) + ride('M8 66L84 56', 16, 6),
  grab: () => floor + rect(82, 16, 26, 48, 's') + line([[82, 26], [54, 26]], 's') + claw(54, 28, 16) + piece(54, 63, 8),
  comp: () => roller('comp'), tube: () => roller('tube'), vec: () => roller('vec'),
  noee: () => line([[10, 24], [110, 24]], 's') + line([[10, 58], [110, 58]], 's') + ride('M4 41H116', 45, 9) + dir(84, 41, 104, 41),
  claw: () => motor(48, 6, 24, 18) + claw(60, 24) + piece(60, 52, 9),
  rclaw: () => motor(46, 6, 28, 18) + line([[52, 24], [40, 40]], 's') + line([[68, 24], [80, 40]], 's') + wheel(40, 46, 11) + wheel(80, 46, 11, 'm', true) + ride('M60 76V46', 60, 9),
  bucket: () => line([[88, 26], [88, 72]], 's') + rock(88, 28, 40, poly([[34, 30], [88, 28], [80, 58], [44, 58]], 'm') + piece(52, 49) + piece(65, 49) + piece(58, 39)) + circle(88, 28, 3.5, 's'),
  fixw: () => rect(48, 6, 24, 28, 's') + line([[55, 34], [45, 50], [52, 66]], 'm') + line([[65, 34], [75, 50], [68, 66]], 'm') + line([[30, 20], [42, 20]], 's') + line([[78, 20], [90, 20]], 's'),
  spin: () => motor(48, 4, 24, 20) + rock(60, 40, 60, rect(50, 28, 20, 14, 'm') + line([[54, 42], [44, 56], [52, 70]], 'm') + line([[66, 42], [76, 56], [68, 70]], 'm')),
  diff: () => wheel(36, 24, 12) + wheel(84, 24, 12, 'm', true) + line([[48, 24], [72, 24]], 's') + rock(60, 24, 32, rect(50, 24, 20, 20, 'm') + line([[54, 44], [46, 58], [52, 72]], 'm') + line([[66, 44], [74, 58], [68, 72]], 'm')),
  nopath: () => rect(20, 16, 34, 48, 's') + rect(66, 16, 34, 48, 's') + line([[54, 40], [66, 40]], 'dash') + piece(37, 40, 9) + slide(46, 0, dir(30, 56, 44, 56)),
  hand: () => line([[6, 54], [38, 54]], 's') + line([[114, 24], [84, 24]], 's') + slide(10, -8, line([[38, 42], [38, 54], [48, 54]], 'm') + piece(48, 45, 7)) + slide(-7, 4, line([[84, 24], [84, 38], [74, 38]], 'm')),
  belt: () => line([[20, 58], [88, 18]], 'm') + line([[28, 70], [96, 30]], 'm') + wheel(24, 64, 8, 's') + wheel(92, 24, 8, 's') + ride('M16 44L84 4', 45, 7),
  star: () => path('M12 70C46 70 42 24 88 18', 's') + [[34, 68], [52, 46], [72, 30]].map(([x, y]) => spin(x, y, [0, 72, 144, 216, 288].map(a => { const r = a * Math.PI / 180; return line([[x, y], [x + 10 * Math.cos(r), y + 10 * Math.sin(r)]], 'm'); }).join('') + circle(x, y, 3, 'm'))).join('') + ride('M12 56C32 56 32 8 90 6', 45, 7),
  elev: () => line([[40, 4], [40, 76]], 's') + line([[80, 4], [80, 76]], 's') + wheel(40, 20, 9) + wheel(40, 58, 9) + wheel(80, 20, 9, 'm', true) + wheel(80, 58, 9, 'm', true) + ride('M60 78V4', 40, 9),
  free: () => line([[8, 24], [112, 24]], 's') + line([[8, 56], [112, 56]], 's') + ride('M4 45H116', 30, 9) + ride('M4 45H116', 70, 9),
  stop: () => line([[8, 24], [112, 24]], 's') + line([[8, 60], [112, 60]], 's') + piece(36, 49, 9) + piece(58, 49, 9) + rock(76, 24, -70, line([[76, 24], [76, 60]], 'm')) + motor(70, 10, 14, 14),
  sort: () => spin(60, 40, circle(60, 40, 34, 's') + [0, 120, 240].map((a, i) => `<g transform="rotate(${a} 60 40)">${circle(60, 21, 11, 'm')}${i < 2 ? piece(60, 21) : ''}</g>`).join('')) + circle(60, 40, 4, 'm'),
  fly: () => rect(12, 64, 62, 10, 's') + wheel(40, 46, 17) + path('M66 64C70 40 60 18 40 16', 's') + ride('M56 68C62 34 76 22 116 8', 46, 6.5),
  plate: () => wheel(44, 44, 23) + path('M88 76C94 36 76 10 44 8', 'm') + ride('M76 78C82 40 68 20 40 14', 45, 7),
  twin: () => wheel(33, 42, 19, 'm', true) + wheel(87, 42, 19) + ride('M60 80V2', 48, 8),
  fixh: () => wheel(48, 50, 19) + path('M84 72C90 34 72 14 44 12', 'm') + circle(84, 72, 3, 's') + circle(44, 12, 3, 's'),
  movh: () => wheel(48, 50, 19) + rock(48, 50, -26, path('M84 56C84 32 68 16 46 14', 'm')) + dir(92, 40, 82, 22),
  slide: () => rect(32, 68, 56, 9, 's', 3) + rect(46, 28, 10, 40, 's', 2) + rect(64, 28, 10, 40, 's', 2) + slide(0, -20, line([[56, 30], [56, 62]], 'm') + line([[64, 30], [64, 62]], 'm') + line([[42, 30], [78, 30]], 'm') + piece(60, 23, 7)),
  cas: () => rect(20, 70, 80, 8, 's', 3) + rect(30, 34, 12, 36, 's', 2) + slide(0, -11, rect(52, 34, 12, 36, 'm', 2)) + slide(0, -23, rect(74, 34, 12, 36, 'm', 2)),
  cont: () => rect(20, 70, 80, 8, 's', 3) + rect(30, 34, 12, 36, 's', 2) + rect(52, 32, 12, 36, 's', 2) + slide(0, -24, rect(74, 30, 12, 36, 'm', 2)) + line([[36, 40], [46, 68], [58, 36], [68, 66], [80, 34]], 'dash'),
  arm: () => rect(28, 68, 64, 10, 's', 3) + rect(48, 50, 16, 18, 's', 2) + rock(56, 54, -105, line([[56, 54], [96, 38]], 'm') + piece(103, 36, 7)) + circle(56, 54, 5, 'm'),
  piv: () => rect(22, 68, 76, 9, 's', 3) + rock(56, 64, -62, line([[56, 64], [96, 32]], 'm') + rect(90, 20, 16, 14, 'm', 3)) + circle(56, 64, 5, 'm'),
  four: () => rect(22, 70, 76, 8, 's', 3) + rock(44, 70, -24, line([[44, 70], [68, 32]], 'm')) + rock(66, 70, -24, line([[66, 70], [90, 32]], 'm')) + slide(-14, -3, rect(64, 20, 34, 12, 'm', 3)) + circle(44, 70, 4, 's') + circle(66, 70, 4, 's'),
  notur: () => rect(30, 20, 60, 44, 's', 7) + rock(60, 42, 30, rect(54, 8, 12, 32, 'm', 3)) + dir(100, 26, 104, 46),
  turret: () => rect(26, 24, 68, 48, 's', 7) + circle(60, 48, 19, 's') + rock(60, 48, 100, rect(54, 8, 12, 42, 'm', 3) + circle(60, 48, 6, 'm')),
  enc: () => rect(16, 26, 44, 30, 's', 5) + wheel(84, 41, 21) + line([[60, 41], [84, 41]], 'm') + line([[24, 34], [36, 34]], 's') + line([[24, 41], [46, 41]], 's'),
  odo: () => floor + line([[60, 8], [60, 28]], 's') + line([[46, 30], [60, 28], [74, 30]], 's') + line([[46, 30], [60, 55]], 's') + wheel(60, 55, 16) + slide(0, -3, dir(26, 30, 26, 56) + dir(94, 56, 94, 30)),
  cam: () => rect(8, 30, 28, 22, 's', 5) + circle(36, 41, 8, 'm') + line([[44, 36], [82, 12]], 'dash') + line([[44, 46], [82, 68]], 'dash') + rect(84, 12, 26, 56, 's', 2) + rect(91, 24, 9, 9, 'm', 1) + rect(98, 40, 6, 6, 'm', 1) + rect(91, 50, 12, 6, 'm', 1),
  noend: () => floor + rect(30, 36, 60, 24, 's', 6) + wheel(44, 63, 9, 's') + wheel(76, 63, 9, 's'),
  hang: () => line([[8, 10], [112, 10]], 's') + slide(0, -12, rect(32, 50, 56, 20, 's', 6) + path('M46 50V22C46 8 62 8 62 20', 'm') + path('M74 50V22C74 8 90 8 90 20', 'm')),
};
const cache = {};
/* team options with no drawing get a plain box */
globalThis.KD_THUMB = id => cache[id] ||= `<svg class="art" viewBox="0 0 120 80" aria-hidden="true" focusable="false">${(T[id] || (() => rect(30, 18, 60, 44, 'm', 8)))()}</svg>`;
globalThis.KD_THUMB_IDS = Object.keys(T);
})();
