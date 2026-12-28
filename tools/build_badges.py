"""The four badges from source/badges, made light enough for a headset: python tools/build_badges.py (needs bpy).
Flat bevels are joined, every colour becomes a vertex colour, and all four go into assets/badges.bin."""
import bpy, os, json, io, math, sys
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); MOST, SIZE = 1700, .06
out, meta = io.BytesIO(), []
for name in ('Moderator', 'Admin', 'Owner', 'Community_Manager'):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'source', 'badges', name + '.glb'))
    pos, nor, col, idx = [], [], [], []; obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']; was = sum(len(o.data.polygons) for o in obs)
    for o in obs:
        bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
        w = o.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-6; d = o.modifiers.new('d', 'DECIMATE'); d.decimate_type = 'DISSOLVE'; d.angle_limit = math.radians(7)
        t = o.modifiers.new('t', 'TRIANGULATE'); c = o.modifiers.new('c', 'DECIMATE'); c.ratio = min(1, MOST / was * 1.4)
        ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); me.calc_loop_triangles(); M = o.matrix_world; N = M.to_3x3().inverted().transposed(); seen = {}
        mats = [s.material for s in o.material_slots]
        for tr in me.loop_triangles:
            rgb = mats[tr.material_index].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:3]
            n = (N @ tr.normal).normalized()
            for v in tr.vertices:
                k = (v, round(n.x * 6), round(n.y * 6), round(n.z * 6), tr.material_index)
                if k not in seen: seen[k] = len(pos); p = M @ me.vertices[v].co; pos.append(p[:]); nor.append(n[:]); col.append([*(round(255 * x ** (1 / 2.2)) for x in rgb), 255])
                idx.append(seen[k])
    # Blender: x to the right, z up out of the face, y up in the text  ->  the game: x right, y up, z out of the chest
    P = np.array(pos, '<f4'); a, b = P.min(0), P.max(0); print(name, 'size', b - a, 'verts', len(P), 'tris', len(idx) // 3, 'was', was)
    meta.append({'name': name.replace('_', ' ').upper(), 'verts': len(P), 'tris': len(idx) // 3, 'at': out.tell()})
    four = lambda a: np.hstack([a, np.zeros((len(a), 1), a.dtype)])  # everything starts at a multiple of four
    out.write(four((P / SIZE * 32767).round().astype('<i2')).tobytes()); out.write(four((np.array(nor) * 127).round().astype('i1')).tobytes()); out.write(np.array(col, 'u1').tobytes()); out.write(np.array(idx + [0] * (len(idx) % 2), '<u2').tobytes())
open(os.path.join(ROOT, 'assets', 'badges.bin'), 'wb').write(out.getvalue()); json.dump({'size': SIZE, 'badges': meta}, open(os.path.join(ROOT, 'assets', 'badges.json'), 'w'), separators=(',', ':')); print(len(out.getvalue()))
