# Pictures: sources

How the structures on the landing page and the Research page are drawn, so that the next one can be drawn in the same style.
GitHub Pages does not publish this folder.

## The rule

What nature made is pale grey. One accent colour, blue, marks the part being studied or designed. The ground is micrograph grey, `#cfcfcc`.
To change the accent, change it everywhere: `ACCENT` with its two lighter tones in `render.py` (then draw the pictures again), `--accent` in
`assets/css/site.css` and in `_src/fplc-3d/src/page.html` (then build that page), `assets/images/favicon.svg`, `data-low` and `data-high` in
`index.html` (the inner and the outer blue of the virus on the landing page), and a new screenshot for `landing-still.webp`.

## What is shown

| Made by | File on the site | What it is |
|---|---|---|
| `landing.py` | `assets/models/capsid.bin`, `assets/images/landing-signal.webp` | The AAV2 capsid with 60 antibody fragments as a small 3D model, and what an electron microscope would record of it. `assets/js/landing.js` draws both and adds the noise |
| `render.py ring` | `research-structural-biology` | Five antibody fragments around a fivefold axis of the capsid |
| `render.py binder` | `research-protein-design` | Three copies of a designed protein on influenza hemagglutinin |
| `render.py footprint` | `research-gene-therapy` | The capsid; colour where a surface point is within about 5 Å of an antibody atom |

`assets/images/landing-still.webp` is a screenshot of the virus after the noise has cleared, for browsers that cannot draw it.

The structures are public entries by other groups and stand in for the lab's own:

- PDB 37YC, AAV2 with human Fab #2-2, cryo-EM, 2.23 Å. Zachary et al., Mol Ther Adv 2026. The entry holds only the variable domains
  of each Fab (124 of 254 and 109 of 240 residues), so a caption has to say so.
- PDB 8SK7, influenza hemagglutinin with the designed binder HA_20, cryo-EM, 2.93 Å. Watson et al., Nature 2023.

PDB files are in the public domain (CC0). Name the entry and its paper in the caption all the same. The landing page has no text but the
lab's name and the menu, because the owner wants it so; the credit for its picture, and that its micrograph is simulated, stand in the last
caption of the Research page. Keep them there.

## Draw them again

    python3.13 -m venv venv && venv/bin/pip install -r requirements.txt     # about 450 MB, mostly Blender
    venv/bin/python structures.py    # fetches the two entries; shapes go to work/
    venv/bin/python landing.py       # the model and the signal of the landing page
    venv/bin/python render.py ring   # also: binder, footprint; two to six minutes each on four cores
    venv/bin/python export.py        # writes the WebP files of the Research page into assets/images/

Add a size and a number of samples for a quick look: `venv/bin/python render.py ring 560 420 6`; delete such a draft before `export.py`, which
takes what is in `work/`. Neither `work/` nor `venv/` is committed. `export.py` prints the size of every file; a new drawing can differ by a
pixel or two, so set `srcset`, `width` and `height` in `research.html` to what it prints.

## Another structure

Give `structures.py` the entry: one `surface()` for the part that stays grey, `ribbons()` and a second `surface()` for the part that gets
the colour. Then copy the function in `render.py` that comes closest, usually `binder()`. Turn a molecule, never mirror it: the matrix
that places it must have determinant +1.
