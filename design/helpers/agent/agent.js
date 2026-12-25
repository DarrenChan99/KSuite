/* The K Suite agent: a flat pixel guy on a 24 x 24 grid. One color, two eyes, two arms and four legs. It only ever moves by whole pixels.
   Agent.show(canvas, 'thinking') -> { set(action), poke(), remove() }. No library. */
const Agent = (() => {
const N = 24, S = Math.sin, R = Math.round, F = Math.floor, INK = '#17141f', PAPER = '#efeaff', GREY = '#8a8697', DIM = '#55515f';
const COLORS = { Lavender: '#b8a6ff', Violet: '#8f74f2', Blue: '#86b6ff', Mint: '#7fd8b0', Pink: '#f09fcb', White: '#e9e6f2' }, opt = { color: 'Lavender' };
const NAMES = { idle: ['Idle', 'Nothing is happening'], listening: ['Listening', 'You are typing a question'], thinking: ['Thinking', 'The agent has your question'], answering: ['Answering', 'The agent is writing back'], reading: ['Reading logs', 'It is looking through a run'], tuning: ['Tuning', 'A constant is being changed'], sending: ['Sending code', 'K Load is sending'], connecting: ['Connecting', 'Looking for the robot'], done: ['Done', 'It worked'], stuck: ['Stuck', 'It failed, or the robot is gone'], battery: ['Battery low', 'The robot battery is running down'], asleep: ['Asleep', 'The robot is off, or you are away'] };

// Row 20 is the edge it stands on, such as the top of the ask box. Nothing is drawn below it.
// The body is 8 wide and 6 tall on four legs, 8 tall in all, with arms 2 long. Only the eyes use thirds of a pixel.
// t runs all the time, s counts from the start of the action. px(x, y, w, h, color) paints a block.
function frame(id, t, s, C, look, px) {
  const beat = n => F(t * n) % 2, blink = t % 3.7 < .13, T = 1 / 3;
  const eye = (X, Y, how) => {
    if (how === 'happy') { px(X, Y + T, T, T, INK); px(X + T, Y, T, T, INK); px(X + 2 * T, Y + T, T, T, INK); }
    else if (how === 'cross') for (const [a, b] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) px(X + a * T, Y + b * T, T, T, INK);
    else if (how === 'shut' || (how === 'open' && blink)) px(X, Y + T, 1, T, INK);
    else if (how === 'half') px(X, Y + T, 1, 2 * T, INK);
    else px(X, Y, 1, how === 'wide' ? 2 : 1, INK); };
  // x, y move it, low sinks it onto its legs, arms are rows for left and right (null hides one), lift raises legs
  const guy = ({ x = 0, y = 0, h = 6, low = 0, arms = [2, 2], lift = [0, 0, 0, 0], eyes = 'open', ex = 0 }) => {
    const base = 18 + y + low, top = base - h, L = 8 + x; px(L, top, 8, h, C);
    [0, 2, 5, 7].forEach((c, i) => { const n = 2 - low - lift[i]; if (n > 0) px(L + c, base, 1, n, C); });
    arms.forEach((a, i) => a !== null && px(i ? L + 8 : L - 2, top + a, 2, 2, C));
    const e = ex * 2 * T; eye(L + 1 + e, top + 1, eyes); eye(L + 6 + e, top + 1, eyes); };
  const step = n => { const w = beat(n); return [w, 1 - w, w, 1 - w]; }, A = {
    idle() { const c = t % 9, wave = c > 5 && c < 6.4, tap = c > 7 && c < 8.4; guy({ low: !wave && !tap && t * .8 % 1 > .7 ? 1 : 0, arms: [2, wave ? -beat(7) : 2], lift: [0, 0, 0, tap ? beat(5) : 0], ex: R(look[0]) || (c > 2.4 && c < 3.4 ? 1 : c > 3.4 && c < 4.2 ? -1 : 0), eyes: wave ? 'happy' : 'open' }); },
    listening() { guy({ arms: [2, 0], ex: 1, eyes: 'wide' }); px(19, 12, 1, 2, PAPER); if (!beat(3)) px(21, 11, 1, 4, PAPER); },
    thinking() { const k = F(t * 3) % 4; guy({ ex: F(t * .7) % 2 ? 1 : -1, lift: [0, 0, 0, F(t / 2) % 2 ? beat(4) : 0] }); for (let i = 0; i < 3; i++) px(8 + i * 3, k === i ? 7 : 8, 2, 2, k >= i ? PAPER : DIM); },
    answering() { const k = beat(9); guy({ low: beat(4.5), arms: [null, null], lift: [2, 2, 2, 2], ex: F(t * 2) % 3 - 1 }); px(8, 15, 8, 4, DIM); px(8, 15, 8, 1, GREY); px(11, 16, 2, 2, C); px(5, 19, 14, 1, GREY); px(6, 17 - k, 2, 2, C); px(16, 16 + k, 2, 2, C); },
    reading() { guy({ x: -5, ex: Math.min(F(t * 5) % 4, 2) - 1 }); px(13, 9, 9, 11, PAPER); const o = F(t * 2.5); for (let i = 0; i < 5; i++) px(14, 10 + i * 2, [6, 4, 7, 3, 5, 7, 2][(i + o) % 7], 1, (i + o) % 7 === 3 ? '#ff8f6b' : '#a79fc4'); px(11, 14, 3, 2, C); },
    tuning() { const x = R(5 * S(t * 1.5)), v = Math.cos(t * 1.5), go = Math.abs(v) > .3; for (let i = 0; i < 12; i++) px(i * 2, 19, 1, 1, i * 2 < 12 + x ? C : DIM); guy({ x, y: -2, lift: go ? step(8) : undefined, ex: v > .3 ? 1 : v < -.3 ? -1 : 0 }); px(8 + x, 18, 8, 2, PAPER); },
    sending() { const w = beat(8); guy({ y: -w, lift: step(8), arms: [-1, -1], ex: 1 }); px(8, 7 - w, 8, 5, '#c08a5c'); px(8, 7 - w, 8, 1, '#dcab7c'); px(11, 7 - w, 2, 5, PAPER); },
    connecting() { const f = t * .55 % 1, on = f > .5, x = on ? 0 : -R(3 * (1 - f / .5)); guy({ x: x - 4, eyes: on ? 'happy' : 'open', ex: 1, lift: on ? undefined : step(8) }); px(14 + x, 13, 2, 4, PAPER); px(16 + x, 13, 1, 1, '#ffd166'); px(16 + x, 16, 1, 1, '#ffd166'); px(17, 11, 4, 9, GREY); px(19, 12, 1, 1, on ? '#5fd99a' : DIM); if (!on) { px(17, 13, 1, 1, INK); px(17, 16, 1, 1, INK); } if (on && f < .72) { px(16, 9, 1, 2, '#ffd166'); px(14, 10, 1, 1, '#ffd166'); px(18, 8, 1, 1, '#ffd166'); } },
    done() { const n = s / .5, f = n % 1, h = [7, 4, 2][F(n)] || 0, up = R(h * 4 * f * (1 - f)); guy({ y: -up, low: h && f < .12 ? 1 : 0, arms: up ? [-1, -1] : [beat(5) ? -1 : 1, beat(5) ? 1 : -1], eyes: 'happy', lift: up > 1 ? [1, 1, 1, 1] : undefined }); for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * Math.PI, d = s - .1, x = 12 + Math.cos(a) * (9 + i % 3 * 3) * (1 - Math.exp(-3 * d)), y = 13 - S(a) * (15 + i % 3 * 5) * d + 14 * d * d; if (d > 0 && d < 1.7 && y < 20) px(R(x), R(y), 1, 1, ['#ffd166', PAPER, '#5fd99a', '#f09fcb'][i % 4]); } },
    stuck() { if (s < .25) return guy({ y: -2, eyes: 'wide', arms: [-1, -1] }); // then it lands on its back, legs up
      const j = F(t * 2) % 6 === 0 ? 1 : 0; px(8, 14, 8, 6, C); [0, 2, 5, 7].forEach((c, i) => px(8 + c, 12 + (i % 2 ? j : 0), 1, 2, C)); px(6, 16, 2, 2, C); px(16, 16, 2, 2, C); eye(9, 18, 'cross'); eye(14, 18, 'cross'); if (F(t * 2.4) % 3) { px(20, 11, 1, 5, '#ff8f6b'); px(20, 18, 1, 2, '#ff8f6b'); } },
    battery() { const n = t % 3 > 2.2; guy({ low: n ? 2 : 1, arms: [3, 3], eyes: n ? 'shut' : 'half' }); px(8, 6, 7, 4, GREY); px(15, 7, 1, 2, GREY); px(9, 7, 5, 2, INK); if (beat(2.4)) px(9, 7, 2, 2, '#f2a33c'); },
    asleep() { guy({ low: 2, h: beat(.8) ? 6 : 5, arms: beat(.8) ? [4, 4] : [3, 3], eyes: 'shut' }); for (let i = 0; i < 2; i++) { const f = (t * .35 + i / 2) % 1, x = 17 + R(f * 3), y = R(12 - f * 8); px(x, y, 3, 1, PAPER); px(x + 1, y + 1, 1, 1, PAPER); px(x, y + 2, 3, 1, PAPER); } },
    walking() { const w = beat(7); guy({ y: w ? 0 : -1, lift: step(7), arms: [w ? 1 : 2, w ? 2 : 1], ex: 1 }); },
  }; A[id]();
}
const live = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)'); let mouse = null, last = 0, on = false;
addEventListener('pointermove', e => { mouse = [e.clientX, e.clientY]; }, { passive: true });
function draw(b) { const css = b.canvas.clientWidth; if (!css) return; const n = R(css * Math.min(devicePixelRatio || 1, 2)), k = Math.max(1, F(n / N)), o = F((n - k * N) / 2), c = b.ctx; if (b.canvas.width !== n) b.canvas.width = b.canvas.height = n; c.clearRect(0, 0, n, n);
  const px = (x, y, w, h, col) => { c.fillStyle = col; const X = b.flip ? N - x - w : x; const l = R(X * k), u = R(y * k); c.fillRect(o + l, o + u, Math.max(1, R((X + w) * k) - l), Math.max(1, R((y + h) * k) - u)); }; frame(b.act, b.t, b.since, COLORS[b.color || opt.color], b.look, px); }
const see = new IntersectionObserver(es => es.forEach(e => { if (e.target._b) e.target._b.seen = e.isIntersecting; }));
function show(canvas, act = 'idle', color) { const b = { canvas, act, color, ctx: canvas.getContext('2d'), t: calm.matches ? 1 : Math.random() * 3 + .3, since: calm.matches ? .8 : 0, seen: true, look: [0, 0], set(a) { if (a !== b.act || a === 'done') b.since = calm.matches ? .8 : 0; b.act = a; draw(b); }, poke() { const a = b.act === 'done' ? 'idle' : b.act; b.set('done'); clearTimeout(b.w); b.w = setTimeout(() => b.act === 'done' && b.set(a), 1700); }, remove() { live.delete(b); see.unobserve(canvas); } }; canvas._b = b; live.add(b); see.observe(canvas); draw(b); if (!on) { on = true; requestAnimationFrame(loop); } return b; }
function loop(now) { if (now - last > 60) { const dt = Math.min(.2, (now - last) / 1000); last = now; if (!document.hidden && !calm.matches) for (const b of live) if (b.seen) { b.t += dt; b.since += dt; if (mouse) { const r = b.canvas.getBoundingClientRect(), g = (v, d) => Math.max(-1, Math.min(1, v / d)); b.look = [g(mouse[0] - r.left - r.width / 2, 160), g(mouse[1] - r.top - r.height / 2, 260)]; } draw(b); } } requestAnimationFrame(loop); }
return { show, draw, opt, NAMES, COLORS, live, redraw: () => live.forEach(draw) };
})();
