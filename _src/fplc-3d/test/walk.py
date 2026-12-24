"""A whole visit in headless Chrome, with real taps: parts, valves, the tour, the quiz, the list.
Usage: python3 test/walk.py phone|desktop [shots]   (with "shots", screenshots go to shots/)"""
import sys
from playwright.sync_api import sync_playwright
from common import serve, chrome, PAGE, SHOTS
mode = sys.argv[1]; shots = len(sys.argv) > 2; phone = mode == 'phone'
fails = []; count = [0]
def ok(cond, name, extra=''):
    count[0] += 1
    if not cond: fails.append(name); print('FAIL', name, extra)
with sync_playwright() as pw:
    b = chrome(pw)
    ctx = b.new_context(viewport={'width': 390, 'height': 800} if phone else {'width': 1280, 'height': 860}, device_scale_factor=2, has_touch=phone, is_mobile=phone)
    p = ctx.new_page(); errs = []; asked = []; js = p.evaluate
    p.on('console', lambda m: m.type == 'error' and errs.append(m.text)); p.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)))
    p.on('request', lambda r: not r.url.startswith(('http://local.test/', 'data:')) and asked.append(r.url))
    p.route('**/*', serve); p.goto(PAGE); p.wait_for_timeout(700)
    panel = p.locator('#panel'); n = [0]
    def settle(): p.wait_for_timeout(1100)
    def shot(tag, full=False):
        if not shots: return
        settle(); n[0] += 1; SHOTS.mkdir(exist_ok=True)
        p.screenshot(path=str(SHOTS / f'{mode}_{n[0]:02d}_{tag}.png'), full_page=full)
    def press(text): panel.get_by_role('button', name=text, exact=True).first.click(); p.wait_for_timeout(120)
    def at(pid): return js("id => { const s = VLab.lab().screenOf(id, true), r = document.getElementById('gl').getBoundingClientRect(); return s && [r.left + s.x, r.top + s.y]; }", pid)
    def tap(pid):
        q = at(pid)
        if q is None: ok(False, pid + ' is on screen'); return
        (p.touchscreen.tap if phone else p.mouse.click)(q[0], q[1]); p.wait_for_timeout(120)
    def flowing(): return set(js("Object.keys(VLab.lab().tubes).filter(k => VLab.lab().tubes[k].flow)"))
    def heading(): return panel.locator('h2').inner_text()

    ok(js("VLab.lab().ok") is True, '3D view started'); ok('Tap any part' in heading(), 'the page says what to do'); shot('start')
    ok(js("Object.keys(Words.PARTS).filter(k => !VLab.lab().parts[k] || VLab.lab().parts[k].name !== Words.PARTS[k].name)") == [], 'every text belongs to a part of the model, with the same name')
    ok(js("Object.keys(VLab.lab().parts).filter(k => !VLab.lab().parts[k].sub && !Words.PARTS[k])") == [], 'every part of the model has a text')
    ok(flowing() == set(), 'nothing moves before a part is picked')

    # a tap opens the card, moves the camera and lights the tubing
    d0 = js("VLab.lab().camera.d"); tap('collector'); ok(heading() == 'Fraction collector', 'a tap opens the card', heading()); settle()
    ok(js("VLab.lab().camera.d") < d0 * 0.8, 'the camera goes to the part')
    ok(js("VLab.lab().lit()") == ['of'], 'the tubing of the part is lit'); shot('collector')
    if phone:
        r = js("(() => { const v = document.querySelector('.view').getBoundingClientRect(), c = document.getElementById('panel').getBoundingClientRect(); return [v.top, v.bottom, c.top, innerHeight]; })()")
        ok(abs(r[0]) < 3 and r[1] <= r[2] + 1 and r[3] - r[2] > 250, 'model and start of the card are in view together', r)
        js("window.scrollBy(0, 150)"); p.wait_for_timeout(300); ok(abs(js("document.querySelector('.view').getBoundingClientRect().top")) < 3, 'the model stays while the card scrolls')
    press('Outlet valve'); ok(heading() == 'Outlet valve', 'a neighbour opens from the card'); settle()
    tap('outv'); ok(heading() == 'Outlet valve', 'after the camera has moved, taps still land', heading())

    # valves
    ok('ow' in flowing() and 'of' not in flowing(), 'the liquid goes to waste at first')
    press('Fraction collector'); ok(js("VLab.lab().valveAt('outv')") == 'frac' and 'of' in flowing() and 'ow' not in flowing(), 'turning the outlet valve sends it to the collector', flowing())
    js("VLab.pick('inj')"); settle(); ok(js("VLab.lab().valveAt('outv')") == 'frac', 'the valve stays where it was put')
    for name, pos, yes, no in [('Inject', 'inject', {'loop', 'mx', 'ic'}, {'spOut'}), ('Direct inject', 'direct', {'spIn', 'spOut', 'ic', 'c1a'}, {'mx', 'loop'}), ('System pump waste', 'syswaste', {'mx', 'w1'}, {'ic', 'c1a', 'cu'}),
                              ('Sample pump waste', 'samplewaste', {'spOut', 'w2'}, {'mx', 'ic'}), ('Sample pump load', 'sampleload', {'spOut', 'loop', 'w1'}, {'mx', 'ic'}), ('Manual load', 'load', {'mx', 'ic', 'c1a'}, {'loop', 'spOut'})]:
        press(name); f = flowing(); ok(js("VLab.lab().valveAt('inj')") == pos and yes <= f and not no & f, name + ' shows its way', f)
        ok(panel.locator('[aria-pressed=true]').inner_text() == name and js("document.activeElement.textContent") == name, name + ' is marked and keeps the focus')
        if pos == 'inject': shot('inject', True)
        if pos == 'direct': press('See it on the whole bench'); shot('direct_bench'); js("VLab.pick('inj')")
    ok('Buffer → Inlet valve → System pump A' in panel.inner_text(), 'the way is also written out')
    for k in js("Object.keys(Words.PARTS)"): js("k => VLab.pick(k)", k); ok(heading() == js("k => Words.PARTS[k].name", k), 'card of ' + k)
    js("VLab.pick('column')"); shot('column'); js("VLab.pick('syringe')"); shot('syringe'); js("VLab.pick('spump')"); shot('samplepump'); js("VLab.pick('pumpA')"); shot('pump')
    press('Show the whole bench'); settle(); ok('Tap any part' in heading() and flowing() == set() and js("VLab.lab().lit()") == [], 'back to the whole bench')

    # inside the column
    js("VLab.pick('column')"); press('Look inside the column'); ok(heading() == 'Inside an affinity column' and p.locator('#inside').is_visible() and not p.locator('#gl').is_visible(), 'the column opens over the model')
    if shots: p.wait_for_timeout(5500)
    shot('inside_load'); p.wait_for_timeout(400); ok(js("VLab.app.inside.run.now()") > 0.2, 'the drawing moves')
    press('Next: wash'); ok('Step 2 of 3' in panel.inner_text() and js("VLab.app.inside.run.out.length") > 0, 'the next step finishes the one before'); press('Next: elute')
    if shots: p.wait_for_timeout(4500)
    shot('inside_elute'); js("VLab.app.inside.run.finish()"); p.wait_for_timeout(150); shot('inside_end'); press('Play again'); ok('Step 1 of 3' in panel.inner_text(), 'it plays again')
    press('Size exclusion'); ok(heading() == 'Inside a size exclusion column', 'the other kind of column'); press('Next: they separate'); js("VLab.app.inside.run.finish()"); shot('inside_sec'); press('Next: they come out'); js("VLab.app.inside.run.finish()"); shot('inside_sec_end')
    press('Back to the model'); ok(heading() == 'Column' and p.locator('#gl').is_visible() and p.locator('#inside').is_hidden(), 'and back to the model')
    js("VLab.pick('uv')"); press('See how a peak forms'); ok(heading() == 'Inside an affinity column', 'the UV monitor leads there too'); press('Back to the model'); press('Show the whole bench')

    # tour
    press('Follow the liquid'); ok('Stop 1 of 13' in panel.inner_text(), 'the tour starts at the bottle')
    for k in range(5): press('Next')
    ok(heading() == 'Injection valve' and flowing() == {'inA1', 'ivA', 'pA', 'pm', 'mx'} and js("VLab.lab().lit()") == ['mx'], 'the liquid has come as far as the stop', flowing())
    ok(js("document.activeElement.tagName") == 'H2', 'the focus goes to the new stop'); shot('tour')
    js("VLab.pick('uv')"); ok(heading() == 'Injection valve', 'a tap does not break the tour off')
    press('Back'); ok(heading() == 'Mixer', 'Back goes one stop back')
    for k in range(8): press('Next')
    ok(heading() == 'Fraction collector' and 'of' in flowing(), 'the last stop is the collector'); press('Finish the tour'); ok('Tap any part' in heading() and js("VLab.app.pos.outv") == 'waste', 'the tour ends')

    # quiz
    press('Quiz: find ten parts'); settle(); ok(js("document.querySelectorAll('.l3-part:not([style*=none])').length") == 0, 'the quiz hides the names')
    first = js("VLab.app.quiz.order[0]"); js("k => VLab.pick(k)", 'waste' if first != 'waste' else 'uv'); ok('The ring shows' in p.locator('#toast').inner_text(), 'a wrong answer shows where the part is'); shot('quiz')
    for k in range(10): js("VLab.pick(VLab.app.quiz.order[VLab.app.quiz.i])")
    ok('You found 9 of 10' in heading(), 'the quiz counts first taps', heading()); press('Back to the parts'); ok('Tap any part' in heading(), 'and goes back')

    # the list, the camera, the page
    p.locator('#pickRow summary').click(); p.select_option('#pickSel', 'uv'); p.locator('#pickGo').click(); ok(heading() == 'UV monitor', 'the list opens a card without a tap'); settle()
    p.locator('#gl').scroll_into_view_if_needed(); box = p.locator('#gl').bounding_box(); cx = box['x'] + box['width'] / 2; cy = box['y'] + box['height'] / 2; th = js("VLab.lab().camera.th"); d0 = js("VLab.lab().camera.d")
    if phone:
        cdp = ctx.new_cdp_session(p)
        def touch(kind, xs): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': cy, 'id': i} for i, x in enumerate(xs)]})
        touch('touchStart', [cx - 30, cx + 30])
        for k in range(1, 7): touch('touchMove', [cx - 30 - 12 * k, cx + 30 + 12 * k])
        touch('touchEnd', []); p.wait_for_timeout(100); ok(js("VLab.lab().camera.d") < d0 * 0.6, 'a pinch zooms')
    else:
        p.mouse.move(cx, cy); p.mouse.down(); p.mouse.move(cx + 120, cy + 10, steps=6); p.mouse.up(); ok(abs(js("VLab.lab().camera.th") - th) > 0.3, 'a drag turns the model')
        p.mouse.wheel(0, -400); p.wait_for_timeout(100); ok(js("VLab.lab().camera.d") < d0 * 0.8, 'the wheel zooms')
        d0 = js("VLab.lab().camera.d"); p.locator('#gl').focus(); p.keyboard.press('ArrowLeft'); p.keyboard.press('-'); ok(js("VLab.lab().camera.d") > d0, 'keys work on the model')
    ok(heading() == 'UV monitor', 'and does not count as a tap')
    js("VLab.pick('inj')"); p.locator('.notes summary').click(); ok(p.locator('#srcList a').count() == 2, 'the sources are listed')
    ok(js("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 1, 'no sideways scroll')
    small = js("Array.from(document.querySelectorAll('button, select, summary')).filter(e => { const h = e.getBoundingClientRect().height; return h > 0 && h < 36; }).map(e => e.textContent.trim().slice(0, 30))"); ok(not small, 'touch targets are at least 36 px high', small)
    info = js("(() => { const i = VLab.lab().three.renderer.info.render; return [i.calls, i.triangles]; })()"); ok(info[0] < 600 and info[1] < 400000, 'the scene stays light', info)
    ok(not errs, 'no console errors', errs); ok(not asked, 'the page asks no other host for anything', asked)
    b.close()
print('FAILED: ' + ', '.join(fails) if fails else f'walk {mode}: all {count[0]} checks passed')
sys.exit(1 if fails else 0)
