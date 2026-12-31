"""Put changes from the lab editor into the sources: python3 editor/apply.py FILE   (the text that "Copy my changes" gives)

Writes rooms/*.json, src/stations.json and src/talks.json. Nothing is written when the text does not fit the lab as it is now.
Then rebuild, run the tests and look at the diff.
"""
import hashlib, json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parents[1]
files = {p.stem: p for p in (root / 'rooms').glob('*.json')}
load = lambda p: json.loads(p.read_text(encoding='utf-8'))


def save(p, value):
    text = re.sub(r'\[\n\s+(\d+),\n\s+(\d+)\n\s+\]', r'[\1, \2]', json.dumps(value, ensure_ascii=False, indent=2))
    p.write_text(text + '\n', encoding='utf-8'); print('wrote', p.relative_to(root))


text = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
new = json.loads(re.search(r'\{.*\}', text, re.S)[0])
build = (root / 'build.py').read_text(encoding='utf-8')
order = re.findall(r"'([\w-]+)'", re.search(r'ROOMS = \[(.*?)\]', build)[1])
stations, talks = load(root / 'src/stations.json'), load(root / 'src/talks.json')
base = hashlib.sha256(json.dumps([load(files['floor']), [load(files[r]) for r in order], stations, talks], sort_keys=True).encode()).hexdigest()[:8]
if new.get('base') != base and '--anyway' not in sys.argv:
    sys.exit(f"These changes were made on another version of the lab ({new.get('base')}, now {base}). Compare them by hand, or add --anyway to overwrite.")

assert set(new) <= {'base', 'rooms', 'stations', 'talks'}, 'unknown parts: ' + ', '.join(new)
sprites = set(re.findall(r'^(?:sprite|variant) (\S+)', '\n'.join(p.read_text(encoding='utf-8') for p in (root / 'art').glob('*.txt')), re.M))
for name, room in new['rooms'].items():
    was = load(files[name]); assert name in order, name
    assert [len(r) for r in room['rows']] == [len(r) for r in was['rows']], name + ' has another size'
    for o in room['objects'].values():
        assert set(o) <= {'sprite', 'name', 'text', 'station', 'role', 'tile'} and o['sprite'] in sprites, name + ': ' + str(o)
if 'stations' in new:
    assert [set(s) for s in new['stations']] == [{'id', 'name', 'short', 'text'}] * len(stations) and [s['id'] for s in new['stations']] == [s['id'] for s in stations], 'the editor only changes the texts of stations'
if 'talks' in new: assert set(new['talks']) == set(talks)
for name, room in new['rooms'].items(): save(files[name], {**load(files[name]), **room})
if 'stations' in new: save(root / 'src/stations.json', [{**was, **s} for was, s in zip(stations, new['stations'])])
if 'talks' in new: save(root / 'src/talks.json', new['talks'])
