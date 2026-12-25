/* The K Suite agent: a flat pixel guy on a 24 x 24 grid. One color, two eyes, arms and legs. It only ever moves by whole pixels.
   Agent.show(canvas, 'thinking') -> { set(action), poke(), remove() }. No library. */
const Agent = (() => {
const N = 24, S = Math.sin, R = Math.round, F = Math.floor, INK = '#17141f', PAPER = '#efeaff', GREY = '#8a8697', DIM = '#55515f';
const COLORS = { Lavender: '#b8a6ff', Violet: '#8f74f2', Blue: '#86b6ff', Mint: '#7fd8b0', Pink: '#f09fcb', White: '#e9e6f2' }, opt = { color: 'Lavender' };
const NAMES = { idle: ['Idle', 'Nothing is happening'], listening: ['Listening', 'You are typing a question'], thinking: ['Thinking', 'The agent has your question'], answering: ['Answering', 'The agent is writing back'], reading: ['Reading logs', 'It is looking through a run'], tuning: ['Tuning', 'A constant is being changed'], sending: ['Sending code', 'K Load is sending'], connecting: ['Connecting', 'Looking for the robot'], done: ['Done', 'It worked'], stuck: ['Stuck', 'It failed, or the robot is gone'], battery: ['Battery low', 'The robot battery is running down'], asleep: ['Asleep', 'The robot is off, or you are away'] };

// t runs all the time, s counts from the start of the action. px(x, y, w, h, color) paints a block.
function frame(id, t, s, C, look, px) {
  const beat = n => F(t * n) % 2, blink = t % 3.7 < .13;
  // guy: x, y move it, h is its height (9 is standing), arms are heights for left and right, legs are lifts
  const guy = ({ x = 0, y = 0, h = 9, arms = [4, 4], legs = [0, 0], eyes = 'open', ex = 0, ey = 0, out = [0, 0], c = C }) => {
    const top = 17 - h + y, L = 6 + x; px(L + 1, top, 10, h, c); px(L, top + 1, 12, h - 2, c);
    legs.forEach((l, i) => px(L + (i ? 8 : 2), 17 + y, 2, 3 - l, c));
    arms.forEach((a, i) => a !== null && px(i ? L + 12 + out[1] : L - 2 - out[0], top + a, 2, 2, c));
    [L + 2, L + 8].forEach((X, i) => { const Y = top + 2 + ey; X += ex;
      if (eyes === 'happy') { px(X - (i ? 0 : 1), Y + 1, 1, 1, INK); px(X + (i ? 1 : 0), Y, 1, 1, INK); px(X + (i ? 2 : 1), Y + 1, 1, 1, INK); }
      else if (eyes === 'shut' || (eyes === 'open' && blink)) px(X - (i ? 0 : 1), Y + 2, 3, 1, INK);
      else if (eyes === 'half') px(X, Y + 1, 2, 2, INK); else px(X, Y - (eyes === 'wide' ? 1 : 0), 2, eyes === 'wide' ? 4 : 3, INK); }); };
  const lx = R(look[0]), ly = R(look[1] * .7), A = {
    idle() { const c = t % 8, wave = c > 5 && c < 6.4; guy({ h: beat(1.1) ? 8 : 9, arms: [4, wave ? (beat(7) ? -1 : 1) : 4], ex: lx || (c > 2.4 && c < 3.4 ? 1 : c > 3.4 && c < 4.2 ? -1 : 0), ey: ly, eyes: wave ? 'happy' : 'open' }); },
    listening() { guy({ h: 10, arms: [5, 1], ex: 1, ey: 0, eyes: 'wide' }); if (beat(3)) { px(21, 7, 1, 3, PAPER); } else { px(21, 7, 1, 3, PAPER); px(23, 6, 1, 5, PAPER); } },
    thinking() { const k = F(t * 3) % 4; guy({ arms: [4, 5], ex: F(t * .7) % 2 ? 1 : -1, ey: -1, legs: [0, beat(4) && F(t / 2) % 2 ? 1 : 0] }); for (let i = 0; i < 3; i++) px(7 + i * 4, k === i ? 2 : 3, 2, 2, k >= i && k < 3 || k === 3 ? PAPER : DIM); },
    answering() { const k = beat(9); guy({ y: 0, h: beat(4.5) ? 9 : 10, arms: [null, null], ex: F(t * 2) % 3 - 1, ey: 1 }); px(6, 14, 12, 6, DIM); px(6, 14, 12, 1, GREY); px(11, 16, 2, 2, C); px(4, 19, 16, 1, GREY); px(4, 16 - k, 2, 2, C); px(18, 15 + k, 2, 2, C); },
    reading() { const e = F(t * 5) % 4; guy({ x: -4, arms: [5, 5], ex: Math.min(e, 2) - 0, ey: 0 }); px(15, 5, 9, 14, PAPER); const o = F(t * 2.5); for (let i = 0; i < 6; i++) { const w = [6, 4, 7, 3, 5, 7, 2][(i + o) % 7]; px(16, 6 + i * 2, w, 1, (i + o) % 7 === 3 ? '#ff8f6b' : '#a79fc4'); } px(14, 12, 2, 2, C); },
    tuning() { const x = R(5 * S(t * 1.5)), v = Math.cos(t * 1.5), w = Math.abs(v) > .3 ? beat(8) : 0; for (let i = 0; i < 12; i++) px(i * 2, 21, 1, 1, i * 2 < 12 + x ? C : DIM); guy({ x, y: -1, legs: [w, Math.abs(v) > .3 ? 1 - w : 0], ex: v > .3 ? 1 : v < -.3 ? -1 : 0, ey: 1, arms: [6, 6] }); px(10 + x, 20, 4, 3, PAPER); },
    sending() { const w = beat(8), b = w ? 0 : 1; guy({ y: b - 1, legs: [w, 1 - w], arms: [-2, -2], ex: 1, out: [-1, -1] }); px(6, 1 + b, 12, 6, '#c08a5c'); px(6, 1 + b, 12, 1, '#dcab7c'); px(11, 1 + b, 2, 6, PAPER); for (let i = 0; i < 4; i++) { const x = (i * 7 - F(t * 14)) % 28; px((x + 28) % 28 - 2, 21, 3, 1, DIM); } },
    connecting() { const f = t * .55 % 1, on = f > .5, x = on ? 0 : -R(4 * (1 - f / .5)); guy({ x: x - 3, arms: [5, 5], eyes: on ? 'happy' : 'open', ex: 1, legs: [on ? 0 : beat(8), on ? 0 : 1 - beat(8)] }); px(15 + x, 12, 3, 4, PAPER); px(18 + x, 13, 1, 1, '#ffd166'); px(18 + x, 15, 1, 1, '#ffd166'); px(19, 10, 5, 8, GREY); px(21, 12, 2, 1, on ? '#5fd99a' : DIM); if (!on) { px(19, 13, 1, 1, INK); px(19, 15, 1, 1, INK); } if (on && f < .72) { px(18, 8, 1, 2, '#ffd166'); px(16, 9, 1, 1, '#ffd166'); px(20, 7, 1, 1, '#ffd166'); } },
    done() { const n = s / .5, f = n % 1, h = [6, 4, 2][F(n)] || 0, up = R(h * 4 * f * (1 - f)), land = h && f < .12; guy({ y: -up, h: land ? 7 : 9, arms: up ? [-1, -1] : [beat(5) ? 0 : 1, beat(5) ? 1 : 0], eyes: 'happy', legs: up > 1 ? [1, 1] : [0, 0] }); for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * Math.PI, d = s - .1, x = 12 + Math.cos(a) * (9 + i % 3 * 3) * (1 - Math.exp(-3 * d)), y = 12 - S(a) * (15 + i % 3 * 5) * d + 14 * d * d; if (d > 0 && d < 1.7 && y < 21) px(R(x), R(y), 1, 1, ['#ffd166', PAPER, '#5fd99a', '#f09fcb'][i % 4]); } },
    stuck() { const k = Math.min(1, s / .25), j = F(t * 2) % 6 === 0 ? 1 : 0; if (k < 1) return guy({ y: -1, eyes: 'wide', arms: [0, 0] }); // then it tips over
      px(4, 9, 9, 10, C); px(5, 8, 7, 12, C); for (const Y of [10, 16]) px(13, Y - (Y < 12 ? j : 0), 3, 2, C); px(8, 6, 2, 2, C); for (const Y of [10, 15]) { px(6, Y, 1, 1, INK); px(8, Y, 1, 1, INK); px(7, Y + 1, 1, 1, INK); px(6, Y + 2, 1, 1, INK); px(8, Y + 2, 1, 1, INK); } if (F(t * 2.4) % 3) { px(20, 6, 2, 7, '#ff8f6b'); px(20, 15, 2, 2, '#ff8f6b'); } },
    battery() { const n = t % 3 > 2.2; guy({ h: n ? 6 : 7, arms: [4, 4], eyes: n ? 'shut' : 'half', ey: n ? 0 : 0 }); px(7, 2, 9, 5, GREY); px(16, 3, 1, 3, GREY); px(8, 3, 7, 3, INK); if (beat(2.4)) px(8, 3, 2, 3, '#f2a33c'); },
    asleep() { const b = F(t * .8) % 2, h = b ? 6 : 5; px(5, 20 - h, 14, h, C); px(6, 19 - h, 12, 1, C); px(3, 18, 2, 2, C); px(19, 18, 2, 2, C); px(7, 17, 3, 1, INK); px(14, 17, 3, 1, INK); for (let i = 0; i < 2; i++) { const f = (t * .35 + i / 2) % 1, x = 17 + R(f * 3), y = R(11 - f * 9); px(x, y, 3, 1, PAPER); px(x + 1, y + 1, 1, 1, PAPER); px(x, y + 2, 3, 1, PAPER); } },
    walking() { const w = beat(7); guy({ y: w ? 0 : -1, legs: [w, 1 - w], arms: [w ? 3 : 5, w ? 5 : 3], ex: 1 }); },
  }; A[id]();
}
const live = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)'); let mouse = null, last = 0, on = false;
addEventListener('pointermove', e => { mouse = [e.clientX, e.clientY]; }, { passive: true });
function draw(b) { const css = b.canvas.clientWidth; if (!css) return; const n = R(css * Math.min(devicePixelRatio || 1, 2)), k = Math.max(1, F(n / N)), o = F((n - k * N) / 2), c = b.ctx; if (b.canvas.width !== n) b.canvas.width = b.canvas.height = n; c.clearRect(0, 0, n, n);
  const px = (x, y, w, h, col) => { c.fillStyle = col; const X = b.flip ? N - x - w : x; c.fillRect(o + X * k, o + y * k, w * k, h * k); }; frame(b.act, b.t, b.since, COLORS[b.color || opt.color], b.look, px); }
const see = new IntersectionObserver(es => es.forEach(e => { if (e.target._b) e.target._b.seen = e.isIntersecting; }));
function show(canvas, act = 'idle', color) { const b = { canvas, act, color, ctx: canvas.getContext('2d'), t: calm.matches ? 1 : Math.random() * 3 + .3, since: calm.matches ? .8 : 0, seen: true, look: [0, 0], set(a) { if (a !== b.act || a === 'done') b.since = calm.matches ? .8 : 0; b.act = a; draw(b); }, poke() { const a = b.act === 'done' ? 'idle' : b.act; b.set('done'); clearTimeout(b.w); b.w = setTimeout(() => b.act === 'done' && b.set(a), 1700); }, remove() { live.delete(b); see.unobserve(canvas); } }; canvas._b = b; live.add(b); see.observe(canvas); draw(b); if (!on) { on = true; requestAnimationFrame(loop); } return b; }
function loop(now) { if (now - last > 60) { const dt = Math.min(.2, (now - last) / 1000); last = now; if (!document.hidden && !calm.matches) for (const b of live) if (b.seen) { b.t += dt; b.since += dt; if (mouse) { const r = b.canvas.getBoundingClientRect(), g = (v, d) => Math.max(-1, Math.min(1, v / d)); b.look = [g(mouse[0] - r.left - r.width / 2, 160), g(mouse[1] - r.top - r.height / 2, 260)]; } draw(b); } } requestAnimationFrame(loop); }
return { show, draw, opt, NAMES, COLORS, live, redraw: () => live.forEach(draw) };
})();
