"""Walk through the built page in 3D in headless Chrome: python3 test/pov.py phone|desktop|calm|nowebgl [1|2] [shots]
1: the greeting, looking and walking, every station on foot. 2: a whole bench, the list, full screen, the two views, a lost picture. Without a number: both.
phone: taps, drags and the thumb controls. desktop: keyboard and mouse. calm: reduced motion. nowebgl: a browser without WebGL.
The picture is small because the test computer draws it without a graphics card."""
import sys, pathlib
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'fplc-3d' / 'test')); sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright


def new_context(b, **kw):   # the lab's tests start inside the lab; test/intro.py plays the opening scene
    c = b.new_context(**kw); c.add_init_script('window.LAB_NO_INTRO = 1'); return c
from common import serve, chrome
from lab import choose, small, broken
PAGE = 'http://local.test/virtual-lab/lab/'
SHOTS = HERE.parent / 'shots'
mode = sys.argv[1]; shots = 'shots' in sys.argv; first, second = '2' not in sys.argv, '1' not in sys.argv; phone = mode == 'phone'; calm = mode == 'calm'
fails, count = [], [0]


def ok(cond, name, extra=''):
    count[0] += 1
    if not cond: fails.append(name); print('FAIL', name, extra)


with sync_playwright() as pw:
    b = chrome(pw)
    ctx = new_context(b, viewport={'width': 390, 'height': 700} if phone else {'width': 1000, 'height': 500}, device_scale_factor=(2 if phone else 1) if shots else 0.5,
                        has_touch=phone, is_mobile=phone, reduced_motion='reduce' if calm else 'no-preference')
    ctx.set_default_timeout(8000); p = ctx.new_page(); errs = []; js = p.evaluate
    p.on('console', lambda m: m.type == 'error' and errs.append(m.text)); p.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)))
    p.route('**/*', serve)
    if mode == 'nowebgl': p.add_init_script("const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a); };")
    p.goto(PAGE, timeout=30000); p.wait_for_function("window.LabWorld"); p.wait_for_timeout(200)

    def shot(t):
        if shots: SHOTS.mkdir(exist_ok=True); p.screenshot(path=str(SHOTS / f'pov_{mode}_{t}.png'))
    def who(): return p.locator('#who').inner_text() if p.locator('#talk').is_visible() else None
    def still(): p.wait_for_function("!LabWorld.busy()", timeout=30000); p.wait_for_timeout(60)
    def at(): return js("[LabWorld.me.x, LabWorld.me.y]")
    def yaw(): return js("LabWorld.pov().me.yaw")
    def pitch(): return js("LabWorld.pov().me.pitch")
    def shut(): p.locator('#moves').get_by_role('button', name='Close').click(); p.wait_for_timeout(60)
    def place(x, y, d): js(f"LabWorld.pov().place({x}, {y}, '{d}')"); js("LabWorld.pov().turnBy(0, 0)"); p.wait_for_timeout(60)
    def find(sel): return f"LabWorld.floor.objects.find(o => {sel})"
    def see(sel): return js(f"LabWorld.pov().where({find(sel)})")
    def inside(q): return bool(q) and 0.12 < q[0] < 0.88 and 0 < q[1] < 1
    def picture(): r = p.locator('#pov').bounding_box(); return r['x'], r['y'], r['width'], r['height']
    def meter(): return js("+document.querySelector('#battle .meter').getAttribute('aria-valuenow')")
    def fine(name): ok(broken(p) == [], 'nothing is covered or scrolled away: ' + name, broken(p)); ok(small(p) == [], 'everything to press is large enough: ' + name, small(p))
    def touch(kind, *pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in pts]})
    def visit(sel):
        """tap where the thing is in the picture; when it is not in view, walk along the way to it first, as a tap on the floor does"""
        js(f"""(() => {{ const W = LabWorld, P = W.pov(), o = {find(sel)}, r = W.floor.pathTo(W.me.x, W.me.y, o); P.walk(r.slice(0, -1)); }})()"""); still()
        js(f"LabWorld.pov().face({find(sel)})"); still()
        q = see(sel); x, y, w, h = picture(); ok(q is not None, 'in view: ' + sel)
        (p.touchscreen.tap if phone else p.mouse.click)(x + q[0] * w, y + q[1] * h); p.wait_for_timeout(60); still()
    def answer(topic, job=0):
        """finish a job of a bench"""
        D = js(f"JSON.parse(document.getElementById('data').textContent)['{topic}'].menu[{job}]"); p.locator('#battle .bmenu button').nth(job).click(); p.wait_for_timeout(100)
        for i, q in enumerate(D['quiz']):
            p.locator('#battle .answers button', has_text=q['a'][q['right']]).first.click(); p.locator('#battle .quiz').get_by_role('button', name='Next question' if i + 1 < len(D['quiz']) else 'Finish').click()

    if mode == 'nowebgl':
        ok(js("LabWorld.mode()") == 'map' and p.locator('#view').is_visible(), 'without WebGL the lab is seen from above')
        ok(not p.locator('#flip').is_visible(), 'and nothing offers a view that cannot open')
        ok(who() == 'The guide', 'the guide speaks'); shut(); p.locator('#world').focus(); p.keyboard.press('ArrowUp'); p.wait_for_timeout(400); ok(at() == [15, 27], 'walking works', at())
        choose(p, 'cloning', 300); ok(p.locator('#arena').is_visible() and p.locator('#battle').is_visible(), 'the bench is drawn as pixel art'); fine('at the bench')
        errs = [e for e in errs if 'WebGL' not in e]
    else:
        if phone: cdp = ctx.new_cdp_session(p)
        if first:
            # ---------- the greeting: the view follows what the guide speaks of
            if calm:
                ok(js("LabWorld.mode()") == 'map', 'with reduced motion the lab opens from above'); p.locator('#flip').click(); p.wait_for_timeout(200)
            else:
                still(); ok(who() == 'The guide' and inside(see("o.kind.role === 'guide'")), 'the guide speaks first, and is in view', see("o.kind.role === 'guide'")); shot('1_guide')
                p.locator('#moves').get_by_role('button', name='Next').click(); still(); ok(abs(yaw()) < 0.1, 'then the view turns to the door, where the first diamond is', yaw()); shot('1_door')
                p.locator('#moves').get_by_role('button', name='Next').click(); still(); ok(inside(see("o.kind.role === 'coat'")), 'and to the coat', see("o.kind.role === 'coat'")); shot('1_coat'); fine('a text is open')
                shut(); still(); ok(inside(see("o.kind.role === 'coat'")), 'where it stays, because the door is no use without one')
            js("LabWorld.pov().pace(5)")
            ok(js("LabWorld.mode()") == 'pov' and p.locator('#pov').is_visible() and not p.locator('#view').is_visible(), 'the lab is in 3D'); shot('2_lab')
            i = js("LabWorld.pov().info()"); ok(i['calls'] < 170, 'the picture is cheap to draw', i)
            f = js("(() => { const w = document.getElementById('world').getBoundingClientRect(), t = document.querySelector('.top').getBoundingClientRect(), c = document.getElementById('pov').getBoundingClientRect(); return [w.left, w.top - t.bottom, w.right - innerWidth, w.bottom - innerHeight, c.width - w.width, c.height - w.height]; })()")
            ok(all(abs(v) <= 1 for v in f), 'the lab fills the window under the banner', f); fine('in the lab')
            x, y, w, h = picture(); place(15, 28, 'up')

            # ---------- looking and walking
            if phone:
                ok(p.locator('#pad').is_visible() and p.locator('.cross [data-d="left"]').get_attribute('aria-label') == 'Turn left', 'the arrows say what they do in 3D')
                p.locator('.cross [data-d="up"]').focus(); p.keyboard.press('Enter'); still(); ok(at() == [15, 27], 'an arrow button takes one step', at())
                a0 = yaw(); touch('touchStart', (0, 100, y + h / 3)); [touch('touchMove', (0, 100 + 20 * k, y + h / 3)) for k in range(1, 9)]; touch('touchEnd'); p.wait_for_timeout(100)
                ok(yaw() - a0 > 0.4 and at() == [15, 27] and who() is None, 'a drag looks around and does not walk', (yaw() - a0, at()))
                u0 = pitch(); touch('touchStart', (0, 200, y + 200)); [touch('touchMove', (0, 200, y + 200 + 15 * k)) for k in range(1, 7)]; touch('touchEnd'); p.wait_for_timeout(100)
                ok(pitch() - u0 > 0.1, 'also up and down, and the page stays where it is', pitch() - u0)
                a0 = yaw(); touch('touchStart', (0, 100, y + 200)); touch('touchStart', (0, 100, y + 200), (1, 330, y + 220)); [touch('touchMove', (0, 100, y + 200 + k % 2), (1, 330 + k % 2, y + 220)) for k in range(1, 7)]; p.wait_for_timeout(100); a1 = yaw(); touch('touchCancel'); p.wait_for_timeout(60)
                ok(abs(a1 - a0) < 0.1 and at() == [15, 27], 'a second finger on the picture does not throw the view about', (a1 - a0, at()))
                place(15, 28, 'up'); u = p.locator('.cross [data-d="up"]').bounding_box(); l = p.locator('.cross [data-d="left"]').bounding_box(); mid = lambda r: (r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
                a0 = yaw(); touch('touchStart', (0, *mid(u))); p.wait_for_timeout(250); touch('touchMove', (0, *mid(l))); p.wait_for_timeout(350); touch('touchEnd'); still(); ok(yaw() - a0 > 0.15 and at()[1] <= 28, 'a thumb that slides from one arrow to the next steers', yaw() - a0)
                # Look works while the other thumb still walks
                js("LabWorld.saved().coat = true"); place(12, 27, 'down'); p.wait_for_timeout(100); s = p.locator('#act').bounding_box(); d = p.locator('.cross [data-d="down"]').bounding_box()
                ok(p.locator('#prompt').is_visible(), 'the picture names what is ahead'); touch('touchStart', (0, *mid(d))); p.wait_for_timeout(40); touch('touchStart', (0, *mid(d)), (1, *mid(s)))
                # the protocol cannot lift one finger of two, so this one event is made by hand; a browser sends it for each finger, and no click
                js("([x, y]) => { const e = document.getElementById('act'); e.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, changedTouches: [new Touch({ identifier: 1, target: e, clientX: x, clientY: y })] })); }", list(mid(s)))
                try: p.wait_for_function("LabWorld.talk()", timeout=6000)
                except Exception: pass   # the check below says it
                ok(who() == 'Your notebook', 'Look works while the other thumb holds an arrow', who()); touch('touchEnd'); still(); shut() if who() else None; js("LabWorld.saved().coat = false")
            else:
                p.locator('#world').focus(); a0 = yaw(); p.keyboard.down('ArrowLeft'); p.wait_for_timeout(500); p.keyboard.up('ArrowLeft'); still(); ok(yaw() - a0 > 0.2 and at() == [15, 28], 'the left arrow turns', yaw() - a0)
                a0 = yaw(); p.mouse.move(x + 300, y + 150); p.mouse.down(); p.mouse.move(x + 180, y + 150, steps=5); p.mouse.up(); still(); ok(a0 - yaw() > 0.4 and at() == [15, 28] and who() is None, 'dragging looks around and does not walk', a0 - yaw())
                a0 = yaw(); p.locator('.cross [data-d="right"]').click(); still(); ok(a0 - yaw() > 0.4 and js("document.activeElement.id") == 'world', 'and so does a button at the edge, without dragging', a0 - yaw())
                place(15, 28, 'up'); js("LabWorld.pov().glance(LabWorld.floor.objects.find(o => o.kind.role === 'coat'))"); still(); q = see("o.kind.role === 'coat'")
                if q: p.mouse.move(x + q[0] * w - 3, y + q[1] * h); p.mouse.move(x + q[0] * w, y + q[1] * h); p.wait_for_timeout(250); ok('Lab coat' in p.locator('#prompt').inner_text() and 'Click' in p.locator('#prompt').inner_text(), 'the mouse finds out what answers', p.locator('#prompt').inner_text() if p.locator('#prompt').is_visible() else None)
                p.mouse.move(x + 5, y + h - 5)

            # ---------- the door without a coat, and the coat
            place(15, 26, 'up')
            if phone: p.locator('.cross [data-d="up"]').focus(); p.keyboard.press('Enter'); still(); p.keyboard.press('Enter')
            else: p.locator('#world').focus(); p.keyboard.down('ArrowUp'); p.wait_for_timeout(1800); p.keyboard.up('ArrowUp')
            still(); ok(at() == [15, 25] and who() == 'The guide' and 'coat' in p.locator('#says').inner_text(), 'the door is refused without a coat', (at(), who()))
            if not calm: ok(inside(see("o.kind.role === 'coat'")), 'and the view turns to the coat', see("o.kind.role === 'coat'"))
            shut(); js("LabWorld.pov().walk(['up', 'up', 'up'])"); still(); ok(at()[1] >= 25 and who() == 'The guide', 'also when a tap leads through it', at()); shut()
            p.locator('#goal').click(); still(); ok(js("LabWorld.saved().coat") is True and who() == 'Lab coat and gloves', 'the line at the top walks to the coat', who()); still()
            if not calm: ok(js("(() => { const d = LabWorld.floor.coatDoor, m = LabWorld.pov().me; return Math.abs(Math.atan2(Math.sin(m.yaw - Math.atan2(m.x - d[0] - .5, m.z - d[1] - .5)), Math.cos(m.yaw - Math.atan2(m.x - d[0] - .5, m.z - d[1] - .5)))); })()") < 0.15, 'and the view turns to the door')
            shut(); visit("o.kind.role === 'guide'"); ok(who() == 'The guide', 'the guide answers', who()); shut()
            if not phone and not calm:   # a door is narrow: a student who comes a little from the side gets in
                place(15, 27, 'up'); js("LabWorld.pov().me.yaw = 0.14"); p.locator('#world').focus(); p.keyboard.down('ArrowUp'); p.wait_for_timeout(2200); p.keyboard.up('ArrowUp'); still(); ok(at()[1] <= 24, 'one gets through a door without aiming exactly', at())

            # ---------- every station on foot; the benches stay in the same lab
            for sid in ('cloning', 'expression', 'purification', 'sds-page', 'cryo-em'):
                visit(f"o.kind.station === '{sid}'")
                if sid in ('cloning', 'expression'):
                    ok(p.locator('#battle').is_visible(), 'on foot to the ' + sid + ' bench'); was, turned = at(), yaw(); still()
                    ok(js("LabWorld.pov().staged()") == {'k': 1, 'to': 1, 'cut': calm}, 'the camera stands in front of the bench', js("LabWorld.pov().staged()"))
                    ok(p.locator('#pov').is_visible() and not p.locator('#arena').is_visible(), 'and the lab stays in 3D')
                    r = js("['#world', '#battle'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })")
                    ok(r[0][3] <= r[1][1] + 1 if phone else r[0][2] <= r[1][0] + 1, 'the picture stays beside the text', r)
                    ok(js("document.activeElement.id") == 'battleHead', 'the focus is at the start of the text', js("document.activeElement.id")); fine('at the bench'); shot('4_' + sid + '_bench')
                    p.keyboard.press('ArrowUp'); p.wait_for_timeout(60); ok(at() == was and yaw() == turned, 'the arrow keys do not walk at the bench')
                    answer(sid); p.wait_for_timeout(500); ok(meter() == 1, 'a job can be finished', meter()); shot('4_' + sid + '_job')
                    x, y, w, h = picture(); (p.touchscreen.tap if phone else p.mouse.click)(x + w / 2, y + h / 2); p.wait_for_timeout(200); ok(meter() == 1 and p.locator('#battle').is_visible() and at() == was, 'a tap on the scene changes nothing while there is work left', (at(), was))
                    if sid == 'cloning':
                        # nobody touches anything: after a moment the picture rests
                        js("LabWorld.pov().stir()"); p.wait_for_timeout(5600); a = js("LabWorld.pov().info().frame"); p.wait_for_timeout(700); e = js("LabWorld.pov().info().frame"); ok(e - a <= 1, 'beside a text the picture comes to rest', e - a)
                    p.locator('#leave').click(); still()
                    ok(p.locator('#pov').is_visible() and at() == was and yaw() == turned, 'and back into the lab at the same place', (at(), was)); ok(js("LabWorld.pov().staged()") is None, 'the bench is cleared')
                    first = js("LabWorld.pov().info()"); shut() if who() else None
                    js(f"document.getElementById('act').click()"); still(); ok(p.locator('#battle').is_visible() and meter() == 1, 'coming back, the finished job is still finished', meter()); p.keyboard.press('Escape'); still()
                    second = js("LabWorld.pov().info()"); ok([first[k] for k in ('geometries', 'textures', 'programs')] == [second[k] for k in ('geometries', 'textures', 'programs')], 'a second visit costs no memory', (first, second)); x, y, w, h = picture(); continue
                ok(who() == js(f"JSON.parse(document.getElementById('data').textContent).stations.find(s => s.id === '{sid}').name"), 'its text opens: ' + sid, who()); shot('4_' + sid); shut()
                ok(p.locator('#prompt').is_visible(), 'the picture names what is ahead')
            if phone: p.locator('#act').tap()
            else: p.locator('#world').focus(); p.keyboard.press('Enter')
            still(); ok(who() == 'Cryo-EM', 'Look opens what is ahead', who()); shut()

        else:
            if calm: p.locator('#flip').click(); p.wait_for_timeout(200)
            js("LabWorld.close(); LabWorld.saved().coat = true; LabWorld.pov().pace(5)"); still()
        if second:
            # ---------- a whole bench in 3D, to the finish
            sid = 'expression' if phone else 'cloning'; done = 'spun' if phone else 'caught'; choose(p, sid, 300); still(); answer(sid) if not first else None; ok(meter() == 1, 'the list leads to the same bench', meter())
            for job in (1, 2): answer(sid, job)
            p.wait_for_function(f"LabWorld.scene() && LabWorld.scene().{done}", timeout=20000); p.wait_for_selector('#battle .win:not(:empty)', timeout=20000); p.wait_for_timeout(300); shot('4_' + sid + '_won')
            r = js("(() => { const w = document.querySelector('#battle .win').getBoundingClientRect(), b = document.getElementById('battle').getBoundingClientRect(), a = document.activeElement.getBoundingClientRect(); return [w.top - b.top, b.bottom - w.bottom, a.top - b.top, b.bottom - a.bottom]; })()")
            ok(meter() == 3 and all(v >= -1 for v in r), 'the finish is announced where one sees it, and the way back has the focus', (meter(), r)); fine('a finished bench')
            x, y, w, h = picture(); (p.touchscreen.tap if phone else p.mouse.click)(x + w * 0.5, y + h * 0.7); p.wait_for_timeout(200); still(); ok(not p.locator('#battle').is_visible() and who() is None, 'a tap on the finished scene goes back to the lab')
            ok(('Cloning' if phone else 'Protein expression') in p.locator('#goal').inner_text(), 'and the next goal is another station', p.locator('#goal').inner_text())
            choose(p, sid, 300); still(); ok(meter() == 0 and js(f"LabWorld.scene().{done}") is False, 'a finished bench starts afresh'); p.locator('#leave').click(); still(); shut() if who() else None

            # ---------- the list, over the lab
            p.locator('#stations').focus(); p.keyboard.press('Enter'); p.wait_for_timeout(300); ok(p.locator('#panel').is_visible() and js("document.getElementById('panel').contains(document.activeElement)"), 'Stations opens the list and the focus goes there'); fine('the list is open'); shot('5_list')
            was = at(); p.keyboard.press('ArrowUp'); p.wait_for_timeout(80); ok(at() == was, 'the arrow keys do not walk behind the list')
            p.keyboard.press('Escape'); p.wait_for_timeout(60); ok(not p.locator('#panel').is_visible() and js("document.activeElement.id") == 'stations', 'Escape closes it and gives the focus back', js("document.activeElement.id"))
            if not phone: p.locator('#stations').click(); p.wait_for_timeout(60); p.mouse.click(120, 300); p.wait_for_timeout(60); still(); ok(not p.locator('#panel').is_visible() and at() == was, 'a click beside it closes it and does not walk', at())
            choose(p, 'purification'); still(); ok(who() == 'Purification' and inside(see("o.kind.station === 'purification'")), 'the list takes the student to the station it speaks of', see("o.kind.station === 'purification'")); shut()

            # ---------- full screen, and the same without the browser's help
            for how in ('browser', 'page'):
                if how == 'page': js("Element.prototype.requestFullscreen = undefined; Element.prototype.webkitRequestFullscreen = undefined")
                p.locator('#full').click(); p.wait_for_timeout(300)
                ok(js("(() => { const w = document.getElementById('world').getBoundingClientRect(); return w.top === 0 && w.height === innerHeight && w.width === innerWidth; })()"), 'Full screen takes the banner away: ' + how, js("document.getElementById('world').getBoundingClientRect().toJSON()"))
                ok('Leave' in p.locator('#full').text_content() and js("document.activeElement.id") == 'world', 'the button says how to go back, and the keys belong to the lab'); fine('full screen'); shot('5_full_' + how)
                if how == 'browser': p.locator('#stations').click(); p.wait_for_timeout(200); ok(p.locator('#panel').is_visible(), 'the list opens over it too'); p.keyboard.press('Escape'); p.wait_for_timeout(100)
                if how == 'browser' and js("!document.fullscreenElement"): ok(True, 'the browser ended full screen itself')
                else: p.locator('#full').click()
                p.wait_for_timeout(300); ok(p.locator('.top').is_visible() and js("document.getElementById('world').getBoundingClientRect().top") > 20, 'and back: ' + how)

            # ---------- the two views show the same place
            was = at(); p.locator('#flip').click(); p.wait_for_timeout(100); ok(js("LabWorld.mode()") == 'map' and at() == was and p.locator('#view').is_visible(), 'the map shows the same place', (at(), was)); fine('on the map'); shot('5_map')
            p.locator('#flip').click(); p.wait_for_timeout(100); ok(js("LabWorld.mode()") == 'pov' and at() == was, 'and back')
            if calm: ok(js("LabWorld.pov().walk(['down', 'down']) || LabWorld.busy()") is False, 'with reduced motion a walk is one jump')

            # ---------- the graphics card drops the picture in the middle of a bench
            left = 'cloning' if phone else 'expression'; choose(p, left, 300); still(); answer(left) if not first else None; ok(meter() == 1, 'the bench remembers its job', meter())
            js("(() => { const c = document.getElementById('pov'); (c.getContext('webgl2') || c.getContext('webgl')).getExtension('WEBGL_lose_context').loseContext(); })()"); p.wait_for_timeout(300)
            ok(p.locator('#arena').is_visible() and meter() == 1, 'when the 3D view is lost, the drawing takes over and no work is', meter()); shot('6_lost')
            p.wait_for_timeout(600); p.locator('#leave').click(); p.wait_for_function("LabWorld.mode() === 'pov'", timeout=20000); shut() if who() else None; ok(p.locator('#pov').is_visible(), 'and the 3D view comes back afterwards')
            js("LabWorld.pov().walk(['down'])"); still(); errs = [e for e in errs if 'context lost' not in e.lower() and 'CONTEXT_LOST' not in e]

            js("document.getElementById('forget').click()"); ok(at() == [15, 28] and js("LabWorld.saved().coat") is False, 'Start over goes back to the start')
            # nothing solid can be walked through, wherever the student pushes
            bad = js("""(() => { const W = LabWorld, P = W.pov(); let bad = 0, s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; W.saved().coat = true;
              for (let i = 0; i < 6000; i++) { P.me.yaw = r() * 6.28; P.push(0.3 + r()); if (!W.floor.walkable(...P.at())) bad++; } return bad; })()""")
            ok(bad == 0, 'walls and benches hold', bad)
    ok(errs == [], 'no errors in the console', errs)
    b.close()
print(f'pov {mode}:', f'{len(fails)} of {count[0]} checks failed' if fails else f'all {count[0]} checks passed'); sys.exit(1 if fails else 0)
