/* The page around the floor plan: drawing, walking, talking, the station list. */
(function () {
  'use strict';
  var data = JSON.parse(document.getElementById('data').textContent);
  var floor = LabFloor.build(data), DIRS = LabFloor.DIRS, T = 16, STEP = 140;
  var $ = function (id) { return document.getElementById(id); };
  var calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var canvas = $('view'), pen = null;
  try { pen = canvas.getContext('2d'); } catch (e) { pen = null; }

  // Every visit and every reload starts fresh. Only the way to a station's own page and back keeps the coat and the ticks.
  var KEY = 'lab-world-trip', saved = { coat: false, done: [] };
  try {
    var trip = JSON.parse(sessionStorage.getItem(KEY)), entry = performance.getEntriesByType('navigation')[0];
    sessionStorage.removeItem(KEY);
    if (trip && entry && entry.type === 'back_forward') saved = { coat: !!trip.coat, done: trip.done };
    localStorage.removeItem('lab-world-1');   // what an earlier version of this page kept
  } catch (e) { /* works without storage */ }
  function keepForTheWayBack() { try { sessionStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* works without storage */ } }

  var me = { x: floor.start[0], y: floor.start[1], dir: 'up', move: null, path: [], then: null, foot: 0 };
  var held = [];      // directions held down, the latest last
  var talk = null;    // the open text: { who, text, page, link, last }

  /* ---------- drawing ---------- */
  var sheet = {}, view = { w: 0, h: 0, scale: 2, x: 0, y: 0 };
  function paint() {   // turn the art, which is text, into small canvases
    for (var name in data.sprites) {
      var rows = data.sprites[name], c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = rows[0].length; c.height = rows.length;
      for (var y = 0; y < rows.length; y++) for (var x = 0; x < rows[y].length; x++) {
        var ch = rows[y][x];
        if (ch !== '.') { g.fillStyle = data.palette[ch]; g.fillRect(x, y, 1, 1); }
      }
      sheet[name] = c;
    }
  }
  function spriteAt(o) { var s = sheet[o.kind.sprite]; return { s: s, x: o.x * T + Math.floor((o.w * T - s.width) / 2), y: (o.y + o.h) * T - s.height }; }
  function where() {   // the student's place in pixels, between two squares while walking
    var x = me.x * T, y = me.y * T;
    if (me.move && !calmQuery.matches) { x -= DIRS[me.dir][0] * T * (1 - me.move.done); y -= DIRS[me.dir][1] * T * (1 - me.move.done); }
    return { x: Math.round(x), y: Math.round(y) };
  }
  function clamp(v, size, all) { return all <= size ? Math.floor((all - size) / 2) : Math.max(0, Math.min(all - size, v)); }
  function draw() {
    if (!pen || !view.w) return;
    var p = where(), vx = clamp(p.x + T / 2 - Math.floor(view.w / 2), view.w, floor.w * T), vy = clamp(p.y + T / 2 - Math.floor(view.h / 2), view.h, floor.h * T);
    view.x = vx; view.y = vy;
    pen.fillStyle = data.palette.n; pen.fillRect(0, 0, view.w, view.h);
    for (var y = Math.floor(vy / T); y <= Math.floor((vy + view.h) / T); y++) for (var x = Math.floor(vx / T); x <= Math.floor((vx + view.w) / T); x++) {
      var c = floor.cell(x, y);
      if (!c || c.ch === ' ') continue;
      var below = floor.cell(x, y + 1);
      pen.drawImage(sheet[c.ch !== '#' ? c.floor : below && below.ch !== '#' && below.ch !== ' ' ? 'wall-face' : 'wall-top'], x * T - vx, y * T - vy);
    }
    // furniture and people from back to front
    var things = [];
    floor.objects.forEach(function (o) {
      if (o.kind.tile) return o.cells.forEach(function (q) { var s = sheet[o.kind.sprite]; things.push({ base: q[1], s: s, x: q[0] * T, y: (q[1] + 1) * T - s.height }); });
      if (o.kind.role === 'coat' && saved.coat) { var e = sheet['coat-rack-empty'], a = spriteAt(o); return things.push({ base: o.y, s: e, x: a.x, y: a.y }); }
      var t = spriteAt(o); things.push({ base: o.y + o.h - 1, s: t.s, x: t.x, y: t.y });
      if (o.kind.station) things.push({ base: 999, s: sheet.marker, x: Math.round((o.x + o.w / 2) * T - 4), y: t.y - 11 });
    });
    var frame = me.move && me.move.done < 0.75 && !calmQuery.matches ? 1 + me.foot : 0, s = sheet[(saved.coat ? 'coated-' : 'student-') + me.dir + '-' + frame];
    things.push({ base: p.y / T + 0.01, s: s, x: p.x, y: p.y + T - s.height - 1 });
    things.sort(function (a, b) { return a.base - b.base; });
    things.forEach(function (t) { pen.drawImage(t.s, t.x - vx, t.y - vy); });
  }
  function fit() {
    var room = $('world').clientWidth;
    if (!pen || !room) return;
    view.scale = room >= 640 ? 3 : 2;
    var tall = Math.max(8 * T, Math.min(13 * T, Math.floor(window.innerHeight * (room >= 640 ? 0.68 : 0.36) / view.scale)));
    view.w = Math.floor(room / view.scale); view.h = tall;
    canvas.width = view.w; canvas.height = view.h;
    canvas.style.width = view.w * view.scale + 'px'; canvas.style.height = view.h * view.scale + 'px';
    draw();
  }

  /* ---------- what is in front of the student ---------- */
  function ahead() {
    var c = floor.cell(me.x + DIRS[me.dir][0], me.y + DIRS[me.dir][1]);
    if (c && floor.talks(c.obj)) return c.obj;
    for (var d in DIRS) { c = floor.cell(me.x + DIRS[d][0], me.y + DIRS[d][1]); if (c && floor.talks(c.obj)) return c.obj; }
    return null;
  }
  function nameOf(o) { return o.kind.name; }
  function put(el, text) { if (el.textContent !== text) el.textContent = text; }
  function status() {
    if (me.move && (me.path.length || held.length)) return;   // only say where you are once you stop
    var o = ahead();
    put($('room'), floor.roomName(me.x, me.y));
    put($('front'), o ? 'Next to you: ' + nameOf(o) : '');
  }

  /* ---------- walking ---------- */
  var ticking = false, last = 0;
  function start(dir) {   // one step; false when something is in the way
    me.dir = dir;
    var x = me.x + DIRS[dir][0], y = me.y + DIRS[dir][1];
    if (!floor.walkable(x, y)) return false;
    if (!saved.coat && x === floor.coatDoor[0] && y === floor.coatDoor[1]) {
      stop();
      open({ who: 'The guide', text: ['Wait, coat and gloves first! They hang right next to this door. The coat keeps spills off your clothes. The gloves protect your hands from your samples, and your samples from your hands.'] });
      return false;
    }
    me.x = x; me.y = y; me.foot = 1 - me.foot; me.move = { done: 0 };
    return true;
  }
  function stop() { me.path = []; me.then = null; held = []; marks(); }
  function next() {   // called when the student stands on a square
    if (me.path.length) { if (start(me.path.shift())) return; }
    else if (me.then) { var f = me.then; me.then = null; f(); }
    else if (held.length) start(held[held.length - 1]);
  }
  function tick(now) {
    var dt = Math.min(now - last, 60); last = now;
    if (me.move) {
      me.move.done += dt / STEP;
      if (me.move.done >= 1) { me.move = null; next(); }
    }
    draw(); status();
    if (me.move) requestAnimationFrame(tick); else ticking = false;
  }
  function go() {   // the first step is taken at once, so that a very short press counts too
    if (ticking) return;
    next(); ticking = true; last = performance.now(); requestAnimationFrame(tick);
  }
  function press(dir) { close(true); me.path = []; me.then = null; if (held.indexOf(dir) < 0) held.push(dir); marks(); go(); }
  function release(dir) { held = held.filter(function (d) { return d !== dir; }); marks(); }
  function marks() { Array.prototype.forEach.call(document.querySelectorAll('.cross button'), function (b) { b.classList.toggle('on', held.indexOf(b.dataset.d) >= 0); }); }
  function walkTo(path, then) { close(true); held = []; me.path = path; me.then = then || null; go(); }

  function objectUnder(px, py) {   // the front-most thing whose picture covers this point, otherwise the one on this square
    var hit = null;
    floor.objects.forEach(function (o) {
      if (o.kind.tile) return;
      var t = spriteAt(o);
      if (px >= t.x && px < t.x + t.s.width && py >= t.y && py < t.y + t.s.height && (!hit || o.y > hit.y)) hit = o;
    });
    var c = floor.cell(Math.floor(px / T), Math.floor(py / T));
    return hit || (c && c.obj);
  }
  function tapped(e) {
    var r = canvas.getBoundingClientRect(), px = view.x + (e.clientX - r.left) / view.scale, py = view.y + (e.clientY - r.top) / view.scale;
    var tx = Math.floor(px / T), ty = Math.floor(py / T), c = floor.cell(tx, ty);
    var o = c && !c.solid ? null : objectUnder(px, py);
    if (o && floor.talks(o)) { var p = floor.pathTo(me.x, me.y, o); if (p) return walkTo(p, function () { me.dir = floor.facing(me.x, me.y, o); talkTo(o); }); }
    if (c && !c.solid) { var q = floor.path(me.x, me.y, function (x, y) { return x === tx && y === ty; }); if (q) walkTo(q); }
  }

  /* ---------- talking ---------- */
  function station(id) { return data.stations.filter(function (s) { return s.id === id; })[0]; }
  function el(tag, props, kids) { var e = document.createElement(tag); for (var k in props) if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); (kids || []).forEach(function (c) { e.append(c); }); return e; }
  function open(t, quiet) {
    talk = t; t.page = 0; show(quiet);
    if (!quiet) { var r = $('talk').getBoundingClientRect(); if (r.bottom > window.innerHeight || r.top < 0) $('talk').scrollIntoView({ block: 'nearest', behavior: calmQuery.matches ? 'auto' : 'smooth' }); }
  }
  function show(quiet) {
    var t = talk, end = t.page === t.text.length - 1, moves = $('moves');
    document.body.classList.add('talking'); $('talk').hidden = false;
    $('who').textContent = t.who; $('says').textContent = t.text[t.page];
    moves.textContent = '';
    if (!end) moves.append(el('button', { type: 'button', className: 'btn primary', textContent: 'Next', onclick: function () { t.page++; show(); } }));
    if (end && t.link) moves.append(el('a', { className: 'btn primary', href: t.link.href, textContent: t.link.label, onclick: keepForTheWayBack }));
    moves.append(el('button', { type: 'button', className: 'btn' + (end && !t.link ? ' primary' : ''), textContent: 'Close', onclick: function () { close(); } }));
    if (t.page) moves.append(el('button', { type: 'button', className: 'btn', textContent: 'Back', onclick: function () { t.page--; show(); } }));
    if (t.text.length > 1) moves.append(el('span', { className: 'small', textContent: (t.page + 1) + ' of ' + t.text.length }));
    if (!quiet) moves.firstChild.focus({ preventScroll: true });
    if (end && t.last) { var f = t.last; t.last = null; f(); }
  }
  function close(walking) {
    if (!talk) return;
    var from = talk.from, inside = $('talk').contains(document.activeElement);
    talk = null; $('talk').hidden = true; document.body.classList.remove('talking');
    if (walking !== true && from) from.focus();
    else if (inside && pen) $('world').focus({ preventScroll: true });
  }
  function openStation(id, from) {
    var s = station(id);
    open({ who: s.name, text: s.text, link: s.link, from: from, last: function () { if (s.ready && saved.done.indexOf(id) < 0) { saved.done.push(id); list(); } } });
  }
  var roles = {
    guide: function () { open({ who: 'The guide', text: guideText() }); },
    coat: function () {
      if (saved.coat) return open({ who: 'Lab coat and gloves', text: ['You are wearing yours. Take the gloves off before you touch a door handle, a phone or your notebook, so nothing from the bench ends up there.'] });
      saved.coat = true; draw();
      open({ who: 'Lab coat and gloves', text: ['You put on the lab coat and the gloves. The door to the lab is right beside you.'] });
    },
    notebook: function () {
      var done = data.stations.filter(function (s) { return saved.done.indexOf(s.id) >= 0; }).map(function (s) { return s.name; });
      open({ who: 'Your notebook', text: ['One protein, from gene to structure. Clone the gene, let cells make the protein, purify it, check it on a gel, and freeze it on a grid.', done.length ? 'Finished so far: ' + done.join(', ') + '.' : 'No station finished yet. Purification, in the cold room, is open.'] });
    }
  };
  function guideText() {
    var how = window.matchMedia('(pointer: coarse)').matches ? 'Tap where you want to go, or use the arrows. To look at something, tap it, or stand next to it and press Look.' : 'Walk with the arrow keys, or click where you want to go. To look at something, click it, or stand next to it and press Enter.';
    var hello = ['Welcome to the lab! ' + how];
    if (!saved.coat) hello.push('Before you go in: put on a lab coat and gloves. They hang next to the door at the top of this room.');
    hello.push('A gold diamond marks a station. The first one that is open is purification, in the cold room: through the mol-bio room, across the corridor, on the right.');
    return hello;
  }
  function talkTo(o) {
    draw();
    if (o.kind.station) openStation(o.kind.station);
    else if (o.kind.role) roles[o.kind.role]();
    else open({ who: nameOf(o), text: o.kind.text });
  }
  function act() {
    if (me.move) return;
    var o = ahead();
    if (o) { me.dir = floor.facing(me.x, me.y, o); talkTo(o); }
    else put($('front'), 'Nothing to look at here. Walk up to a bench.');
  }

  /* ---------- the station list ---------- */
  function list() {
    var ul = $('list'); ul.textContent = '';
    data.stations.forEach(function (s) {
      var done = saved.done.indexOf(s.id) >= 0;
      var b = el('button', { type: 'button', 'data-s': s.id }, [el('b', { textContent: s.name }), el('small', { textContent: s.short }), el('i', { className: s.ready ? 'ready' : '', textContent: s.ready ? (done ? 'Done ✓' : 'Open') : 'Coming' })]);
      b.onclick = function () { stop(); openStation(s.id, { focus: function () { ul.querySelector('[data-s="' + s.id + '"]').focus(); } }); };
      ul.append(el('li', {}, [b]));
    });
  }

  /* ---------- input ---------- */
  var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
  function inWorld() {   // keys belong to the world when the focus is on it, on the open text, or nowhere
    var a = document.activeElement;
    if (a && a !== document.body) return $('world').contains(a) || $('talk').contains(a) || $('pad').contains(a);
    var r = $('world').getBoundingClientRect();
    return r.bottom > 80 && r.top < window.innerHeight - 80;
  }
  function listen() {
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && talk) { e.preventDefault(); return close(); }
      if (!pen || !inWorld()) return;
      var dir = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key], onButton = /^(BUTTON|A)$/.test(document.activeElement.tagName);
      if (dir) { e.preventDefault(); if (!e.repeat) press(dir); }
      else if (e.key === 'Enter' || e.key === ' ') {
        if (onButton) { if (e.repeat) e.preventDefault(); return; }
        e.preventDefault(); if (!e.repeat) act();
      }
    });
    window.addEventListener('keyup', function (e) { var dir = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (dir) release(dir); });
    window.addEventListener('blur', function () { held = []; marks(); });
    if (!pen) return;
    canvas.addEventListener('click', tapped);
    Array.prototype.forEach.call(document.querySelectorAll('.cross button'), function (b) {
      var d = b.dataset.d;
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ } press(d); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { b.addEventListener(n, function () { release(d); }); });
      b.addEventListener('click', function (e) { if (e.detail === 0) { press(d); release(d); } });   // from a keyboard or a screen reader
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
    $('act').addEventListener('click', act);
    window.addEventListener('resize', fit);
    if (calmQuery.addEventListener) calmQuery.addEventListener('change', draw);
  }
  $('forget').onclick = function () { saved = { coat: false, done: [] }; stop(); me.x = floor.start[0]; me.y = floor.start[1]; me.dir = 'up'; me.move = null; list(); draw(); status(); open({ who: 'The guide', text: guideText() }); };

  list(); listen();
  if (pen) { paint(); fit(); status(); open({ who: 'The guide', text: guideText() }, true); }
  else { $('frame').hidden = true; $('pad').hidden = true; $('keys').hidden = true; $('noworld').hidden = false; }

  window.LabWorld = { floor: floor, me: me, view: view, saved: function () { return saved; }, talk: function () { return talk; }, busy: function () { return ticking; } };   // for the tests
})();
