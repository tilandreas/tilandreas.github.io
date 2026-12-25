"""Build the cryo-EM game from src/.

    python3 build.py              the page on the lab site: virtual-lab/cryo-em/index.html
    python3 build.py --artifact   one self-contained file for a private Claude artifact: dist/index.html

three.js 0.128.0 is the copy that the FPLC 3D trainer already serves, so there is nothing to install.
"""
import base64, hashlib, pathlib, sys

root = pathlib.Path(__file__).resolve().parent
repo = root.parents[1]
artifact = '--artifact' in sys.argv
three = repo / 'virtual-lab' / 'fplc-3d' / 'three.min.js'
assert three.is_file(), 'three.js is missing: ' + str(three)
SEARCH = ('A first-person 3D walk-through of cryo-EM: plunge-freezing a grid, clipping, screening, data collection, 2D classification, the 3D map and model building. A guided tour with no choices: the student stands at a lab bench and is led through a standard protocol, '
          'from cooling the ethane to plunging, then loads a Glacios microscope and zooms from the whole grid to a square, a hole and single proteins. A robot explains each step in speech bubbles, next to simulated pictures of good and bad ice. Dark teal room with gold labels. Also called a virtual lab or vitrification simulator.')
ABOUT = 'A guided 3D walk through cryo-EM for students: freeze a grid, load the microscope, collect data, and build a protein into its map.'
# only the font comes from the site: its stylesheet is made for the pages, and shares class names with this one
FONT = ''.join("@font-face { font-family: Outfit; font-display: swap; font-weight: 100 900; src: url(../../assets/fonts/%s.woff2) format('woff2'); unicode-range: %s; }\n" % f for f in (
    ('outfit-latin-ext', 'U+0100-02BA, U+1E00-1E9F, U+2020, U+20A0-20AB, U+20AD-20C0'), ('outfit-latin', 'U+0000-00FF, U+0131, U+0152-0153, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215')))
page = (root / 'src' / 'page.html').read_text(encoding='utf-8')
parts = {
    '<!--SPRITES-->': base64.b64encode((root / 'src' / 'particles.png').read_bytes()).decode(),
    '<!--VIEWS-->': base64.b64encode((root / 'src' / 'classes.png').read_bytes()).decode(),
    '<!--MAPS-->': base64.b64encode((root / 'src' / 'maps.bin').read_bytes()).decode(),
    '<!--MODEL-->': (root / 'src' / 'model.json').read_text(encoding='utf-8'),
    '<!--TURNS-->': (root / 'src' / 'classes.json').read_text(encoding='utf-8'),
}
if artifact:
    parts.update({
        '<!--HEAD-->': '<title>Cryo-EM: from grid to model</title>\n<meta name="claude:search" content="%s">\n<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600&display=swap" rel="stylesheet">' % SEARCH,
        '<!--WHERE-->': '',
        '<!--THREE-->': '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js" integrity="sha384-%s" crossorigin="anonymous"></script>' % base64.b64encode(hashlib.sha384(three.read_bytes()).digest()).decode(),
    })
    out = root / 'dist'
else:
    parts.update({
        '<!--HEAD-->': '<title>Cryo-EM: from grid to model – Sørensen lab</title>\n<meta name="description" content="%s">\n<link rel="icon" href="../../assets/images/favicon.svg" type="image/svg+xml">\n<style>\n%s</style>' % (ABOUT, FONT),
        '<!--WHERE-->': '<a class="where" href="../../virtual-lab.html">Virtual lab</a>',
        '<!--THREE-->': '<script src="../fplc-3d/three.min.js"></script>',
    })
    out = repo / 'virtual-lab' / 'cryo-em'
for mark, name in (('/*MODEL*/', 'model.js'), ('/*ICE*/', 'ice.js'), ('/*MAP*/', 'map.js'), ('/*BUILD*/', 'build.js'), ('/*SCENE*/', 'scene.js'), ('/*CLASSES*/', 'classes.js'), ('/*DIVE*/', 'dive.js'), ('/*APP*/', 'app.js')):
    code = (root / 'src' / name).read_text(encoding='utf-8')
    assert '</script' not in code.lower(), name
    parts[mark] = code
for mark, text in parts.items():
    assert page.count(mark) == 1, mark
    page = page.replace(mark, text)
out.mkdir(parents=True, exist_ok=True)
(out / 'index.html').write_text(page, encoding='utf-8')
print('built', (out / 'index.html').relative_to(repo), len(page.encode('utf-8')), 'bytes')
