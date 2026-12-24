import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The BIOBUZZ field, 1 unit is 100 mm. x is right and z is toward the audience.
 * Sizes are from the Competition Manual TU08, section 9: figures 9-2 and 9-3 (tape), 9-8 to 9-11 (HIVE), 9-12 (FLOWER), 10-2 (where the balls start).
 * Read off a drawing, not given in the text: wall height, bar thickness and the shape of the HIVE arm. No FIRST or BIOBUZZ logos, on purpose.
 */
const HALF = 18.29, TILE = HALF / 3, PX = 2048, K = PX / (HALF * 2);
const RED = '#c4362e', BLUE = '#2f5fc4';

function tiles(quality: number) {
  const c = document.createElement('canvas'); c.width = c.height = PX; const g = c.getContext('2d')!;
  let s = 11; const rnd = () => (s = s * 48271 % 2147483647) / 2147483647;
  g.fillStyle = '#3b3c3f'; g.fillRect(0, 0, PX, PX);
  // No two tiles are quite the same grey.
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.028})`; g.fillRect(i * PX / 6, j * PX / 6, PX / 6 + 1, PX / 6 + 1); }
  const grain = document.createElement('canvas'); grain.width = grain.height = 256; const q = grain.getContext('2d')!, d = q.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd() < 0.5 ? 0 : 255; d.data[i + 3] = rnd() * 10; } q.putImageData(d, 0, 0); g.fillStyle = g.createPattern(grain, 'repeat')!; g.fillRect(0, 0, PX, PX);
  // The teeth where the tiles lock together.
  const tile = PX / 6, tooth = tile / 18, deep = tooth * 0.36; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2;
  for (let i = 1; i < 6; i++) for (const turn of [false, true]) { g.save(); if (turn) { g.translate(PX, 0); g.rotate(Math.PI / 2); } g.beginPath(); for (let k = 0; k < 18 * 6; k++) { const x = k * tooth, v = i * tile + (k % 2 ? -deep : deep); g.lineTo(x + tooth * 0.14, v); g.lineTo(x + tooth * 0.86, v); } g.stroke(); g.restore(); }
  const tape = (color: string, x: number, z: number, w: number, h: number) => { g.fillStyle = color; g.fillRect((x + HALF) * K, (z + HALF) * K, w * K, h * K); };
  // LOADING ZONES, 23 by 11 in. GARDENS, two strips of 1 in tape. Opposite corners, so blue is red turned half way round.
  const zone = (color: string, m: 1 | -1) => { const r = (x: number, z: number, w: number, h: number) => m > 0 ? tape(color, x, z, w, h) : tape(color, -x - w, -z - h, w, h), t = 0.36, z = -2 * TILE + 0.13; r(-HALF, z, 2.795, t); r(-HALF, z + 5.84 - t, 2.795, t); r(-HALF + 2.795 - t, z, t, 5.84); r(-HALF, HALF - 0.56, 5.84, 0.51); };
  zone(RED, 1); zone(BLUE, -1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = quality; return t;
}

type V = [number, number, number];
const v3 = (p: V) => new THREE.Vector3(...p);

/** Collects shapes by material, so the whole field is a handful of draw calls. */
function builder() {
  const mats: { m: THREE.MeshStandardMaterial; o: number }[] = [], sets = new Map<THREE.Material, THREE.BufferGeometry[]>(); let at = new THREE.Matrix4();
  const mat = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, envMapIntensity: 0.7, fog: false, ...p }); mats.push({ m, o: p.opacity ?? 1 }); sets.set(m, []); return m; };
  const add = (m: THREE.Material, g: THREE.BufferGeometry, local?: THREE.Matrix4) => { const n = g.index ? g.toNonIndexed() : g; if (local) n.applyMatrix4(local); n.applyMatrix4(at); sets.get(m)!.push(n); };
  const box = (m: THREE.Material, p: V, size: V) => add(m, new THREE.BoxGeometry(...size), new THREE.Matrix4().makeTranslation(...p));
  const between = (a: V, b: V) => { const d = v3(b).sub(v3(a)), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); return { len: d.length(), m: new THREE.Matrix4().compose(v3(a).add(v3(b)).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)) }; };
  const rod = (m: THREE.Material, a: V, b: V, r: number, n = 10) => { const l = between(a, b); add(m, new THREE.CylinderGeometry(r, r, l.len, n), l.m); };
  const ball = (m: THREE.Material, p: V, r: number, n = 18) => add(m, new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), new THREE.Matrix4().makeTranslation(...p));
  const sheet = (m: THREE.Material, p: V[]) => { const g = new THREE.BufferGeometry(), a: number[] = []; for (let i = 1; i < p.length - 1; i++) a.push(...p[0], ...p[i], ...p[i + 1]); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(a.length / 3 * 2).fill(0), 2)); g.computeVertexNormals(); add(m, g); };
  return { mats, mat, add, box, rod, ball, sheet, place(m: THREE.Matrix4) { at = m; }, done(root: THREE.Group, clear: Set<THREE.Material>) { for (const [m, list] of sets) { if (!list.length) continue; const mesh = new THREE.Mesh(mergeGeometries(list)!, m); list.forEach(g => g.dispose()); mesh.castShadow = !clear.has(m); mesh.receiveShadow = !clear.has(m); mesh.renderOrder = clear.has(m) ? 2 : 0; root.add(mesh); } } };
}

function build(root: THREE.Group) {
  const b = builder(), I = new THREE.Matrix4();
  const black = b.mat('#1d1e20', { roughness: 0.55 }), metal = b.mat('#b9bcc2', { metalness: 0.75, roughness: 0.38 }), red = b.mat(RED, { roughness: 0.42 }), blue = b.mat(BLUE, { roughness: 0.42 });
  const green = b.mat('#4f9a3c', { roughness: 0.4 }), gold = b.mat('#d99a3a'), purple = b.mat('#5f3a7e'), panel = b.mat('#ecdf86'), pollen = b.mat('#f2cf1d', { roughness: 0.5 });
  const clear = b.mat('#dfe6f0', { opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, roughness: 0.15 }), P = 0.355, N = 0.455;

  // Walls: clear panels between black rails.
  const H = 3.05, W = HALF + 0.12;
  for (let i = 0; i < 4; i++) { b.place(new THREE.Matrix4().makeRotationY(i * Math.PI / 2)); for (const y of [0.14, H]) b.box(black, [0, y, W], [W * 2 + 0.24, 0.28, 0.24]); b.box(black, [W, H / 2, W], [0.3, H + 0.28, 0.3]); b.box(black, [0, H / 2, W], [0.16, H, 0.2]); b.sheet(clear, [[-W, 0.2, W], [W, 0.2, W], [W, H, W], [-W, H, W]]); }

  // FLOWERS, one on each wall, on the tile seams. The backstop is on the wall side.
  for (let i = 0; i < 4; i++) {
    b.place(new THREE.Matrix4().makeRotationY(i * Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(TILE, 0, HALF - 0.68)));
    const ring = (m: THREE.Material, y: number, h: number, hole: number) => { const s = new THREE.Shape([[-0.61, -0.42], [0, -0.76], [0.61, -0.42], [0.61, 0.42], [0, 0.66], [-0.61, 0.42]].map(([x, z]) => new THREE.Vector2(x, z))), o = new THREE.Path(); o.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(o); b.add(m, new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 20 }), new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, y, 0)); };
    ring(black, 0, 0.11, 0.355); ring(black, 0.9, 0.16, 0.46); ring(gold, 5.28, 0.18, 0.508);
    for (const x of [-0.46, 0.46]) for (const z of [-0.42, 0.42]) b.rod(green, [x, 1.02, z], [x, 5.3, z], 0.135, 14);
    for (const x of [-0.3, 0.3]) b.box(metal, [x, 0.5, 0.5], [0.2, 0.8, 0.2]);
    for (const x of [-1, 1]) { b.rod(metal, [x * 0.5, 5.46, 0.2], [x * 0.5, 5.77, 0.2], 0.04); b.rod(purple, [x * 0.5, 5.77, 0.2], [x * 0.24, 5.77, 0.54], 0.06); } b.rod(purple, [-0.24, 5.77, 0.54], [0.24, 5.77, 0.54], 0.06);
    for (let k = 0; k < 4; k++) b.ball(pollen, [0, 0.4 + k * 0.71, 0], P);
  }

  // The HIVE frame: two triangles and a crossbar, pivots 43.95 in up and 25.5 in apart.
  b.place(I); const Y = 11.165, X = 3.2375, fx = 6.28, fz = 4.95;
  for (const x of [-1, 1]) { for (const z of [-1, 1]) b.rod(metal, [x * fx, 0.12, z * fz], [x * X, Y, 0], 0.16, 4); b.box(metal, [x * fx, 0.14, 0], [0.34, 0.24, fz * 2]); b.box(black, [x * X, Y, 0], [0.42, 0.62, 0.42]); }
  b.rod(metal, [-X, Y - 0.1, 0], [X, Y - 0.1, 0], 0.16, 4);
  for (const z of [-1, 1]) { const y0 = 8.75, y1 = 10.75, out = (y: number) => z * (fz * (1 - y / Y) + 0.2), hex = b; hex.sheet(panel, z > 0 ? [[-X, y0, out(y0)], [X, y0, out(y0)], [X, y1, out(y1)], [-X, y1, out(y1)]] : [[X, y0, out(y0)], [-X, y0, out(y0)], [-X, y1, out(y1)], [X, y1, out(y1)]]); }

  // Each HIVE holds at 30 degrees, with one CELL up. Red is up on the audience side, blue on the far side. Three NECTAR wait in each.
  for (const [m, side] of [[red, -1], [blue, 1]] as const) {
    b.place(new THREE.Matrix4().makeTranslation(side * X, Y, 0).multiply(new THREE.Matrix4().makeRotationX(side * Math.PI / 6)));
    const y = -0.5, near = 2.3925, far = 5.45, pts: [number, number][] = [[-2.54, 0], [2.54, 0], [2.54, 1.935], [0, 3.556], [-2.54, 1.935]];
    b.rod(metal, [0, 0, -0.6], [0, 0, 0.6], 0.13, 6); for (const d of [-1, 1]) { b.rod(metal, [0, 0, d * 0.6], [0, y, d * 1.5], 0.13, 6); b.rod(metal, [0, y, d * 1.5], [0, y, d * far], 0.13, 6);
      for (const z of [near, far]) pts.forEach(([x, h], i) => { const [x2, h2] = pts[(i + 1) % 5]; b.rod(m, [x, y + h, d * z], [x2, y + h2, d * z], 0.13); b.ball(m, [x, y + h, d * z], 0.13, 10); });
      pts.forEach(([x, h], i) => { const [x2, h2] = pts[(i + 1) % 5]; b.sheet(clear, [[x, y + h, d * near], [x2, y + h2, d * near], [x2, y + h2, d * far], [x, y + h, d * far]]); });
      b.sheet(clear, pts.map(([x, h]) => [x, y + h, d * near] as V)); }
    for (const x of [-1, 0, 1]) b.ball(m, [x * 0.96, y + 0.14 + N, -side * (near + 0.14 + N)], N);
  }

  // Four POLLEN in each GARDEN.
  b.place(I); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.ball(pollen, [s * (HALF - 0.42 - k * 0.73), P, -s * (HALF - 0.4)], P);
  b.done(root, new Set([clear])); return b.mats;
}

export function createField(r: THREE.WebGLRenderer) {
  const root = new THREE.Group(); let map: THREE.Texture | undefined, mats: ReturnType<typeof build> = [];
  // The shadow plane sits just above this one, so shadows land on the tiles.
  const ground = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false }), plane = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), ground); plane.rotation.x = -Math.PI / 2; plane.position.y = -0.05; plane.renderOrder = -2; root.add(plane);
  return {
    root,
    /** Build it before anyone scrolls to it. */
    warm() { if (map) return; ground.map = map = tiles(r.capabilities.getMaxAnisotropy()); ground.needsUpdate = true; r.initTexture(map); mats = build(root); },
    fade(v: number) { if (v > 0.001) this.warm(); ground.opacity = v; for (const { m, o } of mats) { m.opacity = v * o; const t = v * o < 1; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } } },
    dispose() { map?.dispose(); ground.dispose(); mats.forEach(x => x.m.dispose()); root.traverse(o => (o as THREE.Mesh).geometry?.dispose()); },
  };
}
