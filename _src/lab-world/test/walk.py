"""Use the built page in headless Chrome: python3 test/walk.py phone|desktop|calm|nocanvas [shots]
phone: taps and the thumb controls. desktop: keyboard and mouse. calm: reduced motion. nocanvas: a browser that cannot draw.
With "shots", pictures go to shots/. serve() and chrome() are the ones of the FPLC trainer's tests."""
import sys, pathlib
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'fplc-3d' / 'test')); sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright


def new_context(b, **kw):   # the lab's tests start inside the lab; test/intro.py plays the opening scene
    c = b.new_context(**kw); c.add_init_script('window.LAB_NO_INTRO = 1'); return c
from common import serve, chrome
from lab import choose, entry, small, broken
PAGE = 'http://local.test/virtual-lab/lab/#map'   # the lab from above; pov.py walks through it in 3D
SHOTS = HERE.parent / 'shots'
mode = sys.argv[1]; shots = len(sys.argv) > 2
phone = mode in ('phone', 'nocanvas')
fails, count = [], [0]
BENCHES = ('cloning', 'expression')   # the stations that open a bench of their own instead of a panel of text


def ok(cond, name, extra=''):
    count[0] += 1
    if not cond: fails.append(name); print('FAIL', name, extra)


with sync_playwright() as pw:
    b = chrome(pw)
    ctx = new_context(b, viewport={'width': 390, 'height': 800} if phone else {'width': 1280, 'height': 860}, device_scale_factor=2 if phone else 1,
                        has_touch=phone, is_mobile=phone, reduced_motion='reduce' if mode == 'calm' else 'no-preference')
    p = ctx.new_page(); errs = []; js = p.evaluate
    p.on('console', lambda m: m.type == 'error' and errs.append(m.text)); p.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)))
    p.route('**/*', serve)
    if mode == 'desktop':   # while three.js is still on its way there is a title and nothing to press; without JavaScript there is a page to read
        for js_on in (True, False):
            c2 = new_context(b, viewport={'width': 900, 'height': 600}, java_script_enabled=js_on); q = c2.new_page(); q.route('**/*', lambda r: None if 'three.min' in r.request.url else serve(r))
            q.goto(PAGE, wait_until='commit'); q.wait_for_timeout(900); seen = [i for i in ('#loading', '#tools', '#goal', '#listcard', '#about') if q.locator(i).is_visible()]
            ok(seen == (['#loading'] if js_on else []) and (js_on or 'This page needs JavaScript' in q.locator('main').inner_text()), 'what shows before the lab is there' if js_on else 'what shows without JavaScript', seen); c2.close()
    if mode == 'nocanvas': p.add_init_script("HTMLCanvasElement.prototype.getContext = function () { return null; };")
    p.goto(PAGE); p.wait_for_timeout(300)

    def shot(tag):
        if shots: SHOTS.mkdir(exist_ok=True); p.screenshot(path=str(SHOTS / f'{mode}_{tag}.png'))
    def who(): return p.locator('#who').inner_text() if p.locator('#talk').is_visible() else None
    def still(): p.wait_for_function("!LabWorld.busy()", timeout=15000)
    def place(): return js("[LabWorld.me.x, LabWorld.me.y]")
    def find(sel): return f"LabWorld.floor.objects.find(o => {sel})"
    def route(sel): return js(f"LabWorld.floor.pathTo(LabWorld.me.x, LabWorld.me.y, {find(sel)})")
    def keys(sel):
        """walk with the arrow keys, holding a key down along each straight stretch"""
        r = route(sel); ok(r is not None, 'there is a way to ' + sel); i = 0
        while i < len(r or []):
            n = 1
            while i + n < len(r) and r[i + n] == r[i]: n += 1
            goal = js(f"[LabWorld.me.x + LabFloor.DIRS['{r[i]}'][0] * {n}, LabWorld.me.y + LabFloor.DIRS['{r[i]}'][1] * {n}]")
            key = 'Arrow' + r[i].capitalize(); p.keyboard.down(key)
            p.wait_for_function(f"LabWorld.me.x === {goal[0]} && LabWorld.me.y === {goal[1]}", timeout=10000); p.keyboard.up(key); still()
            ok(place() == goal, 'the arrow keys stop where they should', (place(), goal)); i += n
        p.keyboard.press('Enter'); p.wait_for_timeout(60)
    def tap(sel):
        """tap a thing in the world; when it is out of view, tap the floor on the way first"""
        for _ in range(12):
            q = js(f"""(() => {{ const o = {find(sel)}, W = LabWorld, v = W.view, r = document.getElementById('view').getBoundingClientRect();
              // a square counts as in view when nothing lies over its middle
              const at = (x, y) => {{ const a = r.left + (x * 16 + 8 - v.x) * v.scale, b = r.top + (y * 16 + 8 - v.y) * v.scale; return document.elementFromPoint(a, b) === document.getElementById('view') ? [a, b] : null; }};
              const hit = at(o.x + (o.w >> 1), o.y); if (hit) return ['thing', ...hit];
              let x = W.me.x, y = W.me.y, best = null;
              for (const d of W.floor.pathTo(x, y, o)) {{ x += LabFloor.DIRS[d][0]; y += LabFloor.DIRS[d][1]; const s = at(x, y); if (s) best = s; }}
              return ['floor', ...best]; }})()""")
            (p.touchscreen.tap if phone else p.mouse.click)(q[1], q[2]); p.wait_for_timeout(60); still()
            if q[0] == 'thing': return
    go = tap if phone else keys
    def shut(): p.locator('#moves').get_by_role('button', name='Close').click(); p.wait_for_timeout(60)
    def about():
        """open the notes about the lab, which are under the list"""
        if not p.locator('#panel').is_visible(): p.locator('#stations').click()
        if not p.locator('#forget').is_visible(): p.locator('#about summary').click()
    def targets():
        ok(small(p) == [], 'touch targets are large enough', small(p)); ok(broken(p) == [], 'nothing lies over a button', broken(p))
        ok(js("document.documentElement.scrollWidth <= innerWidth"), 'no sideways scroll')

    if mode == 'nocanvas':
        ok(not p.locator('#world').is_visible() and not p.locator('#pad').is_visible() and not p.locator('#tools').is_visible(), 'the world and its controls are gone')
        ok(p.locator('#noworld').is_visible(), 'the page says why')
    else:
        ok(who() == 'The guide', 'the guide speaks first'); shot('1_start'); targets()
        if phone:
            r = p.locator('#moves .btn').first.bounding_box(); ok(r['y'] + r['height'] <= 800, 'the guide can be answered without scrolling', r)
        ok('from gene to structure' in p.locator('#says').inner_text(), 'and says what this is about'); p.keyboard.press('Enter'); p.wait_for_timeout(60); ok('diamond' in p.locator('#says').inner_text(), 'Enter turns the page', p.locator('#says').inner_text())
        p.locator('#moves').get_by_role('button', name='Next').click(); ok('gloves' in p.locator('#says').inner_text(), 'and it ends with the coat'); shut()
        ok(p.locator('#goal').inner_text() == 'Next: lab coat and gloves', 'the line at the top says what to do next', p.locator('#goal').inner_text())
        ok(who() is None, 'the text closes'); targets()
        if phone: shot('2_controls')
        # without a coat
        if phone:
            p.locator('.cross [data-d="up"]').focus(); p.keyboard.press('Enter'); still(); ok(place() == [15, 27], 'the arrow buttons work without a touch', place())
            up = p.locator('.cross [data-d="up"]').bounding_box(); cdp = ctx.new_cdp_session(p)
            y0 = place()[1]
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': up['x'] + 25, 'y': up['y'] + 25}]}); p.wait_for_timeout(900)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            ok(y0 - place()[1] >= 2, 'holding the arrow walks')
        else:
            p.keyboard.down('ArrowUp'); p.wait_for_timeout(1100); p.keyboard.up('ArrowUp')
        still(); ok(place() == [15, 25] and who() == 'The guide', 'the door is refused without a coat', (place(), who())); shot('3_refused'); shut()
        p.locator('#goal').click() if phone else keys("o.kind.role === 'coat'"); still(); ok(js("LabWorld.saved().coat") is True and who() == 'Lab coat and gloves', 'the coat is on', who()); shut(); ok('Cloning' in p.locator('#goal').inner_text(), 'and the next goal is the first station', p.locator('#goal').inner_text())
        go("o.kind.role === 'notebook'"); ok(who() == 'Your notebook', 'the notebook opens', who()); shut()
        go("o.kind.role === 'guide'"); ok(who() == 'The guide', 'the guide answers', who())
        if not phone: p.keyboard.press('Escape'); ok(who() is None and js("document.activeElement.id") == 'world', 'Escape closes and gives the keys back to the world')
        else: shut()
        # every station on foot
        for sid in ('cloning', 'expression', 'purification', 'cryo-em', 'sds-page'):
            go(f"o.kind.station === '{sid}'")
            name = js(f"JSON.parse(document.getElementById('data').textContent).stations.find(s => s.id === '{sid}').name")
            if sid in BENCHES:
                ok(p.locator('#battle').is_visible(), 'on foot to the ' + sid + ' bench'); shot('4_' + sid)
                p.locator('#battle').get_by_role('button', name='Run').click(); p.wait_for_timeout(100)
                ok(who() == name and not p.locator('#battle').is_visible(), 'and back out of it', who()); shut(); continue
            ok(who() == name, 'on foot to ' + sid, who()); shot('4_' + sid)
            if phone: r = p.locator('#moves .btn').first.bounding_box(); ok(r['y'] + r['height'] <= 800, 'its buttons are in view', r)
            shut()
        if not phone:
            tap("o.kind.sprite === 'gel-imager'"); ok(who() == 'Gel imager', 'a click walks up to a machine and opens its text', who())
            p.keyboard.down('ArrowDown'); p.wait_for_timeout(100); p.keyboard.up('ArrowDown'); still(); ok(who() is None, 'walking away closes the text')
            p.locator('#world').focus(); p.keyboard.press('d'); still(); ok(js("LabWorld.me.dir") == 'right', 'W A S D work too, also for a very short press')
        else:
            tap("o.kind.sprite === 'gel-tank'"); shut(); p.locator('#act').tap(); p.wait_for_timeout(60); ok(who() == 'Gel tank', 'the Look button talks to what is next to you', who()); shut()
        if mode == 'calm':
            js("LabWorld.me.dir = 'down'"); p.locator('#world').focus(); p.keyboard.down('ArrowDown'); p.wait_for_timeout(30); seen = set()
            for _ in range(12): seen.add(js("LabWorld.view.y % 16")); p.wait_for_timeout(16)
            p.keyboard.up('ArrowDown'); still(); ok(len(seen) == 1, 'the camera jumps by whole squares', seen)

    # every station from the list: it takes the student there, and gives the focus back to where it was
    beside = "(sid => { const f = LabWorld.floor, o = f.objects.find(o => o.kind.station === sid); return f.facing(LabWorld.me.x, LabWorld.me.y, o) === LabWorld.me.dir; })"
    for i, sid in enumerate(('cloning', 'expression', 'purification', 'sds-page', 'cryo-em')):
        keyboard = i % 2 == 0 or mode == 'nocanvas'; choose(p, sid, keyboard=keyboard); home = 'stations' if keyboard else 'world'
        if mode != 'nocanvas': ok(js(beside + f"('{sid}')"), 'the student stands in front of it: ' + sid)
        if sid in BENCHES:
            ok(p.locator('#battle').is_visible() and js("document.activeElement.id") == 'battleHead', 'from the list to the ' + sid + ' bench')
            p.keyboard.press('Escape'); p.wait_for_timeout(100)
            ok(js("document.activeElement.dataset.s") == sid if mode == 'nocanvas' else js("document.activeElement.id") == home, 'and Escape gives the focus back', js("document.activeElement.outerHTML.slice(0, 80)")); continue
        ok(who() == js(f"JSON.parse(document.getElementById('data').textContent).stations.find(s => s.id === '{sid}').name"), 'from the list to ' + sid, who())
        ok(js("(() => { const r = document.getElementById('talk').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()"), 'its text is in view: ' + sid)
        p.keyboard.press('Escape'); ok(js("document.activeElement.dataset.s") == sid if mode == 'nocanvas' else js("document.activeElement.id") == home, 'closing gives the focus back: ' + sid, js("document.activeElement.outerHTML.slice(0, 80)"))
    if mode != 'nocanvas':
        # everything else has a line in the panel too
        p.locator('#stations').click(); p.locator('#things summary').click(); p.locator('#rooms').get_by_role('button', name='Gel imager').click(); p.wait_for_timeout(60); still(); ok(who() == 'Gel imager', 'the list of everything walks up to a machine', who()); shut()
    choose(p, 'purification')
    while p.locator('#moves').get_by_role('button', name='Next').count(): p.locator('#moves').get_by_role('button', name='Next').click()
    ok('Open' in entry(p, 'purification'), 'a station with a page of its own is not done when its text is read'); shot('5_link')
    about(); ok('general knowledge' in p.locator('#about').inner_text(), 'the page says where its facts come from'); targets(); shot('6_about')
    ok(errs == [], 'no errors in the console', errs)
    if mode != 'nocanvas': ok(who() is None, 'one thing at a time: the panel closes the text'); choose(p, 'purification')
    while p.locator('#moves').get_by_role('button', name='Next').count(): p.locator('#moves').get_by_role('button', name='Next').click()
    p.locator('#moves a').click(); p.wait_for_url('**/virtual-lab/fplc-3d/'); ok('FPLC' in p.title(), 'the station leads to the trainer')
    p.go_back(); p.wait_for_timeout(300); errs.clear()   # the trainer's own messages are not ours
    ok('Done' in entry(p, 'purification'), 'going to the page of a station is what counts, and it is still ticked off after coming back')
    if mode != 'nocanvas': ok(js("LabWorld.saved().coat") is True, 'and so is the coat'); ok(js(beside + "('purification')") and who() is None, 'the student stands where they left, and is not welcomed again', who())
    choose(p, 'cryo-em')
    while p.locator('#moves').get_by_role('button', name='Next').count(): p.locator('#moves').get_by_role('button', name='Next').click()
    p.locator('#moves a').click(); p.wait_for_url('**/virtual-lab/cryo-em/'); ok('Cryo-EM' in p.title(), 'the last station leads to the cryo-EM walk-through')
    p.go_back(); p.wait_for_timeout(300); errs.clear()
    ok('Done' in entry(p, 'cryo-em') and 'Done' in entry(p, 'purification'), 'and it is ticked off after coming back')
    # a reload and a new visit start from the beginning
    js("localStorage.setItem('lab-world-1', JSON.stringify({coat: true, done: ['purification']}))")
    for again in ('reload', 'new visit'):
        if mode != 'nocanvas': js("LabWorld.saved().coat = true")
        p.reload() if again == 'reload' else p.goto('http://local.test/virtual-lab.html') and p.goto(PAGE); p.wait_for_timeout(200)
        ok(js("LabWorld.saved().coat") is False and 'Open' in entry(p, 'purification'), 'nothing is left after a ' + again)
    js("LabWorld.saved().done.push('purification')"); about(); p.locator('#forget').click(); ok('Open' in entry(p, 'purification') and js("LabWorld.saved().coat") is False, 'Start over forgets it')
    ok(errs == [], 'no errors in the console after coming back', errs)
    b.close()
print(f'walk {mode}:', f'{len(fails)} of {count[0]} checks failed' if fails else f'all {count[0]} checks passed'); sys.exit(1 if fails else 0)
