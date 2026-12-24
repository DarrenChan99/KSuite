// Weld, simplify within a real-world error, give CAD edges crisp normals, merge by moving group and material, write a compressed GLB.
// usage: node 4_pack.mjs dir out.glb [error in mm]
import { readFileSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weld, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier as S, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await S.ready; await MeshoptEncoder.ready;
const [dir, out, mm = '0.35'] = process.argv.slice(2), err = +mm / 100, buf = readFileSync(dir + '/mesh.bin'), meta = JSON.parse(readFileSync(dir + '/meta.json'));
const bins = new Map(), heavy = {};
for (const it of meta.items) {
  const P0 = new Float32Array(buf.buffer.slice(buf.byteOffset + it.o, buf.byteOffset + it.o + it.nv * 12)), I0 = new Uint32Array(buf.buffer.slice(buf.byteOffset + it.o + it.nv * 12, buf.byteOffset + it.o + it.nv * 12 + it.nt * 12));
  const seen = new Map(), map = new Uint32Array(it.nv), pos = []; for (let i = 0; i < it.nv; i++) { const k = `${Math.round(P0[i * 3] * 2e4)},${Math.round(P0[i * 3 + 1] * 2e4)},${Math.round(P0[i * 3 + 2] * 2e4)}`; let j = seen.get(k); if (j === undefined) { j = pos.length / 3; seen.set(k, j); pos.push(P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]); } map[i] = j; }
  let idx = []; for (let i = 0; i < I0.length; i += 3) { const a = map[I0[i]], b = map[I0[i + 1]], c = map[I0[i + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  const P = new Float32Array(pos), e = /RollerCore/.test(it.s) ? err * 4 : /RollerTire|Pollen/.test(it.s) ? err * 2.2 : /gecko|1309|1805|1910|Face|Quad block|Mini Dual|dual block/.test(it.s) ? err * 1.7 : err;
  [idx] = S.simplify(new Uint32Array(idx), P, 3, 0, e, ['ErrorAbsolute', 'Prune']); if (!idx.length) continue;
  const n = idx.length / 3, fn = new Float32Array(n * 3), area = new Float32Array(n), at = new Map();
  for (let t = 0; t < n; t++) { const [a, b, c] = [0, 1, 2].map(k => idx[t * 3 + k] * 3), u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k]), x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], l = Math.hypot(x, y, z) || 1; fn.set([x / l, y / l, z / l], t * 3); area[t] = l; for (let k = 0; k < 3; k++) { const i = idx[t * 3 + k]; (at.get(i) ?? at.set(i, []).get(i)).push(t); } }
  const key = it.g + '|' + it.m, b = bins.get(key) ?? bins.set(key, { p: [], n: [] }).get(key), cos = Math.cos(38 * Math.PI / 180); heavy[it.s.replace(/.* \/ /, '')] = (heavy[it.s.replace(/.* \/ /, '')] ?? 0) + n;
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const i = idx[t * 3 + k]; let x = 0, y = 0, z = 0; for (const q of at.get(i)) { const d = fn[q * 3] * fn[t * 3] + fn[q * 3 + 1] * fn[t * 3 + 1] + fn[q * 3 + 2] * fn[t * 3 + 2]; if (d > cos) { x += fn[q * 3] * area[q]; y += fn[q * 3 + 1] * area[q]; z += fn[q * 3 + 2] * area[q]; } } const l = Math.hypot(x, y, z) || 1; b.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); b.n.push(x / l, y / l, z / l); }
}
const doc = new Document(), B = doc.createBuffer(), scene = doc.createScene('robot'), nodes = {}, mats = {}, tris = {}; let total = 0;
for (const [key, b] of bins) {
  const [g, m] = key.split('|'), M = meta.mats[m], lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  if (!nodes[g]) { nodes[g] = doc.createNode(g).setTranslation(meta.pivots[g]).setMesh(doc.createMesh(g)); scene.addChild(nodes[g]); }
  mats[m] ??= doc.createMaterial(m).setBaseColorFactor([...M.c.map(lin), 1]).setMetallicFactor(M.m).setRoughnessFactor(M.r);
  nodes[g].getMesh().addPrimitive(doc.createPrimitive().setMaterial(mats[m]).setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(b.p)).setBuffer(B)).setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(b.n)).setBuffer(B)));
  tris[g] = (tris[g] ?? 0) + b.p.length / 9; total += b.p.length / 9;
}
await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
await io.write(out, doc); console.log(total, 'triangles', readFileSync(out).length, 'bytes', bins.size, 'draws', tris); console.log(Object.entries(heavy).sort((a, b) => b[1] - a[1]).slice(0, 22));
