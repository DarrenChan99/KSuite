/* The page: a map that branches, section views with moving drawings, and the robot your picks make. */
(() => {
const data = KD_DATA, E = KD_ENGINE(data, KD_TEAM);
const $ = s => document.querySelector(s), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const stage = $('#stage'), wires = $('#wires'), view = $('#view'), side = $('#side'), bot = $('#bot'), sheet = $('#sheet');
const reduced = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 899px)');
const SHORT = { grab: 'Picks up itself', cam: 'Camera' };
const name = id => E.opt[id].name, lower = id => name(id).toLowerCase();

let picks = {}, at = 'map', look = null, before = {}, undo = null, say = '';

/* ---- state in the address bar and in this browser ---- */
const ids = () => E.decs.filter(d => picks[d.id]).map(d => picks[d.id]);
const save = () => {
  const h = new URLSearchParams(); if (at !== 'map') h.set('v', at); if (ids().length) h.set('p', ids().join('.'));
  history.replaceState(null, '', h.size ? '#' + h : location.pathname + location.search);
  try { localStorage.setItem('kdesign', JSON.stringify(ids())); } catch {}
};
const load = () => {
  const h = new URLSearchParams(location.hash.slice(1));
  at = E.sections.some(s => s.id === h.get('v')) ? h.get('v') : 'map';
  look = E.opt[h.get('o')] ? h.get('o') : null;
  if (h.has('p') || h.has('v')) picks = E.fromIds((h.get('p') || '').split('.'));
  else try { picks = E.fromIds(JSON.parse(localStorage.getItem('kdesign') || '[]')); } catch { picks = {}; }
  return h.has('p') || ids().length > 0;
};

/* ---- changing picks ---- */
function toggle(id) {
  const o = E.opt[id];
  if (E.has(picks, id)) delete picks[o.d.id];
  else for (let x = o; x; x = x.d.parent) picks[x.d.id] = x.id;   // a sub-choice brings its parent with it
  picks = E.clean(picks); look = id; undo = null; say = '';
  draw();
}
function replaceAll(next, message) { undo = { ...picks }; picks = E.clean(next); look = null; say = message; draw(); }

/* ---- nodes ---- */
const nodes = {};
function node(id, kind, parent) {
  const b = el(kind === 'dec' || kind === 'root' ? 'div' : 'button', 'node ' + kind);
  b.dataset.id = id; if (b.tagName === 'BUTTON') b.type = 'button';
  stage.append(b);
  return nodes[id] = { id, kind, parent, el: b, now: null };
}
function build() {
  node('root', 'root').el.textContent = 'Robot';
  const dec = (d, parentId) => {
    const n = node(d.id, 'dec', parentId); n.el.innerHTML = '<b></b><small></small>'; n.el.children[0].textContent = d.name; n.el.children[1].textContent = d.ask;
    for (const o of d.options) {
      const m = node(o.id, 'opt', d.id);
      m.el.innerHTML = '<span class="pic"></span><span class="name"></span><span class="state"></span>';
      m.el.children[1].textContent = o.name;
      m.el.onclick = () => toggle(o.id);
      m.el.onpointerenter = m.el.onfocus = () => { if (!narrow.matches && look !== o.id) { look = o.id; renderSide(); } };
      o.sub.forEach(s => dec(s, o.id));
    }
  };
  for (const s of E.sections) {
    const n = node(s.id, 'sec', 'root'); n.el.innerHTML = '<b></b><small></small>'; n.el.children[0].textContent = s.name;
    n.el.onclick = () => go(at === s.id ? 'map' : s.id);
    s.decisions.forEach(d => dec(d, s.id));
  }
}
function go(to) {
  if (document.body.classList.contains('big')) $('#big').click();
  at = to; look = null; draw(); view.scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
  if (narrow.matches) { const t = $('#tabs').getBoundingClientRect().top; if (t < 0) scrollBy(0, t); }
}

/* ---- layouts. Each returns { pos: {id:[x,y,w,h]}, edges: [[from,to,type]], w, h } ---- */
const LEFT = ['drive', 'intake', 'hold'];
function mapWide(short) {
  const pos = {}, edges = [], row = short ? 26 : 30, step = short ? 30 : 35;
  const cols = { sec: [46, 108], dec: [166, 60], opt: [236, 128], sub: [376, 132] }, half = 508;
  const place = (id, sideSign, col, y, h) => { const [x, w] = cols[col]; pos[id] = [sideSign > 0 ? half + x : half - x - w, y, w, h]; };
  const link = (a, b, s) => edges.push([a, b, s > 0 ? 'right' : 'left']);
  const tall = {};
  for (const [s, list] of [[-1, E.sections.filter(x => LEFT.includes(x.id))], [1, E.sections.filter(x => !LEFT.includes(x.id))]]) {
    let y = 0; const mine = [];
    for (const sec of list) {
      const dmid = [];
      for (const d of sec.decisions) {
        const omid = [];
        for (const o of d.options) {
          const subs = o.sub.flatMap(x => x.options.map(so => [x, so]));
          let mid;
          if (subs.length) {
            const y0 = y;
            for (const [sd, so] of subs) { place(so.id, s, 'sub', y, row); mine.push(so.id); link(o.id, so.id, s); y += step; }
            mid = (y0 + y - step) / 2;
          } else { mid = y; y += step; }
          place(o.id, s, 'opt', mid, row); mine.push(o.id); omid.push(mid); link(d.id, o.id, s);
        }
        const mid = (omid[0] + omid.at(-1)) / 2;
        place(d.id, s, 'dec', mid, row); mine.push(d.id); dmid.push(mid); link(sec.id, d.id, s); y += 9;
      }
      place(sec.id, s, 'sec', (dmid[0] + dmid.at(-1)) / 2 - 10, 50); mine.push(sec.id); link('root', sec.id, s); y += 18;
    }
    tall[s] = { h: y - 27, mine };
  }
  const h = Math.max(tall[-1].h, tall[1].h);
  for (const [s, t] of Object.entries(tall)) {
    const secs = t.mine.filter(id => nodes[id].kind === 'sec'), spare = h - t.h, gapBy = Math.min(46, spare / (secs.length - 1 || 1)), top = (spare - gapBy * (secs.length - 1)) / 2;
    let i = -1; const owner = id => { while (nodes[id].kind !== 'sec') id = nodes[id].parent; return secs.indexOf(id); };
    for (const id of t.mine) pos[id][1] += top + gapBy * owner(id);
  }
  pos.root = [half - 40, h / 2 - 20, 80, 40];
  return { pos, edges, w: half * 2, h };
}
function mapNarrow(W) {
  const pos = {}, edges = []; let y = 0; const cw = (W - 30 - 8) / 2;
  for (const s of E.sections) {
    pos[s.id] = [0, y, W, 54]; y += 62;
    const dec = d => {
      pos[d.id] = [30, y, W - 30, 22]; edges.push([s.id, d.id, 'spine']); y += 26;
      d.options.forEach((o, i) => { pos[o.id] = [30 + (i % 2) * (cw + 8), y + Math.floor(i / 2) * 50, cw, 44]; });
      y += Math.ceil(d.options.length / 2) * 50 + 8;
      d.options.forEach(o => o.sub.forEach(dec));
    };
    s.decisions.forEach(dec); y += 14;
  }
  return { pos, edges, w: W, h: y };
}
function focus(W) {
  const s = E.sections.find(x => x.id === at), pos = {}, edges = [], phone = narrow.matches;
  const gap = phone ? 10 : 14, per = phone ? 2 : 5, indent = phone ? 24 : 40, between = gap * 2;
  const inRow = r => r.reduce((n, d) => n + d.options.length, 0);
  // decisions share a row when their options fit across it
  const pack = list => phone ? list.map(d => [d]) : list.reduce((rows, d) => { const last = rows.at(-1); if (last && inRow(last) + d.options.length <= per) last.push(d); else rows.push([d]); return rows; }, []);
  const follow = row => pack(row.flatMap(d => d.options.filter(o => picks[d.id] === o.id).flatMap(o => o.sub))).flatMap(r => [r, ...follow(r)]);
  const all = pack(s.decisions).flatMap(r => [r, ...follow(r)]);
  const room = r => (r.length - 1) * between;
  const cw = Math.min(phone ? 999 : 208, ...all.map(r => { const n = Math.min(per, inRow(r)); return (W - indent - gap * (n - r.length) - room(r)) / Math.max(n, phone ? 2 : 4); }));
  const ch = Math.round(cw * (phone ? .56 : .62)) + (phone ? 56 : 62);
  const width = r => r.reduce((w, d) => { const c = Math.min(per, d.options.length); return w + c * cw + (c - 1) * gap; }, 0) + room(r);
  const block = indent + Math.max(...all.map(width)), x0 = Math.max(0, (W - block) / 2);
  pos[s.id] = [x0, 0, phone ? W : 190, 54]; let y = 54 + 26;
  for (const r of all) {
    let x = x0 + indent, tallest = 0;
    for (const d of r) {
      const n = d.options.length, cols = Math.min(per, n), w = cols * cw + (cols - 1) * gap;
      pos[d.id] = [x, y, w, 42];
      edges.push(phone ? [s.id, d.id, 'spine'] : d.parent ? [d.parent.id, d.id, 'sub'] : [s.id, d.id, 'trunk']);
      d.options.forEach((o, i) => { pos[o.id] = [x + (i % per) * (cw + gap), y + 56 + Math.floor(i / per) * (ch + gap), cw, ch]; edges.push([d.id, o.id, i < per ? 'fan' : 'none']); });
      tallest = Math.max(tallest, 56 + Math.ceil(n / per) * (ch + gap) - gap);
      x += w + between;
    }
    y += tallest + 36;
  }
  return { pos, edges, w: W, h: y - 24 };
}

/* ---- moving between layouts ---- */
let layout, scale = 1, frame = 0;
const ease = t => 1 - Math.pow(1 - t, 3.2);
function arrange() {
  const pad = narrow.matches ? 14 : 24, W = view.clientWidth - pad * 2, H = view.clientHeight - pad * 2;
  const mode = at !== 'map' ? 'focus' : narrow.matches ? 'list' : 'map';
  layout = mode === 'focus' ? focus(W) : mode === 'list' ? mapNarrow(W) : mapWide(H < 860);
  stage.dataset.mode = mode;
  // on a short screen the map scrolls before its words get smaller than 86%
  const to = mode === 'map' ? Math.max(Math.min(1.18, W / layout.w, H / layout.h), Math.min(.86, W / layout.w)) : 1;
  const tx = pad + Math.max(0, (W - layout.w * to) / 2), ty = pad + (narrow.matches ? 0 : Math.max(0, (H - layout.h * to) / (mode === 'map' ? 2 : 3)));
  const target = {}, sprout = {};
  for (const n of Object.values(nodes)) {
    const p = layout.pos[n.id];
    n.el.classList.toggle('card', mode === 'focus' && n.kind === 'opt' && !!p);
    if (mode === 'focus' && n.kind === 'opt' && p && !n.el.firstChild.firstChild) n.el.firstChild.innerHTML = KD_THUMB(n.id);
    n.el.inert = !p;
    if (!p) { target[n.id] = n.now ? [...n.now.slice(0, 4), 0] : [layout.w / 2, layout.h / 2, 100, 30, 0]; continue; }
    target[n.id] = [...p, 1];
    // a branch that was not showing grows out of its parent
    if (!n.now || n.now[4] < .05) { let a = n.parent; while (a && !layout.pos[a]) a = nodes[a].parent; const q = layout.pos[a]; sprout[n.id] = q ? [q[0] + q[2] / 2 - p[2] * .2, q[1] + q[3] / 2 - p[3] * .2, p[2] * .4, p[3] * .4, 0] : [p[0], p[1] + 8, p[2], p[3], 0]; }
  }
  view.style.setProperty('--h', Math.ceil(ty + layout.h * to + pad) + 'px');
  const from = {}, fromView = [stage._x ?? tx, stage._y ?? ty, scale];
  for (const n of Object.values(nodes)) from[n.id] = sprout[n.id] || n.now || target[n.id];
  const moving = Object.values(nodes).some(n => from[n.id].some((v, i) => Math.abs(v - target[n.id][i]) > .5));
  const dur = reduced.matches || !moving || !stage._x ? 0 : 560, start = performance.now(), delay = { sec: 0, root: 0, dec: 70, opt: 130 };
  cancelAnimationFrame(frame);
  const step = time => {
    let done = true;
    for (const n of Object.values(nodes)) {
      const t = dur ? Math.min(1, Math.max(0, (time - start - delay[n.kind]) / dur)) : 1, k = ease(t); if (t < 1) done = false;
      // leaving nodes are gone in the first third, so two layouts never pile up
      const c = n.now = from[n.id].map((v, i) => v + (target[n.id][i] - v) * (i === 4 ? Math.min(1, k * (target[n.id][4] ? 1.15 : 2.2)) : k));
      const s = n.el.style;
      s.transform = `translate(${c[0]}px,${c[1]}px)`; s.width = c[2] + 'px'; s.height = c[3] + 'px'; s.opacity = c[4]; s.visibility = c[4] < .02 ? 'hidden' : '';
    }
    const k = ease(dur ? Math.min(1, Math.max(0, (time - start) / dur)) : 1);
    scale = fromView[2] + (to - fromView[2]) * k; stage._x = fromView[0] + (tx - fromView[0]) * k; stage._y = fromView[1] + (ty - fromView[1]) * k;
    stage.style.transform = `translate(${stage._x}px,${stage._y}px) scale(${scale})`;
    wire();
    wires.style.opacity = dur && !done ? Math.pow(k, 6) : 1;   // branches arrive once the cards have
    if (!done) frame = requestAnimationFrame(step);
  };
  step(start);
}
/* A path through the corner points with rounded turns. */
function elbow(...pts) {
  let d = `M${pts[0]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], cut = q => { const len = Math.hypot(q[0] - b[0], q[1] - b[1]), r = Math.min(8, len / 2); return len ? [b[0] + (q[0] - b[0]) / len * r, b[1] + (q[1] - b[1]) / len * r] : b; };
    d += `L${cut(a)}Q${b} ${cut(c)}`;
  }
  return d + `L${pts.at(-1)}`;
}
/* The branches, redrawn from where the nodes are right now. */
function wire() {
  const paths = { '': '', on: '', bad: '' };
  for (const [a, b, type] of layout.edges) {
    const p = nodes[a].now, q = nodes[b].now; if (type === 'none' || q[4] < .3 || p[4] < .3) continue;
    let d;
    if (type === 'right' || type === 'left') {
      const r = type === 'right', x1 = r ? p[0] + p[2] : p[0], x2 = r ? q[0] : q[0] + q[2], y1 = p[1] + p[3] / 2, y2 = q[1] + q[3] / 2, m = (x1 + x2) / 2;
      d = `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`;
    } else if (type === 'spine') {
      const x = p[0] + 12, y2 = q[1] + q[3] / 2;
      d = elbow([x, p[1] + p[3]], [x, y2], [q[0] - 5, y2]);
    } else if (type === 'fan') {
      const x1 = p[0] + 16, x2 = q[0] + q[2] / 2, mid = q[1] - 8;
      d = elbow([x1, p[1] + p[3]], [x1, mid], [x2, mid], [x2, q[1]]);
    } else {
      const x1 = type === 'trunk' ? p[0] + (narrow.matches ? 10 : 18) : p[0] + p[2] / 2, x2 = q[0] + 16, mid = q[1] - 12;
      d = elbow([x1, p[1] + p[3]], [x1, mid], [x2, mid], [x2, q[1] - 2]);
    }
    const kind = nodes[b].kind, lit = kind === 'opt' ? E.has(picks, b) : kind === 'dec' ? !!picks[b] && E.active(E.dec[b], picks) : E.sections.find(s => s.id === b)?.decisions.some(x => picks[x.id]);
    const bad = kind === 'opt' && lit && E.against(b, picks).length;
    paths[bad ? 'bad' : lit ? 'on' : ''] += d;
  }
  for (const p of wires.children) p.setAttribute('d', paths[p.dataset.k]);
}

/* ---- what the nodes say ---- */
function label() {
  const bad = new Set(E.conflicts(picks).flatMap(c => [c.a, c.b]));
  for (const s of E.sections) {
    const mine = E.decs.filter(d => d.section === s && E.active(d, picks)), got = mine.map(d => picks[d.id]).filter(Boolean);
    const b = nodes[s.id].el, clash = got.some(i => bad.has(i)), full = got.length === mine.length;
    b.children[1].textContent = clash ? 'Has a clash' : `${got.length} of ${mine.length} picked`;
    b.classList.toggle('clash', clash); b.classList.toggle('full', full); b.setAttribute('aria-label', `${s.name}. ${b.children[1].textContent}. ${at === s.id ? 'Back to the whole map' : 'Open'}`);
    const t = $(`#tabs [data-v="${s.id}"]`); t.classList.toggle('clash', clash); t.classList.toggle('full', full && !clash); t.setAttribute('aria-label', `${s.name}, ${clash ? 'has a clash' : full ? 'done' : 'not done'}`);
  }
  for (const t of document.querySelectorAll('#tabs button')) t.setAttribute('aria-current', t.dataset.v === at ? 'page' : 'false');
  for (const d of E.decs) nodes[d.id].el.classList.toggle('idle', !E.active(d, picks));
  for (const id in E.opt) {
    const o = E.opt[id], b = nodes[id].el, on = E.has(picks, id), against = E.against(id, picks), idle = !E.active(o.d, picks);
    b.classList.toggle('on', on); b.classList.toggle('clash', on && against.length > 0); b.classList.toggle('blocked', !on && against.length > 0); b.classList.toggle('idle', idle && !against.length);
    b.setAttribute('aria-pressed', on);
    const state = against.length ? `Clashes with ${lower(against[0].other)}` : on ? 'Picked' : o.sub.length ? `Then ${o.sub.length === 1 ? 'one more choice' : o.sub.length + ' more choices'}` : ['No extra work', 'Easier build', 'More work', 'Hard build'][o.effort] || '';
    b.children[2].textContent = state;
    b.setAttribute('aria-label', `${o.name}. ${state}.${idle ? ` Part of ${o.d.parent.name}.` : ''}`);
  }
}

/* ---- the robot ---- */
function renderBot() {
  const by = Object.fromEntries(E.decs.filter(d => picks[d.id] && E.active(d, picks)).map(d => [d.id, picks[d.id]]));
  const changed = new Set([...new Set([...Object.keys(by), ...Object.keys(before)])].filter(k => by[k] !== before[k]));
  const first = !Object.keys(before).length && changed.size > 3; before = by;
  const clash = new Set(E.conflicts(picks).flatMap(c => [E.opt[c.a].d.section.id, E.opt[c.b].d.section.id]));
  const words = id => SHORT[id] ? SHORT[id] : E.opt[id] ? name(id) : ({ turret: 'Turret', hang: 'Hang' })[id];
  bot.innerHTML = KD_ROBOT(by, { focus: at === 'map' ? null : at, clash, changed: first ? new Set() : changed, label: words });
  const svg = bot.firstChild; svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', ids().length ? 'Sketch of your robot: ' + ids().map(name).join(', ') : 'An empty robot frame. Pick parts to fill it in.');
  svg.querySelectorAll('[data-s]').forEach(g => g.onclick = () => go(g.dataset.s));
  $('#empty').hidden = ids().length > 0;
}

/* ---- the side column ---- */
const link = (url, text) => { const a = el('a', null, text); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; };
const examples = id => [...(data.examples[id] || []), ...(KD_TEAM.examples?.[id] || [])];
function detail(id) {
  const o = E.opt[id], box = el('section', 'detail');
  const head = el('div', 'dhead'); head.innerHTML = KD_THUMB(id);
  const h = el('div'); h.append(el('small', null, `${o.d.section.name} · ${o.d.name}`), el('h2', null, o.name)); head.append(h); box.append(head);
  box.append(el('p', 'what', o.what));
  const dl = el('dl'), row = (k, v, cls) => { dl.append(el('dt', cls, k), el('dd', cls, v)); };
  row('Watch out', o.watch);
  row('Effort', ['None added', 'Low', 'Medium', 'High'][o.effort] || 'Unknown');
  row('Adds', [o.motors && `${o.motors} motor${o.motors > 1 ? 's' : ''}`, o.servos && `${o.servos} servo${o.servos > 1 ? 's' : ''}`].filter(Boolean).join(', ') || 'No motors or servos');
  for (const [a, b, why] of E.goesWith) if (a === id || b === id) row('Pairs with ' + lower(a === id ? b : a), why);
  for (const c of E.against(id, picks)) row('Clashes with ' + lower(c.other), c.why, 'bad');
  box.append(dl, el('p', 'guess', o.team ? 'Added by your team.' : 'Our guess from general FTC knowledge, not match data. Have a builder check it.'));
  const ex = el('div', 'examples'); ex.append(el('h3', null, 'See a real one'));
  const list = examples(id);
  if (list.length) for (const x of list) { const li = el('p'); li.append(link(x.url, x.label)); if (x.shows) li.append(el('small', null, x.shows)); ex.append(li); }
  else ex.append(el('p', 'guess', 'No public example linked yet.'));
  box.append(ex);
  if (narrow.matches) { const b = el('button', 'btn', E.has(picks, id) ? 'Remove' : 'Pick this'); b.type = 'button'; b.onclick = () => toggle(id); box.append(b); }
  return box;
}
function summary() {
  const box = el('section', 'summary'); box.setAttribute('aria-label', 'Does it fit together');
  const clashes = E.conflicts(picks), over = E.over(picks), open = E.open(picks), n = ids().length;
  const verdict = el('h2', clashes.length || over.length ? 'bad' : null, clashes.length || over.length ? (clashes.length + over.length === 1 ? 'One thing clashes' : `${clashes.length + over.length} things clash`) : !n ? 'Nothing picked yet' : open.length ? 'No clashes so far' : 'It fits together');
  box.append(verdict);
  if (!n) box.append(el('p', 'what', 'Press any part on the map to add it. Open a section to compare moving drawings.'));
  for (const c of clashes) {
    const d = el('div', 'clashrow'); d.append(el('b', null, `${name(c.a)} + ${lower(c.b)}`), el('p', null, c.why + ' (our guess)'));
    const act = el('div'); for (const id of [c.a, c.b]) { const b = el('button', 'btn small', 'Remove ' + lower(id)); b.type = 'button'; b.onclick = () => toggle(id); act.append(b); }
    d.append(act); box.append(d);
  }
  for (const o of over) { const d = el('div', 'clashrow'); d.append(el('b', null, `Too many ${o.kind}`), el('p', null, `About ${o.used}, and the limit is ${o.limit}. Uses them: ${E.picked(picks).filter(x => x[o.kind]).map(x => `${lower(x.id)} ${x[o.kind]}`).join(', ')}.`)); box.append(d); }
  const budget = E.budget(picks), meters = el('div', 'meters');
  for (const kind of ['motors', 'servos']) {
    const used = budget[kind], max = E.limits[kind], m = el('div', 'meter' + (used > max ? ' bad' : ''));
    m.append(el('span', null, kind === 'motors' ? 'Motors' : 'Servos'), el('output', null, `${used} of ${max}`));
    const bar = el('i'); for (let i = 0; i < Math.max(max, used); i++) bar.append(el('s', i < used ? i < max ? 'used' : 'over' : ''));
    m.append(bar); meters.append(m);
  }
  box.append(meters);
  const src = el('p', 'guess'); src.append('Counts per part are our guess. Limits: ', link(data.limitSource || '#', '2025-26 game manual'), '. Check this season’s.'); box.append(src);
  if (open.length && !clashes.length) { const fits = E.count(picks), line = el('p', 'fits'); line.append(el('b', null, fits.toLocaleString('en-US')), fits === 1 ? ' build still fits our clash rules.' : ' builds still fit our clash rules.'); box.append(line); }
  const acts = el('div', 'acts');
  if (open.length && !clashes.length) {
    const b = el('button', 'btn main', n ? 'Fill in the rest' : 'Fill in a simple one'); b.type = 'button'; b.id = 'fill';
    b.onclick = () => { const next = E.fill(picks); if (next) replaceAll(next, `Filled ${Object.keys(next).length - n} choices with the lowest-effort parts that fit.`); else { say = 'Nothing fits within the limits. Drop a part and try again.'; renderSide(); } };
    acts.append(b);
  }
  if (undo) { const b = el('button', 'btn', 'Undo'); b.type = 'button'; b.onclick = () => { picks = undo; undo = null; say = ''; draw(); }; acts.append(b); }
  if (n) { const b = el('button', 'btn quiet', 'Start over'); b.type = 'button'; b.onclick = () => replaceAll({}, 'Cleared.'); acts.append(b); }
  box.append(acts);
  if (say) box.append(el('p', 'guess', say));
  return box;
}
function starts() {
  const box = el('section', 'starts'); box.append(el('h2', null, 'Start from a kind of robot'));
  for (const s of data.starts) {
    const b = el('button', 'start'); b.type = 'button'; b.append(el('b', null, s.name), el('small', null, s.blurb));
    b.onclick = () => { at = 'map'; replaceAll(E.fromIds(s.picks), `Loaded “${s.name}”. Change anything.`); side.scrollTop = 0; };
    const item = el('div', 'startrow'); item.append(b); if (s.real) item.append(link(s.real.url, s.real.label)); box.append(item);
  }
  return box;
}
function robotFile() {
  const box = el('section', 'file'); box.append(el('h2', null, 'Your robot file'), el('p', 'guess', 'Save your picks as robot.json, or open one.'));
  const acts = el('div', 'acts'), save_ = el('button', 'btn', 'Save robot.json'), open = el('button', 'btn', 'Open'), input = el('input');
  save_.type = open.type = 'button'; input.type = 'file'; input.accept = '.json,application/json'; input.hidden = true;
  save_.onclick = () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ picks: ids() }, null, 2) + '\n'], { type: 'application/json' })); a.download = 'robot.json'; a.click(); URL.revokeObjectURL(a.href); };
  open.onclick = () => input.click();
  input.onchange = async () => { try { const j = JSON.parse(await input.files[0].text()); if (!Array.isArray(j.picks)) throw 0; replaceAll(E.fromIds(j.picks), 'Opened your robot file.'); } catch { say = 'That file is not a K Design robot.json.'; renderSide(); } };
  acts.append(save_, open, input); box.append(acts); return box;
}
function renderSide() {
  const phone = narrow.matches, keep = side.contains(document.activeElement) ? document.activeElement.textContent : null;
  side.replaceChildren(...(look && !phone ? [detail(look), summary()] : [summary()]), starts(), robotFile(), about());
  if (look !== side._look) side.scrollTop = 0; side._look = look;
  if (keep) [...side.querySelectorAll('button')].find(b => b.textContent === keep)?.focus();
  sheet.replaceChildren(); sheet.hidden = !(phone && look);
  if (phone && look) { const x = el('button', 'btn quiet close', 'Close'); x.type = 'button'; x.onclick = () => { look = null; renderSide(); }; sheet.append(x, detail(look)); }
  renderPeek();
  $('#live').textContent = `${E.conflicts(picks).length} clashes. ${ids().length} parts picked. ${say}`;
}
function about() {
  const box = el('footer'); const p = el('p');
  p.append('K Design is part of K Suite, by Kalipso Robotics 23346. The sketches are ideas, not CAD. Not affiliated with FIRST.');
  box.append(p);
  if (data.sources.length) { const d = el('details'); d.append(el('summary', null, 'Sources')); for (const s of data.sources) { const q = el('p'); q.append(link(s.url, s.label)); if (s.says) q.append(el('small', null, s.says)); d.append(q); } box.append(d); }
  return box;
}

/* On a phone the verdict is far below, so a small bar keeps it in view. */
function renderPeek() {
  const bad = E.conflicts(picks).length + E.over(picks).length, b = E.budget(picks), n = ids().length;
  const bar = $('#peek'); bar.hidden = !narrow.matches || !n || !!look;
  bar.className = bad ? 'bad' : ''; bar.textContent = `${bad ? (bad === 1 ? '1 clash' : bad + ' clashes') : 'No clashes'} · ${b.motors}/${E.limits.motors} motors · ${b.servos}/${E.limits.servos} servos`;
}
$('#peek').onclick = () => side.firstElementChild.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'center' });
$('#big').onclick = () => { const on = document.body.classList.toggle('big'); $('#big').textContent = on ? 'Back to the map' : 'Look closer'; if (!on) arrange(); };
function draw() { label(); arrange(); renderBot(); renderSide(); save(); }

/* ---- what Copy to agent packs: picks and facts, no names and no paths ---- */
function pack() {
  const c = E.conflicts(picks), b = E.budget(picks);
  return ['# FTC robot idea from K Design ' + data.version, 'These are design choices, not measured results. Effort, watch-outs, clash rules and motor/servo counts are guesses that need a builder to check them.', '',
    '## Picks', ...E.decs.filter(d => E.active(d, picks)).map(d => `- ${d.section.name} / ${d.name}: ${picks[d.id] ? `${name(picks[d.id])}. Watch out: ${E.opt[picks[d.id]].watch}` : 'NOT DECIDED'}`), '',
    '## Clashes', ...(c.length ? c.map(x => `- ${name(x.a)} + ${name(x.b)}: ${x.why}`) : ['- none under these rules']), '',
    `## Budget (guess)`, `- motors ${b.motors} of ${E.limits.motors}, servos ${b.servos} of ${E.limits.servos}`, '',
    '## Settings', `- team additions: ${Object.keys(KD_TEAM).length ? Object.keys(KD_TEAM).join(', ') : 'none'}`, `- picks as robot.json: ${JSON.stringify({ picks: ids() })}`, '',
    '## Task', 'Check the clash rules that apply to this robot, list its three riskiest parts and give the cheapest test for each. Say "unknown" where there is no source.'].join('\n');
}

/* ---- start ---- */
for (const s of [{ id: 'map', name: 'Whole map' }, ...E.sections]) { const b = el('button', null, s.name); b.type = 'button'; b.dataset.v = s.id; b.onclick = () => go(s.id); $('#tabs').append(b); }
for (const k of ['', 'on', 'bad']) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.dataset.k = k; if (k) p.setAttribute('class', k); wires.append(p); }
build(); const had = load(); kCopy($('#copy'), pack); draw();
document.fonts?.ready.then(arrange);
let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { arrange(); renderSide(); }, 80); });
addEventListener('hashchange', () => { load(); draw(); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (document.body.classList.contains('big')) $('#big').click(); else if (look && narrow.matches) { look = null; renderSide(); } else if (at !== 'map') { const was = at; go('map'); nodes[was].el.focus({ preventScroll: true }); } return; }
  const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key], from = document.activeElement?.closest?.('#stage .node');
  if (!dir || !from) return;
  e.preventDefault();
  const mid = id => { const c = nodes[id].now; return [c[0] + c[2] / 2, c[1] + c[3] / 2]; }, a = mid(from.dataset.id);
  let best, score = Infinity;
  for (const id in layout.pos) { if (nodes[id].el.tagName !== 'BUTTON' || id === from.dataset.id) continue; const b = mid(id), along = (b[0] - a[0]) * dir[0] + (b[1] - a[1]) * dir[1], off = Math.abs((b[0] - a[0]) * dir[1]) + Math.abs((b[1] - a[1]) * dir[0]); if (along > 4 && along + off * 2.5 < score) { score = along + off * 2.5; best = id; } }
  if (best) nodes[best].el.focus();
});
if (!had && location.protocol.startsWith('http')) fetch('robot.json').then(r => r.json()).then(j => { if (j.picks?.length && !ids().length) { picks = E.fromIds(j.picks); draw(); } }).catch(() => {});
})();
