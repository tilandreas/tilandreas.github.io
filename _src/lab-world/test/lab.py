"""Shared by the browser tests of the lab world: what a visitor does to reach the list of stations, and what must hold at every moment."""


def choose(p, sid, wait=60, keyboard=False):
    """choose a station from the list: it is behind the button Stations, and simply on the page where the lab cannot be drawn"""
    if not p.locator('#panel').is_visible():
        if keyboard: p.locator('#stations').focus(); p.keyboard.press('Enter')
        else: p.locator('#stations').click()
        p.wait_for_timeout(60)
    b = p.locator(f'#list button[data-s="{sid}"]')
    if keyboard: b.focus(); p.keyboard.press('Enter')
    else: b.click()
    p.wait_for_timeout(wait)


def entry(p, sid):
    """the line of a station in the list, whether the list is open or not"""
    return p.evaluate("sid => document.querySelector('#list button[data-s=\"' + sid + '\"]').textContent", sid)


def small(p, where=''):
    """the names of the buttons that are too small for a finger, or whose words do not fit into them"""
    return p.evaluate("""where => [...document.querySelectorAll('button, .btn, summary')].filter(e => (!where || e.closest(where)) && e.offsetParent && (!e.checkVisibility || e.checkVisibility()) && getComputedStyle(e).visibility !== 'hidden')
        .map(e => [e.textContent.trim().slice(0, 30) || e.id, e.getBoundingClientRect(), e.scrollWidth > e.clientWidth + 1]).filter(q => q[1].height < 36 || q[1].width < 36 || q[2]).map(q => q[0])""", where)


def broken(p):
    """what a visitor would run into although every element is "visible": a lab that has been scrolled away, a button with something over it, keys that go nowhere"""
    return p.evaluate("""() => {
      const out = [], main = document.querySelector('main'), page = document.scrollingElement;
      if (!document.body.classList.contains('game')) return out;
      for (const e of [main, page, document.body]) if (e.scrollTop || e.scrollLeft) out.push('scrolled away: ' + e.tagName + ' ' + e.scrollLeft + ',' + e.scrollTop);
      const list = document.getElementById('panel').open, strip = list ? document.getElementById('shut').getBoundingClientRect().bottom + 12 : 0;
      for (const b of document.querySelectorAll('button, a.btn, #says')) {
        const r = b.getBoundingClientRect(); if (!r.width || b.checkVisibility && !b.checkVisibility() || !b.offsetParent && getComputedStyle(b).position !== 'fixed' || b.closest('#battle') || !!b.closest('#panel') !== list) continue;
        if (list && b.id !== 'shut' && (r.bottom > innerHeight || r.top < strip)) continue;   // further down in the list, or scrolled away under its heading
        const x = r.left + r.width / 2, y = r.top + r.height / 2, at = document.elementFromPoint(x, y);
        if (!(at && (b.contains(at) || at.contains(b) && b.id === 'says'))) out.push('covered: ' + (b.textContent.trim().slice(0, 20) || b.id || b.dataset.d) + ' by ' + (at ? at.id || at.className || at.tagName : 'nothing'));
      }
      return out; }""")


def labels(p):
    """the words in the diagrams of a bench that leave their drawing or their box, touch each other, lie under something, or are hard to read on their colour"""
    return p.evaluate(r"""() => [...document.querySelectorAll('#battle svg.dia')].flatMap(s => {
      const out = [], view = s.viewBox.baseVal, all = [...s.querySelectorAll('*')], words = [...s.querySelectorAll('text')].filter(t => t.textContent.trim());
      const fill = e => getComputedStyle(e).fill, shapes = all.filter(e => /^(rect|circle|ellipse|path)$/.test(e.tagName) && fill(e) !== 'none');
      const box = e => { const b = e.getBBox(); return [b.x, b.y, b.x + b.width, b.y + b.height]; };
      const both = (a, b) => [Math.min(a[2], b[2]) - Math.max(a[0], b[0]), Math.min(a[3], b[3]) - Math.max(a[1], b[1])];   // how much two boxes share, across and down
      const light = c => { const v = c.match(/[0-9.]+/g).slice(0, 3).map(x => x / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const say = (what, t, ...more) => out.push([s.getAttribute('aria-label'), what, t.textContent, ...more]);
      words.forEach((t, i) => {
        const b = box(t), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, h = b[3] - b[1], mine = all.indexOf(t);
        if (b[0] < view.x - 0.5 || b[2] > view.x + view.width + 0.5 || b[1] < view.y - 0.5 || b[3] > view.y + view.height + 1.5) say('leaves the drawing', t);
        const under = shapes.filter(e => all.indexOf(e) < mine).filter(e => { const q = box(e); return q[0] < x && q[2] > x && q[1] < y && q[3] > y; }).pop();
        if (under) {
          const q = box(under), a = light(fill(under)), c = light(fill(t));
          if (under.tagName === 'rect' && q[3] - q[1] < 40 && (b[0] < q[0] - 0.5 || b[2] > q[2] + 0.5)) say('is wider than its box', t);
          if ((Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05) < 4.5) say('is hard to read on ' + fill(under), t);
        }
        const inner = [b[0], b[1] + h * 0.2, b[2], b[3] - h * 0.2];
        if (shapes.some(e => all.indexOf(e) > mine && both(inner, box(e)).every(v => v > 1))) say('lies under something', t);
        words.slice(i + 1).forEach(u => { const d = both(b, box(u)); if (d[0] > 0.5 && d[1] > 2.5) say('touches', t, u.textContent); });
      });
      return out; })""")
