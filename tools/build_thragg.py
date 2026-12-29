"""Turns source/EmberPixel-Regal.blend into assets/thragg.json + thragg.bin + thragg.webp.   Run: python -I tools/build_thragg.py (needs bpy, numpy, pillow).

The file is the ape's own body in another skin, with hair, armour, fur and a cape around it. So the skin is cut into the same pieces as the ape's (see
build_assets.py) and gets the same athletic build, and the ape's bones, organs and linings fit it as they are. Everything around it follows that build and
sits on the part it belongs to. What lies on the chest or on the face comes off together with that flap. The cape is kept apart, because it moves.
Blender space here: front = -Y, up = Z. Output is three.js space (front +Z, up Y), packed like Gigamonk, see gigamonk() and thragg() in js/models.js."""
import bpy, bmesh, io, json, os, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = .62; V = lambda *a: Vector(a)
def load(name): bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'source', name), load_ui=False, use_scripts=False); return bpy.data.objects['EmberPixel']

# ---------------------------------------------------------------- the ape's build, as a push for every point of the body
ape = load('EmberPixel-Purple.blend'); K = ape.data.shape_keys.key_blocks; base = [k.co.copy() for k in K['Basis'].data]; push = [b.co - a for a, b in zip(base, K['Athletic build'].data)]
src = load('EmberPixel-Regal.blend'); me = src.data; assert all((v.co - p).length < 1e-6 for v, p in zip(me.vertices, base)), 'this is another body'
def part_of(g): side = g[-1] if g[-2:] in ('.L', '.R') else ''; b = g.split('.')[0]; return ('Hand' if b in ('Hand', 'Index', 'IndexTip', 'Middle', 'MiddleTip', 'Thumb') else b) + side
owner = [part_of(src.vertex_groups[max(v.groups, key=lambda g: g.weight).group].name) for v in me.vertices]; me.uv_layers.active = me.uv_layers['UVMap']; me.calc_loop_triangles()
T = [t.vertices[:] for t in me.loop_triangles]; built = [p + d for p, d in zip(base, push)]
class Skin:
    """One part of the skin: where it is, what is inside it and how far the athletic build moves something that sits on it."""
    def __init__(self, part): self.t = [t for t in T if owner[t[0]] == part]; self.old, self.new = BVHTree.FromPolygons(base, self.t), BVHTree.FromPolygons(built, self.t)
    def moved(self, p):
        q, _, i, _ = self.old.find_nearest(p); a, b, c = (base[k] for k in self.t[i]); u, w, r = b - a, c - a, q - a; d = u.dot(u) * w.dot(w) - u.dot(w) ** 2 or 1e-12; s, t = (w.dot(w) * r.dot(u) - u.dot(w) * r.dot(w)) / d, (u.dot(u) * r.dot(w) - u.dot(w) * r.dot(u)) / d
        x, y, z = (push[k] for k in self.t[i]); return p + x * (1 - s - t) + y * s + z * t
SKIN = {p: Skin(p) for p in ('Body', 'Head', 'ForearmL', 'ForearmR')}
def inside(tree, p):
    n = 0
    for d in (V(.31, .87, .38), V(-.62, .21, .75), V(.1, -.5, -.86)):
        k, q, d = 0, p.copy(), d.normalized()
        while (hit := tree.ray_cast(q, d))[2] is not None: k += 1; q = hit[0] + d * 1e-5
        n += k % 2
    return n > 1

# ---------------------------------------------------------------- the skin
OUT = []   # name, part, kind, mesh, where its picture is: None for the skin, else a colour
def to_mesh(b, name): m = bpy.data.meshes.new(name); b.to_mesh(m); b.free(); return m
def sub(part):
    b = bmesh.new(); b.from_mesh(me); b.verts.ensure_lookup_table(); b.verts.index_update(); L = b.loops.layers.uv
    for v in b.verts: v.co = built[v.index]
    for l in [l for l in L if l.name != 'UVMap']: L.remove(l)
    bmesh.ops.delete(b, geom=[v for v in b.verts if owner[v.index] != part], context='VERTS'); return b
def window(b, x, z0, z1, y):
    """Cuts a square out of the front. Returns the rest and the piece."""
    for co, no in ((V(-x, 0, 0), V(1, 0, 0)), (V(x, 0, 0), V(1, 0, 0)), (V(0, 0, z0), V(0, 0, 1)), (V(0, 0, z1), V(0, 0, 1))): bmesh.ops.bisect_plane(b, geom=[*b.verts, *b.edges, *b.faces], plane_co=co, plane_no=no)
    return split(b, lambda c: abs(c.x) < x and z0 < c.z < z1 and c.y < y)
def split(b, there):
    a = b.copy(); bmesh.ops.delete(a, geom=[f for f in a.faces if there(f.calc_center_median())], context='FACES'); bmesh.ops.delete(b, geom=[f for f in b.faces if not there(f.calc_center_median())], context='FACES'); return a, b
CHEST, FACE = (.155, .085, .50, -.02), (.135, .625, .925, -.06)   # the same as the ape's
def smooth(m):
    for p in m.polygons: p.use_smooth = True
    return m
for p in ('UpperArmL', 'UpperArmR', 'ForearmL', 'ForearmR', 'HandL', 'HandR'): OUT.append((p + '_skin', p, 'skin', smooth(to_mesh(sub(p), p)), None))
body = sub('Body'); left, L = set(body.verts), []
while left:
    q = [left.pop()]; piece = set(q)
    while q:
        for e in q.pop().link_edges:
            for v in e.verts:
                if v in left: left.discard(v); piece.add(v); q.append(v)
    L.append(piece)
belly = min(L, key=lambda i: max(v.co.y for v in i)); body.verts.index_update(); keep = {v.index for v in belly}; plate = body.copy(); plate.verts.ensure_lookup_table(); bmesh.ops.delete(plate, geom=[v for v in plate.verts if v.index not in keep], context='VERTS'); bmesh.ops.delete(body, geom=list(belly), context='VERTS')
rest, flap = window(body, *CHEST); flap.from_mesh(to_mesh(plate, 'plate')); OUT += [('torso_skin', 'Body', 'skin', smooth(to_mesh(rest, 'torso')), None), ('chest_skin', 'Body', 'flap', smooth(to_mesh(flap, 'chest')), None)]
rest, flap = window(sub('Head'), *FACE); OUT += [('head_skin', 'Head', 'skin', smooth(to_mesh(rest, 'head')), None), ('face_skin', 'Head', 'flap', smooth(to_mesh(flap, 'face')), None)]

# ---------------------------------------------------------------- everything around it
LESS = {'Crown': .5, 'Sideburn': .25, 'Enamel': .34, 'Seal': .34, 'Yoke': .4}   # rounder than anybody can see
hues = {}; solid = []; ON = ('Enamel', 'Seal', 'Yoke', 'Sigil')
for o in sorted((o for o in bpy.data.objects if o.type == 'MESH' and o is not src), key=lambda o: o.name):
    what, hue = o.name.split('.')[0], o.material_slots[0].material; hues[hue.name] = tuple(next(n for n in hue.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs[0].default_value[:3]); part = o.parent_bone.replace('.', '')
    for m in list(o.modifiers): o.modifiers.remove(m)   # thickness and tiny round edges
    if what == 'Pleated cape': cape = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices]).reshape(17, 81, 3)[::2, ::2]; hue_of_cape = hue.name; continue
    if what in LESS: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = LESS[what]
    m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m.transform(o.matrix_world)
    for v in m.vertices: v.co = SKIN[part].moved(v.co) - V(0, .009 if what == 'Sigil' else 0, 0)   # these three lie so close to the seal that they would flicker
    b = bmesh.new(); b.from_mesh(m)
    if all(len(e.link_faces) == 2 for e in b.edges): bmesh.ops.recalc_face_normals(b, faces=b.faces[:])   # some lie inside out in the file
    b.to_mesh(m); b.free(); m.calc_loop_triangles(); solid.append((what, part, hue.name, m, BVHTree.FromPolygons([v.co for v in m.vertices], [t.vertices[:] for t in m.loop_triangles])))
groups = {}
for n, (what, part, hue, m, tree) in enumerate(solid):
    b = bmesh.new(); b.from_mesh(m); f0 = len(b.faces); b.normal_update(); buried = [f for f in b.faces if inside(SKIN[part].new, f.calc_center_median() - f.normal * .002) and all(inside(SKIN[part].new, v.co) for v in f.verts) or any(k != n and x[1] == part and all(inside(x[4], v.co) for v in f.verts) and inside(x[4], f.calc_center_median()) for k, x in enumerate(solid))]; bmesh.ops.delete(b, geom=buried, context='FACES')
    print(f'{what:12} {part:9} {hue:8} {f0:4} faces, {len(buried)} buried'); L = [('shell', b)]
    if what in ON: L = [('flap_inner', b)]
    elif what == 'Sash': L = list(zip(('shell', 'flap_inner'), window(b, CHEST[0], -9, 9, CHEST[3])))
    elif what == 'Combed hair': L = list(zip(('shell', 'flap_inner'), window(b, *FACE)))
    for kind, b in L: groups.setdefault((part, kind), []).append((to_mesh(b, what), hue))
for (part, kind), L in groups.items(): OUT.append((part + ('_shell' if kind == 'shell' else '_face' if part == 'Head' else '_front'), part, kind, L, 1))

# ---------------------------------------------------------------- export. The picture: the skin on the left, one square for every colour on the right
order = sorted(hues); at = {h: (.5 + (.5 + i % 2) * .25, 1 - (.5 + i // 2) * .25) for i, h in enumerate(order)}
img = next(i for i in bpy.data.images if 'Regal' in i.name); px = np.array(img.pixels[:]).reshape(img.size[1], img.size[0], 4)[::-1, :, :3]; assert img.size[:] == (128, 128) and len(order) <= 8
srgb = lambda x: np.where(np.asarray(x) <= .0031308, np.asarray(x) * 12.92, 1.055 * np.maximum(np.asarray(x), 1e-9) ** (1 / 2.4) - .055); pic = np.zeros((128, 256, 3)); pic[:, :128] = px
for i, h in enumerate(order): pic[i // 2 * 32:i // 2 * 32 + 32, 128 + i % 2 * 64:192 + i % 2 * 64] = srgb(hues[h])
out, info, three = io.BytesIO(), [], lambda v: (v[0] * S, v[2] * S, -v[1] * S)
def pack(name, part, kind, pos, nor, tex, idx):
    a = np.array(pos); lo, size = a.min(0), np.maximum(np.ptp(a, axis=0), 1e-6); n = len(a); assert n < 65536
    e = dict(name=name, part=part, kind=kind, fur=True, verts=n, tris=len(idx) // 3, at=out.tell(), lo=lo.round(6).tolist(), size=size.round(6).tolist())
    for x in (np.round((a - e['lo']) / e['size'] * 65535).clip(0, 65535).astype('<u2'), np.round(np.array(tex) * 65535).clip(0, 65535).astype('<u2'), np.array(idx, '<u2'), np.round(np.array(nor) * 127).astype('i1'), np.full((n, 3), 255, 'u1')): out.write(x.tobytes())
    out.write(b'\0' * (out.tell() % 2)); info.append(e); print(f"{name:16} {part:10} {kind:10} {n:5} points {e['tris']:5} triangles")
for name, part, kind, L, colour in OUT:
    pos, nor, tex, idx, seen = [], [], [], [], {}
    for k, (m, hue) in enumerate(L if colour else [(L, None)]):
        m.calc_loop_triangles(); uv = None if colour else m.uv_layers.active.data; vn, cn = [n.vector.copy() for n in m.vertex_normals], [n.vector.copy() for n in m.corner_normals]
        for t in m.loop_triangles:
            if t.area < 1e-9: continue
            for l, v in zip(t.loops, t.vertices):
                n = cn[l] if colour else vn[v]; u = at[hue] if colour else (uv[l].uv[0] / 2, uv[l].uv[1]); q = (k, v, *(round(x, 5) for x in u), *((round(x, 2) for x in n) if colour else ()))
                if q not in seen: seen[q] = len(seen); pos.append(three(m.vertices[v].co)); nor.append((n.x, n.z, -n.y)); tex.append(u)
                idx.append(seen[q])
    pack(name, part, kind, pos, nor, tex, idx)
R, C = cape.shape[:2]; cape[:, :, 1] += .012; idx = [i for r in range(R - 1) for c in range(C - 1) for i in (r * C + c, (r + 1) * C + c, r * C + c + 1, r * C + c + 1, (r + 1) * C + c, (r + 1) * C + c + 1)]; pack('cape', 'Body', 'cape', [three(p) for p in cape.reshape(-1, 3)], [(0, 0, -1)] * (R * C), [at[hue_of_cape]] * (R * C), idx); info[-1]['row'] = C
open(os.path.join(ROOT, 'assets', 'thragg.bin'), 'wb').write(out.getvalue()); json.dump({'meshes': info}, open(os.path.join(ROOT, 'assets', 'thragg.json'), 'w'), separators=(',', ':'))
Image.fromarray((np.clip(pic, 0, 1) * 255).round().astype('u1')).save(os.path.join(ROOT, 'assets', 'thragg.webp'), lossless=True, method=6); print('triangles', sum(e['tris'] for e in info), 'bytes', out.tell(), at)
