#!/usr/bin/env node
// kdraw <spec.json> [--out dir]   builds .excalidraw, .svg, .png, runs the checks. Exit 1 if any check fails.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
import { check } from './check.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), cache = path.join(root, '.cache');
const V = '#5f4bb0', INK = '#1e1e1e';

async function setup() {
  const { build } = await import('esbuild'); fs.mkdirSync(cache, { recursive: true });
  await build({ stdin: { contents: `import {convertToExcalidrawElements as conv,exportToSvg,serializeAsJSON} from '@excalidraw/excalidraw';window.K={conv,exportToSvg,serializeAsJSON};`, resolveDir: root }, bundle: true, minify: true, format: 'iife', outfile: path.join(cache, 'x.js'), define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' }, loader: { '.woff2': 'dataurl', '.css': 'empty' }, logLevel: 'error' });
}
async function texSvg(tex, scale) {
  const [{ mathjax }, { TeX }, { SVG }, { liteAdaptor }, { RegisterHTMLHandler }, { AllPackages }] = await Promise.all(['mathjax.js', 'input/tex.js', 'output/svg.js', 'adaptors/liteAdaptor.js', 'handlers/html.js', 'input/tex/AllPackages.js'].map(m => import('mathjax-full/js/' + m)));
  const ad = liteAdaptor(); RegisterHTMLHandler(ad);
  const node = mathjax.document('', { InputJax: new TeX({ packages: AllPackages }), OutputJax: new SVG({ fontCache: 'none' }) }).convert(tex, { display: true });
  let s = ad.innerHTML(node); if (/data-mjx-error/.test(s)) throw Error('Bad LaTeX: ' + tex);
  const w = parseFloat(s.match(/width="([\d.]+)ex/)[1]) * scale, h = parseFloat(s.match(/height="([\d.]+)ex/)[1]) * scale;
  s = s.replace(/width="[\d.]+ex"/, `width="${w}"`).replace(/height="[\d.]+ex"/, `height="${h}"`).replace(/currentColor/g, INK);
  return { w, h, url: 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64') };
}
const mid = (b, side) => ({ left: [b.x, b.y + b.height / 2], right: [b.x + b.width, b.y + b.height / 2], top: [b.x + b.width / 2, b.y], bottom: [b.x + b.width / 2, b.y + b.height] })[side];
const facing = (a, b) => { const dx = b[0] - a.x - a.width / 2, dy = b[1] - a.y - a.height / 2; return Math.abs(dx) / a.width > Math.abs(dy) / a.height ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'bottom' : 'top'; };
const off = { left: [-8, 0], right: [8, 0], top: [0, -8], bottom: [0, 8] };

export async function compile(spec) {
  const files = {}, els = [], by = {};
  for (const e of spec.elements) {
    if (e.type !== 'arrow' && e.type !== 'math') by[e.id] = { width: 100, height: 60, ...e };
    if (e.type === 'math') { const m = await texSvg(e.tex, (e.size || 22) * .46); files[e.id] = { id: e.id, mimeType: 'image/svg+xml', dataURL: m.url, created: 1, lastRetrieved: 1 }; by[e.id] = { type: 'image', id: e.id, fileId: e.id, status: 'saved', x: e.center ? e.x - m.w / 2 : e.x, y: e.y, width: m.w, height: m.h, scale: [1, 1] }; }
  }
  for (const e of spec.elements) {
    if (e.type !== 'arrow') { const { zone, on, tex, center, ...x } = by[e.id]; els.push({ strokeColor: INK, roughness: 1, strokeWidth: 2, fillStyle: 'solid', ...(x.type === 'rectangle' ? { roundness: { type: 3 } } : {}), ...x, ...(x.type === 'text' ? { fontFamily: x.fontFamily ?? 5, fontSize: x.fontSize ?? 20 } : {}), ...(x.label ? { label: { fontFamily: 5, fontSize: 20, strokeColor: INK, ...x.label } } : {}) }); continue; }
    let P;
    if (e.from) {
      const A = by[e.from], B = by[e.to]; if (!A || !B) throw Error(`${e.id}: no element ${A ? e.to : e.from}`);
      const via = e.via || [], ca = [A.x + A.width / 2, A.y + A.height / 2], cb = [B.x + B.width / 2, B.y + B.height / 2];
      const s = e.sides?.[0] || facing(A, via[0] || cb), t = e.sides?.[1] || facing(B, via.at(-1) || ca), a = mid(A, s), b = mid(B, t);
      P = [[a[0] + off[s][0], a[1] + off[s][1]], ...via, [b[0] + off[t][0], b[1] + off[t][1]]];
    } else P = e.points;
    const { from, to, via, sides, free, over, points, label, ...x } = e;
    els.push({ strokeColor: INK, strokeWidth: 2, roughness: 1, ...x, x: P[0][0], y: P[0][1], points: P.map(p => [p[0] - P[0][0], p[1] - P[0][1]]), _bind: from && [from, to], ...(label ? { label: { fontFamily: 5, fontSize: 18, strokeColor: x.strokeColor || INK, ...label } } : {}) });
  }
  return { els, files };
}

export async function run(specPath, outDir) {
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8')), name = path.basename(specPath, '.json');
  if (!fs.existsSync(path.join(cache, 'x.js'))) await setup();
  const { els, files } = await compile(spec), { chromium } = await import('playwright');
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!DOCTYPE html><meta charset=utf-8><script>window.EXCALIDRAW_ASSET_PATH="/a/"</script><script src="/x.js"></script>'); const base = u === '/x.js' ? cache : path.join(root, 'node_modules/@excalidraw/excalidraw/dist/prod'), f = path.join(base, u.replace(/^\/a\//, '')); if (!f.startsWith(base) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200).end(fs.readFileSync(f)); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const br = await chromium.launch(); let res;
  try {
    const pg = await br.newPage(); await pg.goto(`http://127.0.0.1:${srv.address().port}/`);
    res = await pg.evaluate(async ({ els, files }) => {
      // Real font first: text is measured with it, so a fallback font would make every size wrong.
      const probe = K.conv([{ type: 'text', x: 0, y: 0, fontFamily: 5, text: Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '°±×→←↑↓·' }]);
      const css = (await K.exportToSvg({ elements: probe, files: {} })).outerHTML.match(/@font-face\s*{[^}]*}/g) || [];
      const st = document.createElement('style'); st.textContent = css.join('\n'); document.head.append(st); await Promise.all([...document.fonts].map(f => f.load()));
      if (!css.length || !document.fonts.check('20px Excalifont')) throw Error('Excalifont did not load');
      let out = K.conv(els.map(({ _bind, ...e }) => e), { regenerateIds: false });
      const by = Object.fromEntries(out.map(e => [e.id, e]));
      els.filter(e => e._bind).forEach(e => { const [a, b] = e._bind; by[e.id] = Object.assign(by[e.id], { startBinding: { elementId: a, focus: 0, gap: 8 }, endBinding: { elementId: b, focus: 0, gap: 8 } }); for (const s of [a, b]) by[s].boundElements = [...(by[s].boundElements || []), { type: 'arrow', id: e.id }]; });
      const appState = { exportBackground: true, viewBackgroundColor: '#ffffff' };
      const svg = (await K.exportToSvg({ elements: out, files, appState, exportPadding: 24 })).outerHTML;
      return { out, svg, json: K.serializeAsJSON(out, appState, files, 'local') };
    }, { els, files });
    fs.mkdirSync(outDir, { recursive: true }); const o = path.join(outDir, name);
    fs.writeFileSync(o + '.excalidraw', res.json); fs.writeFileSync(o + '.svg', res.svg);
    const [, w, h] = res.svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); const p2 = await br.newPage({ viewport: { width: Math.ceil(+w), height: Math.ceil(+h) }, deviceScaleFactor: 2 });
    await p2.setContent(`<style>body{margin:0}svg{display:block}</style>${res.svg}`); await p2.evaluate(() => document.fonts.ready); await p2.screenshot({ path: o + '.png' });
  } finally { await br.close(); srv.close(); }
  const problems = check(res.out, spec, f => { const p = path.resolve(path.dirname(specPath), f); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; });
  fs.writeFileSync(path.join(outDir, name + '.check.json'), JSON.stringify({ pass: !problems.length, message: spec.message, problems }, null, 2));
  return problems;
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), i = a.indexOf('--out'), out = i >= 0 ? a.splice(i, 2)[1] : 'out';
  if (a[0] === 'setup') { await setup(); console.log('ready'); } else {
    let n = 0; for (const f of a) { const p = await run(f, out); n += p.length; console.log(`${p.length ? 'FAIL' : 'PASS'} ${f}`); p.forEach(x => console.log(`  [${x.rule}] ${x.msg}`)); }
    process.exit(n ? 1 : 0);
  }
}
