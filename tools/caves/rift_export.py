# The map of the Nerite Rift as plain numbers for riftrock.mjs: positions, triangles and materials of every mesh, all lights, cameras and routes.
# Usage: python3 -I rift_export.py <map.blend> <folder>. Needs the package bpy. No script that comes with the file is run.
import bpy, json, numpy as np, os, sys
blend, O = sys.argv[-2], os.path.join(sys.argv[-1], ''); os.makedirs(O, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=blend, use_scripts=False, load_ui=False)
head = dict(meshes=[], routes=[], cams=[], lights=[]); f = open(O + 'mesh.bin', 'wb'); at = 0
def put(a):
    global at
    b = a.tobytes(); f.write(b); r = [at, a.size]; at += len(b); return r
for o in bpy.data.objects:
    M = np.array(o.matrix_world)
    if o.type == 'MESH':
        m = o.data; m.calc_loop_triangles(); n = len(m.vertices); p = np.empty(n * 3, np.float32); m.vertices.foreach_get('co', p); p = p.reshape(-1, 3); p = (np.c_[p, np.ones(n)] @ M.T)[:, :3].astype(np.float32)
        t = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', t); pi = np.empty(len(m.loop_triangles), np.int32); m.loop_triangles.foreach_get('polygon_index', pi); mi = np.empty(len(m.polygons), np.int32); m.polygons.foreach_get('material_index', mi)
        vn = np.empty(n * 3, np.float32); m.vertices.foreach_get('normal', vn); N = np.linalg.inv(M[:3, :3]).T; vn = (vn.reshape(-1, 3) @ N.T); vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9)
        if np.linalg.det(M[:3, :3]) < 0: t = t.reshape(-1, 3)[:, ::-1].reshape(-1)
        head['meshes'].append(dict(name=o.name, data=m.name, col=[c.name for c in o.users_collection], mats=[s.material.name if s.material else '' for s in o.material_slots], pos=put(p.reshape(-1)), nor=put(vn.astype(np.float32).reshape(-1)), idx=put(t.astype(np.uint32)), mat=put(mi[pi].astype(np.uint8)), lo=[round(float(v), 3) for v in p.min(0)], hi=[round(float(v), 3) for v in p.max(0)], hide=o.hide_render))
    elif o.type == 'CURVE':
        S = []
        for s in o.data.splines:
            P = [(*(o.matrix_world @ q.co.to_3d()), q.radius) for q in s.points] if s.type != 'BEZIER' else [(*(o.matrix_world @ q.co), q.radius) for q in s.bezier_points]; S.append([[round(v, 3) for v in q] for q in P])
        head['routes'].append(dict(name=o.name, col=[c.name for c in o.users_collection], bevel=o.data.bevel_depth, splines=S))
    elif o.type == 'CAMERA': head['cams'].append(dict(name=o.name, p=[round(v, 3) for v in o.matrix_world.translation], dir=[round(v, 4) for v in -o.matrix_world.col[2].to_3d()], up=[round(v, 4) for v in o.matrix_world.col[1].to_3d()], fov=o.data.angle_y))
    elif o.type == 'LIGHT': d = o.data; m = o.matrix_world; z = -m.col[2].to_3d(); head['lights'].append(dict(name=o.name, col=[c.name for c in o.users_collection], type=d.type, p=[round(v, 3) for v in m.translation], dir=[round(v, 3) for v in z], energy=d.energy, exposure=getattr(d, 'exposure', 0), color=[round(v, 3) for v in d.color], size=getattr(d, 'shadow_soft_size', 0) if d.type != 'AREA' else [d.shape, d.size, d.size_y], spot=[d.spot_size, d.spot_blend] if d.type == 'SPOT' else None, cut=[d.use_custom_distance, d.cutoff_distance], shadow=d.use_shadow, vol=getattr(d, 'volume_factor', None), nodes=bool(d.use_nodes) if hasattr(d, 'use_nodes') else None, hide=o.hide_render))
    else: print('other', o.type, o.name)
f.close(); json.dump(head, open(O + 'head.json', 'w')); print(len(head['meshes']), 'meshes', len(head['routes']), 'routes', at / 1e6, 'MB')
