import { pretendCommand } from './tiles/pretend';

/**
 * A pretend robot inside the page, for the website. Same messages as dash/core and the same physics as dash/sim.
 * The wheel uses kS, kV and kA from Kalipso's run on 2026-12-23. The ball dip and the driving are invented.
 */
export function startDemo(out: (m: any) => void) {
  const names = ['flywheel/target', 'flywheel/speed', 'flywheel/error', 'flywheel/power', 'robot/battery', 'robot/loopMs', 'pose/x', 'pose/y', 'pose/heading', 'drive/headingError', 'drive/speed', 'telemetry/Speed', 'telemetry/Target', 'telemetry/Balls shot', 'telemetry/Next corner', 'telemetry/Heading'];
  const pkg = 'org.firstinspires.ftc.teamcode.sim.';
  const C: Record<string, number | boolean> = { 'Flywheel.kS': 0, 'Flywheel.kV': 0.0118, 'Flywheel.kP': 0.02, 'Flywheel.target': 33, 'Drive.heading.kP': 2, 'Drive.heading.kD': 0.1, 'Drive.maxSpeed': 1.2, 'Drive.slowNearTarget': true };
  const owner = (id: string) => { const [g, f] = id.split('.'); return `${pkg}${g}Constants#${f}`; };
  const constants = Object.entries(C).map(([id, v]) => ({ id, group: id.split('.')[0], owner: owner(id), name: id.slice(id.indexOf('.') + 1), type: typeof v === 'boolean' ? 'bool' : 'num', value: v, start: v, options: null }));
  const uses = { 'Flywheel Tuner': constants.filter(c => c.group === 'Flywheel').map(c => c.owner), 'Drive Square': constants.filter(c => c.group === 'Drive').map(c => c.owner) };
  let op = '', phase = 'stopped', t = 0, began = 0, volts = 12.9, load = 0, n = 0, talked = false, said = -1e9;
  let speed = 0, shot = 0, x = 1.2, y = -1.2, h = 0, w = 0, v = 0, at = 0;
  const P = [[1.2, 1.2], [-1.2, 1.2], [-1.2, -1.2], [1.2, -1.2]];
  const recent: number[] = [], off = () => [...recent].sort((a, b) => a - b)[recent.length >> 1];
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.16;
  const state = () => out({ k: 'state', op, phase, battery: volts, agent: true });
  const log = (tag: string, text: string) => out({ k: 'logs', l: [{ t, level: 'I', tag, text, n: 1 }] });
  const num = (id: string) => C[id] as number;

  function step(dt: number): (number | null)[] {
    t += dt * 1000; load = 0;
    const f: (number | null)[] = [Math.round(t)], put = (name: string, val: number) => f.push(names.indexOf(name), val);
    if (phase === 'running' && op === 'Flywheel Tuner') {
      const target = num('Flywheel.target'), seen = speed + g();
      const p = Math.max(0, Math.min(1, num('Flywheel.kS') + num('Flywheel.kV') * target + num('Flywheel.kP') * (target - seen)));
      speed = Math.max(0, speed + (p * volts / 12 - (speed > 0.01 ? 0.17607 : Math.min(0.17607, p)) - 0.01246 * speed) / 0.02177 * dt);
      const s = Math.floor((t - began) / 6000); if (s > shot) { shot = s; speed *= 0.86; log('Shooter', `ball ${s} at ${seen.toFixed(1)} RPS`); }
      put('flywheel/target', target); put('flywheel/speed', seen); put('flywheel/error', target - seen); recent.push(Math.abs(target - seen)); if (recent.length > 250) recent.shift(); put('flywheel/power', p); load = p;
    } else if (phase === 'running') {
      const dx = P[at][0] - x, dy = P[at][1] - y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) - h, e = Math.atan2(Math.sin(a), Math.cos(a));
      w += (num('Drive.heading.kP') * e - num('Drive.heading.kD') * w - w) * Math.min(1, dt / 0.15);
      v += (num('Drive.maxSpeed') * Math.max(0, Math.cos(e)) * (C['Drive.slowNearTarget'] ? Math.min(1, d / 0.4 + 0.1) : 1) - v) * Math.min(1, dt / 0.2);
      h += w * dt; x += v * Math.cos(h) * dt; y += v * Math.sin(h) * dt;
      if (d < 0.08) { at = (at + 1) % 4; log('Drive', `reached corner ${at}`); }
      put('pose/x', x); put('pose/y', y); put('pose/heading', h); put('drive/headingError', e * 180 / Math.PI); put('drive/speed', v); load = Math.abs(v) / 2;
    }
    if (phase === 'running') put('robot/loopMs', dt * 1000);
    if (phase === 'running' && t - said >= 250) { said = t; const tell = (l: [string, number, number][], first: string[]) => { for (const [n, v] of l) put('telemetry/' + n, v); out({ k: 'screen', c: ' : ', i: ' | ', l: [...first, ...l.map(([n, v, d]) => `${n} : ${v.toFixed(d)}`)] }); };
      if (op === 'Flywheel Tuner') tell([['Speed', speed, 1], ['Target', num('Flywheel.target'), 1], ['Balls shot', shot, 0]], [Math.abs(num('Flywheel.target') - speed) < 1 ? 'Ready to shoot' : 'Spinning up']);
      else tell([['Next corner', at + 1, 0], ['Heading', h * 180 / Math.PI, 0]], [`Pose | x : ${x.toFixed(2)} | y : ${y.toFixed(2)}`]); }
    volts += (12.9 - 1.1 * load - volts) * Math.min(1, dt / 0.3); put('robot/battery', volts);
    return f;
  }
  const go = (name: string) => { op = name; speed = 0; shot = 0; phase = 'init'; out({ k: 'screen', l: [], c: ' : ', i: ' | ' }); state(); };
  const start = () => { if (phase !== 'init') return; phase = 'running'; began = t; state(); log('OpMode', `${op} running`); };
  queueMicrotask(() => {
    out({ k: 'hello', robot: 'Simulated robot', names, ops: Object.keys(uses).map(name => ({ name, kind: 'TeleOp' })), constants, uses, logs: [], f: [] });
    go('Flywheel Tuner'); start(); out({ k: 's', f: Array.from({ length: 500 }, () => step(0.02)) }); state();
    let prev = performance.now(), acc = 0;
    setInterval(() => {
      const now = performance.now(); acc += Math.min(0.5, (now - prev) / 1000); prev = now;
      const f = []; while (acc >= 0.02) { f.push(step(0.02)); acc -= 0.02; }
      if (f.length) out({ k: 's', f });
      if (++n % 20 === 0) state();
    }, 50);
  });
  return (m: any) => {
    if (m.k === 'limelight') pretendCommand(m);
    if (m.k === 'set') { C[m.id] = m.value; out({ k: 'const', id: m.id, value: m.value, t }); }
    if (m.k === 'op') { if (m.cmd === 'init') go(m.name); if (m.cmd === 'start') start(); if (m.cmd === 'stop') { phase = 'stopped'; state(); } }
    if (m.k === 'chat' && !talked) {
      talked = true;
      setTimeout(() => out({ k: 'reading', what: 'flywheel/error and flywheel/power, last 10 seconds' }), 500);
      setTimeout(() => out({ k: 'reply', text: 'The wheel settles below its target, and kS is 0. Friction is never paid for, so kP has to leave an error to make up for it.' }), 1500);
      setTimeout(() => out({ k: 'propose', n: 1, id: 'Flywheel.kS', from: C['Flywheel.kS'], to: 0.176, why: 'Kalipso measured 0.176 for this wheel.' }), 2200);
    } else if (m.k === 'chat' && /^I applied Flywheel\.kS/.test(m.text)) {
      // Measured in this pretend wheel, not written down. The median skips the short ball dips.
      recent.length = 0;
      setTimeout(() => out({ k: 'reading', what: 'flywheel/error, last 5 seconds' }), 500);
      setTimeout(() => out({ k: 'reply', text: phase === 'running' && recent.length ? `The wheel now sits ${off().toFixed(1)} RPS from its target. That is the middle value of the last 5 seconds.` : 'The wheel is not running, so I can\'t tell. Press Init and Start, then ask again.' }), 5500);
    } else if (m.k === 'chat') setTimeout(() => out({ k: 'reply', text: 'This is a scripted example, so I only know one answer. On your robot, this is your own agent.' }), 500);
  };
}
