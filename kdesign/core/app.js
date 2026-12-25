/* The page: a tree around "Robot", one component at a time, or two or three side by side. The address bar holds where you are. */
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

/* ---------- where we are ---------- */
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('compare=')) return { cmp: [...new Set(h.slice(8).split(','))].filter(i => byId[i] && isLeaf(byId[i])).slice(0, 3) };
  return { node: byId[h] || D.tree };
}
const go = id => { const h = id === 'robot' ? '' : '#' + id; if (location.hash === h) render(); else if (h) location.hash = h; else { history.pushState(null, '', location.pathname + location.search); render(); } };

/* ---------- animation clock: one loop for every moving drawing ---------- */
let players = [], last = 0;
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  for (const p of players) p(dt, now / 1000);
  requestAnimationFrame(tick);
}

/* ---------- the tree, wide screens ---------- */
const stage = $('#stage'), links = $('#links'), nodesBox = $('#nodes');
const shown = new Map();   // id -> { b, x, y, o, from, to, leaving }
let anim = 0, current = D.tree;
const seedOf = id => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) + 1;
const gen = rough.generator();
function places(focus) {
  const w = stage.clientWidth, h = stage.clientHeight, cx = w / 2, cy = h / 2, out = new Map(), kids = focus.kids || [], n = kids.length;
  const rx = Math.min(w / 2 - 130, 470), ry = Math.min(h / 2 - 50, 300);
  out.set(focus.id, { x: cx, y: cy, o: 1, role: 'centre' });
  const P = (deg, o, role) => ({ x: cx + rx * Math.cos(deg * Math.PI / 180), y: cy + ry * Math.sin(deg * Math.PI / 180), o, role });
  if (!focus.parent) kids.forEach((k, i) => out.set(k.id, P(-90 + i * 360 / n, 1, 'child')));
  else {
    out.set(focus.parent.id, { ...P(180, 1, 'back'), x: Math.max(100, cx - rx) });
    const span = Math.min(290, Math.max(90, (n - 1) * 46));
    kids.forEach((k, i) => out.set(k.id, P(n < 2 ? 0 : -span / 2 + i * span / (n - 1), 1, 'child')));
  }
  return out;
}
function drawTree(focus, instant) {
  const to = places(focus), came = shown.get(focus.id), origin = came ? { x: came.x, y: came.y } : { x: stage.clientWidth / 2, y: stage.clientHeight / 2 };
  for (const [id, t] of to) {
    const n = byId[id]; let s = shown.get(id);
    if (!s) {
      const b = btn('node', null, () => { const f = current; go(id === f.id && f.parent ? f.parent.id : id); });
      b.dataset.id = id; nodesBox.append(b);
      s = { b, x: origin.x, y: origin.y, o: 0 }; shown.set(id, s);
    }
    s.from = { x: s.x, y: s.y, o: s.o }; s.to = t; s.leaving = false;
    s.b.className = `node ${t.role}${isLeaf(n) ? ' leaf' : ''}${n.team ? ' team' : ''}`;
    s.b.replaceChildren(t.role === 'back' ? el('span', 'arrow', '‹ ') : '', n.name);
    if (t.role === 'centre' && n.parent) s.b.title = 'Back to ' + n.parent.name; else s.b.title = t.role === 'child' ? n.blurb : '';
    s.b.setAttribute('aria-label', n.name + (t.role === 'centre' ? ', open' : t.role === 'back' ? ', go back' : isLeaf(n) ? ', component' : `, ${n.kids.length} branches`));
    s.b.tabIndex = t.role === 'centre' ? 0 : -1;
  }
  /* Siblings and their branches fold back toward the node they hang from. */
  for (const [id, s] of shown) if (!to.has(id)) {
    let a = byId[id].parent; while (a && !to.has(a.id)) a = a.parent;
    s.from = { x: s.x, y: s.y, o: s.o }; s.to = { ...(to.get((a || focus).id)), o: 0, role: 'gone' }; s.leaving = true; s.b.tabIndex = -1; s.b.setAttribute('aria-hidden', 'true');
  }
  for (const [id] of to) shown.get(id).b.removeAttribute('aria-hidden');
  $('#blurb').textContent = focus.blurb; $('#blurb').style.opacity = 0;
  const id = ++anim, start = performance.now(), dur = instant || reduced.matches ? 0 : 520;
  const step = now => {
    if (id !== anim) return;
    const q = dur ? Math.min(1, (now - start) / dur) : 1, e = 1 - (1 - q) ** 3; let lines = '';
    for (const [nid, s] of shown) {
      s.x = s.from.x + (s.to.x - s.from.x) * e; s.y = s.from.y + (s.to.y - s.from.y) * e; s.o = s.from.o + (s.to.o - s.from.o) * e;
      s.b.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-50%)`; s.b.style.opacity = s.o;
      if (q === 1 && s.leaving) { s.b.remove(); shown.delete(nid); }
    }
    const c = shown.get(focus.id);
    for (const [nid, s] of shown) {
      if (nid === focus.id) continue;
      const mx = (c.x + s.x) / 2, my = (c.y + s.y) / 2, d = `M${c.x} ${c.y}Q${mx} ${my + (s.x > c.x ? -14 : 14)} ${s.x} ${s.y}`;
      lines += gen.toPaths(gen.path(d, { seed: seedOf(nid), roughness: .5, bowing: .6, stroke: '#000' })).map(p => `<path class="link ${s.to.role === 'back' ? 'back' : ''}" style="opacity:${s.o}" d="${p.d}"/>`).join('');
    }
    links.innerHTML = lines;
    const bl = $('#blurb'); bl.style.left = c.x + 'px'; bl.style.top = c.y + c.b.offsetHeight / 2 + 8 + 'px'; bl.style.opacity = focus.parent ? e : 0;
    if (q < 1) requestAnimationFrame(step);
  };
  step(start);
}
/* Arrow keys go round in order. On the ring: right and down are clockwise. In a branch: up and down walk
   its parts, left goes to the branch and then back, right goes in. */
nodesBox.addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  const id = e.target.dataset.id, kids = (current.kids || []).map(k => k.id), i = kids.indexOf(id), n = kids.length;
  const next = e.key === 'ArrowRight' || e.key === 'ArrowDown';
  e.preventDefault();
  let to;
  if (!current.parent) to = i < 0 ? kids[Math.round({ ArrowUp: 0, ArrowRight: .25, ArrowDown: .5, ArrowLeft: .75 }[e.key] * n) % n] : kids[(i + (next ? 1 : n - 1)) % n];
  else if (i >= 0) to = e.key === 'ArrowLeft' ? current.id : e.key === 'ArrowRight' ? id : kids[(i + (next ? 1 : n - 1)) % n];
  else if (id === current.id) to = e.key === 'ArrowLeft' ? current.parent.id : e.key === 'ArrowUp' ? kids[0] : e.key === 'ArrowDown' ? kids[n - 1] : kids[n >> 1];
  else to = current.id;   // on the way-back node
  const best = shown.get(to);
  if (best && to !== id) { shown.get(id).b.tabIndex = -1; best.b.tabIndex = 0; best.b.focus(); }
});

/* ---------- the tree, phones: indented, only the open path is unfolded ---------- */
const list = $('#list');
function drawList(focus) {
  const open = new Set(path(focus).map(n => n.id));
  const item = (n, depth) => {
    const expanded = !isLeaf(n) && open.has(n.id);
    const b = btn('row' + (n.id === focus.id ? ' on' : '') + (isLeaf(n) ? ' leaf' : ''), null, () => go(expanded && n.parent ? n.parent.id : n.id));
    b.append(el('span', 'mark', isLeaf(n) ? '·' : expanded ? '−' : '+'), el('span', null, n.name));
    b.dataset.id = n.id; b.setAttribute('role', 'treeitem'); b.setAttribute('aria-level', depth); b.tabIndex = n.id === focus.id ? 0 : -1;
    if (!isLeaf(n)) b.setAttribute('aria-expanded', expanded);
    const li = el('li', null, b); li.setAttribute('role', 'none');
    if (expanded) { const ul = el('ul', null, n.id === focus.id && n.parent ? el('li', 'note', n.blurb) : null, ...n.kids.map(k => item(k, depth + 1))); ul.setAttribute('role', 'group'); li.append(ul); }
    return li;
  };
  const ul = el('ul', null, item(D.tree, 1)); ul.setAttribute('role', 'tree'); ul.setAttribute('aria-label', 'Parts of a robot');
  list.replaceChildren(ul);
}
list.addEventListener('keydown', e => {
  const rows = [...list.querySelectorAll('.row')], i = rows.indexOf(e.target), n = byId[e.target.dataset?.id];
  if (i < 0) return;
  const to = k => { if (rows[k]) { e.target.tabIndex = -1; rows[k].tabIndex = 0; rows[k].focus(); } };
  if (e.key === 'ArrowDown') to(i + 1); else if (e.key === 'ArrowUp') to(i - 1);
  else if (e.key === 'ArrowRight') { if (e.target.getAttribute('aria-expanded') === 'false') go(n.id); else to(i + 1); }
  else if (e.key === 'ArrowLeft') { if (e.target.getAttribute('aria-expanded') === 'true' && n.parent) go(n.parent.id); else to(rows.findIndex(r => r.dataset.id === n.parent?.id)); }
  else return;
  e.preventDefault();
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
  let playing = !reduced.matches && !opts.hold, phase = Math.acos(1 - 2 * rest) / Math.PI, clock = 0;
  const drawAll = () => figs.forEach(f => f.draw(+input.value, { ...opts, t: clock }));
  const play = btn('btn small', '', () => set(!playing));
  const set = v => { playing = v; play.textContent = v ? 'Pause' : 'Play'; phase = Math.acos(1 - 2 * input.value) / Math.PI; };
  input.oninput = () => { set(false); drawAll(); };
  if (opts.hold) input.value = 0;
  set(playing); drawAll();
  const timed = figs.some(f => KD_TIMED.includes(f.id));
  players.push((dt, now) => {
    if (playing) { phase = (phase + dt / 3.2) % 2; input.value = (1 - Math.cos(Math.PI * phase)) / 2; }
    if (timed && !reduced.matches) clock = now;
    if (playing || (timed && !reduced.matches)) drawAll();
  });
  return { box: el('div', 'drive', el('label', null, el('span', null, label), input), play), start: () => set(!reduced.matches), draw: drawAll };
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
const symbols = text => { const p = el('p', 'sym'); text.split(/(?<=[A-Za-zτ])_([A-Za-z0-9]+)/).forEach((part, i) => p.append(i % 2 ? el('sub', null, part) : part)); return p; };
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
  return el('section', 'try', el('h2', null, 'Try your numbers'), el('p', 'sym', 'Starting values are examples. Put in yours.'), wrap, out);
}

/* ---------- one component ---------- */
const view = $('#view');
const guessed = (n, k) => !n.team && n.ours?.split(' ').includes(k) ? el('span', 'guess', 'our guess') : null;
const head = (n, key, text, cls = '') => el('h2', cls, text, guessed(n, key));
const bullets = (n, key, text, cls) => n[key]?.length ? el('section', null, head(n, key, text, cls), el('ul', null, ...n[key].map(x => el('li', null, x)))) : null;
const link = (href, text) => { const a = el('a', null, text); a.href = href; if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; } return a; };
const libLinks = slugs => el('ul', 'lib', ...slugs.map(s => { const name = s.replace(/-/g, ' '); return el('li', null, location.protocol === 'file:' ? `${name} (on the K Suite site, /library/${s})` : link('/library/' + s, name)); }));
function component(n) {
  const sibs = n.parent.kids.filter(isLeaf), at = sibs.indexOf(n), fig = figFor(n);
  const other = () => sibs[(at + 1) % sibs.length] !== n ? sibs[(at + 1) % sibs.length] : home(n).kids.flatMap(q => q.kids || [q]).find(k => k !== n && isLeaf(k));
  const d = fig.scene ? driver([fig], fig.scene[0], fig.scene[1]) : null;
  const left = el('div', 'stick',
    fig.scene ? el('figure', 'mech', fig.svg, el('figcaption', null, n.see), d.box, fig.read) : null,
    el('div', 'actions', other() ? btn('btn main', 'Compare side by side', () => go(`compare=${n.id},${other().id}`)) : null,
      sibs.length > 2 ? btn('btn', '‹ ' + sibs[(at + sibs.length - 1) % sibs.length].name, () => go(sibs[(at + sibs.length - 1) % sibs.length].id)) : null,
      sibs.length > 1 ? btn('btn', sibs[(at + 1) % sibs.length].name + ' ›', () => go(sibs[(at + 1) % sibs.length].id)) : null));
  const h1 = el('h1', null, n.name); h1.tabIndex = -1;
  const body = el('article', null,
    h1, el('p', 'lead', n.what, guessed(n, 'what')), n.team ? el('p', 'sym', 'Added by your team in team/team.js.') : null,
    n.how ? el('section', null, head(n, 'how', 'How it works'), el('p', null, n.how)) : null,
    n.eq ? el('section', null, head(n, 'eq', 'The one equation'), math(n.eq), symbols(n.sym)) : null,
    tryIt(n),
    bullets(n, 'gain', 'What you gain', 'good'), bullets(n, 'pay', 'What you pay', 'watch'), bullets(n, 'breaks', 'How it breaks, and what to check', 'bad'), bullets(n, 'parts', 'Parts it needs', ''),
    n.ex?.length ? el('section', null, el('h2', null, 'Seen on'), el('ul', null, ...n.ex.map(([who, what]) => el('li', null, `${who}: ${what}`)))) : el('section', null, el('h2', null, 'Seen on'), el('p', 'sym', 'No example robot we can point to yet.')),
    el('section', null, el('h2', null, 'Sources'), n.src?.length ? el('ul', 'src', ...n.src.map(k => el('li', null, sources[k] ? link(sources[k][1], sources[k][0]) : k))) : el('p', 'sym', 'None. All of this is our guess.')),
    n.lib?.length ? el('section', null, el('h2', null, 'The physics, in K Library'), libLinks(n.lib)) : null);
  view.replaceChildren(el('div', 'part', left, body));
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
  const chips = el('div', 'chips', ...ns.map(n => el('span', 'chip', link('#' + n.id, n.name), btn('x', '×', () => setIds(ids.filter(i => i !== n.id))))), ids.length < 3 ? picker : null);
  chips.querySelectorAll('.x').forEach((b, i) => b.setAttribute('aria-label', 'Remove ' + ns[i].name));
  if (ns.length < 2) return view.replaceChildren(el('div', 'cmp', h1, el('p', 'lead', 'Pick two or three.'), chips));

  const figs = ns.map(figFor), p = D.predict.find(q => q.ids.every(i => ids.includes(i)));
  const lifts = figs.filter(f => ['cont', 'casc'].includes(f.id)).length > 1;
  const lead = figs.find(f => f.scene);
  const d = lead ? driver(figs.filter(f => f.scene), lifts ? 'Motor turns' : 'Move them together', p ? 0 : lead.scene[1], { sameDrive: true, hold: !!p }) : null;
  const stage_ = el('div', 'figs', ...ns.map((n, i) => el('figure', 'mech', el('h2', null, n.name), figs[i].svg, el('figcaption', null, n.see), figs[i].read)));
  stage_.style.setProperty('--n', ns.length);
  let ask = null;
  if (p) {
    const say = el('p', 'say'); say.setAttribute('aria-live', 'polite');
    ask = el('div', 'predict', el('p', null, 'Guess first: ' + p.ask), el('div', 'presets', ...p.options.map(o => btn('btn small', byId[o].name, e => {
      say.className = 'say ' + (o === p.answer ? 'good' : 'bad'); say.textContent = `${o === p.answer ? 'Yes.' : 'Not that one.'} ${p.why}`; d.start();
    }))), say);
  }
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
  view.replaceChildren(el('div', 'cmp', h1, chips, el('p', 'sym', 'No winner here. Each one is right for some robot.' + (lifts ? ' Both lifts get the same motor and spool.' : '')), ask, d?.box, stage_, numbers,
    el('section', null, el('h2', null, 'What differs'), table(ns, factRows.map(([l, f]) => [l, ns.map(f)])))));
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
const words = n => `${n.name} ${n.aka || ''} ${path(n).slice(1).map(p => p.name).join(' ')} ${n.what || n.blurb || ''} ${(n.parts || []).join(' ')}`.toLowerCase();
function search() {
  const terms = q.value.toLowerCase().split(/\s+/).filter(Boolean);
  const score = n => (terms.every(t => `${n.name} ${n.aka || ''}`.toLowerCase().includes(t)) ? 0 : 1);
  found = terms.length ? all.filter(n => terms.every(t => words(n).includes(t))).sort((a, b) => score(a) - score(b)).slice(0, 9) : [];
  sel = 0; paintHits();
}
function paintHits() {
  hits.replaceChildren(...found.map((n, i) => { const li = el('li', i === sel ? 'on' : '', el('span', null, n.name), el('small', null, path(n).slice(1, -1).map(p => p.name).join(' / '))); li.id = 'hit' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', i === sel); li.onmousedown = e => { e.preventDefault(); pick(n); }; return li; }));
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
let first = true;
function render() {
  const r = route(), inTree = !!r.node && !isLeaf(r.node), was = document.activeElement;
  const hadFocus = was === document.body || view.contains(was) || stage.contains(was) || list.contains(was) || $('#crumbs').contains(was);
  players = [];
  const trail = r.cmp ? [D.tree, ...(r.cmp[0] ? path(byId[r.cmp[0]]).slice(1, -1) : [])] : path(r.node);
  $('#crumbs').replaceChildren(el('ol', null, ...trail.map((n, i) => { const here = !r.cmp && i === trail.length - 1; const li = el('li', null, here ? el('span', null, n.name) : link('#' + (n.id === 'robot' ? '' : n.id), n.name)); if (here) li.setAttribute('aria-current', 'page'); return li; }), r.cmp ? el('li', null, el('span', null, 'Compare')) : null));
  $('#back').hidden = !r.cmp && !r.node.parent;
  $('#back').onclick = () => go(r.cmp ? r.cmp[0] || 'robot' : r.node.parent.id);
  document.title = `${r.cmp ? 'Compare' : r.node.parent ? r.node.name : 'Parts of a robot'} · K Design`;
  stage.hidden = !inTree || narrow.matches; list.hidden = !inTree || !narrow.matches; view.hidden = !!inTree;
  document.body.classList.toggle('intree', inTree);
  if (inTree) {
    view.replaceChildren(); current = r.node;
    if (narrow.matches) drawList(r.node); else drawTree(r.node, first);
    if (!first && hadFocus) (narrow.matches ? list.querySelector('.row.on') : shown.get(r.node.id).b).focus({ preventScroll: true });
  } else {
    if (r.cmp) compare(r.cmp); else component(r.node);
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
addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => { const r = route(); if (r.node && !isLeaf(r.node)) { stage.hidden = narrow.matches; list.hidden = !narrow.matches; narrow.matches ? drawList(r.node) : drawTree(r.node, true); } }, 120); });
render();
requestAnimationFrame(tick);
if (location.protocol !== 'file:') fetch('robot.json').then(r => r.json()).then(j => { facts = j; const r = route(); if (r.cmp || isLeaf(r.node)) render(); }).catch(() => {});
})();
