// Clicks through Stub's studio. node test.js [folder for pictures]
const { chromium } = require('playwright'), out = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
  const ok = (n, x) => { console.log(x ? 'ok ' : 'NOT OK', n); if (!x) bad++; };
  const open = async (o) => { const p = await b.newPage(o); p.err = []; p.on('pageerror', e => p.err.push(e.message)); await p.goto('file://' + __dirname + '/index.html'); await p.waitForTimeout(500); return p; };
  const act = p => p.evaluate(() => document.getElementById('big')._b.act), mini = p => p.evaluate(() => document.getElementById('mini')._b.act);
  const until = async (f, s = 14) => { for (const e = Date.now() + s * 1e3; Date.now() < e; await new Promise(r => setTimeout(r, 120))) if (await f()) return true; return false; };
  await Promise.all([(async () => {
    const p = await open({ viewport: { width: 1280, height: 900 } });
    if (out) await p.waitForTimeout(2500), await p.screenshot({ path: out + '/stub-top.png' });
    let n = 0; for (const x of await p.$$('#moods button, #jobs button')) { await x.click(); if (await x.getAttribute('aria-pressed') === 'true') n++; } ok('12 action buttons', n === 12);
    await p.click('#moods button >> nth=0'); const r = await p.locator('#big').boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 60, cy - 90, { steps: 5 }); ok('held while dragging', await act(p) === 'held'); await p.mouse.up();
    ok('dizzy or back after the drop', await until(async () => await act(p) === 'idle')); ok('lands on the floor', await until(() => p.evaluate(() => Math.abs(document.getElementById('big')._b.y) < .01)));
    await p.mouse.click(cx, cy); ok('a click pokes, not drags', await act(p) === 'idle');
    await p.locator('#s-ears').fill('0.5'); ok('slider', await p.evaluate(() => Stub.opt.ears === .5)); await p.click('text=Tall'); ok('shape', await p.evaluate(() => Stub.opt.height === .64) && await p.locator('text=Tall').getAttribute('aria-pressed') === 'true');
    await p.click('#f-cheeks'); ok('toggle', await p.evaluate(() => Stub.opt.cheeks === false)); await p.click('#copy'); await p.waitForTimeout(200); ok('copy answers', /Copied|blocked/.test(await p.textContent('#copy')));
    await p.click('#reset'); ok('reset', await p.evaluate(() => JSON.stringify(Stub.opt) === JSON.stringify(Stub.BASE))); ok('no errors', !p.err.length); if (p.err.length) console.log(p.err);
  })(), (async () => {
    const p = await open({ viewport: { width: 1280, height: 900 } }); await p.locator('.app').scrollIntoViewIfNeeded();
    await p.fill('#q', 'why'); ok('listens while you type', await mini(p) === 'listening'); await p.press('#q', 'Enter'); ok('thinks', await mini(p) === 'thinking'); ok('answers', await until(async () => await mini(p) === 'typing')); if (out) await p.waitForTimeout(1200), await p.locator('.try').screenshot({ path: out + '/stub-dash.png' });
    await p.click('text=Lose the robot'); ok('a new event stops the old one', await mini(p) === 'stuck'); await p.waitForTimeout(700); ok('and stays', await mini(p) === 'stuck'); if (out) await p.locator('.try').screenshot({ path: out + '/stub-lost.png' });
    await p.click('text=Send new code'); await p.waitForTimeout(1500); ok('carries across', await p.evaluate(() => new DOMMatrix(getComputedStyle(document.getElementById('mini')).transform).e > 20)); ok('then done', await until(async () => await mini(p) === 'done')); ok('no errors', !p.err.length); if (p.err.length) console.log(p.err);
  })(), (async () => {
    const p = await open({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', hasTouch: true }); ok('fits a phone', await p.evaluate(() => document.documentElement.scrollWidth <= 390));
    ok('calm mode still draws', await p.evaluate(() => { const c = document.getElementById('big'); return c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[3] > 0; })); await p.click('text=Asleep'); ok('calm mode still changes', await act(p) === 'asleep'); await p.waitForTimeout(500);
    if (out) await p.screenshot({ path: out + '/stub-phone.png' }); ok('no errors', !p.err.length); if (p.err.length) console.log(p.err);
  })()]);
  await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})();
