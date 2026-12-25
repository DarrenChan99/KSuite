import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { createField } from '../../../../site/components/field';
import { PAD, type Drawing, type Picture, type View } from './fieldview';

const HALF = 18.29;
/** What the 3D view has to fit: the walls, and the top of the HIVE. */
const FIT = [-1, 1].flatMap(x => [-1, 1].flatMap(z => [[HALF * x, 0, HALF * z], [HALF * x, 3, HALF * z], [5.5 * x, 16, 6 * z]])).map(p => new THREE.Vector3(...p as [number, number, number]));

/** A plain robot, 1 by 1, facing +z. The blue bar and the arrow are the front. */
function robot() {
  const root = new THREE.Group(), plain = new THREE.Group(), own = new THREE.Group(); root.add(plain, own);
  const mat = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...p });
  const body = mat('#d6d6d6'), dark = mat('#111214'), front = mat('#7cc8ff', { emissive: '#1d4660' });
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); plain.add(o); return o; };
  box(body, 0.66, 0.34, 0.94, 0, 0.27, 0);
  for (const x of [-0.42, 0.42]) for (const z of [-0.3, 0.3]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.15, 20), dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.19, z); plain.add(w); }
  const bumper = box(front, 0.8, 0.14, 0.09, 0, 0.3, 0.5);
  // Drawn over everything, so the HIVE and the FLOWERS never hide where the robot is or which way it faces.
  const over = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const flat = (m: THREE.Material, s: THREE.Shape, order: number, to: THREE.Object3D) => { const o = new THREE.Mesh(new THREE.ShapeGeometry(s), m); o.rotation.x = Math.PI / 2; o.position.y = 0.46; o.renderOrder = order; to.add(o); return o; };
  const square = (r: number, p: THREE.Path) => { p.moveTo(-r, -r); p.lineTo(r, -r); p.lineTo(r, r); p.lineTo(-r, r); p.closePath(); return p; };
  const rim = square(0.5, new THREE.Shape()) as THREE.Shape; rim.holes.push(square(0.44, new THREE.Path()));
  flat(over('#ffffff', 0.16), square(0.5, new THREE.Shape()) as THREE.Shape, 10, plain); const edge = flat(over('#ffffff', 1), rim, 11, root);
  const arrow = new THREE.Shape(); arrow.moveTo(0, 0.38); arrow.lineTo(0.26, -0.04); arrow.lineTo(0.09, -0.04); arrow.lineTo(0.09, -0.3); arrow.lineTo(-0.09, -0.3); arrow.lineTo(-0.09, -0.04); arrow.lineTo(-0.26, -0.04); arrow.closePath();
  const head = flat(over('#0b4f7d', 1), arrow, 12, plain);
  // Their own picture lies flat just above the tiles: it is a picture, not a shape. Its top is the front.
  const face = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI), face); top.renderOrder = 10; own.add(top);
  const bar = new THREE.Shape(); bar.moveTo(-0.5, 0.5); bar.lineTo(0.5, 0.5); bar.lineTo(0.5, 0.56); bar.lineTo(-0.5, 0.56); bar.closePath(); const nose = flat(over('#7cc8ff', 1), bar, 12, own);
  let shown: HTMLImageElement | null = null;
  const wear = (image: HTMLImageElement | null) => {
    plain.visible = !image; own.visible = !!image; edge.position.y = nose.position.y = top.position.y = 0.46; if (image) edge.position.y = nose.position.y = top.position.y = 0.16;
    if (image === shown) return; shown = image; face.map?.dispose(); face.map = null;
    if (image) { face.map = new THREE.Texture(image); face.map.colorSpace = THREE.SRGBColorSpace; face.map.anisotropy = 4; face.map.needsUpdate = true; } face.needsUpdate = true;
  };
  wear(null);
  return { root, face, wear, front(known: boolean) { bumper.visible = head.visible = known; } };
}

/** Throws when there is no WebGL. `lost` is called if the browser takes it away later. */
export function create3d(el: HTMLElement, moved: () => void, lost: () => void): Drawing {
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true });
  r.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#191919');
  const pm = new THREE.PMREMGenerator(r), room = new RoomEnvironment(), env = pm.fromScene(room, 0.04); scene.environment = env.texture; scene.environmentIntensity = 0.55; room.dispose(); pm.dispose();
  const sun = new THREE.DirectionalLight('#fff6ea', 1.6); sun.position.set(8, 20, 10); scene.add(sun);
  const field = createField(r); field.fade(1); scene.add(field.root);

  const robo = robot(), bot = robo.root; bot.visible = false; scene.add(bot);
  const line = (color: string, width: number, opacity: number, y: number) => { const m = new LineMaterial({ color, linewidth: width, opacity, transparent: true, depthWrite: false, toneMapped: false }), l = new LineSegments2(new LineSegmentsGeometry(), m); l.position.y = y; l.renderOrder = 8; l.visible = false; l.frustumCulled = false; scene.add(l); return l; };
  const trail = line('#7cc8ff', 2.5, 1, 0.12), ghost = line('#ededed', 6, 0.3, 0.1) /* wider than the trail, so it shows as a halo where the two agree */;
  const lay = (l: LineSegments2, p: number[]) => { l.geometry.dispose(); l.geometry = new LineSegmentsGeometry(); l.visible = p.length > 0; if (p.length) l.geometry.setPositions(p); };
  const target = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.8, 32), new THREE.MeshBasicMaterial({ color: '#ededed', depthTest: false, transparent: true, toneMapped: false })); target.rotation.x = -Math.PI / 2; target.renderOrder = 9; target.visible = false; scene.add(target);

  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200); ortho.position.set(0, 60, 0); ortho.up.set(0, 0, 1) /* +z, FTC +x, is up */; ortho.lookAt(0, 0, 0);
  const persp = new THREE.PerspectiveCamera(36, 1, 1, 1000);
  let cam: THREE.Camera = ortho, w = 0, h = 0, raf = 0, pic: Picture | null = null, turned = false;
  el.prepend(canvas);
  // This listener comes before the controls' own. Inside another page the wheel stays with that page until you click in here.
  const wheel = () => { orbit.enableZoom = !el.closest('.inside:not(.using)'); }; el.addEventListener('wheel', wheel, { capture: true, passive: true });
  const orbit = new OrbitControls(persp, canvas); orbit.enablePan = false; orbit.minDistance = 20; orbit.maxDistance = 400; orbit.maxPolarAngle = 1.45; orbit.enabled = false; orbit.target.set(0, 3, 0);
  orbit.addEventListener('start', () => { turned = true; });
  /** Until someone turns it: from behind the far wall, steeper in a tall cell, and as close as still shows everything and the wall names. */
  const fit = () => {
    if (turned || !w || !h) return;
    const up = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(42 * Math.sqrt(h / w), 36, 68)), back = new THREE.Vector3(0, Math.sin(up), -Math.cos(up)), right = new THREE.Vector3(-1, 0, 0), over = new THREE.Vector3().crossVectors(back, right);
    const v = Math.tan(THREE.MathUtils.degToRad(persp.fov / 2)), tx = v * persp.aspect * Math.max(0.3, 1 - 2 * 22 / w), ty = v * Math.max(0.3, 1 - 2 * 18 / h);
    const far = Math.max(...FIT.map(p => { const q = p.clone().sub(orbit.target); return q.dot(back) + Math.max(Math.abs(q.dot(right)) / tx, Math.abs(q.dot(over)) / ty); }));
    persp.position.copy(orbit.target).addScaledVector(back, far); persp.lookAt(orbit.target); orbit.update();
  };

  const render = () => { raf = 0; if (!w || !h) return; r.render(scene, cam); canvas.dataset.view = cam === ortho ? 'top' : '3d'; if (bot.visible) { const v = bot.position.clone().project(cam); canvas.dataset.robot = `${((v.x + 1) / 2 * w).toFixed(1)},${((1 - v.y) / 2 * h).toFixed(1)}`; } moved(); };
  const draw = () => { raf ||= requestAnimationFrame(render); };
  orbit.addEventListener('change', draw);
  const gone = (e: Event) => { e.preventDefault(); lost(); }; canvas.addEventListener('webglcontextlost', gone);
  // Arrow keys turn the 3D view.
  canvas.addEventListener('keydown', e => { const by = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key]; if (!by || cam !== persp) return; e.preventDefault(); e.stopPropagation(); turned = true; const s = new THREE.Spherical().setFromVector3(persp.position.clone().sub(orbit.target)); s.theta += by[0]; s.phi = Math.max(0.05, Math.min(1.45, s.phi + by[1])); persp.position.setFromSpherical(s).add(orbit.target); orbit.update(); });

  return {
    canvas,
    view(v: View) { cam = v === 'top' ? ortho : persp; orbit.enabled = v === '3d'; canvas.tabIndex = v === '3d' ? 0 : -1; canvas.setAttribute('aria-label', v === 'top' ? 'Field seen from above' : 'Field in 3D. Drag or use the arrow keys to turn it.'); if (v === '3d') { fit(); orbit.update(); } robo.face.depthTest = v === '3d'; canvas.style.touchAction = v === '3d' ? 'none' : ''; trail.material.depthTest = ghost.material.depthTest = v === '3d'; draw(); },
    size(width: number, height: number) {
      w = width; h = height; if (!w || !h) return; r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(w, h, false);
      const px = 2 * HALF / Math.max(10, Math.min(w, h) - 2 * PAD) /* field units in a pixel */; Object.assign(ortho, { left: -w / 2 * px, right: w / 2 * px, top: h / 2 * px, bottom: -h / 2 * px }); ortho.updateProjectionMatrix();
      persp.aspect = w / h; persp.updateProjectionMatrix(); fit();
      for (const l of [trail, ghost]) l.material.resolution.set(w, h);
      render();
    },
    show(p: Picture) {
      const segs = (s: number[]) => { const out: number[] = []; for (let i = 0; i < s.length; i += 4) out.push(s[i], 0, s[i + 1], s[i + 2], 0, s[i + 3]); return out; };
      if (!pic || pic.trail !== p.trail) lay(trail, segs(p.trail)); if (!pic || pic.ghost !== p.ghost) lay(ghost, segs(p.ghost)); pic = p;
      bot.visible = !!p.robot; if (p.robot) { bot.position.set(p.robot[0], 0, p.robot[1]); bot.rotation.y = p.robot[2] ?? 0; bot.scale.set(p.width * 10, Math.min(p.width, p.length) * 10, p.length * 10); } const known = p.robot?.[2] != null; robo.wear(known ? p.image : null); robo.front(known);
      target.visible = !!p.target; if (p.target) target.position.set(p.target[0], 0.14, p.target[1]);
      draw();
    },
    at(x: number, z: number) { cam.updateMatrixWorld(); const v = new THREE.Vector3(x, cam === ortho ? 0 : 3, z).project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; },
    dispose() {
      cancelAnimationFrame(raf); el.removeEventListener('wheel', wheel, { capture: true }); canvas.removeEventListener('webglcontextlost', gone); orbit.dispose();
      field.dispose(); robo.face.map?.dispose(); for (const l of [trail, ghost]) { l.geometry.dispose(); l.material.dispose(); }
      for (const o of [bot, target]) o.traverse(m => { const mesh = m as THREE.Mesh; mesh.geometry?.dispose(); (mesh.material as THREE.Material | undefined)?.dispose(); });
      env.dispose(); r.dispose(); r.forceContextLoss(); canvas.remove();
    },
  };
}
