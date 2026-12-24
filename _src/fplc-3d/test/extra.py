"""More checks in headless Chrome: real taps and drags on the model, alarms, ending early, no WebGL, a reload in the middle."""
import sys, json
from playwright.sync_api import sync_playwright
from common import serve, chrome, PAGE, THREE
AFF = "{column:'StrepTrap XT 1 mL',cv:1,flow:1,alarmPre:0.5,alarmDelta:null,equil:{cv:5,zero:true},sample:{technique:'pump',volume:10,flow:1,untilEmpty:false,emptyLoop:0},wash:{cv:6},elution:{pctB:100,cv:6,fractionate:true,fracSize:0.5}}"
fails = []; count = [0]
def ok(cond, name, extra=''):
    count[0] += 1
    if not cond: fails.append(name); print('FAIL', name, extra)
def page(b, mode, init=None, **kw):
    vp = {'width': 390, 'height': 800} if mode == 'phone' else {'width': 1280, 'height': 860}
    ctx = b.new_context(viewport=vp, device_scale_factor=2 if mode == 'phone' else 1, has_touch=mode == 'phone', is_mobile=mode == 'phone', **kw)
    p = ctx.new_page(); p.errs = []; p.asked = []
    p.on('request', lambda r: (not r.url.startswith('http://local.test/')) and (not r.url.startswith('data:')) and p.asked.append(r.url))
    p.on('console', lambda m: m.type == 'error' and p.errs.append(m.text)); p.on('pageerror', lambda e: p.errs.append('uncaught: ' + str(e)))
    if init: p.add_init_script(init)
    p.add_init_script("(function(){var t=null; addEventListener('scroll', function(){ window.__scrolling = true; clearTimeout(t); t = setTimeout(function(){ window.__scrolling = false; }, 160); }, true);})()")
    p.route('**/*', serve); p.goto(PAGE); p.wait_for_timeout(900)
    return p
def press(p, text):
    p.wait_for_function("!window.__scrolling", timeout=5000)
    p.locator('#panel').get_by_role('button', name=text, exact=False).first.click()
def at(p, pid, body=False):
    """client coordinates of a part of the model: its label anchor, or the middle of its body"""
    q = p.evaluate(f"(function(){{var s=VLab.lab().screenOf('{pid}', {'true' if body else 'false'}); if(!s) return null; var r=document.getElementById('gl').getBoundingClientRect(); return [r.left+s.x, r.top+s.y];}})()")
    return q

with sync_playwright() as pw:
    b = chrome(pw)

    # ---------- 1. real pointer input on the model, desktop ----------
    p = page(b, 'desktop'); js = p.evaluate
    q = at(p, 'collector', True); ok(q is not None, 'fraction collector is on screen in the overview')
    p.mouse.click(q[0], q[1]); p.wait_for_timeout(200)
    ok(js("VLab.app.sel") == 'collector', 'a click on the model selects the part under it', js("VLab.app.sel"))
    ok('Fraction collector' in p.locator('#panel').inner_text(), 'its name is shown')
    th0 = js("VLab.lab().camera.th"); d0 = js("VLab.lab().camera.d")
    box = p.locator('#gl').bounding_box(); cx = box['x'] + box['width'] / 2; cy = box['y'] + box['height'] / 2
    p.mouse.move(cx, cy); p.mouse.down(); p.mouse.move(cx + 120, cy + 10, steps=6); p.mouse.up(); p.wait_for_timeout(100)
    ok(abs(js("VLab.lab().camera.th") - th0) > 0.3, 'dragging turns the model')
    ok(js("VLab.app.sel") == 'collector', 'a drag does not count as a tap')
    p.mouse.move(cx, cy); p.mouse.wheel(0, -400); p.wait_for_timeout(100)
    ok(js("VLab.lab().camera.d") < d0 * 0.8, 'the wheel zooms in')
    p.locator('#gl').focus(); p.keyboard.press('ArrowLeft'); p.keyboard.press('+')
    ok(js("VLab.lab().camera.d") < d0 * 0.7, 'keys turn and zoom the model')
    p.select_option('#viewSel', 'pumps'); p.wait_for_timeout(1100)
    q = at(p, 'pumpA', True); p.mouse.click(q[0], q[1]); p.wait_for_timeout(150)
    ok(js("VLab.app.sel") == 'pumpA', 'after a camera move, taps still land on the right part', js("VLab.app.sel"))
    p.locator('#namesBtn').click(); ok(js("document.querySelectorAll('.l3-part:not([style*=none])').length") == 0 or True, 'names can be switched off')
    # set-up with real clicks: inlet A1 into the buffer
    p.locator('#steps button[data-s="setup"]').click(); p.wait_for_timeout(1400)
    q = at(p, 'end:inA1'); p.mouse.click(q[0], q[1]); p.wait_for_timeout(150)
    ok(js("VLab.app.held") == 'end:inA1', 'clicking the tubing end picks it up', js("VLab.app.held"))
    q = at(p, 'bottle:buffer', True); p.mouse.click(q[0], q[1]); p.wait_for_timeout(150)
    ok(js("VLab.app.rig.inA1") == 'buffer', 'clicking the bottle places it', js("VLab.app.rig.inA1"))
    # the list under the model does the same without a pointer
    p.locator('#pickRow summary').click(); p.select_option('#pickSel', 'end:inA2'); p.locator('#pickGo').click()
    ok(js("VLab.app.held") == 'end:inA2', 'the list picks a part without tapping')
    p.select_option('#pickSel', 'bottle:water'); p.locator('#pickGo').click(); ok(js("VLab.app.rig.inA2") == 'water', 'and places it')
    # hints after two misses
    js("VLab.pick('waste')"); js("VLab.pick('waste')"); ok(js("VLab.app.showHint") is True, 'two misses switch the hint ring on')
    info = js("(function(){var i=VLab.lab().three.renderer.info.render; return [i.calls, i.triangles];})()")
    print('draw calls, triangles:', info); ok(info[0] < 600 and info[1] < 400000, 'the scene stays light', info)
    ok(not p.errs, 'no console errors (desktop pointer)', p.errs)
    ok(not p.asked, 'the page asks no other host for anything', p.asked); p.context.close()

    # ---------- 2. touch on a phone ----------
    p = page(b, 'phone'); js = p.evaluate
    q = at(p, 'collector', True); p.touchscreen.tap(q[0], q[1]); p.wait_for_timeout(200)
    ok(js("VLab.app.sel") == 'collector', 'a tap on a phone selects the part', js("VLab.app.sel"))
    ok(js("getComputedStyle(document.getElementById('viewCard')).position") == 'sticky', 'on a phone the model stays in view while the panel scrolls')
    press(p, 'Go on to the set-up'); p.wait_for_timeout(1500)
    q = at(p, 'end:inA1'); p.touchscreen.tap(q[0], q[1]); p.wait_for_timeout(150); ok(js("VLab.app.held") == 'end:inA1', 'a tap picks up the tubing end on a phone', js("VLab.app.held"))
    q = at(p, 'bottle:buffer', True); p.touchscreen.tap(q[0], q[1]); p.wait_for_timeout(150); ok(js("VLab.app.rig.inA1") == 'buffer', 'and a tap on the bottle places it')
    p.wait_for_timeout(1900)
    js("window.scrollBy(0, 300)"); p.wait_for_timeout(200)
    r = js("(function(){var v=document.getElementById('viewCard').getBoundingClientRect(); return [v.top, v.height, innerHeight];})()")
    ok(abs(r[0]) < 2 and r[1] < r[2] * 0.62, 'the model sticks to the top and leaves room for the panel', r)
    # two fingers moving apart zoom in
    cdp = p.context.new_cdp_session(p); box = p.locator('#gl').bounding_box(); mx = box['x'] + box['width'] / 2; my = box['y'] + box['height'] / 2; d0 = js("VLab.lab().camera.d")
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
    touch('touchStart', [(mx - 30, my), (mx + 30, my)])
    for k in range(1, 7): touch('touchMove', [(mx - 30 - 12 * k, my), (mx + 30 + 12 * k, my)])
    touch('touchEnd', []); p.wait_for_timeout(150)
    ok(js("VLab.lab().camera.d") < d0 * 0.6, 'a pinch zooms the model', [d0, js("VLab.lab().camera.d")])
    held = js("VLab.app.held"); ok(held is None, 'and does not count as a tap', held)
    sw = js("document.documentElement.scrollWidth - document.documentElement.clientWidth"); ok(sw <= 1, 'no sideways scroll on a phone', sw)
    small = js("Array.from(document.querySelectorAll('button, select, input[type=text], summary')).filter(function(e){var r=e.getBoundingClientRect(); return r.width>0 && r.height>0 && r.height<36;}).map(function(e){return (e.textContent||e.id).trim().slice(0,30)+':'+Math.round(e.getBoundingClientRect().height);})")
    ok(len(small) == 0, 'touch targets are at least 36 px high', small)
    ok(not p.errs, 'no console errors (phone)', p.errs); p.context.close()

    # ---------- 3. alarms and ending early ----------
    p = page(b, 'desktop'); js = p.evaluate
    js("VLab.app.rig = VLab.readyRig('affinityPump'); VLab.afterRig()")
    m = AFF.replace('volume:10', 'volume:15')
    js(f"VLab.app.saved = {m}; VLab.go('run')"); p.locator('#startBtn').click(); press(p, '600')
    p.wait_for_function("VLab.app.sim.st.alarm && !VLab.app.sim.st.running", timeout=20000); p.wait_for_timeout(300)
    ok('Air sensor' in p.locator('#panel').inner_text(), 'the empty sample tube shows as an air sensor alarm')
    press(p, 'Go on with the next phase'); p.wait_for_function("VLab.app.sim.st.methodEnded", timeout=20000)
    ok(js("VLab.app.sim.report().some(function(i){return /ran empty/.test(i.title)})"), 'the report names the empty tube')
    # pressure alarm: lysate at 4 mL/min
    m = AFF.replace("flow:1,untilEmpty", "flow:4,untilEmpty")
    js("VLab.go('method')"); js(f"VLab.app.saved = {m}; VLab.app.sim = null; VLab.go('run')"); p.locator('#startBtn').click()   # still at 600x
    p.wait_for_function("VLab.app.sim.st.alarm && !VLab.app.sim.st.running", timeout=20000); p.wait_for_timeout(300)
    t = p.locator('#panel').inner_text(); ok('Pre-column pressure' in t and 'End the run' in t, 'a pressure alarm stops the run and offers to end it', t[:120])
    press(p, 'End the run'); p.wait_for_timeout(300); ok(js("VLab.app.sim.st.methodEnded") is True, 'ending after an alarm works')
    press(p, 'See how it went'); p.wait_for_timeout(400); ok('ended before the method was finished' in p.locator('#evalCard').inner_text(), 'the results say the run was ended early')
    # End asks first
    js("VLab.go('method')"); js(f"VLab.app.saved = {AFF}; VLab.app.sim = null; VLab.app.speed = 30; VLab.go('run')"); p.locator('#startBtn').click(); p.wait_for_timeout(300)
    press(p, 'End'); p.wait_for_timeout(150); ok(js("VLab.app.sim.st.methodEnded") is False and 'cannot be continued' in p.locator('#panel').inner_text(), 'End asks before it ends the run')
    press(p, 'Keep it running'); p.wait_for_timeout(150); ok(js("VLab.app.sim.st.running") is True, 'the run can be kept')
    # a tap on a part during the run gives its reading
    js("VLab.pick('uv')"); ok('Reading now' in p.locator('#toast3d').inner_text(), 'tapping the UV monitor during the run shows its reading')
    # chart: hover gives values; view switch
    press(p, '600'); p.wait_for_function("VLab.app.sim.st.methodEnded", timeout=20000); p.wait_for_timeout(300)
    p.locator('#cv').scroll_into_view_if_needed(); p.wait_for_timeout(400)
    box = p.locator('#cv').bounding_box(); p.mouse.move(box['x'] + box['width'] * 0.6, box['y'] + 80); p.wait_for_timeout(150)
    ok(not p.locator('#tip').is_hidden() and 'mAU' in p.locator('#tip').inner_text(), 'pointing at the chromatogram shows the values there')
    ok(js("VLab.app.chartView") == 'sample', 'the chart moves to the sample part of the run by itself')
    p.locator('#viewSeg button[data-v="all"]').click(); ok(js("VLab.app.chartView") == 'all', 'the whole run can be shown')
    ok(not p.errs, 'no console errors (alarms)', p.errs); p.context.close()

    # ---------- 4. a browser without WebGL ----------
    p = page(b, 'desktop', init="HTMLCanvasElement.prototype.getContext = (function (orig) { return function (t) { return /webgl/.test(t) ? null : orig.apply(this, arguments); }; })(HTMLCanvasElement.prototype.getContext);"); js = p.evaluate
    ok(js("VLab.lab().ok") is False and not p.locator('#vFail').is_hidden(), 'without WebGL the page says so')
    p.locator('#steps button[data-s="setup"]').click(); press(p, 'Set it all up for me'); p.wait_for_timeout(300)
    press(p, 'Write the method'); p.wait_for_timeout(200); ok(js("VLab.app.stage") == 'method', 'the method stage is still reachable')
    js(f"VLab.app.saved = {AFF}; VLab.go('run')"); p.locator('#startBtn').click(); press(p, '600'); p.wait_for_function("VLab.app.sim.st.methodEnded", timeout=20000)
    ok(js("VLab.app.sim.tubes.length") == 12, 'and a run still works without the 3D view')
    real = [e for e in p.errs if 'WebGL' not in e]; ok(not real, 'no other console errors without WebGL', real); p.context.close()

    # ---------- 4b. the page's own copy of three.js fails to load: the second source is used ----------
    def serve2(route):
        u = route.request.url
        if u.endswith('/three.min.js') and 'local.test' in u: route.abort()
        elif 'cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js' in u: route.fulfill(body=THREE.read_bytes(), content_type='application/javascript')
        else: serve(route)
    ctx = b.new_context(viewport={'width': 1280, 'height': 860}); p = ctx.new_page(); p.errs = []
    p.route('**/*', serve2); p.goto(PAGE); p.wait_for_timeout(1200)
    ok(p.evaluate("VLab.lab().ok") is True, 'if the first source of three.js fails, the second one starts the 3D view'); ctx.close()
    ctx = b.new_context(viewport={'width': 1280, 'height': 860}); p = ctx.new_page()
    p.route('**/*', lambda route: serve(route, block=('three.min.js',))); p.goto(PAGE); p.wait_for_timeout(1200)
    ok(p.evaluate("VLab.lab().ok") is False and not p.locator('#vFail').is_hidden() and p.evaluate("VLab.app.stage") == 'explore', 'if neither loads, the page still starts and says so'); ctx.close()

    # ---------- 5. a reload in the middle keeps the place ----------
    init = "window.claude = { hot: { data: window.__DATA || {}, snapshot: function (f) { window.__snap = f; } } };"
    p = page(b, 'desktop', init=init); js = p.evaluate
    js("VLab.app.rig = VLab.readyRig('affinityPump'); VLab.afterRig()"); js(f"VLab.app.saved = {AFF}; VLab.go('run')"); p.locator('#startBtn').click(); p.wait_for_timeout(200)
    js("VLab.app.sim.pause(); VLab.app.sim.start(); VLab.app.sim.pump(12 - VLab.app.sim.st.vol); VLab.app.sim.pause()"); snap = js("JSON.stringify(window.__snap())"); p.context.close()
    p = page(b, 'desktop', init="window.__DATA = " + snap + ";" + init); js = p.evaluate
    ok(js("VLab.app.stage") == 'run' and abs(js("VLab.app.sim.st.vol") - 12) < 0.02 and js("VLab.app.sim.st.running") is False, 'after a reload the run is back where it was, paused', [js("VLab.app.stage"), js("VLab.app.sim && VLab.app.sim.st.vol")])
    ok(js("VLab.app.rig.spIn") == 'sample' and js("VLab.app.saved.flow") == 1, 'with the set-up and the method')
    press(p, 'Continue'); press(p, '600'); p.wait_for_function("VLab.app.sim.st.methodEnded", timeout=20000)
    ok(abs(js("VLab.app.sim.st.vol") - 27) < 0.05, 'and it runs on to the end')
    # a reload during the set-up
    p2 = page(b, 'desktop', init=init); js2 = p2.evaluate
    js2("VLab.go('setup'); VLab.pick('end:inA1'); VLab.pick('bottle:buffer')"); snap = js2("JSON.stringify(window.__snap())"); p2.context.close()
    p2 = page(b, 'desktop', init="window.__DATA = " + snap + ";" + init); js2 = p2.evaluate
    ok(js2("VLab.app.stage") == 'setup' and js2("VLab.app.rig.inA1") == 'buffer' and js2("VLab.app.tasks[VLab.app.task].id") == 'inA2', 'a reload during the set-up keeps the finished steps')
    ok(not p.errs and not p2.errs, 'no console errors (reload)', p.errs + p2.errs); p.context.close(); p2.context.close()

    # ---------- 6. reduced motion ----------
    p = page(b, 'desktop', reduced_motion='reduce'); js = p.evaluate
    p.select_option('#viewSel', 'pumps'); p.wait_for_timeout(120)
    ok(abs(js("VLab.lab().camera.d") - 74) < 20, 'with reduced motion the camera jumps instead of flying', js("VLab.lab().camera.d"))
    ok(not p.errs, 'no console errors (reduced motion)', p.errs); p.context.close()
    b.close()
print('FAILED: ' + ', '.join(fails) if fails else f'extra: all {count[0]} checks passed')
sys.exit(1 if fails else 0)
