"""Model Fleshy's extra parts in Amethyst's rest pose. Run with Python + NumPy.

Positions here are in millimetres, Y up, +Z forward. The game reads the same
format as build_amethyst.py. Each shell is a single batch on its own limb.
"""
import json
from pathlib import Path

import numpy as np

ASSETS = Path(__file__).resolve().parents[1] / 'assets'
data = bytearray()
records = []


def rgb(code):
    return np.array(list(bytes.fromhex(code)))


def normals(p, triangles):
    a, b, c = p[triangles].transpose(1, 0, 2)
    n = np.zeros_like(p)
    for i in range(3):
        np.add.at(n, triangles[:, i], np.cross(b-a, c-a))
    return n / np.maximum(1e-12, np.linalg.norm(n, axis=1)[:, None])


class Surface:
    def __init__(self):
        self.points, self.closed, self.colors, self.uv, self.tris = [], [], [], [], []

    def ring(self, points, tint, material=3, closed=None, reverse=False, start=False):
        """Join successive cross sections, with an optional second pose."""
        n, offset = len(points), len(self.points)
        self.points.extend(points)
        self.colors.extend(np.broadcast_to(tint, (n, 3)))
        self.uv.extend([(0, material)] * n)
        self.closed.extend(points if closed is None else closed)
        if start:
            return
        for i in range(n):
            a, b = offset+i, offset+(i+1) % n
            for tri in [(a-n, b-n, a), (a, b-n, b)]:
                self.tris.append(tri[::-1] if reverse else tri)

    def save(self, part, face=False):
        name = part + ('_face' if face else '_shell')
        records.append(dict(name=name, part=part, kind='flap_inner' if face else 'shell',
                            fur=True, verts=len(self.points), tris=len(self.tris), at=len(data)))
        p, idx = np.array(self.points, float), np.array(self.tris, '<u4')
        n = normals(p, idx)
        c = np.column_stack((self.colors, np.full(len(p), 255)))
        for arr, dtype in [(p/1000, '<f4'), (n, '<f4'), (self.uv, '<f4'), (c, 'u1'), (idx, '<u4')]:
            data.extend(np.asarray(arr, dtype=dtype).tobytes())
        if face:
            shut = np.array(self.closed)
            for delta, scale in [(shut-p, 35), (normals(shut, idx)-n, 2)]:
                assert abs(delta).max() <= scale
                data.extend(np.rint(delta*32767/scale).astype('<i2').tobytes())


def circle(sides):
    a = np.arange(sides) * (2*np.pi/sides)
    return np.cos(a), np.sin(a)


# Ring spacing, radius and colour on each curved spine. Soft edges at the
# roots keep the bands readable even on small screens.
HORN = [(0, .82, '4c1638'), (.10, 1.04, '8e294a'), (.17, 1, '581a39'),
        (.18, .94, 'bc604d'), (.24, .94, 'ffb875'), (.29, .90, 'ffcc87'), (.34, .85, 'ffd999'),
        (.36, .81, 'd88058'), (.39, .84, 'ffbd78'), (.46, .78, 'ffd494'), (.53, .70, 'ffe2a8'),
        (.55, .65, 'df9063'), (.58, .67, 'ffc983'), (.66, .58, 'ffdb9d'), (.73, .48, 'ffe9af'), (.8, .39, 'ffecbc'),
        (.86, .31, 'fff0c4'), (.91, .235, 'fff3ce'), (.95, .16, 'fff6db'), (1, .008, 'fff9ec')]
SPIKE = [(0, .84, '55142f'), (.16, 1, '993154'), (.25, .93, '53132e'),
         (.27, .86, 'e37957'), (.42, .76, 'ffbd81'), (.56, .63, 'ffda9a'),
         (.78, .38, 'ffe6ab'), (.94, .16, 'fff2ce'), (1, .008, 'fff8e4')]
FANG = [(0, .7, '8f3445'), (.23, 1, 'ffb680'), (.56, .82, 'ffe3b1'),
        (.85, .41, 'fff2d0'), (1, .01, 'fffae9')]


def tine(mesh, side, path, radius, profile, sides=12):
    """Sweep a circular section along a quadratic curve, then mirror at X=0."""
    a, b, c = np.asarray(path, float)
    x, y = circle(sides)
    first = len(mesh.points)
    for t, width, colour in profile:
        center = (1-t)**2*a + 2*t*(1-t)*b + t*t*c
        w = (1-t)*(b-a) + t*(c-b)
        w /= np.linalg.norm(w)
        u = np.cross(w, [0, 0, 1])
        u /= np.linalg.norm(u)
        v = np.cross(w, u)
        ring = center + radius * width * (np.outer(x, u) + np.outer(y, v))
        mesh.ring(ring*[side, 1, 1], rgb(colour), start=t == 0, reverse=side < 0)
    # Close the base and tip so cutting through a spike makes a solid cap.
    last = len(mesh.points)-sides
    for i in range(1, sides-1):
        for tri in [(first, first+i+1, first+i), (last, last+i, last+i+1)]:
            mesh.tris.append(tri[::-1] if side < 0 else tri)


horns = Surface()
for sign, suffix in [(1, 'L'), (-1, 'R')]:
    tine(horns, sign, [(68, 561, 6), (151, 603, -12), (105, 707, -19)], 34, HORN, 20)
    upper, lower, hand = Surface(), Surface(), Surface()
    for x, y, z, s, dx, dy in [(164, 355, -9, 32, 44, 127), (214, 321, -13, 29, 66, 105),
                                (253, 280, -25, 26, 79, 78), (288, 237, -33, 20, 75, 52)]:
        tine(upper, sign, [(x, y, z), (x+dx*.71, y+dy*.48, z-3), (x+dx, y+dy, z-15)], s, SPIKE)
    for x, y, z, s, length in [(382, 48, -74, 25, 100), (376, -9, -29, 21, 83), (370, -59, 10, 17, 68)]:
        tine(lower, sign, [(x, y, z), (x+.68*length, y+7, z-10), (x+length, y+.7*length, z-18)], s, SPIKE)
    for x, y, z, dx in [(286, -345, 268, -6), (333, -348, 271, 4)]:
        tine(hand, sign, [(x, y, z), (x+dx, y-31, z+34), (x+dx, y-66, z+12)], 13, FANG)
    tine(hand, sign, [(233, -334, 205), (212, -357, 225), (227, -391, 206)], 14, FANG)
    upper.save('UpperArm'+suffix)
    lower.save('Forearm'+suffix)
    hand.save('Hand'+suffix)
horns.save('Head')

# A single domed eye. The eyelid slides over the cornea and meets the other
# lid on a curved seam. The shader paints the iris in head space (gore.js).
face = Surface()
x, y = circle(56)
def eye_ring(rx, ry, z, tint, shut, *, start=False, eye=False):
    dx = x*rx
    dy = y*ry
    height = 498 + dy
    depth = z - .0048*dx**2 - .004*dy**2 - .14*dy
    closed_y = 498 + y*shut - (1-shut/ry)*1.45*(1-(dx/61)**2)
    # Tuck the iris just inside the seam at full closure. This prevents
    # small bright slivers between the two lids at oblique camera angles.
    closed_z = (143 if eye else z) - .0048*dx**2 - .004*(closed_y-498)**2 - .14*(closed_y-498)
    paint = rgb(tint) if eye else rgb(tint) * (1 - .32*y[:, None])
    face.ring(np.column_stack((dx, height, depth)), np.minimum(paint, 255), 5 if eye else 4,
              np.column_stack((dx, closed_y, closed_z)), reverse=True, start=start)


for step in range(11):
    r = max(.001, step/10)
    eye_ring(61*r, 32*r, 152-7*r*r, 'ffffff', 0, start=step == 0, eye=True)
for i, (rx, ry, z, tint, shut) in enumerate([
    (61, 32, 145, '271128', 0), (63, 34, 147, '341029', 1.7),
    (65, 36, 147.5, '7c2142', 3.1), (67, 38, 146, 'cf425a', 10),
    (70, 41, 141, 'ec5863', 22), (75, 45, 134, 'aa2647', 34),
    (79, 49, 125, '741a3b', 44), (82, 53, 108, '501333', 53)]):
    eye_ring(rx, ry, z, tint, shut, start=i == 0)
for sign in (1, -1):
    tine(face, sign, [(27, 416, 139), (27, 402, 149), (22, 391, 139)], 6.2, FANG)
face.save('Head', face=True)

morph = dict(at=records[-1]['at'] + len(face.points)*36 + len(face.tris)*12,
             names=['blink'], mesh='Head_face')
(ASSETS/'fleshy.bin').write_bytes(data)
(ASSETS/'fleshy.json').write_text(json.dumps(dict(scale=.62, meshes=records, morph=morph), indent=1)+'\n')
