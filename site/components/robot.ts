import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Kalipso's real robot, from the Fusion file. Built by tools/robot-model. 1 unit is 100 mm, x is forward, y is up. */
export type Part = { o: THREE.Object3D; home: THREE.Vector3; away: THREE.Vector3; delay: number };
type V = [number, number, number];
/** Where each group goes when the robot opens up, and how late it leaves. */
const AWAY: Record<string, [V, number]> = {
  turret: [[0, 2.15, 0], 0], flywheel: [[0, 1.0, 0], 0.12], turretBase: [[0, 1.4, 0], 0.04],
  rollC: [[0.1, 1.15, 0], 0.1], rollD: [[-0.1, 1.15, 0], 0.1], rollB: [[-0.5, 1.0, 0], 0.12], rollE: [[0.5, 1.0, 0], 0.12], rollA: [[-0.9, 0.75, 0], 0.12], rollF: [[0.9, 0.75, 0], 0.12],
  transfer: [[0, 0.45, 0], 0.14],
  intakeL: [[0, 0.75, -1.0], 0.06], intakeR: [[0, 0.75, 1.0], 0.06], hub: [[0, 0.85, 2.0], 0.04], hub2: [[0, 0.85, -2.0], 0.04], coverR: [[0, 0.95, 2.9], 0], coverL: [[0, 0.95, -2.9], 0],
  sideR: [[0, 0, 2.0], 0.06], sideL: [[0, 0, -2.0], 0.06], drivePulleys: [[0, 0, 0], 0], driveMotors: [[0, 0, 0], 0],
  wheelFR: [[0.35, 0, 1.1], 0.08], wheelBR: [[-0.35, 0, 1.1], 0.08], wheelFL: [[0.35, 0, -1.1], 0.08], wheelBL: [[-0.35, 0, -1.1], 0.08],
  armF: [[1.5, 0.3, 0], 0.02], intakeF: [[0.95, 0.3, 0], 0.05], armB: [[-1.1, 0.3, 0], 0.02], intakeB: [[-0.6, 0.3, 0], 0.05], flower: [[-1.7, 0, 0], 0],
};
export type Robot = { root: THREE.Group; parts: Part[]; node: (name: string) => THREE.Object3D; cover: THREE.Material[] };

export async function loadRobot(url: string): Promise<Robot> {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url), root = new THREE.Group(); root.add(scene);
  const node = (n: string) => { const o = scene.getObjectByName(n); if (!o) throw new Error(`robot.glb has no ${n}`); return o; };
  const cover: THREE.Material[] = [];
  scene.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const mat = m.material as THREE.MeshStandardMaterial; m.castShadow = m.receiveShadow = true;
    if (mat.metalness < 0.2 && mat.name !== 'delrin' && mat.name !== 'hub') mat.envMapIntensity = 0.4; // plastics keep their colour
    if (mat.name === 'silicone') mat.envMapIntensity = 0.22; // matte, so the noodles don't glow
  });
  // The right cover fades away to show the hub, so it can't share its materials.
  node('coverR').traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = (m.material as THREE.Material).clone(); cover.push(m.material as THREE.Material); } });
  scene.updateMatrixWorld(true); node('turret').attach(node('flywheel'));
  const parts = Object.entries(AWAY).map(([n, [a, delay]]) => { const o = node(n); return { o, home: o.position.clone(), away: new THREE.Vector3(...a), delay }; });
  return { root, parts, node, cover };
}

/** Timing pulley with n teeth. 5 mm pitch, so the pitch diameter is n * 5 / pi. Purple, like the ones we print. */
const PLA = new THREE.MeshStandardMaterial({ color: '#670af3', roughness: 0.5, envMapIntensity: 0.4 });
export function pulley(n: number) {
  const g = new THREE.Group(), R = n * 5 / Math.PI / 200, d = 0.021, s = new THREE.Shape();
  const hole = (s: THREE.Shape, x: number, y: number, r: number) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); s.holes.push(p); };
  const add = (s: THREE.Shape, depth: number, bevel: number, z = 0) => { const e = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 20 }); e.translate(0, 0, z - depth / 2); const m = new THREE.Mesh(e, PLA); m.castShadow = m.receiveShadow = true; g.add(m); };
  for (let i = 0; i < n; i++) { const st = Math.PI * 2 / n, a = i * st; for (let k = 0; k <= 5; k++) { const u = k / 5, r = R - 0.006 - (u > 0.5 ? d * Math.max(0, Math.sin((u - 0.5) * 2 * Math.PI)) ** 0.7 : 0), q = a + u * st; i + k ? s.lineTo(Math.cos(q) * r, Math.sin(q) * r) : s.moveTo(Math.cos(q) * r, Math.sin(q) * r); } }
  s.closePath(); hole(s, 0, 0, 0.07); for (let i = 0; i < 4; i++) hole(s, Math.cos(i * Math.PI / 2 + 0.785) * 0.113, Math.sin(i * Math.PI / 2 + 0.785) * 0.113, 0.02);
  if (R > 0.3) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, r = (R + 0.13) / 2; hole(s, Math.cos(a) * r, Math.sin(a) * r, Math.min((R - 0.19) / 2.4, r * 0.4)); }
  add(s, 0.15, 0); const f = new THREE.Shape(); f.absarc(0, 0, R + 0.022, 0, Math.PI * 2, false); hole(f, 0, 0, R - 0.05); for (const z of [-0.09, 0.09]) add(f, 0.022, 0.004, z);
  return g;
}
