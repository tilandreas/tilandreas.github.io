"""What once went wrong in the lab, so that it does not come back: python3 test/again.py phone|desktop|calm
Each check here stands for a fault that somebody found by playing. Add one whenever another is found."""
import sys, pathlib
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'fplc-3d' / 'test')); sys.path.insert(0, str(HERE))
from playwright.sync_api import sync_playwright


def new_context(b, **kw):   # the lab's tests start inside the lab; test/intro.py plays the opening scene
    c = b.new_context(**kw); c.add_init_script('window.LAB_NO_INTRO = 1'); return c
from common import serve, chrome
from lab import choose, labels
PAGE = 'http://local.test/virtual-lab/lab/'
mode = sys.argv[1]; phone = mode == 'phone'; calm = mode == 'calm'
fails, count = [], [0]


def ok(cond, name, extra=''):
    count[0] += 1
    if not cond: fails.append(name); print('FAIL', name, extra)


with sync_playwright() as pw:
    b = chrome(pw)
    ctx = new_context(b, viewport={'width': 390, 'height': 664} if phone else {'width': 900, 'height': 500}, device_scale_factor=0.5, has_touch=phone, is_mobile=phone, reduced_motion='reduce' if calm else 'no-preference')
    ctx.set_default_timeout(8000); p = ctx.new_page(); errs = []; js = p.evaluate; p.route('**/*', serve)
    p.on('console', lambda m: m.type == 'error' and errs.append(m.text)); p.on('pageerror', lambda e: errs.append('uncaught: ' + str(e)))
    # the page's own CloseWatchers, to press Back on them
    p.add_init_script("if (window.CloseWatcher) { const C = window.CloseWatcher; window.ways = []; window.CloseWatcher = class extends C { constructor(...a) { super(...a); ways.push(this); } destroy() { ways.splice(ways.indexOf(this), 1); super.destroy(); } }; }")
    p.goto(PAGE, timeout=30000); p.wait_for_function("window.LabWorld"); p.wait_for_timeout(200)

    def still(): p.wait_for_function("!LabWorld.busy()", timeout=30000); p.wait_for_timeout(60)
    def who(): return p.locator('#who').inner_text() if p.locator('#talk').is_visible() else None
    def at(): return js("[LabWorld.me.x, LabWorld.me.y]")
    def label(): return p.locator('#prompt span').inner_text() if p.locator('#prompt').is_visible() else None
    def front(): return js("(() => { const o = LabWorld.pov().ahead(); return o && o.kind.name; })()")
    def said(): return js("document.getElementById('front').textContent")
    def place(x, y, d):
        js(f"(() => {{ const W = LabWorld; W.close(); W.me.x = {x}; W.me.y = {y}; W.me.dir = '{d}'; if (W.mode() === 'pov') {{ W.pov().place({x}, {y}, '{d}'); W.pov().turnBy(0, 0); }} W.fit(); W.status(); }})()"); p.wait_for_timeout(80)
    def find(sel): return f"LabWorld.floor.objects.find(o => {sel})"
    def drop(): js("(() => { const c = document.getElementById('pov'); (c.getContext('webgl2') || c.getContext('webgl')).getExtension('WEBGL_lose_context').loseContext(); })()")

    if phone:
        cdp = ctx.new_cdp_session(p)
        def touch(kind, *pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in pts]})
        def middle(sel): r = p.locator(sel).bounding_box(); return r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
        # ---------- Back closes the greeting, once the visitor has pressed Next
        still(); p.locator('#moves').get_by_role('button', name='Next').tap(); p.wait_for_timeout(100)
        if js("!!window.ways"): ok(js("ways.length") == 1, 'one thing at a time waits for Back', js("ways.length")); js("ways.length && ways[0].requestClose()"); p.wait_for_timeout(100); ok(who() is None, 'Back closes the greeting', who())
        js("LabWorld.close(); LabWorld.pov().pace(5)"); still()
        # ---------- a text opens under the thumb that holds an arrow: the thumb moves a little, and nothing else happens
        for view in ('pov', 'map'):
            if view == 'map': p.locator('#flip').tap(); p.wait_for_timeout(150)
            place(15, 27, 'up'); u = middle('.cross [data-d="up"]'); touch('touchStart', (0, *u))
            try: p.wait_for_function("LabWorld.talk()", timeout=15000)
            except Exception: pass   # the check below says it
            was = at(); gone = []
            for d in ((1, 1), (2, 1), (4, 2), (3, 0)): touch('touchMove', (0, u[0] + d[0], u[1] + d[1])); p.wait_for_timeout(60); gone += [d] if who() != 'The guide' or at() != was else []
            ok(not gone, 'a thumb that rests on the arrows does not close a text: ' + view, (gone, at(), was)); touch('touchEnd'); p.wait_for_timeout(300)
            ok(who() == 'The guide' and at() == was, 'nor does lifting it: ' + view, (who(), at(), was)); p.locator('#moves').get_by_role('button', name='Close').tap(); p.wait_for_timeout(100); still()
            js("LabWorld.saved().coat = true"); place(14, 27, 'down'); was = at(); touch('touchStart', (0, *u)); p.wait_for_timeout(500); touch('touchEnd'); still(); ok(at() != was, 'and afterwards the arrows work: ' + view, at()); js("LabWorld.saved().coat = false")
        # ---------- a tap on the diamond above a station goes to the station
        js("LabWorld.saved().coat = true")
        s = js("(() => { const W = LabWorld, o = W.floor.objects.find(o => o.kind.station === 'cloning'), t = W.spriteAt(o); W.me.x = 12; W.me.y = 21; W.me.dir = 'down'; W.fit(); const r = document.getElementById('view').getBoundingClientRect(); return [r.left + ((o.x + o.w / 2) * 16 - W.view.x) * W.view.scale, r.top + (t.y - 7 - W.view.y) * W.view.scale]; })()")
        p.touchscreen.tap(*s); p.wait_for_timeout(200); still(); ok(p.locator('#battle').is_visible(), 'a tap on a diamond leads to its station: map', at()); p.locator('#leave').tap() if p.locator('#battle').is_visible() else None; p.wait_for_timeout(100); js("LabWorld.close()")
        p.locator('#flip').tap(); p.wait_for_timeout(200)
        for sid, x, y, d in (('cloning', 15, 23, 'up'), ('expression', 25, 17, 'down')):
            js("LabWorld.pov().pace(5)"); place(x, y, d); js(f"LabWorld.pov().face({find('o.kind.station === ' + repr(sid))})"); still(); q = js(f"LabWorld.pov().where({find('o.kind.station === ' + repr(sid))}, true)"); r = p.locator('#pov').bounding_box()
            if not q or not (0 < q[0] < 1 and 0 < q[1] < 1): ok(False, 'the diamond is in view: ' + sid, q); continue
            p.touchscreen.tap(r['x'] + q[0] * r['width'], r['y'] + q[1] * r['height']); p.wait_for_timeout(200); still(); ok(p.locator('#battle').is_visible(), 'a tap on a diamond leads to its station: ' + sid, (at(), q)); p.locator('#leave').tap() if p.locator('#battle').is_visible() else None; still(); js("LabWorld.close()")
        # ---------- a tap on the floor behind a bench, through an open door, walks there and does not open what stands on the bench
        place(15, 18, 'up'); js("LabWorld.pov().turnBy(-0.3, 0)")   # beside the door, so that the student does not stand in front of the floor beyond it; p.wait_for_timeout(700); r = p.locator('#pov').bounding_box()
        q = js("(() => { const P = LabWorld.pov(), a = []; for (let i = 1; i < 40; i++) for (let j = 1; j < 60; j++) { const h = P.drawn(i / 40, j / 60); if (h && h[1] < 0.03 && h[2] < 15.9) a.push([i / 40, j / 60]); } return a[a.length >> 1]; })()"); ok(bool(q), 'the corridor shows through the door', q)
        if q: p.touchscreen.tap(r['x'] + q[0] * r['width'], r['y'] + q[1] * r['height']); p.wait_for_timeout(200); still(); ok(who() is None and at()[1] <= 15, 'a tap on the floor behind a bench goes there', (who(), at(), q)); js("LabWorld.close()")
        # ---------- the list scrolls away under its heading, not under the button that closes it
        p.locator('#stations').tap(); p.wait_for_timeout(350); x, y = middle('#shut'); p.touchscreen.tap(x, y); p.wait_for_timeout(100); ok(not p.locator('#panel').is_visible(), 'the button that closes the list can be reached')
        p.locator('#stations').tap(); p.wait_for_timeout(350); p.locator('#things summary').tap(); js("document.getElementById('panel').scrollTop = 230"); p.wait_for_timeout(100)
        ok(js("(() => { const x = document.getElementById('shut').getBoundingClientRect(), e = document.elementFromPoint(x.left - 8, x.top + x.height / 2); return e.className === 'panel' && document.elementFromPoint(x.left + 9, x.top + 9).id === 'shut'; })()"), 'nothing shows behind the button that closes the list'); p.locator('#shut').tap(); p.wait_for_timeout(100)
        # ---------- at both benches: Next at the end of a part shows the beginning of the next one, and the marks match the list
        for sid in ('cloning', 'expression'):
            choose(p, sid, 300); still(); D = js(f"JSON.parse(document.getElementById('data').textContent)['{sid}'].menu")
            for job, topic in enumerate(D):
                p.locator('#battle .bmenu button').nth(job).tap(); p.wait_for_timeout(120); off, pressed, words = [], 0, labels(p)
                while pressed < 40:   # as a student does it: read to the end of the part, then press what stands there
                    n = p.locator('#battle .stage .row .primary, #battle .partbox .row .primary').first
                    if not n.count() or 'questions' in n.inner_text(): break
                    js("document.querySelector('#battle .stage, #battle .partbox').scrollIntoView({ block: 'end', behavior: 'instant' })"); p.wait_for_timeout(40); n.tap(); pressed += 1; p.wait_for_timeout(420)
                    m = js("(() => { const b = document.getElementById('battle'), h = b.querySelector('.stage h4, .partbox h4').getBoundingClientRect(), top = b.querySelector('.bmenu').getBoundingClientRect().bottom, r = b.getBoundingClientRect(); return [Math.round(h.top - top), Math.round(r.bottom - h.bottom), b.querySelector('.stage h4, .partbox h4').textContent]; })()")
                    if m[0] < -2 or m[1] < 0: off.append(m)
                    words += [w for w in labels(p) if w not in words]
                ok(pressed > 2 and not off, f'every part starts at its beginning: {topic["name"]}', (pressed, off)); ok(words == [], 'the words in the diagrams fit and can be read: ' + topic['name'], words)
                n.tap(); p.wait_for_timeout(600); ok(js("(() => { const b = document.getElementById('battle').getBoundingClientRect(), a = [...document.querySelectorAll('#battle .answers button')].map(e => e.getBoundingClientRect()); return a.length > 1 && a.every(r => r.bottom <= b.bottom + 1); })()"), 'To the questions shows the question with its answers: ' + topic['name'])
                tags = js("[...document.querySelectorAll('#battle .bbody a.tag')].map(a => a.getAttribute('href')).filter(h => !document.querySelector(h))"); ok(tags == [], 'every mark in the text is in the list: ' + topic['name'], tags)
                # one wrong answer, and back to the questions after another look at the parts
                for i, q in enumerate(topic['quiz']):
                    p.locator('#battle .answers button', has_text=q['a'][q['right'] if i else (q['right'] + 1) % len(q['a'])]).first.tap(); p.locator('#battle .quiz').get_by_role('button', name='Next question' if i + 1 < len(topic['quiz']) else 'Finish').tap()
                p.wait_for_timeout(300); n = p.locator('#battle .stage .row .primary, #battle .partbox .row .primary').first; js("document.getElementById('battle').scrollTop = 0"); n.tap(); p.wait_for_timeout(500)
                ok('questions' in n.inner_text() and js("(() => { const a = document.activeElement; return a.matches('.quiz .note') && a.getBoundingClientRect().top < innerHeight; })()"), 'To the questions leads to what came of them: ' + topic['name'], js("document.activeElement.className"))
            p.locator('#leave').tap(); p.wait_for_timeout(100); still(); js("LabWorld.close()")
    else:
        if calm: p.locator('#flip').click(); p.wait_for_timeout(200)
        js("LabWorld.close(); LabWorld.pov().pace(5)"); still(); choose(p, 'cloning', 200); still(); p.keyboard.press('Escape'); still(); js("LabWorld.close()"); ok(js("LabWorld.saved().coat"), 'the list puts the coat on')
        # ---------- the label says what is ahead, also after a turn in one step
        place(12, 27, 'left'); p.locator('#world').focus() if calm else None
        for i in range(3):
            if calm: p.keyboard.press('ArrowRight')
            else: p.locator('.cross [data-d="right"]').focus(); p.keyboard.press('Enter')
            p.wait_for_timeout(120); still(); p.wait_for_timeout(250); ok(label() == front() and said() == ('Next to you: ' + front() if front() else ''), f'after turn {i + 1} the label says what is ahead', (label(), front(), said()))
        ok(js("LabWorld.me.dir === LabWorld.pov().direction()"), 'and the map would show the same direction')
        if calm:
            # ---------- a step aside counts as a step
            place(15, 28, 'up'); p.locator('#world').focus(); p.keyboard.press('d'); p.wait_for_timeout(100); ok(at() == js("LabWorld.pov().at()") and at() != [15, 28], 'a step aside is known to the page', (at(), js("LabWorld.pov().at()")))
            choose(p, 'cloning', 200); p.locator('#leave').click(); p.wait_for_timeout(100); js("LabWorld.close()"); ok(js("LabWorld.floor.walkable(...LabWorld.pov().at())"), 'and nobody ends in the furniture', at())
        else:
            # ---------- the mouse lies still while the student goes on with the keys
            place(15, 28, 'up'); js(f"LabWorld.pov().glance({find('o.kind.role === ' + repr('guide'))})"); still(); q = js(f"LabWorld.pov().where({find('o.kind.role === ' + repr('guide'))})"); r = p.locator('#pov').bounding_box()
            p.mouse.move(r['x'] + q[0] * r['width'] - 3, r['y'] + q[1] * r['height']); p.mouse.move(r['x'] + q[0] * r['width'], r['y'] + q[1] * r['height']); p.wait_for_timeout(300); ok(label() == 'The guide', 'the mouse points at the guide', label())
            p.locator('#world').focus(); p.keyboard.down('ArrowLeft'); p.wait_for_timeout(500); p.keyboard.up('ArrowLeft'); still(); ok(label() == front() and js("document.getElementById('pov').style.cursor") == '', 'the label forgets what the mouse pointed at when the student turns away', (label(), front()))
            # ---------- a long way to a bench: the scene there is alive when the student arrives
            place(15, 21, 'up'); p.keyboard.down('ArrowLeft'); p.wait_for_timeout(5600); p.keyboard.up('ArrowLeft'); js(f"LabWorld.pov().face({find('o.kind.station === ' + repr('cloning'))})"); still()
            js("document.getElementById('act').click()"); still(); a = js("LabWorld.pov().info().frame"); p.wait_for_timeout(1500); e = js("LabWorld.pov().info().frame"); ok(p.locator('#battle').is_visible() and e - a >= 3, 'the scene at a bench moves after a long walk', e - a); p.keyboard.press('Escape'); still(); js("LabWorld.close()")
        # ---------- a wall: one is told, and sees more of it than its colour
        place(19, 29, 'right'); js("LabWorld.pov().turnBy(0.1, 0)"); p.locator('#world').focus();   # nobody stands exactly square on
        p.keyboard.down('ArrowUp'); p.wait_for_timeout(1800 if calm else 2200); ok('No way through' in (label() or ''), 'the picture says that there is no way through', label()); p.keyboard.up('ArrowUp'); still()
        inside = []
        for x, y, d in ((19, 29, 'right'), (11, 19, 'left'), (29, 9, 'right'), (1, 21, 'left'), (14, 14, 'down')):   # with the nose to a wall, and then round in one go: the eye must not stay behind in the wall
            place(x, y, d); js("LabWorld.pov().push(0.6)"); js("LabWorld.pov().turnBy(0, 0)"); p.wait_for_timeout(900)
            inside += js("(async () => { const P = LabWorld.pov(), F = LabWorld.floor, out = []; P.turnBy(Math.PI, 0); for (let i = 0; i < 5; i++) { await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); const e = P.eye(); if (!F.walkable(Math.floor(e[0]), Math.floor(e[1]))) out.push(e.map(v => +v.toFixed(2))); } return out; })()")
        ok(inside == [], 'the eye is never inside a wall, not even in a quick turn', inside)
        p.locator('#flip').click(); p.wait_for_timeout(100); place(12, 19, 'up'); place(11, 19, 'left'); p.locator('#flip').click(); p.wait_for_timeout(200); d = js("LabWorld.pov().direction()"); ok(d != 'left', 'the 3D view does not open on a wall', d)
        # ---------- the way to a tall machine ends in front of it, not in the gap beside it, where only its side shows
        for name, x, y in (('Buffer shelf', 23, 10), ('Chromatography system', 23, 10), ('Plunge-freezer', 8, 10), ('Buffer shelf', 18, 6)):
            place(x, y, 'up'); p.locator('#stations').click(); p.wait_for_timeout(250); js("document.getElementById('things').open = true"); p.locator('#rooms').get_by_role('button', name=name).first.click(); p.wait_for_timeout(100); still()
            o = js(f"(() => {{ const o = LabWorld.floor.objects.find(o => o.kind.name === {name!r} && LabWorld.pov().ahead() === o) || LabWorld.floor.objects.find(o => o.kind.name === {name!r}); return [o.x, o.y + o.h, o.x + o.w]; }})()"); m = js("[LabWorld.pov().me.x, LabWorld.pov().me.z]"); ok(m[1] >= o[1] + 0.8 and o[0] <= m[0] <= o[2] and js("!!LabWorld.talk()"), f'seen from the front: {name} from {x},{y}', (m, o)); js("LabWorld.close()")
        # ---------- on the map: no label during a walk, and the keys belong to what a click has opened
        p.locator('#flip').click(); p.wait_for_timeout(150); place(15, 21, 'up'); ok(label() == 'Cloning bench', 'the map names what is beside the student', label())
        p.locator('#world').focus(); p.keyboard.down('ArrowDown'); p.wait_for_timeout(230); seen = label(); p.keyboard.up('ArrowDown'); still(); ok(seen is None or calm, 'and not what was left behind', seen)
        place(15, 21, 'up'); p.locator('#goal').click(); p.wait_for_timeout(150); still(); ok(p.locator('#battle').is_visible() and js("document.activeElement.id") == 'battleHead', 'the line at the top opens the bench, which gets the keys', js("document.activeElement.id")); p.keyboard.press('Escape'); still(); js("LabWorld.close()")
        # ---------- the picture is dropped while the map shows: the map stays, and 3D is there again when asked for
        drop(); p.wait_for_timeout(1100); ok(js("LabWorld.mode()") == 'map' and p.locator('#view').is_visible() and not p.locator('#pov').is_visible(), 'whoever has chosen the map stays on it', js("LabWorld.mode()"))
        p.locator('#flip').click(); p.wait_for_timeout(300); ok(js("LabWorld.mode()") == 'pov' and p.locator('#pov').is_visible(), 'and can go back to 3D', js("LabWorld.mode()"))
        drop(); p.wait_for_function("LabWorld.mode() === 'map'"); p.wait_for_function("LabWorld.mode() === 'pov'", timeout=20000); ok(p.locator('#flip').is_visible(), 'after the second time the button is still there')
        drop(); p.wait_for_function("LabWorld.mode() === 'map'"); p.wait_for_timeout(900); ok(js("LabWorld.mode()") == 'map' and not p.locator('#flip').is_visible(), 'after the third the lab stays on the map'); r = p.locator('#world').bounding_box()
        p.mouse.move(r['x'] + 300, r['y'] + 200); p.mouse.down(); p.mouse.move(r['x'] + 360, r['y'] + 220, steps=4); p.mouse.up(); ok(js("document.elementFromPoint(450, 300).id") == 'view', 'and nothing lies over it', js("document.elementFromPoint(450, 300).id"))
        # ---------- marking a text in the list with the mouse, and letting go beside it
        p.locator('#stations').click(); p.wait_for_timeout(300); r = p.locator('#list li').first.bounding_box(); p.mouse.move(r['x'] + 60, r['y'] + 20); p.mouse.down(); p.mouse.move(100, 300, steps=4); p.mouse.up(); p.wait_for_timeout(100); ok(p.locator('#panel').is_visible(), 'a drag that ends beside the list leaves it open')
        p.mouse.click(100, 300); p.wait_for_timeout(100); ok(not p.locator('#panel').is_visible(), 'a click beside it closes it')
    errs = [e for e in errs if 'context lost' not in e.lower() and 'CONTEXT_LOST' not in e]
    ok(errs == [], 'no errors in the console', errs)
    b.close()
print(f'again {mode}:', f'{len(fails)} of {count[0]} checks failed' if fails else f'all {count[0]} checks passed'); sys.exit(1 if fails else 0)
