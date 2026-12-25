// The Camera and Limelight panels in a real browser against the simulator, which has a pretend webcam and a stand-in Limelight. Needs Playwright.
// With SHOTS=folder it also saves the pictures the docs use.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.log('SKIPPED: camera and Limelight panel tests. Install Playwright to run them.'); process.exit(0); }
const root = fileURLToPath(new URL('..', import.meta.url)), PORT = 18007, shots = process.env.SHOTS, sleep = ms => new Promise(r => setTimeout(r, ms));
let sim;
async function robot() { sim = spawn('java', ['-Xmx256m', '-cp', root + 'build/classes', 'org.firstinspires.ftc.teamcode.sim.Main', root + 'ui/dist', PORT], { stdio: ['ignore', 'pipe', 'ignore'] }); await new Promise(r => sim.stdout.once('data', r)); }
const browser = await chromium.launch(), errors = [];
const open = async (url, w = 1440, h = 900) => { const p = await (await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true })).newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errors.push(String(e))); await p.goto(url); return p; };
const add = async (p, name) => { await p.locator('.top [aria-haspopup=menu]').click(); await p.getByRole('menuitem', { name }).click(); };
/** How much of the picture is lit, or -1 with none. */
const light = (p, name) => p.getByRole('img', { name: new RegExp(`^${name} picture`) }).evaluate(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 400) s += d[i]; return s / (d.length / 400); }).catch(() => -1);
const pixels = (p, name) => p.getByRole('img', { name: new RegExp(`^${name} picture`) }).evaluate(c => c.toDataURL());
const eventually = async (f, why) => { for (let i = 0; i < 60; i++) { if (await f()) return; await sleep(100); } assert.fail(why); };
try {
  await robot();
  const p = await open(`http://localhost:${PORT}/`);
  await p.locator('.link.live').waitFor();
  // Only the panels being tested, so nothing else is in the pictures.
  await add(p, 'Camera');
  const cam = p.locator('.vision').filter({ has: p.getByRole('img', { name: /^Camera/ }) });
  await eventually(async () => await light(p, 'Camera') > 0, 'the camera picture appears');
  await eventually(async () => /[1-9]\d* fps/.test(await cam.locator('.fps').innerText()), 'frames per second are shown');
  const a = await pixels(p, 'Camera'); await sleep(600); assert.notEqual(await pixels(p, 'Camera'), a, 'it is live');
  await p.getByRole('button', { name: 'Freeze' }).click(); await sleep(200);
  const f = await pixels(p, 'Camera'); await sleep(600); assert.equal(await pixels(p, 'Camera'), f, 'freeze holds it'); await cam.getByText('Frozen').waitFor();
  await cam.getByRole('button', { name: 'Crosshair' }).click(); await sleep(100); assert.notEqual(await pixels(p, 'Camera'), f, 'the crosshair is drawn on a frozen picture too');
  const [down] = await Promise.all([p.waitForEvent('download'), cam.getByRole('button', { name: 'Save a picture' }).click()]); assert.match(down.suggestedFilename(), /^camera-.*\.jpg$/);
  await p.getByRole('button', { name: 'Unfreeze' }).click(); await sleep(500); assert.notEqual(await pixels(p, 'Camera'), f);
  if (shots) await p.screenshot({ path: `${shots}/camera.jpg`, type: 'jpeg', quality: 85 });
  console.log('ok  Camera: live, frames per second, crosshair, freeze and save');

  await add(p, 'Limelight'); const ll = p.locator('.limelight');
  await p.getByRole('tab', { name: 'Limelight' }).waitFor();
  await p.evaluate(() => 0);
  const second = await open(`http://localhost:${PORT}/`); await second.locator('.link.live').waitFor(); await add(second, 'Camera');
  await eventually(async () => await light(second, 'Camera') > 0, 'a second laptop sees it too');
  await second.context().close();
  await eventually(async () => await light(p, 'Limelight') > 0, 'the Limelight picture appears');
  await eventually(async () => (await ll.locator('.readout').innerText()).includes('7'), 'tag id is shown');
  console.log('ok  Limelight: picture and numbers, and a second laptop');

  const exposure = ll.getByRole('textbox', { name: 'Exposure (.01 ms)' }), was = await light(p, 'Limelight');
  await exposure.fill('200'); await ll.getByText('Not sent. The camera has 1200').waitFor();
  assert.ok(await ll.getByRole('combobox', { name: 'Pipeline' }).isDisabled(), 'no switching with typed changes');
  if (shots) await p.screenshot({ path: `${shots}/limelight-typed.jpg`, type: 'jpeg', quality: 85 });
  await exposure.press('Enter'); await ll.getByText('On the camera, not saved').waitFor();
  await eventually(async () => await light(p, 'Limelight') < was - 20, 'the picture got darker');
  if (shots) await p.screenshot({ path: `${shots}/limelight.jpg`, type: 'jpeg', quality: 85 });
  await ll.getByRole('button', { name: 'Put back' }).click(); await ll.getByText('not saved').first().waitFor({ state: 'detached' });
  await exposure.fill('200'); await exposure.press('Enter'); await ll.getByRole('button', { name: 'Save on the camera' }).click();
  await ll.getByRole('button', { name: 'Back to 1200' }).waitFor();
  await ll.getByRole('button', { name: 'Back to 1200' }).click(); await ll.getByRole('button', { name: 'Save on the camera' }).click(); await ll.getByRole('button', { name: 'Back to 1200' }).waitFor({ state: 'detached' });
  await exposure.fill('999999'); await ll.getByText('From 2 to 3300').waitFor(); await exposure.press('Escape');
  await ll.getByRole('combobox', { name: 'Pipeline' }).selectOption('1'); await eventually(async () => (await ll.locator('.readout').innerText()).replace(/\s+/g, ' ').includes('Tags –'), 'pipeline 1 sees no tag');
  await ll.getByRole('combobox', { name: 'Pipeline' }).selectOption('0');
  console.log('ok  Limelight: typed, sent, saved, put back, range and pipelines');

  const small = await open(`http://localhost:${PORT}/`, 360, 720); await small.locator('.link.live').waitFor(); await add(small, 'Limelight');
  await eventually(async () => await light(small, 'Limelight') > 0, 'works at 360 px');
  assert.ok(await small.locator('.limelight').evaluate(e => e.scrollWidth <= e.clientWidth + 1), 'nothing sticks out sideways at 360 px');
  if (shots) await small.screenshot({ path: `${shots}/limelight-phone.jpg`, type: 'jpeg', quality: 85 });
  await small.context().close();

  // A hidden page and a closed panel stop asking, so the robot stops making pictures.
  let asked = 0; p.on('request', r => { if (r.url().includes('/media/')) asked++; });
  const hide = v => p.evaluate(v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); }, v);
  await hide(true); await sleep(900); asked = 0; await sleep(900); assert.equal(asked, 0, 'a hidden page asks for nothing'); await hide(false); await eventually(() => asked > 0, 'and starts again');
  const third = await open(`http://localhost:${PORT}/`); await third.locator('.link.live').waitFor(); let after = 0; third.on('request', r => { if (r.url().includes('/media/')) after++; });
  await add(third, 'Camera'); await eventually(() => after > 0, 'it asks'); await third.getByRole('tab', { name: 'Camera' }).locator('.dv-default-tab-action').click(); await sleep(900); after = 0; await sleep(900); assert.equal(after, 0, 'a closed panel asks for nothing'); await third.context().close();
  console.log('ok  hidden and closed panels stop');

  // A wide cell shows the picture and the numbers side by side.
  const wide = await open(`http://localhost:${PORT}/`, 1440, 700); await wide.locator('.link.live').waitFor(); await add(wide, 'Limelight');
  for (const t of ['target, speed', 'error', 'power']) await wide.getByRole('tab', { name: t }).locator('.dv-default-tab-action').click();
  await eventually(async () => { const a = await wide.locator('.limelight .feed').boundingBox(), b = await wide.locator('.llside').boundingBox(); return a && b && b.x >= a.x + a.width - 1 && b.y < a.y + 40; }, 'side by side when wide');
  await wide.context().close();

  sim.kill(); await ll.getByText('No answer from the robot.', { exact: true }).waitFor(); // The picture can say it too, with its age.
  await p.locator('.pic.old').first().waitFor(); await p.getByText(/This one is \d+ s old/).first().waitFor();
  if (shots) await p.screenshot({ path: `${shots}/limelight-lost.jpg`, type: 'jpeg', quality: 85 });
  await robot(); await eventually(async () => !(await p.locator('.pic.old').count()), 'it comes back');
  console.log('ok  a lost robot: the old picture is marked, and it comes back');

  const demo = await open(`http://localhost:${PORT}/?demo`); await add(demo, 'Camera');
  await eventually(async () => await light(demo, 'Camera') > 0, 'the website demo has a camera');
  await add(demo, 'Limelight'); await eventually(async () => await light(demo, 'Limelight') > 0, 'and a Limelight');
  const d = demo.locator('.limelight').getByRole('textbox', { name: 'Sensor gain' }); await d.fill('5'); await d.press('Enter'); await demo.getByText('On the camera, not saved').waitFor();
  if (shots) await demo.screenshot({ path: `${shots}/demo.jpg`, type: 'jpeg', quality: 85 });
  console.log('ok  the website demo');
  assert.deepEqual(errors, []);
} finally { await browser.close(); sim?.kill(); }
