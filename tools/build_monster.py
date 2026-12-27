"""Turns source/Fleshbound.blend into assets/monster.json + monster.bin. Run: python -I tools/build_monster.py (needs bpy, numpy).
The monster shares the ape's skeleton, so a player wears it on their own body parts. Fingers move with the hand."""
import bpy, json, os, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'source', 'Fleshbound.blend'), use_scripts=False)
S = .62; PARTS = ['Body', 'Head', 'UpperArmL', 'UpperArmR', 'ForearmL', 'ForearmR', 'HandL', 'HandR']
KEEP = {'UpperArm': .3, 'Head': .55, 'Body': .6, 'Forearm': .5, 'IndexTip': .5, 'MiddleTip': .5, 'Thumb': .5}
KIND = {'Flayed muscle': 1, 'Gums': 1, 'Amber': 2, 'Glint': 2}  # 1 mottled flesh, 2 glows
flip = lambda v: [v[0], v[2], -v[1]]
def part(bone):
    b = bone.replace('.', '')
    return PARTS.index(b) if b in PARTS else PARTS.index('Hand' + b[-1])
bpy.data.objects['EmberPixel Rig'].data.pose_position = 'REST'
pos, nor, col, si, sw, idx = [], [], [], [], [], []; base = own = 0
for o in (o for o in bpy.data.objects if o.type == 'MESH'):
    if o.name.startswith('Mutation'):
        m = o.modifiers.new('Less', 'DECIMATE'); m.ratio = KEEP[o.name.split('| ')[1].split('.')[0]]
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); names = [g.name for g in o.vertex_groups]; seen = {}; tris = []
    for t in me.loop_triangles:
        mat = o.material_slots[t.material_index].material; soft = me.polygons[t.polygon_index].use_smooth
        for v, l in zip(t.vertices, t.loops):
            key = (v, t.material_index) if soft else (v, t.material_index, t.polygon_index)
            if key not in seen:
                seen[key] = base + len(seen); V = me.vertices[v]; pos.append([x * S for x in flip(o.matrix_world @ V.co)]); nor.append(flip(V.normal if soft else t.normal))
                col.append([round(255 * min(1, c) ** (1 / 2.2)) for c in mat.diffuse_color[:3]] + [KIND.get(mat.name, 0)])
                w = np.zeros(8)
                for g in V.groups: w[part(names[g.group])] += g.weight
                k = np.argsort(-w)[:2]; s = w[k].sum() or 1; si.append(k); sw.append(w[k] / s)
            tris.append(seen[key])
    idx += tris; base += len(seen)
    if not o.name.startswith('Mutation'): own = len(idx)  # the ape's own body comes first, see js/models.js
    print(o.name, len(seen), len(tris) // 3)
P, N, W = (np.array(a, '<f4') for a in (pos, nor, sw)); I = np.array(idx, '<u4'); C = np.array(col, 'u1'); A = np.array(si, 'u1')
open(os.path.join(ROOT, 'assets', 'monster.bin'), 'wb').write(b''.join(x.tobytes() for x in (P, N, W, I, C, A)))
json.dump({'verts': len(P), 'index': len(I), 'own': own}, open(os.path.join(ROOT, 'assets', 'monster.json'), 'w'))
print('verts', len(P), 'tris', len(I) // 3, P.min(0), P.max(0))
