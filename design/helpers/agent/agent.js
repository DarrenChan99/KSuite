/* The K Suite agent: a flat pixel guy on a 24 x 24 grid. One color, two eyes, two arms and four legs. It only ever moves by whole pixels.
   Agent.show(canvas, 'thinking') -> { set(action), fx(moment), poke(), remove() }. No library. */
const Agent = (() => {
const N = 24, S = Math.sin, R = Math.round, F = Math.floor, INK = '#17141f', PAPER = '#efeaff', GREY = '#8a8697', DIM = '#55515f';
const COLORS = { Lavender: '#b8a6ff', Violet: '#8f74f2', Blue: '#86b6ff', Mint: '#7fd8b0', Pink: '#f09fcb', White: '#e9e6f2' }, opt = { color: 'Lavender' };
const NAMES = { idle: ['Idle', 'Nothing is happening'], listening: ['Listening', 'You are typing a question'], thinking: ['Thinking', 'The agent has your question'], answering: ['Answering', 'The agent is writing back'], reading: ['Reading logs', 'It is looking through a run'], tuning: ['Tuning', 'A constant is being changed'], sending: ['Sending code', 'K Load is sending'], connecting: ['Connecting', 'Looking for the robot'], asking: ['Your turn', 'It suggested a change and waits for you'], done: ['Done', 'It worked'], stuck: ['Stuck', 'It failed, or the robot is gone'], battery: ['Battery low', 'The robot battery is running down'], asleep: ['Asleep', 'The robot is off, or you are away'] };
const MOMENTS = { applied: ['Change applied', 'done', 'The robot said yes to a change'], sent: ['Copied', 'sent', 'The run was copied for an agent'], joined: ['Agent joined', 'idle', 'An agent connected, or picked up again'], lost: ['Robot lost', 'stuck', 'The robot stopped answering'] };

// Row 20 is the edge it stands on, such as the top of the ask box. Nothing is drawn below it, or above row 6, where the chat's text can be.
// The body is 8 wide and 6 tall on four legs, 8 tall in all, with arms 2 long. Only the eyes use thirds of a pixel.
const TOP = 6, FLOOR = 20, TURN = .2, REST = { x: 0, y: 0, h: 6, low: 0, arms: [2, 2], lift: [0, 0, 0, 0], eyes: 'open', ex: 0, ey: 0, sway: 0, over: false };
/** Key poses: at(s, 0, a, .5, b) is a until .5 s, then b. */
const at = (s, ...k) => { let i = 0; while (i + 2 < k.length && k[i + 2] <= s) i += 2; return k[i + 1]; };

// Draws action `id`, `s` seconds after it began, and returns the pose. px(x, y, w, h, color) paints the body, prop() paints what it holds.
// bend(pose) may change the pose first, which is how one action turns into the next.
function frame(id, s, C, look, px, prop = px, bend = p => p) {
  const beat = n => F(s * n) % 2, blink = s % 3.7 > 3.57, T = 1 / 3, gaze = R(look[0]); let pose = REST;
  const eye = (X, Y, how) => {
    if (how === 'happy') { px(X, Y + T, T, T, INK); px(X + T, Y, T, T, INK); px(X + 2 * T, Y + T, T, T, INK); }
    else if (how === 'cross') for (const [a, b] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) px(X + a * T, Y + b * T, T, T, INK);
    else if (how === 'shut' || (how === 'open' && blink)) px(X, Y + T, 1, T, INK);
    else if (how === 'half') px(X, Y + T, 1, 2 * T, INK);
    else px(X, Y, 1, how === 'wide' ? 2 : 1, INK); };
  // x, y move it, low sinks it onto its legs, h stretches it, arms are rows for left and right (null hides one), lift raises legs, sway swings its legs, over puts it on its back
  const guy = p => { const { x, y, h, low, arms, lift, eyes, ex, ey, sway, over } = pose = bend({ ...REST, ...p });
    const base = 18 + y + low, top = base - h, L = 8 + x, e = ex * 2 * T, f = (over ? h - 2 : 1) + ey * 2 * T; px(L, top, 8, h, C);
    [0, 2, 5, 7].forEach((c, i) => { const n = 2 - (over ? 0 : low) - lift[i]; if (n > 0) px(L + c + sway, over ? top - n : base, 1, n, C); });
    arms.forEach((a, i) => a !== null && px(i ? L + 8 : L - 2, top + a, 2, 2, C));
    eye(L + 1 + e, top + f, eyes); eye(L + 6 + e, top + f, eyes); };
  const step = n => { const w = beat(n); return [w, 1 - w, w, 1 - w]; }, box = (x, y) => { for (const [a, w, h, c] of [[0, 8, 5, '#c08a5c'], [0, 8, 1, '#dcab7c'], [3, 2, 5, PAPER]]) if (x + a < N) prop(x + a, y, Math.min(w, N - x - a), h, c); }, A = {
    // Breathes, and the arms follow a moment after the body. Now and then it glances aside, waves or stretches.
    idle() { const c = s % 14, b = s % 2.8, rest = b < .14 ? { arms: [3, 3] } : b < 1.9 ? {} : b < 2.04 ? { low: 1, arms: [1, 1] } : { low: 1 }, p = at(c, 0, rest, 4, { eyes: 'shut' }, 4.1, { ...rest, ex: 1 }, 5.3, { eyes: 'shut' }, 5.4, rest,
        7, { low: 1, arms: [2, 3] }, 7.14, { arms: [2, 0], eyes: 'happy' }, 7.28, { arms: [2, -1], eyes: 'happy' }, 7.42, { arms: [2, 0], eyes: 'happy' }, 7.56, { arms: [2, -1], eyes: 'happy' }, 7.7, { arms: [2, 0], eyes: 'happy' }, 7.84, { arms: [2, -1], eyes: 'happy' }, 8.1, { arms: [2, 1], eyes: 'happy' }, 8.2, { arms: [2, 3] }, 8.34, rest,
        11, { low: 1, arms: [3, 3], eyes: 'shut' }, 11.14, { low: 2, h: 5, arms: [3, 3], eyes: 'shut' }, 11.4, { h: 7, arms: [0, 0], eyes: 'shut' }, 11.5, { h: 7, arms: [-1, -1], eyes: 'shut' }, 12, { arms: [1, 1], eyes: 'shut' }, 12.1, { low: 1, arms: [3, 3] }, 12.3, rest); guy(gaze ? { ...p, ex: gaze } : p); },
    listening() { guy({ arms: [2, 0], ex: 1, eyes: 'wide' }); prop(19, 12, 1, 2, PAPER); if (!beat(3)) prop(21, 11, 1, 4, PAPER); },
    // Looks up, scratches its head, then waits with a tapping foot. The other side next.
    thinking() { const c = s % 2.8, side = F(s / 2.8) % 2, arm = at(c, 0, 2, .14, 0, .28, -1, .42, 0, .56, -1, .7, 0, 1.5, 0), lift = [0, 0, 0, 0]; if (c > 1.5 && c < 2.4) lift[side ? 3 : 0] = F((c - 1.5) * 6) % 2;
      guy({ low: c < .14 || c > 2.66 ? 1 : 0, arms: side ? [arm, 2] : [2, arm], ex: side ? -1 : 1, ey: -1, eyes: c < .1 ? 'shut' : 'open', lift }); const k = F(s * 2.5) % 5; for (let i = 0; i < 3; i++) prop(8 + i * 3, k === i ? 7 : 8, 2, 2, k >= i ? PAPER : DIM); },
    answering() { const k = beat(9); guy({ low: beat(4.5), arms: [null, null], lift: [2, 2, 2, 2], ex: F(s * 2) % 3 - 1 }); prop(8, 15, 8, 4, DIM); prop(8, 15, 8, 1, GREY); prop(11, 16, 2, 2, C); prop(5, 19, 14, 1, GREY); prop(6, 17 - k, 2, 2, C); prop(16, 16 + k, 2, 2, C); },
    // A finger goes down the page and the eyes run along each line. Then it flicks to the next lines.
    reading() { const c = s % 2.5, r = Math.min(2, F(c / .74)), flick = c > 2.22, o = F(s / 2.5) * 3; guy({ x: -5, low: flick ? 0 : r === 2 ? 1 : 0, arms: [flick ? 1 : 2, null], ex: flick ? 1 : Math.min(2, F(c % .74 / .22)) - 1, ey: flick ? -1 : r - 1, eyes: flick && c < 2.32 ? 'shut' : 'open' });
      prop(13, 9, 9, 11, PAPER); for (let i = 0; i < 5; i++) prop(15, 10 + i * 2, [6, 4, 6, 3, 5, 6, 2][(i + o + (flick ? 1 : 0)) % 7], 1, !flick && i === r + 1 ? '#7a5fe0' : '#a79fc4'); prop(11, flick ? at(c, 0, 14, 2.36, 12) : 12 + r * 2, 3, 2, C); },
    tuning() { const x = R(5 * S(s * 1.5)), v = Math.cos(s * 1.5), go = Math.abs(v) > .3; for (let i = 0; i < 12; i++) prop(i * 2, 19, 1, 1, i * 2 < 12 + x ? C : DIM); guy({ x, y: -2, lift: go ? step(8) : REST.lift, ex: v > .3 ? 1 : v < -.3 ? -1 : 0 }); prop(8 + x, 18, 8, 2, PAPER); },
    sending() { const w = beat(8); guy({ y: -w, lift: step(8), arms: [-1, -1], ex: 1 }); box(8, 7 - w); },
    // Holds the box, winds up and throws it off to the right. Then a wave after it.
    sent() { const f = (s - .54) / .42; guy(at(s, 0, { low: 1, arms: [-1, -1], ex: 1 }, .34, { low: 2, x: -1, arms: [-1, -1], ex: 1 }, .54, { h: 7, x: 1, arms: [0, -1], ex: 1, eyes: 'wide' }, .68, { x: 1, arms: [1, 0], ex: 1 }, .96, { low: 1, arms: [3, 3], ex: 1 }, 1.1, { arms: [2, 0], ex: 1, eyes: 'happy' }, 1.24, { arms: [2, -1], ex: 1, eyes: 'happy' }, 1.38, { arms: [2, 0], ex: 1, eyes: 'happy' }, 1.52, { arms: [2, -1], ex: 1, eyes: 'happy' }, 1.8, { arms: [2, 3], ex: 1 }, 1.94, {}));
      if (f < 0) { const d = s < .34 ? 0 : 1; box(8 - d, 7 + d); } else if (f < 1) box(R(9 + 15 * f), R(6 + 6 * f * f)); },
    // Pushes the plug in and waits on an amber light. It never turns green here, because nothing has answered yet.
    connecting() { const c = s % 2.4, x = at(c, 0, -2, .2, -1, .45, 0, 1.9, -1, 2.1, -2), push = c > .45 && c < .6, wait = c > .45 && c < 1.9; guy({ x: x - 4 + (push ? 1 : 0), ex: 1, low: push ? 1 : 0, eyes: wait && c > 1.75 ? 'shut' : 'open', lift: wait ? REST.lift : step(8) }); prop(14 + x, 13, 2, 4, PAPER); if (!wait) { prop(16 + x, 13, 1, 1, '#ffd166'); prop(16 + x, 16, 1, 1, '#ffd166'); } prop(17, 11, 4, 9, GREY); prop(19, 12, 1, 1, wait && F((c - .45) * 4) % 2 ? '#ffd166' : DIM); if (!wait) { prop(17, 13, 1, 1, INK); prop(17, 16, 1, 1, INK); } },
    // Crouch, stretch, tuck, land, a smaller hop, then both arms up.
    done() { const J = { eyes: 'happy' }; guy(at(s, 0, { ...J, low: 1, arms: [3, 3] }, .07, { ...J, low: 2, h: 5, arms: [3, 3] }, .2, { ...J, y: -2, h: 7, arms: [1, 1] }, .27, { ...J, y: -4, arms: [-1, -1], lift: [1, 0, 0, 1] }, .34, { ...J, y: -4, arms: [-1, -1], lift: [1, 1, 1, 1] }, .48, { ...J, y: -2, arms: [-1, -1] }, .55, { ...J, low: 2, h: 5, arms: [-1, -1] }, .66, { ...J, low: 1, arms: [2, 2] }, .73, { ...J, y: -2, arms: [0, 0] }, .87, { ...J, low: 1, arms: [-1, -1] }, .96, { ...J, arms: [-1, -1] }, 1.3, { ...J, arms: [-1, 1] }, 1.5, { ...J, arms: [1, -1] }, 1.7, { ...J, arms: [-1, 1] }, 1.9, { ...J, low: 1, arms: [3, 3] }, 2.04, J)); },
    // Startled, over it goes, one bounce, and then it lies there. Every few seconds it tries to rock itself up.
    stuck() { const c = s % 5, O = { over: true, low: 2, eyes: 'cross' }; guy(s < .6 ? at(s, 0, { low: 1, eyes: 'wide', arms: [3, 3] }, .1, { y: -2, h: 7, eyes: 'wide', arms: [-1, -1] }, .24, { y: -1, eyes: 'wide', arms: [-1, -1], lift: [1, 1, 0, 0] }, .32, { ...O, h: 5, arms: [1, 1] }, .4, { ...O, y: -1, arms: [0, 0] }, .5, O)
        : at(c, 0, O, 2, { ...O, lift: [0, 1, 0, 1] }, 2.15, { ...O, lift: [1, 0, 1, 0] }, 2.3, O, 3.6, { ...O, x: -1, arms: [3, 2] }, 3.75, { ...O, x: 1, arms: [2, 3], eyes: 'shut' }, 3.95, { ...O, x: -1, arms: [3, 2], eyes: 'shut' }, 4.15, O));
      if (s > .75) { const y = s < .85 ? 1 : 0; prop(20, 11 - y, 1, 5, '#ff8f6b'); prop(20, 18 - y, 1, 2, '#ff8f6b'); } },
    // The sign is heavy, so its knees are bent. It shifts its grip now and then, and the sign follows a moment later.
    asking() { const c = s % 3.4, d = c > 2.6 && c < 2.95, y = c > 2.67 && c < 3.02 ? 7 : 6; prop(6, y, 12, 7, PAPER); prop(6, y + 6, 12, 1, '#a79fc4'); for (const [a, b, n] of [[10, 0, 3], [13, 1, 1], [11, 2, 2], [11, 4, 1]]) prop(a, y + 1 + b, n, 1, INK);
      guy({ low: d ? 2 : 1, arms: [-1, -1], ex: gaze, eyes: d ? 'shut' : c > 2.95 || c < .5 ? 'happy' : 'open' }); },
    battery() { const n = s % 3 > 2.2; guy({ low: n ? 2 : 1, arms: [3, 3], eyes: n ? 'shut' : 'half' }); prop(8, 6, 7, 4, GREY); prop(15, 7, 1, 2, GREY); prop(9, 7, 5, 2, INK); if (beat(2.4)) prop(9, 7, 2, 2, '#f2a33c'); },
    asleep() { const b = beat(.6); guy({ low: 2, h: b ? 5 : 6, arms: b ? [3, 3] : [4, 4], eyes: 'shut' }); { const f = s * .3 % 1, x = 17 + R(f * 3), y = R(12 - f * 6); prop(x, y, 3, 1, PAPER); prop(x + 1, y + 1, 1, 1, PAPER); prop(x, y + 2, 3, 1, PAPER); } },
    walking() { const w = beat(7); guy({ y: w ? 0 : -1, lift: step(7), arms: [w ? 1 : 2, w ? 2 : 1], ex: 1 }); },
    // Play: poked, picked up and thrown. look[1] swings the legs and look[2] counts quarter turns in the air.
    poked() { guy(at(s, 0, { low: 2, h: 5, arms: [3, 3], eyes: 'wide' }, .2, { y: -2, h: 7, arms: [-1, -1], eyes: 'wide' }, .34, { y: -1, arms: [0, 0], eyes: 'wide' }, .42, { low: 1, arms: [3, 3], eyes: 'happy' }, .54, { eyes: 'happy' })); },
    held() { const k = beat(5); guy({ h: 7, y: -1, arms: [-1, -1], eyes: 'wide', sway: look[1], lift: look[1] ? [0, 0, 0, 0] : [k, 1 - k, k, 1 - k] }); },
    flying() { const q = ((look[2] % 4) + 4) % 4; guy({ y: q === 2 ? 0 : -1, arms: [[-1, -1], [0, 3], [3, 3], [3, 0]][q], eyes: 'wide', sway: q === 1 ? 1 : q === 3 ? -1 : 0, over: q === 2 }); },
    landed() { guy(at(s, 0, { low: 2, h: 5, arms: [0, 0], eyes: 'shut' }, .24, { low: 2, h: 5, arms: [3, 3], eyes: 'shut' }, .34, { low: 1, arms: [3, 3] }, .44, {})); },
    dizzy() { const w = at(s % .8, 0, 0, .2, 1, .4, 0, .6, -1); guy({ low: 2, x: w, arms: [3, 3], eyes: 'cross' }); const q = F(s * 7) % 6; for (const i of [0, 3]) { const [a, b] = [[0, 0], [3, -1], [7, -1], [10, 0], [7, 1], [3, 1]][(q + i) % 6]; prop(7 + a, 10 + b, 1, 1, '#ffd166'); } },
  }; A[id](); return pose;
}

// One short moment on top of an action. Each lasts under a second and stays inside the canvas.
const FX = {
  /** The robot confirmed a change: a burst that starts as he leaves the ground. */
  applied: [.85, (s, C, px) => { const d = s - .24; if (d > 0) for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * 2 * Math.PI, r = 6 + (i % 2 ? 6 : 4) * (1 - Math.exp(-7 * d)), n = d < .16 ? 2 : 1; px(R(12 + Math.cos(a) * r - n / 2), R(12 + S(a) * r * .65 + 9 * d * d), n, n, ['#5fd99a', PAPER, C][i % 3]); } }],
  /** An agent is listening now: two glints beside his head. */
  joined: [.7, (s, C, px) => { for (const [x, y, from] of [[3, 9, 0], [20, 8, .18]]) { const d = s - from, n = at(d, 0, 0, .1, 1, .2, 2, .32, 3); if (d < 0 || d > .46) continue; if (n < 3) px(x, y, 1, 1, PAPER); for (let r = n === 3 ? 2 : 1; r <= n && r < 3; r++) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) px(x + a, y + b, 1, 1, n === 3 ? C : PAPER); } }],
  /** The robot stopped answering: his cable snaps and both ends spring apart. */
  lost: [.7, (s, C, px) => { const d = s - .1; if (d < 0) return px(17, 17, 7, 1, GREY); const r = Math.min(3, R(d * 12)); px(17, Math.min(19, 17 + R(d * 9)), Math.max(1, 3 - r), 1, GREY); px(21 + r, 17 - Math.min(2, r), 3 - r, 1, GREY); if (d < .24) for (const [x, y] of d < .12 ? [[20, 17], [20, 16], [19, 17], [21, 17]] : [[20, 14], [18, 15], [22, 15], [20, 19]]) px(x, y, 1, 1, '#ffd166'); }],
  /** Poked: four ticks around his head. */
  boop: [.32, (s, C, px) => { const n = s < .12 ? 0 : 1; for (const [x, y, a] of [[5, 11, -1], [8, 9, -1], [15, 9, 1], [18, 11, 1]]) px(x + a * n, y - n, 1, 1, PAPER); }],
  /** Hit the floor: dust goes both ways. */
  thud: [.36, (s, C, px) => { const d = R(6 * (1 - Math.exp(-9 * s))), y = s > .1 && s < .26 ? 1 : 0; for (const e of [-1, 1]) { const X = e < 0 ? 6 : 17; px(X + e * d, 19 - y, 1, 1, GREY); px(X + e * R(d * .6), 19, s < .16 ? 2 : 1, 1, DIM); } }],
};

const lerp = (a, b, e) => R(a + (b - a) * e), calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Between two poses: a small dip, a blink that hides the change of face, and the body travels in whole pixels. */
function turn(a, b, k) { const e = k * k * (3 - 2 * k), late = k > .5, y = lerp(a.y, b.y, e);
  return { x: lerp(a.x, b.x, e), y, h: lerp(a.h, b.h, e), low: Math.min(2, lerp(a.low, b.low, e) + (k > .25 && k < .7 && y === 0 ? 1 : 0)), arms: b.arms.map((v, i) => v === null && late ? null : lerp(a.arms[i] ?? 2, v ?? 2, e)), lift: b.lift.map((v, i) => lerp(a.lift[i], v, e)), eyes: k > .25 && k < .7 ? 'shut' : (late ? b : a).eyes, ex: (late ? b : a).ex, ey: (late ? b : a).ey, sway: b.sway, over: (late ? b : a).over }; }

/** Everything on the grid at one moment, as a list of blocks. was: the action before this one. fx: [name, seconds since it began]. */
function scene(id, s, C, look, was, fx) {
  const out = [], px = (...r) => { out.push(r); }, k = was ? s / TURN : 1; let pose;
  // Things it holds sink into the floor, and the next ones rise from it.
  const wipe = from => (x, y, w, h, c) => { const top = Math.max(y, R(from)); if (top < y + h) px(x, top, w, y + h - top, c); };
  if (k < .5) frame(was.id, was.s, C, look, () => {}, wipe(TOP + 28 * k));
  if (k < 1) pose = frame(id, s, C, look, px, wipe(FLOOR - 28 * (k - .5)), p => turn(was.pose, p, k)); else pose = frame(id, s, C, look, px);
  const [long, paint] = fx && FX[fx[0]] || [0]; if (fx && fx[1] < long) paint(fx[1], C, (x, y, w, h, c) => { if (x >= 0 && x + w <= N && y >= TOP && y + h <= FLOOR) px(x, y, w, h, c); });
  return { out, pose, key: out.join(), busy: k < 1 || !!fx && fx[1] < long };
}

/** Plays it on a canvas. It paints only when a block changes, and sleeps until the next change. Nothing runs while it can't be seen.
    color() gives its color. fit() gives [canvas size, block size, offset] in real pixels, or null when there is no room. */
function play(canvas, color, fit, act = 'idle') {
  const g = canvas.getContext('2d'), now = () => performance.now(), look = [0, 0, 0], SLOW = 70, QUICK = 34; let born = now(), was = null, fx = null, last = null, timer = 0, seen = true, shown = '', heard = 0;
  const make = (t, hue) => calm.matches ? scene(me.act === 'sent' ? 'sending' : me.act, 1, hue, [0, 0, 0]) : scene(me.act, (t - born) / 1000, hue, look, was, fx && [fx[0], (t - fx[1]) / 1000]);
  const me = { canvas, look, act, flip: false, awake: () => seen && !document.hidden && !calm.matches, paints: 0, draw(force) {
    clearTimeout(timer); if (!seen || document.hidden) return;
    const t = now(), hue = color(), d = last = make(t, hue), size = d.key === shown && !force ? null : fit();
    if (size) { const [n, k, o] = size; shown = d.key; me.paints++; if (canvas.width !== n) canvas.width = canvas.height = n; g.clearRect(0, 0, n, n);
      for (const [x, y, w, h, c] of d.out) { const l = R((me.flip ? N - x - w : x) * k), u = R(y * k); g.fillStyle = c; g.fillRect(o + l, o + u, Math.max(1, R((me.flip ? N - x : x + w) * k) - l), Math.max(1, R((y + h) * k) - u)); } }
    if (calm.matches) return;
    const each = d.busy ? QUICK : SLOW; let i = 1; while (i < 14 && make(t + i * each, hue).key === d.key) i++;
    timer = setTimeout(me.draw, i * each); },
    set(a) { if (a === me.act && a !== 'done' && a !== 'poked') return; const t = now(); if (last) was = { id: me.act, s: (t - born) / 1000, pose: last.pose }; me.act = a; born = t; me.draw(); },
    /** Shows a moment. A new one takes the place of the last. */
    fx(name) { if (calm.matches) return; fx = [name, now()]; me.draw(); },
    stop() { clearTimeout(timer); see.disconnect(); removeEventListener('pointermove', watch); document.removeEventListener('visibilitychange', wake); calm.removeEventListener('change', wake); } };
  // The eyes go to the pointer.
  const watch = e => { if (!seen || calm.matches || e.timeStamp - heard < 120) return; heard = e.timeStamp; const r = canvas.getBoundingClientRect(), d = e.clientX - r.left - r.width / 2, to = Math.abs(d) < Math.max(40, r.width / 5) ? 0 : Math.sign(d) * (me.flip ? -1 : 1); if (to !== look[0]) { look[0] = to; me.draw(); } };
  const wake = () => me.draw(), see = new IntersectionObserver(l => { const was = seen; seen = l.at(-1).isIntersecting; if (!seen) clearTimeout(timer); else if (!was) me.draw(); });
  addEventListener('pointermove', watch, { passive: true }); document.addEventListener('visibilitychange', wake); calm.addEventListener('change', wake); see.observe(canvas); me.draw(); return me;
}
/** Lets him walk about, and be poked, picked up and thrown. Only for fun: what he really has to show always comes first, back at his own spot.
    room() says how far he may go from there: { left, right, up } in CSS pixels. b is one block. */
function loose(me, room, b = 3) {
  const c = me.canvas, G = 2600, clamp = (v, a, z) => Math.max(a, Math.min(z, v)); let x = 0, y = 0, vx = 0, vy = 0, spin = 0, hit = 0, mode = 'still', want = me.act, moment = '', goal = 0, pace = 0, frameId = 0, before = 0, timer = 0, lim = room(), grip = null, trail = [], pokes = 0, poked = 0;
  const put = () => { const q = mode === 'walk' ? b : 1; c.style.transform = x || y ? `translate(${R(x / q) * q}px, ${R(y / q) * q}px)` : ''; };
  const run = () => { cancelAnimationFrame(frameId); before = performance.now(); frameId = requestAnimationFrame(tick); };
  const face = left => { me.flip = left; }, later = (f, ms) => { clearTimeout(timer); timer = setTimeout(f, ms); };
  const walk = (to, speed) => { goal = to; pace = speed; mode = 'walk'; clearTimeout(timer); face(to < x); me.set('walking'); run(); };
  /** Standing again. Anything real to show sends him home first, in about a third of a second. */
  const stand = () => { mode = 'still'; clearTimeout(timer); if (x && want !== 'idle') { lim = room(); return walk(0, Math.max(90, Math.abs(x) / .35)); }
    face(false); put(); me.set(want); if (moment) me.fx(moment); moment = ''; if (want === 'idle') later(wander, 6000 + Math.random() * 9000); };
  const wander = () => { if (!me.awake()) return later(wander, 8000); lim = room(); const far = [lim.left, 0, lim.left + Math.random() * -lim.left].filter(g => Math.abs(g - x) > 45), g = far[F(Math.random() * far.length)]; if (g == null) return later(wander, 15000); walk(R(clamp(g, x - 170, x + 170) / b) * b, 48); };
  const tick = t => { const dt = Math.min(.032, Math.max(0, (t - before) / 1000)); before = t;
    if (mode === 'walk') { const d = goal - x, go = pace * dt; if (Math.abs(d) <= go) { x = goal; return stand(); } x += Math.sign(d) * go; }
    else if (mode === 'held') { const e = 1 - Math.exp(-24 * dt), dx = (grip.tx - x) * e; x += dx; y += (grip.ty - y) * e; const v = dt ? dx / dt : 0, sway = Math.abs(v) < 60 ? 0 : -Math.sign(v); if (sway !== me.look[1]) { me.look[1] = sway; me.draw(); } }
    else if (mode === 'fly') { vy += G * dt; x += vx * dt; y += vy * dt; spin += vx * dt / 38;
      if (x < lim.left || x > lim.right) { x = clamp(x, lim.left, lim.right); vx *= -.6; } if (y < -lim.up) { y = -lim.up; vy = Math.abs(vy) * .5; }
      if (y >= 0) { y = 0; hit = Math.max(hit, vy); if (vy > 260) { vy *= -.45; vx *= .7; me.fx('thud'); } else { me.look[2] = 0; mode = 'sit'; put(); const hard = hit > 1150; me.set(hard ? 'dizzy' : 'landed'); return later(stand, hard ? 1300 : 520); } }
      const q = F(spin + .5); if (q !== me.look[2]) { me.look[2] = q; me.draw(); } }
    else return; put(); frameId = requestAnimationFrame(tick); };
  const lift = () => { if (!grip || grip.up) return; grip.up = true; clearTimeout(timer); lim = room(); mode = 'held'; face(false); c.style.cursor = 'grabbing'; aim(); me.set('held'); run(); };
  const aim = () => { grip.tx = clamp(grip.x + grip.mx, lim.left, lim.right); grip.ty = clamp(grip.y + grip.my - 6, -lim.up, 0); };
  const down = e => { if (e.button || calm.matches || Math.abs(e.clientX - c.getBoundingClientRect().left - 12 * b) > 10 * b) return; c.setPointerCapture(e.pointerId); cancelAnimationFrame(frameId); clearTimeout(timer);
    grip = { id: e.pointerId, x, y, px: e.clientX, py: e.clientY, mx: 0, my: 0, up: false }; trail = [[e.timeStamp, e.clientX, e.clientY]]; if (mode === 'fly') lift(); else { mode = 'press'; timer = setTimeout(lift, 180); } };
  const move = e => { if (!grip || e.pointerId !== grip.id) return; grip.mx = e.clientX - grip.px; grip.my = e.clientY - grip.py; trail.push([e.timeStamp, e.clientX, e.clientY]); while (trail.length > 2 && e.timeStamp - trail[0][0] > 90) trail.shift(); if (!grip.up && Math.hypot(grip.mx, grip.my) > 5) lift(); if (grip.up) aim(); };
  const up = e => { if (!grip || e.pointerId !== grip.id) return; const was = grip; grip = null; clearTimeout(timer); c.style.cursor = '';
    if (!was.up) { // A click. Someone lying down or asleep only gets the ticks: getting up would say something that isn't so.
      const t = performance.now(); pokes = t - poked < 900 ? pokes + 1 : 1; poked = t; mode = 'sit'; me.fx('boop'); if (want === 'stuck' || want === 'asleep') return stand(); const dizzy = pokes >= 5; if (dizzy) pokes = 0; me.set(dizzy ? 'dizzy' : 'poked'); return later(stand, dizzy ? 1500 : 760); }
    const [t0, x0, y0] = trail[0], [t1, x1, y1] = trail.at(-1), dt = (t1 - t0) / 1000, fresh = e.timeStamp - t1 < 80 && dt > .008; vx = fresh ? clamp((x1 - x0) / dt, -1500, 1500) : 0; vy = fresh ? clamp((y1 - y0) / dt, -1500, 1500) : 0; spin = hit = 0; me.look[1] = me.look[2] = 0; mode = 'fly'; me.set('flying'); run(); };
  const stay = e => e.preventDefault(); // Your cursor stays in the ask box.
  const on = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, mousedown: stay }; for (const k in on) c.addEventListener(k, on[k]);
  // A narrower panel never leaves him outside it.
  const size = new ResizeObserver(() => { if (x && mode === 'still') { x = clamp(x, Math.min(0, room().left), 0); put(); } }); if (c.offsetParent) size.observe(c.offsetParent); if (want === 'idle') stand();
  return { get act() { return want; }, get mode() { return mode; }, get at() { return [x, y]; }, awake: me.awake, draw: me.draw, walk: to => { lim = room(); walk(clamp(to, lim.left, lim.right), 48); },
    set(a) { if (a === want && a !== 'done') return; want = a; if (mode === 'still' || mode === 'walk') { if (mode === 'walk') cancelAnimationFrame(frameId); stand(); } },
    /** Waits a moment, so it starts together with the action that comes with it. */
    fx(name) { moment = name; if (mode === 'still') later(() => moment && stand(), 60); },
    stop() { cancelAnimationFrame(frameId); clearTimeout(timer); size.disconnect(); for (const k in on) c.removeEventListener(k, on[k]); me.stop(); } };
}
const live = new Set();
function show(canvas, act = 'idle', color) {
  const fit = () => { const css = canvas.clientWidth; if (!css) return null; const n = R(css * Math.min(devicePixelRatio || 1, 2)), k = Math.max(1, F(n / N)); return [n, k, F((n - k * N) / 2)]; }, b = play(canvas, () => COLORS[color || opt.color], fit, act); let w = 0;
  b.poke = () => { const a = b.act === 'done' ? 'idle' : b.act; b.set('done'); clearTimeout(w); w = setTimeout(() => b.act === 'done' && b.set(a), 1700); };
  b.remove = () => { live.delete(b); b.stop(); }; canvas._b = b; live.add(b); return b; }
return { show, scene, loose, draw: b => b.draw(true), opt, NAMES, MOMENTS, COLORS, FX, live, redraw: () => live.forEach(b => b.draw(true)) };
})();
