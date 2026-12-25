/* The cell in 3D: the page around the model. The speech bubble, the names on the model, the list, the tools and the address. */
(function () {
  'use strict';
  var WORDS = window.Words.WORDS, IDS = Object.keys(WORDS), view = null, sel = null, names = false, open = true, calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, moving = !calm;
  var MAIN = ['nucleus', 'mito', 'golgi', 'rer', 'ser', 'membrane', 'nucleolus', 'chromatin', 'lysosome', 'centrosome', 'peroxisome', 'lipid', 'endosome', 'vesicle', 'microtubule'];
  function $(id) { return document.getElementById(id); }
  function el(tag, text, cls, fn) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; if (fn) { e.type = 'button'; e.addEventListener('click', fn); } return e; }
  function fail() { $('load').hidden = true; $('fail').hidden = false; $('tools').hidden = true; showList(true); bubble(); }

  function showList(on) { $('list').hidden = !on; $('tList').setAttribute('aria-expanded', on ? 'true' : 'false'); }
  function fillList() {
    var c = el('div', '', 'chips'); IDS.forEach(function (id) { var b = el('button', WORDS[id].name, 'chip', function () { choose(id, true); }); b.dataset.id = id; c.appendChild(b); });
    $('list').appendChild(c); $('list').appendChild(el('p', window.Words.NOTE));
  }
  function choose(id, focus) {
    sel = WORDS[id] ? id : null; if (view) showList(false); bubble(); tag();
    [].forEach.call($('list').querySelectorAll('.chip'), function (b) { if (b.dataset.id === sel) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    try { history.replaceState(null, '', sel ? '#' + sel : location.pathname + location.search); } catch (e) { /* the address is only a convenience */ }
    if (!view) return;
    wantFocus = !!focus; view.pick(sel); if (sel && !open) setOpen(true);
    view.setFree(area()); if (sel) view.go(sel, calm ? 0 : 1500); else view.home(calm ? 0 : 1300);
  }

  /* ------------------------------------------------------------------ the speech bubble */
  var wantFocus = false, box = [0, 0], tail = null;
  function bubble() {
    var b = $('bubble'), w = WORDS[sel]; b.textContent = ''; b.hidden = true; if (!w) return;
    tail = el('i'); b.appendChild(tail); b.appendChild(el('h2', w.name)).tabIndex = -1; b.appendChild(el('p', w.text));
    var x = el('button', '×', '', function () { choose(null); $('view').focus({ preventScroll: true }); }); x.setAttribute('aria-label', 'Close'); b.appendChild(x);
    b.hidden = false; box = [b.offsetWidth, b.offsetHeight]; b.hidden = !!view;
    if (!view) b.style.transform = 'translate(' + (window.innerWidth - box[0]) / 2 + 'px,160px)';
  }
  function tall() { return window.innerWidth < 700; }
  /* It stands above the part on a phone and to the right of it on a wide screen, and follows the part when the cell turns. */
  function follow() {
    var b = $('bubble'), p, W = window.innerWidth, H = window.innerHeight, x, y, gap; if (!sel) return;
    if (view.busy()) { b.hidden = true; return; }
    p = view.screen(sel); if (!p) { b.hidden = true; return; }
    gap = Math.max(26, Math.min(p.r * (tall() ? 0.5 : 0.85), Math.min(W, H) * (tall() ? 0.24 : 0.38)));
    if (tall()) { x = p.x - box[0] / 2; y = p.y - gap - box[1]; } else { x = p.x + gap; y = p.y - gap * 0.2 - box[1] / 2; }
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
    view = new window.View($('view'), $('stage'), function (id, at) { id = named(at) || id; if (id) choose(id); else if (sel) choose(null); }, function (id, at) {
$('view').classList.toggle('hit', !!(id || (at && named(at))));
    });
    if (!view.ok) { view = null; return fail(); }
    $('load').hidden = true; view.setFree(area()); view.home(0); view.move(moving); press('tMove', moving);
    view.still = function () { moving = false; press('tMove', false); };
    if (calm) view.open(true, true); else if (sel) { view.open(true, true); } else { view.home(0, 1.25); setTimeout(function () { view.open(true); view.home(2400); }, 700); }
    if (sel) { view.pick(sel); view.go(sel, 0); }
    $('tList').onclick = function () { showList($('list').hidden); };
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (!$('list').hidden) showList(false); else if (sel) choose(null); });
    $('view').addEventListener('pointerdown', function () { showList(false); });
    $('tHome').onclick = function () { choose(null); }; $('tOpen').onclick = function () { setOpen(!open); };
    $('tNames').onclick = function () { names = !names; press('tNames', names); if (!names) tag(); label(); };
    $('tMove').onclick = function () { moving = !moving; press('tMove', moving); view.move(moving); };
    $('tIn').onclick = function () { view.zoom(0.7); }; $('tOut').onclick = function () { view.zoom(1.4); };
    var was = 0, sizeT = null;
    window.addEventListener('resize', function () { clearTimeout(sizeT); sizeT = setTimeout(function () { view.setFree(area()); view.resize(); if (sel) view.go(sel, 0); else view.home(0); }, 80); });
    (function loop(now) { var dt = was ? Math.min(0.1, (now - was) / 1000) : 0; was = now; if (view.frame(now, dt)) { label(); follow(); } requestAnimationFrame(loop); })(performance.now());
    window.Cell = { view: view, choose: choose, state: function () { return { sel: sel, open: open, names: names, moving: moving }; } };
  }

  var h = location.hash.slice(1); if (WORDS[h]) sel = h;
  window.addEventListener('hashchange', function () { var id = location.hash.slice(1); if ((WORDS[id] ? id : null) !== sel) choose(id); });
  fillList(); bubble();
  requestAnimationFrame(function () { setTimeout(function () { try { start(); } catch (e) { view = null; fail(); console.error(e); } }, 20); });
})();
