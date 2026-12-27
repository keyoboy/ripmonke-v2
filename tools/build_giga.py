"""Turns source/GigaChad.blend into assets/giga.json + giga.bin + giga.webp.   Run: python -I tools/build_giga.py (needs bpy, numpy, pillow).

Gigamonk comes apart exactly like the ape: the same parts, flaps, bones and organs under the same names. Its skin is the file's own, 85 % as
big, so that head, neck and hands sit where the ape has them. Its shoulders are wider and have their own place, see GIGA in js/ape.js.
The bones and organs are the finished ones of the ape (assets/ape.bin), bent to fill this body. The meat between them and the skin is new.
Blender space here: front = -Y, up = Z. Output is three.js space (front +Z, up Y), packed small, see unpack() in js/models.js."""
import bpy, bmesh, io, json, math, os, random, sys, numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S, K = .62, .85
random.seed(11); bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'source', 'GigaChad.blend'), use_scripts=False)
src = bpy.data.objects['EmberPixel']; scene = bpy.context.scene; V = lambda *a: Vector(a)

# ---------------------------------------------------------------- where the joints are. Shoulder and elbow: GIGA in js/ape.js, the rest as in the ape
SH, EL, WR = V(.3145, .0085, .4505), V(.60, .10, .05), V(.5, -.25, -.37)
APE = {'UpperArm': (V(.25, 0, .49), V(.55, .15, .11)), 'Forearm': (V(.55, .15, .11), V(.5, -.25, -.37))}
OURS = {'UpperArm': (SH, EL), 'Forearm': (EL, WR)}
bones = src.parent.data.bones; HAND = .88   # how big its hands are next to the file, a little more than the body: they have to fit the forearms, which are a little longer
mirror = lambda p, k: V(p.x * k, p.y, p.z)

def segment(a0, a1, b0, b1, wide):
    """Takes the stretch a0-a1 to b0-b1, and everything around it `wide` times as far out."""
    d, e = a1 - a0, b1 - b0; q = d.rotation_difference(e).to_matrix(); u = d.normalized(); s = e.length / d.length
    def f(p): r = p - a0; along = u * r.dot(u); return b0 + q @ (along * s + (r - along) * wide)
    return f

def place(group):
    """File -> the game's rest pose, for one bone of the rig."""
    base, side = (group.split('.') + [''])[:2]; k = -1 if side == 'R' else 1
    if not side: return lambda p: p * K
    if base in OURS:
        a, b = OURS[base]; s = (b - a).length / (bones[group].tail_local - bones[group].head_local).length
        return segment(bones[group].head_local, bones[group].tail_local, mirror(a, k), mirror(b, k), s)
    w = bones['Hand.' + side].head_local; q = (bones['Hand.' + side].tail_local - w).rotation_difference(V(0, -.65, -.76)).to_matrix(); return lambda p: mirror(WR, k) + q @ (p - w) * HAND
part_of = lambda g: g.replace('.', '') if g.split('.')[0] in ('Body', 'Head', 'UpperArm', 'Forearm') else 'Hand' + g[-1]
FINGER = {'Thumb': 1, 'Index': 4, 'IndexTip': 5, 'Middle': 7, 'MiddleTip': 8}   # see js/fingers.js. Where these bend: GIGA in there

# ---------------------------------------------------------------- skin
me = src.data; me.calc_loop_triangles(); key = me.shape_keys.key_blocks['GigaChad'].data; group = [src.vertex_groups[max(v.groups, key=lambda g: g.weight).group].name for v in me.vertices]
moves = {g: place(g) for g in set(group)}; P0 = [moves[g](key[i].co) for i, g in enumerate(group)]; uvs = me.uv_layers.active.data

def shape(part):
    """One part of the body as its own object, with the file's picture coordinates and finger numbers."""
    bm = bmesh.new(); uv, code = bm.loops.layers.uv.new('uv'), bm.verts.layers.int.new('code'); at = {}
    for p in me.polygons:
        if part_of(group[p.vertices[0]]) != part: continue
        for v in p.vertices:
            if v not in at: at[v] = bm.verts.new(P0[v]); at[v][code] = FINGER.get(group[v].split('.')[0], 0)
        f = bm.faces.new([at[v] for v in p.vertices]); f.smooth = p.use_smooth
        for l, i in zip(f.loops, p.loop_indices): l[uv].uv = uvs[i].uv
    bm.normal_update(); return bm

def to_object(bm, name): m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o = bpy.data.objects.new(name, m); scene.collection.objects.link(o); return o
def settled(o): m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = m; return o
def lighter(o, share):
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = share; m.use_collapse_triangulate = True; return settled(o)

def welded(o):
    """Loose pieces that run into each other become one skin, without the walls between them."""
    b = bmesh.new(); b.from_mesh(o.data); b.verts.index_update(); left, L = set(b.verts), []
    while left:
        q = [left.pop()]; piece = set(q)
        while q:
            for e in q.pop().link_edges:
                for v in e.verts:
                    if v not in piece: piece.add(v); left.discard(v); q.append(v)
        c = b.copy(); c.verts.ensure_lookup_table(); keep = {v.index for v in piece}; bmesh.ops.delete(c, geom=[v for v in c.verts if v.index not in keep], context='VERTS'); L.append(to_object(c, 'piece'))
    b.free()
    for x in L[1:]: m = L[0].modifiers.new('u', 'BOOLEAN'); m.operation = 'UNION'; m.solver = 'EXACT'; m.object = x; settled(L[0])
    return L[0]

class Surface:
    """The untouched skin of a part: how it is shaded, and how deep below it something lies."""
    def __init__(self, bm):
        m = bpy.data.meshes.new('s'); bm.to_mesh(m); m.calc_loop_triangles(); self.v = [x.co.copy() for x in m.vertices]; n = [c.vector.copy() for c in m.corner_normals]
        self.t = [t.vertices[:] for t in m.loop_triangles]; self.n = [[n[l] for l in t.loops] for t in m.loop_triangles]; self.tree = BVHTree.FromPolygons(self.v, self.t)
        self.flat = [(self.v[b] - self.v[a]).cross(self.v[c] - self.v[a]).normalized() for a, b, c in self.t]
    def normal(self, p):
        q, _, i, _ = self.tree.find_nearest(p); a, b, c = (self.v[k] for k in self.t[i]); u, w, r = b - a, c - a, q - a; d = u.dot(u) * w.dot(w) - u.dot(w) ** 2 or 1e-12
        s, t = (w.dot(w) * r.dot(u) - u.dot(w) * r.dot(w)) / d, (u.dot(u) * r.dot(w) - u.dot(w) * r.dot(u)) / d; n = self.n[i][0] * (1 - s - t) + self.n[i][1] * s + self.n[i][2] * t; return n.normalized() if n.length > 1e-6 else self.flat[i]
    def inside(self, p):
        """Does the skin wrap around this point? Counts how often a line out of it goes through."""
        n = 0
        for d in (V(.31, .87, .38), V(-.62, .21, .75), V(.1, -.5, -.86)):
            k, q, d = 0, p.copy(), d.normalized()
            while True:
                hit = self.tree.ray_cast(q, d)
                if hit[2] is None: break
                k += 1 if self.flat[hit[2]].dot(d) > 0 else -1; q = hit[0] + d * 1e-5
            n += k > 0
        return n > 1
    def depth(self, p): q, _, i, d = self.tree.find_nearest(p); return (d if self.inside(p) else -d), q
SKIN = {}

OUT = []   # name, part, kind, mesh, colour (None: skin)
def save(name, part, kind, o, colour=None): OUT.append((name, part, kind, o.data, colour))

def edges_of(pts):
    """The sides of a convex outline [(x, z), ...]: a point on each and the direction that leads inside."""
    mid = V(sum(p[0] for p in pts) / len(pts), 0, sum(p[1] for p in pts) / len(pts))
    for a, b in zip(pts, pts[1:] + pts[:1]): n = V(b[1] - a[1], 0, a[0] - b[0]).normalized(); c = V(a[0], 0, a[1]); yield c, n if n.dot(mid - c) > 0 else -n
def carve(bm, shapes, back):
    """Cuts what lies in front of `back` within any of the convex outlines out of bm. Returns the rest and the piece."""
    took = bm.faces.layers.int.new('took'); front = lambda f: f.calc_center_median().y < back; bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=V(0, back, 0), plane_no=V(0, 1, 0), dist=1e-5)
    for pts in shapes:
        inside = lambda f, sides: all((f.calc_center_median() - c).dot(n) > -1e-6 for c, n in sides); done = []
        for c, n in edges_of(pts):
            live = [f for f in bm.faces if not f[took] and front(f) and inside(f, done)]; done.append((c, n))
            bmesh.ops.bisect_plane(bm, geom=list({e for f in live for e in (*f.verts, *f.edges)}) + live, plane_co=c, plane_no=n, dist=1e-5)
        for f in bm.faces:
            if not f[took] and front(f) and inside(f, done): f[took] = 1
    a = bm.copy(); layer = a.faces.layers.int['took']; bmesh.ops.delete(a, geom=[f for f in a.faces if f[layer]], context='FACES'); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not f[took]], context='FACES'); return a, bm

def lining(o, deep):
    """The raw side of an opened piece: every point of the skin moved to deep(p), closed with torn meat along the edges."""
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts[:], dist=1e-5); bmesh.ops.triangulate(b, faces=b.faces[:]); bmesh.ops.subdivide_edges(b, edges=[e for e in b.edges if e.calc_length() > .06], cuts=1); bmesh.ops.triangulate(b, faces=b.faces[:])
    rim = [e for e in b.edges if e.is_boundary]; out = {v: v.co.copy() for e in rim for v in e.verts}
    for v in b.verts: v.co = deep(v.co)
    for f in b.faces: f.normal_flip()
    mids = {v: b.verts.new(p.lerp(v.co, .45) + V(noise.noise(p * 31), noise.noise(p * 27 + V(5, 0, 0)), noise.noise(p * 35 + V(0, 9, 0))) * min(.012, (p - v.co).length * .25)) for v, p in out.items()}; outs = {v: b.verts.new(p) for v, p in out.items()}
    for e in rim:
        l = e.link_loops[0] if e.link_loops else None
        if not l: continue
        v, w = l.vert, l.link_loop_next.vert
        for A, B in ((None, mids), (mids, outs)): b.faces.new((w if A is None else A[w], v if A is None else A[v], B[v], B[w]))
    for f in b.faces: f.smooth = True
    b.normal_update(); return to_object(b, 'lining')

# ---------------------------------------------------------------- the hollow of the chest, and the way from the ape's inside to ours
def curve(*pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]; return lambda z: float(np.interp(z, xs, ys))
HOLE_X, HOLE_F, HOLE_B = curve((-.05, .12), (.05, .155), (.15, .172), (.25, .212), (.35, .262), (.45, .270), (.53, .205), (.60, .12), (.66, .09)), curve((-.05, .09), (.05, .150), (.15, .165), (.25, .185), (.35, .212), (.45, .195), (.53, .125), (.60, .085), (.66, .07)), curve((-.05, .09), (.05, .140), (.15, .160), (.25, .192), (.35, .224), (.45, .210), (.53, .150), (.60, .105), (.66, .085))
def hollow(p, least=.020):
    """Where the wall of the chest is behind this point of the skin."""
    x, y = p.x, p.y - .01; r = math.hypot(x, y); u, w = (x / r, y / r) if r > 1e-6 else (0, 1); z = max(-.040, min(.655, p.z)); far = 1 / math.sqrt((u / HOLE_X(z)) ** 2 + (w / (HOLE_F(z) if w < 0 else HOLE_B(z))) ** 2)
    far = min(far, max(.01, r - least)) * (1 + .035 * noise.noise(p * 23)); return V(u * far, .01 + w * far, z)
UPZ = curve((0, -.040), (.05, .015), (.20, .175), (.32, .315), (.50, .497), (.61, .612)); WIDE = curve((-.05, .74), (.05, .80), (.15, .84), (.25, 1.02), (.35, 1.24), (.45, 1.27), (.50, 1.16), (.56, 1.03), (.62, .9)); FORE = curve((-.05, .9), (.05, 1.04), (.15, 1.14), (.25, 1.22), (.35, 1.36), (.45, 1.36), (.52, 1.02), (.62, .9)); AFT = curve((-.05, .80), (.05, .84), (.15, .90), (.25, 1.05), (.35, 1.20), (.45, 1.16), (.52, .96), (.62, .8))
def body(p): z = UPZ(p.z) if p.z > 0 else p.z - .040; return V(p.x * WIDE(z), p.y * (FORE(z) if p.y < 0 else AFT(z)), z)
def head(p):
    front = max(0, min(1, (-p.y - .02) / .08)); eye = math.exp(-((p.z - .806) / .042) ** 2) * front; low = max(0, min(1, (.765 - p.z) / .055))
    return V(p.x * (.95 + .25 * eye + .24 * low), p.y * (1 + .14 * low * front) - .013, .5865 + (p.z - .572) * .942 + .015 * eye)
def limb(name, side, wide): k = -1 if side == 'R' else 1; a, b = APE[name], OURS[name]; return segment(*(mirror(p, k) for p in (*a, *b)), wide)

meta = json.load(open(os.path.join(ROOT, 'assets', 'ape.json')))['meshes']; blob = open(os.path.join(ROOT, 'assets', 'ape.bin'), 'rb').read(); ape = {}
for m in meta:
    o, n = m['at'], m['verts']; pos = np.frombuffer(blob, '<f4', n * 3, o).reshape(-1, 3) / S; ape[m['name']] = dict(m, pos=[V(x, -z, y) for x, y, z in pos.tolist()], col=np.frombuffer(blob, 'u1', n * 4, o + n * 32).reshape(-1, 4)[:, :3], idx=np.frombuffer(blob, '<u4', m['tris'] * 3, o + n * 36).reshape(-1, 3))
def borrow(name, f, gap):
    """One of the ape's bones or organs, bent by f and kept at least `gap` under our skin."""
    m = ape[name]; pts = [f(p) for p in m['pos']]; skin = SKIN[m['part']]; pushed = 0
    for i, p in enumerate(pts):
        d, q = skin.depth(p)
        if d < gap and not (m['part'] == 'Head' and name == 'neck'): w = (q - p) if d > 0 else (p - q); pts[i] = q - w.normalized() * gap if w.length > 1e-9 else p; pushed += 1
    o = bpy.data.meshes.new(name); o.from_pydata(pts, [], m['idx'].tolist()); o.update(); OUT.append((name, m['part'], m['kind'], o, m['col']))
    if pushed: print(f'  {name}: {pushed} of {len(pts)} points moved back under the skin')

# ---------------------------------------------------------------- new meat and bones, made like the ape's
def tube(pts, radii, seg=8):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = max(1, seg // 4); cu.use_fill_caps = True; cu.resolution_u = 4; sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
    for p, q, r in zip(sp.points, pts, radii): p.co = (*q, 1); p.radius = r
    o = bpy.data.objects.new('t', cu); scene.collection.objects.link(o); m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return m
def ball(c, r, seg=8): b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=seg, v_segments=seg // 2 + 2, radius=r); bmesh.ops.translate(b, verts=b.verts[:], vec=c); m = bpy.data.meshes.new('b'); b.to_mesh(m); b.free(); return m
def join(L):
    b = bmesh.new()
    for m in L: b.from_mesh(m)
    return to_object(b, 'joined')
def tint(a, b, freq, veins=None):
    def f(p, n):
        t = max(0, min(1, .5 + .9 * noise.noise(p * freq))); c = [x + (y - x) * t for x, y in zip(a, b)]
        if veins: k = max(0, 1 - abs(noise.noise(p * freq * .8 + V(9, 9, 9))) * 7); c = [x + (y - x) * k * .8 for x, y in zip(c, veins)]
        return [x * (.82 + .18 * n.z) for x in c]
    return f
BONE, MUSCLE, FLESH = tint((.93, .86, .70), (.78, .66, .48), 22), tint((.62, .07, .06), (.40, .02, .03), 45, (.80, .32, .26)), tint((.60, .06, .06), (.36, .02, .03), 26, (.78, .28, .24))
def tucked(o, part, gap):
    skin = SKIN[part]
    for v in o.data.vertices:
        d, q = skin.depth(v.co)
        if d < gap: w = (q - v.co) if d > 0 else (v.co - q); v.co = q - w.normalized() * gap if w.length > 1e-9 else v.co
    return o

# ---------------------------------------------------------------- build
for part, share in (('Body', .50), ('Head', 1), ('UpperArmL', .62), ('UpperArmR', .62), ('ForearmL', .75), ('ForearmR', .75), ('HandL', 1), ('HandR', 1)):
    o = to_object(shape(part), part); o = o if part[:4] == 'Hand' else welded(o); bm = bmesh.new(); bm.from_mesh(o.data); SKIN[part] = Surface(bm); bm.free(); o = lighter(o, share) if share < 1 else o   # a hand stays in pieces, so that its fingers can bend
    if part not in ('Body', 'Head'): save(part + '_skin', part, 'skin', o); continue
    bm = bmesh.new(); bm.from_mesh(o.data)
    if part == 'Body': # the grey plate: chest above, belly below
        shell, flap = carve(bm, [[(-.28, .552), (.28, .552), (.335, .480), (.340, .400), (.285, .325), (.156, .268), (-.156, .268), (-.285, .325), (-.340, .400), (-.335, .480)], [(-.156, .268), (.156, .268), (.139, .170), (.122, .015), (.085, -.018), (-.085, -.018), (-.122, .015), (-.139, .170)]], -.06)
        names, deep = ('torso', 'chest'), lambda p: hollow(p)
    else:              # the painted face
        shell, flap = carve(bm, [[(-.112, .925), (.112, .925), (.200, .860), (.200, .672), (.050, .598), (-.050, .598), (-.200, .672), (-.200, .860)]], -.098)
        names, deep = ('head', 'face'), lambda p: p - SKIN['Head'].normal(p) * .014 * (1 + .4 * noise.noise(p * 40))
    shell, flap = to_object(shell, names[0]), to_object(flap, names[1])
    for o, a, b in ((shell, 'inner', names[0] + '_inner'), (flap, 'flap_inner', names[1] + '_inner')): save(b, part, a, lighter(lining(o, deep), .34 if part == 'Body' else .7), FLESH)
    save(names[0] + '_skin', part, 'skin', shell); save(names[1] + '_skin', part, 'flap', flap)

for n, m in ape.items():
    if m['fur'] or m['kind'] in ('inner', 'flap_inner') or n.startswith('handbones'): continue
    side = n[-1]; f, gap = (body, .016) if m['part'] == 'Body' else (head, .0085) if m['part'] == 'Head' else (limb('UpperArm', side, 1.22 if n[0] == 'h' else 1.75), .014) if m['part'][0] == 'U' else (limb('Forearm', side, 1.12 if n[0] == 'u' else 1.32), .012)
    if n != 'pack': borrow(n, f, gap)

# meat on the sides of the hollow, so that it never looks empty: lats and the serratus, one strip under each rib
L = []
for s in (-1, 1):
    for i in range(5): z = .455 - i * .052; w = HOLE_X(z); L.append(tube([V(s * w * .55, .155, z + .035), V(s * w * .98, .075, z + .015), V(s * w * 1.0, -.045, z - .012), V(s * w * .80, -.125, z - .035)], [.020, .034, .030, .008], 8))
    L.append(tube([V(s * .10, .185, .50), V(s * .19, .170, .40), V(s * .165, .150, .25), V(s * .10, .125, .10)], [.020, .045, .038, .014], 8)); L.append(tube([V(s * .05, .10, .585), V(s * .15, .075, .535), V(s * .235, .02, .475)], [.026, .040, .028], 8))
save('pack', 'Body', 'frame', tucked(join(L), 'Body', .016), MUSCLE)
for s, S_ in ((1, 'L'), (-1, 'R')):
    q = lambda x, y, z: V(x * s, y, z); sh, el = mirror(SH, s), mirror(EL, s); d = (el - sh).normalized(); L = []
    for k in range(5): a = -1.9 + k * .95; o = (q(1, 0, 0) - d * d.dot(q(1, 0, 0))).normalized(); o = Matrix.Rotation(a * s, 3, d) @ o; L.append(tube([sh + d * .035 + o * .100, sh + d * .10 + o * .122, sh + d * .20 + o * .100, sh + d * .30 + o * .045], [.030, .046, .040, .010], 8))   # the three heads of the shoulder
    save('deltoid' + S_, 'UpperArm' + S_, 'frame', tucked(join(L), 'UpperArm' + S_, .014), MUSCLE)
    # the hand's bones follow the file's own finger joints
    J = lambda b, end=False: moves['Hand.' + S_](bones[b + '.' + S_].tail_local if end else bones[b + '.' + S_].head_local); w = mirror(WR, s); f = V(0, -.65, -.76); L = [ball(w + q(-.013 + .013 * i, 0, 0) + f * .012, .0145) for i in range(3)]
    for chain in ((J('Index'), J('IndexTip'), J('IndexTip', True)), (J('Middle'), J('MiddleTip'), J('MiddleTip', True)), (J('Thumb'), J('Thumb').lerp(J('Thumb', True), .55), J('Thumb', True))):
        pts = [w.lerp(chain[0], .22), *chain[:-1], chain[-2].lerp(chain[-1], .86)]
        for a, b in zip(pts, pts[1:]): g = (b - a) * .06; L.append(tube([a + g, (a + b) / 2, b - g], [.0112, .0078, .0104], 6))
    save('handbones' + S_, 'Hand' + S_, 'item', tucked(join(L), 'Hand' + S_, .0045), BONE)

# ---------------------------------------------------------------- export: whole numbers only, 0-65535 across the box a mesh fits in
out, info, total = io.BytesIO(), [], [0, 0]; three = lambda v: (v.x * S, v.z * S, -v.y * S)
for name, part, kind, m, colour in OUT:
    m.calc_loop_triangles(); fur = colour is None; skin = SKIN[part]; uv = m.uv_layers.active.data if fur else None; code = m.attributes['code'].data if fur and part[:4] == 'Hand' else None; vn = [n.vector.copy() for n in m.vertex_normals]
    pos, nor, tex, col, idx, seen = [], [], [], [], [], {}
    for t in m.loop_triangles:
        c = sum((m.vertices[v].co for v in t.vertices), V(0, 0, 0)) / 3
        if t.area < 1e-10: continue
        for l, v in zip(t.loops, t.vertices):
            p = m.vertices[v].co; n = skin.normal(p.lerp(c, .04)) if fur else vn[v]; u = tuple(uv[l].uv) if fur else (0, 0); k = (v, *(round(x, 4) for x in u), *(round(x, 1) for x in n)) if fur else v
            if k not in seen:
                seen[k] = len(seen); pos.append(three(p)); nor.append((n.x, n.z, -n.y)); tex.append(u); col.append((code[v].value if code else 0, 0, 0) if fur else [int(max(0, min(1, x)) * 255) for x in colour(p, n)] if callable(colour) else colour[v])
            idx.append(seen[k])
    a = np.array(pos); lo, size = a.min(0), np.maximum(np.ptp(a, axis=0), 1e-6); n = len(a); assert n < 65536, name
    e = dict(name=name, part=part, kind=kind, fur=fur, verts=n, tris=len(idx) // 3, at=out.tell(), lo=lo.round(6).tolist(), size=size.round(6).tolist())
    out.write(np.round((a - e['lo']) / e['size'] * 65535).clip(0, 65535).astype('<u2').tobytes()); out.write(np.round(np.array(tex) * 65535).clip(0, 65535).astype('<u2').tobytes() if fur else b''); out.write(np.array(idx, '<u2').tobytes())
    out.write(np.round(np.array(nor) * 127).astype('i1').tobytes()); out.write(np.array(col, 'u1').tobytes()); out.write(b'\0' * (out.tell() % 2)); info.append(e); total[0] += e['tris'] * fur; total[1] += e['tris'] * (not fur)
    print(f"{name:14} {part:10} {kind:10} {n:5} points {e['tris']:5} triangles", 'x', (a[:, 0].min() / S).round(3), (a[:, 0].max() / S).round(3), 'up', (a[:, 1].min() / S).round(3), (a[:, 1].max() / S).round(3), 'front', (a[:, 2].min() / S).round(3), (a[:, 2].max() / S).round(3))
open(os.path.join(ROOT, 'assets', 'giga.bin'), 'wb').write(out.getvalue()); json.dump({'meshes': info}, open(os.path.join(ROOT, 'assets', 'giga.json'), 'w'), separators=(',', ':'))
Image.open(io.BytesIO(bpy.data.images[0].packed_file.data)).convert('RGB').save(os.path.join(ROOT, 'assets', 'giga.webp'), quality=90, method=6); print('triangles: skin', total[0], 'inside', total[1], 'bytes', out.tell())
