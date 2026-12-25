/* The page around the lab: drawing the map, walking, talking, the station list. The same lab in 3D is drawn by pov.js. */
(function () {
  'use strict';
  var data = JSON.parse(document.getElementById('data').textContent);
  var floor = LabFloor.build(data), DIRS = LabFloor.DIRS, T = 16, STEP = 140;
  var $ = function (id) { return document.getElementById(id); };
  var calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var canvas = $('view'), pen = null;
  try { pen = canvas.getContext('2d'); } catch (e) { pen = null; }

  // Every visit and every reload starts fresh. Only the way to a station's own page and back keeps the coat and the ticks.
  var KEY = 'lab-world-trip', saved = { coat: false, done: [], who: 'goggles' };
  try {
    var trip = JSON.parse(sessionStorage.getItem(KEY)), entry = performance.getEntriesByType('navigation')[0];
    sessionStorage.removeItem(KEY);
    if (trip && entry && entry.type === 'back_forward') saved = { coat: !!trip.coat, done: trip.done, who: trip.who };
    localStorage.removeItem('lab-world-1');   // what an earlier version of this page kept
  } catch (e) { /* works without storage */ }
  function keepForTheWayBack() { try { sessionStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* works without storage */ } }

  var me = { x: floor.start[0], y: floor.start[1], dir: 'up', move: null, path: [], then: null, foot: 0 };
  var held = [];      // directions held down, the latest last
  var talk = null;    // the open text: { who, text, page, link, last }

  /* ---------- the two views: "pov", in 3D through the student's eyes, and "map", from above ---------- */
  var pov = null, mode = 'map';
  function in3d() { return mode === 'pov'; }
  function buildPov() {
    if (!pov && pen && window.LabPov && LabPov.can()) {
      pov = LabPov.make({
        canvas: $('pov'), mini: $('mini'), data: data, floor: floor, DIRS: DIRS, guide: guide,
        calm: function () { return calmQuery.matches; }, coat: function () { return saved.coat; }, blocked: refuse,
        moved: function () { var at = pov.at(); me.x = at[0]; me.y = at[1]; me.dir = pov.direction(); status(); },
        lost: function () { view3d(false); $('flip').hidden = true; }
      });
    }
    return pov;
  }
  function view3d(yes) {   // where the student stands and looks is the same in both
    yes = !!(yes && buildPov());
    stop(); if (me.move) me.move = null;
    mode = yes ? 'pov' : 'map';
    document.body.classList.toggle('pov', yes);
    canvas.hidden = yes; $('pov').hidden = !yes; $('mini').hidden = !yes; $('prompt').hidden = true;
    $('flip').textContent = yes ? 'Map view' : '3D view';
    $('world').setAttribute('aria-label', (yes ? 'The lab in 3D. The up and down arrow keys walk, left and right turn' : 'The lab, seen from above. Arrow keys walk') + ', Enter looks at what is in front of you. Every station is also in the list Go to a station.');
    $('keys').textContent = yes ? $('keys').dataset.pov : $('keys').dataset.map;
    var says = yes ? { up: 'Walk forward', left: 'Turn left', right: 'Turn right', down: 'Walk back' } : { up: 'Walk up', left: 'Walk left', right: 'Walk right', down: 'Walk down' };
    Array.prototype.forEach.call(document.querySelectorAll('.cross button'), function (b) { b.setAttribute('aria-label', says[b.dataset.d]); });
    if (pov) { pov.show(yes); if (yes) pov.place(me.x, me.y, me.dir); }
    fit(); status();
  }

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
  function person(who, coat, dir, frame) { return 'student-' + who + (coat ? '-coat-' : '-plain-') + dir + '-' + frame; }
  var guide = { dir: 'down', smile: 0 };   // the robot turns to the student and smiles while it talks
  function spriteAt(o) { var s = sheet[o.kind.role === 'guide' ? 'guide-' + guide.dir + '-' + guide.smile : o.kind.sprite]; return { s: s, x: o.x * T + Math.floor((o.w * T - s.width) / 2), y: (o.y + o.h) * T - s.height }; }
  function where() {   // the student's place in pixels, between two squares while walking
    var x = me.x * T, y = me.y * T;
    if (me.move && !calmQuery.matches) { x -= DIRS[me.dir][0] * T * (1 - me.move.done); y -= DIRS[me.dir][1] * T * (1 - me.move.done); }
    return { x: Math.round(x), y: Math.round(y) };
  }
  function clamp(v, size, all) { return all <= size ? Math.floor((all - size) / 2) : Math.max(0, Math.min(all - size, v)); }
  function draw() {
    if (in3d()) return pov.wake();
    if (!pen || !view.w) return;
    var p = where(), vx = clamp(p.x + T / 2 - Math.floor(view.w / 2), view.w, floor.w * T), vy = clamp(p.y + T / 2 - Math.floor(view.h / 2), view.h, floor.h * T);
    view.x = vx; view.y = vy;
    render(pen, vx, vy, view.w, view.h, p);
  }
  function render(pen, vx, vy, w, h, p) {   // the part of the floor from (vx, vy); the student stands on p, if given
    pen.fillStyle = data.palette.A; pen.fillRect(0, 0, w, h);
    var x0 = Math.floor(vx / T), x1 = Math.floor((vx + w) / T), y0 = Math.floor(vy / T), y1 = Math.floor((vy + h) / T), x, y, c;
    function open(x, y) { var c = floor.cell(x, y); return !!c && c.ch !== '#' && c.ch !== ' '; }
    function put(name, x, y) { pen.drawImage(sheet[name], x * T - vx, y * T - vy); }
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) if (open(x, y)) { c = floor.cell(x, y); put(c.ch === '+' && floor.cell(x, y + 1).ch === '+' ? 'floor-corridor' : c.floor, x, y); }
    // soft shadows to the lower right, before the walls so that they stay on the floor
    pen.fillStyle = 'rgba(58, 67, 88, 0.2)';
    floor.objects.forEach(function (o) { if (!o.kind.tile && o.kind.role !== 'guide') { var wide = Math.min(o.w * T, spriteAt(o).s.width); pen.fillRect(Math.round((o.x + o.w / 2) * T - wide / 2) + 5 - vx, (o.y + o.h) * T - 11 - vy, wide, 16); } });
    [p].concat(floor.objects.filter(function (o) { return o.kind.role === 'guide'; }).map(function (o) { return { x: o.x * T, y: o.y * T }; })).forEach(function (q) { if (q) pen.fillRect(q.x + 2 - vx, q.y + T - 4 - vy, 13, 4); });
    // walls: a face where a room lies below, one or two squares high, and a frame along every side that is open
    function wall(x, y) { var c = floor.cell(x, y); return !!c && c.ch === '#'; }
    function inside(x, y) { return open(x, y) && floor.cell(x, y).ch !== '+'; }
    function between(x, y) { return inside(x - 1, y) || inside(x + 1, y); }   // a wall that runs up between two rooms
    function face(x, y) { return !wall(x, y) ? '' : open(x, y + 1) ? (wall(x, y - 1) && !between(x, y - 1) ? 'wall-face-low' : 'wall-face') : wall(x, y + 1) && open(x, y + 2) && !between(x, y) ? 'wall-face-top' : ''; }
    function side(x, y) { return open(x, y) || !!face(x, y); }
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      if (!wall(x, y)) continue;
      var f = face(x, y), n = open(x, y - 1);
      put(f || 'wall-top', x, y);
      if (n) put('wall-edge-n', x, y);
      if (f) { if (open(x + 1, y)) put('wall-edge-e', x, y); if (open(x - 1, y)) put('wall-edge-w', x, y); continue; }
      // the frame turns the corner where the wall face next to it begins
      if (side(x + 1, y)) put(!open(x + 1, y) && !side(x + 1, y - 1) ? 'wall-edge-se' : 'wall-edge-e', x, y); else if (!n && open(x + 1, y - 1)) put('wall-edge-ne', x, y);
      if (side(x - 1, y)) put(!open(x - 1, y) && !side(x - 1, y - 1) ? 'wall-edge-sw' : 'wall-edge-w', x, y); else if (!n && open(x - 1, y - 1)) put('wall-edge-nw', x, y);
    }
    // furniture and people from back to front
    var things = [];
    floor.objects.forEach(function (o) {
      if (o.kind.tile) return o.cells.forEach(function (q) { var s = sheet[o.kind.sprite]; things.push({ base: q[1], s: s, x: q[0] * T, y: (q[1] + 1) * T - s.height }); });
      if (o.kind.role === 'coat' && saved.coat) { var e = sheet['coat-rack-empty'], a = spriteAt(o); return things.push({ base: o.y, s: e, x: a.x, y: a.y }); }
      var t = spriteAt(o); things.push({ base: o.y + o.h - 1, s: t.s, x: t.x, y: t.y });
      if (o.kind.station) things.push({ base: 999, s: sheet.marker, x: Math.round((o.x + o.w / 2) * T - 5), y: t.y - 13 });
    });
    if (p) {
      var frame = me.move && me.move.done < 0.75 && !calmQuery.matches ? 1 + me.foot : 0, s = sheet[person(saved.who, saved.coat, me.dir, frame)];
      things.push({ base: p.y / T + 0.01, s: s, x: p.x + (T - s.width) / 2, y: p.y + T - s.height + 1 });
    }
    things.sort(function (a, b) { return a.base - b.base; });
    things.forEach(function (t) { pen.drawImage(t.s, t.x - vx, t.y - vy); });
  }
  function fit() {
    var room = $('world').clientWidth;
    if (!pen || !room) return;
    if (in3d()) return pov.size(room, Math.round(Math.max(240, Math.min(window.innerHeight * (room >= 640 ? 0.72 : 0.42), room * (room >= 640 ? 0.64 : 0.86)))));
    view.scale = room >= 640 ? 3 : 2;
    var tall = Math.max(8 * T, Math.min(13 * T, Math.floor(window.innerHeight * (room >= 640 ? 0.68 : 0.36) / view.scale)));
    view.w = Math.floor(room / view.scale); view.h = tall;
    canvas.width = view.w; canvas.height = view.h;
    canvas.style.width = view.w * view.scale + 'px'; canvas.style.height = view.h * view.scale + 'px';
    draw();
  }

  /* ---------- what is in front of the student ---------- */
  function ahead() {
    if (in3d()) return pov.ahead();
    var c = floor.cell(me.x + DIRS[me.dir][0], me.y + DIRS[me.dir][1]);
    if (c && floor.talks(c.obj)) return c.obj;
    for (var d in DIRS) { c = floor.cell(me.x + DIRS[d][0], me.y + DIRS[d][1]); if (c && floor.talks(c.obj)) return c.obj; }
    return null;
  }
  function nameOf(o) { return o.kind.name; }
  function put(el, text) { if (el.textContent !== text) el.textContent = text; }
  function status() {
    if (in3d()) {   // the label in the picture follows at once; the line that is read aloud waits until the student stops
      var near = talk ? null : ahead(), words = near ? nameOf(near) : '';
      put($('prompt'), words); $('prompt').hidden = !words;
      clearTimeout(status.later); if (pov.busy()) { status.later = setTimeout(status, 200); return; }
    }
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
      refuse();
      return false;
    }
    me.x = x; me.y = y; me.foot = 1 - me.foot; me.move = { done: 0 };
    return true;
  }
  function refuse() { stop(); open({ who: 'The guide', text: [data.talks.doorRefused] }); }   // at the door without a coat
  function stop() { me.path = []; me.then = null; held = []; if (pov) pov.stop(); marks(); }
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
  function press(dir) { close(true); me.path = []; me.then = null; if (held.indexOf(dir) < 0) held.push(dir); marks(); if (in3d()) pov.hold(held); else go(); }
  function release(dir) { held = held.filter(function (d) { return d !== dir; }); marks(); if (in3d()) pov.hold(held); }
  function marks() { Array.prototype.forEach.call(document.querySelectorAll('.cross button'), function (b) { b.classList.toggle('on', held.indexOf(b.dataset.d) >= 0); }); }
  function walkTo(path, then) {
    close(true); held = []; marks();
    if (in3d()) return pov.walk(path, function () { status(); if (then) then(); });
    me.path = path; me.then = then || null; go();
  }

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
    if (in3d()) {
      var b = $('pov').getBoundingClientRect(), hit = pov.pick((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
      if (hit) goTo(hit.x, hit.y, hit.o);
      return;
    }
    var r = canvas.getBoundingClientRect(), px = view.x + (e.clientX - r.left) / view.scale, py = view.y + (e.clientY - r.top) / view.scale;
    var tx = Math.floor(px / T), ty = Math.floor(py / T), c = floor.cell(tx, ty);
    var o = c && !c.solid ? null : objectUnder(px, py);
    goTo(tx, ty, o);
  }
  function goTo(tx, ty, o) {   // walk up to a thing and look at it, or walk to a free square
    var c = floor.cell(tx, ty);
    if (o && floor.talks(o)) { var p = floor.pathTo(me.x, me.y, o); if (p) return walkTo(p, function () { lookAt(o); }); }
    if (c && !c.solid) { var q = floor.path(me.x, me.y, function (x, y) { return x === tx && y === ty; }); if (q) walkTo(q); }
  }

  function lookAt(o) {
    me.dir = floor.facing(me.x, me.y, o) || me.dir;
    if (in3d()) pov.face(o, function () { talkTo(o); }); else talkTo(o);
  }

  /* ---------- talking ---------- */
  function station(id) { return data.stations.filter(function (s) { return s.id === id; })[0]; }
  function el(tag, props, kids) { var e = document.createElement(tag); for (var k in props) if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); (kids || []).forEach(function (c) { e.append(c); }); return e; }
  function open(t, quiet) {
    talk = t; t.page = 0; guide.smile = t.who === 'The guide' ? 1 : 0; show(quiet); draw(); $('prompt').hidden = true;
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
    talk = null; guide.dir = 'down'; guide.smile = 0; draw(); $('talk').hidden = true; document.body.classList.remove('talking'); status();
    if (walking !== true && from) from.focus();
    else if (inside && pen) $('world').focus({ preventScroll: true });
  }
  /* ---------- a station with a scene of its own ---------- */
  var scene = null;
  function benchFor(s) { return s.scene && window.LabBench && data[s.scene] ? { cloning: window.LabCloning, expression: window.LabExpression }[s.scene] : null; }
  function enterScene(s, from, station) {
    stop(); close(true);
    document.body.classList.add('scene');
    $('world').hidden = true; $('state').hidden = true; $('listcard').hidden = true;
    $('arena').hidden = !pen; $('battle').hidden = false;
    scene = { id: s.id, from: from };
    scene.go = LabBench.open({
      station: station, data: data[s.scene], look: data.look, panel: $('battle'), arena: $('arena'), sheet: sheet,
      calm: function () { return calmQuery.matches; },
      person: function () { return person(saved.who, saved.coat, 'up', 0); },
      onWin: function () { if (saved.done.indexOf(s.id) < 0) { saved.done.push(s.id); list(); } },
      onLeave: leaveScene
    });
    $('battle').scrollIntoView({ block: 'nearest', behavior: calmQuery.matches ? 'auto' : 'smooth' });
  }
  function leaveScene(text) {
    if (!scene) return;
    var was = scene; scene.go.close(); scene = null;
    document.body.classList.remove('scene');
    $('world').hidden = false; $('state').hidden = false; $('listcard').hidden = false;
    $('arena').hidden = true; $('battle').hidden = true; $('battle').textContent = '';
    fit(); status();
    // the bench was long, so the page is scrolled past the lab: bring it back before saying anything
    if (pen) $('frame').scrollIntoView({ block: 'start', behavior: calmQuery.matches ? 'auto' : 'smooth' });
    if (text && text.length) open({ who: station(was.id).name, text: text, from: was.from }, true);
    if (was.from) was.from.focus(); else if (pen) $('world').focus({ preventScroll: true });
  }

  function openStation(id, from) {
    var s = station(id), bench = benchFor(s);
    if (bench) return enterScene(s, from, bench);
    open({ who: s.name, text: s.text, link: s.link, from: from, last: function () { if (s.ready && saved.done.indexOf(id) < 0) { saved.done.push(id); list(); } } });
  }
  var roles = {
    guide: function () { guide.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[me.dir]; open({ who: 'The guide', text: guideText() }); },
    coat: function () {
      if (saved.coat) return open({ who: 'Lab coat and gloves', text: [data.talks.coatAgain] });
      saved.coat = true; choose(); draw();
      open({ who: 'Lab coat and gloves', text: [data.talks.coatOn] });
    },
    notebook: function () {
      var done = data.stations.filter(function (s) { return saved.done.indexOf(s.id) >= 0; }).map(function (s) { return s.name; });
      open({ who: 'Your notebook', text: [data.talks.notebookStory, done.length ? data.talks.notebookDone + ' ' + done.join(', ') + '.' : data.talks.notebookNone] });
    }
  };
  function guideText() {
    var t = data.talks, touch = window.matchMedia('(pointer: coarse)').matches;
    var hello = [in3d() ? (touch ? t.welcomeTouch3d : t.welcomeKeys3d) : (touch ? t.welcomeTouch : t.welcomeKeys)];
    if (!saved.coat) hello.push(t.coatFirst);
    hello.push(t.diamond);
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
    if (o) lookAt(o);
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

  /* ---------- who walks ---------- */
  function choose() {
    if (!pen) return;
    Array.prototype.forEach.call(document.querySelectorAll('#people button'), function (b) {
      var c = b.querySelector('canvas'), g = c.getContext('2d'), s = sheet[person(b.dataset.who, saved.coat, 'down', 0)];
      g.clearRect(0, 0, c.width, c.height); g.drawImage(s, 0, 0); b.setAttribute('aria-pressed', b.dataset.who === saved.who);
      b.onclick = function () { saved.who = b.dataset.who; choose(); draw(); };
    });
  }

  /* ---------- input ---------- */
  var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
  function named(e) {   // the direction a key stands for; in 3D the arrows turn, and A and D step aside
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    return in3d() && k === 'a' ? 'sidel' : in3d() && k === 'd' ? 'sider' : KEYS[k];
  }
  function inWorld() {   // keys belong to the world when the focus is on it, on the open text, or nowhere
    var a = document.activeElement;
    if (a && a !== document.body) return $('world').contains(a) || $('talk').contains(a) || $('pad').contains(a);
    var r = $('world').getBoundingClientRect();
    return r.bottom > 80 && r.top < window.innerHeight - 80;
  }
  function listen() {
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && scene && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); return leaveScene(null); }
      if (e.key === 'Escape' && talk) { e.preventDefault(); return close(); }
      if (!pen || scene || !inWorld()) return;
      var dir = named(e), onButton = /^(BUTTON|A)$/.test(document.activeElement.tagName);
      if (dir) { e.preventDefault(); if (!e.repeat) press(dir); }
      else if (e.key === 'Enter' || e.key === ' ') {
        if (onButton) { if (e.repeat) e.preventDefault(); return; }
        e.preventDefault(); if (!e.repeat) act();
      }
    });
    window.addEventListener('keyup', function (e) { var dir = named(e); if (dir) release(dir); });
    window.addEventListener('blur', function () { held = []; marks(); if (in3d()) pov.hold(held); });
    if (!pen) return;
    canvas.addEventListener('click', tapped);
    drag($('pov'));
    $('flip').onclick = function () { close(true); view3d(!in3d()); };
    Array.prototype.forEach.call(document.querySelectorAll('.cross button'), function (b) {
      var d = b.dataset.d;
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ } press(d); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { b.addEventListener(n, function () { release(d); }); });
      b.addEventListener('click', function (e) { if (e.detail !== 0) return; if (in3d()) { close(true); pov.nudge(d); } else { press(d); release(d); } });   // from a keyboard or a screen reader
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
    $('act').addEventListener('click', act);
    window.addEventListener('resize', fit);
    if (calmQuery.addEventListener) calmQuery.addEventListener('change', draw);
  }
  function drag(c) {   // drag to look around, as in a street view; a tap that does not move goes there instead
    var from = null, far = 0;
    c.addEventListener('pointerdown', function (e) { if (e.button) return; from = [e.clientX, e.clientY]; far = 0; try { c.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ } });
    c.addEventListener('pointermove', function (e) {
      if (!from) return;
      var dx = e.clientX - from[0], dy = e.clientY - from[1]; far += Math.abs(dx) + Math.abs(dy); from = [e.clientX, e.clientY];
      if (far > 6) { c.classList.add('drag'); pov.turnBy(dx * 0.0045, e.pointerType === 'mouse' ? dy * 0.0035 : 0); }   // up and down on a touch screen scrolls the page
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { c.addEventListener(n, function () { from = null; c.classList.remove('drag'); }); });
    c.addEventListener('click', function (e) { if (far <= 6) tapped(e); });
  }
  function restart() { if (scene) leaveScene([]); saved = { coat: false, done: [], who: saved.who }; stop(); me.x = floor.start[0]; me.y = floor.start[1]; me.dir = 'up'; me.move = null; if (in3d()) pov.place(me.x, me.y, me.dir); list(); choose(); fit(); draw(); status(); }
  $('forget').onclick = function () { restart(); open({ who: 'The guide', text: guideText() }); };

  list(); listen();
  if (pen) {
    paint(); choose();
    $('flip').hidden = !(window.LabPov && LabPov.can());
    view3d(!$('flip').hidden && !calmQuery.matches && location.hash !== '#map');   // whoever asks for less motion starts on the map
    if (!$('flip').hidden && !in3d() && !calmQuery.matches && location.hash !== '#map') $('flip').hidden = true;   // no WebGL
    open({ who: 'The guide', text: guideText() }, true);
  } else { $('flip').hidden = true; $('frame').hidden = true; $('pad').hidden = true; $('keys').hidden = true; $('people').hidden = true; $('noworld').hidden = false; }

  // for the tests and the editor
  window.LabWorld = {
    floor: floor, me: me, view: view, sheet: sheet, render: render, spriteAt: spriteAt,
    saved: function () { return saved; }, talk: function () { return talk; }, busy: function () { return in3d() ? pov.busy() : ticking; }, mode: function () { return mode; }, pov: function () { return pov; },
    scene: function () { return scene && scene.go.state(); },
    load: function (d) { data = d; floor = LabWorld.floor = LabFloor.build(d); },
    close: function () { close(true); },
    restart: function () { restart(); open({ who: 'The guide', text: guideText() }, true); }
  };
})();
