"""Turns source/EmberPixel-Purple.blend into assets/ape.json + ape.bin + ape.png.

Splits the ape into rigid parts, cuts a chest and face flap, and models the
skeleton and organs to fit inside. Run:  python tools/build_assets.py [preview_dir]
Blender space here: front = -Y, up = Z. Output is three.js space (front +Z, up Y).
"""
import bpy, bmesh, json, math, os, random, struct, sys
from mathutils import Vector, Matrix, noise

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCALE = 0.62
random.seed(7)
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'source/EmberPixel-Purple.blend'), use_scripts=False)
src = bpy.data.objects['EmberPixel']
scene = bpy.context.scene
OUT = []  # (name, part, kind, object, colour function or None)


def evaluated(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
    return me


def link(me, name):
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def apply_mods(o):
    me = evaluated(o)
    o.modifiers.clear()
    o.data = me
    return o


def decimate(o, tris):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris:
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n
        apply_mods(o)
    return o


def remesh(o, size, smooth=4):
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = size
    if smooth:
        s = o.modifiers.new('s', 'SMOOTH'); s.iterations = smooth; s.factor = .5
    return apply_mods(o)


def ball(c, r, rot=None, seg=20):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2 + 2, radius=1)
    r = r if hasattr(r, '__len__') else (r, r, r)
    M = Matrix.Translation(c) @ (rot.to_matrix().to_4x4() if rot else Matrix()) @ Matrix.Diagonal((*r, 1))
    bm.transform(M)
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free()
    return link(me, 'ball')


def tube(pts, radii, seg=8, closed=False):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = 1; cu.bevel_resolution = max(1, seg // 4); cu.use_fill_caps = True; cu.resolution_u = 4
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1)
    sp.use_endpoint_u = True; sp.order_u = 3; sp.use_cyclic_u = closed
    for i, (p, q) in enumerate(zip(sp.points, pts)):
        p.co = (*q, 1); p.radius = radii[i] if hasattr(radii, '__len__') else radii
    o = bpy.data.objects.new('t', cu); scene.collection.objects.link(o)
    me = evaluated(o); bpy.data.objects.remove(o)
    return link(me, 'tube')


def join(objs):
    bm = bmesh.new()
    for o in objs:
        me = o.data.copy(); me.transform(o.matrix_world); bm.from_mesh(me)
    me = bpy.data.meshes.new('j'); bm.to_mesh(me); bm.free()
    for o in objs:
        bpy.data.objects.remove(o)
    return link(me, 'joined')


def cut(o, cutter):
    m = o.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = cutter; m.solver = 'EXACT'
    apply_mods(o); bpy.data.objects.remove(cutter)
    return o


def lumps(o, amp, freq, seed=0):
    for v, n in zip(o.data.vertices, [n.vector.copy() for n in o.data.vertex_normals]):
        v.co += n * amp * noise.noise(v.co * freq + Vector((seed, 3.1, 1.7)))
    return o


def tint(a, b, freq=30, veins=None):
    """Colour function: noise blend a->b, with optional vein colour."""
    def f(p, n):
        t = max(0, min(1, .5 + .9 * noise.noise(p * freq)))
        c = [x + (y - x) * t for x, y in zip(a, b)]
        if veins:
            k = max(0, 1 - abs(noise.noise(p * freq * .8 + Vector((9, 9, 9)))) * 7)
            c = [x + (y - x) * k * .8 for x, y in zip(c, veins)]
        shade = .82 + .18 * n.z
        return [x * shade for x in c]
    return f


BONE = tint((.93, .86, .70), (.78, .66, .48), 22)
MUSCLE = tint((.62, .07, .06), (.40, .02, .03), 45, (.80, .32, .26))
FLESH = tint((.60, .06, .06), (.36, .02, .03), 26, (.78, .28, .24))


def add(o, part, kind, name, colour, tris=None):
    if tris: decimate(o, tris)
    for p in o.data.polygons: p.use_smooth = True
    OUT.append((name, part, kind, o, colour))


# ---------------------------------------------------------------- skin
skin = link(evaluated(src), 'skin')
for g in src.vertex_groups: pass
names = [g.name for g in src.vertex_groups]


def part_of(vg):
    side = vg[-1] if vg[-2:] in ('.L', '.R') else ''
    base = vg.split('.')[0]
    if base in ('Hand', 'Index', 'IndexTip', 'Middle', 'MiddleTip', 'Thumb'): base = 'Hand'
    return base + side


bm = bmesh.new(); bm.from_mesh(src.data)
key = src.data.shape_keys.key_blocks['Athletic build'].data
bm.verts.ensure_lookup_table()
dl = bm.verts.layers.deform.active
for v in bm.verts: v.co = key[v.index].co
owner = {v.index: part_of(names[max(v[dl].items(), key=lambda t: t[1])[0]]) for v in bm.verts}


def sub(part):
    b = bm.copy(); b.verts.ensure_lookup_table()
    bmesh.ops.delete(b, geom=[v for v in b.verts if owner[v.index] != part], context='VERTS')
    return b


def smooth_mesh(b, name):
    me = bpy.data.meshes.new(name); b.to_mesh(me); b.free()
    for p in me.polygons: p.use_smooth = True
    return link(me, name)


def flap_split(b, box, front_y):
    """Cut a rectangular front window (x0,x1,z0,z1) out of b. Returns shell, flap."""
    x0, x1, z0, z1 = box
    for co, no in (((x0, 0, 0), (1, 0, 0)), ((x1, 0, 0), (1, 0, 0)), ((0, 0, z0), (0, 0, 1)), ((0, 0, z1), (0, 0, 1))):
        bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=co, plane_no=no)
    inside = lambda f: (lambda c: x0 < c.x < x1 and z0 < c.z < z1 and c.y < front_y)(f.calc_center_median())
    a = b.copy()
    bmesh.ops.delete(a, geom=[f for f in a.faces if inside(f)], context='FACES')
    bmesh.ops.delete(b, geom=[f for f in b.faces if not inside(f)], context='FACES')
    return a, b


def inner_wall(o, part, kind, name, thick):
    """Fleshy inside wall and torn rim for an opened shell or flap."""
    c = link(o.data.copy(), name)
    b = bmesh.new(); b.from_mesh(c.data)
    b.normal_update()
    bmesh.ops.subdivide_edges(b, edges=[e for e in b.edges if e.calc_length() > .05], cuts=1, use_grid_fill=True)
    b.normal_update()
    normals = {v: v.normal.copy() for v in b.verts}
    rim = [e for e in b.edges if e.is_boundary]
    moved = {v: v.co - n * thick * (1 + .5 * noise.noise(v.co * 40)) for v, n in normals.items()}
    rimv = []
    outer = {}
    for e in rim:
        for v in e.verts:
            if v not in outer: outer[v] = b.verts.new(v.co)
        rimv.append(e)
    for v, co in moved.items(): v.co = co
    for f in b.faces: f.normal_flip()
    for e in rimv:
        v, w = e.verts
        b.faces.new((v, w, outer[w], outer[v]))
    b.normal_update()
    b.to_mesh(c.data); b.free()
    add(c, part, kind, name, FLESH)


for part in ('UpperArmL', 'UpperArmR', 'ForearmL', 'ForearmR', 'HandL', 'HandR'):
    OUT.append((part + '_skin', part, 'skin', smooth_mesh(sub(part), part), None))

# torso: the grey belly plate is its own island and comes off with the chest
torso = sub('Body')
seen = set(); islands = []
for v in torso.verts:
    if v in seen: continue
    st = [v]; seen.add(v); isl = []
    while st:
        a = st.pop(); isl.append(a)
        for e in a.link_edges:
            w = e.other_vert(a)
            if w not in seen: seen.add(w); st.append(w)
    islands.append(isl)
plate_v = min(islands, key=lambda i: max(v.co.y for v in i))
plate = torso.copy(); idx = {v.index for v in plate_v}; plate.verts.ensure_lookup_table()
bmesh.ops.delete(plate, geom=[v for v in plate.verts if v.index not in idx], context='VERTS')
bmesh.ops.delete(torso, geom=plate_v, context='VERTS')
shell, flap = flap_split(torso, (-.155, .155, .085, .50), -.02)
shell = smooth_mesh(shell, 'torso'); flap = smooth_mesh(flap, 'chest'); plate = smooth_mesh(plate, 'plate')
inner_wall(shell, 'Body', 'inner', 'torso_inner', .016)
inner_wall(flap, 'Body', 'flap_inner', 'chest_inner', .016)
OUT.append(('torso_skin', 'Body', 'skin', shell, None))
OUT.append(('chest_skin', 'Body', 'flap', join([flap, plate]), None))

head = sub('Head')
hs, hf = flap_split(head, (-.135, .135, .625, .925), -.06)
hs = smooth_mesh(hs, 'head'); hf = smooth_mesh(hf, 'face')
inner_wall(hs, 'Head', 'inner', 'head_inner', .012)
inner_wall(hf, 'Head', 'flap_inner', 'face_inner', .012)
OUT.append(('head_skin', 'Head', 'skin', hs, None))
OUT.append(('face_skin', 'Head', 'flap', hf, None))

# ---------------------------------------------------------------- torso insides
def vertebra(c, s=1.0, d=Vector((0, 1, 0))):
    b = ball(c, (.026 * s, .022 * s, .017 * s), seg=10)
    sp = tube([c + d * .012, c + d * .045 * s + Vector((0, 0, -.012))], [.009, .004], 4)
    tr = tube([c + Vector((-.045 * s, .012, 0)), c + Vector((0, .008, 0)), c + Vector((.045 * s, .012, 0))], [.005, .009, .005], 4)
    return [b, sp, tr]


RX, RY = .172, .122
def rib_pt(a, z, drop, k):
    # a: 0 at the spine, 1 at the sternum, going round one side
    t = a * math.pi
    return Vector((math.sin(t) * RX * k, math.cos(t) * RY * k + .005, z - drop * math.sin(a * math.pi * .5) ** 1.5))


front, back = [], []
for i in range(7):
    z = .525 - i * .042
    k = [.70, .88, .97, 1, 1, .97, .91][i]
    drop = .035 + i * .007
    for s in (-1, 1):
        flip = lambda p: Vector((p.x * s, p.y, p.z))
        r = .0088
        back.append(tube([flip(rib_pt(a, z, drop, k)) for a in (.03, .12, .24, .36, .47, .55)], [r * .9, r, r, r, r, r * .85], 6))
        end = .97 if i < 5 else .82
        front.append(tube([flip(rib_pt(a, z, drop, k)) for a in (.55, .64, .74, .84, end)], [r * .85, r, r, r, r * .9], 6))
stern = []
for z, w in ((.50, .026), (.455, .019), (.41, .018), (.365, .020), (.325, .014)):
    stern.append(ball(Vector((0, -.112 - (.02 if z < .49 else 0) * .4, z)), (w, .009, .026), seg=10))
front += stern
spine = []
for i in range(13):
    z = .06 + i * .043
    spine += vertebra(Vector((0, .118 + .012 * math.sin(i * .5) - .045 * max(0, (i - 8) / 4) ** 1.5, z)))
pelvis = [tube([Vector((s * .02, .12, .075)), Vector((s * .10, .09, .10)), Vector((s * .15, .01, .085)), Vector((s * .09, -.06, .045)), Vector((s * .01, -.08, .035))],
               [.022, .026, .020, .015, .013], 8) for s in (-1, 1)]
clav = []
for s in (-1, 1):
    clav.append(tube([Vector((s * .015, -.105, .525)), Vector((s * .09, -.10, .545)), Vector((s * .16, -.05, .54)), Vector((s * .21, -.01, .52))], [.011, .008, .009, .011], 6))
    bl = ball(Vector((s * .12, .128, .43)), (.055, .008, .078), seg=12); clav.append(bl)
add(remesh(join(front), .0052, 2), 'Body', 'item', 'ribs', BONE, 3000)
cord = tube([Vector((0, .112, .03)), Vector((0, .125, .25)), Vector((0, .11, .45)), Vector((0, .072, .60))], [.006, .010, .011, .011], 6)
add(join(spine + [cord]), 'Body', 'frame', 'spine', BONE, 2600)
add(join(back + pelvis + clav), 'Body', 'frame', 'cage', BONE, 3400)


def lung(s):
    a = ball(Vector((s * .083, .012, .40)), (.062, .078, .115))
    b = ball(Vector((s * .07, -.005, .34)), (.055, .075, .06))
    o = remesh(join([a, b]), .008, 6)
    for f in (.36, .43):  # lobes
        for v in o.data.vertices:
            v.co += (Vector((s * .083, .012, v.co.z)) - v.co) * .16 * math.exp(-((v.co.z - f + v.co.y * .5) / .007) ** 2)
    return lumps(o, .006, 45, s)


LUNG = tint((.80, .42, .40), (.62, .24, .26), 40, (.50, .13, .17))
add(lung(1), 'Body', 'item', 'lungL', LUNG, 700)
add(lung(-1), 'Body', 'item', 'lungR', LUNG, 700)
h = [ball(Vector((.022, -.048, .372)), (.040, .036, .050), Vector((.3, -.5, 0)).to_track_quat('Z', 'Y') if 0 else None),
     ball(Vector((.034, -.055, .345)), (.028, .026, .036)), ball(Vector((.002, -.045, .405)), (.026, .024, .022)), ball(Vector((.04, -.04, .405)), (.022, .022, .02)),
     tube([Vector((.015, -.045, .40)), Vector((.012, -.045, .445)), Vector((.028, -.025, .462)), Vector((.045, .01, .45)), Vector((.04, .04, .42))], .0115, 8),
     tube([Vector((-.012, -.042, .41)), Vector((-.016, -.040, .46))], .009, 8),
     tube([Vector((.02, -.055, .41)), Vector((.045, -.05, .44)), Vector((.06, -.03, .435))], .009, 8)]
heart = remesh(join(h), .0045, 3)
def heartc(p, n):
    if p.z > .425: return tint((.70, .16, .15), (.45, .12, .30), 14)(p, n)
    return tint((.66, .04, .05), (.42, .01, .03), 30, (.86, .55, .32))(p, n)
add(heart, 'Body', 'item', 'heart', heartc, 1100)
liver = remesh(join([ball(Vector((-.075, -.02, .262)), (.082, .076, .045)), ball(Vector((.0, -.04, .272)), (.075, .05, .028))]), .007, 6)
add(lumps(liver, .004, 30), 'Body', 'item', 'liver', tint((.42, .10, .07), (.28, .05, .04), 25), 600)
stom = remesh(join([tube([Vector((.03, .0, .30)), Vector((.085, -.01, .285)), Vector((.115, -.03, .235)), Vector((.075, -.055, .195)), Vector((.015, -.055, .20)), Vector((-.02, -.04, .19))],
                        [.012, .036, .046, .038, .022, .013], 12)]), .006, 3)
add(stom, 'Body', 'item', 'stomach', tint((.86, .52, .42), (.70, .33, .30), 30, (.60, .14, .16)), 700)
pts = []
for row in range(5):
    z = .168 - row * .026
    xs = [x * .016 for x in range(-7, 8)]
    if row % 2: xs.reverse()
    for i, x in enumerate(xs):
        w = math.sqrt(max(0.05, 1 - (x / .15) ** 2))
        pts.append(Vector((x * (1 - .05 * row), -.045 - .062 * w + .02 * math.sin(i * 1.9 + row) + row * .010, z + .010 * math.sin(i * 1.55 + row * 2))))
guts = tube(pts, [.0145 + .002 * math.sin(i * 2.3) for i in range(len(pts))], 8)
colon = tube([Vector((-.13, -.03, .06)), Vector((-.14, -.03, .13)), Vector((-.12, -.05, .19)), Vector((0, -.085, .188)), Vector((.12, -.05, .19)), Vector((.14, -.03, .12)), Vector((.12, -.02, .055)), Vector((.03, .0, .035))],
             [.018, .021, .019, .021, .019, .020, .018, .014], 8)
add(join([guts, colon]), 'Body', 'item', 'guts', tint((.88, .50, .46), (.72, .30, .32), 34, (.62, .12, .16)), 3600)
for s, n in ((1, 'kidneyL'), (-1, 'kidneyR')):
    k = remesh(tube([Vector((s * .075, .06, .255)), Vector((s * .092, .06, .225)), Vector((s * .075, .06, .195))], [.022, .024, .022], 8), .006, 3)
    add(k, 'Body', 'item', n, tint((.55, .14, .12), (.40, .07, .08), 25), 260)
# muscle packing behind the organs so the cavity never looks hollow
pack = []
for s in (-1, 1):
    pack.append(ball(Vector((s * .155, .05, .13)), (.05, .09, .10), seg=14))
    pack.append(ball(Vector((s * .185, .03, .47)), (.045, .075, .075), seg=14))
add(lumps(remesh(join(pack), .012, 3), .006, 50), 'Body', 'frame', 'pack', MUSCLE, 800)

# ---------------------------------------------------------------- head insides
cr = ball(Vector((0, .0, .845)), (.140, .145, .115), seg=32)
cheek = [ball(Vector((s * .083, -.098, .765)), (.042, .036, .030)) for s in (-1, 1)]
brow = tube([Vector((-.105, -.118, .845)), Vector((-.055, -.148, .858)), Vector((0, -.142, .843)), Vector((.055, -.148, .858)), Vector((.105, -.118, .845))], .019, 8)
muz = [ball(Vector((0, -.120, .728)), (.062, .048, .040)), ball(Vector((0, -.06, .75)), (.085, .08, .05)), ball(Vector((0, .02, .745)), (.075, .08, .04))]
sk = remesh(join([cr, brow] + cheek + muz), .0065, 5)
for s in (-1, 1):
    cut(sk, ball(Vector((s * .056, -.150, .806)), (.036, .058, .033)))
cut(sk, join([ball(Vector((s * .010, -.165, .762)), (.011, .035, .018)) for s in (-1, 1)]))
cut(sk, ball(Vector((0, .005, .85)), (.118, .124, .096), seg=24))
cut(sk, ball(Vector((0, .02, .72)), (.03, .03, .05)))
sk = remesh(sk, .006, 2)
# skull cap comes off separately to reach the brain
def bisect(o, z, up):
    b = bmesh.new(); b.from_mesh(o.data)
    r = bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, z), plane_no=(0, .12, 1), clear_outer=not up, clear_inner=up)
    ed = [e for e in b.edges if e.is_boundary]
    bmesh.ops.triangle_fill(b, edges=ed, use_beauty=True, use_dissolve=False)
    me = bpy.data.meshes.new('bi'); b.to_mesh(me); b.free()
    return link(me, 'bi')
cap = bisect(sk, .872, True); low = bisect(sk, .872, False)
teeth = []
def tooth(x, y, z, h, w): return ball(Vector((x, y, z)), (w, w * .8, h), seg=8)
for i in range(-4, 5):
    if i == 0: continue
    a = i * .29 - math.copysign(.14, i)
    teeth.append(tooth(math.sin(a) * .054, -.118 - math.cos(a) * .043, .698, .019 if abs(i) == 3 else .013, .0078))
low = decimate(low, 2600)
add(join([low] + teeth), 'Head', 'frame', 'skull', BONE)
def capc(p, n): return tint((.93, .86, .70), (.80, .68, .50), 22)(p, n)
add(cap, 'Head', 'item', 'skullcap', capc, 900)
jw = [tube([Vector((-.090, .0, .755)), Vector((-.088, -.02, .70)), Vector((-.066, -.09, .667)), Vector((0, -.156, .660)), Vector((.066, -.09, .667)), Vector((.088, -.02, .70)), Vector((.090, .0, .755))],
           [.012, .018, .017, .021, .017, .018, .012], 8)]
for i in range(-3, 4):
    a = i * .32
    jw.append(tooth(math.sin(a) * .050, -.110 - math.cos(a) * .040, .682, .012, .0074))
add(remesh(join(jw), .0048, 1), 'Head', 'item', 'jaw', BONE, 1000)
tongue = remesh(tube([Vector((0, -.02, .69)), Vector((0, -.08, .692)), Vector((0, -.125, .684))], [.024, .024, .016], 8), .007, 3)
add(tongue, 'Head', 'item', 'tongue', tint((.80, .25, .27), (.65, .14, .18), 60), 200)
br = remesh(join([ball(Vector((s * .049, .005, .862)), (.052, .108, .070)) for s in (-1, 1)] + [ball(Vector((0, .072, .805)), (.05, .036, .026))]), .0062, 3)
for v, n in zip(br.data.vertices, [n.vector.copy() for n in br.data.vertex_normals]):
    q = v.co * 30 + 1.2 * noise.noise_vector(v.co * 20)
    v.co -= n * .0085 * max(0, 1 - abs(noise.noise(q)) * 6)
def brainc(p, n):
    q = p * 30 + 1.2 * noise.noise_vector(p * 20)
    k = max(0, 1 - abs(noise.noise(q)) * 6)
    return [a + (b - a) * k for a, b in zip((.90, .62, .60), (.55, .12, .16))]
add(br, 'Head', 'item', 'brain', brainc, 2400)
for s, n in ((1, 'eyeL'), (-1, 'eyeR')):
    c = Vector((s * .056, -.134, .806))
    e = join([ball(c, .029, seg=22), tube([c + Vector((0, .024, 0)), c + Vector((-s * .012, .06, 0))], [.007, .005], 6)])
    def eyec(p, nn, c=c):
        d = (p - c)
        r = math.hypot(d.x, d.z)
        if d.y > .02: return (.75, .15, .15)
        if d.y < 0 and r < .0085: return (.02, .02, .03)
        if d.y < 0 and r < .0155: return (.40, .20, .62)
        k = max(0, 1 - abs(noise.noise(p * 90)) * 8) * min(1, max(0, (d.y + .02) / .03))
        return [a + (b - a) * k for a, b in zip((.95, .93, .90), (.8, .1, .1))]
    add(e, 'Head', 'item', n, eyec)
neck = []
for i in range(3): neck += vertebra(Vector((0, .055, .60 + i * .035)), .85)
add(join(neck), 'Head', 'frame', 'neck', BONE, 700)

# ---------------------------------------------------------------- arms
for s, S in ((1, 'L'), (-1, 'R')):
    P = lambda x, y, z: Vector((s * x, y, z))
    sh, el, wr = P(.25, 0, .49), P(.55, .15, .11), P(.50, -.25, -.37)
    d = (el - sh).normalized(); f = (wr - el).normalized()
    hum = join([ball(sh + d * -.012 + P(-.008, 0, .004), .036, seg=14), tube([sh, sh.lerp(el, .25), sh.lerp(el, .5) + P(.008, 0, .008), sh.lerp(el, .8), el - d * .01], [.026, .017, .0155, .018, .026], 8),
                ball(el + P(-.018, 0, .012), .024, seg=12), ball(el + P(.018, 0, -.006), .024, seg=12)])
    add(remesh(hum, .0062, 2), 'UpperArm' + S, 'item', 'humerus' + S, BONE, 800)
    m = []
    side = d.cross(Vector((0, 1, 0))).normalized(); fw = d.cross(side)
    for k in range(6):
        a = k / 6 * math.tau; off = side * math.cos(a) + fw * math.sin(a)
        m.append(tube([sh + d * .05 + off * .022, sh.lerp(el, .45) + off * .050, el - d * .05 + off * .024], [.012, .031, .010], 6))
    add(join(m), 'UpperArm' + S, 'frame', 'bicep' + S, MUSCLE, 700)
    ax = P(1, 0, 0) - f * f.dot(P(1, 0, 0)); ax.normalize()
    bones = [ball(el + ax * -.012, .022, seg=12)]
    for q in (-1, 1):
        bones.append(tube([el + ax * .014 * q + f * .012, el.lerp(wr, .5) + ax * .024 * q, wr + ax * .014 * q - f * .012], [.017, .0105, .014], 8))
    add(remesh(join(bones), .0055, 1), 'Forearm' + S, 'item', 'ulna' + S, BONE, 900)
    m = []; up = f.cross(ax)
    for k in range(6):
        a = k / 6 * math.tau; off = ax * math.cos(a) + up * math.sin(a)
        m.append(tube([el + f * .06 + off * .028, el.lerp(wr, .35) + off * .046, wr - f * .06 + off * .020], [.012, .026, .007], 6))
    add(join(m), 'Forearm' + S, 'frame', 'flexor' + S, MUSCLE, 700)
    hb = [ball(wr + P(-.012 + .012 * i, -.012, -.012), .013, seg=8) for i in range(3)]
    for a, b, c, e in ((P(.488, -.27, -.395), P(.46, -.31, -.44), P(.46, -.38, -.50), P(.45, -.425, -.545)),
                       (P(.505, -.27, -.395), P(.52, -.31, -.44), P(.53, -.38, -.51), P(.54, -.425, -.56)),
                       (P(.485, -.265, -.39), P(.46, -.29, -.41), P(.41, -.335, -.435), P(.36, -.375, -.457))):
        for u, w in ((a, b), (b, c), (c, e)):
            g = (w - u) * .06
            hb.append(tube([u + g, (u + w) / 2, w - g], [.0092, .0062, .0088], 6))
    add(join(hb), 'Hand' + S, 'item', 'handbones' + S, BONE, 900)

# ---------------------------------------------------------------- export
blob = bytearray(); meta = []
conv = lambda v: (v.x * SCALE, v.z * SCALE, -v.y * SCALE)
total = 0
for name, part, kind, o, colour in OUT:
    me = o.data; me.transform(o.matrix_world); o.matrix_world = Matrix()
    me.calc_loop_triangles()
    uv = me.uv_layers.active.data if (me.uv_layers and colour is None) else None
    pos, nor, uvs, col, ind, seen = [], [], [], [], [], {}
    vn = [n.vector.copy() for n in me.vertex_normals]
    for t in me.loop_triangles:
        for li, vi in zip(t.loops, t.vertices):
            u = tuple(round(x, 5) for x in uv[li].uv) if uv else (0, 0)
            k = (vi, u)
            if k not in seen:
                seen[k] = len(seen)
                p, n = me.vertices[vi].co, vn[vi]
                pos += conv(p); nor += (n.x, n.z, -n.y); uvs += u
                c = colour(p, n) if colour else (1, 1, 1)
                col += [int(max(0, min(1, x)) * 255) for x in c] + [255]
            ind.append(seen[k])
    n = len(seen); total += len(ind) // 3
    e = dict(name=name, part=part, kind=kind, fur=colour is None, verts=n, tris=len(ind) // 3, at=len(blob))
    blob += struct.pack(f'<{n*3}f', *pos) + struct.pack(f'<{n*3}f', *nor) + struct.pack(f'<{n*2}f', *uvs) + bytes(col) + struct.pack(f'<{len(ind)}I', *ind)
    meta.append(e)
open(os.path.join(ROOT, 'assets/ape.bin'), 'wb').write(blob)
json.dump(dict(scale=SCALE, meshes=meta), open(os.path.join(ROOT, 'assets/ape.json'), 'w'), indent=0)
sys.path.insert(0, os.path.join(ROOT, 'tools')); import fit_bones; fit_bones.fit(os.path.join(ROOT, 'assets'))  # nothing may poke out through the skin
img = next(i for i in bpy.data.images if i.packed_file)
open(os.path.join(ROOT, 'assets/ape.png'), 'wb').write(img.packed_file.data)
for e in meta: print(e['part'], e['kind'], e['name'], e['tris'])
print('TOTAL tris', total, 'bytes', len(blob))
