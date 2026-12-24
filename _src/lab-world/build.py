"""Build the lab world: python3 build.py writes virtual-lab/lab/index.html.

One page, no libraries. The art (art/*.txt), the rooms (rooms/*.json) and the stations (src/stations.json) go into it as data.
"""
import json, pathlib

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
        'rooms': [json.loads(read('rooms', r + '.json')) for r in ROOMS], 'stations': json.loads(read('src', 'stations.json'))}
page = read('src', 'page.html')
for mark, text in (('/*DATA*/', json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')),
                   ('/*WORLD*/', read('src', 'world.js')), ('/*APP*/', read('src', 'app.js'))):
    assert page.count(mark) == 1, mark
    assert '</script' not in text.lower(), mark
    page = page.replace(mark, text)
out = repo / 'virtual-lab' / 'lab' / 'index.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(page, encoding='utf-8')
print('built', out.relative_to(repo), len(page.encode('utf-8')), 'bytes')
