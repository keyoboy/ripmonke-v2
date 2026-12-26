"""Tucks the skull and the finger bones back under the skin of the finished model (assets/ape.bin).

A bone that is built a touch too big shows through the fur as soon as that part is opened. build_assets.py runs
this last. On its own:  python tools/fit_bones.py [assets_dir]      test/inside.test.js checks the result.
"""
import json, os, sys
import numpy as np

GAP = {'skull': .004, 'skullcap': .004, 'handbonesL': .0006, 'handbonesR': .0006}  # metres of flesh to leave over the bone


def nearest(P, T):
    """For each point: the closest place on the triangles T, and how often T wraps around it (1 inside, 0 outside)."""
    a, b, c = T[:, 0], T[:, 1], T[:, 2]; ab, ac, bc = b - a, c - a, c - b
    clip = lambda x, y: np.clip(x / np.where(abs(y) < 1e-18, 1, y), 0, 1)[..., None]
    out, wraps = np.zeros_like(P), np.zeros(len(P))
    for i in range(0, len(P), 256):
        p = P[i:i + 256, None]; dot = lambda u, v: (u * v).sum(2)
        d1, d2, d3, d4, d5, d6 = dot(ab, p - a), dot(ac, p - a), dot(ab, p - b), dot(ac, p - b), dot(ab, p - c), dot(ac, p - c)
        va, vb, vc = d3 * d6 - d5 * d4, d5 * d2 - d1 * d6, d1 * d4 - d3 * d2
        s = va + vb + vc; s = np.where(abs(s) < 1e-18, 1, s)
        q = a + ab * (vb / s)[..., None] + ac * (vc / s)[..., None]
        for when, put in ((va <= 0) & (d4 >= d3) & (d5 >= d6), b + bc * clip(d4 - d3, d4 - d3 + d5 - d6)), ((vb <= 0) & (d2 >= 0) & (d6 <= 0), a + ac * clip(d2, d2 - d6)), \
                ((vc <= 0) & (d1 >= 0) & (d3 <= 0), a + ab * clip(d1, d1 - d3)), ((d6 >= 0) & (d5 <= d6), c), ((d3 >= 0) & (d4 <= d3), b), ((d1 <= 0) & (d2 <= 0), a):
            q = np.where(when[..., None], put, q)
        k = np.linalg.norm(q - p, axis=2).argmin(1); out[i:i + 256] = q[np.arange(len(k)), k]
        u, v, w = a - p, b - p, c - p; lu, lv, lw = (np.linalg.norm(x, axis=2) for x in (u, v, w))
        wraps[i:i + 256] = np.arctan2(dot(u, np.cross(v, w)), lu * lv * lw + dot(u, v) * lw + dot(v, w) * lu + dot(w, u) * lv).sum(1) / (2 * np.pi)
    return out, abs(wraps) > .5


def normals(p, t):
    """Smooth normals, each face counted by its angle at the point."""
    n, f = np.zeros_like(p), np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    f /= np.maximum(np.linalg.norm(f, axis=1), 1e-20)[:, None]
    for k in range(3):
        u, v = p[t[:, k - 2]] - p[t[:, k]], p[t[:, k - 1]] - p[t[:, k]]
        ang = np.arccos(np.clip((u * v).sum(1) / np.maximum(np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1), 1e-20), -1, 1))
        np.add.at(n, t[:, k], f * ang[:, None])
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-20)[:, None]


def fit(assets):
    meta = json.load(open(os.path.join(assets, 'ape.json')))['meshes']
    blob = bytearray(open(os.path.join(assets, 'ape.bin'), 'rb').read())
    def mesh(m):
        o, n = m['at'], m['verts']
        return (np.frombuffer(blob, '<f4', n * 3, o).reshape(-1, 3), np.frombuffer(blob, '<f4', n * 3, o + n * 12).reshape(-1, 3), np.frombuffer(blob, '<u4', m['tris'] * 3, o + n * 36).reshape(-1, 3))
    for m in meta:
        gap = GAP.get(m['name'])
        if not gap: continue
        skin = np.concatenate([(lambda p, _, t: p[t])(*mesh(s)) for s in meta if s['fur'] and s['part'] == m['part']]).astype(float)
        pos, nor, idx = mesh(m); p = pos.astype(float); q, inside = nearest(p, skin)
        d = np.linalg.norm(p - q, axis=1); low = (d < gap - 1e-6) | ~inside
        way = (p - q) * np.where(inside, 1, -1)[:, None] / np.maximum(d, 1e-9)[:, None]
        k = np.flatnonzero(low & inside); low[k[nearest(q[k] - way[k] * 1e-4, skin)[1]]] = False  # skin that lies inside the head, like the root of an ear, does not count
        if not low.any(): continue
        new = np.where(low[:, None], q + way * gap, p)
        touched = np.zeros(len(p), bool); touched[idx[low[idx].any(1)]] = True
        pos[:] = new; nor[touched] = normals(new, idx)[touched]
        print(f"{m['name']}: moved {low.sum()} of {len(p)} points, up to {np.linalg.norm(new - p, axis=1).max() * 1000:.1f} mm")
    open(os.path.join(assets, 'ape.bin'), 'wb').write(blob)


if __name__ == '__main__':
    fit(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets'))
