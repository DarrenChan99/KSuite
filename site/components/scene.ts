import * as THREE from 'three';
import { loadRobot, pulley, type Robot } from './robot';
import { createLoad } from './load';
import { createGaps } from './gaps';
import { createHud, HOOD } from './hud';
import { createField } from './field';
import { simpleRobot } from './simple-robot';

export type Live = { teeth: number; load: number; auto: number };
const ease = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t * t * t * (t * (6 * t - 15) + 10);
/** 0 before a, 1 after b. */
const seg = (p: number, a: number, b: number) => ease((p - a) / (b - a));
const inOut = (p: number, a: number, b: number, c: number, d: number) => seg(p, a, b) * (1 - seg(p, c, d));

/** Camera stops, by chapter: 0 opening, 1 Tools, 2 Autos, 3 Load, 4 Dash. Each holds still while you read. */
const STOPS = [
  { pos: [9.6, 5.6, 11.2], at: [-0.2, 2.05, 0], side: 0, fov: 30, phone: 1.75 },
  { pos: [11.6, 7.8, 16.6], at: [-0.1, 3.3, 0], side: 1, fov: 32, phone: 1.75 },
  { pos: [0, 74, -0.3], at: [0, 0, -0.6], side: 1, fov: 34, phone: 2.1 },
  { pos: [4.6, 4.2, 8.2], at: [0.1, 1.85, 1.6], side: 1, fov: 30, phone: 1.35 },
  { pos: [5.7, 5.8, 12.2], at: [0.1, 3.7, 0], side: 0.75, fov: 30, phone: 1.45 },
].map(s => ({ ...s, pos: new THREE.Vector3(...s.pos as [number, number, number]), at: new THREE.Vector3(...s.at as [number, number, number]) }));
/** An example route around the HIVE, in the same units as the robot. Not a real auto of ours. */
const ROUTE = new THREE.CatmullRomCurve3([[-9.5, 14.4], [-11, 6], [-10.4, -4], [-5, -10.6], [4, -11], [10.8, -6], [11, 4], [5, 11]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');

const WHEELS = ['wheelFL', 'wheelFR', 'wheelBL', 'wheelBR'];
/** Balls come in at both ends, go under the rollers, and up through the turret in the middle. So each end turns one way, and the two ends turn opposite ways. */
const ROLLERS: [string, 1 | -1][] = [['intakeB', 1], ['rollA', 1], ['rollB', 1], ['rollC', 1], ['intakeF', -1], ['rollF', -1], ['rollE', -1], ['rollD', -1]];
/** The turret turns this far for K Dash, so the shot leaves to the right and a little toward you. */
const AIM = 160 * Math.PI / 180;

// The stock tone curves push dark greys to pure black, which swallows black plates. This one leaves darks alone and only rolls off the highlights.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure; float top = max(color.r, max(color.g, color.b)); if (top < 0.7) return color;
  float to = 1.0 - 0.09 / (top - 0.4); return mix(color * to / top, vec3(to), 1.0 - 1.0 / (0.12 * (top - to) + 1.0)); }`);

/** A dark photo studio: a few big soft lights. Black plastic only reads as a shape when it has something bright to reflect. */
function studio() {
  const s = new THREE.Scene(); s.background = new THREE.Color('#0b0b0d');
  const lamp = (w: number, h: number, x: number, y: number, z: number, power: number, tint = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lamp(7, 7, 0, 8, 1, 5); lamp(2.2, 9, 8, 2.5, 5, 9); lamp(2.2, 9, -8, 3, 3, 7); lamp(10, 2, 0, 4, -8, 9, '#dfe6ff'); lamp(14, 5, 3, 1.5, 9, 1.5); lamp(5, 9, 9, 1, -1, 1.6); lamp(30, 30, 0, -9, 0, 0.3);
  return s;
}

export function createScene(canvas: HTMLCanvasElement, still: boolean, model: boolean) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), bg = new THREE.Color('#191919'); scene.background = bg; scene.fog = new THREE.Fog(bg, 16, 40);
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(studio(), 0.02).texture; scene.environmentIntensity = 0.9;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 400), key = new THREE.DirectionalLight('#fff6ea', 3); key.position.set(5, 10, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -8, right: 8, top: 9, bottom: -8, near: 1, far: 34 }); key.shadow.radius = 6; key.shadow.bias = -0.0004;
  const rim = new THREE.DirectionalLight('#cfe0ff', 3.4); rim.position.set(6, 6, -9); scene.add(key, key.target, rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.5, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // Too slow for phones, and switched off if a laptop can't keep up.
  const gaps = createGaps(r); let ao = !still, slow = 0;
  let alive = true;
  // A plain cart stands in while the real robot downloads. Both are drawn from the same camera, so the swap is a cross-fade and nothing moves.
  let bot: Robot, dirty = 3; r.shadowMap.autoUpdate = false;
  const show = (b: Robot) => { if (bot) scene.remove(bot.root); bot = b; scene.add(b.root); dirty = 3; last = -1; b.root.updateMatrixWorld(true); const f = b.node('flywheel'); f.worldToLocal(new THREE.Box3().setFromObject(f).getCenter(wheelMid)); /* the middle of the wheel, whatever its own origin is */ };
  let next: Robot | undefined, leaving: HTMLCanvasElement | undefined;
  /** Keep a picture of the cart on top and let it fade while the robot is drawn underneath. */
  const swap = () => {
    const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d')!.drawImage(canvas, 0, 0); c.className = 'leaving'; c.setAttribute('aria-hidden', 'true'); canvas.after(c); leaving = c;
    show(next!); next = undefined; const done = () => { c.remove(); if (leaving === c) leaving = undefined; };
    if (still) done(); else c.animate([{ opacity: getComputedStyle(canvas).opacity }, { opacity: 0 }], { duration: 700, easing: 'ease-in-out', fill: 'forwards' }).finished.then(done, done);
  };
  // No model in this build, or it failed to load: the plain robot plays the part.
  if (model) loadRobot('/robot.glb').catch(e => { console.warn('The robot model did not load', e); return simpleRobot(); }).then(async b => { await r.compileAsync(b.root, cam, scene); if (alive) next = b; });

  // Field, drawn only for Autos.
  const field = new THREE.Group(), ground = createField(r); field.add(ground.root);
  const pathMat = new THREE.MeshBasicMaterial({ color: '#7cc8ff', transparent: true, depthWrite: false, toneMapped: false, fog: false }), path = new THREE.Mesh(new THREE.TubeGeometry(ROUTE, 260, 0.14, 8), pathMat); path.position.y = 0.04; field.add(path); const count = path.geometry.index!.count;
  const dotMat = new THREE.MeshBasicMaterial({ color: '#ededed', transparent: true, depthWrite: false, toneMapped: false, fog: false }); for (const u of [0, 0.36, 0.62, 1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), dotMat); d.rotation.x = -Math.PI / 2; d.position.copy(ROUTE.getPointAt(u)).setY(0.08); field.add(d); }
  field.position.y = 0.03; scene.add(field);

  // The pulley K Tools draws while you scroll.
  const hold = new THREE.Group(); scene.add(hold); const made = new Map<number, THREE.Group>(); let shown = 0;
  const teeth = (n: number) => { if (n === shown) return; shown = n; hold.clear(); let g = made.get(n); if (!g) made.set(n, g = pulley(n)); hold.add(g); };

  const load = createLoad(scene), hud = createHud(scene, STOPS[4].pos, STOPS[4].at), wheelAt = new THREE.Vector3(), wheelMid = new THREE.Vector3(), turretAt = new THREE.Vector3();

  let last = -1, fresh = true; canvas.style.opacity = '0'; show(simpleRobot(model)); const idle0 = setTimeout(() => ground.warm(), 1500);
  let want = 0, p = 0, raf = 0, prev = 0, flySpin = 0, rollSpin = 0, wide = true, big = true, t0 = performance.now(); const live: Live = { teeth: 20, load: 0, auto: 0 }; let onLive: (l: Live) => void = () => {};
  const pos = new THREE.Vector3(), at = new THREE.Vector3(), tmp = new THREE.Vector3(), up = new THREE.Vector3(), rootPos = new THREE.Vector3(); let tick = 0;
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; big = w > 860; wide = big || w > h * 1.3; /* a phone on its side has room beside the robot */ r.setPixelRatio(Math.min(devicePixelRatio, big ? 2 : 1.6)); r.setSize(w, h, false); gaps.size(canvas.width, canvas.height); cam.aspect = w / h; };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  function draw(now: number) {
    if (!alive) return; raf = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - prev) / 1000 || 0.016); prev = now;
    p = still ? Math.round(want) : p + (want - p) * (1 - Math.exp(-dt * 7)); const t = still ? 0 : (now - t0) / 1000;
    // Move between stops only in the middle of each step.
    const i = Math.min(STOPS.length - 2, Math.max(0, Math.floor(p))), f = seg(p - i, 0.42, 1), a = STOPS[i], b = STOPS[i + 1];
    pos.lerpVectors(a.pos, b.pos, f); at.lerpVectors(a.at, b.at, f); const field01 = inOut(p, 1.5, 2, 2.42, 2.9);
    if (field01 > 0 && i <= 2) pos.y += Math.sin(f * Math.PI) * 1.5;
    // The opening turns slowly by itself.
    const idle = 1 - seg(p, 0, 0.6); if (idle > 0) { const q = Math.sin(t * 0.16) * 0.5 * idle; pos.sub(at).applyAxisAngle(up.set(0, 1, 0), q).add(at); }
    const side = (a.side + (b.side - a.side) * f), away = wide ? 1 : a.phone + (b.phone - a.phone) * f; cam.position.copy(at).add(tmp.copy(pos).sub(at).multiplyScalar(away)); cam.up.set(0, 1, 0); cam.fov = a.fov + (b.fov - a.fov) * f; cam.lookAt(at);
    // Leave room for the words: beside the robot on a laptop, under it on a phone.
    const W = canvas.clientWidth, H = canvas.clientHeight; cam.setViewOffset(W, H, wide ? -W * (0.11 + 0.08 * side) : 0, wide ? H * 0.045 * (1 - side) : H * (0.09 * side + 0.1), W, H); cam.updateProjectionMatrix();

    const open = inOut(p, 0.5, 1, 1.4, 1.75), moved = Math.abs(p - last) > 1e-4; last = p; for (const x of bot.parts) x.o.position.copy(x.home).addScaledVector(x.away, ease(Math.min(1, Math.max(0, open * 1.2 - x.delay))));
    // Tools
    const pull = inOut(p, 0.7, 1.02, 1.38, 1.6), n = Math.round(20 + 40 * seg(p, 0.92, 1.4) / 2) * 2 - 20; live.teeth = Math.max(20, Math.min(60, n)); hold.visible = pull > 0.001; if (hold.visible) { teeth(live.teeth); hold.position.set(4.3, 6.3 - (1 - pull) * 1.6, 1.2); hold.scale.setScalar(2.1 * Math.max(0.001, pull)); hold.rotation.set(0.32, -0.42 + t * 0.12, 0); }
    // Autos
    const drive = seg(p, 1.72, 2.45), u = Math.max(0, Math.min(1, drive)); live.auto = u; field.visible = field01 > 0.001; ground.fade(field01); pathMat.opacity = dotMat.opacity = field01; path.geometry.setDrawRange(0, Math.floor(count * u / 24) * 24);
    rootPos.set(0, 0, 0); { bot.root.rotation.y = 0; if (field01 > 0.001) { ROUTE.getPointAt(u, tmp); rootPos.set(tmp.x * field01, 0, tmp.z * field01); /* the field slides in around the robot, so the robot is always on its route and never inside the HIVE */ field.position.set(rootPos.x - tmp.x, 0.03, rootPos.z - tmp.z); ROUTE.getTangentAt(u, tmp); bot.root.rotation.y = Math.atan2(-tmp.z, tmp.x) * field01; } bot.root.position.copy(rootPos); for (const w of WHEELS) bot.node(w).rotation.z = -u * 90; }
    { // On the field the light has to cover the HIVE and the walls, not only the robot.
      const wideLight = 1 + 2.4 * field01, k = 1 - field01, c = key.shadow.camera; key.target.position.set(rootPos.x * k, 0, rootPos.z * k); key.position.set(5, 12, 7).multiplyScalar(wideLight).add(key.target.position);
      if (Math.abs(c.right - 8 * wideLight) > 1e-3) { c.left = c.bottom = -8 * wideLight; c.right = 8 * wideLight; c.top = 9 * wideLight; c.far = 34 * wideLight; c.updateProjectionMatrix(); dirty = Math.max(dirty, 1); } } (scene.fog as THREE.Fog).near = (20 + field01 * 180) * away; (scene.fog as THREE.Fog).far = (44 + field01 * 260) * away;
    // Load. The new build waits above, gets checked, then drops in. The last good one stays underneath.
    const L = inOut(p, 2.72, 2.95, 3.5, 3.75), step = Math.max(0, Math.min(1, (p - 2.75) / 0.43)); live.load = step; for (const m of bot.cover) { const o = 1 - inOut(p, 2.55, 2.85, 3.5, 3.75); m.transparent = o < 1; m.opacity = o; m.visible = o > 0.01; }
    // The room dims, so the code is the brightest thing in it.
    load.set(L, step, t, wide ? -0.16 : 0.65); /* a phone would cut the page off on the left */ const D = seg(p, 3.55, 3.95); scene.environmentIntensity = 0.9 - 0.52 * L - 0.42 * D; key.intensity = 3 - 2.1 * L - 1.7 * D; rim.intensity = 3.4 - 1.6 * L - 0.6 * D;
    // Dash
    const rest = still ? 0 : 1 - L; /* K Load only swaps code while nothing runs */ flySpin += dt * rest * (1.2 + 15 * D * hud.speed()); rollSpin += dt * rest * (1.3 + 3 * D); const swing = (still ? 0 : Math.sin(t * 0.35) * 0.3 * idle + Math.sin(t * 0.55) * 0.08 * D) + AIM * D;
    { bot.drive(-flySpin); for (const [n, way] of ROLLERS) bot.node(n).rotation.z = way * rollSpin; bot.node('hood').rotation.z = HOOD; bot.node('turret').rotation.y = swing; }
    wheelAt.copy(wheelMid); bot.node('flywheel').localToWorld(wheelAt); bot.node('turret').getWorldPosition(turretAt); hud.set(D, dt, t, swing, wheelAt, turretAt, wide, wide ? Math.min(1, W / H / 1.6) : 1, still);
    if (moved || dirty > 0 || (swing && ++tick % 3 === 0)) { r.shadowMap.needsUpdate = true; dirty--; }
    if (ao) { slow = now - t0 > 4000 && dt > 0.028 ? slow + 1 : Math.max(0, slow - 2); if (slow > 45) ao = false; }
    if (ao && big) gaps.render(scene, cam, L > 0.001 || D > 0.001); else r.render(scene, cam); if (next) swap(); if (fresh) { fresh = false; canvas.style.opacity = ''; } onLive(live);
  }
  raf = requestAnimationFrame(draw);
  const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && alive && on) { prev = performance.now(); raf = requestAnimationFrame(draw); } }; let on = true; document.addEventListener('visibilitychange', vis);
  return { to(v: number) { want = v; }, jump(v: number) { want = p = v; }, run(v: boolean) { if (v !== on) { on = v; vis(); } }, live(f: typeof onLive) { onLive = f; }, dispose() { alive = false; clearTimeout(idle0); leaving?.remove(); cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); pm.dispose(); gaps.dispose(); load.dispose(); hud.dispose(); ground.dispose(); r.dispose(); } };
}
