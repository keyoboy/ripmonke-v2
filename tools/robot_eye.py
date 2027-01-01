"""Fit the robot's lens over Amethyst's left eye. All dimensions in mm.

Called by build_robot.py. Run directly to refit just the lens on an existing
robot export. The face and the hinge share the arm's packed material format.
"""
from io import BytesIO
import json
from pathlib import Path
import numpy as np

CARBON, BRASS, STEEL, COPPER, ARC, RUBY = range(3, 9)


class Mesh:
    def __init__(self):
        self.pos, self.code, self.tris = [], [], []

    def band(self, a, b, material, sky=1, wrap=True):
        """Two matching loops. Split the normals across changes of finish."""
        n, k = len(a), len(self.pos)
        self.pos.extend(a)
        self.pos.extend(b)
        self.code.extend([(0, material, round(255 * sky), 0)] * (2*n))
        for i in range(n if wrap else n-1):
            u, v = k+i, k+(i+1) % n
            self.tris.extend([(u, v, u+n), (u+n, v, v+n)])

    def bezel(self, profile, sides=40, x=0, y=0, angle=0, span=2*np.pi):
        """Turn a section about the optical axis, tilted out towards the ear."""
        circle = span == 2*np.pi
        a = angle + np.linspace(0, span, sides, endpoint=not circle)
        prev = None
        for r, z, material, sky in profile:
            u, v = x+r*np.cos(a), y+r*np.sin(a)
            loop = np.column_stack((40+u, 487+v, z-.16*u-.19*v))
            if prev is not None:
                self.band(prev, loop, material, sky, circle)
            prev = loop

    def rail(self, a, b, width, depth, material):
        """A chamfered bar that follows the temple."""
        d = np.array(b, float) - a
        d /= np.linalg.norm(d)
        h = np.array([0., 1., 0.])
        w = np.cross(d, h)
        cross = np.array([[1,-.68], [1,.68], [.72,1], [-.72,1],
                          [-1,.68], [-1,-.68], [-.72,-1], [.72,-1]])
        section = np.outer(cross[:, 0], h)*width + np.outer(cross[:, 1], w)*depth
        self.band(a+section, b+section, material)
        self.band(a+.001*section, a+section, material)
        self.band(b+section, b+.001*section, material)

    def save(self, out, meta, name, kind):
        meta.append(dict(part='Head', name=name, kind=kind, verts=len(self.pos),
                         tris=len(self.tris), at=out.tell()))
        out.write((np.array(self.pos)/1000).astype('<f4').tobytes())
        out.write(np.asarray(self.code, 'u1').tobytes())
        out.write(np.asarray(self.tris, '<u2').tobytes())


def add_optic(out, meta):
    # The shell meets the cheek at the lower edge. The darker back wall
    # conceals the original eye from the side, including when blinking.
    face = Mesh()
    face.bezel([(.01,100,CARBON,1), (39,100,CARBON,.4), (42,111,CARBON,.6),
                (42,119,CARBON,.8), (40,123,STEEL,1), (39,126,STEEL,.95),
                (36,128,BRASS,1), (30,128,BRASS,.86), (28,126,COPPER,.65),
                (27,126,CARBON,.57), (26,129,STEEL,.8), (24,130,STEEL,1),
                (22,130,CARBON,.72), (21,128,CARBON,.54)])
    # Crown of the glass, with the iris painted in the material.
    face.bezel([(21,128,RUBY,1), (20,131,RUBY,1), (17,134,RUBY,1),
                (12,136,RUBY,1), (6,137,RUBY,1), (.01,137.3,RUBY,1)])
    for i in range(4):
        a = np.pi/4 + i*np.pi/2
        x, y = 33.1*np.cos(a), 33.1*np.sin(a)
        face.bezel([(3.45,127,STEEL,1), (3.45,128.5,COPPER,.88), (2.65,129.4,STEEL,1),
                    (1.6,129.4,STEEL,.9), (1.25,128.75,CARBON,.5), (.01,128.75,CARBON,.5)],
                   sides=8, x=x, y=y)
        face.bezel([(34.4,128.15,CARBON,1), (31.6,128.15,CARBON,.5)],
                   sides=12, angle=a+.24, span=np.pi/2-.48)
        face.bezel([(33.75,128.3,ARC,1), (32.25,128.3,ARC,1)],
                   sides=12, angle=a+.32, span=np.pi/2-.64)
    face.save(out, meta, 'Head_face', 'flap_inner')

    # The hinge stays on the skull when the face comes off.
    mount = Mesh()
    mount.rail([70,487,103], [100,487,77], 15, 9, CARBON)
    mount.rail([97,487,80], [115,487,35], 14, 8, CARBON)
    for y in (478, 496):
        mount.rail([76,y,109], [104,y,81], 3, 4, BRASS)
        mount.rail([104,y,82], [120,y,39], 3, 4, BRASS)
    mount.rail([86,487,100], [99,487,87], 2.7, 3, ARC)
    mount.rail([99,487,86], [114,487,58], 12, 6, STEEL)
    mount.save(out, meta, 'Head_shell', 'shell')


def finish(pos, code, idx):
    """Smooth each curved metal surface, keeping seams at hinges, paint
    boundaries and sharp edges. Retain the baked shadows at shared vertices.
    """
    a, b, c = pos[idx].transpose(1, 0, 2)
    normals = np.cross(b-a, c-a)
    normals /= np.maximum(1e-12, np.linalg.norm(normals, axis=1)[:, None])
    groups, verts, codes, weights, faces = {}, [], [], [], []
    for face, normal in zip(idx, normals):
        tri = []
        for i in face:
            # The first two bytes are the finger and the surface finish.
            group = groups.setdefault((pos[i].tobytes(), code[i,:2].tobytes()), [])
            for j, ref in group:
                if np.dot(ref, normal) > .70:
                    codes[j] += code[i]
                    weights[j] += 1
                    break
            else:
                j = len(verts)
                group.append((j, normal))
                verts.append(pos[i])
                codes.append(code[i].astype(float))
                weights.append(1)
            tri.append(j)
        faces.append(tri)
    out = np.rint(np.array(codes) / np.array(weights)[:, None])
    return np.asarray(verts, '<f4'), out.astype('u1'), np.asarray(faces, '<u2')


def export(assets, metal, parts):
    """Use the same attachment and finishing steps on a Blender build and
    when updating the metal from the checked-in export.
    """
    raw, meta = BytesIO(), []
    add_optic(raw, meta)
    out, records = BytesIO(), []
    limbs = [m for m in parts if m['part'] != 'Head']
    for data, meshes in [(metal, limbs), (raw.getvalue(), meta)]:
        for m in meshes:
            at, n, t = m['at'], m['verts'], m['tris']
            p = np.frombuffer(data, '<f4', n*3, at).reshape(-1, 3)
            codes = np.frombuffer(data, 'u1', n*4, at+n*12).reshape(-1, 4)
            idx = np.frombuffer(data, '<u2', t*3, at+n*16).reshape(-1, 3)
            p, codes, idx = finish(p, codes, idx)
            records.append(dict(m, verts=len(p), at=out.tell()))
            for a in (p, codes, idx):
                out.write(a.tobytes())
    (assets/'robot.bin').write_bytes(out.getvalue())
    (assets/'robot.json').write_text(json.dumps(dict(meshes=records), separators=(',', ':')))


if __name__ == '__main__':
    assets = Path(__file__).resolve().parents[1]/'assets'
    export(assets, (assets/'robot.bin').read_bytes(), json.loads((assets/'robot.json').read_text())['meshes'])
