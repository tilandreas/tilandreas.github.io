"""Step 3: from the large pictures in work/ to the files the site uses.

    python export.py            writes into ../../assets/images/
"""
import pathlib
from PIL import Image
from structures import WORK

OUT = pathlib.Path(__file__).resolve().parents[2] / 'assets' / 'images'


def save(im, name, width, quality):
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS) if width < im.width else im
    im.save(OUT / f'{name}.webp', quality=quality, alpha_quality=88, method=6)
    print(f'{name}.webp', im.size, (OUT / f'{name}.webp').stat().st_size // 1024, 'KB')


# the three pictures of the Research page: the empty margin is cut off, the background stays transparent
for source, name, cut_sides, large, small in (('ring', 'research-structural-biology', False, 2600, 1400), ('binder', 'research-protein-design', True, 1340, 700),
                                              ('footprint', 'research-gene-therapy', True, 1876, 940)):
    if (WORK / f'{source}.png').exists():
        im = Image.open(WORK / f'{source}.png').convert('RGBA')
        x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
        im = im.crop((max(0, x0 - 6), max(0, y0 - 6), min(im.width, x1 + 6), min(im.height, y1 + 6)) if cut_sides else (0, max(0, y0 - 6), im.width, im.height))
        save(im, name, large, 74 if source == 'ring' else 81)
        save(im, name + '-small', small, 80)
