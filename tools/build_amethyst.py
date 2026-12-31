"""Build the default ape. Run with Blender 4.3, NumPy and Pillow.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/build_amethyst.py

The game moves solid pieces about the pivots in ape.js and fingers.js. Cut the
continuous coat at those pivots and round the ends so they overlap in motion.
Keep the original skeleton and organs, adjusting their fit to the new surface.
"""
from collections import defaultdict
from io import BytesIO
import json
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Quaternion, Vector as V
from mathutils.bvhtree import BVHTree
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
sys.path.insert(0, str(ROOT / 'tools'))
from fit_bones import normals
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'source/Amethyst.blend'), use_scripts=False)
coat, ears, face = [next(o for o in bpy.data.objects if o.name.startswith(x))
                    for x in ('Coat ', 'Ears ', 'Face ')]
rig = coat.parent.data.bones
# In one texture so the intact head still takes one draw call. The swatches
# below the face tile are the mouth and eye materials without image maps.
atlas = Image.new('RGB', (3072, 2048), '#884fcd')
tiles = {'Body': (0, 0, 1792), 'Face': (1792, 0, 1280), 'Ears': (1792, 1280, 512)}
for key, (x, y, width) in tiles.items():
    packed = next(i.packed_file for i in bpy.data.images if key in i.name)
    pic = Image.open(BytesIO(packed.data)).convert('RGB')
    atlas.paste(pic.resize((width, width), Image.Resampling.LANCZOS), (x, y))


def uv_at(x, y):
    return x / atlas.width, 1 - y / atlas.height


palette = {}
for i, mat in enumerate(face.data.materials):
    x, y = 2304 + i % 5 * 148, 1280 + i // 5 * 148
    def srgb(c):
        return round(255 * (12.92 * c if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055))
    atlas.paste(tuple(map(srgb, mat.diffuse_color[:3])), (x, y, x + 148, y + 148))
    palette[i] = uv_at(x + 74, y + 74)
atlas.save(ASSETS / 'amethyst.webp', quality=92, method=6)

# Coordinates in the exported meshes are in metres, Y up, +Z forward.
def game(p):
    return V((p.x, p.z, -p.y)) * .62


def head(p):
    return V((p.x * .211, .358 + (p.z - 1.746) * .234, -p.y * .192 - .003))


def source(obj, tile):
    b = bmesh.new()
    b.from_mesh(obj.data)
    uv = b.loops.layers.uv.active
    x, y, w = tiles[tile]
    for f in b.faces:
        for l in f.loops:
            u, v = l[uv].uv
            l[uv].uv = palette[f.material_index] if f.material_index else uv_at(x + u * w, y + (1-v) * w)
    return b


def simplify(b, budget):
    """Collapse before separating the chest and face so their borders agree."""
    count = sum(len(f.verts) - 2 for f in b.faces)
    if count <= budget:
        return b
    mesh = bpy.data.meshes.new('part')
    b.to_mesh(mesh)
    b.free()
    temp = bpy.data.objects.new('part', mesh)
    bpy.context.scene.collection.objects.link(temp)
    dec = temp.modifiers.new('Reduce', 'DECIMATE')
    dec.ratio = budget / count
    dec.use_collapse_triangulate = True
    b = bmesh.new()
    b.from_object(temp, bpy.context.evaluated_depsgraph_get())
    bpy.data.objects.remove(temp, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    return b


def section(b, p, n, positive):
    bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], dist=1e-6,
                           plane_co=p, plane_no=n, clear_inner=positive, clear_outer=not positive)
    return b


def patch(b, select):
    """Return the outside and removable flap, with matching normals at the seam."""
    b.normal_update()
    layer = b.verts.layers.float_vector.new('smooth')
    for v in b.verts:
        v[layer] = v.normal
    flap = b.copy()
    bmesh.ops.delete(flap, geom=[f for f in flap.faces if not select(f)], context='FACES')
    bmesh.ops.delete(b, geom=[f for f in b.faces if select(f)], context='FACES')
    return b, flap


def round_ends(b, ends, fur=True):
    """Extend each cut boundary into a rounded joint with a small overlap."""
    boundary = {e for e in b.edges if e.is_boundary}
    uv = b.loops.layers.uv.active
    while boundary:
        first = min(boundary, key=lambda e: e.index)
        ring = [first]
        boundary.remove(first)
        for e in ring:
            for v in e.verts:
                for adj in v.link_edges:
                    if adj in boundary:
                        ring.append(adj)
                        boundary.remove(adj)
        loop = {v for e in ring for v in e.verts}
        centre = sum((v.co for v in loop), V()) / len(loop)
        at, axis, radius, *patch_uv = min(ends, key=lambda end: (centre - end[0]).length)
        tip = at + axis * radius
        u = axis.orthogonal().normalized()
        t = axis.cross(u)
        # Follow the contour, including the flatter cross section at the wrist.
        for advance, scale in ((.50, .87), (.86, .51), (1., 0.)):
            mid = centre.lerp(tip, advance)
            if scale:
                new = {v: b.verts.new(mid + (v.co - centre) * scale) for v in loop}
            else:
                peak = b.verts.new(mid)
            nxt = []
            for e in ring:
                a = e.link_loops[0]
                v, w = a.link_loop_next.vert, a.vert
                cap = b.faces.new((v, w, new[w], new[v]) if scale else (v, w, peak))
                # Project a patch of plush onto the joint instead of stretching
                # one row of texels along the whole of the rounded cap.
                for i, l in enumerate(cap.loops):
                    if patch_uv:
                        l[uv].uv = patch_uv[0](l.vert.co - at)
                    elif fur:
                        q = (l.vert.co-at) * 1370
                        l[uv].uv = uv_at(335 + q.dot(u), 452 + q.dot(t))
                    else:
                        l[uv].uv = (a.link_loop_next if i in (0, 3) else a)[uv].uv
                if scale:
                    nxt.append(b.edges.get((new[v], new[w])))
            if scale:
                loop, ring = set(new.values()), nxt
                centre = mid
    b.normal_update()
    return b


# Absolute key offsets survive decimation as point attributes. Morph normals
# are calculated on the final topology, including the eyelids and lower lip.
keys = {'blink': {'Blink.L': 1, 'Blink.R': 1}, 'jaw': {'Jaw_Open': 1},
        'cry': {'Frown': .85, 'Squint.L': .7, 'Squint.R': .7},
        'scream': {'Stretch': .62, 'Brow_Up.L': .86, 'Brow_Up.R': .86}}
meshes = defaultdict(list)
targets = {}


def export(b, name, part, kind='skin', morph=False, inner=False):
    b.normal_update()
    b.verts.index_update()
    b.verts.ensure_lookup_table()
    uv = b.loops.layers.uv.active
    smooth = b.verts.layers.float_vector.get('smooth')
    P, N, U, C, T, ids = [], [], [], [], [], {}
    for tri in b.calc_loop_triangles():
        for l in tri:
            v = l.vert
            tex = tuple(round(x, 6) for x in l[uv].uv) if not inner else (0, 0)
            key = v.index, tex
            if key not in ids:
                ids[key] = len(P)
                P.append(v.co[:])
                N.append(v[smooth][:] if smooth and not inner else v.normal[:])
                U.append(tex)
                if inner:
                    r = .5 + .5*np.sin(v.co.x*153 + np.sin(v.co.y*182) + v.co.z*121)
                    C.append([int(97+51*r), int(7+10*r), int(11+7*r), 255])
                else:
                    C.append([255]*4)
            T.append(ids[key])
    assert P and T, name
    meshes[name, part, kind].append((P, N, U, C, T))
    if morph:
        indices = [i for i, _ in ids]
        ref = [v.co.copy() for v in b.verts]
        for label in keys:
            layer = b.verts.layers.float_vector[label]
            for v, p in zip(b.verts, ref):
                v.co = p + v[layer]
            b.normal_update()
            delta = np.array([b.verts[i][layer][:] for i in indices])
            normals = np.array([b.verts[i].normal[:] for i in indices]) - N
            normals[np.linalg.norm(delta, axis=1) < 1e-7] = 0
            targets[label] = (delta, normals)
        for v, p in zip(b.verts, ref):
            v.co = p
    b.free()


def lined(b, name, part, flap, thick):
    """A separate inward-facing layer and torn rim for each side of a flap."""
    wall = b.copy()
    # Leave the eye globes, teeth, nostrils and inner mouth out of the lining.
    bmesh.ops.delete(wall, geom=[f for f in wall.faces if f.material_index], context='FACES')
    wall.normal_update()
    border = [e for e in wall.edges if e.is_boundary]
    edges = [(e.link_loops[0].vert, e.link_loops[0].link_loop_next.vert) for e in border]
    normals = {v: v.normal.copy() for v in wall.verts}
    rim = {v: wall.verts.new(v.co) for v in normals if v.is_boundary}
    for v, n in normals.items():
        v.co -= n * thick * (1 + .18*np.sin(126*v.co.x + v.co.y*81))
    bmesh.ops.reverse_faces(wall, faces=wall.faces[:])
    for v, w in edges:
        wall.faces.new((v, w, rim[w], rim[v]))
    export(wall, name+'_inner', part, 'flap_inner' if flap else 'inner', inner=True)
    export(b, name+'_skin', part, 'flap' if flap else 'skin', morph=name == 'face')


def build_head():
    b = source(face, 'Face')
    blocks = face.data.shape_keys.key_blocks
    for label, mix in keys.items():
        layer = b.verts.layers.float_vector.new(label)
        for v in b.verts:
            v[layer] = sum(((head(blocks[k].data[v.index].co)-head(v.co))*w for k,w in mix.items()), V())
    for v in b.verts:
        v.co = head(v.co)
    # Do not let the original absolute shape coordinates override transformed positions.
    for k in list(b.verts.layers.shape.values()):
        b.verts.layers.shape.remove(k)
    b = simplify(b, 7200)
    def front(f):
        x, y, z = f.calc_center_median()
        return f.material_index or (min(v.co.y for v in f.verts) > .389 and z > .042 and (x/.099)**2 + ((y-.481)/.110)**2 < 1)
    shell, flap = patch(b, front)
    lined(shell, 'head', 'Head', False, .006)
    lined(flap, 'face', 'Head', True, .006)
    b = source(ears, 'Ears')
    for v in b.verts:
        v.co = head(v.co)
    export(simplify(b, 870), 'head_skin', 'Head')


def torso(body):
    for s in [-1, 1]:
        section(body, (s*.685,0,0), (s,0,0), False)
    section(body, (0,0,1.79), (0,0,1), False)
    for v in body.verts:
        x,y,z = v.co
        taper = 1 - .25 * max(0, (z-1.62)/.17)**2
        v.co = V((x*.240*taper, z*.207, -y*.277*taper))
    b = simplify(body, 1540)
    ends = [(game(V((s*.25,0,.49))), V((s,0,0)), .020) for s in [-1,1]]
    round_ends(b, ends + [(V((0,.378,-.01)), V((0,1,0)), .022)])
    def front(f):
        x, y, z = f.calc_center_median()
        return z > .038 and (x/.107)**4 + ((y-.183)/.14)**4 < 1
    shell, flap = patch(b, front)
    lined(shell, 'torso', 'Body', False, .008)
    lined(flap, 'chest', 'Body', True, .008)


def arms(body, side, s):
    X = V((s,0,0))
    start = lambda label: rig[label+'.'+side].head_local.copy()
    sh, el, wr = map(start, ('upper_arm','forearm','hand'))
    a, e, w = [game(V((s*x,y,z))) for x,y,z in [(.25,0,.49),(.55,.15,.11),(.5,-.25,-.37)]]
    section(body, (s*.685,0,0), X, True)
    upper = section(body.copy(), el, el-sh, False)
    section(body, el, wr-el, True)
    fore = section(body.copy(), wr, wr-el, False)
    hand = section(body, wr, wr-el, True)
    for b, part, p, q, u, v, width, r1, r2 in [
            (upper,'UpperArm', sh, el, a, e, .259, .082, .059),
            (fore,'Forearm', el, wr, e, w, .243, .061, .038)]:
        src, dst = game(q-p).normalized(), (v-u).normalized()
        rot = src.rotation_difference(dst)
        for pt in b.verts:
            t = (pt.co-p).dot(q-p)/(q-p).length_squared
            off = game(pt.co-p.lerp(q,t)) * (width/.62)
            radial = rot @ off
            if part == 'UpperArm':
                # The shoulder is cut vertically. Turn this into a round
                # socket perpendicular to the upper arm, easing into the coat.
                a0 = max(0, min(1, (abs(pt.co.x)-.685)/.24))
                t = t*a0 + .34*a0*(1-a0)
                radial = radial.lerp(radial.normalized()*.080, (1-a0)**2)
            pt.co = u.lerp(v,t) + radial
        b = simplify(b, 680)
        round_ends(b, [(u,-dst,r1), (v,dst,r2)])
        export(b, part+side+'_skin', part+side)
    fingers(hand, side, s, w, wr, start)


# The thumb emerges on the palm side (-back), with the pad facing the
# fingers. Export the first two pivots for the rigid thumb pieces.
THUMB = [(.037,-.023,-.020),(.069,-.064,-.029),(.097,-.077,-.039),(.127,-.075,-.040)]


def fingers(hand, side, s, w, wr, start):
    # Resolve the continuous fingers by their Blender weights. Each phalanx
    # gets its own closed end, as required by the rigid curl and cutting code.
    forward = (rig['hand.'+side].tail_local-wr).normalized()
    across = start('middle.01') - start('index.01')
    across = (across - forward * across.dot(forward)).normalized()
    back = forward.cross(across) * s
    F = V((0,-.76,.65)).normalized()
    B = V((0,.65,.76)).normalized()
    X = V((s,0,0))
    def game_hand(f,x,b):
        return w + F*f + X*x + B*b
    deform = hand.verts.layers.deform.active
    for v in hand.verts:
        d = v.co - wr
        f, x, b = d.dot(forward), d.dot(across), d.dot(back)
        v.co = game_hand(f*.167, x*.177, b*.18)
    def owner(v):
        weights = v[deform]
        group = coat.vertex_groups[max(weights.items(), key=lambda i:i[1])[0]].name
        return group[:-2] if group.startswith(('thumb','index','middle')) else 'palm'
    for f in hand.faces:
        groups = [owner(v) for v in f.verts]
        f.material_index = labels.index(max(groups, key=groups.count))
    for i, label in enumerate(labels):
        b = hand.copy()
        bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index != i], context='FACES')
        if i == 0:
            # Follow the palm's colour transition from the wrist to the thumb.
            def palm_uv(d):
                return uv_at(1355 + d.dot(X)*1550, 422 - d.dot(F)*3600)
            ends = [(w,-F,.036), (game_hand(.070,-.020,0),F,.023),
                    (game_hand(.067,.021,-.005),F,.021),
                    (game_hand(.045,0,-.034),-B,.011,palm_uv)]
        else:
            # Put each finger along its game knuckles, retaining the section
            # and surface of the source, including its rounded fingertips.
            finger, j = divmod(i-1,3)
            line = [THUMB,
                    [(.069,-.021,0),(.112,-.022,.006),(.151,-.024,.009),(.177,-.026,.006)],
                    [(.066,.019,0),(.112,.018,.006),(.151,.020,.010),(.181,.024,.007)]][finger]
            u, v = [game_hand(*q) for q in line[j:j+2]]
            bone = rig[label+'.'+side]
            def local(p):
                d = p - wr
                return game_hand(d.dot(forward)*.167, d.dot(across)*.177, d.dot(back)*.18)
            p, q = local(bone.head_local), local(bone.tail_local)
            axis = (v-u).normalized()
            rot = (q-p).normalized().rotation_difference(axis)
            if finger == 0:
                # Aligning the bone alone leaves the light pad facing out.
                # Roll the cross section about its own axis on both hands.
                rot = Quaternion(axis, s * 2.64) @ rot
            for pt in b.verts:
                t = (pt.co-p).dot(q-p)/(q-p).length_squared
                pt.co = u.lerp(v,t) + rot @ (pt.co-p.lerp(q,t))
            ends = [(u,-axis,.015), (v,axis,.015)]
        b = simplify(b, 330 if not i else 92)
        round_ends(b, ends, fur=not i)
        export(b, 'Hand'+side+'_skin', 'Hand'+side)
    hand.free()


labels = ['palm'] + [f'{finger}.0{i}' for finger in ('thumb','index','middle') for i in range(1,4)]
body = source(coat, 'Body')
build_head()
torso(body.copy())
for side, s in [('L',1),('R',-1)]:
    arms(body.copy(), side, s)
body.free()

# The original ape stays available to models with its UVs (e.g. Robot).
# Only write replacements. Unchanged organs can share the same typed arrays.
original = json.loads((ASSETS / 'ape.json').read_text())
donor = (ASSETS / 'ape.bin').read_bytes()
blob, meta = bytearray(), []


def write(name, part, kind, pos, nor, uv, col, idx):
    meta.append(dict(name=name, part=part, kind=kind, fur=kind in ('flap','skin'),
                     verts=len(pos), tris=len(idx)//3, at=len(blob)))
    for data, fmt in zip((pos, nor, uv, col, idx), ('<f4','<f4','<f4','u1','<u4')):
        blob.extend(np.asarray(data, dtype=fmt).tobytes())


skins = defaultdict(list)
for (name,part,kind), pieces in meshes.items():
    pos, nor, uv, col, idx = [], [], [], [], []
    for p,n,u,c,t in pieces:
        idx.extend(i + len(pos) for i in t)
        pos.extend(p)
        nor.extend(n)
        uv.extend(u)
        col.extend(c)
        if kind in ('skin','flap'):
            skins[part].append(np.array(p)[np.reshape(t,(-1,3))])
    write(name, part, kind, pos, nor, uv, col, idx)
    print(name, len(idx)//3, np.min(pos,0).round(3), np.max(pos,0).round(3))


def surface(tris):
    t = np.concatenate(tris).reshape(-1,3)
    return BVHTree.FromPolygons(t, np.arange(len(t)).reshape(-1,3), all_triangles=True)


# A cut-up hand has overlapping closed pieces. Only measure the distance
# to triangles on the outside, so interior seams do not indent a finger bone.
def inside(tree, p):
    ray = V((.853,.271,.514)).normalized()
    count = 0
    for _ in range(64):
        q, n, _, d = tree.ray_cast(p, ray)
        if q is None:
            break
        count += 1 if n.dot(ray)>0 else -1
        p = q + ray * 1e-6
    return count > 0


def exposed(tris):
    tree = surface(tris)
    T = np.concatenate(tris)
    normals = np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])
    normals /= np.maximum(1e-10, np.linalg.norm(normals,axis=1))[:,None]
    mask = [not inside(tree, p) for p in T.mean(axis=1) + normals*.0001]
    return tree, surface([T[mask]])


trees = {p:exposed(t) for p,t in skins.items()}
for mesh in original['meshes']:
    name, part, kind = map(mesh.get, ('name','part','kind'))
    if kind not in ('frame','item'):
        continue
    off, n = mesh['at'], mesh['verts']
    pos = np.frombuffer(donor, '<f4', 3*n, off).reshape(-1,3).astype(float)
    idx = np.frombuffer(donor, '<u4', mesh['tris']*3, off+n*36)
    col = np.frombuffer(donor, 'u1', n*4, off+n*32)
    tree, outer = trees[part]
    if name == 'neck':
        continue  # bridges two bodies
    if part == 'Head':
        # Move the sockets and eyes back together behind the animated lids.
        # Allow for the mouth cavity and the shallower back of the cranium.
        if name == 'brain' or name == 'tongue':
            continue
        z = pos[:,2]
        z[:] = np.where(z < 0, z*.84, z - .20*np.maximum(0, z-.046))
        moved = n
    else:
        moved = 0
        if part.startswith('Hand'):
            # Transfer the donor thumb to the new knuckles before fitting
            # the bones. Preserve the thickness around its centre line.
            side = 1 if part == 'HandL' else -1
            forward = np.array([0,-.76,.65]) / np.hypot(.76,.65)
            back = np.array([0,.65,.76]) / np.hypot(.76,.65)
            f = (pos - [side*.31,-.2294,.155]) @ forward
            x = pos[:,0]*side - .31
            # The thumb separates from the index metacarpal at a diagonal.
            # Keep the index fixed while blending the thumb base into the wrist.
            thumb = np.clip((-x-.020)/.014,0,1) * np.clip((-x-.54*f-.002)/.007,0,1)
            old = np.array([[.032,-.02,0], [.078,-.066,.012], [.092,-.083,.020]])
            shift = np.array(THUMB[:3]) - old
            delta = np.column_stack([np.interp(f, old[:,0], d) for d in shift.T])
            axes = np.stack((forward, [side,0,0], back))
            pos += thumb[:,None] * (delta @ axes)
            moved = int(np.count_nonzero(thumb))
        gap = .002
        for i, p in enumerate(pos):
            q, normal, _, d = outer.find_nearest(p)
            within = inside(tree,p)
            if within and d > gap:
                continue
            pos[i] = q + (V(p)-q).normalized() * (gap if within else -gap)
            moved += 1
    if moved:
        print('fit', name, moved)
        write(name, part, kind, pos, normals(pos, idx.reshape(-1,3)), np.zeros((n,2)), col, idx)


# Per-vertex deltas live after the meshes, separate from the rest pose used for physics.
morph = dict(at=len(blob), names=list(keys), mesh='face_skin')
for delta, normals in targets.values():
    for change, unit in [(delta, .035), (normals, 2)]:
        assert np.abs(change).max() <= unit
        blob.extend(np.rint(change*32767/unit).astype('<i2').tobytes())
(ASSETS / 'amethyst.bin').write_bytes(blob)
(ASSETS / 'amethyst.json').write_text(json.dumps(dict(scale=original['scale'], meshes=meta, morph=morph, thumb=THUMB[:2]),indent=1)+'\n')
