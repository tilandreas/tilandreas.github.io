/* The lab editor: moves furniture and edits texts in the browser, and hands the result over as text. */
(function () {
  'use strict';
  document.body.classList.remove('game');   // the lab fills the window only while somebody tries it: see mode()
  var $ = function (id) { return document.getElementById(id); }, T = 16, M = LabModel;
  var base = JSON.parse($('data').textContent), KEY = 'lab-editor-draft';
  var state = M.open(base), past = [], future = [], now, picked = -1, placing = null, zoom = 2;
  var TALKS = { welcome: 'The guide: welcome', diamond: 'The guide: what the diamonds are', coatFirst: 'The guide: put on a coat', howTouch3d: 'The guide: how to move in 3D, on a phone', howKeys3d: 'The guide: how to move in 3D, on a computer', howTouch: 'The guide: how to move on the map, on a phone', howKeys: 'The guide: how to move on the map, on a computer', doorRefused: 'At the door without a coat', coatOn: 'Putting on the coat', coatAgain: 'The coat rack, with the coat on', notebookStory: 'Notebook: the story', notebookNone: 'Notebook: nothing finished yet', notebookDone: 'Notebook: before the list of finished stations' };
  function el(tag, props, kids) { var e = document.createElement(tag); for (var k in props) if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); (kids || []).forEach(function (c) { e.append(c); }); return e; }

  /* ---------- draft ---------- */
  var old = null;
  try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.base === LAB_BASE) state = d.state; else if (d && d.text) old = d.text; } catch (e) { /* works without storage */ }
  function keep() {
    if (old) return;   // the unsent draft for an older lab is not overwritten before the person has decided
    try { if (M.changes(base, now)) localStorage.setItem(KEY, JSON.stringify({ base: LAB_BASE, state: state, text: handover() })); else localStorage.removeItem(KEY); } catch (e) { /* works without storage */ }
  }
  $('old').hidden = !old;
  $('oldCopy').onclick = function () { show(old, 'This is your draft for the earlier version of the lab. Paste it in the chat with Claude.'); };
  $('oldDrop').onclick = function () { old = null; $('old').hidden = true; keep(); };

  /* ---------- changing things ---------- */
  function change(f) { var before = JSON.stringify(state); f(); if (JSON.stringify(state) !== before) { past.push(before); if (past.length > 200) past.shift(); future = []; } refresh(); }
  function step(from, to) { if (!from.length) return; to.push(JSON.stringify(state)); state = JSON.parse(from.pop()); if (picked >= state.items.length) picked = -1; refresh(); inspect(); fields(); }
  $('undo').onclick = function () { step(past, future); };
  $('redo').onclick = function () { step(future, past); };
  $('reset').onclick = function () { if (this.dataset.sure) { delete this.dataset.sure; this.textContent = 'Discard all'; change(function () { state = M.open(base); }); pick(-1); fields(); } else { this.dataset.sure = 1; this.textContent = 'Discard everything?'; var b = this; setTimeout(function () { delete b.dataset.sure; b.textContent = 'Discard all'; }, 4000); } };
  function hint(t) { $('hint').textContent = t; }
  function fixed(k) { return !!(k.station || k.role || k.tile); }
  function def(i) { return state.defs[state.items[i].def]; }
  function sharing(i) { return state.items.filter(function (o) { return o.def === state.items[i].def; }).length; }
  function move(i, x, y) {
    var o = state.items[i], why = M.blocked(base, state, o, x, y);
    if (why) { hint(why); return false; }
    change(function () { o.x = x; o.y = y; }); hint(''); return true;
  }
  function remove(i) { if (fixed(def(i).kind)) return hint('This one is part of the lab and can be moved, but not removed.'); change(function () { state.items.splice(i, 1); }); pick(-1); hint('Removed. Undo brings it back.'); }

  /* ---------- the floor ---------- */
  var plan = $('plan'), pen = plan.getContext('2d');
  function box(o) {
    var s = LabWorld.sheet[state.defs[o.def].kind.sprite], xs = o.cells.map(function (q) { return q[0]; }), ys = o.cells.map(function (q) { return q[1]; });
    var w = Math.max.apply(null, xs) + 1, h = Math.max.apply(null, ys) + 1, tall = state.defs[o.def].kind.tile ? h * T : s.height;
    return { x: o.x * T, y: (o.y + h) * T - tall, w: w * T, h: tall, base: o.y + h };
  }
  function refresh() {
    now = M.close(base, state); LabWorld.load(now);
    var f = LabWorld.floor, w = f.w * T, h = f.h * T;
    if (plan.width !== w) { plan.width = w; plan.height = h; }
    plan.style.width = w * zoom + 'px'; plan.style.height = h * zoom + 'px'; $('sheet').style.width = w * zoom + 'px';
    LabWorld.render(pen, 0, 0, w, h);
    var start = LabWorld.sheet['student-goggles-plain-up-0']; pen.globalAlpha = 0.55; pen.drawImage(start, f.start[0] * T - 2, f.start[1] * T + T - start.height + 1); pen.globalAlpha = 1;
    var boxes = $('sheet').querySelectorAll('.it');
    state.items.forEach(function (o, i) {
      var b = boxes[i], r = box(o), k = state.defs[o.def].kind;
      if (!b) { b = el('button', { type: 'button', className: 'it' }); b.dataset.i = i; handle(b); $('sheet').append(b); }
      b.style.cssText = 'left:' + r.x * zoom + 'px;top:' + r.y * zoom + 'px;width:' + r.w * zoom + 'px;height:' + r.h * zoom + 'px;z-index:' + r.base;
      b.classList.toggle('on', i === picked); b.setAttribute('aria-label', name(k) + ', ' + M.roomAt(base, o.x, o.y).name); b.setAttribute('aria-pressed', i === picked);
    });
    for (var n = state.items.length; n < boxes.length; n++) boxes[n].remove();
    checks(); keep();
    $('undo').disabled = !past.length; $('redo').disabled = !future.length;
    var c = M.changes(base, now); $('copy').disabled = $('reset').disabled = !c; $('count').textContent = c ? summary().length + (summary().length === 1 ? ' change' : ' changes') : 'No changes yet';
  }
  function name(k) { return k.station ? state.stations.filter(function (s) { return s.id === k.station; })[0].name + ' station' : M.label(k).replace(/^./, function (c) { return c.toUpperCase(); }); }
  function pick(i) { picked = i; if (i >= 0) stopPlacing(); Array.prototype.forEach.call($('sheet').querySelectorAll('.it'), function (b, n) { b.classList.toggle('on', n === i); b.setAttribute('aria-pressed', n === i); }); inspect(); if (i >= 0) document.querySelector('.tools').scrollTop = 0; }
  function spot(o, x, y) {
    var s = $('spot'), xs = o.cells.map(function (q) { return q[0]; }), ys = o.cells.map(function (q) { return q[1]; }), why = M.blocked(base, state, o, x, y);
    s.hidden = false; s.classList.toggle('no', !!why);
    s.style.cssText = 'left:' + x * T * zoom + 'px;top:' + y * T * zoom + 'px;width:' + (Math.max.apply(null, xs) + 1) * T * zoom + 'px;height:' + (Math.max.apply(null, ys) + 1) * T * zoom + 'px';
    return why;
  }
  function square(e) { var r = plan.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / T / zoom), Math.floor((e.clientY - r.top) / T / zoom)]; }
  function handle(b) {
    var from = null;
    b.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var i = +b.dataset.i, o = state.items[i], q = square(e); pick(i); hint('');
      if (def(i).kind.tile) return hint('The glass stays where it is. You can change its text.');
      from = { i: i, dx: Math.max(0, Math.min(q[0] - o.x, 9)), sx: e.clientX, sy: e.clientY, lift: q[1] - o.y, x: o.x, y: o.y, on: false };
      try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ }
    });
    b.addEventListener('pointermove', function (e) {
      if (!from) return;
      if (!from.on && Math.abs(e.clientX - from.sx) + Math.abs(e.clientY - from.sy) < 6) return;
      from.on = true; b.classList.add('drag');
      var q = square(e); from.x = q[0] - from.dx; from.y = q[1] - from.lift;
      b.style.transform = 'translate(' + (e.clientX - from.sx) + 'px,' + (e.clientY - from.sy) + 'px)';
      hint(spot(state.items[from.i], from.x, from.y));
    });
    function end(e) {
      if (!from) return;
      var f = from; from = null; b.classList.remove('drag'); b.style.transform = ''; $('spot').hidden = true;
      if (f.on && e.type === 'pointerup') move(f.i, f.x, f.y);
    }
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('lostpointercapture', end);
    b.addEventListener('click', function () { if (picked !== +b.dataset.i) pick(+b.dataset.i); });
    b.addEventListener('keydown', function (e) {
      var i = +b.dataset.i, d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (d) { e.preventDefault(); if (picked !== i) pick(i); if (def(i).kind.tile) return hint('The glass stays where it is.'); move(i, state.items[i].x + d[0], state.items[i].y + d[1]); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(i); }
    });
  }
  function resize(z) { var s = $('scroller'), cx = (s.scrollLeft + s.clientWidth / 2) / zoom, cy = (s.scrollTop + s.clientHeight / 2) / zoom; zoom = Math.max(1, Math.min(4, z)); refresh(); s.scrollLeft = cx * zoom - s.clientWidth / 2; s.scrollTop = cy * zoom - s.clientHeight / 2; $('zoomOut').disabled = zoom === 1; $('zoomIn').disabled = zoom === 4; }
  $('zoomIn').onclick = function () { resize(zoom + 1); }; $('zoomOut').onclick = function () { resize(zoom - 1); };

  /* ---------- adding ---------- */
  var shelf = Object.keys(base.sprites).filter(function (n) { return !/^(floor-|wall-|glass|marker|student-|guide-|coat-rack|chromatography|microscope)/.test(n); });
  shelf.forEach(function (n) {
    var s = LabWorld.sheet[n], c = el('canvas', { width: s.width, height: s.height }); c.getContext('2d').drawImage(s, 0, 0);
    var k = Math.min(1.5, 60 / s.width, 68 / s.height); c.style.width = s.width * k + 'px';
    var b = el('button', { type: 'button', title: n.replace(/-/g, ' '), 'aria-label': 'Add: ' + n.replace(/-/g, ' '), 'aria-pressed': 'false' }, [c]);
    b.onclick = function () {
      if (placing && placing.sprite === n) return stopPlacing();
      pick(-1); stopPlacing(); var cells = []; for (var i = 0; i < s.width / T; i++) cells.push([i, 0]);
      placing = { sprite: n, item: { cells: cells } }; b.setAttribute('aria-pressed', 'true'); $('sheet').classList.add('placing');
      hint('Now tap the square where it should stand.');
      if (window.innerWidth < 1000) $('scroller').scrollIntoView({ block: 'center' });
    };
    $('shelf').append(b);
  });
  function stopPlacing() { placing = null; $('spot').hidden = true; $('sheet').classList.remove('placing'); Array.prototype.forEach.call($('shelf').children, function (b) { b.setAttribute('aria-pressed', 'false'); }); }
  $('sheet').addEventListener('pointermove', function (e) { if (placing) { var q = square(e); spot(placing.item, q[0], q[1]); } });
  $('sheet').addEventListener('click', function (e) {
    if (!placing) { if (e.target === plan) pick(-1); return; }
    var q = square(e), why = M.blocked(base, state, placing.item, q[0], q[1]), p = placing;
    if (why) { spot(p.item, q[0], q[1]); return hint(why); }
    change(function () { state.defs.push({ room: null, letter: null, kind: { sprite: p.sprite } }); state.items.push({ def: state.defs.length - 1, x: q[0], y: q[1], cells: p.item.cells }); });
    stopPlacing(); pick(state.items.length - 1); hint('Added. Give it a name and a text if students should be able to look at it.' + (LabModels.models[p.sprite] ? '' : ' It has no 3D shape yet: Claude has to make one before it can go live.'));
  });

  /* ---------- texts ---------- */
  function field(label, value, many, save, note) {
    var f = el(many ? 'textarea' : 'input', { value: value }), before = null;
    f.addEventListener('focus', function () { before = JSON.stringify(state); });
    f.addEventListener('input', function () { save(f.value); refresh(); });
    f.addEventListener('change', function () { if (before && before !== JSON.stringify(state)) { past.push(before); future = []; before = JSON.stringify(state); refresh(); } });
    return el('label', {}, [label, f].concat(note ? [el('span', { className: 'small', textContent: note })] : []));
  }
  var PAGES = 'An empty line starts a new page.';
  function stationFields(id) {
    var s = function () { return state.stations.filter(function (q) { return q.id === id; })[0]; };
    var out = [field('Name', s().name, false, function (v) { s().name = v.trim(); }), field('Short line in the list', s().short, false, function (v) { s().short = v.trim(); })];
    if (!s().scene) out.push(field('What students read', s().text.join('\n\n'), true, function (v) { s().text = M.pages(v); }, PAGES));
    else out.push(el('p', { className: 'note', textContent: 'This station opens a bench of its own. What a student reads at the bench, and the papers under it, are not edited here: ask Claude to change those.' }));
    return out;
  }
  function inspect() {
    var t = $('thing'); t.textContent = '';
    if (picked < 0) return t.append(el('h2', { id: 'thingHead', textContent: 'Pick something in the lab' }), el('p', { className: 'small', textContent: 'Tap a piece of furniture to change its text. Drag it to move it. With a keyboard: Tab to it, then use the arrow keys, or Delete to remove it.' }));
    var i = picked, k = def(i).kind, n = sharing(i);
    t.append(el('h2', { id: 'thingHead', textContent: name(k) }));
    if (k.station) t.append.apply(t, stationFields(k.station));
    else if (k.role) t.append(el('p', { className: 'small', textContent: 'You can move this. What it says is under "Edit the other texts".' }));
    else {
      t.append(field('Name', k.name || '', false, function (v) { v = v.trim(); if (v) def(i).kind.name = v; else delete def(i).kind.name; }),
        field('What students read', (k.text || []).join('\n\n'), true, function (v) { v = M.pages(v); if (v.length) def(i).kind.text = v; else delete def(i).kind.text; }, PAGES + ' Leave it empty for furniture that is only there to look at.'));
      if (n > 1) t.append(el('p', { className: 'note', textContent: n + ' things in the lab share this text. A change here changes all of them.' }), el('button', { type: 'button', className: 'btn', textContent: 'Give this one its own text', onclick: function () { change(function () { state.defs.push({ room: null, letter: null, kind: M.copy(def(i).kind) }); state.items[i].def = state.defs.length - 1; }); inspect(); } }));
    }
    if (!fixed(k)) t.append(el('button', { type: 'button', className: 'btn', id: 'remove', textContent: 'Remove from the lab', onclick: function () { remove(i); } }));
  }
  var which = $('which');
  which.append(el('optgroup', { label: 'Stations' }, base.stations.map(function (s) { return el('option', { value: 's:' + s.id, textContent: s.name }); })));
  which.append(el('optgroup', { label: 'Guide, coat and notebook' }, Object.keys(TALKS).map(function (k) { return el('option', { value: 't:' + k, textContent: TALKS[k] }); })));
  function fields() {
    var v = which.value.split(':'), f = $('fields'); f.textContent = '';
    if (v[0] === 's') f.append.apply(f, stationFields(v[1]));
    else f.append(field('Text', state.talks[v[1]], true, function (x) { state.talks[v[1]] = x.replace(/\s+/g, ' ').trim(); }));
  }
  which.onchange = fields;
  // the same station can be open in both places; what was typed in one shows in the other once it is left
  $('thing').addEventListener('change', fields); $('fields').addEventListener('change', inspect);

  /* ---------- checks, trying, handing over ---------- */
  function checks() {
    var c = $('checks'), p = M.problems(now), n = M.numbers(now), text = JSON.stringify([p, n]);
    if (c.dataset.t === text) return; c.dataset.t = text; c.textContent = '';
    if (p.length) c.append(el('div', { className: 'note bad' }, [el('b', { textContent: 'To fix before students see it' }), el('ul', {}, p.map(function (t) { return el('li', { textContent: t }); }))]));
    if (n.length) c.append(el('div', { className: 'note' }, [el('b', { textContent: 'A number needs a source. ' }), 'Tell Claude where it comes from when you paste your changes. Found in: ' + n.join(', ') + '.']));
  }
  function mode(tryIt) {
    $('mEdit').setAttribute('aria-pressed', !tryIt); $('mTry').setAttribute('aria-pressed', tryIt);
    if (tryIt) document.body.classList.add('game');
    $('bench').hidden = tryIt; $('lab').hidden = $('tryhint').hidden = !tryIt; stopPlacing();
    if (tryIt) { LabWorld.load(now); LabWorld.restart(); window.scrollTo(0, 0); } else { LabWorld.restart(); LabWorld.close(); document.body.classList.remove('game'); refresh(); }
  }
  $('mEdit').onclick = function () { mode(false); }; $('mTry').onclick = function () { mode(true); };
  function summary() {
    var first = M.open(base), out = [], used = [];
    function at(o) { return M.roomAt(base, o.x, o.y).name; }
    function plain(s, o) { var k = s.defs[o.def].kind; return k.station || k.role || k.sprite; }
    var before = first.items.slice(), after = state.items.slice();
    // things that did not move are settled first, then the nearest of the same kind counts as the one that moved
    after = after.filter(function (o) { var i = before.findIndex(function (q) { return q.x === o.x && q.y === o.y && plain(first, q) === plain(state, o); }); if (i < 0) return true; before.splice(i, 1); return false; });
    after.forEach(function (o) {
      var i = -1; before.forEach(function (q, n) { if (plain(first, q) === plain(state, o) && (i < 0 || Math.abs(q.x - o.x) + Math.abs(q.y - o.y) < Math.abs(before[i].x - o.x) + Math.abs(before[i].y - o.y))) i = n; });
      var label = name(state.defs[o.def].kind);
      if (i < 0) out.push('Added: ' + label + ', ' + at(o)); else { out.push('Moved: ' + label + ', ' + (at(before[i]) === at(o) ? at(o) : at(before[i]) + ' to ' + at(o))); before.splice(i, 1); }
    });
    before.forEach(function (o) { out.push('Removed: ' + M.label(first.defs[o.def].kind) + ', ' + at(o)); });
    state.defs.forEach(function (d, i) { var o = state.items.filter(function (q) { return q.def === i; })[0], w = first.defs[i]; if (!o) return; if (!w ? (d.kind.name || d.kind.text) : !M.same([d.kind.name, d.kind.text], [w.kind.name, w.kind.text])) out.push('Text: ' + name(d.kind) + ', ' + at(o)); });
    state.stations.forEach(function (s, i) { if (!M.same(s, base.stations[i])) out.push('Text: ' + s.name + ' station'); });
    Object.keys(TALKS).forEach(function (k) { if (state.talks[k] !== base.talks[k]) out.push('Text: ' + TALKS[k]); });
    return out;
  }
  function handover() {
    var p = M.problems(now);
    return 'Changes from the lab editor\n\n' + summary().map(function (t) { return '- ' + t; }).join('\n') + (p.length ? '\n\nStill to fix:\n' + p.map(function (t) { return '- ' + t; }).join('\n') : '') + '\n\n```json\n' + JSON.stringify(Object.assign({ base: LAB_BASE }, M.changes(base, now))) + '\n```\n';
  }
  function show(text, says) {
    $('outText').value = text; $('outSays').textContent = says; if (!$('out').open) $('out').showModal();
    function byHand() { $('outSays').textContent = 'Your browser did not allow copying. Select the text below, copy it, and paste it in the chat with Claude.'; $('outText').focus(); $('outText').select(); }
    try { navigator.clipboard.writeText(text).then(function () { $('outSays').textContent = 'Copied. ' + says; }, byHand); } catch (e) { byHand(); }
  }
  $('copy').onclick = function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); show(handover(), 'Paste it in the chat with Claude, who checks it and puts it on the site.'); };
  $('outCopy').onclick = function () { show($('outText').value, 'Paste it in the chat with Claude, who checks it and puts it on the site.'); };
  $('outClose').onclick = function () { $('out').close(); };
  window.addEventListener('keydown', function (e) {
    if (!$('lab').hidden) return;
    if (e.key === 'Escape' && placing) { stopPlacing(); hint(''); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); step(e.shiftKey ? future : past, e.shiftKey ? past : future); }
  });

  LabWorld.close();
  inspect(); fields(); refresh(); resize($('scroller').clientWidth >= 900 ? 2 : $('scroller').clientWidth >= 640 ? 1 : 2);
  // begin at the write-up room, where the student starts
  $('scroller').scrollTop = 1e6; $('scroller').scrollLeft = (LabWorld.floor.start[0] + 0.5) * T * zoom - $('scroller').clientWidth / 2;
  window.LabEditor = { state: function () { return state; }, now: function () { return now; }, handover: handover };   // for the tests
})();
