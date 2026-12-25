// Draws the banners at the top of the KDash and KLoad READMEs, light and dark, and the 1280 x 640 link preview.
//   node design/readme/banner.mjs [quick]     Needs Playwright and dash/ui/node_modules.
import http from 'node:http'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { extname } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), root = fileURLToPath(new URL('../..', import.meta.url)), quick = process.argv[2] === 'quick';
const type = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = root + decodeURI(q.url.split('?')[0]).slice(1); if (!existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': type[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f)); }).listen(0);
await new Promise(r => srv.once('listening', r)); const at = `http://localhost:${srv.address().port}`;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const KIT = { kdash: { scene: 'dash', name: 'KDash', line: 'See what your robot is doing.<br>Tune it while it runs.' }, kload: { scene: 'load', name: 'KLoad', line: 'New robot code in seconds.<br>The old code if it breaks.' } };
for (const [id, k] of Object.entries(KIT)) {
  const out = `${root}design/readme/${id}`; mkdirSync(out, { recursive: true });
  const p = await b.newPage(); p.on('pageerror', e => { throw e; }); await p.goto(at + '/design/readme/banner.html'); await p.waitForFunction('window.ready');
  const pic = await p.evaluate(([s, n]) => window.shoot(s, 1480, 840, n), [k.scene, quick ? 10 : 96]); await p.close();
  const draw = async (file, w, h, dark, scale) => {
    const q = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale }); await q.goto(at + '/design/readme/banner.html?blank'); const card = h > 500;
    await q.setContent(`<style>@font-face{font-family:G;src:url(${at}/dash/ui/node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2);font-weight:100 900}
      *{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;overflow:hidden;background:${dark ? '#191919' : '#f6f5f9'};color:${dark ? '#f4f2fb' : '#1d1a29'};font-family:G;position:relative;-webkit-font-smoothing:antialiased}
      h1{position:absolute;left:${card ? 72 : 68}px;top:${card ? 66 : 132}px;font-size:${card ? 104 : 104}px;font-weight:700;letter-spacing:-.05em;line-height:1}p{position:absolute;left:${card ? 77 : 73}px;top:${card ? 182 : 254}px;font-size:${card ? 31 : 28}px;line-height:1.38;font-weight:450;letter-spacing:-.015em;color:${dark ? '#aeabba' : '#5d596b'}}
      img{position:absolute;${card ? 'right:26px;bottom:22px;width:745px' : 'right:26px;top:20px;width:776px'}}</style><h1>${k.name}</h1><p>${k.line}</p><img src="${pic}">`);
    if (!await q.evaluate(async () => { await document.fonts.load('700 20px G'); return [...document.fonts].every(f => f.status === 'loaded'); })) throw Error('Geist did not load'); await q.waitForFunction(() => document.images[0].complete); await q.screenshot({ path: `${out}/${file}.png` }); await q.close();
  };
  await draw('banner-dark', 1280, 480, true, 2); await draw('banner-light', 1280, 480, false, 2); await draw('social', 1280, 640, true, 1); console.log('drew', id);
}
await b.close(); srv.close();
