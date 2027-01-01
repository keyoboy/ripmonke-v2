"""Cuts the figure and the hand out of source/hello/picture.webp for js/hello.js. Writes assets/hello.webp: two squares side by side, the figure and the hand.
Red: how red it is there. Green: how far from the outline, 128 on it and more inside. The smoke around them is drawn by the game. Usage: python3 tools/build_hello.py (needs pillow, numpy, scipy)"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
im = np.asarray(Image.open('source/hello/picture.webp').convert('RGB')).astype(float); red = np.clip((im[..., 0] - im[..., 1:].max(2)) / 200, 0, 1); N = 512; out = np.zeros((N, 2 * N, 3), np.uint8)
def cut(k, cx, cy, half, far, close):
    """A square around cx, cy. far: pixels from the outline to where green ends. close: gaps in the outline up to this size are shut."""
    y, x = np.mgrid[cy - half:cy + half, cx - half:cx + half]; ok = (y >= 0) & (y < im.shape[0]) & (x >= 0) & (x < im.shape[1]); r = np.where(ok, red[np.clip(y, 0, im.shape[0] - 1), np.clip(x, 0, im.shape[1] - 1)], 0); R = r > .4
    lab, n = nd.label(nd.binary_dilation(R, iterations=3)); big = np.argmax(nd.sum(R, lab, range(1, n + 1))) + 1 if n else 0
    if k == 0: R &= lab == big
    full = nd.binary_fill_holes(nd.binary_closing(np.pad(R, 60), iterations=close))[60:-60, 60:-60]; r = np.where(nd.binary_dilation(full, iterations=2), r, 0); d = nd.distance_transform_edt(full) - nd.distance_transform_edt(~full); g = np.clip(128 + 127 * d / far, 0, 255)
    for c, a in ((0, r * 255), (1, g)): out[:, k * N:(k + 1) * N, c] = np.asarray(Image.fromarray(a.astype(np.uint8)).resize((N, N), Image.LANCZOS))
cut(0, 335, 520, 620, 260, 2); cut(1, 1335, 440, 400, 120, 14); Image.fromarray(out).save('assets/hello.webp', quality=90, method=6)
