/* The cell in 3D: the page around the model. The speech bubble, the names on the model, the list, the tools and the address. */
(function () {
  'use strict';
  var WORDS = window.Words.WORDS, IDS = Object.keys(WORDS), view = null, sel = null, names = false, open = true, seen = {}, calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, moving = !calm;
  var MAIN = ['nucleus', 'mito', 'golgi', 'rer', 'ser', 'membrane', 'nucleolus', 'chromatin', 'lysosome', 'centrosome', 'peroxisome', 'lipid', 'endosome', 'vesicle', 'microtubule'];
  function $(id) { return document.getElementById(id); }
  function el(tag, text, cls, fn) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; if (fn) { e.type = 'button'; e.addEventListener('click', fn); } return e; }
  /* The visitor is led from film to film. Only the next part of the route can be opened, and those that have been seen. What lies
     in the nucleus counts for the nucleus. */
  var ROUTE = ['nucleus', 'rer', 'golgi', 'membrane'], WITHIN = { pore: 'nucleus', chromatin: 'nucleus', nucleolus: 'nucleus' };
  function next() { return ROUTE.filter(function (r) { return !seen[r]; })[0]; }
  function may(id) { return !view || seen[id] || id === next(); }
  function tapped(id, at) { id = (at && named(at)) || id; id = WITHIN[id] || id; if (id === 'membrane' && sel) return null;              // it is behind everything: only a tap in the whole cell means it
    return id && ROUTE.indexOf(id) >= 0 && may(id) ? id : null; }

  function fail() { $('load').hidden = true; $('fail').hidden = false; $('tools').hidden = true; showList(true); bubble(); }

  function showList(on) {
    [].forEach.call($('list').querySelectorAll('.chip'), function (b) { b.hidden = !!view && ROUTE.indexOf(b.dataset.id) < 0; b.disabled = !may(b.dataset.id); }); $('list').hidden = !on; $('tList').setAttribute('aria-expanded', on ? 'true' : 'false'); }
  function fillList() {
    var c = el('div', '', 'chips'); IDS.forEach(function (id) { var b = el('button', WORDS[id].name, 'chip', function () { choose(id, true); }); b.dataset.id = id; c.appendChild(b); });
    $('list').appendChild(c); $('list').appendChild(el('p', window.Words.NOTE));
  }
  function choose(id, focus) {
    sel = WORDS[id] ? id : null; if (view) showList(false); bubble(); tag();
    [].forEach.call($('list').querySelectorAll('.chip'), function (b) { if (b.dataset.id === sel) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    try { history.replaceState(null, '', sel ? '#' + sel : location.pathname + location.search); } catch (e) { /* the address is only a convenience */ }
    if (!view) return;
    wantFocus = !!focus; view.play(null); view.pick(sel); if (sel && !open) setOpen(true);
    view.setFree(area()); if (sel) view.go(sel, calm ? 0 : 1500); else view.home(calm ? 0 : 1300);
  }

  /* ------------------------------------------------------------------ the speech bubble */
  var lastY = null, wantY = 0, wantFocus = false, box = [0, 0], tail = null;
  function bubble(on, over) { if (view) view.held = false; $('bubble').classList.remove('wide');                                                   // on: the film of the part is playing; over: it has just ended
    var b = $('bubble'), w = WORDS[sel]; b.textContent = ''; b.hidden = true; if (!w) return;
    tail = el('i'); b.appendChild(tail); 
    /* during and after the film there is no title, to save room; it stays for people who listen to the page */
    var h = el('h2', w.name, on || over ? 'quiet' : ''); h.tabIndex = -1; b.appendChild(h);
    b.appendChild(el('p', over ? (view.story(sel).next ? window.Words.ONWARD : window.Words.ARRIVED) : w.text));
    var x = el('button', '×', 'x', back); x.setAttribute('aria-label', on ? 'Stop the film' : 'Close'); b.appendChild(x);
    film = view && view.story(sel); step = -1; dots = [];
    if (film && on) {
      var row = el('div', '', 'dots'); film.steps.forEach(function (s, i) { var d = el('button', '', '', function () { playFrom(i); }); d.setAttribute('aria-label', 'Step ' + (i + 1) + ': ' + s.text); row.appendChild(d); dots.push(d); });
      var m = el('button', 'Read more', 'more', function () { read($('bubble').querySelector('.text') === null); }); m.hidden = true; row.appendChild(m); b.appendChild(row);
    } else if (film) {
      if (seen[sel] && film.next) b.appendChild(el('button', film.next.text, 'how', function () { choose(film.next.id, true); }));
      b.appendChild(el('button', seen[sel] ? 'See it again' : 'See how it works', 'how', function () { wantFocus = true; playFrom(0); bubble(true); }));
    }
    b.hidden = false; box = [b.offsetWidth, b.offsetHeight]; b.hidden = !!view;
    if (!view) b.style.transform = 'translate(' + (window.innerWidth - box[0]) / 2 + 'px,160px)';
  }
  /* A part with a film offers it in its bubble. The film plays once, with one short line for each step, and then the part is back.
     When nothing may move, the dots show a still picture of each step. */
  var film = null, step = -1, dots = [];
  function leave(over) { view.play(null); wantFocus = $('bubble').contains(document.activeElement); bubble(false, over); view.go(sel, calm ? 0 : 1300); }
  function back() { if (view && view.playing() >= 0) leave(); else { choose(null); $('view').focus({ preventScroll: true }); } }
  /* the longer text of a step, with its sources; the film waits while it is open */
  function size() { var b = $('bubble'), h = b.hidden; b.hidden = false; box = [b.offsetWidth, b.offsetHeight]; b.hidden = h; }
  function read(on) {
    var b = $('bubble'), old = b.querySelector('.text'), m = b.querySelector('.more'), more = film && step >= 0 && film.steps[step].more; if (old) old.remove(); on = !!(on && more); view.held = on; b.classList.toggle('wide', on);
    if (m) { m.textContent = on ? 'Go on' : 'Read more'; m.setAttribute('aria-expanded', on ? 'true' : 'false'); }
    if (on) {
      var d = el('div', '', 'text'), p = el('p', 'Sources: ', 'from'); more.text.forEach(function (t) { d.appendChild(el('p', t)); });
      more.from.forEach(function (k, i) { var s = window.Words.SOURCES[k], a = el('a', s[0]); a.href = 'https://doi.org/' + s[1]; a.target = '_blank'; a.rel = 'noopener'; if (i) p.appendChild(document.createTextNode('; ')); p.appendChild(a); }); p.appendChild(document.createTextNode('.')); d.appendChild(p); b.insertBefore(d, b.querySelector('.dots'));
    }
    size(); if (view) view.touch();
  }
  function playFrom(i) { read(false); var s = film.steps[i]; view.play(sel, moving ? s.at : s.still, calm ? 0 : 1600); }
  function advance() {
    if (!film) return; var t = view.playing(), i, n = -1; if (t < 0) return;
    for (i = 0; i < film.steps.length; i++) if (t >= film.steps[i].at) n = i;
    if (n === step) return; step = n; if (moving) view.look(film.steps[n].view || film.view, 1500); $('bubble').querySelector('p').textContent = film.steps[n].text;
    dots.forEach(function (d, k) { if (k === n) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
    read(false); $('bubble').querySelector('.more').hidden = !film.steps[n].more;
    var tag = $('bubble').querySelector('.tag'); if (!tag) { tag = el('span', '', 'tag'); $('bubble').insertBefore(tag, $('bubble').querySelector('p')); } tag.textContent = film.steps[n].tag || ''; tag.hidden = !film.steps[n].tag; size();
  }
  /* the arrow in the whole cell: it points at the first part of the route whose film has not been seen */
  function guide() {
    var s = $('start'), id = next(), p = !sel && open && id && !view.busy() && view.opened() && view.screen(id), text = id === ROUTE[0] ? 'Start here' : 'Continue here';
    s.hidden = !p; if (!p) return; if (s.textContent !== text) s.textContent = text; s.setAttribute('aria-label', text + ': ' + WORDS[id].name); s.dataset.id = id;
    s.style.transform = 'translate(' + (p.x - s.offsetWidth / 2).toFixed(1) + 'px,' + Math.max(48, p.y - p.r * 0.62 - s.offsetHeight - 10).toFixed(1) + 'px)';
  }
  /* small names on the stage: marks belong to a step, names follow the molecules while they are at work */
  var marks = [];
  function mark() {
    var want = film && step >= 0 && view.playing() >= 0 ? (film.steps[step].marks || []).concat((film.names || []).filter(function (n) { return n.on; })) : [];
    want.forEach(function (m, i) { var e = marks[i], p = view.screen(m.p); if (!e) { e = marks[i] = el('span', '', 'mark'); $('labels').appendChild(e); } if (e.textContent !== m.text) e.textContent = m.text; e.classList.toggle('name', m.on === true); e.hidden = !p; if (p) e.style.transform = 'translate(' + (p.x - e.offsetWidth / 2).toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)'; });
    for (var i = want.length; i < marks.length; i++) marks[i].hidden = true;
  }
  function tall() { return window.innerWidth < 700; }
  /* It stands above the part on a phone and to the right of it on a wide screen, and follows the part when the cell turns. */
  function follow(dt) {
    var b = $('bubble'), p, W = window.innerWidth, H = window.innerHeight, x, y, gap; if (!sel) return;
    if (view.busy()) { b.hidden = true; return; }
    p = view.screen(sel); if (!p) { b.hidden = true; return; }
    if (film && view.playing() >= 0) {                                      // beside or above the stage, with the tail towards what happens
      p = view.screen(film.focus) || p; var e = view.screen(tall() ? film.top : film.side) || p;
      if (tall()) { x = W / 2 - box[0] / 2; y = e.y - box[1]; } else { x = e.x; y = p.y - box[1] / 2;
        if (lastY === null) lastY = wantY = y; if (Math.abs(y - wantY) > 60) wantY = y;      // it stands still until the action has moved well away, so that its buttons are easy to hit
        lastY = Math.abs(wantY - lastY) < 0.5 ? wantY : lastY + (wantY - lastY) * (1 - Math.exp(-dt * 6)); y = lastY; }
    } else { lastY = null;
    gap = Math.max(26, Math.min(p.r * (tall() ? 0.5 : 0.85), Math.min(W, H) * (tall() ? 0.24 : 0.38)));
    if (tall()) { x = p.x - box[0] / 2; y = p.y - gap - box[1]; } else { x = p.x + gap; y = p.y - gap * 0.2 - box[1] / 2; }
    }
    x = Math.max(12, Math.min(W - box[0] - 12, x)); y = Math.max(50, Math.min($('tools').getBoundingClientRect().top - box[1] - 14, y));
    b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    /* the tail sits on the edge that faces the part */
    var dx = p.x - x - box[0] / 2, dy = p.y - y - box[1] / 2, flat = Math.abs(dx) / box[0] > Math.abs(dy) / box[1], in_ = 26;
    tail.hidden = Math.abs(dx) < box[0] / 2 && Math.abs(dy) < box[1] / 2;
    tail.style.left = (flat ? (dx > 0 ? box[0] : 0) : Math.max(in_, Math.min(box[0] - in_, box[0] / 2 + dx))) + 'px';
    tail.style.top = (flat ? Math.max(in_, Math.min(box[1] - in_, box[1] / 2 + dy)) : (dy > 0 ? box[1] : 0)) + 'px';
    if (b.hidden) { b.hidden = false; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); if (wantFocus) { wantFocus = false; b.querySelector('h2').focus({ preventScroll: true }); } }
  }
  function press(id, on) { $(id).setAttribute('aria-pressed', on ? 'true' : 'false'); }
  function setOpen(on) { open = on; press('tOpen', on); view.open(on, calm); tag(); }

  /* ------------------------------------------------------------------ names on the model */
  var tags = {};
  function tag() { for (var id in tags) tags[id].hidden = true; }
  function label() {
    var used = [], f = area(), show = names && open;
    (sel ? [] : MAIN).forEach(function (id) {
      var t = tags[id], p = show && view.screen(id), w, h, r;
      if (!t) { t = tags[id] = el('span', WORDS[id].name); $('labels').appendChild(t); t.size = [t.offsetWidth, t.offsetHeight]; }
      if (p) { w = t.size[0]; h = t.size[1]; r = [p.x - w / 2, p.y - h - 15, p.x + w / 2, p.y];
        if (r[0] < f.x + 4 || r[2] > f.x + f.w - 4 || r[1] < 52 || r[3] > f.y + f.h - 4 || used.some(function (q) { return r[0] < q[2] + 6 && r[2] > q[0] - 6 && r[1] < q[3] + 2 && r[3] > q[1] - 2; })) p = null; }
      t.hidden = !p; if (p) { used.push(r); t.box = r; t.style.transform = 'translate(' + r[0].toFixed(1) + 'px,' + r[1].toFixed(1) + 'px)'; }
    });
  }
  /* the names let fingers through to the model, so that a drag can start on one; a tap on a name counts for its part */
  function named(at) { for (var id in tags) { var r = tags[id].box; if (!tags[id].hidden && at.x >= r[0] && at.x <= r[2] && at.y >= r[1] - 4 && at.y <= r[3] - 11) return id; } return null; }
  /* the part of the window where the cell, or the chosen part with room for its bubble, should stand */
  function area() {
    var W = window.innerWidth, t = $('tools').getBoundingClientRect().top, y = sel && tall() ? 150 : 46, right = sel && !tall() ? Math.min(250, W * 0.22) : 0;
    return { x: 0, y: y, w: W - right, h: Math.max(120, t - y) };
  }

  function start() {
    if (!window.THREE) return fail();
    view = new window.View($('view'), $('stage'), function (id, at) {
      if (view.playing() >= 0) return;                                  // during a film a tap changes nothing
      var part = tapped(id, at); if (part) { if (part !== sel) choose(part); } else if (!id && sel) choose(null);
    }, function (id, at) {
$('view').classList.toggle('hit', !!(tapped(id, at) && view.playing() < 0 && tapped(id, at) !== sel));
    });
    if (!view.ok) { view = null; return fail(); }
    $('load').hidden = true; view.setFree(area()); view.home(0); view.move(moving); press('tMove', moving);
    view.ended = function () { seen[sel] = true; leave(true); };
    view.still = function () { moving = false; press('tMove', false); };
    if (calm) view.open(true, true); else if (sel) { view.open(true, true); } else { view.home(0, 1.25); setTimeout(function () { view.open(true); if (!sel) view.home(2400); }, 700); }
    if (sel) { view.pick(sel); view.go(sel, 0); }
    $('tList').onclick = function () { showList($('list').hidden); };
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (!$('list').hidden) showList(false); else if (sel) back(); });
    $('view').addEventListener('pointerdown', function () { showList(false); });
    $('skip').onclick = function () { view.ended(); $('bubble').querySelector('h2').focus({ preventScroll: true }); wantFocus = true; };    // a skipped film counts as seen
    $('start').onclick = function () { choose(this.dataset.id, true); };
    $('tHome').onclick = function () { choose(null); }; $('tOpen').onclick = function () { setOpen(!open); };
    $('tNames').onclick = function () { names = !names; press('tNames', names); if (!names) tag(); label(); };
    $('tMove').onclick = function () { moving = !moving; press('tMove', moving); view.move(moving); };
    $('tIn').onclick = function () { view.zoom(0.7); }; $('tOut').onclick = function () { view.zoom(1.4); };
    var was = 0, sizeT = null;
    window.addEventListener('resize', function () { clearTimeout(sizeT); sizeT = setTimeout(function () { view.setFree(area()); view.resize(); if (sel) view.go(sel, 0); else view.home(0); }, 80); });
    (function loop(now) {
      requestAnimationFrame(loop);                                      // first, so that one failed picture does not stop the next
      var dt = was ? Math.max(0, Math.min(0.1, (now - was) / 1000)) : 0; was = now;   // the first time can lie before the start
      if (view.frame(now, dt)) { label(); advance(); follow(dt); guide(); mark(); $('skip').hidden = view.playing() < 0 || view.held; }
    })(performance.now());
    window.Cell = { view: view, choose: choose, state: function () { return { sel: sel, open: open, names: names, moving: moving }; } };
  }

  var h = location.hash.slice(1); if (h === ROUTE[0]) sel = h;
  window.addEventListener('hashchange', function () { var id = location.hash.slice(1); if (!WORDS[id]) id = null; if (id !== sel && (!id || (ROUTE.indexOf(id) >= 0 && may(id)))) choose(id); });
  fillList(); bubble();
  requestAnimationFrame(function () { setTimeout(function () { try { start(); } catch (e) { view = null; fail(); console.error(e); } }, 20); });
})();
