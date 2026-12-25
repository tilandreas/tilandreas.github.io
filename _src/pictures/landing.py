"""The two files behind the opening of the landing page (assets/js/landing.js draws them).

    python landing.py           writes assets/models/capsid.bin and assets/images/landing-signal.webp

capsid.bin            one of the 60 identical units of the virus with its antibody fragment, small enough for a web page: for every point its place,
                      its normal, a soft shadow worked out with the whole particle around it, and whether it is capsid or antibody; then the 60
                      rotations that build the particle. The browser draws the unit 60 times.
landing-signal.webp   what an electron microscope would record of the virus at the starting angle of the page, without noise: all atoms projected,
                      then the contrast transfer function (300 kV, 2.1 micrometres under focus, Cs 2.7 mm). The page adds the noise.

The starting angle stands twice, here and in index.html (data-tilt, data-yaw): change both together, or picture and model no longer match.
"""
import pathlib, struct
import fast_simplification, gemmi, numpy as np, trimesh
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
from structures import WORK, atoms, entry

TILT, YAW = .3, .35                                                                      # radians, about the x and then the y axis
ASSETS = pathlib.Path(__file__).resolve().parents[2] / 'assets'
frame = np.load(WORK / 'frame.npz')                                                      # centre, axes and the 60 rotations, from structures.py
centre, up, turns = frame['centre'], frame['up'], frame['turns']


def signal():
    a = np.load(WORK / 'atoms.npz')
    a = np.r_[a['cap'], a['fab']]
    cx, sx, cy, sy = np.cos(TILT), np.sin(TILT), np.cos(YAW), np.sin(YAW)
    R = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    q, n, margin, half = a[:, :3] @ R.T, 800, 200, 210.                                  # the picture shows 210 angstrom on every side of the middle
    pixel, m = 2 * half / n, n + 2 * margin
    u, v = q[:, 0] / pixel + m / 2, m / 2 - q[:, 1] / pixel
    iu, iv, image = np.floor(u).astype(int), np.floor(v).astype(int), np.zeros(m * m)
    for i in (0, 1):
        for j in (0, 1):
            image += np.bincount((iv + j) * m + iu + i, weights=a[:, 3] * (u - iu if i else 1 - u + iu) * (v - iv if j else 1 - v + iv), minlength=m * m)
    image = image.reshape(m, m)
    k2 = np.fft.rfftfreq(m, pixel)[None] ** 2 + np.fft.fftfreq(m, pixel)[:, None] ** 2
    wave, defocus, cs, amplitude = .0197, 21000., 2.7e7, .1
    chi = np.pi * wave * defocus * k2 - .5 * np.pi * cs * wave ** 3 * k2 ** 2
    transfer = np.sqrt(1 - amplitude ** 2) * np.sin(chi) + amplitude * np.cos(chi)
    cut = slice(margin, -margin)
    s = -np.fft.irfft2(np.fft.rfft2(image / image.max()) * transfer * np.exp(-k2 * 40), s=(m, m))[cut, cut]
    s /= s[image[cut, cut] > image.max() * .12].std()
    Image.fromarray(np.clip(128 + s * 36, 0, 255).astype(np.uint8)).save(ASSETS / 'images' / 'landing-signal.webp', quality=72, method=6)


def surface(a, blur=1.9, grid=1.4, level=16):
    R = np.linalg.norm(a[:, :3], axis=1).max() + 8
    g = np.zeros((int(np.ceil(2 * R / grid)),) * 3, np.float32)
    f = (a[:, :3] + R) / grid
    i = np.floor(f).astype(int)
    d = f - i
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1):
                np.add.at(g, (i[:, 0] + x, i[:, 1] + y, i[:, 2] + z), (d[:, 0] if x else 1 - d[:, 0]) * (d[:, 1] if y else 1 - d[:, 1]) * (d[:, 2] if z else 1 - d[:, 2]) * a[:, 3])
    g = gaussian_filter(g, blur / grid)
    v, t, _, _ = marching_cubes(g, np.percentile(g[g > g.max() * .05], level))
    return (v * grid - R).astype(np.float32), t.astype(np.int64)


def one_unit(a, mine, keep):
    """The part of the surface that belongs to the atoms `mine`, simplified, with one ring of triangles more so that neighbours overlap a little."""
    v, f = surface(a)
    near = (cKDTree(a[mine, :3]).query(v, workers=-1)[0] < 11)[f].all(1)
    used, f = np.unique(f[near], return_inverse=True)
    v, f = fast_simplification.simplify(v[used], f.reshape(-1, 3).astype(np.int64), target_count=int(near.sum() * keep))
    own = mine[cKDTree(a[:, :3]).query(v, workers=-1)[1]]
    f = f[own[f].any(1)]
    used, f = np.unique(f, return_inverse=True)
    return v[used], f.reshape(-1, 3)


def model():
    m = entry('37YC')[0]
    place = lambda chains: (lambda a: np.c_[(a[:, :3] - centre) @ up.T, a[:, 3]])(atoms(chains))
    first = lambda chains, names: np.concatenate([np.full(len(atoms([c])), c.name in names) for c in chains])
    shell, fragments = [c for c in m if len(c.name) == 1], [c for c in m if len(c.name) == 2]
    v1, f1 = one_unit(place(shell), first(shell, ['1']), .40)
    v2, f2 = one_unit(place(fragments), first(fragments, ['1h', '1l']), .34)
    v, f, kind = np.r_[v1, v2], np.r_[f1, f2 + len(v1)], np.r_[np.zeros(len(v1)), np.ones(len(v2))]
    n = np.zeros_like(v)
    for k in range(3):
        np.add.at(n, f[:, k], np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]))
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    if (n * v).sum(1)[np.linalg.norm(v, axis=1) > 145].mean() < 0:
        f, n = f[:, ::-1], -n
    rotations = np.array([up @ r @ up.T for r in turns])
    whole = trimesh.Trimesh(np.concatenate([v @ r.T for r in rotations]), np.concatenate([f + i * len(v) for i in range(60)]), process=False)
    k = np.arange(96) + .5
    z, turn = 1 - 2 * k / 96, 2 * np.pi * k * (5 ** .5 - 1) / 2
    seen, weight = np.zeros(len(v)), np.zeros(len(v))
    for d in np.c_[np.sqrt(1 - z * z) * np.cos(turn), np.sqrt(1 - z * z) * np.sin(turn), z]:   # how much of the sky a point sees
        c = n @ d
        s = c > .02
        seen[s] += c[s] * ~whole.ray.intersects_any(v[s] + n[s] * .9, np.repeat(d[None], s.sum(), 0))
        weight[s] += c[s]
    light = seen / np.maximum(weight, 1e-6)
    f = f[(light > .004)[f].any(1)]                                                      # what no light reaches is never seen
    used, f = np.unique(f, return_inverse=True)
    v, n, light, kind = v[used], n[used], light[used], kind[used]
    parts = [struct.pack('<4sIII', b'UNIT', len(v), f.size, 60), (v * 32767 / 200).round().astype('<i2').tobytes(), (n * 127).round().astype(np.int8).tobytes(),
             np.c_[(light * 255).round(), kind * 255].astype(np.uint8).tobytes(), rotations.transpose(0, 2, 1).astype('<f4').tobytes(), f.reshape(-1).astype('<u2').tobytes()]
    data = b''.join(p + b'\0' * (-len(p) % 4) for p in parts)
    (ASSETS / 'models').mkdir(exist_ok=True)
    (ASSETS / 'models' / 'capsid.bin').write_bytes(data)
    print('capsid.bin:', f.size // 3, 'triangles, drawn 60 times,', len(data) // 1024, 'KB')


if __name__ == '__main__':
    signal()
    model()
