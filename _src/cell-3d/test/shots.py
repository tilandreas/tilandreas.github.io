"""Pictures of the page, to look at: python3 test/shots.py [phone] [whole closed golgi mito ...]. They land in shots/."""
import sys, time
from playwright.sync_api import sync_playwright
from common import serve, chrome, PAGE, SHOTS
args = sys.argv[1:]; phone = 'phone' in args; what = [a for a in args if a != 'phone'] or ['whole']
SHOTS.mkdir(exist_ok=True)
with sync_playwright() as pw:
    b = chrome(pw); p = b.new_context(viewport={'width': 390, 'height': 844} if phone else {'width': 1360, 'height': 850}, reduced_motion='reduce').new_page()
    p.on('console', lambda m: print(m.type, m.text[:1500])); p.on('pageerror', lambda e: print('uncaught', e))
    p.route('**/*', serve); t = time.time(); p.goto(PAGE); p.wait_for_function('window.Cell', timeout=120000); print('ready after', round(time.time() - t, 1), 's')
    p.evaluate('Cell.view.lock(1)')
    for w in what:
        if w == 'closed': p.locator('#tOpen').click()
        elif w == 'whole': p.evaluate('Cell.choose(null)')
        elif 'film' in w:                      # film8.2 is the nucleus after 8.2 seconds, erfilm8.2 the ER, gfilm8.2 the Golgi, sfilm8.2 the surface
            part = {'e': 'rer', 'g': 'golgi', 's': 'membrane', 'f': 'nucleus'}[w[0]]; p.evaluate('Cell.choose("%s")' % part); p.wait_for_timeout(200); p.locator('#bubble .how').last.click(); p.evaluate('Cell.view.play("%s", %s, 0)' % (part, w.split('film')[1])); p.evaluate('(() => { const s = Cell.view.story("%s"); let v = null; s.steps.forEach(q => { if (Cell.view.playing() >= q.at) v = q.view; }); if (v) Cell.view.look(v, 0); })()' % part)
        else: p.evaluate('Cell.choose("%s")' % w)
        p.wait_for_timeout(1200); p.screenshot(path=str(SHOTS / (('phone-' if phone else '') + w + '.png')), timeout=120000)
        if w == 'closed': p.locator('#tOpen').click()
        if w == 'whole': print(p.evaluate("Cell.view.info()"))
    b.close()
