"""Make src/particles.png: 16 views of apoferritin, computed from the published structure 7A4M.

    python3 tools/particles.py 7A4M.pdb     needs numpy and pillow; get the file from files.rcsb.org

Each view is 48 x 48 pixels of 3 angstrom (14.4 nm wide): all 24 chains, projected in a random direction and
blurred to about 10 angstrom. Bright means more protein.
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
    elif line.startswith('ENDMDL'):
        break
xyz = np.array(xyz)
full = np.concatenate([xyz @ np.array(m)[:, :3].T + np.array(m)[:, 3] for m in ops.values()])
full -= full.mean(0)
print(len(ops), 'copies,', len(full), 'atoms, diameter %.0f angstrom' % (2 * np.linalg.norm(full, axis=1).max()))
rng, N, PX, SHOWN = np.random.default_rng(4), 48, 3.0, 16
strip = Image.new('L', (N * SHOWN, N))
for i in range(SHOWN):
    q, r = np.linalg.qr(rng.normal(size=(3, 3)))
    p = (full @ (q * np.sign(np.diag(r))))[:, :2] / PX + N / 2
    h, _, _ = np.histogram2d(p[:, 0], p[:, 1], bins=N, range=[[0, N], [0, N]])
    im = Image.fromarray(np.uint8(255 * h / h.max())).filter(ImageFilter.GaussianBlur(1.3))
    a = np.asarray(im, float)
    strip.paste(Image.fromarray(np.uint8(255 * a / a.max())), (i * N, 0))
out = pathlib.Path(__file__).resolve().parents[1] / 'src' / 'particles.png'
strip.save(out, optimize=True)
print(out.stat().st_size, 'bytes')
