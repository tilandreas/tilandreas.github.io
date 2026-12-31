"""Build the lab world: python3 build.py writes virtual-lab/lab/index.html.

python3 build.py --editor writes dist/editor.html, the lab editor: the same page with editor/ around it, in one file.

python3 build.py --preview writes dist/preview.html: the same page, with the stylesheet, the fonts and the links to
the site folded in, so that it stands alone as the private page the lab tries a change on before it goes live.

The 3D view needs three.js r128: the page loads the copy that the FPLC trainer already serves, the preview has it inside, and
the editor goes without and shows the lab from above. The art (art/*.txt), the rooms (rooms/*.json) and the stations (src/stations.json) go into it as data.
"""
import base64, hashlib, json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent            # _src/lab-world
repo = root.parents[1]
ROOMS = ['write-up', 'mol-bio', 'growth', 'cold-room', 'gel-room', 'em-suite']


def read(*p): return (root.joinpath(*p)).read_text(encoding='utf-8')


def art():
    """The palette and every sprite as rows of palette characters. See README.md for the format."""
    lines = [l.split() for l in read('art', 'palette.txt').splitlines() if l and not l.startswith('#')]
    palette = {l[0]: l[1] for l in lines}
    sprites, name = {}, None
    for f in sorted((root / 'art').glob('*.txt')):
        if f.name == 'palette.txt': continue
        for line in f.read_text(encoding='utf-8').splitlines():
            word = line.split()
            if not line or line.startswith('#'): name = None
            elif word[0] == 'sprite': name = word[1]; size = word[2]; sprites[name] = []
            elif word[0] == 'mirror': sprites[word[1]] = [r[::-1] for r in sprites[word[2]]]
            elif word[0] == 'variant':
                swap = dict(w.split('=') for w in word[3:]); line_colour = swap.pop('outline', None)
                rows = [''.join(swap.get(c, c) for c in r) for r in sprites[word[2]]]
                sprites[word[1]] = outline(rows, line_colour) if line_colour else rows
            else:
                sprites[name].append(line)
                w, h = map(int, size.split('x'))
                assert len(line) == w and len(sprites[name]) <= h, f'{f.name}: {name} is not {size}'
    sprites = {k: v for k, v in sprites.items() if not k.startswith('body-')}
    for k, rows in sprites.items():
        assert set(''.join(rows)) <= set(palette) | {'.'}, k + ' uses a colour that is not in the palette'
    return palette, sprites


def outline(rows, colour):
    at = lambda x, y: 0 <= y < len(rows) and 0 <= x < len(rows[0]) and rows[y][x] != '.'
    return [''.join(colour if c == '.' and (at(x - 1, y) or at(x + 1, y) or at(x, y - 1) or at(x, y + 1)) else c
                    for x, c in enumerate(r)) for y, r in enumerate(rows)]


palette, sprites = art()
data = {'palette': palette, 'sprites': sprites, 'floor': json.loads(read('rooms', 'floor.json')),
        'rooms': [json.loads(read('rooms', r + '.json')) for r in ROOMS], 'stations': json.loads(read('src', 'stations.json')),
        'talks': json.loads(read('src', 'talks.json')),
        'cloning': json.loads(read('src', 'cloning.json')), 'expression': json.loads(read('src', 'expression.json')),
        'look': json.loads(read('src', 'look.json'))}
page = read('src', 'page.html')
for mark, text in (('/*DATA*/', json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')),
                   ('/*WORLD*/', read('src', 'world.js')), ('/*BENCH*/', read('src', 'bench.js')),
                   ('/*CLONING*/', read('src', 'cloning.js')), ('/*EXPRESSION*/', read('src', 'expression.js')),
                   ('/*MODELS*/', read('src', 'models.js')), ('/*POV*/', read('src', 'pov.js')), ('/*PLASMID3D*/', read('src', 'plasmid3d.js')), ('/*FLASK3D*/', read('src', 'flask3d.js')), ('/*INTRO*/', read('src', 'intro.js')), ('/*APP*/', read('src', 'app.js'))):
    assert page.count(mark) == 1, mark
    assert '</script' not in text.lower(), mark
    page = page.replace(mark, text)


def write(out, page):
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page, encoding='utf-8')
    print('built', out.relative_to(repo), len(page.encode('utf-8')), 'bytes')


def put(old, new):
    global page
    assert page.count(old) == 1, old
    page = page.replace(old, new)


THREE = '<script src="../fplc-3d/three.min.js"></script>'   # the copy the FPLC trainer already serves


def standalone(three=''):
    """One file that needs nothing beside it: the site's stylesheet and fonts go in, links to the site become full addresses."""
    css = (repo / 'assets/css/site.css').read_text(encoding='utf-8')
    font = lambda m: 'url(data:font/woff2;base64,' + base64.b64encode((repo / 'assets/fonts' / m[1]).read_bytes()).decode() + ')'
    put('<link rel="stylesheet" href="../../assets/css/site.css?v=2">', '<style>' + re.sub(r'url\(\.\./fonts/([^)]+)\)', font, css) + '</style>')
    put('<link rel="icon" href="../../assets/images/favicon.svg" type="image/svg+xml">\n', '')
    put(THREE, three)
    global page
    page = page.replace('../../index.html', 'https://soerensenlab.com/').replace('../../virtual-lab.html', 'https://soerensenlab.com/virtual-lab.html').replace('../fplc-3d/', 'https://soerensenlab.com/virtual-lab/fplc-3d/').replace('../cryo-em/', 'https://soerensenlab.com/virtual-lab/cryo-em/')
    assert '"../' not in page


if '--editor' in sys.argv:
    standalone()
    put('<title>Lab world – Sørensen lab</title>', '<title>Lab editor – Sørensen lab</title>\n<meta name="claude:search" content="' + 'A visual editor for the lab world, a pixel art lab seen from above. Drag furniture between squares, add or remove it, edit the texts, walk through the result and copy the changes. Also called a map editor or level editor.' + '">')
    base = hashlib.sha256(json.dumps([data[k] for k in ('floor', 'rooms', 'stations', 'talks')], sort_keys=True).encode()).hexdigest()[:8]
    put('<main>', read('editor', 'editor.html') + '\n<main id="lab" hidden>')
    put('<script type="application/json" id="data">', '<script>window.LAB_NO_INTRO = 1;</script>\n<script type="application/json" id="data">')
    put('</body>', '<script>/*MODEL*/</script>\n<script>window.LAB_BASE = "' + base + '";\n/*EDITOR*/</script>\n</body>')
    put('/*MODEL*/', read('editor', 'model.js')); put('/*EDITOR*/', read('editor', 'editor.js'))
    write(root / 'dist' / 'editor.html', page)
elif '--preview' in sys.argv:
    standalone('<script>' + (repo / 'virtual-lab/fplc-3d/three.min.js').read_text(encoding='utf-8') + '</script>')
    put('<title>Lab world – Sørensen lab</title>', '<title>Lab world – Sørensen lab</title>\n<meta name="claude:search" content="' + 'A small protein lab to walk through in 3D, with the student in view. It fills the window under the banner, with a button for full screen. Walk between rooms, look at the machines, and work at the benches for cloning and protein expression, where a plasmid or a culture flask hovers in 3D beside the text. A button switches to a pixel art map from above. Also called a virtual lab or lab game.' + '">')
    write(root / 'dist' / 'preview.html', page)
else:
    write(repo / 'virtual-lab' / 'lab' / 'index.html', page)
