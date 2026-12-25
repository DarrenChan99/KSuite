{
const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)');
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const { opt, BASE, LOOKS, ACT } = Stub;
if (!Stub.ok) $('no').style.display = 'block';
const big = Stub.show($('big'), 'idle'), all = [];

// Moods and jobs
const MOODS = ['idle', 'listening', 'thinking', 'done', 'stuck', 'asleep'], picks = {};
function pick(id) { big.set(id); for (const i in picks) picks[i].setAttribute('aria-pressed', i === id); $('when').textContent = ACT[id].name + ' shows when: ' + ACT[id].when[0].toLowerCase() + ACT[id].when.slice(1) + '.'; $('big').setAttribute('aria-label', 'Stub, ' + ACT[id].name.toLowerCase()); }
for (const id of Stub.JOBS) { const b = picks[id] = el('button', ACT[id].name); b.onclick = () => pick(id); $(MOODS.includes(id) ? 'moods' : 'jobs').append(b); }

// Shape
const SL = { width: ['Width', .42, .82], height: ['Height', .38, .68], corners: ['Corners', .06, .38], ears: ['Ears', 0, .56], arms: ['Arms', .4, .85], eyes: ['Eyes', .7, 1.4], gap: ['Eye gap', .13, .3], hue: ['Color', -45, 60], energy: ['Energy', .3, 1.8] }, FL = { light: 'Body light', cheeks: 'Cheeks', follow: 'Eyes follow the mouse' }, looks = {};
function sync() {
  for (const k in SL) $('s-' + k).value = opt[k];
  for (const k in FL) $('f-' + k).setAttribute('aria-pressed', opt[k]);
  for (const n in looks) { const want = { ...BASE, ...LOOKS[n] }; looks[n].setAttribute('aria-pressed', Object.keys(SL).slice(0, 7).every(k => Math.abs(want[k] - opt[k]) < .006)); }
  Stub.wake();
}
for (const k in SL) { const [n, a, b] = SL[k], l = el('label', n), i = el('input'); l.htmlFor = i.id = 's-' + k; i.type = 'range'; i.min = a; i.max = b; i.step = k === 'hue' ? 1 : .01; i.oninput = () => { opt[k] = +i.value; sync(); }; $('sliders').append(l, i); }
for (const k in FL) { const b = el('button', FL[k]); b.id = 'f-' + k; b.onclick = () => { opt[k] = !opt[k]; sync(); }; $('flags').append(b); }
for (const n in LOOKS) { const b = looks[n] = el('button', n); b.onclick = () => { const { hue, energy, light, cheeks, follow } = opt; Object.assign(opt, BASE, LOOKS[n], { hue, energy, light, cheeks, follow }); sync(); big.poke(); }; $('looks').append(b); }
$('reset').onclick = () => { Object.assign(opt, BASE); sync(); big.poke(); };
$('copy').onclick = async () => { let ok = true; const t = 'Stub: ' + JSON.stringify(opt); try { await navigator.clipboard.writeText(t); } catch { const a = el('textarea', t); document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); } $('copy').textContent = ok ? 'Copied. Paste it to me' : 'Copy is blocked here'; setTimeout(() => $('copy').textContent = 'Copy these settings', 2500); };

// Drag, drop, click
{ const c = $('big'); let from = null, held = false;
  c.onpointerdown = e => { if (from || e.button) return; from = e; held = false; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if (!from || e.pointerId !== from.pointerId) return; if (!held && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 6) { held = true; big.grab(); c.classList.add('on'); } if (held) { const k = 3 / c.clientWidth; big.move(e.movementX * k, -e.movementY * k); } };
  const end = e => { if (!from || e.pointerId !== from.pointerId) return; from = null; c.classList.remove('on'); if (held) big.drop(); else if (e.type === 'pointerup') big.poke(); };
  c.onpointerup = c.onpointercancel = end; c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); big.poke(); } }; }

// The sample panel. One run at a time: a new event stops the last one.
const mini = Stub.show($('mini'), 'idle', { zoom: 1 }); let turn = 0, x = 0, speed = 1, last = 'idle';
$('mini').onclick = () => mini.poke();
const wait = ms => new Promise(r => setTimeout(r, ms)), act = (id, t) => { mini.set(id); last = id; $('state').textContent = t || ACT[id].name; };
const say = (t, me) => { const p = el('p', t, me ? 'me' : ''); $('says').append(p); $('says').scrollTop = 1e6; return p; };
const place = px => { x = px; $('mini').style.transform = `translateX(${px}px)`; };
async function walk(to, my) { to = Math.max(0, Math.min($('edge').clientWidth - 84, to)); if (calm.matches) return place(to); mini.set('walking', to < x ? -1 : 1); let t = performance.now(); while (Math.abs(to - x) > 1 && my === turn) { const n = await new Promise(requestAnimationFrame), d = Math.min(.05, (n - t) / 1000) * 90; t = n; place(x + Math.sign(to - x) * Math.min(d, Math.abs(to - x))); } }
const play = f => async () => { const my = ++turn, live = () => my === turn; speed = 1; $('link').textContent = 'Practice robot'; $('volts').textContent = '12.6 V'; await f(my, live); };
async function answer(q, my, live) {
  say(q, true); act('thinking'); await wait(1500); if (!live()) return; act('reading'); await wait(2300); if (!live()) return; act('typing');
  const p = say(' '), t = 'The speed dips at each shot and takes about half a second to come back. Try a little more kV first, then look at the next run.';
  for (let i = 1; i <= t.length && live(); i += 2) { p.textContent = t.slice(0, i + 1); $('says').scrollTop = 1e6; await wait(26); }
  p.textContent = t; if (!live()) return; act('done'); await wait(2400); if (live()) act('idle');
}
const EV = {
  'Ask a question': play((my, live) => answer('Why does the wheel slow down?', my, live)),
  'Change a constant': play(async (my, live) => { say('Changed kV in Tune', true); act('tuning'); await wait(3600); if (!live()) return; say('kV is now 0.013.'); act('done'); await wait(2200); if (live()) act('idle'); }),
  'Send new code': play(async (my, live) => { act('carrying'); const w = $('edge').clientWidth - 84; if (!calm.matches) { $('state').textContent = 'Sending code'; const s = x > w / 2 ? 0 : w, t0 = performance.now(), a = x; mini.set('carrying', s < a ? -1 : 1); while (live() && performance.now() - t0 < 3200) { place(a + (s - a) * (performance.now() - t0) / 3200); await new Promise(requestAnimationFrame); } } else await wait(3200); if (!live()) return; act('done'); say('Your new code is running.'); await wait(2400); if (live()) act('idle'); }),
  'Lose the robot': play(async (my, live) => { speed = 0; $('link').textContent = 'Not connected'; act('stuck'); say('I lost the robot. Its last sample is still on the graph.'); await wait(3400); if (!live()) return; act('connecting'); await wait(5200); if (!live()) return; speed = 1; $('link').textContent = 'Practice robot'; act('done'); await wait(2200); if (live()) act('idle'); }),
  'Drain the battery': play(async (my, live) => { act('battery'); for (let v = 12.6; v >= 11.1 && live(); v -= .1) { $('volts').textContent = v.toFixed(1) + ' V'; await wait(110); } if (!live()) return; say('The battery is at 11.1 V. Swap it before you trust this run.'); await wait(3500); if (live()) act('idle'); }),
  'Take a walk': play(async (my, live) => { const w = $('edge').clientWidth - 84; $('state').textContent = 'Idle'; await walk(x > w / 2 ? 0 : w, my); if (live()) act('idle'); }),
  'Leave it alone': play(async () => act('asleep')),
};
for (const n in EV) { const b = el('button', n); b.onclick = EV[n]; $('events').append(b); }
$('q').oninput = () => { if ($('q').value && last !== 'listening') { turn++; act('listening'); } else if (!$('q').value && last === 'listening') act('idle'); };
$('ask').onsubmit = e => { e.preventDefault(); const q = $('q').value.trim(); if (!q) return; $('q').value = ''; play((my, live) => answer(q, my, live))(); };
{ const at = t => 150 + 7 * Math.sin(t * 9) - 62 * Math.exp(-(t % 4) * 3), pts = Array.from({ length: 120 }, (_, i) => at(i * .05 + .8)); let t = 6.75, was = 0; const tick = now => { if (now - was > 50 && !document.hidden) { was = now; if (speed) { t += .05; pts.push(at(t)); pts.shift(); } $('line').setAttribute('d', 'M' + pts.map((v, i) => (i * 400 / 119).toFixed(1) + ' ' + (260 - v).toFixed(1)).join('L')); } if (!calm.matches) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }

// Every action, and real sizes
for (const id of Stub.JOBS) { const b = el('button'), c = el('canvas'); b.append(c, el('b', ACT[id].name), el('span', ACT[id].when)); b.onclick = () => { pick(id); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); }; $('grid').append(b); Stub.show(c, id); }
for (const n of [20, 32, 48, 84, 140]) { const d = el('div'), c = el('canvas'); c.style.width = n + 'px'; d.append(c, el('span', n + ' px')); $('sizes').append(d); Stub.show(c, 'idle'); }
sync(); pick('idle'); act('idle'); say('I watch the runs. Ask me about one, or press a button on the side.'); Stub.run();
}
