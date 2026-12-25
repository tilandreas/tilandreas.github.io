"""A visit in headless Chrome: python3 test/walk.py phone, desktop, or nowebgl."""
import sys
from playwright.sync_api import sync_playwright
from common import serve, chrome, PAGE
mode = sys.argv[1] if len(sys.argv) > 1 else 'desktop'; fails = []; n = [0]
def ok(c, name, extra=''):
    n[0] += 1
    if not c: fails.append(name); print('FAIL', name, extra)
with sync_playwright() as pw:
    b = chrome(pw); p = b.new_context(viewport={'width': 390, 'height': 844} if mode == 'phone' else {'width': 1000, 'height': 640}, reduced_motion='reduce').new_page(); errs = []
    p.on('console', lambda m: m.type == 'error' and errs.append(m.text)); p.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)))
    p.route('**/*', serve); p.set_default_timeout(60000)
    if mode == 'nowebgl': p.add_init_script("HTMLCanvasElement.prototype.getContext = () => null;")
    p.goto(PAGE); ids = p.evaluate('Object.keys(Words.WORDS)')
    ok(ids and set(ids) == set(p.evaluate('Anatomy.IDS')), 'every element has a text, and every text an element')
    ok(p.evaluate('Object.values(Words.WORDS).every(w => w.name && w.text && w.text.length <= 70)'), 'every text is there, and short')
    if mode == 'nowebgl':
        p.wait_for_selector('#fail:not([hidden])'); p.locator('.chip', has_text='Golgi').click()
        ok('sorts them' in p.locator('#bubble').inner_text(), 'the texts can be read without the 3D view'); errs = [e for e in errs if 'WebGL' not in e]
    else:
        p.wait_for_function('window.Cell'); p.evaluate('Cell.view.lock(3)'); p.wait_for_timeout(500)
        ok(set(p.evaluate('Object.keys(Cell.view.anchors)')) == set(ids), 'every element has a place for the camera')
        ok(p.locator('#labels span:visible').count() == 0 and p.locator('#bubble').is_hidden(), 'no text on the cell before a click'); p.locator('#tNames').click(); p.wait_for_timeout(200)
        ok(p.locator('#labels span:visible').count() >= 4, 'names stand on the model')
        near = p.evaluate("Cell.view.nearest('microtubule')"); ok(near > 3.4, 'no microtubule runs through the nucleus', near)
        for i in ids:
            p.evaluate('Cell.choose("%s")' % i); p.wait_for_timeout(60)
            seen = p.evaluate('Cell.view.census()'); ok(seen.get(i, 0) >= 60, 'the camera shows ' + i, seen)
            ok(p.locator('#bubble h2').inner_text() == p.evaluate('Words.WORDS["%s"].name' % i), 'the bubble tells about ' + i)
            r = p.locator('#bubble').bounding_box(); w = p.viewport_size; q = p.evaluate("Cell.view.screen('%s')" % i)
            ok(r['x'] >= 0 and r['y'] >= 40 and r['x'] + r['width'] <= w['width'] and r['y'] + r['height'] <= w['height'] - 50, 'the bubble is on the screen for ' + i, r)
            ok(not (r['x'] < q['x'] < r['x'] + r['width'] and r['y'] < q['y'] < r['y'] + r['height']), 'and does not cover ' + i)
        ok(p.evaluate('location.hash') == '#' + ids[-1], 'the address follows')
        # the film of the nucleus
        f = p.evaluate('''() => { const s = Cell.view.story('nucleus'), r = {}; let bad = 0, n = 0; const t0 = performance.now();
          for (let t = 0; t <= s.long; t += 0.1) { s.set(t, t); n++; if (s.state().bad) bad++; r[t.toFixed(1)] = s.state(); }
          return { bad, ms: (performance.now() - t0) / n, before: r['15.0'], through: r['18.3'], after: r['20.8'] }; }''')
        ok(f['bad'] == 0, 'the film has a place for every link at every moment'); ok(f['ms'] < 12, 'and is quick to work out', f['ms'])
        ok(f['before']['inside'] < 3.2 and f['through']['gate'] < 0.06 and f['after']['inside'] > 3.6 and f['after']['end'] > 3.5, 'the RNA starts inside, goes through the pore and ends outside', f)
        p.evaluate('Cell.choose("nucleus")'); p.wait_for_timeout(200); how = p.locator('#bubble .how')
        ok(p.evaluate('Cell.view.playing()') == -1 and how.inner_text() == 'See how it works' and p.locator('#bubble .dots').count() == 0, 'the bubble offers the film')
        ok(how.bounding_box()['height'] >= 36, 'with a button that a finger can hit'); how.click(); p.wait_for_timeout(200)
        ok(p.evaluate('Cell.view.playing()') >= 0 and how.count() == 0, 'the button starts it')
        for i in range(4):
            p.locator('#bubble .dots button').nth(i).click(); p.wait_for_timeout(200)
            ok(p.locator('#bubble p').inner_text() == p.evaluate("Cell.view.story('nucleus').steps[%d].text" % i), 'dot %d shows its step' % (i + 1))
            r = p.locator('#bubble').bounding_box(); ok(r['x'] >= 0 and r['y'] >= 40 and r['x'] + r['width'] <= p.viewport_size['width'], 'with the bubble on the screen', r)
        p.locator('#bubble .x').click(); p.wait_for_timeout(200); ok(p.evaluate('Cell.view.playing()') == -1 and p.evaluate('Cell.state().sel') == 'nucleus' and how.is_visible(), 'the cross goes back from the film to the nucleus')
        p.locator('#tMove').click(); p.wait_for_timeout(1500); ok(p.evaluate('Cell.view.playing()') == -1, 'the film never starts by itself')
        how.click(); p.wait_for_function('Cell.view.playing() > 0.3'); p.evaluate('Cell.view.play("nucleus", 22.3, 0)'); p.wait_for_function('Cell.view.playing() == -1'); p.wait_for_timeout(300)
        ok(p.evaluate('Cell.state().sel') == 'nucleus' and how.inner_text() == 'See it again', 'after the film the nucleus is back'); p.locator('#tMove').click()
        how.click(); p.wait_for_timeout(100); p.locator('#tHome').click(); p.wait_for_timeout(200); ok(p.evaluate('Cell.view.playing()') == -1, 'leaving the nucleus stops the film')
        p.evaluate('Cell.choose("golgi")'); ok(how.count() == 0, 'a part without a film offers none')
        p.locator('#tHome').click(); p.wait_for_timeout(200); q = p.evaluate("Cell.view.screen('nucleus')")
        p.mouse.click(q['x'], q['y']); p.wait_for_timeout(200); ok(p.evaluate('Cell.state().sel') in ('nucleus', 'chromatin', 'nucleolus', 'pore'), 'a tap on the nucleus opens its bubble', p.evaluate('Cell.state().sel'))
        p.locator('#tHome').click(); t = p.evaluate('Cell.view.cam.turn'); p.mouse.move(150, 200); p.mouse.down(); p.mouse.move(230, 210, steps=4); p.mouse.up(); ok(abs(p.evaluate('Cell.view.cam.turn') - t) > 0.2, 'a drag turns the cell'); ok(p.evaluate('Cell.state().sel') is None, 'and chooses nothing')
        r = p.evaluate("(() => { const b = [...document.querySelectorAll('#labels span')].find(s => !s.hidden && s.textContent === 'Mitochondria').getBoundingClientRect(); return [b.x + b.width / 2, b.y + 8]; })()")
        p.mouse.click(*r); p.wait_for_timeout(200); ok(p.evaluate('Cell.state().sel') == 'mito', 'a tap on a name chooses its part'); p.locator('#tHome').click(); p.wait_for_timeout(200)
        d = p.evaluate('Cell.view.cam.d'); p.mouse.move(150, 200); p.mouse.wheel(0, -100); p.wait_for_timeout(200); ok(p.evaluate('Cell.view.cam.d') < d, 'the wheel zooms in')
        p.locator('#tOpen').click(); p.wait_for_timeout(300); ok(p.evaluate("Cell.view.at(Cell.view.screen('nucleus').x, Cell.view.screen('nucleus').y)") == 'membrane', 'the closed cell hides the nucleus'); ok(p.locator('#labels span:visible').count() == 0, 'and the names')
        p.locator('#tList').click(); p.locator('.chip', has_text='Plasma').click(); ok(p.locator('#list').is_hidden(), 'the list closes after a choice'); ok(p.evaluate('Cell.state().open'), 'choosing a part opens the cell again'); p.wait_for_timeout(200); p.locator('#bubble .x').click(); p.wait_for_timeout(150); ok(p.evaluate('Cell.state().sel') is None and p.locator('#bubble').is_hidden(), 'the bubble can be closed')
        p.locator('#tList').click()
        ok(p.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'nothing is wider than the screen')
        small = p.evaluate("[...document.querySelectorAll('#list button, #tools button')].filter(b => b.offsetHeight && b.offsetHeight < 36).length"); ok(small == 0, 'buttons are at least 36 px high')
    ok(not errs, 'no errors in the console', errs[:3]); b.close()
print('FAILED: ' + ', '.join(fails) if fails else 'walk %s: all %d checks passed' % (mode, n[0])); sys.exit(1 if fails else 0)
