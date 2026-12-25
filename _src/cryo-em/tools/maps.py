"""Make src/maps.bin: the surface of the apoferritin map at four resolutions, from the published structure 7A4M.

    python3 tools/maps.py 7A4M.pdb     needs numpy, scipy and scikit-image; get the file from files.rcsb.org

The density of all 24 copies is calculated on a grid and blurred to the resolution, and a surface is drawn around it.
Only the part that belongs to the first copy is kept: the page repeats it 24 times with the symmetry of the shell.

The file: a line of JSON, padded with spaces to a multiple of four, then for each map the points (int16, 0.01 angstrom),
the normals (int8, with one byte of padding) and the triangles (uint16).
"""
import json, pathlib, sys
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

LEVELS = [(16, 3.0, 0.95), (7, 1.5, 0.30), (5, 1.45, 0.33), (3, 1.1, 0.27)]     # resolution, grid step, part of the protein's volume inside the surface
VOLUME = 480000 * 1.21                                                        # cubic angstrom, from the mass
WEIGHT = {'C': 6, 'N': 7, 'O': 8, 'S': 16}
xyz, w, ops = [], [], {}
for line in open(sys.argv[1]):
    if line.startswith('ATOM') and line[76:78].strip() in WEIGHT and line[16] in ' A':
        xyz.append([float(line[30:38]), float(line[38:46]), float(line[46:54])]); w.append(WEIGHT[line[76:78].strip()])
    elif line.startswith('REMARK 350   BIOMT'):
        ops.setdefault(int(line[19:23]), []).append([float(v) for v in line[23:].split()])
rot = [np.array(m)[:, :3] for m in ops.values()]; move = [np.array(m)[:, 3] for m in ops.values()]
one = np.array(xyz); centre = np.concatenate([one @ r.T + t for r, t in zip(rot, move)]).mean(0); one -= centre
full = np.concatenate([one @ r.T for r in rot]); weights = np.tile(w, 24)
print('axes along the grid:', all(np.allclose(abs(r).max(0), 1, atol=0.01) for r in rot), ' first operator is the identity:', np.allclose(rot[0], np.eye(3)))
tree, first, head, body = cKDTree(full), cKDTree(one), [], b''
for res, step, part in LEVELS:
    n = int(76 / step) * 2 + 1; half = (n // 2) * step
    vol = np.zeros((n, n, n)); f = (full + half) / step; i = np.floor(f).astype(int); d = f - i
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                k = abs(1 - a - d[:, 0]) * abs(1 - b - d[:, 1]) * abs(1 - c - d[:, 2])
                np.add.at(vol, (i[:, 0] + a, i[:, 1] + b, i[:, 2] + c), weights * k)
    vol = gaussian_filter(vol, 0.225 * res / step)
    cut = np.sort(vol.ravel())[::-1][int(VOLUME * part / step ** 3)]
    v, t, nrm, _ = marching_cubes(vol, cut, spacing=(step,) * 3, gradient_direction='descent'); v -= half
    # the part nearest to the first copy, and a little more, so that no gaps are left between the copies
    mid = v[t].mean(1); mine = first.query(mid)[0] <= tree.query(mid)[0] + (1.6 if res > 10 else 0.12); t = t[mine]
    used, t = np.unique(t, return_inverse=True); t = t.reshape(-1, 3); v, nrm = v[used], nrm[used]
    # normals must point away from the protein: the points farthest from the centre tell
    far = np.argsort(-np.linalg.norm(v, axis=1))[:40]
    if np.einsum('ij,ij->i', v[far], nrm[far]).mean() < 0: nrm = -nrm
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    face = np.cross(b - a, c - a); same = np.einsum('ij,ij->i', face, nrm[t[:, 0]]) > 0
    if same.mean() < 0.5: t = t[:, ::-1]
    assert len(v) < 65536
    head.append({'res': res, 'points': len(v), 'triangles': len(t)})
    q = np.zeros((len(v), 4), np.int8); q[:, :3] = np.round(nrm / np.linalg.norm(nrm, axis=1, keepdims=True) * 127)
    p = np.round(v * 100).astype('<i2').tobytes(); p += b'\0' * (-len(p) % 4); u = t.astype('<u2').tobytes(); u += b'\0' * (-len(u) % 4)
    body += p + q.tobytes() + u
    print(res, 'angstrom:', len(v), 'points,', len(t), 'triangles for one copy')
h = json.dumps({'maps': head, 'turns': [np.round(r, 6).ravel().tolist() for r in rot]}).encode(); h += b' ' * (-(len(h) + 1) % 4) + b'\n'
out = pathlib.Path(__file__).resolve().parents[1] / 'src' / 'maps.bin'; out.write_bytes(h + body); print(out.stat().st_size, 'bytes')
