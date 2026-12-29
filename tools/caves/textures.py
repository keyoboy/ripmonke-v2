"""Draws what the caves are made of: python3 tools/caves/textures.py assets/caves.webp signs.png   (needs numpy and Pillow; signs.cjs makes the signs)
Every tile repeats without a seam. Top row: how high the stone stands out. Second row: how light it is. The game makes bumps out of
that itself. Below: wood, metal, concrete and the like, in colour."""
import sys
import numpy as np
from PIL import Image

N = 512
R = np.random.default_rng(77)
yy, xx = np.mgrid[0:N, 0:N] / N


def cloud(beta, lo=1, hi=N, stretch=(1, 1), seed=None):
    """Noise that repeats. beta: how much rougher the big shapes are than the small ones. stretch: longer one way, like wood."""
    r = np.random.default_rng(seed) if seed is not None else R
    fy, fx = np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N
    f = np.hypot(fy[:, None] * stretch[0], fx[None, :] * stretch[1])
    a = np.where((f >= lo) & (f <= hi), np.maximum(f, 1e-6) ** (-beta / 2), 0)
    a[0, 0] = 0
    s = np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * a).real
    return s / s.std()


def cells(n, seed, wobble=0.0):
    """Distance to the nearest and second nearest of n scattered points, and which one is nearest. Repeats too."""
    r = np.random.default_rng(seed)
    g = int(np.sqrt(n))
    p = np.stack(np.meshgrid(np.arange(g), np.arange(g), indexing='ij'), -1).reshape(-1, 2) / g + r.random((g * g, 2)) / g * .9
    y, x = yy, xx
    if wobble:
        y, x = yy + wobble * cloud(3, 2, 40, seed=seed + 1), xx + wobble * cloud(3, 2, 40, seed=seed + 2)
    a, b, k = np.full((N, N), 9.), np.full((N, N), 9.), np.zeros((N, N), int)
    for i, (u, v) in enumerate(p):
        dy, dx = np.abs(y - u) % 1, np.abs(x - v) % 1
        d = np.hypot(np.minimum(dy, 1 - dy), np.minimum(dx, 1 - dx))
        m = d < a
        b = np.where(m, a, np.minimum(b, d))
        a = np.where(m, d, a)
        k[m] = i
    return a * g, b * g, r.random(g * g)[k]


unit = lambda a, k=2.6: np.clip(a / k / 2 + .5, 0, 1)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
rgb = lambda *c: np.array(c, float) / 255


def mix(a, b, t):
    t = np.asarray(t)
    return a + (b - a) * (t[..., None] if t.ndim == 2 and (np.ndim(a) in (1, 3) or np.ndim(b) in (1, 3)) else t)


def rock():
    a, b, k = cells(36, 5, .035)
    crack = step(0, .10, b - a)
    big, fine = cloud(2.6, 2, 60, seed=1), cloud(1.5, 20, 256, seed=2)
    ridge = 1 - np.abs(cloud(2.4, 3, 70, seed=3)) / 2
    h = .42 * unit(big) + .30 * np.clip(ridge, 0, 1) + .16 * k + .12 * unit(fine)
    h = h * (.45 + .55 * crack)
    lum = .5 + .16 * (unit(cloud(2, 2, 90, seed=4)) - .5) + .42 * (h - h.mean()) + .10 * (k - .5) + .10 * (unit(fine) - .5)
    return h, lum * (.62 + .38 * crack)


def gravel():
    h = np.zeros((N, N))
    tone = np.full((N, N), .34)
    for n, s, top in [(1600, 21, .34), (420, 22, .62), (90, 23, 1.0)]:
        a, b, k = cells(n, s, .004)
        size = .34 + .30 * k
        dome = np.sqrt(np.clip(1 - (a / size) ** 2, 0, 1)) * top * (.55 + .45 * k)
        on = (dome > h) & (k > (.35 if n > 200 else .55))
        h = np.where(on, dome, h)
        tone = np.where(on, .40 + .30 * ((k * 7.3) % 1), tone)
    grit = unit(cloud(1, 30, 256, seed=24))
    return h * .85 + .15 * grit, tone * (.70 + .30 * step(0, .4, h)) + .14 * (grit - .5)


def basalt():
    pits = np.zeros((N, N))
    for n, s in [(1100, 31), (260, 32)]:
        a, b, k = cells(n, s)
        pits = np.maximum(pits, (1 - step(.12, .34, a)) * (k > .45))
    big, fine = unit(cloud(2.8, 2, 50, seed=33)), unit(cloud(1.2, 24, 256, seed=34))
    h = np.clip(.62 * big + .26 * fine + .12 - .5 * pits, 0, 1)
    return h, .46 + .30 * (big - .5) + .22 * (fine - .5) - .22 * pits


def wood(seed, rough):
    along = cloud(1.8, 1, 256, (1, 14), seed)
    rings = np.sin((yy * (7 if rough else 11) + .22 * cloud(3, 1, 12, (1, 6), seed + 1)) * 2 * np.pi)
    g = .5 + .20 * rings + .15 * along
    for i in range(3 if rough else 2):
        cy, cx = np.random.default_rng(seed + 9 + i).random(2)
        dy, dx = (yy - cy + .5) % 1 - .5, (xx - cx + .5) % 1 - .5
        d = np.hypot(dy * 3.2, dx)
        g = np.where(d < .10, .30 + .22 * np.sin(d * 210), g) - .16 * np.exp(-(d / .12) ** 2)
    split = step(1.7 if rough else 2.2, 2.6, cloud(1.5, 2, 256, (1, 26), seed + 5))
    c = mix(rgb(196, 150, 100), rgb(104, 68, 40), np.clip(1 - g, 0, 1))
    return mix(c, rgb(34, 22, 14), split * .85) * (.86 + .14 * unit(cloud(2, 2, 60, seed=seed + 7)))[..., None]


def iron():
    a, f = unit(cloud(2.6, 1, 60, seed=51)), unit(cloud(1.2, 20, 256, seed=52))
    c = mix(rgb(92, 84, 80), rgb(148, 74, 34), step(.38, .62, a + .25 * (f - .5)))
    c = mix(c, rgb(78, 38, 22), step(.60, .80, unit(cloud(2.2, 3, 90, seed=53))))
    return c * (.68 + .46 * f)[..., None]


def steel():
    f, a = unit(cloud(1.4, 1, 256, (1, 20), 61)), unit(cloud(2.4, 2, 60, seed=62))
    c = np.full((N, N, 3), .74) * (.86 + .22 * (f - .5) + .16 * a)[..., None]
    r = np.random.default_rng(63)
    for _ in range(70):
        y, x, t, l = r.random(), r.random(), r.normal(0, .5), r.random() * .16 + .02
        dy, dx = (yy - y + .5) % 1 - .5, (xx - x + .5) % 1 - .5
        u, v = dx * np.cos(t) + dy * np.sin(t), dy * np.cos(t) - dx * np.sin(t)
        c = mix(c, rgb(238, 240, 240) if r.random() < .5 else rgb(120, 122, 122), np.exp(-(v / .0016) ** 2) * (np.abs(u) < l) * .6)
    return mix(c, rgb(128, 82, 52), step(.76, .95, unit(cloud(2.4, 3, 80, seed=64))) * .55)


def concrete():
    a, f = unit(cloud(2.6, 1, 50, seed=71)), unit(cloud(.8, 20, 256, seed=72))
    d, _, k = cells(700, 73)
    c = np.full((N, N, 3), .60) * (.74 + .26 * a + .22 * (f - .5))[..., None]
    c = mix(c, rgb(66, 64, 62), (1 - step(.10, .26, d)) * (k > .72))
    e = np.abs(cloud(2.6, 1, 40, seed=74))
    return mix(c, rgb(40, 38, 37), (1 - step(0, .03, e)) * (a > .55) * .8)


def grime(seed, k):
    """Streaks that ran down."""
    s = unit(cloud(1.6, 1, 256, (16, 1), seed)) * unit(cloud(2.6, 1, 30, seed=seed + 1))
    return step(.36, .62, s) * k


def panel():
    f = unit(cloud(1, 30, 256, seed=81))
    c = np.full((N, N, 3), .80) * (.95 + .07 * (f - .5))[..., None]
    e = np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy))
    c = c * (.42 + .58 * step(.002, .010, e))[..., None]
    c = np.where(((e > .010) & (e < .016))[..., None], c * 1.10, c)
    for y in (.05, .95):
        for x in (.05, .5, .95):
            d = np.hypot(yy - y, xx - x)
            c = np.where((d < .012)[..., None], .50 + .3 * (y - yy)[..., None] / .012 * .5, c)
    return mix(c, rgb(120, 104, 78), grime(82, .55))


def tile():
    q = 4
    u, v = (xx * q) % 1, (yy * q) % 1
    e = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    k = np.random.default_rng(91).random((q, q))[(yy * q).astype(int), (xx * q).astype(int)]
    c = np.full((N, N, 3), .70) * (.88 + .16 * k + .10 * (unit(cloud(1.4, 8, 256, seed=92)) - .5))[..., None]
    c = mix(c, rgb(58, 54, 50), 1 - step(.012, .030, e))
    return mix(c, rgb(96, 84, 66), step(.58, .92, unit(cloud(2.6, 1, 60, seed=93))) * .5)


def cloth():
    n = 64
    w = .5 + .25 * np.sin(xx * n * 2 * np.pi) * np.sign(np.sin(yy * n * np.pi)) + .20 * np.sin(yy * n * 2 * np.pi)
    return rgb(190, 172, 140) * (.52 + .46 * w + .18 * (unit(cloud(2, 1, 60, seed=101)) - .5))[..., None]


def bone():
    d, _, k = cells(1500, 111)
    c = mix(rgb(226, 214, 186), rgb(168, 146, 108), unit(cloud(2.4, 1, 80, seed=112)))
    return mix(c, rgb(96, 78, 56), (1 - step(.08, .24, d)) * (k > .6) * .7)


def plain():
    f, a = unit(cloud(1, 16, 256, seed=121)), unit(cloud(2.4, 1, 40, seed=122))
    return np.full((N, N, 3), .78) * (.90 + .12 * (f - .5) + .12 * a)[..., None]


def hazard():
    s = step(-.04, .04, np.sin((xx + yy) * 4 * 2 * np.pi))
    c = mix(rgb(26, 24, 22), rgb(226, 168, 18), s)
    worn = step(.62, .72, unit(cloud(1.9, 2, 200, seed=131)))
    return mix(c, rgb(112, 104, 98), worn) * (.80 + .3 * unit(cloud(1.6, 4, 200, seed=132)))[..., None]


def grate():
    q = 8
    u, v = (xx * q) % 1, (yy * q) % 1
    bar = np.maximum(step(.30, .36, np.abs(u - .5)), step(.36, .42, np.abs(v - .5)))
    c = mix(rgb(9, 9, 10), rgb(136, 138, 140), bar)
    return c * (.72 + .4 * unit(cloud(1.6, 4, 200, seed=141)))[..., None]


stone = [rock(), gravel(), basalt()]
stuff = [wood(41, False), wood(45, True), iron(), steel(), concrete(), panel(), tile(), cloth(), bone(), plain(), hazard(), grate()]
W = 4
sheet = np.zeros((N * 5, N * W, 3))
for i, (h, l) in enumerate(stone):
    h = (h - h.min()) / (h.max() - h.min())
    sheet[0:N, i * N:(i + 1) * N] = h[..., None]
    sheet[N:2 * N, i * N:(i + 1) * N] = np.clip(l, 0, 1)[..., None]
for i, c in enumerate(stuff):
    y, x = 2 + i // W, i % W
    sheet[y * N:(y + 1) * N, x * N:(x + 1) * N] = np.clip(c, 0, 1)
if len(sys.argv) > 2:
    sheet[0:2 * N, 3 * N:] = np.asarray(Image.open(sys.argv[2]).convert('RGB'), float)[:2 * N, :N] / 255
Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8)).save(sys.argv[1], quality=84, method=6)
