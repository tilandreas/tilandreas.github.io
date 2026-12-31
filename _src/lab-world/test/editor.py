"""Use the lab editor in headless Chrome: python3 test/editor.py phone|desktop [shots]   (after python3 build.py --editor)"""
import json, pathlib, shutil, subprocess, sys, tempfile
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent
sys.path.insert(0, str(HERE.parents[1] / 'fplc-3d' / 'test'))
from playwright.sync_api import sync_playwright


def new_context(b, **kw):   # the lab's tests start inside the lab; test/intro.py plays the opening scene
    c = b.new_context(**kw); c.add_init_script('window.LAB_NO_INTRO = 1'); return c
from common import chrome
phone = sys.argv[1] == 'phone'; shots = len(sys.argv) > 2; SHOTS = ROOT / 'shots'
fails, count = [], [0]


def ok(cond, name, extra=''):
    count[0] += 1
    if not cond: fails.append(name); print('FAIL', name, extra)


with sync_playwright() as pw:
    b = chrome(pw)
    ctx = new_context(b, viewport={'width': 390, 'height': 800} if phone else {'width': 1440, 'height': 900}, has_touch=phone, is_mobile=phone, device_scale_factor=2 if phone else 1)
    ctx.set_default_timeout(5000); p = ctx.new_page(); errs = []; asked = []; js = p.evaluate
    p.on('console', lambda m: m.type == 'error' and errs.append(m.text)); p.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)))
    def serve(route):
        if route.request.url == 'http://local.test/': return route.fulfill(body=(ROOT / 'dist/editor.html').read_bytes(), content_type='text/html')
        asked.append(route.request.url); route.abort()
    p.route('**/*', serve); p.goto('http://local.test/'); p.wait_for_timeout(300)
    def shot(t):
        if shots: SHOTS.mkdir(exist_ok=True); p.screenshot(path=str(SHOTS / f'editor_{sys.argv[1]}_{t}.png'))
    def box(label, nth=0): return p.locator(f'.it[aria-label^="{label}"]').nth(nth)
    def item(sprite): return js(f"(() => {{ const s = LabEditor.state(), o = s.items.find(o => s.defs[o.def].kind.sprite === '{sprite}'); return o && [o.x, o.y]; }})()")
    def drag(el, dx, dy):
        el.scroll_into_view_if_needed(); z = js("document.getElementById('plan').getBoundingClientRect().width / document.getElementById('plan').width * 16"); r = el.bounding_box()
        x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] - z / 2
        if phone:
            c = ctx.new_cdp_session(p); send = lambda t, pts: c.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': a, 'y': d} for a, d in pts]})
            send('touchStart', [(x, y)])
            for i in range(1, 6): send('touchMove', [(x + dx * z * i / 5, y + dy * z * i / 5)]); p.wait_for_timeout(16)
            shot('drag'); send('touchEnd', [])
        else:
            p.mouse.move(x, y); p.mouse.down(); p.mouse.move(x + dx * z, y + dy * z, steps=6); shot('drag'); p.mouse.up()
        p.wait_for_timeout(80)
    def click(sel): p.locator(sel).click(); p.wait_for_timeout(40)

    shot('start')
    ok(js("!document.body.classList.contains('game')"), 'while editing the lab does not fill the window')
    y0 = js('scrollY'); p.mouse.move(20, 300); p.mouse.wheel(0, 400); p.wait_for_timeout(150); ok(phone is False or js('scrollY') > y0, 'and the page scrolls', js('scrollY')); js('scrollTo(0, 0)')
    ok(p.locator('#count').inner_text() == 'No changes yet' and p.locator('#copy').is_disabled(), 'it starts without changes')
    ok(p.locator('.it').count() == js("LabWorld.floor.objects.length"), 'everything in the lab can be picked')
    ok(js("document.documentElement.scrollWidth <= innerWidth"), 'no sideways scroll of the page')
    # drag
    a = item('desk-notebook'); drag(box('Your notebook'), 0, 1); ok(item('desk-notebook') == [a[0], a[1] + 1], 'dragging moves by whole squares', (a, item('desk-notebook')))
    drag(box('Your notebook'), 5, -1); ok(item('desk-notebook') == [a[0], a[1] + 1] and 'stands there' in p.locator('#hint').inner_text(), 'not onto something else', p.locator('#hint').inner_text())
    # keyboard
    box('Computer').focus(); p.keyboard.press('ArrowDown'); ok(item('desk-computer')[1] == a[1] + 1, 'the arrow keys move it too')
    p.keyboard.press('ArrowLeft'); p.keyboard.press('ArrowLeft'); p.wait_for_timeout(40)
    click('#undo'); m = item('desk-computer'); click('#undo'); click('#redo'); ok(item('desk-computer') == m, 'undo and redo')
    # texts
    box('Culture flasks').click(); f = p.locator('#thing textarea'); f.fill('One page.\n\nAnother <b>page</b>.'); f.blur(); p.wait_for_timeout(40)
    ok(js("LabEditor.now().rooms.find(r => r.id === 'growth').objects.F.text") == ['One page.', 'Another <b>page</b>.'], 'an empty line makes a second page')
    box('Buffer shelf', 1).click(); ok(p.locator('#thing .note').count() == 1, 'it says that the shelves share a text'); p.locator('#thing').get_by_role('button', name='Give this one its own text').click()
    p.locator('#thing input').fill('Column shelf'); p.locator('#thing input').blur(); p.wait_for_timeout(40)
    ok(sorted(js("LabWorld.floor.objects.filter(o => o.kind.sprite === 'cold-shelf').map(o => o.kind.name)")) == ['Buffer shelf', 'Column shelf'], 'and one can get its own')
    p.select_option('#which', 't:coatOn'); p.locator('#fields textarea').fill('Coat on. Wait 5 minutes.'); p.locator('#fields textarea').blur(); p.wait_for_timeout(40)
    ok('needs a source' in p.locator('#checks').inner_text(), 'a number asks for a source'); p.locator('#fields textarea').fill('Coat and gloves are on.'); p.locator('#fields textarea').blur(); p.wait_for_timeout(40)
    ok(p.locator('#checks').inner_text() == '', 'and stops asking')
    p.select_option('#which', 's:cloning'); p.locator('#fields input').nth(1).fill('Gene in, vector out.'); p.locator('#fields input').nth(1).blur()
    # add and remove
    def add(sprite, x, y):
        p.locator(f'#shelf button[title="{sprite}"]').click(); p.wait_for_timeout(60)
        q = js(f"""(() => {{ const c = document.getElementById('plan'), s = document.getElementById('scroller'); const z = c.getBoundingClientRect().width / c.width * 16; s.scrollLeft = {x} * z - s.clientWidth / 2; s.scrollTop = {y} * z - s.clientHeight / 2; return z; }})()"""); p.wait_for_timeout(60)
        r = p.locator('#plan').bounding_box(); (p.touchscreen.tap if phone else p.mouse.click)(r['x'] + (x + .5) * q, r['y'] + (y + .5) * q); p.wait_for_timeout(80)
    n = p.locator('.it').count(); add('plant', 25, 18); ok(p.locator('.it').count() == n + 1, 'furniture can be added'); shot('added')
    ok('cannot walk' in p.locator('#checks').inner_text(), 'and a blocked way is reported', p.locator('#checks').inner_text()); click('#remove'); ok(p.locator('.it').count() == n and p.locator('#checks').inner_text() == '', 'and removed')
    add('dewar', 7, 21); p.locator('#thing input').fill('Dry ice'); p.locator('#thing textarea').fill('Very cold.'); p.locator('#thing textarea').blur(); p.wait_for_timeout(40)
    box('Your notebook').click(); ok(p.locator('#remove').count() == 0, 'the notebook cannot be removed')
    # draft
    now = js("JSON.stringify(LabEditor.now())"); p.reload(); p.wait_for_timeout(300); ok(js("JSON.stringify(LabEditor.now())") == now, 'the draft is still there after a reload')
    # try
    click('#mTry'); ok(p.locator('#world').is_visible() and not p.locator('#bench').is_visible(), 'the lab can be tried'); shot('try')
    r = js("(() => { const w = document.getElementById('world').getBoundingClientRect(); return [w.left, w.right - innerWidth, w.bottom - innerHeight, w.height]; })()"); ok(abs(r[0]) <= 1 and abs(r[1]) <= 1 and abs(r[2]) <= 1 and r[3] > 260, 'and fills what is left of the window', r)
    p.locator('#moves').get_by_role('button', name='Close').click(); ok(js("LabWorld.floor.objects.some(o => o.kind.name === 'Dry ice')"), 'with the changes in it')
    if not phone: p.locator('#world').focus(); p.keyboard.press('ArrowDown'); p.wait_for_timeout(300); ok(js("LabWorld.me.y") != js("LabWorld.floor.start[1]"), 'and walked in')
    ok('Gene in, vector out.' in p.locator('#list').inner_text(), 'the list has the new text'); click('#mEdit'); ok(p.locator('#bench').is_visible() and js("JSON.stringify(LabEditor.now())") == now, 'and back')
    small = js("[...document.querySelectorAll('.btn, .two button, .shelf button, select')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 36).map(e => e.textContent)"); ok(small == [], 'touch targets are large enough', small)
    # hand over, and into the sources
    click('#copy'); text = p.locator('#outText').input_value(); shot('copy'); ok(text.startswith('Changes from the lab editor') and 'Added: Dry ice, Gel room' in text and 'Moved: Your notebook' in text, 'the text says what changed', text[:600]); click('#outClose')
    with tempfile.TemporaryDirectory() as t:
        copy = pathlib.Path(t) / 'lab-world'; shutil.copytree(ROOT, copy, ignore=shutil.ignore_patterns('shots', 'dist')); (pathlib.Path(t) / 'paste.txt').write_text('Here you go!\n' + text, encoding='utf-8')
        run = lambda: subprocess.run([sys.executable, str(copy / 'editor/apply.py'), str(pathlib.Path(t) / 'paste.txt')], capture_output=True, text=True)
        r = run(); ok(r.returncode == 0, 'the changes go into the sources', r.stderr); want = json.loads(now)
        for room in want['rooms']: ok(json.loads((copy / 'rooms' / (room['id'] + '.json')).read_text(encoding='utf-8')) == {**json.loads((ROOT / 'rooms' / (room['id'] + '.json')).read_text(encoding='utf-8')), **room}, 'as they were in the editor: ' + room['id'])
        got = json.loads((copy / 'src/stations.json').read_text(encoding='utf-8')); texts = lambda l: [(s['id'], s['name'], s['short'], s['text'], s['ready']) for s in l]
        ok(texts(got) == texts(want['stations']) and got[2]['link']['href'] == '../fplc-3d/' and json.loads((copy / 'src/talks.json').read_text(encoding='utf-8')) == want['talks'], 'and the texts')
        ok(run().returncode != 0, 'the same changes are refused on a lab that has moved on')
    # a draft for an older lab
    js("(() => { const d = JSON.parse(localStorage.getItem('lab-editor-draft')); d.base = 'older'; localStorage.setItem('lab-editor-draft', JSON.stringify(d)); })()"); p.reload(); p.wait_for_timeout(300)
    ok(p.locator('#old').is_visible() and p.locator('#count').inner_text() == 'No changes yet', 'an old draft is offered, not loaded'); click('#oldCopy'); ok('Dry ice' in p.locator('#outText').input_value(), 'and can be copied'); click('#outClose'); click('#oldDrop')
    ok(errs == [] and asked == [], 'no errors, and nothing asked from elsewhere', (errs, asked)); b.close()
print(f'editor {sys.argv[1]}:', f'{len(fails)} of {count[0]} checks failed' if fails else f'all {count[0]} checks passed'); sys.exit(1 if fails else 0)
