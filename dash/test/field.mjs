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
  const path = new URL(q.url, 'http://x').pathname.replace(/^\/dash-demo/, '');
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
const menu = p => p.getByRole('button', { name: 'Robot', exact: true }).click();
const box = (p, side) => p.getByRole('spinbutton', { name: `Robot ${side} in metres` });
const system = p => p.getByRole('combobox', { name: 'Coordinates you send' });
await test('length, width and coordinates are remembered, and Pedro inches are read as such', async () => {
  const p = await open(); await add(p); await menu(p);
  assert.equal(await box(p, 'length').inputValue(), '0.45'); assert.equal(await box(p, 'width').inputValue(), '0.45');
  for (const [side, v] of [['length', '0.6'], ['width', '0.3']]) { await box(p, side).fill(v); await box(p, side).press('Enter'); }
  await system(p).selectOption('pedro'); await view(p, '3D'); await p.getByText('0, 0').waitFor(); await view(p, 'Top');
  await p.reload(); await add(p).catch(async () => p.locator('.fview canvas[data-view]').waitFor()); await menu(p);
  assert.equal(await box(p, 'length').inputValue(), '0.6'); assert.equal(await box(p, 'width').inputValue(), '0.3'); assert.equal(await system(p).inputValue(), 'pedro'); await drive(p); assert.match(await p.locator('.fread').innerText(), /x -?\d+\.\d in/); await shot(p, 'pedro');
});
/** The colour on screen this far ahead and to the right of the robot's middle, as a fraction of the field. Seen from above, FTC. */
const colour = async (p, ahead, right) => {
  const c = p.locator('.fview canvas'), png = (await c.screenshot()).toString('base64');
  return c.evaluate(async (c, [png, ahead, right]) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const g = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d'); g.drawImage(i, 0, 0);
    const h = parseFloat(document.querySelectorAll('.fread b')[2].textContent) * Math.PI / 180, [x, y] = c.dataset.robot.split(',').map(Number), k = (Math.min(c.clientWidth, c.clientHeight) - 40) / 3.6576;
    const dx = -Math.sin(h) * ahead * k + Math.cos(h) * right * k, dy = -Math.cos(h) * ahead * k - Math.sin(h) * right * k;
    const [r, gr, b] = g.getImageData(Math.round(x + dx), Math.round(y + dy), 1, 1).data; return r > 180 && gr < 90 ? 'red' : gr > 150 && r < 90 && b < 90 ? 'green' : b > 180 && r < 90 && gr < 90 ? 'blue' : r > 180 && gr > 180 && b < 90 ? 'yellow' : `${r},${gr},${b}`;
  }, [png, ahead, right]);
};
await test('your own picture: the right way round, kept here only, a bad file says so, and Remove works', async () => {
  const p = await open(); const elsewhere = []; p.on('request', r => { if (!r.url().startsWith(url) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) elsewhere.push(r.url()); });
  await add(p); await drive(p); await sleep(1500); await p.getByRole('button', { name: 'Stop' }).click(); await menu(p);
  // Green front, yellow back, blue left, red right.
  const made = await p.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 900, height: 1200 }), g = c.getContext('2d'); for (const [f, x, y, w, h] of [['#00c800', 0, 0, 900, 400], ['#f0dc00', 0, 800, 900, 400], ['#0000e6', 0, 400, 450, 400], ['#e60000', 450, 400, 450, 400]]) { g.fillStyle = f; g.fillRect(x, y, w, h); } return c.toDataURL().split(',')[1]; });
  const file = p.getByLabel('Picture of your robot from above'), give = (name, mimeType, buffer) => file.setInputFiles({ name, mimeType, buffer });
  await give('a.svg', 'image/svg+xml', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')); await p.getByRole('alert').getByText('Pick a PNG').waitFor();
  await give('a.png', 'image/png', Buffer.from('not a picture')); await p.getByRole('alert').getByText('not a picture').waitFor();
  await give('a.png', 'image/png', Buffer.alloc(11e6)); await p.getByRole('alert').getByText('over 10 MB').waitFor();
  await give('me.png', 'image/png', Buffer.from(made, 'base64')); await p.getByRole('button', { name: 'Remove picture' }).waitFor();
  for (const [side, v] of [['length', '0.8'], ['width', '0.6']]) { await box(p, side).fill(v); await box(p, side).press('Enter'); } await menu(p);
  const seen = async () => [await colour(p, 0.27, 0), await colour(p, -0.27, 0), await colour(p, 0, -0.15), await colour(p, 0, 0.15)];
  await sleep(300); assert.deepEqual(await seen(), ['green', 'yellow', 'blue', 'red']); await shot(p, 'picture'); await view(p, '3D'); await sleep(300); await shot(p, 'picture-3d'); await view(p, 'Top');
  const kept = await p.evaluate(async () => { const i = new Image(); i.src = localStorage.getItem('k-dash-field-picture'); await i.decode(); return [i.width, i.height]; }); assert.deepEqual(kept, [384, 512]);
  await p.reload(); await add(p).catch(async () => p.locator('.fview canvas[data-view]').waitFor()); await menu(p); await p.getByRole('button', { name: 'Remove picture' }).click();
  assert.equal(await p.evaluate(() => localStorage.getItem('k-dash-field-picture')), null); assert.equal(await p.getByRole('button', { name: 'Remove picture' }).count(), 0);
  assert.deepEqual(elsewhere, []); assert.deepEqual(errors, []);
});
await test('the robot stays on the field after Stop', async () => {
  const p = await open(); await add(p); await drive(p); await sleep(1500); await p.getByRole('button', { name: 'Stop' }).click(); await sleep(300);
  const read = () => p.locator('.fread b').allInnerTexts(), was = await read(); assert.ok(was.every(v => /\d/.test(v)), String(was));
  await sleep(4000); assert.deepEqual(await read(), was); assert.deepEqual(errors, []);
});
await test('a run you compare with shows as a second path, and goes when you hide it', async () => {
  const p = await open(); await add(p); await drive(p); await sleep(2500); await p.getByRole('button', { name: 'Stop' }).click(); await p.locator('.stripe').getByRole('button', { name: 'Runs' }).click(); await sleep(500);
  const picture = async () => (await p.locator('.fview canvas').screenshot()).toString('base64'), plain = await picture();
  await p.getByRole('button', { name: 'Compare' }).first().click(); await sleep(400); assert.notEqual(await picture(), plain, 'no second path'); await shot(p, 'ghost');
  await p.getByRole('button', { name: 'Hide' }).first().click(); await sleep(400); assert.equal(await picture(), plain); assert.deepEqual(errors, []);
});
await test('360 px wide', async () => { const p = await open(360, 740); await add(p); await drive(p); await sleep(2500); await p.locator('.dv-tab', { hasText: 'Field' }).click(); await shot(p, 'narrow'); await view(p, '3D'); await sleep(300); await shot(p, 'narrow-3d'); assert.deepEqual(errors, []); });
await test('losing WebGL, or never having it, falls back to a flat drawing with the robot on it', async () => {
  const p = await open(); await add(p); await drive(p);
  await p.locator('.fview canvas').evaluate(c => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); await p.locator('.fview canvas[data-view="flat"][data-robot]').waitFor(); await moves(p); await shot(p, 'flat');
  const q = await open(1440, 900, () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; }), had = errors.length; await add(q); await drive(q); await q.locator('.fview canvas[data-view="flat"]').waitFor(); await moves(q);
  // Their own picture is on the flat drawing too.
  await q.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'); g.fillStyle = '#e60000'; g.fillRect(0, 0, 64, 64); localStorage.setItem('k-dash-field-picture', c.toDataURL()); });
  await q.reload(); await add(q).catch(async () => q.locator('.fview canvas[data-view]').waitFor()); await drive(q); await sleep(300);
  assert.deepEqual(await q.locator('.fview canvas').evaluate(c => { const [x, y] = c.dataset.robot.split(',').map(Number), d = c.width / c.clientWidth; return [...c.getContext('2d').getImageData(Math.round(x * d), Math.round(y * d), 1, 1).data]; }), [230, 0, 0, 255]);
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
/** A robot that says exactly what this test tells it to. */
const fake = async (init, path = '/index.html') => {
  let ws, t = 0;
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); p.setDefaultTimeout(4000); p.on('pageerror', e => errors.push(String(e))); if (init) await p.addInitScript(init);
  await p.routeWebSocket(/.*/, s => { ws = s; s.send(JSON.stringify({ k: 'hello', robot: 'Told', names: ['pose/x', 'pose/y', 'pose/heading', 'robot/battery'], ops: [], constants: [], logs: [], f: [] })); });
  await p.goto(url + path);
  p.phase = async phase => { ws.send(JSON.stringify({ k: 'state', op: 'Told', phase, t, battery: 12, agent: false })); await sleep(250); };
  p.battery = async n => { ws.send(JSON.stringify({ k: 's', f: Array.from({ length: n }, () => [t += 20, 3, 12]) })); await sleep(250); };
  p.pose = async (x, y, h) => { ws.send(JSON.stringify({ k: 's', f: [[t += 20, 0, x, 1, y, ...(h == null ? [] : [2, h])]] })); await sleep(250); };
  return p;
};
/** How much of the arrow's and the bumper's blue is around the robot's middle. */
const front = async p => { const c = p.locator('.fview canvas'), png = (await c.screenshot()).toString('base64'); return c.evaluate(async (c, png) => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const g = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d'); g.drawImage(i, 0, 0); const [x, y] = c.dataset.robot.split(',').map(Number), d = g.getImageData(x - 40, y - 40, 80, 80).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] < 140 && d[k + 2] > 100 && d[k + 2] - d[k] > 80) n++; return n; }, png); };
await test('no heading means no arrow, and a robot far off the field is said to be', async () => {
  const p = await fake(); await add(p); await p.pose(1, -1); assert.equal(await front(p), 0, 'an arrow with no heading');
  await p.pose(1, -1, 0); assert.ok(await front(p) > 50, 'no arrow with a heading'); assert.equal(await p.getByText('off the field').count(), 0);
  await p.pose(48, 24, 0); await p.getByText('off the field').waitFor();
  assert.deepEqual(errors, []);
});
await test('after Stop the field keeps what it showed at Stop, and nothing older', async () => {
  const p = await fake(), x = () => p.locator('.fread b').first().innerText(); await add(p);
  await p.phase('running'); await p.pose(1, -1, 0); const was = await x(); assert.match(was, /\d/);
  await p.phase('stopped'); await p.battery(300); assert.equal(await x(), was, 'the robot went away after Stop');
  await p.phase('init'); await p.pose(0.5, 0, 0); const live = await x(); assert.notEqual(live, was, 'a pose sent in init does not show');
  // This run never says where the robot is, so nobody knows any more.
  await p.phase('running'); await p.battery(300); assert.doesNotMatch(await x(), /\d/); await p.phase('stopped'); await p.battery(300); assert.doesNotMatch(await x(), /\d/, 'an old position came back');
  assert.deepEqual(errors, []);
});
await test('the Robot box closes with Escape and a click outside, and the keyboard goes back to its button', async () => {
  const p = await fake(); await add(p); const button = p.getByRole('button', { name: 'Robot', exact: true }), focused = () => button.evaluate(b => b === document.activeElement);
  for (const shut of [() => p.keyboard.press('Escape'), () => p.mouse.click(5, 895)]) {
    await button.click(); await box(p, 'width').fill('0.5'); await box(p, 'width').press('Enter'); await shut(); await sleep(100);
    assert.equal(await p.locator('.fmenu').count(), 0); assert.ok(await focused(), 'focus did not go back');
  }
});
await test('a browser whose storage is full keeps the page, Stop button and all', async () => {
  const p = await fake(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith('k-dash-field')) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
  await add(p); await view(p, '3D'); await p.locator('.fview canvas[data-view="3d"]').waitFor(); assert.equal(await p.locator('.top').count(), 1); assert.deepEqual(errors, []);
});
await test('the website copy under /dash-demo/ runs the pretend robot without ?demo', async () => {
  const p = await open(1440, 900, undefined, '/dash-demo/index.html'); await p.getByText('Simulated robot').waitFor();
});
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
