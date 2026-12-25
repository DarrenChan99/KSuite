/* Pixel, the K Suite cat. Every frame is worked out on a 56 x 56 grid of tones, then drawn as squares, dots or characters.
   Pixel.show(canvas, 'thinking') -> { set(action), poke(), remove() }. No library. */
const Pixel = (() => {
const W = 56, H = 56, OY = 6, S = Math.sin, K = Math.cos, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), R = Math.round;
const RAMP = ['#2f2260', '#4a3896', '#6852c4', '#8770e3', '#a591f6', '#c3b5ff', '#e1d9ff', '#f6f3ff'];
const GREY = ['#24222c', '#393644', '#565266', '#7b768e', '#a29db5', '#c9c5d8', '#e6e3f0', '#ffffff'], INK = '#15121d';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
const opt = { look: 'pixels', grain: .75, ver: 'Tabby' };
const NIGHT = ['#0b0911', '#15121d', '#231e31', '#332c48', '#473e66', '#645890'], VIO = '#c7b8ff';
// The same cat in six coats. marks: tabby stripes, socks/muz/chest: how pale those parts are, points: dark ears, paws, tail and mask.
const PLAIN = { ramp: RAMP, base: 0, marks: 1, socks: .26, muz: .3, chest: 1, blush: 1, eyes: 'big', ear: 0, wide: 0, points: 0, rim: 1, line: INK, lip: INK };
const VERS = {
  Tabby: { note: 'Stripes, ringed tail, big eyes' },
  Plain: { note: 'No markings, small eyes, the calmest', marks: 0, blush: 0, eyes: 'small', muz: .2, socks: .16 },
  Tuxedo: { note: 'Dark coat, white bib and socks', ramp: [...NIGHT, '#d5cee8', '#ffffff'], base: -.14, marks: 0, blush: 0, eyes: 'glow', line: VIO, socks: .34, muz: .36, rim: -.7 },
  Midnight: { note: 'All dark with violet eyes', ramp: [...NIGHT, '#7d6fb0', '#a594e0'], base: -.08, marks: 0, blush: 0, socks: 0, muz: .06, chest: 0, eyes: 'glow', line: VIO, lip: VIO, rim: -.9 },
  Siamese: { note: 'Cream with violet ears, mask and paws', ramp: ['#33265f', '#54428f', '#7f6cba', '#b3a4dc', '#d8cdf1', '#ebe4fa', '#f7f3ff', '#ffffff'], base: .08, marks: 0, blush: 0, points: 1, chest: 0, muz: .06 },
  Round: { note: 'Shorter ears, chubbier, the cutest', ear: 5, wide: 1.6, marks: .5 },
};
const coat = n => ({ ...PLAIN, ...VERS[n] });

function frame(id, t, s, look, V) {
  const N = W * H, tone = new Float32Array(N).fill(-1), solid = new Array(N).fill(null), kind = new Uint8Array(N), at = (x, y) => x < 0 || y < -OY || x >= W || y + OY >= H ? -1 : (y + OY) * W + x;
  // One shaded shape. f gives the light at a cell, or null outside. The rim is darker away from the light, so parts stay apart.
  const shape = (f, k = 0, rim = .2) => { const m = new Map(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = f(x, y - OY); if (v !== null) m.set(y * W + x, v); }
    for (const [i, v] of m) { const e = (!m.has(i + 1) || !m.has(i + W) ? 1 : 0) + (!m.has(i - 1) || !m.has(i - W) ? .45 : 0); tone[i] = clamp(v - Math.min(e, 1) * rim * (k ? 1 : V.rim), .02, .98); solid[i] = null; kind[i] = k; } };
  const ball = (cx, cy, rx, ry, n = 2, base = 0) => (x, y) => { const u = (x - cx) / rx, v = (y - cy) / ry, d = Math.abs(u) ** n + Math.abs(v) ** n; if (d > 1) return null; return .27 + base + V.base + .47 * clamp((-u * .5 - v * .7 + Math.sqrt(1 - Math.min(1, d)) * .75)); };
  const px = (x, y, c) => { const i = at(R(x), R(y)); if (i >= 0) { solid[i] = c; tone[i] = Math.max(tone[i], .5); } }, rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c); };
  const shade = (x, y, d) => { const i = at(R(x), R(y)); if (i >= 0 && tone[i] >= 0) tone[i] = clamp(tone[i] + d, .02, .98); };
  const art = (x, y, rows, pal) => rows.forEach((r, j) => [...r].forEach((c, i) => pal[c] && px(x + i, y + j, pal[c])));

  const is = (...a) => a.includes(id), br = S(t * 2) > 0 ? 1 : 0, C = 25;
  let hy = br, by = 0, hop = 0, tilt = 0, earL = 0, earR = 0, eye = 'open', ex = R(look[0]), ey = R(look[1]), mood = 1, tail = S(t * 1.7), hang = 0;
  if (id === 'idle') { const c = t % 7; if (c > 5 && c < 5.25) earL = 3; }
  if (is('listening')) { tilt = .13; hy = 0; hy = 2; earL = 0; earR = -1; eye = 'wide'; }
  if (is('thinking')) { ex = S(t * 1.2) > 0 ? 1 : -1; ey = -1; mood = 0; }
  if (is('answering')) { ex = R(S(t * 3)); ey = 1; hy = S(t * 9) > .5 ? 1 : 0; }
  if (is('reading')) { ex = R(S(t * 2)); ey = 0; mood = 0; }
  if (is('tuning')) { ex = R(S(t * 1.8)); ey = 1; mood = 0; }
  if (is('sending')) { hop = Math.abs(S(t * 6)) > .6 ? 1 : 0; earL = earR = hop; eye = 'wide'; }
  if (is('connecting')) { ey = 1; ex = 0; }
  if (is('done')) { const n = s / .55, h = [8, 5, 2][Math.floor(n)] || 0, f = n % 1; hop = R(h * 4 * f * (1 - f)); eye = 'happy'; mood = 2; tail = S(t * 7); }
  if (is('stuck')) { earL = earR = 6; hang = 1; hy = 1; mood = -1; eye = 'sad'; ex = ey = 0; }
  if (is('battery')) { earL = earR = 3; hang = 1; mood = 0; eye = S(t * 1.4) > .8 ? 'shut' : 'half'; hy = S(t * 1.4) > .8 ? 2 : 1; ex = 0; ey = 0; }
  const sleep = is('asleep'); if (sleep) { eye = 'shut'; hy = 14 + br; earL = earR = 1; }
  const G = 46 - hop, HY = 20 + hy - hop, tx = y => R((HY + 8 - y) * tilt), blink = eye === 'open' && t % 4.3 < .16;

  const SOCK = V.points ? -.5 : V.socks;
  // floor shadow
  for (let x = 8; x < 44; x++) for (let y = 45; y < 49; y++) { const u = (x - 26) / (18 - hop * .8), v = (y - 46.5) / 2; if (u * u + v * v < 1 && !((x + y) & 1)) { const i = at(x, y); tone[i] = 0; kind[i] = 9; } }

  // tail: a chain of balls with darker rings and a pale tip
  const T = []; for (let i = 0; i <= 26; i++) { const f = i / 26; if (sleep) { const a = -.5 + f * 2.5; T.push([C + 1 + 17 * K(a), G - 6 + 5.2 * S(a) + 1]); } else if (hang) T.push([33 + f * 15, G - 2 - (f > .8 ? (f - .8) * 6 : 0)]); else T.push([33 + 11 * S(f * 1.75) + tail * f * f * 2.4 - f * f * 1.5, G - 3 - 19 * f ** 1.35]); }
  const drawTail = () => shape((x, y) => { let b = 9, q = 0; T.forEach(([a, c], i) => { const d = Math.hypot(x - a, y - c); if (d < b) { b = d; q = i / 26; } }); if (b > 2.5) return null; const [a, c] = T[R(q * 26)]; const l = (V.points ? .2 : .52 + V.base) + .16 * clamp((a - x) * .3 + (c - y) * .35, -1, 1); return q > .82 ? l + V.socks * (V.points ? 0 : 1.15) : l - ((q * 9 | 0) % 2 && V.marks ? .17 : 0); });
  if (!sleep) drawTail();

  // body
  if (sleep) { shape((x, y) => y > G + 1 ? null : ball(C + 2, G - 7, 18, 9.5, 2.3)(x, y)); if (V.marks) for (const k of [0, 1, 2]) for (let j = 0; j < 4; j++) shade(34 + k * 3 + (j >> 1), G - 13 + k + j, -.17); }
  else {
    shape((x, y) => y > G ? null : ball(C, G - 9, 11 + V.wide * .7, 11.5, 2.3, -.07)(x, y));
    for (const g of [-1, 1]) { shape(ball(C + g * (8.4 + V.wide * .6), G - 4.4, 4.8, 5.2, 2.2, -.03)); if (V.marks === 1) for (const k of [0, 1]) for (let j = 0; j < 3; j++) shade(C + g * (12 - j), G - 13 + k * 3, -.17); }
    if (V.chest) shape((x, y) => { const u = (x - C) / 4.6, v = (y - (G - 13)) / 6; return u * u + v * v < 1 ? .9 - .14 * (v + 1) * .5 - (Math.abs(u) > .7 ? .08 : 0) : null; }, 0, 0);
    for (const g of [-1, 1]) { const up = is('listening') && g > 0 ? 0 : 0; shape((x, y) => Math.abs(x - C - g * 4) <= 2.6 && y >= G - 9 && y <= G - 1 ? .62 + V.base * 1.1 - (x - C - g * 4) * .05 - (y - G + 9) * .012 : null, 0, .15);
      shape(ball(C + g * 4.4, G - 1, 3.7, 2.4, 2.4, SOCK), 0, .16); shade(C + g * 4.4 - 1, G, -.3); shade(C + g * 4.4 + 1, G, -.3); shape(ball(C + g * 11, G - .8, 3.4, 2.1, 2.4, SOCK - .02), 0, .16); }
  }
  // ears, then head
  for (const g of [-1, 1]) { const d = g < 0 ? earL : earR, tipx = C + g * (12 + Math.max(0, d) * .75), tipy = HY - 17 + d * 1.3 + V.ear, b1 = C + g * 14, b2 = C + g * 3.5, base = HY - 5; const tri = (x, y, k) => { const f = (y - tipy) / (base - tipy); if (f < k || y > base) return null; const a = tipx + (b1 - tipx) * f + g * .6 * (1 - f), b = tipx + (b2 - tipx) * f - g * .6 * (1 - f), lo = Math.min(a, b) + k * 7, hi = Math.max(a, b) - k * 7; return x >= lo - .5 && x <= hi + .5 ? f : null; };
    shape((x, y) => { const f = tri(x - tx(y), y, 0); return f === null ? null : (V.points ? .2 : .68 + V.base) - .14 * f * (V.points ? -1 : 1) + (g < 0 ? .05 : -.05); }); for (let y = -OY; y < H - OY; y++) for (let x = 0; x < W; x++) { const f = tri(x - tx(y), y, .27); if (f !== null) { const i = at(x, y); tone[i] = V.points ? .3 : .26 + .1 * f + V.base * .6; kind[i] = 2; } } }
  const face = (x, y, f) => f(R(C + x + tx(HY + y)), HY + y), dark = (x, y, d = -.24) => face(x, y, (a, b) => shade(a, b, d));
  shape((x, y) => ball(C, HY, 15.2 + V.wide, 11.3 + V.wide * .3, V.wide ? 2.35 : 2.7)(x - tx(y), y)); 
  shape((x, y) => { const X = x - tx(y); return ball(C - 3.2, HY + 6, 4.4, 3.5, 2.2, V.muz)(X, y) ?? ball(C + 3.2, HY + 6, 4.4, 3.5, 2.2, V.muz - .04)(X, y); }, 0, V.muz > .1 ? .05 : 0);
  if (V.points) for (let y = -8; y <= 9; y++) for (let x = -11; x <= 11; x++) { const d = (x / 8.6) ** 2 + ((y - 4) / 6) ** 2; if (d < 1) face(x, y, (a, b) => { const i = at(a, b); if (i >= 0 && tone[i] >= 0) tone[i] = Math.min(tone[i], .4 + .32 * Math.max(0, d - .55) / .45); }); }
  if (V.marks) { for (let j = 0; j < 5; j++) dark(0, -10 + j); for (const g of [-1, 1]) { for (let j = 0; j < 4; j++) dark(g * 4, -9 + j); for (let j = 0; j < 2; j++) dark(g * 7, -8 + j); if (V.marks === 1) for (const y of [1, 4]) for (let j = 0; j < 3; j++) dark(g * (14 - j), y + (j === 0 ? 1 : 0)); } }
  // face
  const fp = (x, y, c) => face(x, y, (a, b) => px(a, b, c));
  for (const g of [-1, 1]) { const X = g * 7, o = eye, INK = V.line;
    if (o === 'happy') [[-2, 1], [-2, 0], [-1, -1], [0, -1], [1, -1], [2, 0], [2, 1]].forEach(([a, b]) => fp(X + a, b, INK));
    else if (o === 'shut' || blink) [[-2, 1], [-1, 2], [0, 2], [1, 2], [2, 1]].forEach(([a, b]) => fp(X + a, b, INK));
    else { const top = o === 'wide' ? -4 : -3, small = V.eyes === 'small', glow = V.eyes === 'glow', hw = small ? 1 : 2, lo = small ? 1 : 3; for (let y = small ? top + 1 : top; y <= lo; y++) for (let x = -hw; x <= hw; x++) { if (!small && Math.abs(x) === 2 && (y === top || y === 3)) continue; if (o === 'half' && y < 0) continue; if (o === 'sad' && y < -1 && x * g > -1 + (y + 3)) continue;
        const c = small ? INK : glow ? (Math.abs(x) < (o === 'wide' ? 2 : 1) && y > top && y < 3 ? '#15121d' : y > 1 ? '#a48ff2' : INK) : y >= 2 && Math.abs(x) < 2 ? RAMP[y === 3 ? 4 : 3] : y === 1 && Math.abs(x) < 2 ? RAMP[1] : INK; fp(X + x + (glow ? 0 : ex), y + (glow ? 0 : ey), c); }
      if (o === 'half') for (let x = -3; x <= 3; x++) fp(X + x, 0, glow ? '#0b0911' : INK); else if (small) fp(X - 1 + ex, -2 + ey, '#fff'); else if (glow) { if (ex) for (let y = top + 1; y < 3; y++) { fp(X, y, INK); fp(X + ex, y, '#15121d'); } fp(X - 1, -2, '#fff'); } else { fp(X - 1 + ex, -2 + ey, '#fff'); fp(X + ex, -2 + ey, '#fff'); fp(X - 1 + ex, -1 + ey, '#fff'); fp(X + 1 + ex, 1 + ey, RAMP[6]); } }
    if (id === 'thinking' || o === 'sad') for (let x = 0; x < 4; x++) fp(X - 2 + x + (g > 0 ? 1 : 0), o === 'sad' ? -6 + (g < 0 ? 1 - (x >> 1) : x >> 1) : g > 0 ? -7 : -6, V.ramp === RAMP ? RAMP[0] : V.line);
    if (V.blush && mood > 0 && !sleep) for (const [a, b] of [[0, 0], [1, 0], [2, 0]]) fp(g * 10 + a * g, 5 + b, '#dd9be8'); }
  [[-1, 3], [0, 3], [1, 3], [0, 4]].forEach(([a, b]) => fp(a, b, '#e07fae'));
  if (mood > 0) { [[-3, 5], [-2, 6], [-1, 6], [0, 5], [1, 6], [2, 6], [3, 5]].forEach(([a, b]) => fp(a, b, V.lip)); if (mood > 1 || (id === 'answering' && S(t * 11) > 0)) { rect(C - 1, HY + 7, 3, 1, V.lip); fp(0, 7, '#e07fae'); } }
  else (mood < 0 ? [[-2, 7], [-1, 6], [0, 6], [1, 6], [2, 7]] : [[-1, 6], [0, 6], [1, 6]]).forEach(([a, b]) => fp(a, b, V.lip));
  if (sleep) drawTail();

  // props
  const paw = (x, y) => shape(ball(x, y, 3.4, 2.6, 2.4, SOCK), 0, .16), g = GREY;
  if (id === 'thinking') for (let i = 0; i < 3; i++) { const on = Math.floor(t * 3) % 4 > i; rect(C - 7 + i * 6, -1 - (on && Math.floor(t * 3) % 4 === i + 1 ? 1 : 0), 2, 2, on ? RAMP[6] : RAMP[2]); }
  if (id === 'answering') { rect(C - 11, 34, 23, 11, g[1]); rect(C - 11, 34, 23, 1, g[3]); rect(C - 11, 34, 1, 11, g[2]); rect(C + 11, 35, 1, 10, g[0]); rect(C - 13, 45, 27, 2, g[3]); rect(C - 13, 46, 27, 1, g[2]); art(C - 2, 37, ['#...#', '##.##', '#####', '#.#.#', '.###.'], { '#': RAMP[4] }); paw(C - 13, 43 - (S(t * 18) > 0 ? 1 : 0)); paw(C + 14, 43 - (S(t * 18) > 0 ? 0 : 1)); }
  if (id === 'reading') { const X = C + 7 + R(S(t * 2)), Y = HY; for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const d = Math.hypot(x, y); if (d > 6.6 && d < 8.4) px(X + x, Y + y, x + y < 0 ? g[6] : g[4]); else if (d <= 6.6) { shade(X + x, Y + y, .16); if (Math.abs(x + y + 5) < .6 && x < 0 && y < 0) px(X + x, Y + y, '#fff'); } } for (let i = 0; i < 7; i++) rect(X + 5 + i, Y + 6 + i, 3, 2, i < 2 ? g[4] : i & 1 ? '#6b4b3a' : '#875f49'); paw(X + 12, Y + 13); }
  if (id === 'tuning') { const a = 1.9 * S(t * 1.8), Y = 37; for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) { const d = Math.hypot(x, y); if (d > 9.6) continue; let c = g[1]; if (d > 8.5) c = x + y < 0 ? g[5] : g[3]; else if (d <= 5) c = d > 4 ? (x + y < 0 ? g[7] : g[4]) : g[6]; else if (d > 6 && d < 7.6) { const b = Math.atan2(x, -y); if (Math.abs(b) < 2.3) c = b <= a ? RAMP[5] : g[0]; } px(C + x, Y + y, c); } for (let i = 1; i < 5; i++) { const x = C + i * S(a), y = Y - i * K(a); px(x, y, RAMP[1]); px(x + (Math.abs(K(a)) > .7 ? 1 : 0), y + (Math.abs(K(a)) > .7 ? 0 : 1), RAMP[1]); } paw(C - 11, 39 - R(a)); paw(C + 11, 39 + R(a)); }
  if (id === 'sending') { const y0 = 33 - hop; for (let y = y0; y < 48 - hop; y++) for (let x = C - 16; x <= C + 16; x++) { const e = x === C - 16 || x === C + 16 || y === 47 - hop, pl = (y - y0) % 5 === 4; px(x, y, y === y0 ? '#d9a877' : e ? '#6e4a33' : pl ? '#8f6345' : ((x * 7 + y * 3) % 11 === 0 ? '#a97751' : '#b98459')); } const up = Math.floor(t * 6) % 3; art(C - 3, y0 + 3 + (up === 1 ? -1 : 0), ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..'], { '#': '#fff3e2' }); paw(C - 10, y0); paw(C + 10, y0); }
  if (id === 'connecting') { const f = t * .6 % 1, on = f > .55, d = on ? 0 : R(6 * (1 - clamp(f / .55))) + 1, y = 37; for (let x = 0; x < C - 9 - d; x++) rect(x, y + 1 + R(S(x * .5) * .8), 1, 2, g[3]); rect(C - 9 - d, y - 2, 7, 8, g[6]); rect(C - 9 - d, y + 4, 7, 2, g[4]); rect(C - 2 - d, y - 1, 3, 2, '#e9c46a'); rect(C - 2 - d, y + 3, 3, 2, '#e9c46a'); rect(C + 1, y - 3, 8, 10, g[5]); rect(C + 1, y + 5, 8, 2, g[3]); rect(C + 1, y - 1, 1, 2, INK); rect(C + 1, y + 3, 1, 2, INK); for (let x = C + 9; x < W; x++) rect(x, y + 1 + R(S(x * .5 + 1) * .8), 1, 2, g[3]); paw(C - 7 - d, y + 7); paw(C + 6, y + 7); if (on && f < .8) for (const [a, b] of [[0, -6], [-4, -5], [4, -5], [0, -8], [-6, -8], [6, -8]]) px(C + a, y + b, '#ffe08a'); rect(C + 4, y, 2, 2, on ? '#5fd99a' : g[2]); }
  if (id === 'done') for (let i = 0; i < 12; i++) { const a = i / 11 * Math.PI, v = 26 + 9 * (i % 3), x = C + K(a) * v * (1 - Math.exp(-s * 2.2)), y = 20 - S(a) * v * s * 1.7 + 26 * s * s; if (s < 2.2 && y < 47) rect(R(x), R(y), 2, i % 2 ? 2 : 1, ['#ffe08a', RAMP[6], '#5fd99a', '#f2a3cf'][i % 4]); }
  if (id === 'stuck') { const X = C + R(S(t) * 1.5); [[-6, 6, 5, 3.6], [0, 4, 6.4, 4.4], [6.5, 6, 5, 3.4]].forEach(([a, b, c, d]) => shape(ball(X + a, b - 1, c, d, 2, .05), 8, .12)); for (let i = 0; i < 7; i++) { const f = (t * .9 + i * .37) % 1; rect(X - 10 + i * 3.4, 9 + f * 34, 1, 2, '#7fb2ff'); } }
  if (id === 'battery') { const low = S(t * 5) > -.3; rect(2, 24, 10, 17, g[5]); rect(3, 25, 8, 15, g[0]); rect(5, 22, 4, 2, g[4]); rect(2, 24, 1, 17, g[6]); if (low) rect(4, 36, 6, 3, '#f2a33c'); paw(13, 38); }
  if (sleep) for (let i = 0; i < 3; i++) { const f = (t * .3 + i / 3) % 1, k = f > .45, X = R(41 + f * 8 + S(f * 9)), Y = R(24 - f * 20); if (f < .92) art(X, Y, k ? ['####', '..#.', '.#..', '####'] : ['###', '.#.', '###'], { '#': RAMP[f > .8 ? 3 : 6] }); }
  return { tone, solid, kind };
}

// Small sizes get their own drawing, because shading turns to mush there.
const TINY = ['.##......##...', '.#d#....#d#...', '.##########...', '.#d##dd##d#...', '.##########...', '.##o####o##...', '.##o####o##...', '.####pp####.tt', '..#######d...t', '.##########..t', '.###cccc###.tt', '.###cccc###tt.', '.##.####.##...'];
const TINYOF = V => V.ramp === RAMP ? SMALL : { '#': V.ramp[V.points ? 5 : 3], d: V.marks ? V.ramp[2] : V.points ? V.ramp[1] : V.ramp[3], o: V.line, p: '#e07fae', c: V.chest ? V.ramp[7] : V.ramp[V.points ? 6 : 3], t: V.ramp[V.points ? 1 : 4] };
const SMALL = { '#': '#b5a3fb', d: '#7a64d6', o: INK, p: '#e07fae', c: '#efeaff', t: '#8f7ae6' };
const GL = ' .:-=+*#%@', mono = 'ui-monospace,Menlo,Consolas,monospace';
const lum = c => { const n = parseInt(c.length < 5 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };
function draw(b) {
  const V = coat(b.ver || opt.ver), pal = V.ramp;
  const css = b.canvas.clientWidth; if (!css) return; const dpr = Math.min(devicePixelRatio || 1, 2), c = b.ctx;
  if (css < 44) { const SMALL = TINYOF(V); const k = Math.max(1, Math.floor(css * dpr / 14)); b.canvas.width = b.canvas.height = R(css * dpr); const o = R((css * dpr - 14 * k) / 2), shut = b.act === 'asleep' || b.t % 4.3 < .16; TINY.forEach((r, y) => [...r].forEach((q, x) => { if (q === '.') return; c.fillStyle = q === 'o' && shut && y === 5 ? SMALL['#'] : SMALL[q]; c.fillRect(o + x * k, o + (y + (q === 't' && S(b.t * 3) > 0 && y < 9 ? 0 : 0)) * k, k, k); })); return; }
  const k = Math.max(1, Math.ceil(css * dpr / W)), { tone, solid, kind } = frame(b.act, b.t, b.since, b.look, V), dark = !b.canvas.closest('.day'); if (b.canvas.width !== W * k) { b.canvas.width = W * k; b.canvas.height = H * k; } c.clearRect(0, 0, W * k, H * k);
  const look = k < 6 && opt.look === 'characters' ? 'dots' : k < 3 ? 'pixels' : opt.look; if (look === 'characters') { c.font = `700 ${k * 1.45}px ${mono}`; c.textAlign = 'center'; c.textBaseline = 'middle'; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (tone[i] < 0) continue; const X = x * k, Y = y * k;
    if (kind[i] === 9 && !solid[i]) { c.fillStyle = 'rgba(0,0,0,.28)'; if (look === 'pixels') c.fillRect(X, Y, k, k); else { c.beginPath(); c.arc(X + k / 2, Y + k / 2, k * .3, 0, 7); c.fill(); } continue; }
    if (look !== 'pixels' && dark && solid[i] === INK) continue; // on dark, the background is the ink
    const v = clamp(tone[i] + BAYER[(y & 3) * 4 + (x & 3)] * .14 * opt.grain), col = solid[i] || (kind[i] === 8 ? GREY : pal)[Math.min(7, Math.floor(v * 8))]; 
    if (look === 'pixels') { c.fillStyle = col; c.fillRect(X, Y, k, k); }
    else if (look === 'dots') { const l = solid[i] ? .95 : dark ? .42 + .6 * v : 1.02 - .4 * v; c.fillStyle = col; c.beginPath(); c.arc(X + k / 2, Y + k / 2, k * .52 * Math.min(1, l), 0, 7); c.fill(); }
    else { const l = solid[i] ? lum(col) : v, face = col === INK; c.fillStyle = solid[i] ? col : pal === RAMP ? (dark ? RAMP[Math.min(7, Math.floor(v * 6) + 2)] : RAMP[Math.floor(v * 5)]) : col; c.fillText(face ? '@' : GL[clamp(R((dark ? l : 1 - l) * 8) + 1, 1, 9)], X + k / 2, Y + k / 2 + k * .06); } }
}
const NAMES = { idle: ['Idle', 'Nothing is happening'], listening: ['Listening', 'You are typing a question'], thinking: ['Thinking', 'The agent has your question'], answering: ['Answering', 'The agent is writing back'], reading: ['Reading logs', 'It is looking through a run'], tuning: ['Tuning', 'A constant is being changed'], sending: ['Sending code', 'K Load is sending'], connecting: ['Connecting', 'Looking for the robot'], done: ['Done', 'It worked'], stuck: ['Stuck', 'It failed, or the robot is gone'], battery: ['Battery low', 'The robot battery is running down'], asleep: ['Asleep', 'The robot is off, or you are away'] };
const live = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)'); let mouse = null, last = 0, on = false; addEventListener('pointermove', e => { mouse = [e.clientX, e.clientY]; }, { passive: true });
const see = new IntersectionObserver(es => es.forEach(e => { if (e.target._b) e.target._b.seen = e.isIntersecting; }));
function show(canvas, act = 'idle') { const b = { canvas, act, ctx: canvas.getContext('2d'), t: calm.matches ? 1.9 : Math.random() * 3 + .3, since: 0, seen: true, look: [0, 0], set(a) { b.act = a; b.since = calm.matches ? .9 : 0; draw(b); }, poke() { const a = b.act; b.set('done'); clearTimeout(b.w); b.w = setTimeout(() => b.act === 'done' && b.set(a === 'done' ? 'idle' : a), 1700); }, remove() { live.delete(b); see.unobserve(canvas); } }; if (calm.matches) b.since = .9; canvas._b = b; live.add(b); see.observe(canvas); draw(b); if (!on) { on = true; requestAnimationFrame(loop); } return b; }
function loop(now) { if (now - last > 80) { const dt = Math.min(.2, (now - last) / 1000); last = now; if (!document.hidden && !calm.matches) for (const b of live) if (b.seen) { b.t += dt; b.since += dt; if (mouse) { const r = b.canvas.getBoundingClientRect(), x = mouse[0] - r.left - r.width / 2, y = mouse[1] - r.top - r.height / 2; b.look = [clamp(x / 160, -1, 1), clamp(y / 200, -1, 1)]; } draw(b); } } requestAnimationFrame(loop); }
return { show, draw, opt, NAMES, live, VERS, redraw: () => live.forEach(draw) };
})();
