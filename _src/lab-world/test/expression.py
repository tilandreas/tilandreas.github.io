"""Work through the protein expression bench in headless Chrome: python3 test/expression.py phone|desktop|nocanvas [shots]"""
import sys, pathlib
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'fplc-3d' / 'test')); sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright


def new_context(b, **kw):   # the lab's tests start inside the lab; test/intro.py plays the opening scene
    c = b.new_context(**kw); c.add_init_script('window.LAB_NO_INTRO = 1'); return c
from common import serve, chrome
from lab import choose, entry, small, broken
PAGE = 'http://local.test/virtual-lab/lab/#map'
SHOTS = HERE.parent / 'shots'
mode = sys.argv[1]; shots = len(sys.argv) > 2; phone = mode != 'desktop'
fails, count = [], [0]


def ok(cond, name, extra=''):
    count[0] += 1
    if not cond: fails.append(name); print('FAIL', name, extra)


with sync_playwright() as pw:
    b = chrome(pw)
    ctx = new_context(b, viewport={'width': 390, 'height': 800} if phone else {'width': 1280, 'height': 900},
                        device_scale_factor=2 if phone else 1, has_touch=phone, is_mobile=phone)
    ctx.set_default_timeout(5000)
    p = ctx.new_page(); errs = []; js = p.evaluate
    p.on('console', lambda m: m.type == 'error' and errs.append(m.text)); p.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)))
    p.route('**/*', serve)
    if mode == 'nocanvas': p.add_init_script("HTMLCanvasElement.prototype.getContext = function () { return null; };")
    p.goto(PAGE); p.wait_for_timeout(300)
    D = js("JSON.parse(document.getElementById('data').textContent).expression")

    def shot(tag):
        if shots: SHOTS.mkdir(exist_ok=True); p.screenshot(path=str(SHOTS / f'expression_{mode}_{tag}.png'), full_page=False)
    def press(name, exact=False): p.locator('#battle').get_by_role('button', name=name, exact=exact).first.click(); p.wait_for_timeout(60); ok(js("document.activeElement !== document.body"), 'the focus is not lost after ' + name)
    def meter(): return js("+document.querySelector('#battle .meter').getAttribute('aria-valuenow')")
    def station(): choose(p, 'expression', 400)
    def targets():
        ok(small(p, '#battle') == [], 'touch targets are large enough', small(p, '#battle')); ok(broken(p) == [], 'nothing lies over a button', broken(p))
        ok(js("document.documentElement.scrollWidth <= innerWidth"), 'no sideways scroll')
    def seen(sel):
        """does the beginning of what a press has changed lie inside the box one reads in?"""
        p.wait_for_timeout(420)
        q = js("""sel => { const e = document.querySelector('#battle ' + sel).getBoundingClientRect(), b = document.getElementById('battle').getBoundingClientRect(), t = document.body.classList.contains('game') ? b : { top: 0, bottom: innerHeight }; return [e.top - t.top, t.bottom - e.top]; }""", sel)
        ok(q[0] >= -1 and q[1] > 60, 'what changed is in view: ' + sel, q)
    def answer(topic, wrong_first=False):
        """answer every question of a topic, each time by its text"""
        for i, q in enumerate(D['menu'][topic]['quiz']):
            p.wait_for_function(f"document.querySelector('#battle .quiz .qh') && document.querySelector('#battle .quiz .qh').textContent.indexOf('Question {i + 1}') === 0", timeout=5000)
            if wrong_first and i == 0:
                bad = q['a'][(q['right'] + 1) % 3]
                p.locator('#battle .answers button', has_text=bad).first.click(); p.wait_for_timeout(60)
                ok('Not that one' in p.locator('#battle .note').inner_text(), 'a wrong answer is explained, not just marked')
                press('Next question' if i + 1 < len(D['menu'][topic]['quiz']) else 'Finish')
                continue
            p.locator('#battle .answers button', has_text=q['a'][q['right']]).first.click(); p.wait_for_timeout(60)
            ok('Yes.' in p.locator('#battle .note').inner_text(), 'the right answer is confirmed')
            press('Next question' if i + 1 < len(D['menu'][topic]['quiz']) else 'Finish')

    # the bench opens when the station is chosen from the list
    ok('Open' in entry(p, 'expression'), 'the station is no longer marked as coming')
    station()
    ok(p.locator('#battle').is_visible() and not p.locator('#view').is_visible() and p.locator('#arena').is_visible() == (mode != 'nocanvas'), 'the lab gives way to the bench')
    ok(p.locator('#battleHead').inner_text() == D['opponent']['name'], 'the flask is named', p.locator('#battleHead').inner_text())
    ok(D['opponent']['meet'][0]['t'][:30] in p.locator('#battle .say').inner_text(), 'it says what the student is up against')
    ok(meter() == 0, 'nothing done yet')
    ok(p.locator('#battle .bmenu button').count() == 4, 'four choices', p.locator('#battle .bmenu').inner_text())
    ok(js("!!window.LabWorld.scene()"), 'the page knows it is in a scene')
    ok(js("LabWorld.scene().grown") == 0, 'the culture has not grown yet')
    shot('1_meet'); targets()

    # 1. the three hosts
    press('Choose the host')
    ways = p.locator('#battle .ways button')
    ok(ways.count() == 3, 'three hosts')
    for w, way in enumerate(D['menu'][0]['ways']):
        ways.nth(w).click(); p.wait_for_timeout(60); seen('.stage h4')
        for s, step in enumerate(way['steps']):
            ok(step['t'][:30] in p.locator('#battle .stage').inner_text(), f"{way['id']} step {s + 1} is shown")
            if mode != 'nocanvas': ok(p.locator('#battle .stage svg').count() == 1, 'with a picture beside it')
            if s + 1 < len(way['steps']): press('Next', True)
        if w == 0: shot('2_hosts')
    ok('3 of 3 hosts seen' in p.locator('#battle .stage').inner_text(), 'it keeps count of the hosts')
    ok('[1]' in p.locator('#battle').inner_text() or 'Where this comes from' in p.locator('#battle').inner_text(), 'the sources are listed as they are used')
    answer(0, wrong_first=True)
    ok(meter() == 0 and 'Try the questions again' in p.locator('#battle .quiz').inner_text(), 'a missed question leaves the job open, with a way to try again')
    press('Try the questions again')
    answer(0)
    ok(meter() == 1, 'one job done', meter())
    ok('Done' in p.locator('#battle .bmenu button').first.inner_text(), 'and the menu says so')
    if mode != 'nocanvas': ok(js("LabWorld.scene().grown") == 1, 'the culture is further on')

    # 2. the run, step by step
    press('Grow and induce')
    tabs = p.locator('#battle .ways button')
    ok(tabs.count() == len(D['menu'][1]['steps']), 'every step of the run is there')
    for i, step in enumerate(D['menu'][1]['steps']):
        tabs.nth(i).click(); p.wait_for_timeout(50)
        if i in (1, 5): seen('.stage h4')
        ok(step['text'][0]['t'][:30] in p.locator('#battle .stage').inner_text(), 'step is explained: ' + step['id'])
    shot('3_run')
    answer(1)
    ok(meter() == 2, 'two jobs done', meter())

    # 3. what goes wrong
    press('When it does not work')
    cases = p.locator('#battle .blocks .block')
    ok(cases.count() == len(D['menu'][2]['cases']), 'every case is on the board')
    for i, item in enumerate(D['menu'][2]['cases']):
        cases.nth(i).click(); p.wait_for_timeout(40)
        if i in (2, 7): seen('.partbox h4')
        ok(item['name'] in p.locator('#battle .partbox h4').inner_text(), 'the case is shown: ' + item['id'])
        ok(item['text'][0]['t'][:30] in p.locator('#battle .partbox').inner_text(), 'and says what to change: ' + item['id'])
        if mode != 'nocanvas': ok(p.locator('#battle .partbox svg').count() == 1, 'with a picture of it: ' + item['id'])
    shot('4_fix'); targets()
    answer(2)
    ok(meter() == 3, 'all three done', meter())

    # the harvest
    if mode != 'nocanvas':
        p.wait_for_function("LabWorld.scene().pouring || LabWorld.scene().spun", timeout=5000)
        ok(True, 'the culture is poured out and spun')
    ok(p.locator('#battle .quiz').count() == 0, 'the questions step aside for the harvest')
    if mode != 'nocanvas':
        box = p.locator('#arena').bounding_box()
        ok(box is not None and box['y'] >= -10 and box['y'] + box['height'] <= p.viewport_size['height'] + 10, 'the flask is back on screen for it', box)
    p.wait_for_selector('#battle .win:not(:empty)', timeout=8000)
    ok(p.locator('#battle .win').inner_text() == D['opponent']['banner'], 'and it says so', p.locator('#battle .win').inner_text())
    ok(js("document.querySelector('#battle .win').getAttribute('role')") == 'status', 'where a screen reader will read it')
    ok(js("LabWorld.scene().spun") is True, 'the pellet is in the tube')
    ok(D['opponent']['won'][0]['t'][:30] in p.locator('#battle .say').inner_text(), 'the culture is harvested')
    ok('Done' in entry(p, 'expression'), 'the station is ticked off in the list')
    shot('5_won'); targets()

    # the sources are real and reachable, and the lab's own document is marked as its own
    refs = p.locator('#battle .refs li')
    ok(refs.count() >= 12, 'the sources are listed', refs.count())
    dois = js("[...document.querySelectorAll('#battle .refs a')].map(a => a.href)")
    ok(all(d.startswith('https://doi.org/10.') for d in dois), 'each paper links to itself', dois[:2])
    ok(len(set(dois)) == len(dois), 'no paper is listed twice')
    ok(refs.count() == len(dois) + 1, 'one source is not a paper: the lab\u2019s own protocol document', refs.count())
    ok("lab's own protocol document" in p.locator('#battle .refs').inner_text(), 'and it says so instead of giving a DOI')

    # the tube itself leads back
    back = p.locator('#battle').get_by_role('button', name=D['opponent']['back'], exact=True)
    ok(back.count() == 1, 'a way back to the lab is offered', back.count())
    ok(js("document.activeElement.textContent") == D['opponent']['back'], 'and the keyboard is on it')
    if mode != 'nocanvas':
        p.locator('#arena').click(position={'x': 40, 'y': 120}); p.wait_for_timeout(300)
        ok(not p.locator('#battle').is_visible(), 'clicking the scene goes back to the lab')
    else:
        back.click(); p.wait_for_timeout(200)
        ok(not p.locator('#battle').is_visible(), 'the way back works')
    ok(not p.locator('#talk').is_visible(), 'and the bench does not tease a student who finished the job')

    # Run, with the job unfinished, is the one that says something
    station()
    ok(meter() == 0, 'going back in starts the bench afresh')
    press('Run')
    ok(not p.locator('#battle').is_visible() and p.locator('#talk').is_visible(), 'Run goes back to the lab')
    ok(D['run']['text'][0]['t'][:20] in p.locator('#says').inner_text(), 'and says so')
    station()
    p.keyboard.press('Escape'); p.wait_for_timeout(200)
    ok(not p.locator('#battle').is_visible(), 'Escape leaves the bench too')

    # the two benches are separate: the cloning station still opens its own
    choose(p, 'cloning', 400)
    C = js("JSON.parse(document.getElementById('data').textContent).cloning")
    ok(p.locator('#battleHead').inner_text() == C['opponent']['name'], 'cloning still opens the plasmid, not the flask')
    if mode != 'nocanvas': p.locator('#arena').click(position={'x': 60, 'y': 130}); p.wait_for_timeout(100); ok(p.locator('#battle').is_visible(), 'a tap on the scene of an unfinished bench does nothing, also after another bench was finished')
    p.keyboard.press('Escape'); p.wait_for_timeout(200)
    ok(errs == [], 'no errors in the console', errs)
    b.close()
print(f'expression {mode}:', f'{len(fails)} of {count[0]} checks failed' if fails else f'all {count[0]} checks passed')
sys.exit(1 if fails else 0)
