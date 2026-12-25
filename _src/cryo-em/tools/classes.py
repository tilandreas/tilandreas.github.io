"""Make src/classes.png: 14 sharper views of apoferritin for the class averages, from the published structure 7A4M.

    python3 tools/classes.py 7A4M.pdb     needs numpy and pillow; get the file from files.rcsb.org

Each view is 96 x 96 pixels of 1.8 angstrom (17 nm wide), blurred to about 5 angstrom. The first three look down the
four-fold, three-fold and two-fold axes of the shell, the others in random directions. The slow changes in
brightness are filtered out, as in real class averages, so that the helices stand out. 80 is the empty background.
src/classes.json has the direction of each view: the axes x (down the picture), y (across it) and z (towards the viewer).
"""
import pathlib, sys
import numpy as np
from PIL import Image, ImageFilter

xyz, ops = [], {}
for line in open(sys.argv[1]):
    if line.startswith('ATOM'):
        xyz.append([float(line[30:38]), float(line[38:46]), float(line[46:54])])
    elif line.startswith('REMARK 350   BIOMT'):
        ops.setdefault(int(line[19:23]), []).append([float(v) for v in line[23:].split()])
rot = [np.array(m)[:, :3] for m in ops.values()]
xyz = np.array(xyz)
full = np.concatenate([xyz @ np.array(m)[:, :3].T + np.array(m)[:, 3] for m in ops.values()])
full -= full.mean(0)


def axis(order):
    """The axis of a rotation of this order. A two-fold must not lie along a four-fold."""
    four = [ax(r) for r in rot if abs(np.trace(r) - 1) < 0.01]
    for r in rot:
        if abs(np.trace(r) - (1 + 2 * np.cos(2 * np.pi / order))) < 0.01:
            a = ax(r)
            if order != 2 or all(abs(a @ f) < 0.99 for f in four):
                return a


def ax(r):
    w, v = np.linalg.eig(r)
    return np.real(v[:, np.argmin(abs(w - 1))])


rng, N, PX, ZERO = np.random.default_rng(9), 96, 1.8, 80
views = [axis(4), axis(3), axis(2)] + [v / np.linalg.norm(v) for v in rng.normal(size=(11, 3))]
turns = []
strip = Image.new('L', (N * len(views), N))
for i, z in enumerate(views):
    x = np.cross(z, rng.normal(size=3)); x /= np.linalg.norm(x); y = np.cross(z, x)
    turns.append([round(float(q), 4) for q in (*x, *y, *z)])
    h, _, _ = np.histogram2d(full @ x / PX + N / 2, full @ y / PX + N / 2, bins=N, range=[[0, N], [0, N]])
    im = Image.fromarray(np.uint8(255 * h / h.max()))
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.25)), float) - 0.62 * np.asarray(im.filter(ImageFilter.GaussianBlur(6)), float)
    strip.paste(Image.fromarray(np.uint8(np.clip(ZERO + (255 - ZERO) * a / a.max(), 0, 255))), (i * N, 0))
out = pathlib.Path(__file__).resolve().parents[1] / 'src' / 'classes.png'
strip.save(out, optimize=True)
(out.parent / 'classes.json').write_text('[' + ',\n '.join(str(t) for t in turns) + ']\n')
print(len(views), 'views,', out.stat().st_size, 'bytes')
