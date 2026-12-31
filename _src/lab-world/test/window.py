"""Does the lab fill the window under the banner, and does nothing lie over anything else? python3 test/window.py map|pov mouse|touch [shots]
Goes through window sizes from a large screen to a small phone on its side: a text open, the student beside a bench, the list open, a bench open."""
import sys, pathlib
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'fplc-3d' / 'test')); sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright


def new_context(b, **kw):   # the lab's tests start inside the lab; test/intro.py plays the opening scene
    c = b.new_context(**kw); c.add_init_script('window.LAB_NO_INTRO = 1'); return c
from common import serve, chrome
from lab import choose, small, broken
view, hand = sys.argv[1:3]; shots = len(sys.argv) > 3
SHOTS = HERE.parent / 'shots'
PAGE = 'http://local.test/virtual-lab/lab/' + ('#map' if view == 'map' else '')
MOUSE = [(1920, 1000), (1280, 720), (1024, 640), (720, 800), (911, 433), (546, 256), (320, 256)]        # the last three are laptops zoomed to 150, 250 and 400 %
TOUCH = [(390, 664), (360, 560), (320, 480), (768, 954), (844, 340), (667, 331), (800, 260)]
fails, count = [], [0]
MEASURE = """() => {
  const box = s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const out = { window: [innerWidth, innerHeight], page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight], top: box('.top'), world: box('#world'), hud: {}, battle: box('#battle'), panel: box('#panel') };
  for (const [k, s] of Object.entries({ title: '.title', goal: '#goal', tools: '#tools', map: '#mini', label: '#prompt', arrows: getComputedStyle(document.querySelector('.cross')).display === 'grid' ? '.cross' : '#none', left: '.cross [data-d="left"]', right: '.cross [data-d="right"]', look: '#act', talk: '#talk' })) { const b = box(s); if (b) out.hud[k] = b; }
  const c = [...document.querySelectorAll('#world canvas')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }); out.canvas = c; return out; }"""


def ok(cond, name, extra=''):
    count[0] += 1
    if not cond: fails.append(name); print('FAIL', name, extra)


def over(a, b): return min(a[2], b[2]) - max(a[0], b[0]) > 1 and min(a[3], b[3]) - max(a[1], b[1]) > 1


with sync_playwright() as pw:
    b = chrome(pw)
    for touch, sizes in (((False, MOUSE),) if hand == 'mouse' else ((True, TOUCH),)):
        ctx = new_context(b, viewport={'width': sizes[0][0], 'height': sizes[0][1]}, has_touch=touch, is_mobile=touch, device_scale_factor=1 if shots or view == 'map' else 0.4)
        ctx.set_default_timeout(8000); p = ctx.new_page(); p.route('**/*', serve); js = p.evaluate
        for w, h in sizes:
            p.set_viewport_size({'width': w, 'height': h}); p.goto('about:blank'); p.goto(PAGE); p.wait_for_function('window.LabWorld'); p.wait_for_timeout(150)
            if view == 'pov': js('LabWorld.pov().pace(9)')
            def still(): p.wait_for_function('!LabWorld.busy()', timeout=15000); p.wait_for_timeout(80)
            def look(state):
                m = js(MEASURE); at = f'{w}x{h} {"touch" if touch else "mouse"}, {state}: '; W, H = m['window']; tight = H < 420 and W < 640   # so small that a text takes the whole window, banner included
                if shots: SHOTS.mkdir(exist_ok=True); p.screenshot(path=str(SHOTS / f'window_{view}_{w}x{h}_{state.split()[0]}.png'))
                ok(m['page'][0] <= W, at + 'no sideways scroll', m['page'])
                ok(m['page'][1] <= H, at + 'nothing to scroll', m['page'])
                ok(tight or m['top'][:3] == [0, 0, W], at + 'the banner is at the top', m['top'])
                f = m['world']
                if f:
                    ok(f[0] == 0 and abs(f[1] - m['top'][3]) <= 1, at + 'the lab starts under the banner', f)
                    ok(any(c[0] <= f[0] and c[1] <= f[1] and c[2] >= f[2] and c[3] >= f[3] for c in m['canvas']), at + 'the picture fills it', (f, m['canvas']))
                hud = m['hud']
                for k, r in hud.items(): ok(r[0] >= 0 and r[1] >= (0 if tight and k == 'talk' else m['top'][3] - 1) and r[2] <= W and r[3] <= H, at + k + ' is inside the window', r)
                names = sorted(hud)
                for i, x in enumerate(names):
                    for y in names[i + 1:]: ok(x == 'arrows' and y in ('left', 'right') or not over(hud[x], hud[y]), at + x + ' and ' + y + ' do not touch', (hud[x], hud[y]))
                ok(small(p) == [], at + 'everything to press is large enough', small(p)); ok(broken(p) == [], at + 'nothing is covered or scrolled away', broken(p))
                return m
            still(); m = look('text open'); ok('talk' in m['hud'], f'{w}x{h}: the guide speaks'); ok(m['world'][2] == w and m['world'][3] >= min(h, m['window'][1]) - 1, f'{w}x{h}: the lab goes to the edges of the window', m['world'])
            ok(js("(() => { const t = document.getElementById('says'); return t.scrollHeight <= t.clientHeight + 1; })()") or h < 300, f'{w}x{h}: the whole text is there without scrolling')
            for page in range(2): p.locator('#moves').get_by_role('button', name='Next').click(); p.wait_for_timeout(60); ok(broken(p) == [], f'{w}x{h}: nor is anything covered on page {page + 2}', broken(p))
            p.locator('#moves').get_by_role('button', name='Close').click(); still()
            js("(() => { const W = LabWorld, o = W.floor.objects.find(o => o.kind.role === 'coat'); const at = [o.x + 1, o.y]; W.me.x = at[0]; W.me.y = at[1]; W.me.dir = 'left'; if (W.pov() && W.mode() === 'pov') W.pov().place(at[0], at[1], 'left'); W.fit(); W.status(); })()"); p.wait_for_timeout(120)
            m = look('beside the coat'); ok('label' in m['hud'], f'{w}x{h}: the picture names what is ahead')
            if touch: ok('arrows' in m['hud'] and 'look' in m['hud'], f'{w}x{h}: the thumb controls are there')
            p.locator('#stations').click(); p.wait_for_timeout(350); m = js(MEASURE); r = m['panel']
            if shots: p.screenshot(path=str(SHOTS / f'window_{view}_{w}x{h}_list.png'))
            ok(r and r[2] == w and r[1] == 0 and r[3] == h and r[2] - r[0] >= min(w, 300), f'{w}x{h}: the list opens over the right side', r)
            choose(p, 'cloning', 200); still(); look('bench')
            for job in (2, 1, 0):
                p.locator('#battle .bmenu button').nth(job).click(); p.wait_for_timeout(120); ok(small(p, '#battle') == [], f'{w}x{h}: the words fit their buttons in job {job + 1}', small(p, '#battle'))
            p.wait_for_timeout(400); m = look('job open'); r = m['battle']
            ok(r and r[2] == w and r[2] - r[0] >= 260 and r[3] - r[1] >= min(200, h - 90), f'{w}x{h}: there is room to read at the bench', r)
            ok(js("(() => { const t = document.getElementById('battle'); return t.scrollWidth <= t.clientWidth; })()"), f'{w}x{h}: the text at the bench fits its width')
            if m['world']: ok(not over(m['world'], r) and m['world'][2] - m['world'][0] >= 200 and m['world'][3] - m['world'][1] >= 110, f'{w}x{h}: and the picture stays beside it', (m['world'], r))
        ctx.close()
    b.close()
print(f'window {view} {hand}:', f'{len(fails)} of {count[0]} checks failed' if fails else f'all {count[0]} checks passed'); sys.exit(1 if fails else 0)
