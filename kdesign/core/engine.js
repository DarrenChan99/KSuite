/* Pure logic: no page, so check.mjs can run it. picks is { decisionId: optionId }. */
(() => {
function make(data, team = {}) {
  const sections = structuredClone(data.sections), opt = {}, dec = {};
  const walk = (d, section, parent) => {
    dec[d.id] = d; d.section = section; d.parent = parent;
    for (const x of team.options?.[d.id] || []) if (!d.options.some(o => o.id === x.id)) d.options.push({ what: '', watch: 'unknown', effort: 1, motors: 0, servos: 0, ...x, sub: x.sub || [], team: true });
    for (const o of d.options) { opt[o.id] = o; o.d = d; o.sub.forEach(s => walk(s, section, o)); }
  };
  sections.forEach(s => s.decisions.forEach(d => walk(d, s, null)));
  const known = ([a, b]) => opt[a] && opt[b];
  const clashes = [...data.clashes, ...(team.clashes || [])].filter(known), goesWith = [...data.goesWith, ...(team.goesWith || [])].filter(known);
  const limits = { ...data.limits, ...team.limits }, decs = Object.values(dec);

  const active = (d, P) => !d.parent || (P[d.parent.d.id] === d.parent.id && active(d.parent.d, P));
  const picked = (P) => decs.filter(d => active(d, P) && P[d.id]).map(d => opt[P[d.id]]);
  /* Drop unknown ids, and sub-picks whose parent is no longer picked. */
  const clean = (P) => Object.fromEntries(decs.filter(d => opt[P[d.id]]?.d === d && active(d, P)).map(d => [d.id, P[d.id]]));
  const fromIds = (ids) => clean(Object.fromEntries(ids.filter(i => opt[i]).map(i => [opt[i].d.id, i])));
  const has = (P, id) => P[opt[id].d.id] === id && active(opt[id].d, P);
  const conflicts = (P) => clashes.filter(([a, b]) => has(P, a) && has(P, b)).map(([a, b, why]) => ({ a, b, why }));
  /* What would clash with o if it were picked now. */
  const against = (o, P) => clashes.filter(c => c[0] === o || c[1] === o).map(c => ({ other: c[0] === o ? c[1] : c[0], why: c[2] })).filter(({ other }) => opt[other].d !== opt[o].d && has(P, other));
  const budget = (P) => picked(P).reduce((n, o) => ({ motors: n.motors + o.motors, servos: n.servos + o.servos }), { motors: 0, servos: 0 });
  const over = (P) => Object.entries(budget(P)).filter(([k, v]) => v > limits[k]).map(([kind, used]) => ({ kind, used, limit: limits[kind] }));
  const open = (P) => decs.filter(d => active(d, P) && !P[d.id]);

  const inClash = new Set(clashes.flatMap(c => [c[0], c[1]]));
  const top = sections.flatMap(s => s.decisions);
  const blocked = (id, P) => clashes.some(([a, b]) => (a === id && has(P, b)) || (b === id && has(P, a)));
  /* How many complete builds still fit the clash rules, keeping what is already picked. */
  function count(P) {
    let mul = 1;
    const search = top.filter(d => {
      if (d.options.every(o => !inClash.has(o.id) && !o.sub.length)) { mul *= P[d.id] ? 1 : d.options.length; return false; }
      return true;
    });
    const Q = {}; let n = 0;
    const go = (q) => {
      if (!q.length) { n++; return; }
      const [d, ...rest] = q;
      for (const o of d.options) {
        if ((P[d.id] && P[d.id] !== o.id) || blocked(o.id, Q)) continue;
        Q[d.id] = o.id; go([...o.sub, ...rest]); delete Q[d.id];
      }
    };
    go(search);
    return n * mul;
  }
  /* Finish the build with the least total effort that has no clash and stays inside the motor and servo limits. null if none. */
  function fill(P) {
    const Q = {}; let best = null;
    const go = (q, e, m, s) => {
      if (best && e >= best.e) return;
      if (m > limits.motors || s > limits.servos) return;
      if (!q.length) { best = { e, P: { ...Q } }; return; }
      const [d, ...rest] = q;
      for (const o of d.options) {
        if ((P[d.id] && P[d.id] !== o.id) || blocked(o.id, Q)) continue;
        Q[d.id] = o.id; go([...o.sub, ...rest], e + o.effort, m + o.motors, s + o.servos); delete Q[d.id];
      }
    };
    go(top, 0, 0, 0);
    return best && best.P;
  }
  return { sections, opt, dec, decs, clashes, goesWith, limits, active, picked, clean, fromIds, has, conflicts, against, budget, over, open, count, fill };
}
globalThis.KD_ENGINE = make;
})();
