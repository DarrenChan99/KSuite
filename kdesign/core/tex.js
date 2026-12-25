/* The small part of LaTeX that our equations use, turned into MathML so the browser draws it. No library.
   Anything it does not know is shown as plain text, and check.mjs fails on it. */
(() => {
const SYM = { alpha: 'α', beta: 'β', eta: 'η', theta: 'θ', tau: 'τ', mu: 'μ', omega: 'ω', pi: 'π', phi: 'φ', varphi: 'φ', delta: 'δ', Delta: 'Δ', lambda: 'λ' };
const OPS = { cdot: '·', times: '×', le: '≤', ge: '≥', approx: '≈', sum: '∑' };
const FN = new Set(['cos', 'sin', 'tan', 'min']);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function parse(src, bad) {
  const t = src.match(/\\[a-zA-Z]+|\\.|[0-9]+(?:\.[0-9]+)?|\S/g) || []; let i = 0;
  const group = () => { if (t[i] !== '{') return atom(); i++; const r = row('}'); i++; return r; };
  function atom() {
    const x = t[i++];
    if (x === undefined) return '<mrow></mrow>';
    if (x === '{') { const r = row('}'); i++; return r; }
    if (/^[0-9]/.test(x)) return `<mn>${x}</mn>`;
    if (/^[a-zA-Z]$/.test(x)) return `<mi>${x}</mi>`;
    if (x[0] !== '\\') return `<mo>${esc(x)}</mo>`;
    const c = x.slice(1);
    if (c === 'frac') { const a = group(), b = group(); return `<mfrac>${a}${b}</mfrac>`; }
    if (c === 'sqrt') return `<msqrt>${group()}</msqrt>`;
    if (c === 'vec') return `<mover>${group()}<mo>→</mo></mover>`;
    if (c === 'left' || c === 'right') return `<mo stretchy="true">${esc(t[i++])}</mo>`;
    if (c === 'quad') return '<mspace width="1.4em"/>';
    if (c === ',' || c === ';') return `<mspace width="${c === ';' ? '.8' : '.25'}em"/>`;
    if (FN.has(c)) return `<mi mathvariant="normal">${c}</mi><mspace width=".17em"/>`;
    if (SYM[c]) return `<mi>${SYM[c]}</mi>`;
    if (OPS[c]) return `<mo>${OPS[c]}</mo>`;
    bad.push(x); return `<mtext>${esc(x)}</mtext>`;
  }
  function row(end) {
    let out = '';
    while (i < t.length && t[i] !== end) {
      let base = atom(), sub, sup;
      while (t[i] === '_' || t[i] === '^') { const k = t[i++]; if (k === '_') sub = group(); else sup = group(); }
      const under = base === '<mo>∑</mo>';
      if (sub && sup) base = under ? `<munderover>${base}${sub}${sup}</munderover>` : `<msubsup>${base}${sub}${sup}</msubsup>`;
      else if (sub) base = `<msub>${base}${sub}</msub>`; else if (sup) base = `<msup>${base}${sup}</msup>`;
      out += base;
    }
    return `<mrow>${out}</mrow>`;
  }
  return row();
}
const mathml = src => `<math display="block">${parse(src, [])}</math>`;
mathml.unknown = src => { const bad = []; parse(src, bad); return bad; };
globalThis.KD_TEX = mathml;
})();
