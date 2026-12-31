"""The opening scene: python3 test/intro.py plays it through on a computer and on a phone."""
import pathlib, sys
from playwright.sync_api import sync_playwright

page = pathlib.Path(__file__).resolve().parents[1] / 'dist' / 'preview.html'   # python3 build.py --preview
bad = []


def ok(yes, what, seen=None):
    if not yes: bad.append(what); print('FAIL', what, seen if seen is not None else '')


with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    for size in ({'width': 1280, 'height': 800}, {'width': 390, 'height': 700}):
        p = b.new_page(viewport=size); errs = []; p.on('pageerror', lambda e: errs.append(str(e)))
        p.goto(page.as_uri()); says = p.locator('#introsays')
        ok(p.locator('#intro').is_visible() and 'Hello! Welcome' in says.inner_text(), 'it starts with the guide')
        p.keyboard.press('Enter'); ok('atomic machinery' in says.inner_text(), 'Enter goes on')
        p.keyboard.press('Escape'); ok(p.locator('#intro').is_visible(), 'Escape does not skip it')
        p.keyboard.press('Enter'); p.keyboard.press('Enter'); ok('your name' in says.inner_text(), 'an empty name does not go on')
        p.keyboard.type('<b>Ada'); p.keyboard.press('Enter'); ok(says.inner_text().startswith('Ok, <b>Ada.'), 'the name is used as text', says.inner_text())
        p.get_by_role('button', name='Girl').click(); ok('interested in learning' in says.inner_text(), 'then what to learn')
        ok(p.locator('#intro .answer button').count() == 3, 'three paths')
        ok(p.get_by_role('button', name='Under construction').count() == 2 and all(x.is_disabled() for x in p.get_by_role('button', name='Under construction').all()), 'two are under construction')
        p.get_by_role('button', name='From gene to structure').click(); ok('funding is running' in says.inner_text(), 'the send-off')
        p.keyboard.press('Enter'); p.wait_for_timeout(600)
        ok(not p.locator('#intro').is_visible() and p.locator('#talk').is_visible(), 'and into the lab')
        s = p.evaluate('LabWorld.saved()'); ok((s['name'], s['who'], s['path']) == ('<b>Ada', 'ponytail', 'structure'), 'the answers are kept', s)
        ok(not errs, 'no errors', errs); p.close()
    b.close()
print('intro: ' + (f'{len(bad)} checks failed' if bad else 'all checks passed'))
sys.exit(1 if bad else 0)
