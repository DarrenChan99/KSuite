import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Part, Robot } from './robot';

/** A plain robot made of boxes and wheels, for builds without robot.glb. It is nobody's design: keep it that way, because the public site shows it. Same units and axes as the real one. */
export function simpleRobot(quiet = false): Robot {
  const root = new THREE.Group(); if (quiet) root.scale.setScalar(0.93); // about as tall as the real one
  const parts: Part[] = [], named = new Map<string, THREE.Object3D>();
  // While the real model downloads it is one calm grey, so it reads as a stand-in and not as the robot.
  const mat = (color: string, metalness: number, roughness: number) => quiet ? clay : new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 0.6 }), clay = new THREE.MeshStandardMaterial({ color: '#303135', metalness: 0, roughness: 0.85, envMapIntensity: 0.3 });
  const metal = mat('#a9adb3', 0.75, 0.38), dark = mat('#3a3d42', 0.3, 0.5), shell = mat('#8f9197', 0, 0.7), rubber = mat('#202124', 0, 0.85), cover = mat('#85888e', 0.1, 0.5), coverR = cover.clone();
  const group = (name: string, away: [number, number, number], delay = 0, at: [number, number, number] = [0, 0, 0]) => { const o = new THREE.Group(); o.position.set(...at); root.add(o); named.set(name, o); parts.push({ o, home: o.position.clone(), away: new THREE.Vector3(...away), delay }); return o; };
  const mesh = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const box = (to: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.05) => mesh(to, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z);
  const flat = (s: THREE.Shape, depth: number, bevel = 0.025) => new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, bevel - depth / 2);
  const ring = (r: number, hole: number) => { const s = new THREE.Shape(), h = new THREE.Path(); s.absarc(0, 0, r, 0, Math.PI * 2, false); h.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(h); return s; };
  /** A tyre on a five-spoke wheel. The axle is z. */
  const wheel = (to: THREE.Object3D, r: number, width: number) => {
    mesh(to, flat(ring(r - 0.03, r * 0.74), width, 0.03), rubber); mesh(to, flat(ring(r * 0.74, r * 0.62), width * 0.8), shell);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, s = box(to, shell, r * 0.6, r * 0.15, width * 0.5, Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, 0); s.rotation.z = a; }
    mesh(to, new THREE.CylinderGeometry(r * 0.2, r * 0.2, width * 0.9, 32).rotateX(Math.PI / 2), metal);
  };

  const base = group('base', [0, 0, 0]); box(base, dark, 3.7, 0.1, 2.9, 0, 0.42, 0); for (const x of [-1.65, 1.65]) box(base, metal, 0.24, 0.34, 2.9, x, 0.64, 0);
  box(base, dark, 1.5, 0.66, 0.9, -0.55, 0.82, -0.5, 0.08); // battery
  for (const [n, z] of [['railR', 1.5], ['railL', -1.5]] as const) { const g = group(n, [0, 0, z * 0.5], 0.06); box(g, metal, 3.9, 0.4, 0.2, 0, 0.62, z); for (const x of [-1.4, 1.4]) box(g, metal, 0.2, 2.1, 0.2, x, 1.8, z); }
  for (const [n, x, z] of [['wheelFR', 1.35, 1.88], ['wheelBR', -1.35, 1.88], ['wheelFL', 1.35, -1.88], ['wheelBL', -1.35, -1.88]] as const) wheel(group(n, [Math.sign(x) * 0.35, 0, Math.sign(z) * 1.1], 0.08, [x, 0.56, z]), 0.56, 0.42);
  const hub = group('hub', [0, 0.5, 1.5], 0.04); box(hub, dark, 1.56, 1.12, 0.32, 0.04, 1.7, 1.42, 0.09); for (let i = 0; i < 4; i++) box(hub, rubber, 0.2, 0.09, 0.04, -0.44 + i * 0.32, 2.13, 1.58, 0.02);
  box(group('coverR', [0, 0.75, 2.5]), coverR, 2.5, 1.7, 0.1, 0, 1.85, 1.68, 0.04); box(group('coverL', [0, 0.75, -2.5]), cover, 2.5, 1.7, 0.1, 0, 1.85, -1.68, 0.04);
  box(group('deck', [0, 0.95, 0], 0.04), dark, 3.4, 0.14, 3.3, 0, 2.92, 0);

  // One plain wheel on a stand, so K Dash has something to spin.
  const stand = group('stand', [0, 1.55, 0], 0.02), side = new THREE.Shape(), hole = new THREE.Path(); side.moveTo(-0.95, 0); side.lineTo(0.95, 0); side.lineTo(0.4, 1.26); side.absarc(0, 1.12, 0.42, 0.33, Math.PI - 0.33, false); side.closePath(); hole.absarc(0, 1.12, 0.22, 0, Math.PI * 2, true); side.holes.push(hole);
  for (const z of [-0.42, 0.42]) mesh(stand, flat(side, 0.1), metal, 0, 2.99, z); mesh(stand, new THREE.CylinderGeometry(0.28, 0.28, 0.9, 40).rotateX(Math.PI / 2), dark, 0, 4.11, -0.92);
  const fly = group('flywheel', [0, 2.6, 0], 0.12, [0, 4.11, 0]); wheel(fly, 0.94, 0.5); mesh(fly, new THREE.CylinderGeometry(0.09, 0.09, 1.3, 24).rotateX(Math.PI / 2), metal);

  const none = new THREE.Object3D();
  return { root, parts, node: n => named.get(n) ?? none, cover: [coverR], drive: a => { fly.rotation.z = a; } };
}
