// Library search. No library: aliases, titles, headings and words, with typos forgiven, and problems matched in plain words.
// Pure, so scripts/search.test.mjs can hold it to real queries.

/** @typedef {{ url: string, title: string, desc: string, topic: string, sub: string, aliases: string[], heads: string[], words: string }} Doc */

const DULL = new Set('a an and are as at be but by can cant do does doesnt dont for from get gets has have how i im in is it its keep keeps me my not of off on or our out robot so some the then there this to too use very we what when where why with wont work working'.split(' '));
export const plain = (/** @type {string} */ s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9*]+/g, ' ').trim();
/** drifting, drifts and drift are one word. */
const stem = w => w.length > 4 ? w.replace(/(ing|es|ed|s)$/, '').replace(/([b-df-hj-np-tv-z])\1$/, '$1') : w.length > 3 ? w.replace(/s$/, '') : w;
const words = s => plain(s).split(' ').filter(w => w && !DULL.has(w)).map(stem);
/** Edits between two words, a swap of neighbours counting as one. */
export function far(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) { d[i] = [i]; for (let j = 1; j <= b.length; j++) { d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + +(a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); } }
  return d[a.length][b.length];
}
/** How well a typed word matches one of these: 1 the same, less for the start of a word or a typo. */
function hit(q, list, typing) {
  let best = 0;
  for (const w of list) {
    if (w === q) return 1;
    if (typing && q.length > 1 && w.startsWith(q)) best = Math.max(best, 0.8);
    else if (q.length > 3 && w.length > 3 && far(q, w) <= (q.length > 7 ? 2 : 1)) best = Math.max(best, 0.6);
  }
  return best;
}

/** @param {Doc[]} docs @param {import('./problems.mjs').Problem[]} problems */
export function searcher(docs, problems) {
  const pages = docs.map(d => ({ d, title: words(d.title), alias: d.aliases.flatMap(words), head: d.heads.flatMap(words), desc: words(d.desc), body: d.words.split(' ').map(stem), names: d.aliases.map(plain) }));
  const known = problems.map(p => ({ p, says: [p.say, ...p.also].map(s => ({ s: plain(s), w: words(s) })) }));
  const bySlug = new Map(docs.filter(d => d.url.startsWith('/library/')).map(d => [d.url.split('/').filter(Boolean).pop(), d]));

  return function search(/** @type {string} */ query) {
    const q = plain(query), qw = words(query).length ? words(query) : q.split(' ').filter(Boolean);
    if (!q) return { problems: [], pages: [], first: /** @type {'pages'|'problems'} */ ('pages') };
    const typing = i => i === qw.length - 1;

    const found = pages.map(x => {
      let score = 0, why = '', top = 0, matched = 0;
      qw.forEach((w, i) => {
        const at = /** @type {[number, string, string[]][]} */ ([[10, 'name', x.alias], [9, 'title', x.title], [4, 'section', x.head], [3, 'summary', x.desc], [1, 'text', x.body]]);
        let best = 0, where = '';
        // Typos are forgiven in names and titles. In running text a near miss is usually another word.
        for (const [weight, name, list] of at) { const h = name === 'text' ? +list.includes(w) : hit(w, list, typing(i)); if (h * weight > best) { best = h * weight; where = name; } }
        if (best) { matched++; score += best; if (best > top) { top = best; why = where === 'text' ? `The page mentions “${w}”` : where === 'section' ? `Has a section on “${x.d.heads.find(h => hit(w, words(h), true)) ?? w}”` : where === 'summary' ? x.d.desc : where === 'title' ? 'In the title' : `Also called “${x.d.aliases.find(a => hit(w, words(a), true)) ?? w}”`; } }
      });
      score *= (matched / qw.length) ** 2;
      // A whole name typed, or a whole name inside a longer question.
      const exact = x.d.aliases.find((a, i) => x.names[i] === q), inside = x.d.aliases.find((a, i) => ` ${q} `.includes(` ${x.names[i]} `));
      if (exact) { score += 1000; why = `Also called “${exact}”`; }
      else if (plain(x.d.title) === q) score += 900;
      else if (inside) { score += 12 * plain(inside).split(' ').length; why = `Also called “${inside}”`; }
      else { const near = x.d.aliases.find((a, i) => q.length > 3 && far(x.names[i], q) <= (q.length > 7 ? 2 : 1)); if (near) { score += 60; why = `Also called “${near}”`; } }
      return { url: x.d.url, title: x.d.title, topic: [x.d.topic, x.d.sub].filter(Boolean).join(', '), why, score, exact: !!exact };
    }).filter(r => r.score >= 1.5).sort((a, b) => b.score - a.score).slice(0, 8);

    const ill = known.map(k => {
      let score = 0, said = '';
      for (const { s, w } of k.says) {
        const got = qw.reduce((n, v, i) => n + hit(v, w, typing(i)), 0), of = got / qw.length, back = got / w.length;
        const n = s === q ? 10 : got >= 1.2 || qw.length === 1 && got >= 0.8 ? of * of * (0.5 + back) * Math.min(got, 3) : 0;
        if (n > score) { score = n; said = s; }
      }
      return { ...k.p, score, said, causes: k.p.causes.map(([cause, test, page]) => { const d = bySlug.get(page ?? ''); return { cause, test, url: d?.url, title: d?.title, topic: d?.topic }; }).filter(c => c.url) };
    }).filter(p => p.score >= 0.75 && p.causes.length).sort((a, b) => b.score - a.score).slice(0, 2);
    // Problems go first when the words read like one. A page's own name always wins.
    const first = /** @type {'pages'|'problems'} */ (!found[0]?.exact && ill.length && ill[0].score >= 0.9 && (qw.length > 1 || !found[0] || found[0].score < 9) ? 'problems' : 'pages');
    return { problems: ill, pages: found, first };
  };
}
/** The order a reader meets the links in. */
export const order = r => [...new Set((r.first === 'problems' ? [...r.problems.flatMap(p => p.causes.map(c => c.url)), ...r.pages.map(p => p.url)] : [...r.pages.map(p => p.url), ...r.problems.flatMap(p => p.causes.map(c => c.url))]))];
