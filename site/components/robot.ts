import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Kalipso's real robot, from the Fusion file. Built by tools/robot-model. 1 unit is 100 mm, x is forward, y is up. */
export type Part = { o: THREE.Object3D; home: THREE.Vector3; away: THREE.Vector3; delay: number };
type V = [number, number, number];
/** Where each group goes when the robot opens up, and how late it leaves. */
const AWAY: Record<string, [V, number]> = {
  turret: [[0, 2.15, 0], 0], flywheel: [[0, 1.0, 0], 0.12], feedRoller: [[0, 1.0, 0], 0.12], shooterMotor: [[0, 1.0, 0], 0.12], turretBase: [[0, 1.4, 0], 0.04],
  rollC: [[0.1, 1.15, 0], 0.1], rollD: [[-0.1, 1.15, 0], 0.1], rollB: [[-0.5, 1.0, 0], 0.12], rollE: [[0.5, 1.0, 0], 0.12], rollA: [[-0.9, 0.75, 0], 0.12], rollF: [[0.9, 0.75, 0], 0.12],
  transfer: [[0, 0.45, 0], 0.14],
  intakeL: [[0, 0.75, -1.0], 0.06], intakeR: [[0, 0.75, 1.0], 0.06], hub: [[0, 0.85, 2.0], 0.04], hub2: [[0, 0.85, -2.0], 0.04], coverR: [[0, 0.95, 2.9], 0], coverL: [[0, 0.95, -2.9], 0],
  sideR: [[0, 0, 2.0], 0.06], sideL: [[0, 0, -2.0], 0.06], drivePulleys: [[0, 0, 0], 0], driveMotors: [[0, 0, 0], 0],
  wheelFR: [[0.35, 0, 1.1], 0.08], wheelBR: [[-0.35, 0, 1.1], 0.08], wheelFL: [[0.35, 0, -1.1], 0.08], wheelBL: [[-0.35, 0, -1.1], 0.08],
  armF: [[1.5, 0.3, 0], 0.02], intakeF: [[0.95, 0.3, 0], 0.05], armB: [[-1.1, 0.3, 0], 0.02], intakeB: [[-0.6, 0.3, 0], 0.05], flower: [[-1.7, 0, 0], 0],
};
export type Robot = { root: THREE.Group; parts: Part[]; node: (name: string) => THREE.Object3D; cover: THREE.Material[]; /** Turn the flywheel to this angle, and everything its belts turn. */ drive: (angle: number) => void };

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
  scene.updateMatrixWorld(true); for (const n of ['flywheel', 'feedRoller', 'shooterMotor', 'hood', 'belt']) node('turret').attach(node(n));
  const drive = shooterDrive(node);
  const parts = Object.entries(AWAY).map(([n, [a, delay]]) => { const o = node(n); return { o, home: o.position.clone(), away: new THREE.Vector3(...a), delay }; });
  return { root, parts, node, cover, drive };
}

/**
 * The shooter's two belts: 28 teeth on the flywheel to 28 on the motor, and 28 to 21 on the feed roller, so the roller turns 1.33 times as fast. All three turn the same way.
 * The belts are drawn here, because one is a solid lump in the CAD and the other isn't in it.
 */
function shooterDrive(node: Robot['node']) {
  const fly = node('flywheel'), feed = node('feedRoller'), motor = node('shooterMotor'), home = fly.position.clone(), group = new THREE.Group(); node('belt').visible = false; node('turret').add(group);
  const radius = (teeth: number) => teeth * 0.05 / (2 * Math.PI), black = new THREE.MeshStandardMaterial({ color: '#26272a', roughness: 0.8, envMapIntensity: 0.4 }), print = new THREE.MeshStandardMaterial({ color: '#b9bcc2', roughness: 0.7, envMapIntensity: 0.4 });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), z = new THREE.Vector3(0, 0, 1);
  const belt = (to: THREE.Vector3, r1: number, r2: number, plane: number) => {
    // Two straight runs and two arcs, going round counterclockwise. a is the direction from a pulley's middle to where the belt leaves it.
    const dx = to.x - home.x, dy = to.y - home.y, d = Math.hypot(dx, dy), way = Math.atan2(dy, dx), k = Math.acos((r1 - r2) / d), run = Math.sqrt(d * d - (r1 - r2) ** 2), a1 = way + k, a2 = way - k, on1 = r1 * (2 * Math.PI - 2 * k), on2 = r2 * 2 * k, all = on1 + run + on2 + run;
    const at = (s: number) => {
      s = ((s % all) + all) % all; let c = home, r = r1, a = a1 + s / r1, along = 0;
      if (s >= on1) { s -= on1; if (s < run) { a = a2; along = s; } else { s -= run; c = to; r = r2; if (s < on2) a = a2 + s / r2; else { a = a1; along = s - on2; } } }
      return p.set(c.x + Math.cos(a) * r - Math.sin(a) * along, c.y + Math.sin(a) * r + Math.cos(a) * along, plane), a;
    };
    const n = Math.round(all / 0.05), add = (g: THREE.BufferGeometry, mat: THREE.Material, count: number) => { const o = new THREE.InstancedMesh(g, mat, count); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); return o; };
    const back = add(new THREE.BoxGeometry(0.014, all / n * 1.1, 0.09), black, n), teeth = add(new THREE.BoxGeometry(0.022, 0.026, 0.09).translate(-0.016, 0, 0), black, n), marks = add(new THREE.BoxGeometry(0.004, 0.11, 0.03).translate(0.008, 0, 0), print, Math.floor(n / 9));
    const put = (o: THREE.InstancedMesh, i: number, s: number) => { const a = at(s); o.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(z, a), one)); };
    return (angle: number) => { const s = angle * r1; for (let i = 0; i < n; i++) { put(back, i, s + i * all / n); put(teeth, i, s + i * all / n); } for (let i = 0; i < marks.count; i++) put(marks, i, s + i * all / marks.count); for (const o of [back, teeth, marks]) o.instanceMatrix.needsUpdate = true; };
  };
  const belts = [belt(motor.position.clone(), radius(28), radius(28), 0.665), belt(feed.position.clone(), radius(28), radius(21), -0.385)];
  return (angle: number) => { fly.rotation.z = motor.rotation.z = angle; feed.rotation.z = angle * 28 / 21; for (const b of belts) b(angle); group.position.copy(fly.position).sub(home); };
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
