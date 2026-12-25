import * as THREE from 'three';

/** Depth and glow. Darkens corners and gaps, so stacked plates look like separate parts. Draws the scene once, estimates how closed in each pixel is from depth alone, then blurs that and multiplies it in. */
const vertexShader = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const near = /* glsl */`
  varying vec2 u; uniform sampler2D depth; uniform mat4 inv; uniform vec2 px;
  vec3 at(vec2 q) { vec4 v = inv * vec4(vec3(q, texture2D(depth, q).r) * 2.0 - 1.0, 1.0); return v.xyz / v.w; }`;
const closed = near + /* glsl */`
  uniform mat4 proj; uniform float radius;
  void main() {
    if (texture2D(depth, u).r >= 1.0) { gl_FragColor = vec4(1.0); return; }
    vec3 p = at(u), l = p - at(u - vec2(px.x, 0.0)), r = at(u + vec2(px.x, 0.0)) - p, d = p - at(u - vec2(0.0, px.y)), t = at(u + vec2(0.0, px.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(t.z) ? d : t));
    float turn = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))), sum = 0.0, reach = radius * proj[1][1] * 0.5 / -p.z;
    for (int i = 0; i < 14; i++) {
      float k = (float(i) + 0.5) / 14.0, a = turn + float(i) * 2.39996; vec2 q = u + vec2(cos(a) * px.x / px.y, sin(a)) * reach * k;
      vec3 v = at(q) - p; float s = dot(v, v), f = max(0.0, 1.0 - s / (radius * radius)); sum += f * max(0.0, dot(v, n) / sqrt(s + 1e-5) - 0.12);
    }
    gl_FragColor = vec4(vec3(clamp(1.0 - sum / 14.0 * 2.6, 0.0, 1.0)), 1.0);
  }`;
const blend = near + /* glsl */`
  uniform sampler2D color, ao, spill; uniform float glow;
  void main() {
    float z = texture2D(depth, u).r; gl_FragColor = texture2D(color, u);
    if (z < 1.0) { // the empty background keeps its exact colour
      float c = at(u).z, sum = 0.0, w = 0.0;
      for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 q = u + (vec2(x, y) + 0.5) * px * 2.0; float k = exp(-abs(at(q).z - c) * 14.0) + 1e-4; sum += texture2D(ao, q).r * k; w += k; }
      gl_FragColor.rgb *= mix(0.12, 1.0, sum / w);
      #include <tonemapping_fragment>
    }
    if (glow > 0.0) gl_FragColor.rgb += texture2D(spill, u).rgb * glow;
    #include <colorspace_fragment>
  }`;

/** Things in this layer spill light around themselves the brighter the more. Nothing else does, so polished metal stays crisp. */
export const GLOW = 1;
const bright = 'varying vec2 u; uniform sampler2D color; void main() { vec3 c = min(texture2D(color, u).rgb, vec3(6.0)); float t = dot(c, vec3(0.35, 0.5, 0.15)); gl_FragColor = vec4(c * smoothstep(0.45, 1.9, t), 1.0); }';
const blur = 'varying vec2 u; uniform sampler2D color; uniform vec2 dir; void main() { vec4 s = vec4(0.0); float w = 0.0; for (int i = -9; i <= 9; i++) { float k = exp(-float(i * i) / 30.0); s += texture2D(color, u + dir * float(i)) * k; w += k; } gl_FragColor = s / w; }';

export function createGaps(r: THREE.WebGLRenderer) {
  const lit = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }), lamps = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }), half = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), [s1, s2] = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  const inv = { value: new THREE.Matrix4() }, proj = { value: new THREE.Matrix4() }, px = { value: new THREE.Vector2() }, depth = { value: lit.depthTexture };
  const a = new THREE.ShaderMaterial({ vertexShader, fragmentShader: closed, uniforms: { inv, proj, px, depth, radius: { value: 0.7 } }, depthTest: false, depthWrite: false, toneMapped: false });
  const b = new THREE.ShaderMaterial({ vertexShader, fragmentShader: blend, uniforms: { inv, px, depth, color: { value: lit.texture }, ao: { value: half.texture }, spill: { value: s1.texture }, glow: { value: 0 } }, depthTest: false, depthWrite: false });
  const plain = { vertexShader, depthTest: false, depthWrite: false, toneMapped: false }, src = { value: lit.texture }, dir = { value: new THREE.Vector2() }, d = new THREE.ShaderMaterial({ ...plain, fragmentShader: bright, uniforms: { color: src } }), e = new THREE.ShaderMaterial({ ...plain, fragmentShader: blur, uniforms: { color: src, dir } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), a), flat = new THREE.Scene(), eye = new THREE.Camera(); quad.frustumCulled = false; flat.add(quad);
  return {
    size(w: number, h: number) { lit.setSize(w, h); half.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); lamps.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); for (const s of [s1, s2]) s.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); px.value.set(1 / w, 1 / h); },
    render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, glow: boolean) {
      r.setRenderTarget(lit); r.render(scene, cam); inv.value.copy(cam.projectionMatrixInverse); proj.value.copy(cam.projectionMatrix);
      quad.material = a; r.setRenderTarget(half); r.render(flat, eye); b.uniforms.glow.value = glow ? 0.75 : 0;
      if (glow) {
        const bg = scene.background; scene.background = null; cam.layers.set(GLOW); r.setRenderTarget(lamps); r.render(scene, cam); cam.layers.set(0); scene.background = bg;
        src.value = lamps.texture; quad.material = d; r.setRenderTarget(s1); r.render(flat, eye);
        quad.material = e; for (const k of [1, 2.6]) for (const [from, to, x, y] of [[s1, s2, 1, 0], [s2, s1, 0, 1]] as const) { src.value = from.texture; dir.value.set(x * k / s1.width, y * k / s1.height); r.setRenderTarget(to); r.render(flat, eye); }
      }
      quad.material = b; r.setRenderTarget(null); r.render(flat, eye);
    },
    dispose() { lit.depthTexture!.dispose(); lit.dispose(); lamps.dispose(); half.dispose(); s1.dispose(); s2.dispose(); a.dispose(); b.dispose(); d.dispose(); e.dispose(); quad.geometry.dispose(); },
  };
}
