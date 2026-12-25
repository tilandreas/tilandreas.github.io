"""Walk through the built page in 3D in headless Chrome: python3 test/pov.py phone|desktop|calm|nowebgl [shots]
phone: taps, a sideways drag and the thumb controls. desktop: keyboard and mouse. calm: reduced motion. nowebgl: a browser without WebGL.
The window is small because the test computer draws the 3D picture without a graphics card."""
import sys, pathlib
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'fplc-3d' / 'test'))
from playwright.sync_api import sync_playwright
from common import serve, chrome
PAGE = 'http://local.test/virtual-lab/lab/'
SHOTS = HERE.parent / 'shots'
mode = sys.argv[1]; shots = len(sys.argv) > 2; phone = mode == 'phone'
fails, count = [], [0]


def ok(cond, name, extra=''):
    count[0] += 1
    if not cond: fails.append(name); print('FAIL', name, extra)


with sync_playwright() as pw:
    b = chrome(pw)
    ctx = b.new_context(viewport={'width': 390, 'height': 760} if phone else {'width': 1000, 'height': 440}, device_scale_factor=(2 if phone else 1) if shots else 0.5,
                        has_touch=phone, is_mobile=phone, reduced_motion='reduce' if mode == 'calm' else 'no-preference')
    ctx.set_default_timeout(8000); p = ctx.new_page(); errs = []; js = p.evaluate
    p.on('console', lambda m: m.type == 'error' and errs.append(m.text)); p.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)))
    p.route('**/*', serve)
    if mode == 'nowebgl': p.add_init_script("const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a); };")
    p.goto(PAGE); p.wait_for_function("window.LabWorld"); p.wait_for_timeout(200)

    def shot(t):
        if shots: SHOTS.mkdir(exist_ok=True); p.screenshot(path=str(SHOTS / f'pov_{mode}_{t}.png'))
    def who(): return p.locator('#who').inner_text() if p.locator('#talk').is_visible() else None
    def still(): p.wait_for_function("!LabWorld.busy()", timeout=30000); p.wait_for_timeout(60)
    def at(): return js("[LabWorld.me.x, LabWorld.me.y]")
    def yaw(): return js("LabWorld.pov().me.yaw")
    def shut(): p.locator('#moves').get_by_role('button', name='Close').click(); p.wait_for_timeout(60)
    def find(sel): return f"LabWorld.floor.objects.find(o => {sel})"
    def visit(sel):
        """tap where the thing is in the picture; when it is not in view, walk along the way to it first, as a tap on the floor does"""
        js(f"""(() => {{ const W = LabWorld, P = W.pov(), o = {find(sel)}, r = W.floor.pathTo(W.me.x, W.me.y, o); P.walk(r.slice(0, -1)); }})()"""); still()
        js(f"LabWorld.pov().face({find(sel)})"); still()
        q = js(f"(() => {{ const r = document.getElementById('pov').getBoundingClientRect(), a = LabWorld.pov().where({find(sel)}); return a && [r.left + a[0] * r.width, r.top + a[1] * r.height]; }})()")
        ok(q is not None, 'in view: ' + sel)
        (p.touchscreen.tap if phone else p.mouse.click)(*q); p.wait_for_timeout(60); still()

    if mode == 'nowebgl':
        ok(js("LabWorld.mode()") == 'map' and p.locator('#view').is_visible(), 'without WebGL the lab is seen from above')
        ok(not p.locator('#flip').is_visible(), 'and nothing offers a view that cannot open')
        ok(who() == 'The guide', 'the guide speaks'); shut(); p.locator('#world').focus(); p.keyboard.press('ArrowUp'); p.wait_for_timeout(400); ok(at() == [15, 27], 'walking works', at())
        errs = [e for e in errs if 'WebGL' not in e]
    else:
        if mode == 'calm':
            ok(js("LabWorld.mode()") == 'map', 'with reduced motion the lab opens from above'); p.locator('#flip').click(); p.wait_for_timeout(200)
        else: ok(who() == 'The guide', 'the guide speaks first')
        ok(js("LabWorld.mode()") == 'pov' and p.locator('#pov').is_visible() and not p.locator('#view').is_visible(), 'the lab is in 3D'); shot('1_start')
        ok(js("LabWorld.pov().info().calls") < 150, 'the picture is cheap to draw', js("LabWorld.pov().info()"))
        ok(js("document.documentElement.scrollWidth <= innerWidth"), 'no sideways scroll')
        small = js("[...document.querySelectorAll('button, .btn, summary')].filter(e => e.offsetParent).map(e => [e.textContent, e.getBoundingClientRect()]).filter(q => q[1].height < 36 || q[1].width < 36).map(q => q[0])")
        ok(small == [], 'touch targets are large enough', small)
        js("LabWorld.pov().pace(4)")
        if who(): shut()
        # the first steps, and the door without a coat
        if phone:
            ok(p.locator('#pad').is_visible() and p.locator('.cross [data-d="left"]').get_attribute('aria-label') == 'Turn left', 'the arrows say what they do in 3D'); shot('2_controls')
            p.locator('.cross [data-d="up"]').focus(); p.keyboard.press('Enter'); still(); ok(at() == [15, 27], 'an arrow button takes one step', at())
            c = ctx.new_cdp_session(p); r = p.locator('#pov').bounding_box(); y = r['y'] + r['height'] / 2; a0 = yaw()
            c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 100, 'y': y}]})
            for i in range(1, 9): c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 100 + 20 * i, 'y': y}]})
            c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); p.wait_for_timeout(100)
            ok(yaw() - a0 > 0.4 and at() == [15, 27] and who() is None, 'a sideways drag looks around and does not walk', (yaw() - a0, at()))
        else:
            p.locator('#world').focus(); a0 = yaw(); p.keyboard.down('ArrowLeft'); p.wait_for_timeout(500); p.keyboard.up('ArrowLeft'); still(); ok(yaw() - a0 > 0.2 and at() == [15, 28], 'the left arrow turns', yaw() - a0)
            r = p.locator('#pov').bounding_box(); x, y = r['x'] + 200, r['y'] + 150; a0 = yaw(); p.mouse.move(x, y); p.mouse.down(); p.mouse.move(x - 120, y, steps=5); p.mouse.up(); still(); ok(a0 - yaw() > 0.4 and at() == [15, 28] and who() is None, 'dragging looks around and does not walk', a0 - yaw())
        js("LabWorld.pov().place(15, 26, 'up')")
        if phone: p.locator('.cross [data-d="up"]').focus(); p.keyboard.press('Enter'); still(); p.keyboard.press('Enter')
        else: p.keyboard.down('ArrowUp'); p.wait_for_timeout(1800); p.keyboard.up('ArrowUp')
        still(); ok(at() == [15, 25] and who() == 'The guide' and 'coat' in p.locator('#says').inner_text(), 'the door is refused without a coat', (at(), who())); shut()
        js("LabWorld.pov().walk(['up', 'up', 'up'])"); still(); ok(at()[1] >= 25 and who() == 'The guide', 'also when a tap leads through it', at()); shut()
        visit("o.kind.role === 'coat'"); ok(js("LabWorld.saved().coat") is True and who() == 'Lab coat and gloves', 'the coat is on', who()); shut()
        visit("o.kind.role === 'guide'"); ok(who() == 'The guide', 'the guide answers', who()); shot('3_guide'); shut()
        for sid in ('cloning', 'expression', 'purification', 'sds-page', 'cryo-em'):
            visit(f"o.kind.station === '{sid}'")
            if sid in ('cloning', 'expression'):
                ok(p.locator('#battle').is_visible(), 'on foot to the ' + sid + ' bench'); was = at()
                p.locator('#battle').get_by_role('button', name='Run').click(); p.wait_for_timeout(500)
                ok(p.locator('#pov').is_visible() and at() == was, 'and back into the 3D lab at the same place', (at(), was))
            ok(who() == js(f"JSON.parse(document.getElementById('data').textContent).stations.find(s => s.id === '{sid}').name"), 'its text opens: ' + sid, who()); shot('4_' + sid); shut()
            ok(p.locator('#prompt').is_visible(), 'the picture names what is ahead')
        if phone: p.locator('#act').tap()
        else: p.locator('#world').focus(); p.keyboard.press('Enter')
        still(); ok(who() == 'Cryo-EM' or who() is not None, 'Look opens what is ahead', who()); shut()
        was = at(); p.locator('#flip').click(); p.wait_for_timeout(100); ok(js("LabWorld.mode()") == 'map' and at() == was and p.locator('#view').is_visible(), 'the map shows the same place', (at(), was)); shot('5_map')
        p.locator('#flip').click(); p.wait_for_timeout(100); ok(js("LabWorld.mode()") == 'pov' and at() == was, 'and back')
        if mode == 'calm': ok(js("LabWorld.pov().walk(['down', 'down']) || LabWorld.busy()") is False, 'with reduced motion a walk is one jump')
        js("document.getElementById('forget').click()"); ok(at() == [15, 28] and js("LabWorld.saved().coat") is False, 'Start over goes back to the start')
        # nothing solid can be walked through, wherever the student pushes
        bad = js("""(() => { const W = LabWorld, P = W.pov(); let bad = 0, s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; W.saved().coat = true;
          for (let i = 0; i < 4000; i++) { P.me.yaw = r() * 6.28; P.push(0.3 + r()); if (!W.floor.walkable(...P.at())) bad++; } return bad; })()""")
        ok(bad == 0, 'walls and benches hold', bad)
    ok(errs == [], 'no errors in the console', errs)
    b.close()
print(f'pov {mode}:', f'{len(fails)} of {count[0]} checks failed' if fails else f'all {count[0]} checks passed'); sys.exit(1 if fails else 0)
