"""Make src/model.json: what the model building scene needs, from the published structure 7A4M.

    python3 tools/model.py 7A4M.pdb 28 40 34 120     (amino acids 28 to 40; number 34 turned by 120 degrees)
    needs numpy, scipy and scikit-image; get the file from files.rcsb.org

trace     the C-alpha atoms of one copy, centred like the maps, with a mark for the helices
rama      the backbone angles phi and psi of every amino acid of that copy
zoom      a piece of one helix, turned so that it lies along x: its atoms and bonds, the net of the map around it (2.7
          angstrom, calculated from all atoms), and the same piece with the sequence slipped by one and by two
score     how many of the side chain atoms lie inside the net, for each of these and for one side chain turned wrongly
"""
import json, pathlib, sys
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

RES, STEP, FIRST, LAST = 2.7, 0.5, int(sys.argv[2]) if len(sys.argv) > 2 else 89, int(sys.argv[3]) if len(sys.argv) > 3 else 101
WEIGHT = {'C': 6, 'N': 7, 'O': 8, 'S': 16}
ONE = dict(ALA='A', ARG='R', ASN='N', ASP='D', CYS='C', GLN='Q', GLU='E', GLY='G', HIS='H', ILE='I', LEU='L', LYS='K', MET='M', PHE='F', PRO='P', SER='S', THR='T', TRP='W', TYR='Y', VAL='V')
atoms, helix, ops = {}, [], {}
for line in open(sys.argv[1]):
    if line.startswith('ATOM') and line[21] == 'A' and line[16] in ' A' and line[76:78].strip() in WEIGHT:
        atoms.setdefault(int(line[22:26]), {'type': ONE[line[17:20]], 'at': {}})['at'][line[12:16].strip()] = np.array([float(line[30:38]), float(line[38:46]), float(line[46:54])])
    elif line.startswith('HELIX'):
        helix.append((int(line[21:25]), int(line[33:37])))
    elif line.startswith('REMARK 350   BIOMT'):
        ops.setdefault(int(line[19:23]), []).append([float(v) for v in line[23:].split()])
numbers = sorted(atoms); print(''.join(atoms[n]['type'] for n in numbers), 'from', numbers[0]); print('helices', helix)
rot = [np.array(m)[:, :3] for m in ops.values()]; move = [np.array(m)[:, 3] for m in ops.values()]
flat = np.array([p for n in numbers for p in atoms[n]['at'].values()]); w = np.array([WEIGHT[k[0]] for n in numbers for k in atoms[n]['at']])
centre = np.concatenate([flat @ r.T + t for r, t in zip(rot, move)]).mean(0)
for n in numbers:
    for k in atoms[n]['at']: atoms[n]['at'][k] = atoms[n]['at'][k] - centre
flat = flat - centre; full = np.concatenate([flat @ r.T for r in rot]); weights = np.tile(w, 24)


def angle(a, b, c, d):
    x, y, z = b - a, c - b, d - c; n, m = np.cross(x, y), np.cross(y, z)
    return float(np.degrees(np.arctan2(np.linalg.norm(y) * (x @ m), n @ m)))


rama = []
for n in numbers[1:-1]:
    if n - 1 in atoms and n + 1 in atoms:
        p, q, s = atoms[n - 1]['at'], atoms[n]['at'], atoms[n + 1]['at']
        rama.append([round(angle(p['C'], q['N'], q['CA'], q['C'])), round(angle(q['N'], q['CA'], q['C'], s['N']))])

part = [n for n in numbers if FIRST <= n <= LAST]
middle = np.mean([atoms[n]['at']['CA'] for n in part], 0)
u = np.linalg.svd(np.array([atoms[n]['at']['CA'] for n in part]) - middle)[2]; u[2] = np.cross(u[0], u[1])


def frame(at):
    a = at['CA']; x = at['C'] - a; x /= np.linalg.norm(x); z = np.cross(x, at['N'] - a); z /= np.linalg.norm(z); return a, np.array([x, np.cross(z, x), z])


def piece(slip):
    """The backbone stays; every side chain comes from the amino acid slip places further on."""
    out = []
    for n in part:
        here, there = atoms[n]['at'], atoms[n + slip]['at']; a, f = frame(here); b, g = frame(there)
        at = {k: here[k] for k in ('N', 'CA', 'C', 'O')}
        for k, p in there.items():
            if k not in at and k != 'OXT': at[k] = a + ((p - b) @ g.T) @ f
        out.append((atoms[n + slip]['type'], at))
    return out


def export(res):
    pts, el, who, bonds, names = [], [], [], [], []
    for i, (_, at) in enumerate(res):
        for k, p in at.items(): pts.append((p - middle) @ u.T); el.append(k[0]); who.append(i); names.append(k)
    d = np.array(pts)
    for i in range(len(d)):
        for j in range(i):
            if np.linalg.norm(d[i] - d[j]) < 1.95 and (who[i] == who[j] or {names[i], names[j]} == {'C', 'N'}): bonds.append([j, i])
    return {'letters': ''.join(t for t, _ in res), 'xyz': np.round(d, 2).ravel().tolist(), 'el': ''.join(el), 'who': who, 'names': names, 'bonds': bonds}


# the map around the piece
ends = np.array([p for n in part for p in atoms[n]['at'].values()]); lo, hi = ends.min(0) - 7, ends.max(0) + 7; shape = np.ceil((hi - lo) / STEP).astype(int) + 1
f = (full - lo) / STEP; ok = np.all((f > 0) & (f < shape - 2), 1); f, ww = f[ok], weights[ok]; i = np.floor(f).astype(int); d = f - i; vol = np.zeros(shape)
for a in (0, 1):
    for b in (0, 1):
        for c in (0, 1): np.add.at(vol, (i[:, 0] + a, i[:, 1] + b, i[:, 2] + c), ww * abs(1 - a - d[:, 0]) * abs(1 - b - d[:, 1]) * abs(1 - c - d[:, 2]))
vol = gaussian_filter(vol, 0.225 * RES / STEP)
value = lambda p: map_coordinates(vol, ((np.atleast_2d(p) - lo) / STEP).T, order=1)
cut = 0.36 * np.median(value(ends))
score = lambda pts: round(100 * float(np.mean(value(pts) > cut)))
side = lambda res: np.array([p for _, at in res for k, p in at.items() if k not in ('N', 'CA', 'C', 'O', 'CB')])
v, t, _, _ = marching_cubes(vol, cut, spacing=(STEP,) * 3); v = v + lo
near = cKDTree(ends).query(v)[0] < 2.4; other = cKDTree(np.array([p for n in numbers if n not in part for p in atoms[n]['at'].values()] + [p for r in rot[1:] for p in flat @ r.T])).query(v)[0]
keep = near & (cKDTree(ends).query(v)[0] <= other + 0.2); t = t[keep[t].all(1)]; used, t = np.unique(t, return_inverse=True); t = t.reshape(-1, 3); v = (v[used] - middle) @ u.T
edges = {tuple(sorted(e)) for tri in t for e in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0]))}
right = piece(0); scores = {str(s): score(side(piece(s))) for s in (0, 1, 2, 3)}


def turned(k, deg):
    """The right piece, with the side chain of amino acid k turned about its first bond."""
    res = [(t_, dict(at)) for t_, at in right]; at = res[k][1]; a, b = at['CA'], at['CB']; n = (b - a) / np.linalg.norm(b - a); th = np.radians(deg)
    for name in at:
        if name not in ('N', 'CA', 'C', 'O', 'CB'):
            p = at[name] - b; at[name] = b + p * np.cos(th) + np.cross(n, p) * np.sin(th) + n * (n @ p) * (1 - np.cos(th))
    return res


print('piece', right and ''.join(t_ for t_, _ in right), 'side chain atoms in the map, by slip', scores)
for k, (ty, at) in enumerate(right):
    if ty in 'FWYLHMRKEQ':
        pts = lambda deg: np.array([p for name, p in turned(k, deg)[k][1].items() if name not in ('N', 'CA', 'C', 'O', 'CB')])
        print(part[k], ty, 'right', score(pts(0)), 'turned 120', score(pts(120)), 'turned 240', score(pts(240)))
if len(sys.argv) > 4:
    k, deg = part.index(int(sys.argv[4])), int(sys.argv[5])
    wrong = score(np.array([p for name, p in turned(k, deg)[k][1].items() if name not in ('N', 'CA', 'C', 'O', 'CB')]))
    data = {'trace': np.round([atoms[n]['at']['CA'] for n in numbers], 1).ravel().tolist(), 'helix': ''.join('1' if any(a <= n <= b for a, b in helix) else '0' for n in numbers), 'rama': rama,
            'sequence': ''.join(atoms[n]['type'] for n in range(FIRST - 4, LAST + 7)), 'zoom': [export(piece(s)) for s in (0, 1, 2)], 'net': np.round(v, 2).ravel().tolist(), 'lines': [int(q) for e in sorted(edges) for q in e],
            'turn': [k, deg], 'score': {'slip': [scores['0'], scores['1'], scores['2']], 'whole': score(side(turned(k, deg))), 'one': wrong}}
    out = pathlib.Path(__file__).resolve().parents[1] / 'src' / 'model.json'; out.write_text(json.dumps(data, separators=(',', ':')) + '\n'); print(out.stat().st_size, 'bytes,', len(v), 'points and', len(edges), 'lines in the net', data['score'])
