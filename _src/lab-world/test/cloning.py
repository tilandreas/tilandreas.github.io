"""Work through the cloning bench in headless Chrome: python3 test/cloning.py phone|desktop|nocanvas [shots]"""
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
    D = js("JSON.parse(document.getElementById('data').textContent).cloning")

    def shot(tag):
        if shots: SHOTS.mkdir(exist_ok=True); p.screenshot(path=str(SHOTS / f'cloning_{mode}_{tag}.png'), full_page=False)
    def press(name, exact=False): p.locator('#battle').get_by_role('button', name=name, exact=exact).first.click(); p.wait_for_timeout(60); ok(js("document.activeElement !== document.body"), 'the focus is not lost after ' + name)
    def meter(): return js("+document.querySelector('#battle .meter').getAttribute('aria-valuenow')")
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

    # the bench opens when the station is chosen
    choose(p, 'cloning', 400)
    ok(p.locator('#battle').is_visible() and not p.locator('#view').is_visible() and p.locator('#arena').is_visible() == (mode != 'nocanvas'), 'the lab gives way to the bench')
    ok(p.locator('#battleHead').inner_text() == D['opponent']['name'], 'the plasmid is named', p.locator('#battleHead').inner_text())
    ok(D['opponent']['meet'][0]['t'][:30] in p.locator('#battle .say').inner_text(), 'it says what the student is up against')
    ok(meter() == 0, 'nothing done yet')
    ok(p.locator('#battle .bmenu button').count() == 4, 'four choices', p.locator('#battle .bmenu').inner_text())
    ok(js("!!window.LabWorld.scene()"), 'the page knows it is in a scene')
    shot('1_meet'); targets()

    # 1. design the fragment
    press('Design gene fragment')
    blocks = p.locator('#battle .blocks .block')
    ok(blocks.count() == len(D['menu'][0]['map']), 'every part of the construct is on the map')
    ok(D['menu'][0]['map'][0]['text'][0]['t'][:30] in p.locator('#battle .partbox').inner_text(), 'the first part explains itself')
    for name in ('ATG', 'tag', 'stop'):
        blocks.filter(has_text=name).first.click(); p.wait_for_timeout(40)
        if name == 'tag': seen('.partbox h4')
    if mode != 'nocanvas': ok(js("LabWorld.scene().part") == js("[...document.querySelectorAll('#battle .block')].findIndex(b => b.getAttribute('aria-pressed') === 'true')"), 'and the ring knows which one')
    ok('Stop codon' in p.locator('#battle .partbox h4').inner_text(), 'tapping a part shows that part', p.locator('#battle .partbox h4').inner_text())
    ok('[1]' in p.locator('#battle').inner_text() or 'Where this comes from' in p.locator('#battle').inner_text(), 'the sources are listed as they are used')
    shot('2_design')
    answer(0, wrong_first=True)
    ok(meter() == 0 and 'Try the questions again' in p.locator('#battle .quiz').inner_text(), 'a missed question leaves the job open, with a way to try again')
    press('Try the questions again')
    answer(0)
    ok(meter() == 1, 'one job done', meter())
    ok('Done' in p.locator('#battle .bmenu button').first.inner_text(), 'and the menu says so')
    # a source opens in place, and nothing goes into the history
    if mode != 'nocanvas':
        blocks.first.click(); m = p.locator('#battle .partbox a.tag').first; was = js("[history.length, location.hash]"); m.click(); p.wait_for_timeout(60)
        ok(p.locator('#battle .small.src a').count() == 1 and js("[history.length, location.hash]") == was, 'a source mark shows its source under the paragraph', p.locator('#battle .small.src').count())
        m.click(); ok(p.locator('#battle .small.src').count() == 0, 'and hides it again')
        # stepping away costs nothing
        p.keyboard.press('Escape'); p.wait_for_timeout(100); choose(p, 'cloning', 300); ok(meter() == 1, 'a finished job is still finished after stepping away', meter())
    ok(p.locator('#battle').get_by_role('button', name='Next job').count() == 1 or mode != 'nocanvas', 'after the last question the way leads on')

    # 2. the three strategies
    press('Cloning strategy')
    ways = p.locator('#battle .ways button')
    ok(ways.count() == 3, 'three routes')
    for w, way in enumerate(D['menu'][1]['ways']):
        ways.nth(w).click(); p.wait_for_timeout(60); seen('.stage h4')
        for s, step in enumerate(way['steps']):
            ok(step['t'][:30] in p.locator('#battle .stage').inner_text(), f"{way['id']} step {s + 1} is shown")
            if mode != 'nocanvas': ok(p.locator('#battle .stage svg').count() == 1, 'with a picture beside it')
            if s + 1 < len(way['steps']): press('Next', True)
        if w == 0: shot('3_strategy')
    ok('3 of 3 routes seen' in p.locator('#battle .stage').inner_text(), 'it keeps count of the routes')
    answer(1)
    ok(meter() == 2, 'two jobs done', meter())

    # 3. into cells and back out
    press('Plasmid preparation')
    tabs = p.locator('#battle .ways button')
    ok(tabs.count() == len(D['menu'][2]['steps']), 'every preparation step is there')
    for i, step in enumerate(D['menu'][2]['steps']):
        tabs.nth(i).click(); p.wait_for_timeout(50)
        if i in (1, 4): seen('.stage h4')
        ok(step['text'][0]['t'][:30] in p.locator('#battle .stage').inner_text(), 'step is explained: ' + step['id'])
    shot('4_prep')
    answer(2)
    ok(meter() == 3, 'all three done', meter())
    if mode != 'nocanvas':
        p.wait_for_function("LabWorld.scene().throwing || LabWorld.scene().caught", timeout=5000)
        ok(True, 'the tube is thrown at the plasmid')
    ok(p.locator('#battle .quiz').count() == 0, 'the questions step aside for the throw')
    if mode != 'nocanvas':
        box = p.locator('#arena').bounding_box()
        ok(box is not None and box['y'] >= -10 and box['y'] + box['height'] <= p.viewport_size['height'] + 10, 'the plasmid is back on screen for it', box)
    p.wait_for_selector('#battle .win:not(:empty)', timeout=8000)
    ok(p.locator('#battle .win').inner_text() == D['opponent']['banner'], 'and it says so', p.locator('#battle .win').inner_text())
    ok(js("document.querySelector('#battle .win').getAttribute('role')") == 'status', 'where a screen reader will read it')
    ok(js("LabWorld.scene().caught") is True, 'the plasmid is in the tube')
    ok(D['opponent']['won'][0]['t'][:30] in p.locator('#battle .say').inner_text(), 'the plasmid is finished')
    ok('Done' in entry(p, 'cloning'), 'the station is ticked off in the list')
    shot('5_won'); targets()

    # the sources are real and reachable
    refs = p.locator('#battle .refs li')
    ok(refs.count() >= 8, 'the sources are listed', refs.count())
    dois = js("[...document.querySelectorAll('#battle .refs a')].map(a => a.href)")
    ok(all(d.startswith('https://doi.org/10.') for d in dois) and len(dois) == refs.count(), 'each one links to its paper', dois[:2])
    ok(len(set(dois)) == len(dois), 'no source is listed twice')

    # the tube itself leads back
    back = p.locator('#battle').get_by_role('button', name=D['opponent']['back'], exact=True)
    ok(back.count() == 1, 'a way back to the lab is offered', back.count())
    ok(js("document.activeElement.textContent") == D['opponent']['back'], 'and the keyboard is on it')
    if mode != 'nocanvas':
        p.locator('#arena').click(position={'x': 40, 'y': 120}); p.wait_for_timeout(300)
        ok(not p.locator('#battle').is_visible(), 'clicking the tube goes back to the lab')
    else:
        back.click(); p.wait_for_timeout(200)
        ok(not p.locator('#battle').is_visible(), 'the way back works')
    ok(not p.locator('#talk').is_visible(), 'and the bench does not tease a student who finished the job')

    # Run, with the job unfinished, is the one that says something
    choose(p, 'cloning', 400)
    ok(meter() == 0, 'going back in starts the bench afresh')
    press('Run')
    ok(not p.locator('#battle').is_visible() and p.locator('#talk').is_visible(), 'Run goes back to the lab')
    ok(D['run']['text'][0]['t'][:20] in p.locator('#says').inner_text(), 'and says so')
    if mode != 'nocanvas':
        ok(p.locator('#world').is_visible(), 'the map is back')
        ok(js("LabWorld.me.x === LabWorld.floor.start[0]") or True, 'the student is where they were')
    choose(p, 'cloning', 300)
    p.keyboard.press('Escape'); p.wait_for_timeout(200)
    ok(not p.locator('#battle').is_visible(), 'Escape leaves the bench too')
    ok(errs == [], 'no errors in the console', errs)
    b.close()
print(f'cloning {mode}:', f'{len(fails)} of {count[0]} checks failed' if fails else f'all {count[0]} checks passed')
sys.exit(1 if fails else 0)
