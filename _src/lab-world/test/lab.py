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
      const list = document.getElementById('panel').open;
      for (const b of document.querySelectorAll('button, a.btn, #says')) {
        const r = b.getBoundingClientRect(); if (!r.width || b.checkVisibility && !b.checkVisibility() || !b.offsetParent && getComputedStyle(b).position !== 'fixed' || b.closest('#battle') || !!b.closest('#panel') !== list) continue;
        if (list && (r.bottom > innerHeight || r.top < 0)) continue;   // further down in the list
        const x = r.left + r.width / 2, y = r.top + r.height / 2, at = document.elementFromPoint(x, y);
        if (!(at && (b.contains(at) || at.contains(b) && b.id === 'says'))) out.push('covered: ' + (b.textContent.trim().slice(0, 20) || b.id || b.dataset.d) + ' by ' + (at ? at.id || at.className || at.tagName : 'nothing'));
      }
      return out; }""")
