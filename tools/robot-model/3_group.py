"""Decide what each CAD part is: which moving group it belongs to, and its material. Writes raw meshes for 4_pack.mjs.
usage: 3_group.py robot.pkl colors.json outdir"""
import pickle, sys, json, re, os, numpy as np
D, I = pickle.load(open(sys.argv[1], 'rb')); C = json.load(open(sys.argv[2])); out = sys.argv[3]
lin = lambda v: v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4
def tag(c): return None if c is None else min(range(len(C)), key=lambda i: abs(lin((i+1)/64)-c[0]))
H = lambda h: [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
# material key -> srgb, metalness, roughness, alpha
MAT = {
 'grey':     ('4d4f54', .8, .34), 'channel': ('4d4f54', .7, .38), 'steel': ('b9bcc2', 1, .3),
 'aluminum':   ('d9dbe0', 1, .24), 'yellow':  ('e8ad23', .45, .36), 'purple':  ('670af3', 0, .52),
 'delrin':     ('1a1b1e', 0, .36), 'silicone': ('918e86', 0, .95), 'rubber':    ('343437', 0, .85), 'magenta': ('ea00ff', 0, .55),
 'c404040':    ('404040', 0, .5), 'wood':    ('d8c49a', 0, .6), 'hub': ('2a2b2f', .1, .45)}
PLATE = re.compile(r'Plate V2|Outside Fender|Intake Blocker|V2 Ramp|Component47[34]|Turret.*Component(18|20)$')
def material(path, t):
    n = C[t][0] if t is not None else 'Steel - Satin'; rgb = C[t][1] if t is not None else None; p = ' / '.join(path)
    if 'expansion hub' in p: return 'hub'                       # unpainted in the CAD; REV cases are black
    if 'Flower Mechanism' in p:                                 # unpainted in the CAD
        return 'purple' if 'Pulley' in p else 'c404040' if 'DDJ' in p else 'grey' if 'block' in p else 'delrin'
    if PLATE.search(p) or n in ('Black', 'Delrin', 'Red PLA') or n.startswith('Polycarbonate'): return 'delrin'  # Ken: every plate is the same black delrin
    if n == 'Purple PLA': return 'purple'
    if n.startswith('Silicone'): return 'silicone'
    if n == 'Rubber - Hard': return 'magenta' if rgb[0] > .9 else 'rubber'
    if n.startswith('Steel'): return 'steel'
    if n == 'Aluminum - Polished': return 'aluminum'
    if n.startswith('Aluminum - Anod'): return 'grey'
    if n.startswith('Paint - Metallic (Yellow)'): return 'yellow'
    if n.startswith('Bamboo'): return 'wood'
    if n == 'Opaque(77,77,77)': return 'rubber' if 'belt' in p.lower() else 'channel'
    if n == 'Opaque(80,80,80)' and 'gecko' in p: return 'rubber'
    if n == 'Opaque(50,50,50)' and 'RollerTire' in p: return 'rubber'
    h = ''.join('%02x' % round(v*255) for v in rgb); k = 'c'+h
    metal = max(rgb) > .55 and max(rgb)-min(rgb) < .12 and not any(s in p for s in ('Mount v2', 'side plate', 'sticker', 'Sticker', 'Limelight'))
    MAT.setdefault(k, (h, .85 if metal else 0, .35 if metal else .5)); return k
DROP = re.compile(r'Gearbox (Bearing|Snap|Base)|motor shaft|encoder pin|LUOSI|ZHOUCHENG|GEAR5|JST|HARDWARE|Locknut|Shim|/ Pin\b|2824-|1600-0307|1600-0412|1601-|2800-|2806-|2801-|2812-|2815-|2817-|e-clip|Screw|screw|Tapping|Contact|PCB|spring|magnet|encoder cvr|long pin|Encoder|PAINT|Shaft for|M1\.8|Set collar|RollerCore|Hex axle bearing|Hex Bearing|Core\b')
KEEP = re.compile(r'gripforce mecanum.*RollerCore')
ROLL = {'rollA': (-55, 141), 'rollB': (6, 179), 'rollC': (25, 219), 'rollD': (139, 219), 'rollE': (159, 179), 'rollF': (219, 141), 'intakeF': (296, 85), 'intakeB': (-150, 131)}
SPIN = re.compile(r'[Nn]oodle|Noodler|gecko|Wheel Transfer|[Aa]xel|[Aa]xle|sprocket|Healical Gear \(14')
def group(p, c):
    top = p[1]; s = ' / '.join(p); x, y, z = c
    if top.startswith('26-27'):
        if 'gripforce' in s or 'drivetrain wheel' in s or ('2106-4008-0560' in s and 'D' not in p[2][:1]): return 'wheel' + ('F' if y > 78 else 'B') + ('L' if x < -160 else 'R')
        if '4 bar odometry' in s: return 'odo'
        if 'motor' in s and 'motor v3' in s: return 'driveMotors'
        if 'HTD Pulley' in s: return 'drivePulleys'
        if x > -60: return 'sideR'
        if x < -255: return 'sideL'
        return 'chassis'
    if top.startswith('expansion hub:1'): return 'hub'
    if top.startswith('expansion hub:2'): return 'hub2'
    if top.startswith('Intake Wedges'): return 'wedges'
    if top.startswith('Transfer'): return 'transfer'
    if top.startswith('Flower'): return 'flower'
    if top.startswith('Turret'): return 'turret' if '84R' in s or 'inner_ring' in s else 'turretBase'
    if 'Shooter' in top:
        # Same split as the joints list from the CAD: the hood swings on the flywheel's axle but doesn't spin with it.
        if re.search(r'/ (Component(43|44|44\(Mirror\)|59\(Mirror\)|59\(Mirror\)\(Mirror\)|63|9)|Healical Gear \(45L@30\.00\)):1 /', s): return 'hood'
        if 'flywheel belt' in s: return 'belt'
        if re.search(r'21T-Pulley|Component56:|144 mm Axle:1 / 2106-4008|Set collar', s): return 'feedRoller'
        if re.search(r'28T-Pulley:2|2107-4008-0001', s): return 'shooterMotor'
        if abs(y-82) < 4 and abs(z-380.5) < 4 and re.search(r'Rhino|112mm axle|Weights|28T|1309|Adapter Cover', s): return 'flywheel'
        return 'turret'
    if 'Outside Fender Servo' in s: return 'coverR'
    if 'Outside Fender Motor' in s: return 'coverL'
    if SPIN.search(s) and 'Bevel' not in s:
        k, v = min(ROLL.items(), key=lambda q: np.hypot(q[1][0]-y, q[1][1]-z))
        if np.hypot(v[0]-y, v[1]-z) < 9: return k
    if 'Wheel Set Front' in s: return 'armF'
    if 'Wheel Set Back' in s: return 'armB'
    return 'intakeL' if x < -160 else 'intakeR'
PIVOT = {'turret': (-159.5, 82, 258), 'flywheel': (-159, 82, 380.6), 'hood': (-159, 82, 380.6), 'feedRoller': (-159, 131.1, 309.7), 'shooterMotor': (-159, 176.1, 322.5)}
for k, (y, z) in ROLL.items(): PIVOT[k] = (-160, y, z)
items = []; stats = {}; floor = 1e9
for p, M, e, c in I:
    path = p[:-1] + [p[-1]]; s = ' / '.join(path)
    if not D[e]['parts'] or (p[1].startswith('Pollen') or DROP.search(s.split(' / ', 2)[-1]) and not KEEP.search(s)): continue
    V = np.concatenate([q[1] for q in D[e]['parts']]) @ M[:3, :3].T + M[:3, 3]; a, b = V.min(0), V.max(0)
    if np.linalg.norm(b-a) < 5: continue
    g = group(path, (a+b)/2)
    if g.startswith('wheel'): floor = min(floor, a[2])
    for q in D[e]['parts']: items.append((g, material(path, tag(q[0] if q[0] else c)), M, q[1], q[2], s))
    stats[g] = stats.get(g, 0)+1
for g in {i[0] for i in items if i[0].startswith('wheel')}:
    P = np.concatenate([i[3] @ i[2][:3, :3].T + i[2][:3, 3] for i in items if i[0] == g and i[1] == 'rubber']); PIVOT[g] = tuple((P.min(0)+P.max(0))/2)
O = np.array([-160, 78, floor])                                  # CAD x is width, y is forward, z is up
cyc = lambda v: v[..., [1, 2, 0]]                                # -> x forward, y up, z width
os.makedirs(out, exist_ok=True); f = open(out+'/mesh.bin', 'wb'); meta = []
for g, m, M, V, T, s in items:
    o = np.array(PIVOT.get(g, (O[0], O[1], O[2])), float); W = cyc((V @ M[:3, :3].T + M[:3, 3]) - o)/100
    if np.linalg.det(M[:3, :3]) < 0: T = T[:, ::-1]
    meta.append(dict(g=g, m=m, o=f.tell(), nv=len(W), nt=len(T), s=s[-90:])); f.write(W.astype('<f4').tobytes()); f.write(T.astype('<u4').tobytes())
json.dump(dict(items=meta, mats={k: dict(c=H(v[0]), m=v[1], r=v[2]) for k, v in MAT.items()}, pivots={g: (cyc(np.array(PIVOT.get(g, O), float)-O)/100).tolist() for g in stats}), open(out+'/meta.json', 'w'))
print(stats); print('floor', floor, 'items', len(items), 'tris', sum(i['nt'] for i in meta)); print({k for k in MAT})
