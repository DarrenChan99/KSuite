import * as THREE from 'three';
import { loadRobot, pulley, type Robot } from './robot';
import { createLoad } from './load';
import { createGaps } from './gaps';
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
  { pos: [0, 69, 0.3], at: [0, 0, 0], side: 1, fov: 34, phone: 2.1 },
  { pos: [4.6, 4.2, 8.2], at: [0.1, 1.85, 1.6], side: 1, fov: 30, phone: 1.35 },
  { pos: [3.4, 5.3, 7.4], at: [0.05, 3.55, 0.2], side: 1, fov: 30, phone: 1.25 },
].map(s => ({ ...s, pos: new THREE.Vector3(...s.pos as [number, number, number]), at: new THREE.Vector3(...s.at as [number, number, number]) }));
/** A route on the 3.66 m field, in the same units as the robot. */
const ROUTE = new THREE.CatmullRomCurve3([[-12, 12], [-10, 2], [-2, -3], [5, -11], [12, -10], [11, 1], [3, 5], [-4, 12]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');

const WHEELS = ['wheelFL', 'wheelFR', 'wheelBL', 'wheelBR'], ROLLERS = ['intakeF', 'intakeB', 'rollA', 'rollB', 'rollC', 'rollD', 'rollE', 'rollF'];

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
  // The robot arrives after the words do. Until then the canvas stays empty, then fades in.
  let bot: Robot | undefined, dirty = 3; canvas.style.opacity = '0'; r.shadowMap.autoUpdate = false;
  // No model in this build, or it failed to load: a plain robot plays the part.
  (model ? loadRobot('/robot.glb').catch(e => { console.warn('The robot model did not load', e); return simpleRobot(); }) : Promise.resolve(simpleRobot())).then(b => { if (!alive) return; bot = b; scene.add(b.root); r.compile(scene, cam); dirty = 3; requestAnimationFrame(() => { canvas.style.opacity = ''; }); });

  // Field, drawn only for Autos.
  const field = new THREE.Group(), tile = new THREE.LineBasicMaterial({ color: '#6b6b6b', transparent: true, depthWrite: false }), pts: number[] = []; for (let i = 0; i <= 6; i++) { const q = -18.3 + i * 6.1; pts.push(q, 0, -18.3, q, 0, 18.3, -18.3, 0, q, 18.3, 0, q); }
  field.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), tile)); const pathMat = new THREE.MeshBasicMaterial({ color: '#7cc8ff', transparent: true, depthWrite: false, toneMapped: false, fog: false }), path = new THREE.Mesh(new THREE.TubeGeometry(ROUTE, 260, 0.14, 8), pathMat); path.position.y = 0.04; field.add(path); const count = path.geometry.index!.count;
  const dotMat = new THREE.MeshBasicMaterial({ color: '#ededed', transparent: true, depthWrite: false, toneMapped: false, fog: false }); for (const u of [0, 0.36, 0.62, 1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), dotMat); d.rotation.x = -Math.PI / 2; d.position.copy(ROUTE.getPointAt(u)).setY(0.08); field.add(d); }
  field.position.y = 0.03; scene.add(field);

  // The pulley K Tools draws while you scroll.
  const hold = new THREE.Group(); scene.add(hold); const made = new Map<number, THREE.Group>(); let shown = 0;
  const teeth = (n: number) => { if (n === shown) return; shown = n; hold.clear(); let g = made.get(n); if (!g) made.set(n, g = pulley(n)); hold.add(g); };

  const load = createLoad(scene);

  let want = 0, p = 0, raf = 0, prev = 0, flySpin = 0, wide = true, big = true, t0 = performance.now(); const live: Live = { teeth: 20, load: 0, auto: 0 }; let onLive: (l: Live) => void = () => {};
  const pos = new THREE.Vector3(), at = new THREE.Vector3(), tmp = new THREE.Vector3(), up = new THREE.Vector3(), rootPos = new THREE.Vector3(); let last = -1, tick = 0;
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

    const open = inOut(p, 0.5, 1, 1.4, 1.75), moved = Math.abs(p - last) > 1e-4; last = p; if (bot) for (const x of bot.parts) x.o.position.copy(x.home).addScaledVector(x.away, ease(Math.min(1, Math.max(0, open * 1.2 - x.delay))));
    // Tools
    const pull = inOut(p, 0.7, 1.02, 1.38, 1.6), n = Math.round(20 + 40 * seg(p, 0.92, 1.4) / 2) * 2 - 20; live.teeth = Math.max(20, Math.min(60, n)); hold.visible = pull > 0.001; if (hold.visible) { teeth(live.teeth); hold.position.set(4.3, 6.3 - (1 - pull) * 1.6, 1.2); hold.scale.setScalar(2.1 * Math.max(0.001, pull)); hold.rotation.set(0.32, -0.42 + t * 0.12, 0); }
    // Autos
    const drive = seg(p, 1.72, 2.45), u = Math.max(0, Math.min(1, drive)); live.auto = u; field.visible = field01 > 0.001; tile.opacity = field01 * 0.75; pathMat.opacity = dotMat.opacity = field01; path.geometry.setDrawRange(0, Math.floor(count * u / 24) * 24);
    rootPos.set(0, 0, 0); if (bot) { bot.root.rotation.y = 0; if (field01 > 0.001) { ROUTE.getPointAt(u, tmp); rootPos.set(tmp.x * field01, 0, tmp.z * field01); ROUTE.getTangentAt(u, tmp); bot.root.rotation.y = Math.atan2(-tmp.z, tmp.x) * field01; } bot.root.position.copy(rootPos); for (const w of WHEELS) bot.node(w).rotation.z = -u * 90; }
    key.position.set(5 + rootPos.x, 12, 7 + rootPos.z); key.target.position.copy(rootPos); (scene.fog as THREE.Fog).near = (20 + field01 * 180) * away; (scene.fog as THREE.Fog).far = (44 + field01 * 260) * away;
    // Load. The new build waits above, gets checked, then drops in. The last good one stays underneath.
    const L = inOut(p, 2.72, 2.95, 3.5, 3.75), step = Math.max(0, Math.min(1, (p - 2.75) / 0.43)); live.load = step; if (bot) for (const m of bot.cover) { const o = 1 - inOut(p, 2.55, 2.85, 3.5, 3.75); m.transparent = o < 1; m.opacity = o; m.visible = o > 0.01; }
    // The room dims, so the code is the brightest thing in it.
    load.set(L, step, t, wide ? -0.16 : 0.65); /* a phone would cut the page off on the left */ scene.environmentIntensity = 0.9 - 0.52 * L; key.intensity = 3 - 2.1 * L; rim.intensity = 3.4 - 1.6 * L;
    // Dash
    flySpin += dt * (still ? 0 : 1.2 + 26 * seg(p, 3.4, 4)); const swing = still ? 0 : Math.sin(t * 0.35) * 0.3 * idle;
    if (bot) { bot.node('flywheel').rotation.z = -flySpin; ROLLERS.forEach((n, i) => { bot!.node(n).rotation.z = (i % 2 ? 1 : -1) * flySpin * 0.25 * (1 - seg(p, 2.4, 3)); }); bot.node('turret').rotation.y = swing; }
    if (moved || dirty > 0 || (swing && ++tick % 3 === 0)) { r.shadowMap.needsUpdate = true; dirty--; }
    if (bot && ao) { slow = now - t0 > 4000 && dt > 0.028 ? slow + 1 : Math.max(0, slow - 2); if (slow > 45) ao = false; }
    if (ao && big) gaps.render(scene, cam); else r.render(scene, cam); onLive(live);
  }
  raf = requestAnimationFrame(draw);
  const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && alive && on) { prev = performance.now(); raf = requestAnimationFrame(draw); } }; let on = true; document.addEventListener('visibilitychange', vis);
  return { to(v: number) { want = v; }, jump(v: number) { want = p = v; }, run(v: boolean) { if (v !== on) { on = v; vis(); } }, live(f: typeof onLive) { onLive = f; }, dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); pm.dispose(); gaps.dispose(); load.dispose(); r.dispose(); } };
}
