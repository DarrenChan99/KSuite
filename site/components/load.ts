import * as THREE from 'three';
import { GLOW } from './gaps';

/** The K Load scene. New code streams in as separate characters, forms a page, is checked line by line, then locks into the hub. The last good page stays behind it. */
const ROWS = 17, COLS = 46, W = 1.3, H = 0.86, CW = W / COLS, RH = H / ROWS;
const clamp = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v, ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); }, out = (t: number) => 1 - (1 - clamp(t)) ** 3;
type Cell = { x: number; y: number; from: THREE.Vector3; bend: number; late: number; tone: number; roll: number };

/** Characters laid out like a page of Java: indents, words, gaps. Same page every time. */
function page(seed: number) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, cells: Cell[] = [], indent = [0, 1, 1, 2, 2, 3, 3, 2, 1, 1, 2, 3, 3, 2, 2, 1, 0];
  for (let r = 0; r < ROWS; r++) {
    if (r === 8) continue; let c = 1 + indent[r] * 3; const end = Math.min(COLS - 2, c + (r === 0 || r === ROWS - 1 ? 12 : 12 + rnd() * 24));
    while (c < end) { const word = 2 + Math.floor(rnd() * 6), tone = rnd() < 0.26 ? 1 : rnd() < 0.5 ? 0.62 : 0.4; for (let k = 0; k < word && c < end; k++, c++) cells.push({ x: (c + 0.5) * CW - W / 2, y: H / 2 - (r + 0.5) * RH, from: new THREE.Vector3(3.5 + rnd() * 4.5, 1.2 + rnd() * 3.4, 2.4 + rnd() * 3), bend: (rnd() - 0.5) * 2.6, late: r / ROWS * 0.45 + rnd() * 0.3, tone, roll: rnd() * 9 }); c++; }
  }
  return cells;
}
function glow() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, k = g.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.3, 'rgba(255,255,255,.32)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }

const RAW = new THREE.Color('#ff9a3d'), OK = new THREE.Color('#ffffff'), OLD = new THREE.Color('#8d93a3');

export function createLoad(scene: THREE.Scene) {
  const root = new THREE.Group(); root.position.set(0.04, 1.7, 1.77); root.visible = false; scene.add(root);
  const box = new THREE.BoxGeometry(CW * 0.86, RH * 0.36, 0.018), cells = page(7), olds = page(91), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), size = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1), c = new THREE.Color();
  const make = (n: number) => { const i = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ transparent: true }), n); i.frustumCulled = false; i.setColorAt(0, OK); root.add(i); return i; }, fresh = make(cells.length), old = make(olds.length);
  const glass = () => { const g = new THREE.Mesh(new THREE.BoxGeometry(W + 0.12, H + 0.1, 0.022), new THREE.MeshStandardMaterial({ color: '#0d0e11', metalness: 0.2, roughness: 0.75, transparent: true, envMapIntensity: 0.5 })); root.add(g); return g; }, back = glass(), front = glass();
  const tex = glow(), add = (color: string, w: number, h: number) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); root.add(g); return g; };
  const beam = add('#ffffff', W * 1.5, 0.16), flare = add('#ffe2bd', 4.6, 3.4), core = new THREE.Mesh(new THREE.BoxGeometry(W + 0.12, 0.008, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5, 5), transparent: true })); root.add(core);
  const rings = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.35, 1.15), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); root.add(r); return r; });
  for (const o of [fresh, core, ...rings]) o.layers.enable(GLOW);
  // This one lights the black plates around the hub, which is what makes it look like it's really there.
  const lamp = new THREE.PointLight('#ffb066', 0, 9, 1.6); root.add(lamp);
  const op = (o: THREE.Mesh, v: number) => { (o.material as THREE.Material).opacity = v; o.visible = v > 0.003; };
  let last = -1, lastOn = -1;
  return {
    /** on: 0 to 1, how much of the scene is here. s: 0 to 1, how far the upload is. t: seconds. aside: where the new page waits, in x. */
    set(on: number, s: number, t: number, aside: number) {
      root.visible = on > 0.001; lamp.visible = root.visible; if (!root.visible) return;
      const come = clamp(s / 0.32), check = clamp((s - 0.34) / 0.36), lock = ease((s - 0.73) / 0.2), hit = clamp((s - 0.9) / 0.1), row = check * (H + 0.12) - 0.06, hover = 1 - lock;
      const Z = 0.17 + hover * 1.05, scale = 1 + hover * 0.62, X = hover * aside, Y = hover * 0.22 + Math.sin(t * 1.3) * 0.012 * hover, warm = 1 - check;
      front.position.set(X, Y, Z - 0.02); front.scale.setScalar(scale); op(front, on * 0.9 * ease(come * 1.6 - 0.5));
      if (Math.abs(s - last) > 1e-5 || Math.abs(on - lastOn) > 1e-4 || come < 1 || hover > 0) {
        cells.forEach((k, i) => {
          const u = out((come * 1.18 - k.late * 0.72) / 0.46), f = 1 - u, sweep = H / 2 - k.y, seen = clamp((row - sweep) / 0.05), near = check > 0 && check < 1 ? Math.max(0, 1 - Math.abs(row - sweep) / 0.09) : 0;
          p.set(X + k.x * scale + k.from.x * f + k.bend * f * u * 1.4, Y + k.y * scale + k.from.y * f * f + Math.sin(f * 5 + k.roll) * f * 0.35, Z + k.from.z * f * u + near * 0.07);
          q.setFromAxisAngle(z, f * (0.5 + k.bend * 0.7)); size.set(scale * (1 + f * u * 9), scale * (1 - f * 0.45), 1); m.compose(p, q, size); fresh.setMatrixAt(i, m);
          const lit = k.tone * (1.25 + 0.75 * f) + near * 6 + (1 - Math.abs(hit * 2 - 1)) * 2.2 * (hit > 0 && hit < 1 ? 1 : 0); c.copy(RAW).lerp(OK, seen).multiplyScalar(lit * (seen ? 1 : 1.35)); fresh.setColorAt(i, c);
        });
        fresh.instanceMatrix.needsUpdate = true; fresh.instanceColor!.needsUpdate = true;
      }
      // The last good build steps back to make room. It never leaves.
      const bz = 0.13 - lock * 0.02, by = lock * 0.5; back.position.set(0, by, bz - 0.02 - lock * 0.1); op(back, on * 0.8);
      olds.forEach((k, i) => { m.makeTranslation(k.x, k.y + by, bz - lock * 0.1); old.setMatrixAt(i, m); old.setColorAt(i, c.copy(OLD).multiplyScalar(k.tone * (1 - lock * 0.35))); }); old.instanceMatrix.needsUpdate = true; old.instanceColor!.needsUpdate = true;
      op(fresh, on); op(old, on);
      const sweeping = check > 0 && check < 1 ? on : 0, by2 = Y + (H / 2 - row) * scale; beam.position.set(X, by2, Z + 0.05); beam.scale.x = scale; op(beam, sweeping * 0.85); core.position.set(X, by2, Z + 0.03); core.scale.x = scale; op(core, sweeping);
      const bang = hit > 0 ? (1 - hit) ** 1.5 : 0; flare.position.set(0, 0, 0.3); op(flare, on * Math.max(bang * 0.42, hover * 0.1 * come));
      rings.forEach((r, i) => { const h = clamp(hit * 1.35 - i * 0.16); r.position.set(0, 0, 0.12 + i * 0.05); r.scale.setScalar(0.5 + out(h) * (2.2 + i * 0.7)); op(r, h > 0 && h < 1 ? on * (1 - h) * 0.8 : 0); });
      lamp.position.set(X, by2 * sweeping, Z + 0.75); lamp.color.copy(RAW).lerp(OK, 1 - warm); lamp.intensity = on * (come * 5 + sweeping * 5 + bang * 10 + hit * 1.6);
      last = s; lastOn = on;
    },
    dispose() { tex.dispose(); box.dispose(); fresh.dispose(); old.dispose(); },
  };
}
