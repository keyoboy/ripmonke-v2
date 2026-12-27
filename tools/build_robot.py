"""Turns source/Robot.blend into assets/robot.json + robot.bin + robot.webp. Run: python -I tools/build_robot.py (needs bpy, numpy, pillow).
The robot is the ape with another fur texture, a metal right arm and metal hands. Only the metal is saved here; the rest is the ape's own body.
In the file the robot is taller than the ape. Its hands are moved to where the ape has them and its arm is fitted between the ape's joints,
so that joints, wounds, hats and everything inside stay where the game expects them.
Every point has a place, and four bytes: finger piece, material, how much sky it sees, how much light it gets from the glowing rings."""
import bpy, io, json, math, os, random, numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = .62
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'source', 'Robot.blend'), use_scripts=False)
LOOK = {'Carbon': 3, 'Titanium': 4, 'Steel': 5, 'Copper': 6, 'Arc': 7}                                  # the same numbers as in js/gore.js
FINGER = {'Hand': 0, 'Thumb': 1, 'Index': 4, 'IndexTip': 5, 'Middle': 7, 'MiddleTip': 8}               # see js/fingers.js
JOINT = {'UpperArm': ((.25, 0, .49), (.55, .15, .11)), 'Forearm': ((.55, .15, .11), (.5, -.25, -.37))}  # the ape's shoulder, elbow and wrist, see js/ape.js
rig = bpy.data.objects['EmberPixel Rig']; rig.data.pose_position = 'REST'

def fit(group):
    """The robot's place for this group -> the ape's."""
    name, side = group.split('.'); k = -1 if side == 'R' else 1
    if name in FINGER: return Matrix.Translation((0, 0, .12)), 'Hand' + side
    b = rig.data.bones[group]; a0, a1 = (Vector((x * k, y, z)) for x, y, z in JOINT[name]); d, e = b.tail_local - b.head_local, a1 - a0
    return Matrix.Translation(a0) @ d.rotation_difference(e).to_matrix().to_4x4() @ Matrix.Scale(e.length / d.length, 4) @ Matrix.Translation(-b.head_local), name + side

# everything, to find out which places are hidden from the light
verts, faces, lamp = [], [], []
OBJ = [bpy.data.objects['EmberPixel'], bpy.data.objects['Ember | cybernetics']]
for o in OBJ:
    n = len(verts); verts += [v.co.copy() for v in o.data.vertices]
    for p in o.data.polygons: faces.append([n + v for v in p.vertices]); lamp.append(o.material_slots[p.material_index].material.name == 'Arc')
tree = BVHTree.FromPolygons(verts, faces); random.seed(7); FAR = .14
RAYS = []
for i in range(56): u, a = (i + .5) / 56, i * 2.39996; r = math.sqrt(u); RAYS.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - u)))
def light(p, n):
    """Share of the sky a point sees, and how much of its surroundings glows."""
    u = n.orthogonal().normalized(); v = n.cross(u); dark = glow = 0
    for x, y, z in RAYS:
        hit = tree.ray_cast(p + n * .0012, u * x + v * y + n * z, FAR)
        if hit[2] is None: continue
        if lamp[hit[2]]: glow += (1 - hit[3] / FAR) ** 2
        else: dark += 1 - (hit[3] / FAR) ** 2
    return 1 - dark / len(RAYS), glow / len(RAYS)

flip = lambda v: (v[0] * S, v[2] * S, -v[1] * S)  # Blender z-up facing -y  ->  y-up facing +z
parts = {}
for o in OBJ:
    me = o.data; group = [o.vertex_groups[v.groups[0].group].name for v in me.vertices]; me.calc_loop_triangles(); tris = {}
    for t in me.loop_triangles: tris.setdefault(t.polygon_index, []).append(t.vertices[:])
    for p in me.polygons:
        mat = o.material_slots[p.material_index].material.name
        if mat not in LOOK: continue
        g = group[p.vertices[0]]; M, part = fit(g); P = parts.setdefault(part, {'pos': [], 'code': [], 'idx': []}); base = len(P['pos']); at = {v: base + i for i, v in enumerate(p.vertices)}; mid = p.center
        for v in p.vertices:
            c = me.vertices[v].co; sky, glow = (1, 0) if mat == 'Arc' else light(c.lerp(mid, .12), p.normal); P['pos'].append(flip(M @ c))
            P['code'].append((FINGER.get(g.split('.')[0], 0), LOOK[mat], round(255 * max(0, min(1, sky))), round(255 * min(1, glow * 2.2))))
        for t in tris[p.index]: P['idx'].append([at[v] for v in t])
out, meta = io.BytesIO(), []
for part, P in sorted(parts.items()):
    meta.append({'part': part, 'verts': len(P['pos']), 'tris': len(P['idx']), 'at': out.tell()})
    for k, t in (('pos', '<f4'), ('code', 'u1'), ('idx', '<u2')): out.write(np.array(P[k], t).tobytes())
    a, c = np.array(P['pos']), np.array(P['code']); print(part, len(a), 'verts', len(P['idx']), 'tris', a.min(0).round(3), a.max(0).round(3), 'sky', c[:, 2].mean().round(), 'glow', c[:, 3].mean().round(1), c[:, 3].max())
open(os.path.join(ROOT, 'assets', 'robot.bin'), 'wb').write(out.getvalue()); json.dump({'meshes': meta}, open(os.path.join(ROOT, 'assets', 'robot.json'), 'w'), separators=(',', ':'))
Image.open(io.BytesIO(bpy.data.images['EmberPixel Fur'].packed_file.data)).convert('RGB').save(os.path.join(ROOT, 'assets', 'robot.webp'), quality=88, method=6)
