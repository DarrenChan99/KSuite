// Rolls the wheel down the whole front page and back, with the pointer over it, the way a hand would. Run after a build. Needs Playwright.
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFileSync, existsSync, statSync } from 'node:fs'; import { extname } from 'node:path'; import assert from 'node:assert';
let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.log('SKIPPED: scroll test. Install Playwright to run it.'); process.exit(0); }
const root = process.env.OUT || fileURLToPath(new URL('../out', import.meta.url)), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let f = root + decodeURIComponent(q.url.split('?')[0]); if (existsSync(f) && statSync(f).isDirectory()) f += '/index.html'; if (!existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': T[extname(f)] || 'application/octet-stream' }).end(readFileSync(f)); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch({ args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [] }), wait = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.log('FAILED  took longer than three minutes'); process.exit(1); }, 180000).unref(); const TICK = 100; let bad = 0; const ok = async (name, f) => { try { await f(); console.log('ok  ' + name); } catch (e) { bad++; console.log(`FAILED  ${name}\n        ${e.message.split('\n').filter(Boolean).slice(0, 4).join(' ')}`); } };
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); await p.goto(url); await wait(4000);
const y = () => p.evaluate(() => scrollY), end = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const wheel = (dx, dy) => Promise.race([p.mouse.wheel(dx, dy), wait(1500)]);
/** Every place where a roll of the wheel moved the page less than it should. */
const roll = async (x, from, to, way) => {
  await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), way > 0 ? from : to); await wait(200); await p.mouse.move(x, 450); const stuck = []; let at = await y();
  while ((way > 0 ? at < to - 1 : at > from + 1) && stuck.length < 5) { await wheel(0, TICK * way); let is = at; for (let k = 0; k < 15 && Math.abs(is - at) < TICK - 1; k++) { await wait(16); is = await y(); } if (Math.abs(is - at) < Math.min(TICK, way > 0 ? end - at : at) - 2) { stuck.push(Math.round(at)); if (is === at) break; } at = is; }
  return stuck.join(', '); };
const frames = async () => { await p.evaluate(() => { window.F = []; let was = performance.now(); const f = t => { F.push([t - was, scrollY]); was = t; window.R = requestAnimationFrame(f); }; window.R = requestAnimationFrame(f); }); };
await p.mouse.move(720, 450); await frames();
for (let at = 0; at < end; at += 60) { await wheel(0, 60); await wait(16); } await wait(400);
const F = (await p.evaluate(() => { cancelAnimationFrame(R); return F; })).slice(2), ms = F.map(f => f[0]).sort((a, b) => a - b), at = q => ms[Math.floor(ms.length * q)].toFixed(1);
console.log(`    ${ms.length} frames on the first way down: middle ${at(0.5)} ms, 95th ${at(0.95)}, 99th ${at(0.99)}, worst ${ms.at(-1).toFixed(0)}. Over 50 ms at ${F.filter(f => f[0] > 50).map(f => `${Math.round(f[1])} px (${Math.round(f[0])} ms)`).join(', ') || 'none'}`);
await ok('nothing freezes on the first way down', () => { const l = F.filter(f => f[0] > 120); assert.ok(!l.length, l.map(f => `${Math.round(f[0])} ms at ${Math.round(f[1])} px`).join(', ')); });
const live = await p.evaluate(() => document.querySelector('.live').getBoundingClientRect().top + scrollY), from = live - 900, to = Math.min(end, live + 1500);
for (const [name, x, a, b] of [['middle, the whole page', 720, 0, end], ['left', 300, from, to], ['right', 1250, from, to]]) await ok(`the wheel never sticks, down and up, pointer on the ${name}`, async () => { { const l = await roll(x, a, b, 1); assert.ok(!l, `it stuck on the way down at ${l} px`); } { const l = await roll(x, a, b, -1); assert.ok(!l, `it stuck on the way up at ${l} px`); } });
await ok('after a click in the dashboard the page still scrolls', async () => {
  await p.evaluate(() => { const e = document.querySelector('.live iframe').getBoundingClientRect(); scrollBy({ top: e.top - 60, behavior: 'instant' }); }); await wait(400);
  const d = p.frameLocator('.live iframe'), g = await d.locator('.graph').first().boundingBox(); await p.mouse.click(g.x + g.width / 2, g.y + g.height / 2); const a = await y(); await wheel(0, TICK); await wait(300); assert.equal(await y() - a, TICK, 'the graph let the page scroll'); });
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
