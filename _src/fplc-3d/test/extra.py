"""When things are missing: no WebGL, no three.js, reduced motion."""
import sys
from playwright.sync_api import sync_playwright
from common import serve, chrome, PAGE, THREE
fails = []; count = [0]
def ok(cond, name, extra=''):
    count[0] += 1
    if not cond: fails.append(name); print('FAIL', name, extra)
with sync_playwright() as pw:
    b = chrome(pw)
    def page(route=serve, init=None, **kw):
        p = b.new_context(viewport={'width': 1280, 'height': 860}, **kw).new_page(); p.errs = []
        p.on('console', lambda m: m.type == 'error' and p.errs.append(m.text)); p.on('pageerror', lambda e: p.errs.append('uncaught: ' + str(e)))
        if init: p.add_init_script(init)
        p.route('**/*', route); p.goto(PAGE); p.wait_for_timeout(900); return p
    def reads(p, why):
        ok(p.evaluate("VLab.lab().ok") is False and p.locator('#vFail').is_visible(), why + ': the page says so')
        p.select_option('#pickSel', 'inj'); p.locator('#pickGo').click(); p.locator('#panel [data-pos=direct]').click()
        ok('Sample → Air sensor → Sample pump' in p.locator('#panel').inner_text(), why + ': cards and valves still work')
        p.select_option('#pickSel', 'column'); p.locator('#pickGo').click(); p.locator('#panel').get_by_role('button', name='Look inside the column').click(); p.wait_for_timeout(300)
        ok(p.evaluate("document.getElementById('insideCv').height") > 300 and p.evaluate('VLab.app.inside.run.now()') > 0, why + ': the look inside the column still works')

    p = page(init="HTMLCanvasElement.prototype.getContext = (o => function (t) { return /webgl/.test(t) ? null : o.apply(this, arguments); })(HTMLCanvasElement.prototype.getContext);")
    reads(p, 'no WebGL'); real = [e for e in p.errs if 'WebGL' not in e]; ok(not real, 'no other console errors without WebGL', real); p.context.close()

    def second(route):
        u = route.request.url
        if u.endswith('/three.min.js') and 'local.test' in u: route.abort()
        elif 'cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js' in u: route.fulfill(body=THREE.read_bytes(), content_type='application/javascript')
        else: serve(route)
    p = page(second); ok(p.evaluate("VLab.lab().ok") is True, 'if the first source of three.js fails, the second one starts the 3D view'); p.context.close()
    p = page(lambda route: serve(route, block=('three.min.js',))); reads(p, 'no three.js'); p.context.close()

    p = page(reduced_motion='reduce'); p.evaluate("VLab.pick('pumpA')"); p.wait_for_timeout(120)
    ok(abs(p.evaluate("VLab.lab().camera.d") - 74) < 20, 'with reduced motion the camera jumps instead of flying')
    f = "VLab.lab().three.renderer.info.render.frame"; a = p.evaluate(f); p.wait_for_timeout(400); ok(p.evaluate(f) - a <= 1, 'and nothing keeps moving'); p.evaluate("VLab.inside('sec')"); ok(p.evaluate('VLab.app.inside.run.running()') is False, 'the look inside shows the end of the step at once'); ok(not p.errs, 'no console errors', p.errs)
    b.close()
print('FAILED: ' + ', '.join(fails) if fails else f'extra: all {count[0]} checks passed')
sys.exit(1 if fails else 0)
