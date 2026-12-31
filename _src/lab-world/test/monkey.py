"""Play the lab at random and look for what breaks: python3 test/monkey.py pov|map mouse|touch [seed] [seconds]
After every step: no error, nothing covered or scrolled away, one thing open at a time, the keys go somewhere, and the student stands where one can stand.
It prints the steps that led to a problem. The same seed plays the same game, as far as the speed of the computer allows."""
import sys, pathlib, random, time
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'fplc-3d' / 'test')); sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright, Error


def new_context(b, **kw):   # the lab's tests start inside the lab; test/intro.py plays the opening scene
    c = b.new_context(**kw); c.add_init_script('window.LAB_NO_INTRO = 1'); return c
from common import serve, chrome
from lab import broken
view, hand = sys.argv[1:3]; seed = int(sys.argv[3]) if len(sys.argv) > 3 else 1; seconds = float(sys.argv[4]) if len(sys.argv) > 4 else 50
touch = hand == 'touch'; dice = random.Random(seed); steps, fails, count = [], [], 0
seen = {}   # how often each kind of moment was reached: a monkey that never opens a bench proves nothing about benches
SIZES = [(390, 664), (360, 560), (750, 300), (844, 340), (768, 954)] if touch else [(1000, 560), (1280, 640), (720, 760), (560, 400)]
STATE = """() => { const W = LabWorld, b = document.body.classList, vis = i => { const e = document.getElementById(i); return !!e && e.getClientRects().length > 0; };
  return { talk: !!W.talk(), talkBox: vis('talk'), scene: !!W.scene(), battle: vis('battle'), panel: document.getElementById('panel').open, talking: b.contains('talking'), inScene: b.contains('scene'), mode: W.mode(),
    pov: vis('pov'), view: vis('view'), arena: vis('arena'), world: vis('world'), at: [W.me.x, W.me.y], stands: W.floor.walkable(W.me.x, W.me.y), focus: document.activeElement ? document.activeElement.tagName + '#' + document.activeElement.id : null,
    staged: W.mode() === 'pov' && !!W.pov().staged(), busy: W.busy(), full: b.contains('fuller'), url: location.pathname }; }"""


def wrong(s, errs, p):
    """what must never be, in words"""
    out = list(errs)
    if s['talk'] != s['talkBox'] or s['talk'] != s['talking']: out.append('a text is half open')
    if s['scene'] != s['battle'] or s['scene'] != s['inScene']: out.append('a bench is half open')
    if s['talk'] + s['scene'] + s['panel'] > 1: out.append('two things are open at once')
    if not s['stands']: out.append('the student stands in something')
    if s['world'] and s['pov'] + s['view'] + s['arena'] != 1: out.append('not exactly one picture shows')
    if s['staged'] and not s['scene'] and not s['busy']: out.append('the camera stayed at the bench')
    return out + broken(p)


with sync_playwright() as pw:
    b = chrome(pw); w, h = SIZES[0]
    ctx = new_context(b, viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=0.3 if view == 'pov' else 0.5); ctx.set_default_timeout(4000)
    p = ctx.new_page(); errs = []; p.route('**/*', serve)
    p.on('console', lambda m: m.type == 'error' and errs.append('console: ' + m.text[:200])); p.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)[:300]))
    p.goto('http://local.test/virtual-lab/lab/' + ('#map' if view == 'map' else ''), timeout=40000); p.wait_for_function('window.LabWorld'); p.evaluate("LabWorld.pov() && LabWorld.pov().pace(6)")

    def press_button():
        """any button one can see and reach"""
        q = p.evaluate("""r => { const l = [...document.querySelectorAll('button, summary, a.btn, a.tag')].filter(e => { if (!e.getClientRects().length || e.checkVisibility && !e.checkVisibility() || e.disabled || e.id === 'forget' && Math.random() < .8 || e.matches('a.btn')) return false;
              const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, at = document.elementFromPoint(x, y); return x > 0 && y > 0 && x < innerWidth && y < innerHeight && at && e.contains(at); });
            if (!l.length) return null; const e = l[Math.floor(r * l.length)], b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, (e.textContent.trim() || e.id || e.dataset.d).slice(0, 34)]; }""", dice.random())
        if not q: return 'no button'
        (p.touchscreen.tap if touch else p.mouse.click)(q[0], q[1]); return 'press ' + q[2]
    def picture():
        r = p.evaluate("(() => { const c = [...document.querySelectorAll('#world canvas')].find(e => e.getClientRects().length); if (!c) return null; const r = document.getElementById('world').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
        if not r: return 'no picture'
        x, y = r[0] + r[2] * dice.random(), r[1] + r[3] * dice.random(); (p.touchscreen.tap if touch else p.mouse.click)(x, y); return f'tap the picture at {x:.0f},{y:.0f}'
    def drag():
        r = p.evaluate("(() => { const r = document.getElementById('world').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()")
        if touch or not r[2]: return picture()
        x, y = r[0] + r[2] * dice.random(), r[1] + r[3] * dice.random(); p.mouse.move(x, y); p.mouse.down(); p.mouse.move(x + dice.uniform(-200, 200), y + dice.uniform(-80, 80), steps=3); p.mouse.up(); return 'drag'
    def key():
        k = dice.choice(['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'Enter', 'Enter', 'Escape', 'Escape', 'Tab', ' ', 'w', 'a', 'd']); ms = dice.choice([10, 60, 400]); p.keyboard.down(k); p.wait_for_timeout(ms); p.keyboard.up(k); return f'key {k!r} {ms} ms'
    def goal(): p.evaluate("(() => { const g = document.getElementById('goal'); if (g.getClientRects().length && !g.disabled) g.click(); })()"); return 'press the goal'
    def size(): w, h = dice.choice(SIZES); p.set_viewport_size({'width': w, 'height': h}); return f'window {w}x{h}'
    def flip(): p.evaluate("(() => { const g = document.getElementById('flip'); if (g.getClientRects().length) g.click(); })()"); return 'the other view'
    def quick():
        """two things in the same breath"""
        return press_button() + ' and at once ' + (press_button() if dice.random() < 0.5 else picture())
    MOVES = [press_button] * 9 + [picture] * 4 + [key] * 6 + [drag] * 2 + [goal] * 2 + [size, flip, quick, quick, quick]
    end = time.time() + seconds
    while time.time() < end and len(fails) < 4:
        try: said = dice.choice(MOVES)()
        except Error as e: said = 'could not: ' + str(e).split('\n')[0][:120]
        steps.append(said); p.wait_for_timeout(dice.choice([5, 60, 200]))
        s = p.evaluate(STATE); bad = wrong(s, errs, p)
        if bad:   # something may be on its way: look again when it has come to rest
            p.wait_for_timeout(900); s = p.evaluate(STATE); bad = wrong(s, errs, p)
        count += 1
        for k in [k for k in ('talk', 'scene', 'panel', 'staged', 'full') if s[k]] or ['walking']: seen[k] = seen.get(k, 0) + 1
        if said.startswith('could not'): seen['could not'] = seen.get('could not', 0) + 1
        if bad:
            fails.append(bad); print('FAIL after:', ' | '.join(steps[-7:])); print('   ', bad[:4], {k: s[k] for k in ('talk', 'scene', 'panel', 'mode', 'focus')}, 'window', p.viewport_size); errs.clear()
            p.evaluate("LabWorld.restart()"); steps.append('(start over)'); p.wait_for_timeout(300)
    # and it is still alive
    p.set_viewport_size({'width': SIZES[0][0], 'height': SIZES[0][1]}); p.evaluate("LabWorld.restart(); LabWorld.close()"); p.wait_for_timeout(800); a = p.evaluate("[LabWorld.me.x, LabWorld.me.y]"); p.evaluate("document.body.focus(); document.activeElement.blur()"); p.keyboard.down('ArrowUp'); p.wait_for_timeout(900); p.keyboard.up('ArrowUp'); p.wait_for_timeout(300)
    if p.evaluate("[LabWorld.me.x, LabWorld.me.y]") == a: fails.append('stuck'); print('FAIL the arrow keys no longer walk at the end', p.evaluate(STATE))
    b.close()
print(f'monkey {view} {hand} {seed}:', f'{len(fails)} problems in {count} steps' if fails else f'{count} steps, nothing broke', seen); sys.exit(1 if fails else 0)
