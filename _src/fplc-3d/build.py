"""Build the FPLC 3D trainer from src/.

    python3 build.py              the page on the lab site: virtual-lab/fplc-3d/index.html and three.min.js
    python3 build.py --artifact   one self-contained file for a Claude artifact: dist/index.html

Run "npm install" in this folder once: it fetches three.js 0.128.0, which the build copies and the tests use.
"""
import base64, hashlib, pathlib, shutil, sys

root = pathlib.Path(__file__).resolve().parent            # _src/fplc-3d
repo = root.parents[1]
artifact = '--artifact' in sys.argv

SEARCH = 'A 3D model of an FPLC chromatography system of the ÄKTA pure type. Students turn and zoom the instrument, tap a part to read what it does and what it is connected to, turn the valves and watch the liquid take another way. Light page with a grey header and one bright blue accent. Also called a virtual lab, 3D chromatography trainer or FPLC model.'
ABOUT = 'A 3D model of an FPLC system for protein purification: tap a part to see what it does, look inside the column, turn the valves and follow the liquid.'

page = (root / 'src' / 'page.html').read_text(encoding='utf-8')
for mark, name in (('/*SCENE*/', 'scene.js'), ('/*FLOW*/', 'flow.js'), ('/*PARTS*/', 'parts.js'), ('/*INSIDE*/', 'inside.js'), ('/*APP*/', 'app.js')):
    code = (root / 'src' / name).read_text(encoding='utf-8')
    assert '</script' not in code.lower(), name + ' must not contain a closing script tag'
    assert page.count(mark) == 1, mark
    page = page.replace(mark, code)

three = root / 'node_modules' / 'three' / 'build' / 'three.min.js'
assert three.is_file(), 'three.js is missing: run "npm install" in ' + str(root)
if artifact:
    # A Claude artifact is one file. It may load libraries from a CDN, so three.js comes from there, pinned by its hash.
    sri = 'sha384-' + base64.b64encode(hashlib.sha384(three.read_bytes()).digest()).decode()
    parts = {
        '<!--HEAD-->': '<title>FPLC 3D trainer</title>\n<meta name="claude:search" content="%s">\n'
                       '<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..800&display=swap" rel="stylesheet">' % SEARCH,
        '<!--BRAND-->': '<span class="brand">Sørensen lab</span>',
        '<!--WHERE-->': '<span class="where">Virtual lab</span>',
        '<!--THREE-->': '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js" integrity="%s" crossorigin="anonymous"></script>' % sri,
        '<!--THREE-NOTE-->': ', which this page loads from the jsDelivr CDN',
    }
    out = root / 'dist'
else:
    # On the lab site everything comes from the site itself: the font through the shared stylesheet, three.js from this folder.
    parts = {
        '<!--HEAD-->': '<title>FPLC 3D trainer – Sørensen lab</title>\n<meta name="description" content="%s">\n'
                       '<meta name="theme-color" content="#cfcfcc">\n'
                       '<link rel="icon" href="../../assets/images/favicon.svg" type="image/svg+xml">\n<link rel="stylesheet" href="../../assets/css/site.css?v=2">' % ABOUT,
        '<!--BRAND-->': '<a class="brand" href="../../index.html">Sørensen lab</a>',
        '<!--WHERE-->': '<a class="where" href="../../virtual-lab.html">Virtual lab</a>',
        '<!--THREE-->': '<script src="three.min.js"></script>',
        '<!--THREE-NOTE-->': ', served from this site',
    }
    out = repo / 'virtual-lab' / 'fplc-3d'
for mark, text in parts.items():
    assert page.count(mark) == 1, mark
    page = page.replace(mark, text)

out.mkdir(parents=True, exist_ok=True)
(out / 'index.html').write_text(page, encoding='utf-8')
if not artifact:
    shutil.copyfile(three, out / 'three.min.js')
print('built', (out / 'index.html').relative_to(repo), len(page.encode('utf-8')), 'bytes')
