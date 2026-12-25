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
        elif w.startswith('film'): p.evaluate('Cell.choose("nucleus")'); p.wait_for_timeout(200); p.locator('#bubble .how').click(); p.evaluate('Cell.view.play("nucleus", %s, 0)' % w[4:])
        else: p.evaluate('Cell.choose("%s")' % w)
        p.wait_for_timeout(1200); p.screenshot(path=str(SHOTS / (('phone-' if phone else '') + w + '.png')), timeout=120000)
        if w == 'closed': p.locator('#tOpen').click()
        if w == 'whole': print(p.evaluate("Cell.view.info()"))
    b.close()
