/* The page: a tree of small pictures around "Robot", one component at a time, or two or three side by side. The address bar holds where you are. */
(() => {
const D = KD_DATA, TEAM = globalThis.KD_TEAM || {};
const $ = s => document.querySelector(s);
/* el('p', 'cls', child, child) */
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null && k !== false)); return e; };
const btn = (cls, text, on) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = on; return b; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 759px)');

/* ---------- data, with the team's own nodes added ---------- */
const byId = {};
const index = (n, parent) => { n.parent = parent; byId[n.id] = n; (n.kids || []).forEach(k => index(k, n)); };
index(D.tree, null);
for (const t of TEAM.nodes || []) {
  const p = byId[t.parent]; if (!p || !p.kids || byId[t.id] || !t.id || !t.name) continue;
  const n = { gain: [], pay: [], breaks: [], parts: [], src: [], ex: [], lib: [], ...t, blurb: t.what || t.blurb || '', team: true };
  p.kids.push(n); index(n, p);
}
const sources = { ...D.sources, ...TEAM.sources };
const isLeaf = n => !n.kids, path = n => n ? [...path(n.parent), n] : [];
const all = Object.values(byId), leaves = all.filter(isLeaf);
const home = n => path(n)[1] || n;              // the subsystem it belongs to
const label = n => n.short || n.name;
const places_ = n => path(n).filter(p => !p.parent || !p.parent.parent || isLeaf(p));   // branches are not places
const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/* ---------- small pictures ---------- */
const svgEl = cls => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); return s; };
const artKey = n => KD_ART[n.id] && !isLeaf(n) || n === D.tree ? n.id : KD_ART[n.scene] ? n.scene : null;
const crops = {};
function cropOf(key) {
  const [box, draw] = KD_ART[key];
  if (box) return box;
  if (crops[key]) return crops[key];
  const probe = svgEl('probe art'); document.body.append(probe); probe.innerHTML = draw(KD_ART[key].rest);
  const b = probe.getBBox(); probe.remove();
  const w = Math.max(b.width, b.height * 4 / 3) * 1.08;
  return crops[key] = [b.x + b.width / 2 - w / 2, b.y + b.height / 2 - w * .375, w, w * .75].map(Math.round);
}
/* A team part with no drawing gets a plain block. */
function pic(n) {
  const key = artKey(n), s = svgEl('art');
  s.setAttribute('viewBox', key ? cropOf(key).join(' ') : '0 0 200 150');
  s.draw = u => { s.innerHTML = key ? KD_ART[key][1](u) : KD_INK.rect(50, 40, 100, 70, 'm'); };
  s.rest = key ? KD_ART[key].rest : 0;
  s.draw(s.rest);
  return s;
}
/* A picture moves while it is pointed at or focused. */
let playing = null;
function play(svg) {
  if (playing === svg) return;
  playing?.draw(playing.rest); playing = svg;
  if (!svg || reduced.matches) return;
  let phase = Math.acos(1 - 2 * svg.rest) / Math.PI, t = 0;
  svg.tick = dt => { phase = (phase + dt / 2.6) % 2; t += dt; svg.draw((1 - Math.cos(Math.PI * phase)) / 2); };
}

/* ---------- where we are ---------- */
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('compare=')) return { cmp: [...new Set(h.slice(8).split(','))].filter(i => byId[i] && isLeaf(byId[i])).slice(0, 3) };
  /* An id, or the start of a name: #casc and #cascade are the same part. A branch is a place inside its subsystem. */
  const n = byId[h] || (h && all.find(x => slug(x.name) === h || slug(label(x)) === h || slug(x.name).startsWith(h + '-'))) || D.tree;
  return isLeaf(n) || n === home(n) ? { node: n } : { node: home(n), at: n };
}
const go = id => { const h = id === 'robot' ? '' : '#' + id; if (location.hash === h) render(); else if (h) location.hash = h; else { history.pushState(null, '', location.pathname + location.search); render(); } };

/* ---------- animation clock: one loop for every moving drawing ---------- */
let players = [], last = 0;
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  for (const p of players) p(dt, now / 1000);
  if (playing) playing.tick?.(dt);
  requestAnimationFrame(tick);
}

/* ---------- the tree: a picture for every place, hand-drawn lines from the one it grows from ---------- */
const stage = $('#stage'), gen = rough.generator();
let current = D.tree, cameFrom = null;
const seedOf = id => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) + 1;
function tile(n, cls, to = n.id) {
  const art = pic(n), b = btn('tile ' + cls + (n.team ? ' team' : ''), null, () => go(to));
  b.append(art, el('span', null, label(n))); b.dataset.id = n.id; b.art = art;
  return b;
}
function drawTree(focus, at) {
  const links = svgEl('links'), cap = el('p', 'cap', focus.parent ? focus.blurb : ''), atRest = cap.textContent;
  const map = el('div', 'map ' + (focus.parent ? 'sub' : 'start'));
  const live = (b, n) => {
    const on = () => { play(b.art); cap.textContent = n.see || n.blurb; }, off = () => { if (playing === b.art) play(null); cap.textContent = atRest; };
    b.onpointerenter = on; b.onfocus = on; b.onpointerleave = off; b.onblur = off;
    b.setAttribute('aria-label', label(n) + (isLeaf(n) ? ': ' + n.see : ', ' + n.blurb));
    return b;
  };
  if (!focus.parent) {
    const me = el('div', 'tile centre', pic(focus), el('span', null, 'Robot'));
    map.append(links, me, ...focus.kids.map(k => live(tile(k, 'node'), k)), cap);
  } else {
    const me = tile(focus, 'centre', 'robot'); me.title = 'Back to Robot'; me.setAttribute('aria-label', label(focus) + ', open. Back to Robot');
    const branches = focus.kids.map(k => {
      const parts = isLeaf(k) ? [k] : k.kids;
      const box = el('div', 'branch', el('h2', 'tag', isLeaf(k) ? '' : label(k)), el('div', 'parts', ...parts.map(p => live(tile(p, 'leaf'), p))));
      box.dataset.id = k.id; box.size = parts.length;
      return box;
    });
    /* Two sides of the middle, filled so neither gets much taller. One branch goes underneath. */
    const sides = [[], []], rows = [0, 0];
    for (const x of branches) { const i = rows[0] <= rows[1] ? 0 : 1; sides[i].push(x); rows[i] += Math.ceil(x.size / 3); }
    map.classList.toggle('one', branches.length < 2);
    map.append(links, el('div', 'middle', me, cap), ...(branches.length < 2 ? branches : [el('div', 'side left', ...sides[0]), el('div', 'side right', ...sides[1])]));
  }
  stage.replaceChildren(map);
  layout();
  const bloom = !reduced.matches && focus !== cameFrom; cameFrom = focus;
  if (bloom) map.classList.add('bloom');
}
/* Places the ring on the start screen, then draws every line from where things ended up. */
function layout() {
  const map = stage.firstChild; if (!map || stage.hidden) return;
  const links = map.querySelector('.links'), me = map.querySelector('.centre'), ring = map.classList.contains('start') && !narrow.matches;
  if (ring) {
    const w = map.clientWidth, h = map.clientHeight, nodes = [...map.querySelectorAll('.node')], rx = Math.min(w / 2 - 95, 560), ry = h / 2 - 72;
    const put = (b, x, y) => { b.style.left = x + 'px'; b.style.top = y + 'px'; };
    put(me, w / 2, h / 2 - 14);
    nodes.forEach((b, i) => { const a = (-90 + i * 360 / nodes.length) * Math.PI / 180; put(b, w / 2 + rx * Math.cos(a), h / 2 + ry * Math.sin(a)); });
  }
  if (narrow.matches) { links.innerHTML = ''; return; }
  const o = map.getBoundingClientRect(), box = e => { const r = e.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, cx: r.left - o.left + r.width / 2, cy: r.top - o.top + r.height / 2 }; };
  const draw = (d, id) => gen.toPaths(gen.path(d, { seed: seedOf(id), roughness: .5, bowing: .8, stroke: '#000' })).map(p => `<path class="link" d="${p.d}"/>`).join('');
  const curve = (x1, y1, x2, y2) => `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`;
  const c = box(me); let out = '';
  if (map.classList.contains('start')) {
    for (const b of map.querySelectorAll('.node')) {
      const t = box(b), dx = t.cx - c.cx, dy = t.cy - c.cy, len = Math.hypot(dx, dy), q0 = 82 / len, q1 = 1 - 74 / len;
      if (q1 > q0) out += draw(`M${c.cx + dx * q0} ${c.cy + dy * q0}Q${c.cx + dx * .55} ${c.cy + dy * .5 - 14} ${c.cx + dx * q1} ${c.cy + dy * q1}`, b.dataset.id);
    }
  } else for (const br of map.querySelectorAll('.branch')) {
    /* A limb runs from the middle to the branch's name, then under its parts, so they sit on it. */
    const t = box(br.querySelector('.tag')), parts = [...br.querySelectorAll('.tile')].map(box), one = map.classList.contains('one'), left = br.closest('.left');
    const rows = Object.values(Object.groupBy(parts, p => Math.round(p.y)));
    const from = one ? [c.cx, c.y + c.h + 44] : [left ? c.x : c.x + c.w, c.cy - 10], into = one ? [t.cx, t.y - 2] : [left ? t.x + t.w : t.x, t.cy];
    out += draw(one ? `M${from[0]} ${from[1]}L${into[0]} ${into[1]}` : curve(...from, ...into), br.dataset.id);
    if (one) { parts.forEach((p, i) => { out += draw(`M${t.cx} ${t.y + t.h}C${t.cx} ${p.y - 10} ${p.cx} ${t.y + t.h} ${p.cx} ${p.y - 2}`, br.dataset.id + i); }); continue; }
    const sx = left ? t.x : t.x + t.w;
    rows.forEach((row, i) => {
      const y = row[0].y + row[0].h + 4, x0 = Math.min(...row.map(p => p.cx)), x1 = Math.max(...row.map(p => p.cx));
      out += draw(curve(sx, t.cy, left ? Math.max(...row.map(p => p.cx)) + 30 : x0 - 30, y) + `L${left ? x0 - 10 : x1 + 10} ${y}`, br.dataset.id + i);
    });
  }
  links.innerHTML = out;
}
/* Arrow keys step through the pictures in order. */
stage.addEventListener('keydown', e => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  const all_ = [...stage.querySelectorAll('button.tile:not(.centre)')], i = all_.indexOf(e.target);
  e.preventDefault();
  all_[i < 0 ? (step > 0 ? 0 : all_.length - 1) : (i + step + all_.length) % all_.length]?.focus();
});

/* ---------- moving drawings ---------- */
/* Each drawing fills its panel: the box is what it covers over the whole slider, at 4 : 3. Labels keep their size. */
const boxes = {};
function fit(id) {
  if (boxes[id]) return boxes[id];
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); probe.setAttribute('class', 'probe'); document.body.append(probe);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i <= 10; i++) { probe.innerHTML = KD_SCENES[id][2](i / 10, { t: 0 }).s; const b = probe.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); }
  probe.remove();
  const w = Math.max(220, x1 - x0 + 20, (y1 - y0 + 20) * 4 / 3), h = w * .75;
  return boxes[id] = [(x0 + x1 - w) / 2, (y0 + y1 - h) / 2, w, h].map(Math.round);
}
function figure(n) {
  const scene = KD_SCENES[n.scene], svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), read = el('dl', 'read');
  const box = scene ? fit(n.scene) : [0, 0, 400, 300];
  svg.setAttribute('viewBox', box.join(' ')); svg.style.setProperty('--lbl', Math.max(11, 15 * box[2] / 400) + 'px'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `${n.name}: moving drawing. ${n.see || ''}`);
  return { svg, read, scene, draw(u, o) {
    if (!scene) return;
    const out = scene[2](u, o); svg.innerHTML = out.s;
    const html = out.r.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''); if (read.innerHTML !== html) read.innerHTML = html;
  } };
}
/* One slider drives every figure given. It plays by itself until touched. */
function driver(figs, label, rest, opts = {}) {
  const input = el('input'); input.type = 'range'; input.min = 0; input.max = 1; input.step = .001; input.value = rest; input.setAttribute('aria-label', label);
  let playing = !reduced.matches, phase = Math.acos(1 - 2 * rest) / Math.PI, clock = 0;
  const drawAll = () => figs.forEach(f => f.draw(+input.value, { ...opts, t: clock }));
  const play = btn('btn small', '', () => set(!playing));
  const set = v => { playing = v; play.textContent = v ? 'Pause' : 'Play'; phase = Math.acos(1 - 2 * input.value) / Math.PI; };
  input.oninput = () => { set(false); drawAll(); };
  set(playing); drawAll();
  const timed = figs.some(f => KD_TIMED.includes(f.id));
  players.push((dt, now) => {
    if (playing) { phase = (phase + dt / 3.2) % 2; input.value = (1 - Math.cos(Math.PI * phase)) / 2; }
    if (timed && !reduced.matches) clock = now;
    if (playing || (timed && !reduced.matches)) drawAll();
  });
  return { box: el('div', 'drive', el('label', null, el('span', null, label), input), play), draw: drawAll };
}
const figFor = n => Object.assign(figure(n), { id: n.scene });

/* ---------- try your numbers ---------- */
let facts = {};   // robot.json, when hosted
const fmt = v => String(Math.round(v * 1000) / 1000);
function controls(inputs, values, onChange) {
  return el('div', 'inputs', ...inputs.map(i => {
    const r = el('input'); r.type = 'range'; r.min = i.min; r.max = i.max; r.step = i.step; r.value = values[i.key]; r.dataset.key = i.key;
    const out = el('output', null, `${fmt(values[i.key])} ${i.unit}`);
    r.oninput = () => { values[i.key] = +r.value; out.textContent = `${fmt(+r.value)} ${i.unit}`; onChange(); };
    return el('label', null, el('span', null, i.label), out, r);
  }));
}
const defaults = inputs => Object.fromEntries(inputs.map(i => [i.key, Math.min(i.max, Math.max(i.min, facts[i.key] ?? TEAM.values?.[i.key] ?? i.value))]));
function chart(c) {
  const series = c.series.filter(s => s.pts.length), pts = series.flatMap(s => s.pts);
  let x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(0, ...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
  if (y1 - y0 < 1e-9) y1 = y0 + 1; y1 += (y1 - y0) * .08;
  const X = v => 46 + (v - x0) / (x1 - x0 || 1) * 340, Y = v => 180 - (v - y0) / (y1 - y0) * 166, tick = v => fmt(+v.toPrecision(2));
  const svg = `<svg class="chart" viewBox="0 0 400 214" role="img" aria-label="${c.y} against ${c.x}"><path class="axis" d="M46 8V180H390"/>${y0 < 0 ? `<path class="zero" d="M46 ${Y(0)}H390"/>` : ''}${c.mark != null ? `<path class="mark" d="M${X(c.mark)} 8V180"/>` : ''}${series.map(s => `<polyline class="run ${s.cls}" points="${s.pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/>`).join('')}<text class="lbl" x="40" y="${Y(y1 / 1.001) + 8}" text-anchor="end">${tick(y1)}</text><text class="lbl" x="40" y="184" text-anchor="end">${tick(y0)}</text><text class="lbl" x="46" y="196">${tick(x0)}</text><text class="lbl" x="390" y="196" text-anchor="end">${tick(x1)}</text><text class="lbl" x="218" y="210" text-anchor="middle">${c.x}</text></svg>`;
  const box = el('figure', 'plot'); box.innerHTML = `<figcaption>${c.y}</figcaption>${svg}<p class="key">${series.map(s => `<span><i class="${s.cls}"></i>${s.name}</span>`).join('')}</p>`;
  return box;
}
/* "z_r" in a symbol list reads as a subscript. */
const symbols = text => { const p = el('p', 'sym'); text.split(/(?<=[A-Za-zτθ])_([A-Za-z0-9]+)/).forEach((part, i) => p.append(i % 2 ? el('sub', null, part) : part)); return p; };
const math = src => { const d = el('div', 'eq'); d.innerHTML = KD_TEX(src); return d; };
const rowsList = rows => el('dl', 'results', ...rows.map(([k, v, state]) => el('div', state || '', el('dt', null, k), el('dd', null, v))));
function tryIt(n) {
  const calc = KD_CALC[n.calc]; if (!calc) return null;
  let values = defaults(calc.inputs);
  const out = el('div', 'out'), wrap = el('div');
  const update = () => { const r = calc.run(values); out.replaceChildren(rowsList(r.rows), r.chart ? chart(r.chart) : '', el('details', null, el('summary', null, 'The equations behind these'), ...r.eq.map(math), symbols(r.sym))); };
  const keepOpen = () => { const open = out.querySelector('details')?.open; update(); if (open) out.querySelector('details').open = true; };
  const build = () => wrap.replaceChildren(...[calc.presets && el('div', 'presets', ...calc.presets.map(([name, set]) => btn('btn small', name, () => { Object.assign(values, set); build(); keepOpen(); }))), controls(calc.inputs, values, keepOpen)].filter(Boolean));
  build(); update();
  return el('section', 'try', el('h2', null, 'Your numbers'), el('p', 'sym', 'Examples. Put in yours.'), wrap, out);
}

/* ---------- one component ---------- */
const view = $('#view');
const guessed = (n, k) => !n.team && n.ours?.split(' ').includes(k) ? el('span', 'guess', 'our guess') : null;
const head = (n, key, text, cls = '') => el('h2', cls, text, guessed(n, key));
const bullets = (n, key, text, cls) => n[key]?.length ? el('section', null, head(n, key, text, cls), el('ul', null, ...n[key].map(x => el('li', null, x)))) : null;
/* Longer reading stays shut until asked for. */
const fold = (title, ...kids) => el('details', 'more', el('summary', null, title), ...kids);
const link = (href, text) => { const a = el('a', null, text); a.href = href; if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; } return a; };
const libLinks = slugs => el('ul', 'lib', ...slugs.map(s => { const name = s.replace(/-/g, ' '); return el('li', null, location.protocol === 'file:' ? `${name} (on the K Suite site, /library/${s})` : link('/library/' + s, name)); }));
function component(n) {
  const fig = figFor(n), near = n.parent.kids.filter(isLeaf).length > 1 ? n.parent.kids.filter(isLeaf) : leaves.filter(l => home(l) === home(n));
  const other = near[(near.indexOf(n) + 1) % near.length] !== n ? near[(near.indexOf(n) + 1) % near.length] : null;
  const d = fig.scene ? driver([fig], fig.scene[0], fig.scene[1]) : null;
  const sibs = near.length > 1 ? el('nav', 'sibs', ...near.map(k => { const b = tile(k, 'sib'); b.onpointerenter = b.onfocus = () => play(b.art); b.onpointerleave = b.onblur = () => play(null); if (k === n) b.setAttribute('aria-current', 'page'); return b; })) : null;
  sibs?.setAttribute('aria-label', 'Other parts like this');
  const left = el('div', 'stick', fig.scene ? el('figure', 'mech', fig.svg, el('figcaption', null, n.see), d.box, fig.read) : null);
  const h1 = el('h1', null, n.name); h1.tabIndex = -1;
  const short = (key, title, cls) => n[key]?.length ? el('div', null, head(n, key, title, cls), el('ul', null, ...n[key].map(x => el('li', null, x)))) : null;
  const body = el('article', null,
    tryIt(n),
    el('section', 'trade', short('gain', 'Gives you', 'good'), short('pay', 'Costs you', 'watch')),
    other ? el('div', 'actions', btn('btn main', 'Compare with ' + label(other), () => go(`compare=${n.id},${other.id}`))) : null,
    n.eq ? el('section', null, head(n, 'eq', 'Equation'), math(n.eq), symbols(n.sym)) : null,
    bullets(n, 'breaks', 'How it breaks', 'bad'),
    fold('How it works',
      el('p', null, n.what, guessed(n, 'what')), n.team ? el('p', 'sym', 'Added by your team in team/team.js.') : null,
      n.how ? el('section', null, head(n, 'how', 'In detail'), el('p', null, n.how)) : null),
    fold('Parts, examples, physics',
      bullets(n, 'parts', 'Parts it needs', ''),
      el('section', null, el('h2', null, 'Seen on'), n.ex?.length ? el('ul', null, ...n.ex.map(([who, what]) => el('li', null, `${who}: ${what}`))) : el('p', 'sym', 'No example robot we can point to yet.')),
      n.lib?.length ? el('section', null, el('h2', null, 'In K Library'), libLinks(n.lib)) : null),
    fold(n.src?.length ? `Sources (${n.src.length})` : 'Sources: none, all our guess',
      n.src?.length ? el('ul', 'src', ...n.src.map(k => el('li', null, sources[k] ? link(sources[k][1], sources[k][0]) : k))) : el('p', 'sym', 'None. All of this is our guess.')));
  view.replaceChildren(el('div', 'part', el('div', 'top', h1, sibs), left, body));
}

/* ---------- side by side ---------- */
function compare(ids) {
  const ns = ids.map(i => byId[i]);
  const setIds = next => go('compare=' + next.join(','));
  const h1 = el('h1', null, 'Side by side'); h1.tabIndex = -1;
  const picker = el('select'); picker.setAttribute('aria-label', 'Add a component to compare');
  const near = new Set(ns.map(n => home(n)));
  picker.append(new Option('Add another…', ''));
  for (const s of [...near, ...D.tree.kids.filter(k => !near.has(k))]) { const g = el('optgroup'); g.label = s.name; g.append(...leaves.filter(l => home(l) === s && !ids.includes(l.id)).map(l => new Option(l.name, l.id))); picker.append(g); }
  picker.onchange = () => picker.value && setIds([...ids, picker.value]);
  const chips = el('div', 'chips', ...ns.map(n => el('span', 'chip', pic(n), link('#' + n.id, n.name), btn('x', '×', () => setIds(ids.filter(i => i !== n.id))))), ids.length < 3 ? picker : null);
  chips.querySelectorAll('.x').forEach((b, i) => b.setAttribute('aria-label', 'Remove ' + ns[i].name));
  if (ns.length < 2) return view.replaceChildren(el('div', 'cmp', h1, el('p', 'lead', 'Pick two or three.'), chips));

  const figs = ns.map(figFor);
  const lifts = figs.filter(f => ['cont', 'casc'].includes(f.id)).length > 1;
  const lead = figs.find(f => f.scene);
  const d = lead ? driver(figs.filter(f => f.scene), lifts ? 'Motor turns' : 'Move them together', lead.scene[1], { sameDrive: true }) : null;
  const stage_ = el('div', 'figs', ...ns.map((n, i) => el('figure', 'mech', el('h2', null, n.name), figs[i].svg, el('figcaption', null, n.see), figs[i].read)));
  stage_.style.setProperty('--n', ns.length);
  /* One set of sliders for every part that can be calculated, so only the design differs. A way with no calculator is left out of the table. */
  const can = ns.filter(n => KD_CALC[n.calc]), without = ns.filter(n => !KD_CALC[n.calc]);
  let numbers = null;
  if (can.length > 1) {
    const calcs = can.map(n => KD_CALC[n.calc]), shared = new Map(), id = i => i.key + '|' + i.label;
    for (const i of calcs.flatMap(c => c.inputs)) { const s = shared.get(id(i)); shared.set(id(i), s ? { ...s, min: Math.min(s.min, i.min), max: Math.max(s.max, i.max) } : { ...i }); }
    const inputs = [...shared.values()].map(i => ({ ...i, key: id(i), value: defaults([i])[i.key] })), values = Object.fromEntries(inputs.map(i => [i.key, i.value])), out = el('div');
    const update = () => {
      const res = calcs.map(c => c.run(Object.fromEntries(c.inputs.map(i => [i.key, Math.min(i.max, Math.max(i.min, values[id(i)]))]))));
      const labels = [...new Set(res.flatMap(r => r.rows.map(x => x[0])))];
      out.replaceChildren(table(can, labels.map(l => [l, res.map(r => { const row = r.rows.find(x => x[0] === l); return row ? el('span', row[2] || '', row[1]) : 'does not apply'; })])));
    };
    update();
    numbers = el('section', 'try', el('h2', null, 'Same numbers, side by side'), without.length ? el('p', 'sym', 'No calculator for ' + without.map(n => n.name).join(' or ') + ', so it is left out here.') : null, controls(inputs, values, update), out);
  }
  const factRows = [['The equation', n => math(n.eq)], ['What you gain', n => ul(n, 'gain')], ['What you pay', n => ul(n, 'pay')], ['How it breaks', n => ul(n, 'breaks')], ['Parts it needs', n => ul(n, 'parts')]];
  const ul = (n, k) => el('div', null, el('ul', null, ...(n[k] || []).map(x => el('li', null, x))), guessed(n, k));
  view.replaceChildren(el('div', 'cmp', h1, chips, el('p', 'sym', 'No winner here. Each one is right for some robot.' + (lifts ? ' Both lifts get the same motor and spool.' : '')), d?.box, stage_, numbers,
    fold('What differs, in words', table(ns, factRows.map(([l, f]) => [l, ns.map(f)])))));
}
function table(ns, rows) {
  const t = el('table'), head = el('tr', null, el('td'), ...ns.map(n => { const th = el('th', null, n.name); th.scope = 'col'; return th; }));
  t.append(el('thead', null, head), el('tbody', null, ...rows.map(([label, cells]) => {
    const th = el('th', null, label); th.scope = 'row';
    return el('tr', null, th, ...cells.map((c, i) => { const td = el('td', null, c); td.dataset.name = ns[i].name; return td; }));
  })));
  return t;
}

/* ---------- search ---------- */
const q = $('#q'), hits = $('#hits');
let found = [], sel = 0;
const words = n => `${n.name} ${label(n)} ${n.aka || ''} ${path(n).slice(1).map(p => p.name + ' ' + label(p)).join(' ')} ${n.what || n.blurb || ''} ${(n.parts || []).join(' ')}`.toLowerCase();
function search() {
  const terms = q.value.toLowerCase().split(/\s+/).filter(Boolean);
  const score = n => (terms.every(t => `${n.name} ${n.aka || ''}`.toLowerCase().includes(t)) ? 0 : 1);
  found = terms.length ? all.filter(n => terms.every(t => words(n).includes(t))).sort((a, b) => score(a) - score(b)).slice(0, 9) : [];
  sel = 0; paintHits();
}
function paintHits() {
  hits.replaceChildren(...found.map((n, i) => { const li = el('li', i === sel ? 'on' : '', pic(n), el('div', null, el('span', null, n.name), el('small', null, path(n).slice(1, -1).map(label).join(' / ')))); li.id = 'hit' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', i === sel); li.onmousedown = e => { e.preventDefault(); pick(n); }; return li; }));
  if (q.value && !found.length) hits.replaceChildren(el('li', 'none', 'Nothing matches.'));
  hits.hidden = !q.value; q.setAttribute('aria-expanded', !hits.hidden);
  if (found.length) q.setAttribute('aria-activedescendant', 'hit' + sel); else q.removeAttribute('aria-activedescendant');
}
function pick(n) { q.value = ''; search(); q.blur(); go(n.id); }
q.oninput = search; q.onblur = () => { hits.hidden = true; }; q.onfocus = search;
q.onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (found.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length; paintHits(); } }
  else if (e.key === 'Enter' && found[sel]) pick(found[sel]);
  else if (e.key === 'Escape') { q.value = ''; search(); q.blur(); }
};

/* ---------- putting a page up ---------- */
let first = true, lastPart = null;
function render() {
  const r = route(), inTree = !!r.node && !isLeaf(r.node), was = document.activeElement;
  const hadFocus = was === document.body || view.contains(was) || stage.contains(was) || $('#crumbs').contains(was);
  players = []; play(null);
  const trail = r.cmp ? [D.tree, ...(r.cmp[0] ? places_(byId[r.cmp[0]]).slice(1, -1) : [])] : places_(r.node);
  $('#crumbs').replaceChildren(el('ol', null, ...trail.map((n, i) => {
    const here = !r.cmp && i === trail.length - 1, inside = here ? el('span', null) : link('#' + (n.id === 'robot' ? '' : n.id), '');
    inside.append(pic(n), label(n));
    const li = el('li', null, inside); if (here) li.setAttribute('aria-current', 'page'); return li;
  }), r.cmp ? el('li', null, el('span', null, 'Compare')) : null));
  const up = r.cmp ? r.cmp[0] || 'robot' : r.node.parent && (isLeaf(r.node) ? home(r.node).id : 'robot');
  $('#back').hidden = !up;
  $('#back').onclick = () => go(up);
  document.title = `${r.cmp ? 'Compare' : r.node.parent ? r.node.name : 'Parts of a robot'} · K Design`;
  stage.hidden = !inTree; view.hidden = inTree;
  document.body.classList.toggle('intree', inTree);
  if (inTree) {
    view.replaceChildren(); const from = current; current = r.node;
    drawTree(r.node, r.at);
    /* Focus goes back to where you came from: the part, the subsystem, or the branch asked for. */
    const back = r.at ? stage.querySelector(`.branch[data-id="${r.at.id}"] .tile`) : stage.querySelector(`[data-id="${(lastPart && home(lastPart) === r.node ? lastPart : from).id}"].tile`);
    if (hadFocus && (!first || r.at)) (back || stage.querySelector('button.tile')).focus({ preventScroll: !!back && !narrow.matches });
    if (r.at && narrow.matches) stage.querySelector(`.branch[data-id="${r.at.id}"]`)?.scrollIntoView();
  } else {
    stage.replaceChildren();
    if (r.cmp) compare(r.cmp); else component(r.node);
    if (!r.cmp) lastPart = r.node;
    scrollTo(0, 0);
    if (!first && hadFocus) view.querySelector('h1').focus({ preventScroll: true });
  }
  first = false;
}
addEventListener('hashchange', render);
addEventListener('popstate', () => { if (!location.hash) render(); });
addEventListener('keydown', e => {
  if (e.target.matches('input, select, textarea')) return;
  const r = route();
  if (e.key === '/') { e.preventDefault(); q.focus(); }
  else if ((e.key === 'Escape' || e.key === 'Backspace') && !e.metaKey && !e.altKey) { e.preventDefault(); $('#back').hidden || $('#back').click(); }
  else if (e.key === 'Home' && !isLeaf(r.node || D.tree)) { e.preventDefault(); go('robot'); }
});
let resizing;
addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(layout, 120); });
document.fonts?.addEventListener('loadingdone', layout);   // the hand font changes the width of the group names
render();
requestAnimationFrame(tick);
if (location.protocol !== 'file:') fetch('robot.json').then(r => r.json()).then(j => { facts = j; const r = route(); if (r.cmp || isLeaf(r.node)) render(); }).catch(() => {});
})();
