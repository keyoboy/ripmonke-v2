"""Turns source/Hound.blend into assets/hound.json + hound.bin. Run: python -I tools/build_hound.py (needs bpy, numpy)."""
import bpy, json, os, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'source', 'Hound.blend'), use_scripts=False)
SCALE = .3
KEEP = {'Ash hide': .075, 'Ash hide.001': .28, 'Ivory': .5, 'Pitch': .45, 'Facial skin 1': .8, 'Tarnished brass': .4, 'Ghost light': .5}
arm = bpy.data.objects['Hound FK']; arm.data.pose_position = 'REST'
flip = lambda v: [v[0], v[2], -v[1]]  # Blender z-up facing -y  ->  y-up facing +z
bones = [{'name': b.name, 'parent': b.parent.name if b.parent else None, 'at': [round(x * SCALE, 5) for x in flip(b.head_local)]} for b in arm.data.bones]
index = {b['name']: i for i, b in enumerate(bones)}
pos, nor, col, si, sw, idx, glow = [], [], [], [], [], [], None
for o in sorted((o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'Plane'), key=lambda o: o.name == 'Ghost light'):
    if o.name == 'Ghost light': glow = sum(map(len, idx))
    if o.name in KEEP:
        m = o.modifiers.new('Less', 'DECIMATE'); m.ratio = KEEP[o.name]; bpy.context.view_layer.objects.active = o; o.modifiers.move(len(o.modifiers) - 1, 0)
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles()
    c = np.array(o.material_slots[0].material.diffuse_color[:3]); base = sum(map(len, pos)); n = len(me.vertices)
    pos.append(np.array([flip(o.matrix_world @ v.co) for v in me.vertices]) * SCALE); nor.append(np.array([flip(v.normal) for v in me.vertices])); col.append(np.tile(c, (n, 1)))
    a, w = np.zeros((n, 4), int), np.zeros((n, 4)); names = [g.name for g in o.vertex_groups]
    for i, v in enumerate(me.vertices):
        g = sorted(((x.weight, index[names[x.group]]) for x in v.groups if names[x.group] in index), reverse=True)[:4]; s = sum(x[0] for x in g) or 1
        for k, (q, b) in enumerate(g): a[i, k] = b; w[i, k] = q / s
        if not g: w[i, 0] = 1; print('no weight', o.name, i)
    si.append(a); sw.append(w); idx.append(np.array([t.vertices[:] for t in me.loop_triangles]).reshape(-1) + base); print(o.name, n, len(me.loop_triangles))
P = np.concatenate(pos).astype('<f4'); N = np.concatenate(nor).astype('<f4'); C = np.concatenate(col).astype('<f4'); A = np.concatenate(si).astype('<u2'); W = np.concatenate(sw).astype('<f4'); I = np.concatenate(idx).astype('<u4')
open(os.path.join(ROOT, 'assets', 'hound.bin'), 'wb').write(b''.join(x.tobytes() for x in (P, N, C, W, I, A)))
json.dump({'verts': len(P), 'index': len(I), 'glow': int(glow), 'bones': bones}, open(os.path.join(ROOT, 'assets', 'hound.json'), 'w'), separators=(',', ':'))
print('verts', len(P), 'tris', len(I) // 3, P.min(0), P.max(0))
