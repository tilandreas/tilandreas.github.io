"""Build the cryo-EM game from src/ into one file for a private Claude artifact: dist/index.html

    python3 build.py

Uses the three.js 0.128.0 of the FPLC trainer: run "npm install" in _src/fplc-3d once. The game is a sample that the
lab is still trying out, so nothing is written to virtual-lab/ and nothing is published on the site.
"""
import base64, hashlib, pathlib

root = pathlib.Path(__file__).resolve().parent
three = root.parent / 'fplc-3d' / 'node_modules' / 'three' / 'build' / 'three.min.js'
assert three.is_file(), 'three.js is missing: run "npm install" in _src/fplc-3d'
SEARCH = ('A first-person 3D walk-through of cryo-EM: plunge-freezing a grid, clipping, screening, data collection, 2D classification, the 3D map and model building. A guided tour with no choices: the student stands at a lab bench and is led through a standard protocol, '
          'from cooling the ethane to plunging, then loads a Glacios microscope and zooms from the whole grid to a square, a hole and single proteins. A robot explains each step in speech bubbles, next to simulated pictures of good and bad ice. Dark teal room with gold labels. Also called a virtual lab or vitrification simulator.')
page = (root / 'src' / 'page.html').read_text(encoding='utf-8')
parts = {
    '<!--HEAD-->': '<title>Cryo-EM: from grid to model</title>\n<meta name="claude:search" content="%s">\n<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600&display=swap" rel="stylesheet">' % SEARCH,
    '<!--SPRITES-->': base64.b64encode((root / 'src' / 'particles.png').read_bytes()).decode(),
    '<!--VIEWS-->': base64.b64encode((root / 'src' / 'classes.png').read_bytes()).decode(),
    '<!--MAPS-->': base64.b64encode((root / 'src' / 'maps.bin').read_bytes()).decode(),
    '<!--MODEL-->': (root / 'src' / 'model.json').read_text(encoding='utf-8'),
    '<!--TURNS-->': (root / 'src' / 'classes.json').read_text(encoding='utf-8'),
    '<!--THREE-->': '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js" integrity="sha384-%s" crossorigin="anonymous"></script>' % base64.b64encode(hashlib.sha384(three.read_bytes()).digest()).decode(),
}
for mark, name in (('/*MODEL*/', 'model.js'), ('/*ICE*/', 'ice.js'), ('/*MAP*/', 'map.js'), ('/*BUILD*/', 'build.js'), ('/*SCENE*/', 'scene.js'), ('/*CLASSES*/', 'classes.js'), ('/*DIVE*/', 'dive.js'), ('/*APP*/', 'app.js')):
    code = (root / 'src' / name).read_text(encoding='utf-8')
    assert '</script' not in code.lower(), name
    parts[mark] = code
for mark, text in parts.items():
    assert page.count(mark) == 1, mark
    page = page.replace(mark, text)
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist' / 'index.html').write_text(page, encoding='utf-8')
print('built dist/index.html,', len(page.encode('utf-8')), 'bytes')
