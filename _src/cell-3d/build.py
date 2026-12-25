"""Build the 3D cell from src/.

    python3 build.py              the page on the lab site: virtual-lab/cell-3d/index.html
    python3 build.py --artifact   one self-contained file for a Claude artifact: dist/index.html

three.js 0.128.0 is the copy that the FPLC 3D trainer already serves, so there is nothing to install.
"""
import base64, hashlib, pathlib, sys

root = pathlib.Path(__file__).resolve().parent            # _src/cell-3d
repo = root.parents[1]
artifact = '--artifact' in sys.argv
three = repo / 'virtual-lab' / 'fplc-3d' / 'three.min.js'
assert three.is_file(), 'three.js is missing: ' + str(three)

SEARCH = 'A 3D model of an animal cell, cut open. Turn and zoom the cell, and tap a part to read what it does. Realistic soft-lit organelles on a deep teal background, with a card of short texts. Also called a virtual cell, cell explorer or cell anatomy model.'
ABOUT = 'A 3D model of an animal cell: turn it, zoom in and tap a part to see what it does.'

page = (root / 'src' / 'page.html').read_text(encoding='utf-8')
for name in ('shapes', 'anatomy', 'view', 'film', 'nucleus', 'rer', 'golgi', 'surface', 'words', 'app'):
    code = (root / 'src' / (name + '.js')).read_text(encoding='utf-8')
    mark = '/*%s*/' % name.upper()
    assert '</script' not in code.lower(), name + ' must not contain a closing script tag'
    assert page.count(mark) == 1, mark
    page = page.replace(mark, code)

if artifact:
    sri = 'sha384-' + base64.b64encode(hashlib.sha384(three.read_bytes()).digest()).decode()
    parts = {
        '<!--HEAD-->': '<title>The cell in 3D</title>\n<meta name="claude:search" content="%s">\n'
                       '<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600&display=swap" rel="stylesheet">' % SEARCH,
        '<!--BRAND-->': '<span class="brand">Sørensen lab</span>',
        '<!--WHERE-->': '',
        '<!--THREE-->': '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js" integrity="%s" crossorigin="anonymous"></script>' % sri,
    }
    out = root / 'dist'
else:
    parts = {
        '<!--HEAD-->': '<title>The cell in 3D – Sørensen lab</title>\n<meta name="description" content="%s">\n'
                       '<link rel="icon" href="../../assets/images/favicon.svg" type="image/svg+xml">\n<link rel="stylesheet" href="../../assets/css/site.css">' % ABOUT,
        '<!--BRAND-->': '<a class="brand" href="../../index.html">Sørensen lab</a>',
        '<!--WHERE-->': '<a class="where" href="../../virtual-lab.html">Virtual lab</a>',
        '<!--THREE-->': '<script src="../fplc-3d/three.min.js"></script>',
    }
    out = repo / 'virtual-lab' / 'cell-3d'
for mark, text in parts.items():
    assert page.count(mark) == 1, mark
    page = page.replace(mark, text)
out.mkdir(parents=True, exist_ok=True)
(out / 'index.html').write_text(page, encoding='utf-8')
print('built', (out / 'index.html').relative_to(repo), len(page.encode('utf-8')), 'bytes')
