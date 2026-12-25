import * as THREE from 'three';
import { GLOW } from './gaps';
import { WHEEL } from '../lib/physics';

/**
 * The K Dash scene: K Dash drawn as if it floated around the robot. It is a picture of the idea, and the page says so.
 * The wheel is stepped with the numbers measured on Kalipso's flywheel, so speed, power and the gap are what that wheel would do.
 */
/** How far the hood is down. The shot leaves at 81.2 degrees minus this, measured from the CAD. It can go 19.5 degrees. */
export const HOOD = 17 * Math.PI / 180;
const TARGET = 33, KV = 0.0118, KP = 0.02, FOUND = 0.176; // the same start and the same fix as the live demo below it
const clamp = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v, ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); }, out = (t: number) => 1 - (1 - clamp(t)) ** 3;
const ICE = '#cfe6ff', BLUE = '#7cc8ff', AGENT = '#c7b8ff', GOOD = '#5fd39a', LOW = '#f5b83d';
/** When things happen, in seconds after the panels arrive. */
const ASK = 0.9, PRESS = 2.7, GONE = 4.9, /** Four balls, one every GAP, then time to recover. The second burst comes after the fix. */ BURST = 4, GAP = 0.22, FIRST = 0.6, EVERY = 3.5, shotAt = (n: number) => FIRST + Math.floor(n / BURST) * EVERY + n % BURST * GAP;

type Place = [right: number, up: number, near: number, size: number];
type Pane = { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; g: CanvasRenderingContext2D; tex: THREE.CanvasTexture; w: number; h: number; wide: Place; phone?: Place; late: number; turn: number };

export function createHud(scene: THREE.Scene, eye: THREE.Vector3, look: THREE.Vector3) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const font = getComputedStyle(document.body).fontFamily, near = eye.clone().sub(look).normalize(), right = new THREE.Vector3(0, 1, 0).cross(near).normalize(), up = near.clone().cross(right);
  const at = (p: Place, to: THREE.Vector3) => to.copy(look).addScaledVector(right, p[0]).addScaledVector(up, p[1]).addScaledVector(near, p[2]);

  // Glass panes. Each is a canvas on a slightly curved sheet, turned toward the middle like a cockpit.
  const pane = (w: number, h: number, wide: Place, phone: Place | undefined, late: number, turn: number): Pane => {
    const c = document.createElement('canvas'), K = 340; c.width = Math.round(w * K); c.height = Math.round(h * K); const g = c.getContext('2d')!; g.scale(K / 100, K / 100);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const geo = new THREE.PlaneGeometry(w, h, 24, 1), v = geo.attributes.position; for (let i = 0; i < v.count; i++) v.setZ(i, v.getX(i) ** 2 * 0.07);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, /* panes do write depth, or the gap shading of the robot behind them lands on their text */ toneMapped: false, fog: false, side: THREE.DoubleSide })); mesh.renderOrder = 12; mesh.layers.enable(GLOW); root.add(mesh);
    return { mesh, g, tex, w: w * 100, h: h * 100, wide, phone, late, turn };
  };
  const speed = pane(2.9, 1.72, [-1.95, 1.72, 1.2, 0.9], [-0.1, 1.72, 1.2, 0.8], 0.1, 0.26), power = pane(1.42, 0.98, [2.5, 0.62, 1.4, 0.84], undefined, 0.3, -0.3), aim = pane(1.42, 0.98, [-2.12, -0.95, 1.9, 0.84], undefined, 0.42, 0.3), card = pane(2.5, 1.3, [1.78, -1.1, 2.6, 0.82], [0.1, -1.45, 2.4, 0.84], 0, -0.24), panes = [speed, power, aim, card];
  const glass = ({ g, w, h }: Pane, edge: string, solid = 0.8) => {
    g.clearRect(0, 0, w, h); const f = g.createLinearGradient(0, 0, w * 0.4, h); f.addColorStop(0, `rgba(38,46,60,${solid - 0.06})`); f.addColorStop(1, `rgba(14,16,21,${solid})`); g.fillStyle = f; g.beginPath(); g.roundRect(1.5, 1.5, w - 3, h - 3, 9); g.fill();
    g.lineWidth = 0.8; g.strokeStyle = edge; g.globalAlpha = 0.34; g.stroke(); g.globalAlpha = 1;
  };
  const text = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, weight = 500, align: CanvasTextAlign = 'left') => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };

  // Things that light up: rings, lines, the shot. MeshBasic with a colour above 1 is what makes it spill light.
  const lit = (color: string, power: number, more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...more });
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = root) => { const o = new THREE.Mesh(g, m); o.layers.enable(GLOW); o.renderOrder = 10; to.add(o); return o; };
  const ticks = (n: number, r: number, long: number, every: number) => { const a: number[] = []; for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2, L = i % every ? long * 0.45 : long, w = i % every ? 0.005 : 0.009, c = Math.cos(q), s = Math.sin(q), v = (k: number, d: number) => [c * k - s * d, s * k + c * d, 0]; const p = [v(r, -w), v(r + L, -w), v(r + L, w), v(r, w)]; a.push(...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return g; };
  const wheel = new THREE.Group(), R = 1.12, SPAN = Math.PI * 1.5; root.add(wheel);
  const dial = lit(ICE, 0.8), arcM = lit(BLUE, 2.2), markM = lit(ICE, 2.6), spinM = lit(ICE, 0.7);
  mesh(ticks(72, R + 0.09, 0.1, 6), dial, wheel); const arcG = new THREE.RingGeometry(R, R + 0.05, 160, 1, 0, SPAN), arc = mesh(arcG, arcM, wheel), mark = mesh(new THREE.PlaneGeometry(0.2, 0.022).translate(R + 0.06, 0, 0), markM, wheel), dash = mesh(ticks(24, R - 0.09, 0.03, 1), spinM, wheel);
  // The arc fills clockwise from lower left, like a speedometer that ends just past the target.
  arc.rotation.x = Math.PI; arc.rotation.z = -Math.PI * 1.25; mark.rotation.z = Math.PI * 1.25 - SPAN * (TARGET / 40);
  const floor = new THREE.Group(); root.add(floor); const compassM = lit(ICE, 0.75), coneM = lit(BLUE, 0.5); mesh(ticks(72, 1.95, 0.13, 9).rotateX(-Math.PI / 2), compassM, floor); mesh(new THREE.RingGeometry(1.9, 1.912, 128).rotateX(-Math.PI / 2), compassM, floor);
  const cone = mesh(new THREE.RingGeometry(1.92, 2.2, 32, 1, Math.PI - 0.16, 0.32).rotateX(-Math.PI / 2), coneM);

  // Where each shot goes. Dots, and the balls on their way.
  const shotM = lit(ICE, 1.5), dot = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), shotM, 34); dot.layers.enable(GLOW); dot.frustumCulled = false; root.add(dot);
  const round = new THREE.SphereGeometry(0.355, 32, 24), balls = Array.from({ length: BURST }, () => { const o = new THREE.Mesh(round, new THREE.MeshStandardMaterial({ color: '#f2cf1d', roughness: 0.5, transparent: true })); root.add(o); return { o, thrown: TARGET }; });
  /**
   * A ball comes up the middle of the turret, goes under the wheel, up the hood, and leaves at the hood's angle. Forward and up from the wheel's axle, 1 unit is 100 mm.
   * The speed is half the wheel's surface speed: a ball rolling between a wheel and a fixed hood. That half is an estimate, not a measurement. No drag. Shown at 0.45 speed.
   */
  const from = new THREE.Vector3(), LIP = -8.8 * Math.PI / 180 - HOOD, OUT = LIP + Math.PI / 2, IN = 0.2, FLY = 0.42, SLOW = 0.45, ride = (q: number) => new THREE.Vector2(Math.cos(q), Math.sin(q)).multiplyScalar(0.686), inside = new THREE.SplineCurve([new THREE.Vector2(0, -1.5), new THREE.Vector2(0.02, -1.05), ride(-1.2), ride((LIP - 1.2) / 2), ride(LIP)]), v2 = new THREE.Vector2();
  const path = (s: number, turns: number, dir: number, to: THREE.Vector3) => {
    if (s < 0) inside.getPoint(Math.max(0, 1 + s / IN), v2); else { const fast = 0.5 * Math.PI * 0.72 * turns; v2.copy(ride(LIP)); v2.x += Math.cos(OUT) * fast * s; v2.y += Math.sin(OUT) * fast * s - 98.1 / 2 * s * s; }
    return to.set(from.x - Math.cos(dir) * v2.x, from.y + v2.y, from.z + Math.sin(dir) * v2.x);
  };

  // Leader lines from a part to its pane, with a bright bead that keeps moving: data on its way.
  const thread = new THREE.CylinderGeometry(0.0065, 0.0065, 1, 6), bead = new THREE.SphereGeometry(0.034, 12, 8), Y = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const lead = (color: string) => { const m = lit(color, 1.2), k = lit(color, 3); return { m, k, l: mesh(thread, m), pin: mesh(bead, k), run: mesh(bead, k) }; }, leads = [lead(BLUE), lead(ICE), lead(ICE), lead(AGENT)];
  const tie = (L: ReturnType<typeof lead>, p: THREE.Vector3, q: THREE.Vector3, on: number, t: number) => {
    const show = on > 0.01; L.l.visible = L.pin.visible = show; L.run.visible = show && on > 0.98; if (!show) return; d.lerpVectors(p, q, out(on)); const len = d.distanceTo(p);
    L.l.position.lerpVectors(p, d, 0.5); L.l.scale.set(1, len, 1); L.l.quaternion.setFromUnitVectors(Y, c.copy(d).sub(p).normalize()); L.pin.position.copy(p); L.run.position.lerpVectors(p, q, t % 1); L.run.scale.setScalar(0.62); L.m.opacity = on * 0.75; L.k.opacity = on;
  };

  let v = 0, watts = 0, kS = 0, clock = 0, shots = 0, kick = 0, alive = false, tick = 0; const log: [number, number][] = [];
  const reset = () => { v = 0; kS = 0; clock = 0; shots = 0; log.length = 0; for (let i = 0; i < 2600; i++) spin(0.001, i / 1000 - 2.6); };
  const spin = (dt: number, now: number) => { watts = Math.max(0, Math.min(1, kS + KV * TARGET + KP * (TARGET - v))); v = Math.max(0, v + (watts - (v > 0.01 ? WHEEL.kS : Math.min(WHEEL.kS, watts)) - WHEEL.kV * v) / WHEEL.kA * dt); if (!log.length || now - log[log.length - 1][0] > 0.015) log.push([now, v]); };
  const run = (dt: number) => { let ms = Math.round(dt * 1000); while (ms-- > 0) { clock += 0.001; kS = FOUND * ease((clock - PRESS - 0.15) / 0.5); if (clock >= shotAt(shots)) { balls[shots++ % BURST].thrown = v; v *= 0.86; kick = 1; } spin(0.001, clock); } while (log.length && log[0][0] < clock - 7) log.shift(); };

  function draw(deg: number) {
    const gap = TARGET - v, fixed = kS > 0.17, tone = fixed ? GOOD : LOW;
    { const { g, w, h } = speed; glass(speed, BLUE); text(g, 'Flywheel speed', 14, 24, 12, '#b9c6d6'); text(g, v.toFixed(1), 14, 60, 34, '#fff', 600); const n = g.measureText(v.toFixed(1)).width; text(g, 'turns/s', 20 + n, 60, 12, '#b9c6d6');
      text(g, `${Math.abs(gap).toFixed(1)} ${gap < 0 ? 'over' : 'under'}`, w - 14, 60, 15, tone, 600, 'right'); text(g, `target ${TARGET}`, w - 14, 24, 12, '#b9c6d6', 500, 'right');
      const x = (s: number) => 14 + (s - clock + 5) / 5 * (w - 28), y = (q: number) => 76 + (36 - q) / 24 * (h - 90); g.save(); g.beginPath(); g.rect(14, 70, w - 28, h - 82); g.clip();
      g.strokeStyle = 'rgba(207,230,255,.1)'; g.lineWidth = 0.6; g.beginPath(); for (let q = 15; q <= 35; q += 5) { g.moveTo(14, y(q)); g.lineTo(w - 14, y(q)); } for (let s = Math.ceil(clock - 5); s <= clock; s++) { g.moveTo(x(s), 70); g.lineTo(x(s), h); } g.stroke();
      if (log.length) { g.beginPath(); log.forEach(([s, q], i) => i ? g.lineTo(x(s), y(q)) : g.moveTo(x(s), y(q))); g.lineTo(x(clock), y(TARGET)); g.lineTo(x(log[0][0]), y(TARGET)); g.closePath(); g.fillStyle = fixed ? 'rgba(95,211,154,.13)' : 'rgba(245,184,61,.13)'; g.fill();
        g.beginPath(); log.forEach(([s, q], i) => i ? g.lineTo(x(s), y(q)) : g.moveTo(x(s), y(q))); g.strokeStyle = BLUE; g.lineWidth = 2.2; g.lineJoin = 'round'; g.stroke(); }
      g.setLineDash([5, 4]); g.beginPath(); g.moveTo(14, y(TARGET)); g.lineTo(w - 14, y(TARGET)); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); g.setLineDash([]); g.restore(); }
    { const { g, w, h } = power; glass(power, ICE); text(g, 'Power', 12, 22, 11.5, '#b9c6d6'); text(g, `${Math.round(watts * 100)}%`, 12, 55, 30, '#fff', 600); const n = 22, k = (w - 24) / n; for (let i = 0; i < n; i++) { g.fillStyle = i / n < watts ? ICE : 'rgba(207,230,255,.16)'; g.fillRect(12 + i * k, h - 26, k * 0.6, 13); } }
    { const { g, w, h } = aim; glass(aim, ICE); text(g, 'Turret', 12, 22, 11.5, '#b9c6d6'); text(g, `${deg < 0 ? '\u2212' : ''}${Math.abs(deg).toFixed(1)}°`, 12, 55, 30, '#fff', 600); const x = (q: number) => w / 2 + (q - deg) * 2.6; g.save(); g.beginPath(); g.rect(12, h - 32, w - 24, 24); g.clip(); g.fillStyle = 'rgba(207,230,255,.5)'; for (let q = Math.round(deg / 5) * 5 - 40, end = q + 80; q <= end; q += 5) g.fillRect(x(q) - 0.4, h - 26, 0.8, q % 15 ? 6 : 13); g.fillStyle = BLUE; g.fillRect(w / 2 - 1, h - 31, 2, 19); g.restore(); }
    if (clock > ASK - 0.2 && clock < GONE + 1) { const { g, w, h } = card, down = clamp(1 - Math.abs(clock - PRESS) / 0.16), did = clock > PRESS; glass(card, AGENT, 0.95); text(g, 'Your agent', 14, 24, 12, AGENT, 600); text(g, did ? 'Most of the gap is closed.' : 'It settles 6 under the target.', 14, 47, 14.5, '#fff'); text(g, did ? 'Only because you pressed Apply.' : 'Raise kS so it gets moving?', 14, 66, 12.5, '#b9c6d6');
      text(g, 'kS', 14, h - 18, 13, '#b9c6d6'); text(g, did ? kS.toFixed(3) : '0', 34, h - 18, 17, '#fff', 600); if (!did) { text(g, '→', 49, h - 18, 14, '#b9c6d6'); text(g, FOUND.toFixed(3), 68, h - 18, 17, AGENT, 600); }
      const bw = 78 - down * 5, bh = 29 - down * 3, bx = w - 14 - 39 - bw / 2, by = h - 25 - bh / 2; g.beginPath(); g.roundRect(bx, by, bw, bh, 7); g.fillStyle = did ? 'rgba(95,211,154,.2)' : AGENT; g.fill(); text(g, did ? 'Applied' : 'Apply', w - 53, h - 20.5, 13, did ? GOOD : '#1b1530', 600, 'center');
      const r = (clock - PRESS) / 0.6; if (r > 0 && r < 1) { g.beginPath(); g.arc(w - 53, h - 25, 8 + r * 40, 0, 7); g.strokeStyle = AGENT; g.globalAlpha = 1 - r; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1; } }
    for (const p of panes) p.tex.needsUpdate = true;
  }

  return {
    /** Wheel speed as a share of the target. */
    speed: () => v / TARGET,
    /** on: 0 to 1, how much is here. dt and t in seconds. turret: its angle. wheelAt, hubAt: where the parts are now. */
    set(on: number, dt: number, t: number, turret: number, wheelAt: THREE.Vector3, turretAt: THREE.Vector3, wide: boolean, squeeze: number, still: boolean) {
      root.visible = on > 0.001; if (!root.visible) { alive = false; return; }
      if (!alive) { alive = true; reset(); if (still) { kS = FOUND; run(8.4); } }
      if (!still) { run(Math.min(dt, 0.05)); kick *= Math.exp(-dt * 7); }
      if (tick++ % 2 === 0 || still) draw(-turret * 180 / Math.PI) /* right is positive, 0 is the robot's front */;
      const come = (late: number) => ease((on - late) / 0.5), asks = still ? 1 : ease((clock - ASK) / 0.5) * (1 - ease((clock - GONE) / 0.6)), shows = [come(0.1), come(0.3), come(0.42), Math.min(on, asks)];
      wheel.position.copy(wheelAt); wheel.rotation.y = 0.42; /* faces the camera, whichever way the turret points */ wheel.scale.setScalar(0.7 + 0.3 * out(on) + kick * 0.03); wheel.translateZ(0.62);
      arcG.setDrawRange(0, Math.floor(160 * clamp(v / 40) * come(0)) * 6); arcM.color.set(kS > 0.17 ? GOOD : BLUE).multiplyScalar(2 + kick * 2.5); dash.rotation.z = -t * 2.2; for (const [m, k] of [[dial, 0.7], [arcM, 1], [markM, 1], [spinM, 0.6], [compassM, 0.55], [coneM, 0.55]] as const) m.opacity = k * come(0);
      floor.position.copy(turretAt); floor.scale.setScalar(0.6 + 0.4 * out(on)); cone.position.copy(turretAt); cone.rotation.y = turret;
      from.copy(wheelAt); for (let i = 0; i < 34; i++) { path(i / 33 * FLY, TARGET, turret, a); const s = clamp(come(0.4) * 34 - i) * (1 - i / 45); dot.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(a)); } dot.instanceMatrix.needsUpdate = true; shotM.opacity = 0.75;
      // Each ball is the newest one from its place in the burst that has started up the turret.
      balls.forEach(({ o, thrown }, i) => { let n = Math.floor(clock / EVERY + 1) * BURST + i; while (n >= 0 && (clock - shotAt(n)) * SLOW < -IN) n -= BURST; const s = (clock - shotAt(n)) * SLOW; o.visible = n >= 0 && s < FLY && !still && on > 0.6; if (o.visible) { path(s, thrown, turret, o.position); o.material.opacity = Math.min(1, (FLY - s) * 12); } });
      panes.forEach((p, i) => {
        const place = !wide ? p.phone : i === 2 && squeeze < 0.9 ? undefined /* it would sit on the words */ : p.wide, k = place ? shows[i] : 0; p.mesh.visible = k > 0.01; if (!place) { leads[i].l.visible = leads[i].pin.visible = leads[i].run.visible = false; return; }
        at([place[0] * squeeze, place[1], place[2], 1], p.mesh.position); p.mesh.position.y += Math.sin(t * 0.9 + i * 1.9) * 0.035; p.mesh.lookAt(eye); p.mesh.rotateY(wide ? p.turn : p.turn * 0.4); p.mesh.scale.set(squeeze * place[3] * (0.55 + 0.45 * out(k)), squeeze * place[3] * Math.max(0.02, out(k * 1.5 - 0.5)), 1); p.mesh.material.opacity = Math.min(1, k * 1.6);
        // The line leaves the part first. The pane opens when it gets there.
        b.set((i === 0 || i === 2 ? 1 : -1) * p.w / 200, i === 3 ? p.h / 200 * 0.5 : -p.h / 200 * 0.35, 0.02); p.mesh.updateMatrixWorld(); b.applyMatrix4(p.mesh.matrixWorld);
        if (i === 2) a.copy(turretAt).addScaledVector(right, -1.9 * floor.scale.x); else a.copy(wheelAt).addScaledVector(near, 0.62).addScaledVector(right, i === 0 ? -0.86 : i === 1 ? 1.08 : 0.5).addScaledVector(up, i === 0 ? 0.72 : i === 1 ? 0.1 : -0.95);
        tie(leads[i], a, b, clamp(k * 2), i === 3 ? 1 - (t * 0.8) % 1 : t * 0.55 + i * 0.3);
      });
    },
    dispose() { for (const p of panes) { p.tex.dispose(); p.mesh.geometry.dispose(); p.mesh.material.dispose(); } root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); },
  };
}
