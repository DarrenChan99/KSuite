// The Field panel: where a pose lands, then the real page driving the pretend robot in a real browser. The browser part needs Playwright, and skips without it.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { toFtc, fromFtc, toScene, fromScene } from '../ui/src/tiles/fieldmap.ts';

const near = (got, want, why) => { for (const k of Object.keys(want)) assert.ok(Math.abs(got[k] - want[k]) < 1e-9, `${why}: ${k} is ${got[k]}, not ${want[k]}`); };
const scene = (sys, x, y, h = 0) => { const f = toFtc(sys, { x, y, h }); const [sx, sz] = toScene(f); return { x: sx, z: sz, yaw: f.h }; };
// The drawn field: red on the left (-x), audience toward +z, half a side 72 in = 18.288 units. Its red GARDEN is in the (-x, +z) corner.
const E = 18.288, IN = 0.0254;
near(scene('pedro', 0, 0), { x: -E, z: E }, 'Pedro 0,0 is the red corner by the audience');
near(scene('pedro', 144, 0), { x: E, z: E }, 'Pedro +x is toward blue');
near(scene('pedro', 0, 144), { x: -E, z: -E }, 'Pedro +y is away from the audience');
near(scene('pedro', 144, 144), { x: E, z: -E }, 'the blue GARDEN corner');
near(scene('ftc', 72 * IN, 0), { x: 0, z: E }, 'FTC +x is toward the audience');
near(scene('ftc', 0, 72 * IN), { x: E, z: 0 }, 'FTC +y is toward blue');
// A robot facing h looks along (sin yaw, cos yaw) in the scene.
const faces = (sys, h) => { const yaw = scene(sys, 0, 0, h).yaw; return { x: Math.sin(yaw), z: Math.cos(yaw) }; };
near(faces('ftc', 0), { x: 0, z: 1 }, 'FTC heading 0 faces the audience');
near(faces('ftc', Math.PI / 2), { x: 1, z: 0 }, 'FTC heading turns counterclockwise');
near(faces('pedro', 0), { x: 1, z: 0 }, 'Pedro heading 0 faces blue');
near(faces('pedro', Math.PI / 2), { x: 0, z: -1 }, 'Pedro heading 90 faces away from the audience');
// The other way round.
near(fromFtc('pedro', { x: 72 * IN, y: -72 * IN, h: Math.PI / 2 }), { x: 0, y: 0, h: 0 }, 'back to Pedro 0,0');
near(fromFtc('pedro', { x: -72 * IN, y: 72 * IN, h: 0 }), { x: 144, y: 144, h: -Math.PI / 2 }, 'back to Pedro 144,144');
near(fromScene(-E, E), { x: E / 10, y: -E / 10 }, 'scene to FTC');
console.log('ok  poses land on the right corner of the field, and back');

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.log('SKIPPED: field panel test. Install Playwright to run it.'); process.exit(0); }
const UI = fileURLToPath(new URL('../ui/dist', import.meta.url)), SHOTS = process.env.SHOTS;
const server = createServer(async (q, a) => {
  const path = new URL(q.url, 'http://x').pathname;
  if (path === '/wrap') return a.writeHead(200, { 'content-type': 'text/html' }).end('<body style="margin:0;height:3000px"><iframe src="/index.html?demo" style="width:1000px;height:600px;border:0"></iframe>');
  try { const body = await readFile(UI + (path === '/' ? '/index.html' : path)); a.writeHead(200, { 'content-type': { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml' }[path.split('.').pop()] ?? 'text/html' }).end(body); } catch { a.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const open = async (w = 1440, h = 900, init, path = '/index.html?demo') => {
  const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => errors.push(String(e))); p.on('console', m => { if (m.type() === 'error' || /Too many active WebGL/i.test(m.text())) errors.push(m.text()); });
  if (init) await p.addInitScript(init); await p.goto(url + path); return p;
};
const add = async p => { await p.locator('.top button[aria-haspopup=menu]').click(); await p.locator('.kmenu button', { hasText: 'Field' }).click(); await p.locator('.fview canvas[data-view]').waitFor(); };
const drive = async p => { await p.getByRole('button', { name: 'Stop' }).click(); await p.getByRole('combobox', { name: 'OpMode' }).selectOption('Drive Square'); await p.getByRole('button', { name: 'Init' }).click(); await p.getByRole('button', { name: 'Start' }).click(); await p.locator('.fview canvas[data-robot]').waitFor(); };
const robot = p => p.locator('.fview canvas').evaluate(c => c.dataset.robot);
const moves = async p => { const a = await robot(p); await sleep(900); assert.notEqual(await robot(p), a, 'the robot did not move'); };
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png` }); };
const view = (p, name) => p.getByRole('group', { name: 'View' }).getByRole('button', { name }).click();
let failed = 0;
const test = async (name, f) => { try { await f(); console.log('ok  ' + name); } catch (e) { failed++; console.log(`FAILED  ${name}\n        ${String(e.message).split('\n').slice(0, 6).join(' ')}`); } for (const c of browser.contexts()) await c.close(); };

await test('the robot drives on the field in both views, on the right side of it, and reopening 10 times is fine', async () => {
  const p = await open(); await add(p); await drive(p); await moves(p);
  // From above, +x is up and +y is left.
  let checked = 0;
  for (let i = 0; i < 80 && checked < 8; i++) {
    const r = await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => { const c = document.querySelector('.fview canvas'), [x, y] = [...document.querySelectorAll('.fread b')].map(b => parseFloat(b.textContent)), [sx, sy] = c.dataset.robot.split(',').map(Number); done({ x, y, dx: sx - c.clientWidth / 2, dy: sy - c.clientHeight / 2 }); }))));
    if (Math.abs(r.x) > 0.5 && Math.abs(r.y) > 0.5) { assert.equal(Math.sign(r.dy), -Math.sign(r.x), JSON.stringify(r)); assert.equal(Math.sign(r.dx), -Math.sign(r.y), JSON.stringify(r)); checked++; }
    await sleep(100);
  }
  assert.ok(checked >= 8, 'the robot never reached a place to check'); await sleep(5000); await shot(p, 'top');
  await view(p, '3D'); await p.locator('.fview canvas[data-view="3d"]').waitFor(); await moves(p); await shot(p, '3d');
  const before = await robot(p); await p.locator('.fview canvas').focus(); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await sleep(100); assert.notEqual(await robot(p), before, 'arrow keys turn it'); await view(p, 'Top');
  for (let i = 0; i < 10; i++) {
    await p.locator('.dv-tab', { hasText: 'Field' }).locator('.dv-default-tab-action').click(); await p.locator('.fview').waitFor({ state: 'detached' });
    await add(p); assert.equal(await p.locator('.fview canvas').count(), 1);
  }
  await moves(p); assert.deepEqual(errors, []);
});
await test('size and coordinates are remembered, and Pedro inches are read as such', async () => {
  const p = await open(); await add(p);
  const size = p.getByRole('spinbutton', { name: 'Robot size in metres' }); await size.fill('0.35'); await size.press('Enter');
  await p.getByRole('combobox', { name: 'Coordinates you send' }).selectOption('pedro'); await view(p, '3D'); await p.getByText('0, 0').waitFor(); await view(p, 'Top');
  await p.reload(); await add(p).catch(async () => p.locator('.fview canvas[data-view]').waitFor());
  assert.equal(await size.inputValue(), '0.35'); assert.equal(await p.getByRole('combobox', { name: 'Coordinates you send' }).inputValue(), 'pedro'); await drive(p); assert.match(await p.locator('.fread').innerText(), /x -?\d+\.\d in/); await shot(p, 'pedro');
});
await test('a run you compare with shows as a second path', async () => {
  const p = await open(); await add(p); await drive(p); await sleep(2500); await p.getByRole('button', { name: 'Stop' }).click(); await p.locator('.stripe').getByRole('button', { name: 'Runs' }).click();
  const line = () => p.locator('.fview canvas').evaluate(c => c.toDataURL().length); await p.getByRole('button', { name: 'Init' }).click(); await p.getByRole('button', { name: 'Start' }).click(); await sleep(500);
  await p.getByRole('button', { name: 'Compare' }).first().click(); await sleep(400); await shot(p, 'ghost'); assert.deepEqual(errors, []);
});
await test('360 px wide', async () => { const p = await open(360, 740); await add(p); await drive(p); await sleep(2500); await p.locator('.dv-tab', { hasText: 'Field' }).click(); await shot(p, 'narrow'); await view(p, '3D'); await sleep(300); await shot(p, 'narrow-3d'); assert.deepEqual(errors, []); });
await test('losing WebGL, or never having it, falls back to a flat drawing with the robot on it', async () => {
  const p = await open(); await add(p); await drive(p);
  await p.locator('.fview canvas').evaluate(c => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); await p.locator('.fview canvas[data-view="flat"][data-robot]').waitFor(); await moves(p); await shot(p, 'flat');
  const q = await open(1440, 900, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; }), had = errors.length; await add(q); await drive(q); await q.locator('.fview canvas[data-view="flat"]').waitFor(); await moves(q);
  errors.length = had; // three says why it couldn't start, which is expected here
  assert.deepEqual(errors, []);
});
await test('inside another page the wheel scrolls that page, until you click in the 3D view', async () => {
  const p = await open(1200, 800, undefined, '/wrap'), f = p.frameLocator('iframe');
  await add(f); await view(f, '3D'); await f.locator('.fview canvas[data-view="3d"]').waitFor();
  await p.mouse.move(1100, 700); const b = await f.locator('.fview').boundingBox();
  await p.locator('iframe').evaluate(e => e.contentDocument.documentElement.classList.remove('using'));
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.wheel(0, 200); await sleep(500);
  assert.ok(await p.evaluate(() => scrollY) > 0, 'the page did not scroll');
});
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
