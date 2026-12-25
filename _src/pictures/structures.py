"""Step 1: from two entries of the Protein Data Bank to shapes that render.py and landing.py can draw.

    python structures.py

Everything goes to work/. The shapes are surfaces (the atoms, blurred, cut at one level) and ribbons (from PyMOL).
37YC  the capsid of AAV2 with 60 antibody fragments; the entry holds only the variable domains of each fragment
8SK7  influenza hemagglutinin with three copies of a designed protein
"""
import gzip, os, pathlib, urllib.request
import gemmi, numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

WORK = pathlib.Path(__file__).resolve().parent / 'work'
WEIGHT = {'C': 6, 'N': 7, 'O': 8, 'S': 16}


def entry(code):
    """The model of an entry, fetched once."""
    f = WORK / f'{code}.cif.gz'
    if not f.exists():
        urllib.request.urlretrieve(f'https://files.rcsb.org/download/{code}.cif.gz', f)
    return gemmi.read_structure(str(f))


def atoms(chains):
    """x, y, z and weight of every atom but hydrogen and water."""
    return np.array([(a.pos.x, a.pos.y, a.pos.z, WEIGHT.get(a.element.name, 6)) for c in chains for r in c if r.name != 'HOH'
                     for a in r if a.element.name != 'H'], float)


def surface(name, a, blur=1.6, grid=.8, level=16, near=None):
    """Blur the atoms (in angstrom) and cut the density where `level` percent of it lies outside. With `near`, also keep the distance
    of every surface point to the nearest of those atoms."""
    lo = a[:, :3].min(0) - 8
    g = np.zeros(np.ceil((a[:, :3].max(0) + 8 - lo) / grid).astype(int), np.float32)
    f = (a[:, :3] - lo) / grid
    i = np.floor(f).astype(int)
    d = f - i
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1):
                part = (d[:, 0] if x else 1 - d[:, 0]) * (d[:, 1] if y else 1 - d[:, 1]) * (d[:, 2] if z else 1 - d[:, 2])
                np.add.at(g, (i[:, 0] + x, i[:, 1] + y, i[:, 2] + z), part * a[:, 3])
    g = gaussian_filter(g, blur / grid)
    v, t, _, _ = marching_cubes(g, np.percentile(g[g > g.max() * .05], level))
    v = v * grid + lo
    extra = {} if near is None else {'d': cKDTree(near[:, :3]).query(v, workers=-1)[0].astype(np.float32)}
    np.savez(WORK / f'{name}.npz', v=v.astype(np.float32), f=t.astype(np.int32), **extra)
    print(f'{name}: {len(t)} triangles')


def ribbons(file, parts, strands=None):
    """Ribbons drawn by PyMOL, in the coordinates of the model. `parts` is {name: chains}. `strands` is a list of
    (chains, first, last, 'S' or 'H'); without it PyMOL finds them itself."""
    import pymol2
    with pymol2.PyMOL() as p:
        c = p.cmd
        c.load(str(file), 'mol')
        c.hide('everything')
        if strands is None:
            c.dss('mol')
        else:
            c.alter('mol', "ss='L'")
            for chains, first, last, kind in strands:
                c.alter(f'mol and chain {chains} and resi {first}-{last}', f"ss='{kind}'")
            c.rebuild()
        for k, v in dict(cartoon_fancy_helices=0, cartoon_sampling=12, cartoon_loop_radius=.42, cartoon_oval_length=1.6, cartoon_oval_width=.42,
                         cartoon_rect_length=1.9, cartoon_rect_width=.5, cartoon_smooth_loops=1, cartoon_flat_sheets=1, cartoon_loop_quality=16).items():
            c.set(k, v)
        for name, chains in parts.items():
            c.hide('everything')
            c.show('cartoon', f'chain {chains}')
            c.set_view((1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1000, 0))   # PyMOL writes what the camera sees: look straight
            obj = WORK / f'{name}.obj'
            c.save(str(obj))
            lines = obj.read_text().splitlines()
            v = np.array([l.split()[1:] for l in lines if l.startswith('v ')], np.float32)
            n = np.array([l.split()[1:] for l in lines if l.startswith('vn')], np.float32)
            _, first, back = np.unique(np.c_[np.round(v, 3), np.round(n, 1)], axis=0, return_index=True, return_inverse=True)
            np.savez(WORK / f'{name}.npz', v=v[first], n=n[first], f=back.reshape(-1, 3).astype(np.int32))
            obj.unlink()
            print(f'{name}: ribbon')


def capsid():
    st = entry('37YC')
    m = st[0]
    shell = {c.name: c for c in m if len(c.name) == 1}                                  # 60 capsid proteins; an antibody chain has two letters
    assert len(shell) == 60
    ca = {k: np.array([r.find_atom('CA', '*').pos.tolist() for r in c if r.find_atom('CA', '*')]) for k, c in shell.items()}
    centre = np.mean([v.mean(0) for v in ca.values()], 0)

    def turn(p, q):                                                                      # the rotation that takes one protein onto another
        u, _, v = np.linalg.svd((p - centre).T @ (q - centre))
        return v.T @ np.diag([1, 1, np.sign(np.linalg.det(v.T @ u.T))]) @ u.T
    R = {k: turn(ca['1'], ca[k]) for k in ca}
    middle = {k: atoms([m[k + 'h'], m[k + 'l']])[:, :3].mean(0) - centre for k in shell}
    next_ = min((k for k in middle if k != '1'), key=lambda k: np.linalg.norm(middle['1'] - middle[k]))
    assert abs(np.degrees(np.arccos((np.trace(R[next_]) - 1) / 2)) - 72) < .1             # the neighbours stand around a fivefold axis
    ring = [min(R, key=lambda k: abs(R[k] - np.linalg.matrix_power(R[next_], n)).max()) for n in range(5)]
    z = sum(middle[k] for k in ring)
    z /= np.linalg.norm(z)
    x = np.cross([0, 0, 1.], z)
    x /= np.linalg.norm(x)
    up = np.stack([x, np.cross(z, x), z])                                                # turns that axis upwards

    def place(a):
        return np.c_[(a[:, :3] - centre) @ up.T, a[:, 3]]
    cap, fab = place(atoms(shell.values())), place(atoms(c for c in m if len(c.name) == 2))
    np.savez(WORK / 'atoms.npz', cap=cap, fab=fab)
    np.savez(WORK / 'frame.npz', centre=centre, up=up, turns=np.array([R[k] for k in sorted(R)]))
    surface('capsid', cap, grid=1.15, near=fab)
    surface('fragments', fab, grid=1.15)
    surface('capsid-close', cap[(np.hypot(cap[:, 0], cap[:, 1]) < 128) & (cap[:, 2] > 30)], blur=1.45, grid=.75, level=20)

    five = gemmi.Structure()                                                             # the ring of five as a small model of its own
    five.add_model(gemmi.Model(1))
    for n, k in enumerate(ring):
        for kind, names in (('h', 'HIJKO'), ('l', 'LMNPQ')):
            c = m[k + kind].clone()
            c.name = names[n]
            for r in c:
                for a in r:
                    a.pos = gemmi.Position(*(up @ (np.array(a.pos.tolist()) - centre)))
            five[0].add_chain(c)
    five.setup_entities()
    five.write_pdb(str(WORK / 'ring.pdb'))
    surface('ring-shell', atoms(five[0]), blur=1.7, level=10)
    heavy, light, kinds = 'H+I+J+K+O', 'L+M+N+P+Q', []
    for start, end, kind in [(s.start, s.end, 'S') for sh in st.sheets for s in sh.strands] + [(h.start, h.end, 'H') for h in st.helices]:
        chains = {'Ah': heavy, 'Al': light}.get(start.chain_name)                        # strands and helices as deposited, the same for all five
        if chains:
            kinds.append((chains, start.res_id.seqid.num, end.res_id.seqid.num, kind))
    ribbons(WORK / 'ring.pdb', {'ring-heavy': heavy, 'ring-light': light}, kinds)


def binder():
    m = entry('8SK7')[0]
    target, designed = atoms(c for c in m if c.name not in 'XYZ'), atoms(c for c in m if c.name in 'XYZ')
    surface('hemagglutinin', target, grid=.9, level=22)
    surface('designed-shell', designed, blur=1.7, level=10)
    ribbons(WORK / '8SK7.cif.gz', {'designed': 'X+Y+Z'})


if __name__ == '__main__':
    WORK.mkdir(exist_ok=True)
    capsid()
    binder()
