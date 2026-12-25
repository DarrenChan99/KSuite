// Films the real tools for the READMEs, as animated WebP. Needs Playwright and img2webp (brew install webp).
//   node design/readme/film.mjs dash           K Dash's built page, in demo mode
//   node design/readme/film.mjs load <url>     K Load's test page, already running with a pretend robot
import http from 'node:http'; import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { extname, join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), root = fileURLToPath(new URL('../..', import.meta.url)), [what, url] = process.argv.slice(2), ui = process.env.KDASH_UI ?? join(root, 'dash/ui/dist');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = q.url.split('?')[0], f = join(ui, p === '/' ? 'index.html' : p); if (!existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': type[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f)); }).listen(0); await new Promise(r => srv.once('listening', r));
const W = 1200, H = what === 'dash' ? 700 : 640, b = await chromium.launch(), c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.on('pageerror', e => { throw e; });
await p.goto(what === 'dash' ? `http://localhost:${srv.address().port}/?demo` : url); await p.waitForTimeout(what === 'dash' ? 2600 : 1200);
// The recording has no mouse of its own.
await p.evaluate(() => { const m = document.createElement('div'); m.innerHTML = '<svg width="22" height="26" viewBox="0 0 22 26"><path d="M2 1.500v18.500l4.800-4.300 3.100 7.600 3.700-1.600-3.100-7.300h6.500z" fill="#fff" stroke="#111" stroke-width="1.500"/></svg>'; m.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;pointer-events:none;transition:translate .5s cubic-bezier(.3,0,.2,1);translate:600px 420px'; m.id = 'mouse'; document.body.append(m); });
const wait = ms => p.waitForTimeout(ms), click = async (l, x = .5) => { const r = await l.boundingBox(); await p.evaluate(([x, y]) => { document.getElementById('mouse').style.translate = `${x}px ${y}px`; }, [r.x + r.width * x, r.y + r.height * .55]); await wait(560); await l.click({ position: { x: r.width * x, y: r.height * .55 } }); };
const tmp = mkdtempSync(join(tmpdir(), 'film-')), frames = [], cdp = await c.newCDPSession(p);
cdp.on('Page.screencastFrame', f => { frames.push({ t: f.metadata.timestamp, d: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 3 });
if (what === 'dash') {
  await wait(700); await click(p.getByRole('button', { name: /^Why does the speed/ })); await p.getByRole('button', { name: 'Apply' }).waitFor({ timeout: 15000 }); await wait(1500); await click(p.getByRole('button', { name: 'Apply' })); await wait(4200); await click(p.locator('.k-copy')); await wait(2600);
} else {
  const until = async (id, re) => { for (let i = 0; i < 300; i++) { if (re.test(await p.textContent('#' + id))) return; await wait(60); } throw Error(`never saw ${re} in #${id}`); };
  await wait(500); await p.selectOption('#pick', 'Say something new'); await click(p.locator('#send')); await until('said', /running on the robot/); await wait(1300);
  await p.selectOption('#pick', 'Crash the whole app when it loads'); await wait(500); await click(p.locator('#send')); await until('log', /went back|not stay up/); await wait(2600);
}
await cdp.send('Page.stopScreencast'); await b.close(); srv.close();
// At most 12 pictures a second.
const keep = []; for (const f of frames) if (!keep.length || f.t - keep.at(-1).t >= .08) keep.push(f);
const args = ['-loop', '0', '-min_size', '-mixed']; keep.forEach((f, i) => { const n = join(tmp, `${String(i).padStart(4, '0')}.png`); writeFileSync(n, Buffer.from(f.d, 'base64')); args.push('-lossy', '-q', '62', '-m', '3', '-d', String(Math.max(20, Math.round(((keep[i + 1]?.t ?? f.t + 1.6) - f.t) * 1000))), n); });
const out = join(root, `design/readme/${what === 'dash' ? 'kdash' : 'kload'}/demo.webp`); execFileSync('img2webp', [...args, '-o', out]); if (process.env.KEEP) console.log(tmp); else rmSync(tmp, { recursive: true }); console.log(out, keep.length, 'pictures,', (keep.at(-1).t - keep[0].t).toFixed(1), 's');
