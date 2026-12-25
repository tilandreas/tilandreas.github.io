"""A visit in headless Chrome: python3 test/walk.py phone, desktop, nowebgl, or live.

phone and desktop take a second word, look or films, to run one half only, so that the halves can run side by side."""
import sys
from playwright.sync_api import sync_playwright
from common import serve, chrome, PAGE
mode = sys.argv[1] if len(sys.argv) > 1 else 'desktop'; part = sys.argv[2] if len(sys.argv) > 2 else ''; fails = []; n = [0]
def ok(c, name, extra=''):
    n[0] += 1
    if not c: fails.append(name); print('FAIL', name, extra)
with sync_playwright() as pw:
    b = chrome(pw); p = b.new_context(viewport={'width': 390, 'height': 844} if mode == 'phone' else {'width': 1000, 'height': 640}, reduced_motion='no-preference' if mode == 'live' else 'reduce').new_page(); errs = []
    p.on('console', lambda m: m.type == 'error' and errs.append(m.text)); p.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)))
    p.route('**/*', serve); p.set_default_timeout(60000)
    # some browsers give the first picture a time from before the page asked for it
    p.add_init_script('const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => f(t - 60));')
    if mode == 'nowebgl': p.add_init_script("HTMLCanvasElement.prototype.getContext = () => null;")
    p.goto(PAGE); ids = p.evaluate('Object.keys(Words.WORDS)')
    ok(ids and set(ids) == set(p.evaluate('Anatomy.IDS')), 'every element has a text, and every text an element')
    ok(p.evaluate('Object.values(Words.WORDS).every(w => w.name && w.text && w.text.length <= 70)'), 'every text is there, and short')
    if mode == 'nowebgl':
        p.wait_for_selector('#fail:not([hidden])'); p.locator('.chip', has_text='Golgi').click()
        ok('sorts them' in p.locator('#bubble').inner_text(), 'the texts can be read without the 3D view'); errs = [e for e in errs if 'WebGL' not in e]
    elif mode == 'live':                                    # as a visitor meets it: with motion, and quick to tap
        p.wait_for_function('window.Cell'); p.evaluate('Cell.view.lock(4)'); p.evaluate('Cell.choose("nucleus")'); p.locator('#bubble .how').click(); ok(p.evaluate('Cell.state().sel') == 'nucleus', 'an early tap is not undone by the opening')
        p.locator('#skip').click(); p.locator('#bubble .how').nth(1).wait_for(); ok(p.evaluate('Cell.view.playing()') == -1 and p.locator('#skip').is_hidden() and 'continue on the journey' in p.locator('#bubble p').inner_text(), 'Skip film ends it and leads to the question')
        p.locator('#bubble .x').click(); p.locator('#start').wait_for(); ok(p.locator('#start').inner_text() == 'Continue here', 'the arrow points on')
    else:
        p.wait_for_function('window.Cell'); p.evaluate('Cell.view.lock(4)'); p.wait_for_timeout(500)
        ok(set(p.evaluate('Object.keys(Cell.view.anchors)')) == set(ids), 'every element has a place for the camera')
        ok(p.locator('#labels span:visible').count() == 0 and p.locator('#bubble').is_hidden(), 'no text on the cell before a click'); p.locator('#tNames').click(); p.wait_for_timeout(200)
        ok(p.locator('#labels span:visible').count() >= 4, 'names stand on the model')
        near = p.evaluate("Cell.view.nearest('microtubule')"); ok(near > 3.4, 'no microtubule runs through the nucleus', near)
        if part != 'films':
            for i in ids:
                p.evaluate('Cell.choose("%s")' % i); p.wait_for_timeout(60)
                seen = p.evaluate('Cell.view.census()'); ok(seen.get(i, 0) >= 60, 'the camera shows ' + i, seen)
                ok(p.locator('#bubble h2').inner_text() == p.evaluate('Words.WORDS["%s"].name' % i), 'the bubble tells about ' + i)
                r = p.locator('#bubble').bounding_box(); w = p.viewport_size; q = p.evaluate("Cell.view.screen('%s')" % i)
                ok(r['x'] >= 0 and r['y'] >= 40 and r['x'] + r['width'] <= w['width'] and r['y'] + r['height'] <= w['height'] - 50, 'the bubble is on the screen for ' + i, r)
                ok(not (r['x'] < q['x'] < r['x'] + r['width'] and r['y'] < q['y'] < r['y'] + r['height']), 'and does not cover ' + i)
            ok(p.evaluate('location.hash') == '#' + ids[-1], 'the address follows')
        if part != 'look':
            # the arrow and the film of the nucleus
            skip = p.locator('#skip'); arrow = p.locator('#start'); p.evaluate('Cell.choose(null)'); p.wait_for_timeout(200); ok(arrow.inner_text() == 'Start here', 'the whole cell says where to start')
            for i in ('golgi', 'rer', 'mito', 'membrane'):
                q = p.evaluate("Cell.view.screen('%s')" % i); p.mouse.click(q['x'], q['y']); p.wait_for_timeout(120); ok(p.evaluate('Cell.state().sel') is None, 'at the start a tap on %s does nothing' % i, p.evaluate('Cell.state().sel'))
            p.locator('#tList').click(); ok(p.locator('.chip:visible').all_inner_texts() == ['Nucleus', 'Rough endoplasmic reticulum', 'Golgi apparatus', 'Plasma membrane'] and p.locator('.chip:visible:enabled').count() == 1, 'and the list offers only the nucleus'); p.locator('#tList').click()
            r = arrow.bounding_box(); q = p.evaluate("Cell.view.screen('nucleus')")
            ok(r['height'] >= 36 and abs(r['x'] + r['width'] / 2 - q['x']) < 3 and r['y'] + r['height'] < q['y'], 'and points at the nucleus', r); arrow.click(); p.wait_for_timeout(200); ok(p.evaluate('Cell.state().sel') == 'nucleus' and arrow.is_hidden(), 'a tap on it opens the nucleus')
            f = p.evaluate('''() => { const s = Cell.view.story('nucleus'), r = {}; let bad = 0, n = 0; const t0 = performance.now();
              for (let t = 0; t <= s.long; t += 0.1) { s.set(t, t); n++; if (s.state().bad) bad++; r[t.toFixed(1)] = s.state(); }
              return { bad, ms: (performance.now() - t0) / n, before: r['15.0'], through: r['18.3'], after: r['20.8'] }; }''')
            ok(f['bad'] == 0, 'the film has a place for every link at every moment');
            for film in ('nucleus', 'rer', 'golgi', 'membrane'):
                f2 = p.evaluate('''part => { const s = Cell.view.story(part), seen = {}; let most = 0; for (let t = 0; t <= s.long; t += 0.1) { s.set(t, t); const on = s.names.filter(n => n.on); most = Math.max(most, on.length); on.forEach(n => { seen[n.text] = (seen[n.text] || 0) + 0.1; }); } return { all: s.names.map(n => n.text), seen, most }; }''', film)
                ok(len(f2['all']) >= 5 and all(f2['seen'].get(n, 0) > 0.7 for n in f2['all']) and f2['most'] <= 3, 'in the film of %s every name shows, and never more than three at once' % film, f2)
            ok(f['ms'] < 12, 'and is quick to work out', f['ms'])
            ok(f['before']['inside'] < 3.2 and f['through']['gate'] < 0.06 and f['after']['inside'] > 3.6 and f['after']['end'] > 3.5, 'the RNA starts inside, goes through the pore and ends outside', f)
            p.evaluate('Cell.choose("nucleus")'); p.wait_for_timeout(200); how = p.locator('#bubble .how')
            ok(p.evaluate('Cell.view.playing()') == -1 and how.inner_text() == 'See how it works' and p.locator('#bubble .dots').count() == 0, 'the bubble offers the film')
            ok(how.bounding_box()['height'] >= 36, 'with a button that a finger can hit'); how.click(); p.wait_for_timeout(200)
            ok(p.evaluate('Cell.view.playing()') >= 0 and how.count() == 0, 'the button starts it'); ok(skip.is_visible() and skip.bounding_box()['height'] >= 36, 'it can be skipped');
            if mode == 'phone':                                           # also on a small phone nothing lies on top of the tools
                p.set_viewport_size({'width': 320, 'height': 600}); p.wait_for_timeout(300); r = skip.bounding_box(); q = p.locator('#tools').bounding_box(); ok(r['y'] + r['height'] <= q['y'] and p.evaluate("[...document.querySelectorAll('#tools button')].every(b => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= innerWidth)"), 'the tools fit a small phone', [r, q]); p.set_viewport_size({'width': 390, 'height': 844}); p.wait_for_timeout(300)
            ok(p.locator('#bubble h2.quiet').count() == 1 and p.locator('#bubble h2').bounding_box()['height'] <= 1, 'the film shows no title')
            for i in range(4):
                p.locator('#bubble .dots button').nth(i).click(); p.wait_for_timeout(200)
                ok(p.locator('#bubble p').inner_text() == p.evaluate("Cell.view.story('nucleus').steps[%d].text" % i), 'dot %d shows its step' % (i + 1))
                r = p.locator('#bubble').bounding_box(); ok(r['x'] >= 0 and r['y'] >= 40 and r['x'] + r['width'] <= p.viewport_size['width'], 'with the bubble on the screen', r)
            p.locator('#bubble .x').click(); p.wait_for_timeout(200); ok(p.evaluate('Cell.view.playing()') == -1 and p.evaluate('Cell.state().sel') == 'nucleus' and how.is_visible(), 'the cross goes back from the film to the nucleus')
            p.locator('#tMove').click(); p.wait_for_timeout(1500); ok(p.evaluate('Cell.view.playing()') == -1, 'the film never starts by itself')
            how.click(); p.wait_for_function('Cell.view.playing() > 0.3'); p.evaluate('Cell.view.play("nucleus", 22.3, 0)'); p.wait_for_function('Cell.view.playing() == -1'); p.wait_for_timeout(300)
            ok(p.evaluate('Cell.state().sel') == 'nucleus' and p.locator('#bubble .how').all_inner_texts() == ['Continue to the ER', 'See it again'], 'after the film the nucleus is back and offers the ER'); ok(p.locator('#bubble p').inner_text() == 'Do you want to continue on the journey from DNA to protein?' and p.locator('#bubble h2.quiet').count() == 1, 'and asks whether to go on, without a title'); p.locator('#tMove').click()
            how.last.click(); p.wait_for_timeout(100); p.locator('#tHome').click(); p.wait_for_timeout(200); ok(p.evaluate('Cell.view.playing()') == -1, 'leaving the nucleus stops the film')
            ok(arrow.inner_text() == 'Continue here' and arrow.get_attribute('data-id') == 'rer', 'the arrow has moved on to the ER')
            # the film of the ER
            f = p.evaluate('''() => { const s = Cell.view.story('rer'), r = {}; let bad = 0, low = 9; const t0 = performance.now(); let n = 0;
              for (let t = 0; t <= s.long; t += 0.1) { s.set(t, t); n++; const q = s.state(); if (q.bad) bad++; low = Math.min(low, q.message - q.above, q.srp - 0.1 - q.above); r[t.toFixed(1)] = q; }
              return { bad, low, ms: (performance.now() - t0) / n, before: r['8.9'], held: r['14.5'], growing: r['21.0'], poly: r['23.6'], cis: r['30.5'], trans: r['38.2'], end: r['45.4'], mix: r['58.0'], done: r['60.8'], floor: Math.min(...Object.values(r).map(q => q.lowest)) }; }''')
            ok(f['bad'] == 0 and f['ms'] < 14, 'the ER film has a place for everything and is quick', f['ms']); ok(f['low'] > 0, 'the messenger RNA and the signal particle never enter the ER', f['low']); ok(f['floor'] > -0.95, 'and nothing falls out of it below', f['floor'])
            ok(f['before']['first'] > f['before']['above'] and f['growing']['first'] < f['growing']['below'], 'the protein starts outside and comes in', f)
            q = f['held']; ok(q['signal'][0] > q['above'] and q['signal'][1] < q['signal'][0] - 0.15 and q['first'] < q['below'], 'the signal stays in the channel, front end out, while the chain behind it enters', q)
            L = f['end']['long']; ok(f['growing']['size'] < 0.3 and f['growing']['made'][0] < L, 'the first part is folded while the rest is still being made', f['growing'])
            m = f['poly']['made']; ok(all(h > 0.95 for h in f['poly']['here']) and abs(m[0] - m[1] - 12) < 0.01 and abs(m[1] - m[2] - 12) < 0.01, 'three ribosomes read one message, each the same distance behind the next', f['poly'])
            ok(f['poly']['apart'] > 0.4 and f['cis']['messages'] == 1 and f['cis']['apart'] < 0.25 and max(f['cis']['made']) < L, 'in cis two chains on one message pair up while both are being made', f['cis'])
            ok(f['trans']['messages'] == 2 and f['trans']['here'][2] == 0 and f['trans']['apart'] < 0.25 and max(f['trans']['made'][:2]) < L, 'in trans two chains on two messages do the same', f['trans'])
            ok(f['trans']['size2'] > 0.3 and f['end']['size2'] < 0.3 and f['end']['here'][:2] == [0, 0], 'the last part is loose until release and folds afterwards', f['end'])
            one, two, both = f['mix']['fold']; ok(f['mix']['messages'] == 3 and f['mix']['made'] == [L, L, L] and min(one) > 0.99 and max(two) < 0.01 and both[0] > 0.99 and both[1] < 0.01 and min(min(x) for x in f['done']['fold']) > 0.99, 'side by side at release: one protein has folded, one is loose, one has done half; later all are folded', [f['mix']['fold'], f['done']['fold']])
            t = sorted(f['done']['tall']); ok(t[1] - t[0] > 0.05 and t[2] - t[1] > 0.05, 'and they end in three different shapes', t)
            ok(p.evaluate("Cell.view.story('rer').steps.filter(q => /cis|trans|translational/.test(q.text)).every(q => q.tag === 'One possible path')"), 'each path is marked as one of several')
            ok(p.evaluate("Object.values(Words.SOURCES).every(s => s.length === 2 && /^10\\.\\d{4,}\\//.test(s[1])) && ['nucleus', 'rer', 'golgi', 'membrane'].every(id => Cell.view.story(id).steps.every(q => !q.more || (q.more.text.length && q.more.from.every(k => Words.SOURCES[k]))))"), 'every longer text has its sources')
            ok(p.evaluate("['nucleus', 'rer', 'golgi', 'membrane'].every(id => Cell.view.story(id).steps.every(q => q.more)) && Object.keys(Words.SOURCES).every(k => ['nucleus', 'rer', 'golgi', 'membrane'].some(id => Cell.view.story(id).steps.some(q => q.more && q.more.from.includes(k))))"), 'every step of these films has one, and no source is left over')
            ok(p.evaluate("(() => { const ids = Object.values(Words.SOURCES).map(s => s[1]); return new Set(ids).size === ids.length; })()"), 'no source is listed twice')
            ok(p.evaluate('''() => { const s = Cell.view.story('rer'); let m = 9; s.set(5, 5); s.objects.forEach(o => { if (o.isInstancedMesh) return; o.updateMatrixWorld(); const a = o.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < a.count; i += 7) m = Math.min(m, v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).distanceTo(Anatomy.NUCLEUS)); }); return m; }''') > 3.6, 'the enlarged ER does not cut into the nucleus')
            p.evaluate('Cell.choose("nucleus")'); p.wait_for_timeout(150); how.first.click(); p.wait_for_timeout(200); ok(p.evaluate('Cell.state().sel') == 'rer' and how.count() == 1, 'the button leads from the nucleus to the ER')
            how.click(); p.wait_for_timeout(100)
            for i in range(9):
                p.locator('#bubble .dots button').nth(i).click(); p.wait_for_timeout(150); ok(p.locator('#bubble p').inner_text() == p.evaluate("Cell.view.story('rer').steps[%d].text" % i), 'ER dot %d shows its step' % (i + 1))
            ok(p.locator('#labels .mark:visible').all_inner_texts() == ['during synthesis', 'after release', 'a mix of both'], 'the last scene names its three proteins'); r = p.evaluate("(() => { const m = document.querySelector('#bubble .more').getBoundingClientRect(), b = document.querySelector('#bubble').getBoundingClientRect(); return b.right - m.right; })()"); ok(r >= 0, 'Read more stays inside the bubble', r)
            p.locator('#bubble .dots button').nth(0).click(); p.wait_for_timeout(150); ok(p.locator('#labels .mark:visible').count() == 0 and p.locator('#bubble .tag').is_hidden(), 'the names and the tag go with their step'); p.locator('#bubble .dots button').nth(5).click(); p.wait_for_timeout(150); p.evaluate('Cell.view.play("rer", 25.4, 0)'); p.locator('#tMove').click(); p.locator('#bubble .more').click(timeout=20000); p.wait_for_timeout(400); r = p.locator('#bubble').bounding_box(); t = p.evaluate('Cell.view.playing()')
            ok(p.locator('#bubble .from a').count() == 3 and p.locator('#bubble .from a').first.get_attribute('href').startswith('https://doi.org/10.'), 'Read more shows the text with links to its sources'); ok(r['x'] >= 0 and r['y'] >= 40 and r['x'] + r['width'] <= p.viewport_size['width'] and r['y'] + r['height'] <= p.viewport_size['height'] - 50, 'on the screen', r)
            p.wait_for_timeout(500); ok(p.evaluate('Cell.view.playing()') == t, 'the film waits meanwhile'); p.locator('#bubble .more').click(); p.wait_for_function('Cell.view.playing() > %f' % t); ok(p.locator('#bubble .text').count() == 0, 'and goes on afterwards'); p.locator('#tMove').click()
            p.locator('#tMove').click(); p.evaluate('Cell.view.play("rer", 65.3, 0)'); p.wait_for_function('Cell.view.playing() == -1'); p.locator('#tMove').click(); p.locator('#tHome').click(); p.wait_for_timeout(200); ok(arrow.get_attribute('data-id') == 'golgi' and arrow.is_visible(), 'the arrow has moved on to the Golgi')
            # the film of the Golgi
            f = p.evaluate('''() => { const s = Cell.view.story('golgi'), r = {}; let bad = 0, n = 0; const t0 = performance.now();
              for (let t = 0; t <= s.long; t += 0.1) { s.set(t, t); n++; const q = s.state(); if (q.bad) bad++; if (t > 5 && t < 16 && Math.abs(q.protein - q.sac) > q.high) bad++; r[t.toFixed(1)] = q; }
              return { bad, ms: (performance.now() - t0) / n, low: r['5.0'], high: r['16.0'], end: r['25.0'], pass: r['23.8'] }; }''')
            ok(f['bad'] == 0 and f['ms'] < 12, 'the protein stays in its sac all the way up', f); ok(f['low']['slot'] < 0.1 and f['high']['slot'] > 2.9, 'from the lowest place to the highest', f)
            ok(f['end']['protein'] > f['end']['surface'] and f['end']['other'] < 0.25, 'one kind ends outside the cell, the other in the lysosome', f['end']); ok(f['pass']['open'] > 0.5, 'and the membrane is open when the protein passes', f['pass'])
            ok(skip.is_hidden(), 'there is nothing to skip without a film'); p.evaluate('Cell.choose("rer")'); p.wait_for_timeout(150); ok(how.first.inner_text() == 'Continue to the Golgi', 'the ER leads on to the Golgi'); how.first.click(); p.wait_for_timeout(200); how.click(); p.wait_for_timeout(100)
            for i in range(5):
                p.locator('#bubble .dots button').nth(i).click(); p.wait_for_timeout(150); ok(p.locator('#bubble p').inner_text() == p.evaluate("Cell.view.story('golgi').steps[%d].text" % i), 'Golgi dot %d shows its step' % (i + 1))
            p.mouse.click(200, 300); p.wait_for_timeout(150); ok(p.evaluate('Cell.view.playing()') >= 0, 'a tap on the model does not end a film')
            p.locator('#tMove').click(); p.evaluate('Cell.view.play("golgi", 26.9, 0)'); p.wait_for_function('Cell.view.playing() == -1'); ok(how.first.inner_text() == 'Continue to the cell surface', 'the Golgi leads on to the cell surface'); p.locator('#tMove').click(); p.locator('#tHome').click(); p.wait_for_timeout(200); ok(arrow.get_attribute('data-id') == 'membrane' and arrow.is_visible(), 'the arrow has moved on to the cell surface')
            # the film of the cell surface
            f = p.evaluate('''() => { const s = Cell.view.story('membrane'), r = {}; let bad = 0, n = 0, low = 9; const t0 = performance.now();
              for (let t = 0; t <= s.long; t += 0.1) { s.set(t, t); n++; const q = s.state(); if (q.bad) bad++; if (q.scene === 2) low = Math.min(low, q.virus + 0.62 - 0.13); r[t.toFixed(1)] = q; }
              return { bad, low, ms: (performance.now() - t0) / n, a: r['6.0'], b: r['9.2'], c: r['14.2'], d: r['17.0'], e: r['22.8'], v: r['29.4'], f0: r['33.0'], f1: r['38.0'] }; }''')
            ok(f['bad'] == 0 and f['ms'] < 14, 'the last film has a place for everything and is quick', f['ms']); ok(f['a']['inside'] < 0 and f['b']['open'] > 0.5 and f['c']['inside'] > 0.3 and f['c']['open'] == 0, 'the proteins go out while the membrane is open, and it closes again', f)
            ok(abs(f['c']['stays'] - 0.065) < 0.03, 'one protein stays in the membrane', f['c']); ok(f['d']['grip'] < 0.01 and f['e']['grip'] == 1, 'two receptors come together once the growth factor has bound', f['e']); ok(f['v']['held'] == 6 and f['low'] > 0, 'antibodies hold the virus and it never reaches the cell', f['low']); ok(f['f1']['spread'] < 0.15 < f['f0']['spread'], 'collagen comes together in a fibre', f['f1'])
            p.evaluate('Cell.choose("membrane")'); p.wait_for_timeout(200); how.click(); p.wait_for_timeout(100)
            for i in range(6):
                p.locator('#bubble .dots button').nth(i).click(); p.wait_for_timeout(150); ok(p.locator('#bubble p').inner_text() == p.evaluate("Cell.view.story('membrane').steps[%d].text" % i), 'surface dot %d shows its step' % (i + 1))
            skip.click(); p.wait_for_timeout(200); ok(p.locator('#bubble p').inner_text() == 'You have followed the whole journey from DNA to protein.' and how.count() == 1, 'the last film says that the journey is complete'); p.locator('#tHome').click(); p.wait_for_timeout(200); ok(arrow.is_hidden(), 'the arrow is gone when the route has been seen')
            ok(p.evaluate('''['nucleus', 'rer', 'golgi', 'membrane'].every(id => { const s = Cell.view.story(id), parts = new Set(s.objects.map(o => o.material.userData.part)); return !parts.has('') && s.steps.every(q => Object.keys(q.lit || {}).every(k => parts.has(k) || Anatomy.IDS.includes(k))); })'''), 'every light in a film belongs to something')
            p.evaluate('Cell.choose("mito")'); ok(how.count() == 0, 'a part without a film offers none')
        if part != 'films':
            p.locator('#tHome').click(); p.wait_for_timeout(200); q = p.evaluate("Cell.view.screen('nucleus')")
            p.mouse.click(q['x'], q['y']); p.wait_for_timeout(200); ok(p.evaluate('Cell.state().sel') in ('nucleus', 'chromatin', 'nucleolus', 'pore'), 'a tap on the nucleus opens its bubble', p.evaluate('Cell.state().sel'))
            p.locator('#tHome').click(); t = p.evaluate('Cell.view.cam.turn'); p.mouse.move(150, 200); p.mouse.down(); p.mouse.move(230, 210, steps=4); p.mouse.up(); ok(abs(p.evaluate('Cell.view.cam.turn') - t) > 0.2, 'a drag turns the cell'); ok(p.evaluate('Cell.state().sel') is None, 'and chooses nothing')
            r = p.evaluate("(() => { const b = [...document.querySelectorAll('#labels span')].find(s => !s.hidden && s.textContent === 'Mitochondria').getBoundingClientRect(); return [b.x + b.width / 2, b.y + 8]; })()")
            p.mouse.click(*r); p.wait_for_timeout(200); ok(p.evaluate('Cell.state().sel') is None, 'a tap on the name of a part without a film does nothing')
            r = p.locator('#labels span', has_text='Nucleus').bounding_box(); p.mouse.click(r['x'] + 20, r['y'] + 8); p.wait_for_timeout(200); ok(p.evaluate('Cell.state().sel') == 'nucleus', 'a tap on a name chooses its part'); p.locator('#tHome').click(); p.wait_for_timeout(200)
            d = p.evaluate('Cell.view.cam.d'); p.mouse.move(150, 200); p.mouse.wheel(0, -100); p.wait_for_timeout(200); ok(p.evaluate('Cell.view.cam.d') < d, 'the wheel zooms in')
            p.locator('#tOpen').click(); p.wait_for_timeout(300); ok(p.evaluate("Cell.view.at(Cell.view.screen('nucleus').x, Cell.view.screen('nucleus').y)") == 'membrane', 'the closed cell hides the nucleus'); ok(p.locator('#labels span:visible').count() == 0, 'and the names')
            p.locator('#tList').click(); p.locator('.chip', has_text='Nucleus').click(); ok(p.locator('#list').is_hidden(), 'the list closes after a choice'); ok(p.evaluate('Cell.state().open'), 'choosing a part opens the cell again'); p.wait_for_timeout(200); p.locator('#bubble .x').click(); p.wait_for_timeout(150); ok(p.evaluate('Cell.state().sel') is None and p.locator('#bubble').is_hidden(), 'the bubble can be closed')
            p.locator('#tList').click()
            ok(p.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'nothing is wider than the screen')
            small = p.evaluate("[...document.querySelectorAll('#list button, #tools button')].filter(b => b.offsetHeight && b.offsetHeight < 36).length"); ok(small == 0, 'buttons are at least 36 px high')
    ok(not errs, 'no errors in the console', errs[:3]); b.close()
print('FAILED: ' + ', '.join(fails) if fails else 'walk %s: all %d checks passed' % ((mode + ' ' + part).strip(), n[0])); sys.exit(1 if fails else 0)
