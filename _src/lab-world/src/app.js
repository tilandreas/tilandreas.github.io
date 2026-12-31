/* The page around the lab: drawing the map, walking, talking, the station list, the benches. The same lab in 3D is drawn by
   pov.js. Where the lab can be drawn, it fills the window under the banner (the body has the class "game"), and the texts,
   the buttons and the list lie over it. */
(function () {
  'use strict';
  var data = JSON.parse(document.getElementById('data').textContent);
  var floor = LabFloor.build(data), DIRS = LabFloor.DIRS, T = 16, STEP = 140;
  var $ = function (id) { return document.getElementById(id); };
  var calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var canvas = $('view'), pen = null;
  try { pen = canvas.getContext('2d'); } catch (e) { pen = null; }
  var page = document.body.classList;
  function game() { return page.contains('game'); }
  function calm() { return calmQuery.matches; }

  // Every visit and every reload starts fresh. Only the way to another page and back with the Back button keeps the coat, the ticks,
  // the jobs and the place.
  var KEY = 'lab-world-trip', saved = { coat: false, done: [], who: 'goggles' }, trip = null;
  var work = {};   // the jobs that are done at each bench, so that stepping away costs nothing
  try {
    var kept = JSON.parse(sessionStorage.getItem(KEY)), entry = performance.getEntriesByType('navigation')[0];
    sessionStorage.removeItem(KEY);
    if (kept && kept.at && entry && entry.type === 'back_forward') { trip = kept; saved = { coat: !!kept.coat, done: kept.done, who: kept.who, name: kept.name, path: kept.path }; work = kept.work || {}; }
    localStorage.removeItem('lab-world-1');   // what an earlier version of this page kept
  } catch (e) { /* works without storage */ }
  function keepForTheWayBack() {
    try { sessionStorage.setItem(KEY, JSON.stringify({ coat: saved.coat, done: saved.done, who: saved.who, name: saved.name, path: saved.path, work: work, at: [me.x, me.y, me.dir] })); } catch (e) { /* works without storage */ }
  }

  var me = { x: trip ? trip.at[0] : floor.start[0], y: trip ? trip.at[1] : floor.start[1], dir: trip ? trip.at[2] : 'up', move: null, path: [], then: null, foot: 0 };
  var held = [];      // directions held down, the latest last
  var talk = null;    // the open text: { who, text, page, link, last }

  /* ---------- the two views: "pov", in 3D through the student's eyes, and "map", from above ---------- */
  var pov = null, mode = 'map';
  function in3d() { return mode === 'pov'; }
  function buildPov() {
    if (!pov && pen && window.LabPov && LabPov.can()) {
      pov = LabPov.make({
        canvas: $('pov'), mini: $('mini'), data: data, floor: floor, DIRS: DIRS, guide: guide,
        calm: calm, coat: function () { return saved.coat; }, who: function () { return saved.who; }, blocked: refuse, veil: veil, state: stateOf,
        stuck: function () { if (!talk && !ahead()) remark('No way through here. Turn left or right.'); },
        reading: function () { return !!(talk || scene || $('panel').open); }, talking: function () { return !!talk; },
        moved: function (creeps) { unpoint(); var at = pov.at(); me.x = at[0]; me.y = at[1]; me.dir = pov.direction(); if (!creeps) status(); },   // creeps: along a wall that has just been named
        lost: lost
      });
    }
    return pov;
  }
  /* The graphics card can drop the picture, above all on a phone that was busy with something else. The map, or the drawing of
     the bench, takes over at once, and the 3D view is built again on a new canvas. Whoever had chosen the map stays on it. */
  var losses = 0, again3d = false;
  function lost() {
    var was = in3d(), bench = scene && scene.solid ? scene : null, old = $('pov'), fresh = old.cloneNode(false);
    fresh.hidden = true; if (bench) bench.solid = null;
    if (was) view3d(false);
    pov = null; old.replaceWith(fresh); drag(fresh);
    if (bench) bench.go.flat();
    if (++losses > 2) { $('flip').hidden = true; return; }   // this one cannot carry it
    if (was) setTimeout(function back() {
      if (document.hidden) return document.addEventListener('visibilitychange', back, { once: true });
      if (scene) again3d = true; else if (!in3d()) view3d(true);   // not in the middle of a bench
    }, 600);
  }
  function view3d(yes) {   // where the student stands and looks is the same in both
    if (yes && !buildPov()) { yes = false; $('flip').hidden = true; }   // no WebGL here, or none any more
    stop(); unpoint(); if (me.move) me.move = null;
    mode = yes ? 'pov' : 'map';
    page.toggle('pov', yes);
    pictures(); $('prompt').hidden = true;
    $('flip').lastChild.textContent = yes ? 'Map view' : '3D view';
    $('world').setAttribute('aria-label', yes ? 'The lab in 3D' : 'The lab from above');
    $('keyhelp').textContent = (yes ? 'The up and down arrow keys walk, left and right turn' : 'The arrow keys walk') + ', Enter looks at what is in front of you. Every station is also in the list under the button Stations.';
    $('keys').textContent = yes ? $('keys').dataset.pov : $('keys').dataset.map;
    var says = yes ? { up: 'Walk forward', left: 'Turn left', right: 'Turn right', down: 'Walk back' } : { up: 'Walk up', left: 'Walk left', right: 'Walk right', down: 'Walk down' };
    Array.prototype.forEach.call(document.querySelectorAll('.cross button'), function (b) { b.setAttribute('aria-label', says[b.dataset.d]); });
    if (pov) { pov.show(yes); if (yes) { me.dir = outlook(); pov.place(me.x, me.y, me.dir); } }
    fit(); status();
  }
  function outlook() {   // whoever stands with the nose to a wall on the map would see nothing but that wall in 3D: there the view goes to where the room is longest
    function way(d) { for (var n = 0, x = me.x + DIRS[d][0], y = me.y + DIRS[d][1]; floor.walkable(x, y); n++) { x += DIRS[d][0]; y += DIRS[d][1]; } return n; }
    var c = floor.cell(me.x + DIRS[me.dir][0], me.y + DIRS[me.dir][1]), best = me.dir;
    if (!c || c.ch === '#') for (var d in DIRS) if (way(d) > way(best)) best = d;
    return best;
  }
  function pictures() {   // which of the three canvases shows: the map, the lab in 3D, or the drawing of a bench
    var bench = !!scene && !scene.solid;
    canvas.hidden = in3d() || bench; $('pov').hidden = !in3d() || bench; $('arena').hidden = !bench || !pen; $('mini').hidden = !in3d() || !!scene;
  }
  function veil() {   // a short dip into the dark when the picture jumps from one place to another
    var v = $('veil'); v.className = 'on';
    requestAnimationFrame(function () { requestAnimationFrame(function () { v.className = ''; }); });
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
    if (me.move && !calm()) { x -= DIRS[me.dir][0] * T * (1 - me.move.done); y -= DIRS[me.dir][1] * T * (1 - me.move.done); }
    return { x: Math.round(x), y: Math.round(y) };
  }
  function clamp(v, size, all) { return all <= size ? Math.floor((all - size) / 2) : Math.max(0, Math.min(all - size, v)); }
  function draw() {
    if (in3d()) return pov.wake();
    if (!pen || !view.w || scene) return;
    var hid = covered(), wide = view.w - Math.ceil(hid.right / view.scale), free = view.h - Math.ceil(hid.down / view.scale);   // the student stays in the middle of what the text box leaves free
    var p = where(), vx = clamp(p.x + T / 2 - Math.floor(wide / 2), wide, floor.w * T), vy = clamp(p.y + T / 2 - Math.floor(free / 2), free, floor.h * T);
    view.x = vx; view.y = vy;
    render(pen, vx, vy, view.w, view.h, p);
  }
  function render(pen, vx, vy, w, h, p) {   // the part of the floor from (vx, vy); the student stands on p, if given
    pen.fillStyle = data.palette.A; pen.fillRect(0, 0, w, h);
    pen.fillStyle = data.palette.B; for (var i = -(vx % T); i < w; i += T) pen.fillRect(i, 0, 1, h); for (i = -(vy % T); i < h; i += T) pen.fillRect(0, i, w, 1);   // outside the building: the paper of the plan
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
      if (o.kind.station) things.push({ base: 999, s: sheet[{ done: 'marker-done', coming: 'marker-coming' }[stateOf(o.kind.station)] || 'marker'], x: Math.round((o.x + o.w / 2) * T - 5), y: t.y - 13 });
    });
    if (p) {
      var frame = me.move && me.move.done < 0.75 && !calm() ? 1 + me.foot : 0, s = sheet[person(saved.who, saved.coat, me.dir, frame)];
      things.push({ base: p.y / T + 0.01, s: s, x: p.x + (T - s.width) / 2, y: p.y + T - s.height + 1 });
    }
    things.sort(function (a, b) { return a.base - b.base; });
    things.forEach(function (t) { pen.drawImage(t.s, t.x - vx, t.y - vy); });
  }
  function covered() {   // how much of the picture is hidden, from the right or from the lower edge: by the open text or, on the map on an upright phone, by the arrows
    var none = { right: 0, down: 0 }, w = $('world').getBoundingClientRect(), over = talk ? $('talk') : !in3d() && w.height > w.width ? $('pad') : null, r = over && over.getBoundingClientRect();
    if (!game() || !r || !r.height) return none;
    if (r.left > w.left + w.width * 0.4 && r.top < w.top + w.height * 0.4) return { right: w.right - r.left, down: 0 };   // on a phone on its side the text stands at the right
    return { right: 0, down: Math.max(0, Math.min(w.height, w.bottom - r.top)) };
  }
  function shown() { var c = covered(); pov.cover(c.right, c.down); }
  function fit() {
    var w = $('world').clientWidth, h = $('world').clientHeight;
    if (!pen || !w || !h) return;
    if (in3d()) { shown(); pov.size(w, h); }
    if (scene) return scene.go.fit();
    if (in3d()) return;
    // whole pixels of the art, as large as they can be while the picture is no wider than the floor and at least ten squares high
    view.scale = Math.max(2, Math.min(Math.ceil(w / (floor.w * T)), Math.floor(h / (10 * T))));
    view.w = Math.ceil(w / view.scale); view.h = Math.ceil(h / view.scale);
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
  var hovered = null;   // what the mouse points at
  function unpoint() { if (hovered) { hovered = null; $('pov').style.cursor = ''; } }   // it moves away under the mouse as soon as the student moves
  function label(o, remark) {   // the label in the picture: a thing one can look at, or only a remark
    var words = remark || (o ? nameOf(o) : ''), b = $('prompt');
    put(b.firstChild, words); put(b.lastChild, o && o === hovered ? 'Click' : 'Enter');
    b.className = remark ? 'plain' : o && o.kind.station ? 'station' : ''; b.hidden = !words; b.setAttribute('aria-label', remark || 'Look at: ' + words);
  }
  function status() {
    clearTimeout(status.later);
    if (scene) return label(null);
    var walking = me.move && (me.path.length || held.length), near = talk ? null : ahead();
    label(talk || me.move && me.path.length ? null : hovered || near);   // on a walk over the map nothing is named on the way
    // the label follows at once; the line that is read aloud waits until the student stops
    if (in3d() && pov.busy()) { status.later = setTimeout(status, 200); return; }
    if (walking) return;
    put($('room'), floor.roomName(me.x, me.y));
    put($('front'), near ? 'Next to you: ' + nameOf(near) : '');
  }
  function remark(words) { put($('front'), words); label(null, words); clearTimeout(status.later); status.later = setTimeout(status, 2600); }   // for a moment, where the label is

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
  function refuse() { stop(); open({ who: 'The guide', text: [data.talks.doorRefused], looks: [byRole('coat')] }); }   // at the door without a coat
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
  function walkTo(path, then, o) {   // o: the thing it leads to
    close(true); held = []; marks();
    if (in3d()) return pov.walk(path, function () { status(); if (then) then(); }, o);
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
    var gem = floor.objects.filter(function (q) { var t = q.kind.station && spriteAt(q); return t && Math.abs(px - (q.x + q.w / 2) * T) < 9 && py > t.y - 16 && py < t.y; })[0];   // the diamond above a station stands for the station
    goTo(tx, ty, gem || o);
  }
  function wayTo(o) {   // the way to a square beside a thing; in 3D to the nearest one from which it is seen well
    for (var n = 2, p; n && in3d(); n--) if ((p = floor.path(me.x, me.y, function (x, y) { return floor.facing(x, y, o) !== null && pov.view(o, x, y) >= n; }))) return p;
    return floor.pathTo(me.x, me.y, o);
  }
  function goTo(tx, ty, o) {   // walk up to a thing and look at it, or walk to a free square
    var c = floor.cell(tx, ty);
    if (o && floor.talks(o)) { var p = wayTo(o); if (p) return walkTo(p, function () { lookAt(o); }, o); }
    if (c && !c.solid) { var q = floor.path(me.x, me.y, function (x, y) { return x === tx && y === ty; }); if (q) walkTo(q); }
    else if (o && (p = wayTo(o))) walkTo(p, function () { if (in3d()) pov.face(o); }, o);   // it has nothing to say, but the student may go there
  }

  function lookAt(o) {
    me.dir = floor.facing(me.x, me.y, o) || me.dir;
    if (in3d()) pov.face(o, function () { talkTo(o); }); else talkTo(o);
  }

  /* ---------- talking ---------- */
  function station(id) { return data.stations.filter(function (s) { return s.id === id; })[0]; }
  function el(tag, props, kids) { var e = document.createElement(tag); for (var k in props) if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); (kids || []).forEach(function (c) { e.append(c); }); return e; }
  /* A text: who says it, its pages, and perhaps a link at the end (link), what to do when it was read to the end (last) or the
     link is followed (gone), where the focus goes afterwards (from), and in 3D what to look at during each page (looks). quiet leaves the focus alone. */
  function open(t, quiet) {
    if (talk) close(true);
    panel(false);
    if (!t.from && $('pad').contains(document.activeElement)) t.from = document.activeElement;   // back to the button Look, for those who use it without seeing it
    talk = t; t.page = 0; unpoint(); guide.smile = t.who === 'The guide' ? 1 : 0; show(quiet);
    if (!quiet) $('talk').scrollIntoView({ block: 'nearest' });   // it is in view already, unless the page is a document or very much enlarged
  }
  function show(quiet) {
    var t = talk, end = t.page === t.text.length - 1, moves = $('moves');
    page.add('talking'); $('talk').hidden = false;
    $('who').textContent = t.who; $('says').textContent = t.text[t.page]; $('says').scrollTop = 0;
    moves.textContent = '';
    if (!end) moves.append(el('button', { type: 'button', className: 'btn primary', textContent: 'Next', onclick: function () { t.page++; show(); } }));
    if (end && t.link) moves.append(el('a', { className: 'btn primary', href: t.link.href, textContent: t.link.label, onclick: function () { if (t.gone) t.gone(); keepForTheWayBack(); }, onauxclick: function (e) { if (e.button === 1 && t.gone) t.gone(); } }));   // the middle button opens it in a tab of its own
    moves.append(el('button', { type: 'button', className: 'btn' + (end && !t.link ? ' primary' : ''), textContent: 'Close', onclick: function () { close(); } }));
    if (t.page) moves.append(el('button', { type: 'button', className: 'btn', textContent: 'Back', onclick: function () { t.page--; show(); } }));
    if (t.text.length > 1) moves.append(el('span', { className: 'small', textContent: (t.page + 1) + ' of ' + t.text.length }));
    if (long()) $('says').tabIndex = 0; else $('says').removeAttribute('tabindex');
    if (!quiet) { guard(close); moves.firstChild.focus({ preventScroll: true }); }
    if (in3d()) { shown(); if (t.looks) pov.glance(t.looks[t.page]); }
    draw(); status();
    if (end && t.last) { var f = t.last; t.last = null; f(); }
  }
  function long() { return $('says').scrollHeight > $('says').clientHeight + 1; }   // more words than fit: they scroll, and so do the arrow keys
  function close(walking) {
    if (!talk) return;
    var t = talk, inside = $('talk').contains(document.activeElement);
    talk = null; guide.dir = 'down'; guide.smile = 0; $('talk').hidden = true; page.remove('talking'); guard(null);
    if (in3d()) { shown(); if (t.looks && walking !== true) pov.glance(saved.coat ? null : byRole('coat')); }   // without a coat the door is no use yet
    draw(); status();
    if (walking !== true && t.from) t.from.focus({ preventScroll: true });
    else if (inside && pen) $('world').focus({ preventScroll: true });
  }

  /* ---------- a station with a scene of its own ---------- */
  var scene = null;
  function benchFor(s) { return s.scene && window.LabBench && data[s.scene] ? { cloning: window.LabCloning, expression: window.LabExpression }[s.scene] : null; }
  function enterScene(s, from, station) {
    stop(); close(true); panel(false); if (!game()) $('panel').hidden = true;
    var thing = byStation(s.id), solid = in3d() && thing && window.LabStage && LabStage[s.scene];
    page.add('scene'); $('battle').hidden = false; $('battle').scrollTop = 0;
    $('leave').hidden = !pen; $('stations').hidden = true; $('world').tabIndex = -1; $('world').setAttribute('aria-hidden', 'true');
    scene = { id: s.id, from: from, solid: solid };
    scene.go = LabBench.open({
      station: station, data: data[s.scene], done: work[s.id] || (work[s.id] = {}), look: data.look, panel: $('battle'), arena: $('arena'), sheet: sheet, calm: calm,
      solid: solid ? function () { pov.stir(); pov.wake(); } : null,   // in 3D there is nothing to draw here: pov.js asks for the pose before every picture
      person: function () { return person(saved.who, saved.coat, 'up', 0); },
      onWin: function () { delete work[s.id]; if (saved.done.indexOf(s.id) < 0) { saved.done.push(s.id); list(); aim(); } },
      onLeave: leaveScene
    });
    pictures(); fit(); status();
    if (solid) pov.bench(thing, solid, scene.go.pose);
    $('battleHead').focus({ preventScroll: true }); if (!game()) $('battle').scrollIntoView({ block: 'start' });
    guard(function () { leaveScene(null); });
  }
  function leaveScene(text) {
    if (!scene) return;
    var was = scene; scene.go.close(); scene = null; guard(null); $('panel').hidden = false;
    if (was.solid) pov.leave();
    if (again3d) { again3d = false; view3d(true); }
    page.remove('scene'); $('battle').hidden = true; $('battle').textContent = '';
    $('leave').hidden = true; $('stations').hidden = false; $('world').tabIndex = 0; $('world').removeAttribute('aria-hidden');
    pictures(); fit(); draw(); status();
    if (text && text.length) open({ who: station(was.id).name, text: text, from: was.from });
    else if (was.from) was.from.focus({ preventScroll: true });
    else if (pen) $('world').focus({ preventScroll: true });
  }

  function openStation(id, from) {
    if (scene) { scene.from = null; leaveScene(null); }
    var s = station(id), bench = benchFor(s);
    if (bench) return enterScene(s, from, bench);
    open({ who: s.name, text: s.text, link: s.link, from: from, last: s.link ? null : did, gone: did });
    function did() { if (s.ready && saved.done.indexOf(id) < 0) { saved.done.push(id); list(); aim(); draw(); } }   // with a page of its own, going there is what counts
  }
  var roles = {
    guide: function () { guide.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[me.dir]; open({ who: 'The guide', text: guideText() }); },
    coat: function () {
      if (saved.coat) return open({ who: 'Lab coat and gloves', text: [data.talks.coatAgain] });
      dress();
      open({ who: 'Lab coat and gloves', text: [data.talks.coatOn], looks: [null] });   // the view turns to the door, which opens now
    },
    notebook: function () {
      var done = data.stations.filter(function (s) { return saved.done.indexOf(s.id) >= 0; }).map(function (s) { return s.name; });
      open({ who: 'Your notebook', text: [data.talks.notebookStory, done.length ? data.talks.notebookDone + ' ' + done.join(', ') + '.' : data.talks.notebookNone] });
    }
  };
  function guideText() {   // the story, the diamonds, and last what to do now: the coat, and how to move
    var t = data.talks, touch = window.matchMedia('(pointer: coarse)').matches || page.contains('touch');
    var how = in3d() ? (touch ? t.howTouch3d : t.howKeys3d) : (touch ? t.howTouch : t.howKeys);
    return [t.welcome, t.diamond, saved.coat ? how : t.coatFirst + ' ' + how];
  }
  function greet(quiet) {   // the first words: the view turns to the guide, to the door with the first diamond, and to the coat
    open({ who: 'The guide', text: guideText(), looks: [byRole('guide'), null, byRole(saved.coat ? 'guide' : 'coat')] }, quiet);
  }
  function dress() { saved.coat = true; choose(); aim(); }

  /* ---------- what to do next: the coat, and then the first open station that is not done ---------- */
  function byRole(role) { return floor.objects.filter(function (o) { return o.kind.role === role; })[0]; }
  function byStation(id) { return floor.objects.filter(function (o) { return o.kind.station === id; })[0]; }
  function upNext() { return data.stations.filter(function (s) { return s.ready && saved.done.indexOf(s.id) < 0; })[0]; }
  function stateOf(id) { var s = station(id); return !s.ready ? 'coming' : saved.done.indexOf(id) >= 0 ? 'done' : saved.coat && s === upNext() ? 'next' : 'open'; }
  function aim() {   // the line under the name of the room; a press walks there
    var s = upNext(), o = !saved.coat ? byRole('coat') : s && byStation(s.id), b = $('goal');
    put(b.firstChild, !o ? 'Every open station is done' : !saved.coat ? 'Next: lab coat and gloves' : 'Next: ' + s.name + ', ' + floor.roomName(o.x, o.y).replace(/^[A-Z](?=[a-z])/, function (c) { return c.toLowerCase(); }));
    b.disabled = !o; b.onclick = button(function () { if (o) goTo(o.x, o.y, o); });
  }
  function lift(id) {   // the list takes the student to the station, so that its text opens in front of it and not over another room
    var o = byStation(id); if (!o || !game()) return;
    var spot = [['up', o.x + (o.w >> 1), o.y + o.h], ['down', o.x + (o.w >> 1), o.y - 1], ['right', o.x - 1, o.y], ['left', o.x + o.w, o.y]].filter(function (q) { return floor.walkable(q[1], q[2]); })[0];
    if (!spot) return;
    if (!saved.coat) dress();   // nobody stands in the lab without one
    me.dir = spot[0]; me.x = spot[1]; me.y = spot[2]; me.move = null;
    if (in3d()) { if (!calm()) veil(); pov.place(me.x, me.y, me.dir); pov.face(o); }
    draw(); status();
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
    if (o) { stop(); lookAt(o); }   // stop: an arrow may still be held down
    else remark('Nothing to look at here. Walk up to a bench.');
  }

  /* ---------- the station list ---------- */
  function list() {
    var ul = $('list'); ul.textContent = '';
    data.stations.forEach(function (s) {
      var done = saved.done.indexOf(s.id) >= 0;
      var b = el('button', { type: 'button', 'data-s': s.id }, [el('b', { textContent: s.name }), el('small', { textContent: s.short }), el('i', { className: s.ready ? 'ready' : '', textContent: s.ready ? (done ? 'Done ✓' : 'Open') : 'Coming' })]);
      b.onclick = function (e) {
        var by = e.detail ? $('world') : $('stations');   // where the focus goes afterwards: to the lab, or for the keyboard to the button that opens this list
        stop(); panel(false); lift(s.id); openStation(s.id, game() ? by : { focus: function () { ul.querySelector('[data-s="' + s.id + '"]').focus(); } });   // the list may have been written again by then
      };
      ul.append(el('li', {}, [b]));
    });
  }
  function everything() {   // all that has a text, room by room: a way to walk up to it without steering
    var box = $('rooms'); box.textContent = '';
    data.rooms.forEach(function (r) {
      var row = el('div', { className: 'row' }), seen = {};
      floor.objects.forEach(function (o) {
        if (o.room !== r.id || !floor.talks(o) || seen[nameOf(o)]) return;
        seen[nameOf(o)] = true;
        row.append(el('button', { type: 'button', className: 'btn', textContent: nameOf(o), onclick: function () { panel(false); goTo(o.x, o.y, o); } }));
      });
      if (row.firstChild) box.append(el('h3', { textContent: r.name }), row);
    });
  }

  /* ---------- the panel with the list, and the whole screen ---------- */
  var way = null;
  function guard(f) {   // Back on an Android phone closes what lies over the lab, as Escape does, instead of leaving the page; null: nothing is open any more
    if (way) { way.onclose = null; way.destroy(); way = null; }
    if (f && window.CloseWatcher) try { way = new CloseWatcher(); way.onclose = function () { way = null; f(); }; } catch (e) { way = null; }
  }
  function panel(yes) {
    var d = $('panel');
    if (game() && yes) { stop(); close(true); if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); } }
    if (!yes && d.open) { if (d.close) d.close(); else d.removeAttribute('open'); }
  }
  function whole() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  /* The whole screen where the browser gives it. An iPhone does not, and an iPad ends it at a drag downwards and warns of a fake
     keyboard when somebody taps a lot: there, and wherever it is refused, at least the banner goes. */
  var apple = !!(window.CSS && CSS.supports && CSS.supports('-webkit-touch-callout', 'none'));
  function fuller() {
    var m = document.querySelector('main'), ask = !apple && (m.requestFullscreen || m.webkitRequestFullscreen), out = document.exitFullscreen || document.webkitExitFullscreen;
    if (whole()) return out.call(document);
    if (page.contains('bare')) return bare(false);
    if (!ask) return bare(true);
    try { var p = ask.call(m); if (p && p.catch) p.catch(function () { bare(true); }); } catch (e) { bare(true); }
  }
  function bare(yes) { page.toggle('bare', yes); fullness(); fit(); }
  var left = -1e9;   // when full screen ended
  function fullness() {
    var yes = !!whole() || page.contains('bare');
    if (page.contains('fuller') && !yes) left = performance.now();
    page.toggle('fuller', yes); $('full').lastChild.textContent = yes ? 'Leave full screen' : 'Full screen';
  }

  /* ---------- who walks ---------- */
  function choose() {
    if (!pen) return;
    Array.prototype.forEach.call(document.querySelectorAll('#people button'), function (b) {
      var c = b.querySelector('canvas'), g = c.getContext('2d'), s = sheet[person(b.dataset.who, saved.coat, 'down', 0)];
      g.clearRect(0, 0, c.width, c.height); g.drawImage(s, 0, 0); b.setAttribute('aria-pressed', b.dataset.who === saved.who);
      b.onclick = function () { saved.who = b.dataset.who; choose(); draw(); if (pov) pov.stir(); };
    });
  }

  /* ---------- input ---------- */
  var KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
  function named(e) {   // the direction a key stands for; in 3D the arrows turn, and A and D step aside
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    return in3d() && k === 'a' ? 'sidel' : in3d() && k === 'd' ? 'sider' : KEYS[k];
  }
  /* Does this key belong to the lab? The arrows do from anywhere in it, so that they go on working after a click on a button. The
     letters only while the lab itself has the focus, or nothing has: whoever dictates must not walk off by saying a word. */
  function takes(e) {
    var a = document.activeElement;
    if (!game() || scene || $('panel').open || !$('world').clientWidth) return false;
    return !a || a === document.body || a === $('world') || (e.key.length > 1 || e.key === ' ') && document.querySelector('main').contains(a);
  }
  function escape(e) {   // one press closes one thing, the top one first; the list closes by itself
    if ($('panel').open && game()) return;
    if (e.repeat || performance.now() - left < 600) return e.preventDefault();   // the press that ended full screen does nothing else
    if (talk) close();
    else if (scene) leaveScene(null);
    else if (page.contains('bare')) bare(false);
    else return;
    e.preventDefault();
  }
  function listen() {
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') return escape(e);
      if (!pen || !takes(e)) return;
      var a = document.activeElement, dir = named(e);
      if (talk && $('talk').contains(a) && long() && /^(ArrowUp|ArrowDown)$/.test(e.key)) { e.preventDefault(); return $('says').scrollBy(0, dir === 'up' ? -51 : 51); }
      if (dir) { e.preventDefault(); if (!e.repeat) press(dir); }
      else if (e.key === 'Enter' || e.key === ' ') {
        if (/^(BUTTON|A|SUMMARY)$/.test(a.tagName)) { if (e.repeat) e.preventDefault(); return; }
        e.preventDefault(); if (e.repeat) return;
        if (talk) $('moves').firstChild.click(); else act();   // the greeting is open without having the focus
      }
    });
    window.addEventListener('keyup', function (e) { var dir = named(e); if (dir) release(dir); });
    window.addEventListener('blur', function () { held = []; marks(); if (in3d()) pov.hold(held); });
    if (!pen) return;
    canvas.addEventListener('click', tapped);
    drag($('pov'));
    $('mini').addEventListener('click', function () { close(true); view3d(false); });
    $('flip').onclick = button(function () { var want = !in3d(); close(true); view3d(want); if (want && !in3d()) remark('Your browser cannot show the lab in 3D.'); });
    $('stations').onclick = function (e) { if (e.detail) $('world').focus({ preventScroll: true }); panel(true); };   // closing it gives the focus back to where it was
    $('shut').onclick = function () { panel(false); };
    var beside = false;   // a press beside the list, on the darkened lab, closes it; a text that is marked with the mouse and ends there does not
    $('panel').addEventListener('pointerdown', function (e) { beside = e.target === this; });
    $('panel').addEventListener('click', function (e) { if (beside && e.target === this) panel(false); });
    $('world').addEventListener('blur', function () { this.removeAttribute('aria-describedby'); }, { once: true });   // the help with the keys is read once
    $('leave').onclick = function () { if (scene) scene.go.leave(); };
    $('full').onclick = button(fuller);
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (n) { document.addEventListener(n, fullness); });
    steering(document.querySelector('.cross'));
    Array.prototype.forEach.call(document.querySelectorAll('.cross button'), function (b) {
      var d = b.dataset.d;
      b.addEventListener('click', function (e) { if (e.detail !== 0) return; if (in3d()) { close(true); pov.nudge(d); } else { press(d); release(d); } });   // from a keyboard or a screen reader
    });
    tap($('act'), act); tap($('prompt'), function () { if (hovered) goTo(hovered.x, hovered.y, hovered); else act(); });
    window.addEventListener('resize', fit);
    if (window.ResizeObserver) new ResizeObserver(fit).observe($('world'));
    // the diamonds and the rest go on moving while somebody plays; reading and scrolling beside the picture is not playing
    ['pointerdown', 'pointermove', 'keydown'].forEach(function (n) {
      window.addEventListener(n, function (e) { if (pov && !(e.target.closest && e.target.closest('#battle, #talk, #panel'))) pov.stir(); }, { passive: true, capture: true });
    });
    ['visibilitychange', 'pageshow'].forEach(function (n) { (n === 'pageshow' ? window : document).addEventListener(n, function () { if (pov) pov.wake(); }); });
    window.addEventListener('pagehide', keepForTheWayBack);   // read again only when the visitor comes back with the Back button
    // a finger on a computer gets the thumb controls too, but only once it has let go: what it lies on must not move away under it
    window.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') setTimeout(function () { page.add('touch'); }, 350); }, { capture: true });
    // whoever enlarged a text with two fingers must be able to get back out, also from the picture
    if (window.visualViewport) visualViewport.addEventListener('resize', function () { page.toggle('zoomed', visualViewport.scale > 1.05); });
    if (calmQuery.addEventListener) calmQuery.addEventListener('change', draw);
  }
  function button(f) {   // with a click of the mouse or a finger the keys go back to the lab, or to what f opens; from the keyboard the focus stays
    return function (e) { if (e.detail) $('world').focus({ preventScroll: true }); f(); };
  }
  function tap(b, f) {   // for a second finger too, while the first holds an arrow down: that one never makes a click
    b.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0], r = b.getBoundingClientRect();
      if (e.cancelable) e.preventDefault(); if (t.clientX >= r.left && t.clientX <= r.right && t.clientY >= r.top && t.clientY <= r.bottom) f();
    });
    b.addEventListener('click', f);   // the mouse, the keyboard, a screen reader
  }
  function steering(cross) {   // one thumb on the arrows: it can slide from one to the next, and the corners belong to the nearer one
    var id = null, now = '', since = 0;
    function to(e) {
      var b = e.target.closest && e.target.closest('button'), r = cross.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      if (!r.width) return;   // a text or a bench has opened, and the arrows are gone from under the thumb
      var d = r.width > 2 * r.height ? (b ? b.dataset.d : now) : Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';   // or two buttons far apart, for the mouse
      if (d !== now) { if (now) release(now); now = d; press(d); }
    }
    cross.addEventListener('pointerdown', function (e) {
      if (e.button || id !== null) return;
      e.preventDefault(); id = e.pointerId; since = performance.now(); try { cross.setPointerCapture(id); } catch (x) { /* fine without */ }
      to(e);
    });
    cross.addEventListener('pointermove', function (e) { if (e.pointerId === id) to(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
      cross.addEventListener(n, function (e) {
        if (e.pointerId !== id) return;
        var d = now; id = null; now = ''; release(d);
        if (n === 'pointerup' && in3d() && !talk && !scene && !calm() && performance.now() - since < 220) pov.nudge(d);   // a short tap is a whole step, or a good part of a turn
        if (e.pointerType === 'mouse') $('world').focus({ preventScroll: true });
      });
    });
    cross.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  function drag(c) {   // drag to look around, as in a street view; a tap that does not move goes there instead
    var id = null, x, y, x0, y0, moved, asked = 0;
    c.addEventListener('pointerdown', function (e) {
      if (e.button || id !== null) return;   // one finger looks; a second one on the picture changes nothing
      id = e.pointerId; x = x0 = e.clientX; y = y0 = e.clientY; moved = false; point(null); try { c.setPointerCapture(id); } catch (n) { /* fine without */ }
      if (!scene) $('world').focus({ preventScroll: true });
    });
    c.addEventListener('pointermove', function (e) {
      if (id === null) return hover(e);
      if (e.pointerId !== id) return;
      if (!moved && Math.hypot(e.clientX - x0, e.clientY - y0) < (e.pointerType === 'mouse' ? 4 : 10)) return;   // a finger is never quite still
      if (!moved) { moved = true; c.classList.add('drag'); } else pov.turnBy((e.clientX - x) * 0.0045, (e.clientY - y) * 0.0035);
      x = e.clientX; y = e.clientY;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
      c.addEventListener(n, function (e) {
        if (e.pointerId !== id) return;
        id = null; c.classList.remove('drag');
        if (n === 'pointerup' && !moved) { if (scene) scene.go.tap(); else tapped(e); }
      });
    });
    c.addEventListener('touchend', function (e) { if (e.cancelable) e.preventDefault(); });   // no click afterwards on whatever has opened under the finger
    c.addEventListener('pointerleave', function () { point(null); });
    function hover(e) {   // the mouse finds out what answers: the pointer changes, and the label says what it is
      if (e.pointerType !== 'mouse' || asked || scene || talk) return;
      var px = e.clientX, py = e.clientY;
      asked = requestAnimationFrame(function () {
        asked = 0; if (!in3d() || scene || talk || id !== null || pov.busy()) return;
        var r = c.getBoundingClientRect(), hit = pov.pick((px - r.left) / r.width, (py - r.top) / r.height);
        point(hit && floor.talks(hit.o) ? hit.o : null);
      });
    }
    function point(o) { c.style.cursor = o ? 'pointer' : ''; if (o === hovered) return; hovered = o; status(); }
  }
  function restart() { if (scene) leaveScene([]); panel(false); close(true); saved = { coat: false, done: [], who: saved.who, name: saved.name, path: saved.path }; work = {}; stop(); me.x = floor.start[0]; me.y = floor.start[1]; me.dir = 'up'; me.move = null; if (in3d()) pov.place(me.x, me.y, me.dir); list(); choose(); aim(); fit(); draw(); status(); }
  /* The opening scene, then the guide's first words in the lab. The tests of the lab itself set LAB_NO_INTRO and start inside. */
  function begin(quiet) {
    if (window.LAB_NO_INTRO || !pen || !window.LabIntro) return greet(quiet);
    LabIntro.run({ sheet: sheet, done: function (a) {
      saved.name = a.name; saved.who = a.who; saved.path = a.path; choose(); draw();   // the three paths lead into the same lab for now
      if (!calm()) veil(); if (pov) pov.stir(); $('world').focus({ preventScroll: true }); greet();
    } });
  }
  $('forget').onclick = function () { restart(); begin(); };

  list(); listen();
  if (pen) {
    everything(); aim();
    paint(); choose();
    $('flip').hidden = !(window.LabPov && LabPov.can());
    var map = calm() || location.hash === '#map';   // whoever asks for less motion starts on the map
    view3d(!$('flip').hidden && !map);
    $('loading').remove(); page.remove('opening');
    if (!trip) begin(true); else status();   // whoever comes back from the trainer goes on where they stood
  } else { $('noworld').hidden = false; $('people').hidden = $('keys').hidden = $('things').hidden = true; }

  // for the tests and the editor
  window.LabWorld = {
    floor: floor, me: me, view: view, sheet: sheet, render: render, spriteAt: spriteAt,
    saved: function () { return saved; }, talk: function () { return talk; }, busy: function () { return in3d() ? pov.busy() : ticking; }, mode: function () { return mode; }, pov: function () { return pov; },
    scene: function () { return scene && scene.go.state(); },
    load: function (d) { data = d; floor = LabWorld.floor = LabFloor.build(d); everything(); aim(); },
    close: function () { close(true); }, fit: fit, status: status,
    restart: function () { restart(); greet(true); }
  };
})();
