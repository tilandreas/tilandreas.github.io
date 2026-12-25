/* The cell in 3D: the page around the model. The card, the names on the model, the tools and the address. */
(function () {
  'use strict';
  var WORDS = window.Words.WORDS, IDS = Object.keys(WORDS), view = null, sel = null, names = true, open = true, calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, moving = !calm;
  var MAIN = ['nucleus', 'mito', 'golgi', 'rer', 'ser', 'membrane', 'nucleolus', 'chromatin', 'lysosome', 'centrosome', 'peroxisome', 'lipid', 'endosome', 'vesicle', 'microtubule'];
  function $(id) { return document.getElementById(id); }
  function el(tag, text, cls, fn) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; if (fn) { e.type = 'button'; e.addEventListener('click', fn); } return e; }
  function fail() { $('load').hidden = true; $('fail').hidden = false; $('tools').hidden = true; }

  function chips(box, ids) { var c = el('div', '', 'chips'); ids.forEach(function (id) { c.appendChild(el('button', WORDS[id].name, 'chip', function () { choose(id, true); })); }); box.appendChild(c); }
  function card() {
    var c = $('card'), w = WORDS[sel], groups = {}, p, n, i, d; c.textContent = ''; c.scrollTop = 0;
    if (w) {
      c.appendChild(el('h2', w.name)).tabIndex = -1; c.appendChild(el('p', w.text));
      [['In the model: ', w.see], ['Good to know: ', w.know]].forEach(function (x) { if (!x[1]) return; p = el('p', '', 'see'); p.appendChild(el('b', x[0])); p.appendChild(document.createTextNode(x[1])); c.appendChild(p); });
      n = el('div', '', 'nav'); i = IDS.indexOf(sel);
      n.appendChild(el('button', 'All parts', 'btn', function () { choose(null, true); }));
      n.appendChild(el('button', 'Next: ' + WORDS[IDS[(i + 1) % IDS.length]].name, 'btn main', function () { choose(IDS[(i + 1) % IDS.length], true); })); c.appendChild(n);
      return;
    }
    c.appendChild(el('h2', 'An animal cell')).tabIndex = -1;
    c.appendChild(el('p', 'Turn the cell, zoom in, and tap a part to see what it does. You can also start from this list.'));
    IDS.forEach(function (id) { (groups[WORDS[id].group] = groups[WORDS[id].group] || []).push(id); });
    Object.keys(groups).forEach(function (g) { c.appendChild(el('h3', g)); chips(c, groups[g]); });
    d = el('details'); d.appendChild(el('summary', 'About this model')); window.Words.NOTE.forEach(function (t) { d.appendChild(el('p', t)); }); c.appendChild(d);
  }
  function choose(id, focus) {
    sel = WORDS[id] ? id : null; card(); tag();
    if (focus) $('card').querySelector('h2').focus({ preventScroll: true });
    try { history.replaceState(null, '', sel ? '#' + sel : location.pathname + location.search); } catch (e) { /* the address is only a convenience */ }
    if (!view) return;
    view.pick(sel); if (sel && !open) setOpen(true);
    if (sel) view.go(sel, calm ? 0 : 1500); else view.home(calm ? 0 : 1300);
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
  /* the part of the window that the card and the tools leave free */
  function area() {
    var W = window.innerWidth, H = window.innerHeight, c = $('card').getBoundingClientRect(), t = $('tools').getBoundingClientRect();
    return c.left > 40 ? { x: 0, y: 44, w: c.left, h: H - 44 } : { x: 0, y: 40, w: W, h: t.top - 40 };
  }

  function start() {
    if (!window.THREE) return fail();
    view = new window.View($('view'), $('stage'), function (id, at) { id = named(at) || id; if (id) choose(id); else if (sel) choose(null); }, function (id, at) {
      var t = $('tip'), n = at && named(at); $('view').classList.toggle('hit', !!(id || n)); t.hidden = !id || !!n; if (id) { t.textContent = WORDS[id].name; t.style.transform = 'translate(' + (at.x + 14) + 'px,' + (at.y + 16) + 'px)'; }
    });
    if (!view.ok) { view = null; return fail(); }
    $('load').hidden = true; view.setFree(area()); view.home(0); view.move(moving); press('tMove', moving);
    view.still = function () { moving = false; press('tMove', false); };
    if (calm) view.open(true, true); else if (sel) { view.open(true, true); } else { view.home(0, 1.25); setTimeout(function () { view.open(true); view.home(2400); }, 700); }
    if (sel) { view.pick(sel); view.go(sel, 0); }
    $('tHome').onclick = function () { choose(null); }; $('tOpen').onclick = function () { setOpen(!open); };
    $('tNames').onclick = function () { names = !names; press('tNames', names); if (!names) tag(); label(); };
    $('tMove').onclick = function () { moving = !moving; press('tMove', moving); view.move(moving); };
    $('tIn').onclick = function () { view.zoom(0.7); }; $('tOut').onclick = function () { view.zoom(1.4); };
    var was = 0, sizeT = null;
    window.addEventListener('resize', function () { clearTimeout(sizeT); sizeT = setTimeout(function () { view.setFree(area()); view.resize(); if (sel) view.go(sel, 0); else view.home(0); }, 80); });
    (function loop(now) { var dt = was ? Math.min(0.1, (now - was) / 1000) : 0; was = now; if (view.frame(now, dt)) label(); requestAnimationFrame(loop); })(performance.now());
    window.Cell = { view: view, choose: choose, state: function () { return { sel: sel, open: open, names: names, moving: moving }; } };
  }

  var h = location.hash.slice(1); if (WORDS[h]) sel = h;
  window.addEventListener('hashchange', function () { var id = location.hash.slice(1); if ((WORDS[id] ? id : null) !== sel) choose(id); });
  card();
  requestAnimationFrame(function () { setTimeout(function () { try { start(); } catch (e) { view = null; fail(); console.error(e); } }, 20); });
})();
