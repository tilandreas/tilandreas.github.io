/* FPLC 3D trainer: the page around the model. Tap a part to read about it, turn the valves and watch the liquid
   take another way, look inside the column, follow the liquid from bottle to tube, or look for parts in a quiz. */
(function () {
  'use strict';
  var L3 = window.Lab3D, Flow = window.Flow, PARTS = window.Words.PARTS, POSITIONS = window.Words.POSITIONS, TOUR = window.Words.TOUR,
    Inside = window.Inside, INSIDE = window.Words.INSIDE;
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag), k;
    if (attrs) for (k in attrs) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'class') e.className = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function p(text, cls) { return el('p', { text: text, 'class': cls || null }); }
  function btn(label, fn, cls) { return el('button', { type: 'button', 'class': 'btn' + (cls ? ' ' + cls : ''), text: label, onclick: fn }); }
  function link(label, fn) { return el('button', { type: 'button', 'class': 'linkbtn', text: label, onclick: fn }); }
  function row(kids) { return el('div', { 'class': 'row' }, kids); }

  var VIEW_NAMES = [['all', 'Whole bench'], ['front', 'Front panel'], ['valves', 'Valves'], ['monitors', 'Monitors'], ['pumps', 'Pumps'], ['bottles', 'Buffer bottles'],
    ['column', 'Column'], ['samplePump', 'Sample pump'], ['collector', 'Fraction collector'], ['waste', 'Waste']];
  var QUIZ = ['inletv', 'pumpA', 'pumpB', 'pmon', 'mixer', 'inj', 'colv', 'column', 'uv', 'cond', 'restrictor', 'outv', 'collector', 'spump', 'airsensor', 'waste', 'panel', 'rinse'];

  var app = { sel: null, pos: null, tour: null, quiz: null, inside: null, names: true };
  var lab = null;
  function startPos() { var r = {}, k; for (k in Flow.START) r[k] = Flow.START[k]; return r; }
  function calm() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function setView(name) { lab.view(name, 850); $('viewSel').value = VIEW_NAMES.some(function (v) { return v[0] === name; }) ? name : ''; }
  /* inside a sentence: "the injection valve", "the UV monitor" */
  function nameOf(id) { var n = PARTS[id].name; return 'the ' + (/^[A-Z][a-z]/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n); }
  /* on a phone the card scrolls under the model: bring the model to the top and the start of the card into sight below it */
  function reveal() {
    if (!window.matchMedia('(max-width: 999px)').matches) return;
    window.scrollTo({ top: $('work').getBoundingClientRect().top + window.scrollY, behavior: calm() ? 'auto' : 'smooth' });
  }

  var toastT = null;
  function toast(text, kind) {
    var t = $('toast');
    t.textContent = text; t.className = 'toast' + (kind ? ' ' + kind : ''); t.hidden = !text;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 6000);
  }

  /* ------------------------------------------------------------------ the liquid in the tubing */

  /* what stands in the tubing when nothing moves */
  var STILL = { inA2: 'water', inB1: 'b', ivB: 'b', pB: 'b', spIn: 'sample', spOut: 'sample', loop: 'sample', of: 'air', w1: 'air', w2: 'air' };
  function flowNow() { return Flow.trace(app.pos, L3.CHANNELS); }
  function paint() {
    var Q = L3.LIQ, k, way = flowNow(), on = way.tubes, moving = !!(app.sel || app.tour), pumps = {};
    for (k in app.pos) lab.setValve(k, app.pos[k]);
    if (app.tour) {
      on = {};
      TOUR.slice(0, app.tour.i + 1).forEach(function (s) { (s.seg || []).forEach(function (t) { on[t] = 'buffer'; }); });
      pumps.pumpA = app.tour.i >= 2;
    } else pumps[way.pump] = moving;
    for (k in Flow.TUBES) lab.paint(k, Q[on[k] || (app.tour ? 'air' : STILL[k] || 'buffer')], moving && !!on[k]);
    lab.light(app.tour ? TOUR[app.tour.i].seg || [] : app.sel ? Flow.around(app.sel).tubes : []);
    lab.setFlowing(moving, pumps);
  }

  /* ------------------------------------------------------------------ taps */

  function onPick(id) {
    $('vHint').hidden = true;
    if (app.tour) { if (id) toast('You are on the tour. Use Next to go on, or leave the tour to tap parts freely.'); return; }
    if (app.quiz && !app.quiz.done) { if (id) answer(id); return; }
    if (id) pick(id); else if (app.sel) { app.sel = null; render(); }
  }
  function pick(id) { app.quiz = null; app.inside = null; app.sel = id; render(); setView(PARTS[id].view); reveal(); }
  function home() { app.inside = null; app.sel = null; app.tour = null; app.quiz = null; render(); setView('all'); }

  /* the look inside the column covers the model; it starts again at its first step */
  function openInside(kind) { toast(''); app.sel = 'column'; app.inside = { kind: kind, i: 0, run: Inside.make(kind), key: '' }; insideStep(0); reveal(); }
  function insideStep(i) { var c = app.inside; c.i = i; c.run.begin(i); if (calm()) c.run.finish(); render(); focusCard(); }
  function closeInside() { app.inside = null; render(); setView('column'); focusCard(); }
  function drawInside(dt) {
    var c = app.inside, cv = $('insideCv'), w = cv.clientWidth, h = cv.clientHeight, r = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return;
    c.run.advance(dt);
    var key = [w, h, r, c.run.now()].join();
    if (key === c.key) return;                                          // nothing has moved
    c.key = key;
    if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    var g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0);
    Inside.draw(g, w, h, c.run, $('insideKey').offsetHeight + 4);
  }

  function tourGo(i) {
    if (i >= TOUR.length) { app.pos = startPos(); home(); return; }
    if (!app.tour) { app.pos = startPos(); app.pos.outv = 'frac'; }
    app.sel = null; app.quiz = null; app.tour = { i: Math.max(0, i) };
    render(); setView(PARTS[TOUR[app.tour.i].id].view); reveal();
  }

  function startQuiz() {
    var pool = QUIZ.slice(), order = [];
    while (order.length < 10) order.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    app.sel = null; app.pos = startPos(); app.quiz = { order: order, i: 0, right: 0, missed: false, show: null, done: false };
    render(); setView('all'); reveal();
  }
  function answer(id) {
    var q = app.quiz, want = q.order[q.i];
    if (id === want) {
      if (!q.missed) q.right++;
      q.i++; q.missed = false; q.show = null; q.done = q.i >= q.order.length;
      toast('Yes, that is ' + nameOf(want) + '.', 'good');
    } else { q.missed = true; q.show = want; toast('That is ' + nameOf(id) + '. The ring shows ' + nameOf(want) + '. Tap it to go on.'); }
    render();
  }

  /* ------------------------------------------------------------------ the card */

  function neighbours(label, ids) {
    if (!ids.length) return null;
    return el('div', { 'class': 'near' }, [el('span', { text: label })].concat(ids.map(function (id) { return btn(PARTS[id].name, function () { pick(id); focusCard(); }, 'chip'); })));
  }
  function wayText() {
    return flowNow().parts.map(function (id) { return PARTS[id].name; }).join(' → ');
  }
  function valveCard(id) {
    var now = POSITIONS[id].filter(function (x) { return x[0] === app.pos[id]; })[0];
    var group = el('div', { 'class': 'opts', role: 'group', 'aria-label': 'Position of ' + nameOf(id) });
    POSITIONS[id].forEach(function (x) {
      group.appendChild(el('button', { type: 'button', 'class': 'btn', 'data-pos': x[0], 'aria-pressed': x[0] === app.pos[id] ? 'true' : 'false', text: x[1],
        onclick: function () { app.pos[id] = x[0]; render(); $('panel').querySelector('[data-pos="' + x[0] + '"]').focus({ preventScroll: true }); } }));
    });
    return el('div', { 'class': 'valve' }, [el('h3', { text: 'Turn the valve' }), group,
      el('div', { role: 'status' }, [p(now[2]), p('The liquid now goes: ' + wayText() + '.', 'way')]),
      link('See it on the whole bench', function () { setView('all'); })]);
  }
  function partCard(box, id) {
    var pt = PARTS[id], near = Flow.around(id);
    if (id === 'syringe') near.after = ['inj'];
    box.appendChild(el('h2', { text: pt.name, tabindex: '-1' }));
    box.appendChild(p(pt.text));
    if (pt.bench) box.appendChild(el('p', { 'class': 'why' }, [el('b', { text: 'At the bench: ' }), pt.bench]));
    if (POSITIONS[id]) box.appendChild(valveCard(id));
    if (id === 'column') box.appendChild(row([btn('Look inside the column', function () { openInside('affinity'); }, 'primary')]));
    if (id === 'uv') box.appendChild(row([btn('See how a peak forms', function () { openInside('affinity'); }, 'primary')]));
    [neighbours('Comes from', near.before), neighbours('Goes to', near.after)].forEach(function (n) { if (n) box.appendChild(n); });
    box.appendChild(row([btn('Show the whole bench', home)]));
  }
  function insideCard(box) {
    var c = app.inside, I = INSIDE[c.kind], step = I.steps[c.i], last = c.i === I.steps.length - 1;
    box.appendChild(el('h2', { text: I.title, tabindex: '-1' }));
    box.appendChild(el('div', { 'class': 'opts', role: 'group', 'aria-label': 'Kind of column' }, Object.keys(INSIDE).map(function (k) {
      return el('button', { type: 'button', 'class': 'btn', 'aria-pressed': k === c.kind ? 'true' : 'false', text: INSIDE[k].name, onclick: function () { openInside(k); } });
    })));
    box.appendChild(el('h3', { text: 'Step ' + (c.i + 1) + ' of ' + I.steps.length + ': ' + step[0] }));
    box.appendChild(p(step[1]));
    box.appendChild(row([last ? btn('Play again', function () { openInside(c.kind); }, 'primary') : btn('Next: ' + I.steps[c.i + 1][0].toLowerCase(), function () { insideStep(c.i + 1); }, 'primary'), link('Back to the model', closeInside)]));
    box.appendChild(p('A drawing to show the idea. Beads and proteins are not to scale.', 'small'));
    var key = $('insideKey'); key.textContent = '';
    I.legend.forEach(function (x) { key.appendChild(el('li', null, [el('i', { style: 'background:' + Inside.COLOUR[x[0]] }), x[1]])); });
    $('insideCv').setAttribute('aria-label', I.title + ', step ' + (c.i + 1) + ': ' + step[1]);
  }
  function tourCard(box) {
    var i = app.tour.i, stop = TOUR[i], last = i === TOUR.length - 1;
    box.appendChild(p('Stop ' + (i + 1) + ' of ' + TOUR.length, 'kicker'));
    box.appendChild(el('h2', { text: PARTS[stop.id].name, tabindex: '-1' }));
    box.appendChild(p(stop.lead));
    box.appendChild(p(PARTS[stop.id].text));
    box.appendChild(row([i > 0 ? btn('Back', function () { tourGo(i - 1); focusCard(); }) : null,
      btn(last ? 'Finish the tour' : 'Next', function () { tourGo(i + 1); focusCard(); }, 'primary'), last ? null : link('Leave the tour', function () { tourGo(TOUR.length); focusCard(); })]));
  }
  function quizCard(box) {
    var q = app.quiz;
    if (q.done) {
      box.appendChild(el('h2', { text: 'You found ' + q.right + ' of ' + q.order.length + ' at the first tap', tabindex: '-1' }));
      box.appendChild(row([btn('Back to the parts', home, 'primary'), btn('Again, in a new order', startQuiz)]));
      return;
    }
    box.appendChild(p('Question ' + (q.i + 1) + ' of ' + q.order.length, 'kicker'));
    box.appendChild(el('h2', { text: 'Tap ' + nameOf(q.order[q.i]), tabindex: '-1' }));
    box.appendChild(p('The names are hidden. Turn and zoom the model until you find it.'));
    box.appendChild(row([btn('Show me', function () { q.missed = true; q.show = q.order[q.i]; render(); }), link('Stop the quiz', home)]));
  }
  function startCard(box) {
    box.appendChild(el('h2', { text: 'Tap any part', tabindex: '-1' }));
    box.appendChild(p('You will see what it does and what it is connected to. On the four valves you can change the position and watch the liquid take another way.'));
    box.appendChild(row([btn('Follow the liquid', function () { tourGo(0); }, 'primary'), lab.ok ? link('Quiz: find ten parts', startQuiz) : null]));
  }
  /* the button that was pressed is gone after a redraw: put a keyboard user back at the start of the card */
  function focusCard() { var h = $('panel').querySelector('h2'); if (h) h.focus({ preventScroll: true }); }

  function render() {
    var box = $('panel'), quiz = !!app.quiz && !app.quiz.done;
    box.textContent = '';
    document.body.classList.toggle('inside-on', !!app.inside); $('inside').hidden = !app.inside;
    if (app.inside) insideCard(box); else if (app.tour) tourCard(box); else if (app.quiz) quizCard(box); else if (app.sel) partCard(box, app.sel); else startCard(box);
    lab.select(app.tour ? TOUR[app.tour.i].id : app.sel);
    lab.hint(app.quiz && app.quiz.show ? [app.quiz.show] : []);
    lab.labels({ parts: app.names && !quiz, ports: quiz ? 'none' : 'auto' });
    $('namesBtn').setAttribute('aria-pressed', app.names && !quiz ? 'true' : 'false'); $('namesBtn').disabled = quiz;
    $('viewMeta').hidden = !!app.inside; $('pickRow').hidden = !!app.tour;
    paint();
  }

  /* ------------------------------------------------------------------ wiring and start-up */

  /* stands in for the model when there is no 3D view: the list and the cards still work */
  function stubLab() {
    var f = function () {}, o = { ok: false };
    ['view', 'zoom', 'hint', 'select', 'light', 'paint', 'setValve', 'labels', 'resize', 'invalidate', 'setFlowing', 'frame'].forEach(function (k) { o[k] = f; });
    return o;
  }
  function start() {
    var real = new L3.Lab($('gl'), $('labels3d')), Q = L3.LIQ, last = 0;
    lab = real.ok ? real : stubLab();
    if (!real.ok) { $('vFail').hidden = false; $('vHint').hidden = true; $('pickRow').open = true; document.body.classList.add('no3d'); }
    lab.onPick = onPick; lab.accept = function (id) { return !!PARTS[id]; };
    app.pos = startPos();

    [['Buffer', Q.buffer], ['Water', Q.water], ['Elution buffer', Q.b], ['Sample', Q.sample], ['Tubing of the part you picked', [12, 47, 56]]].forEach(function (x) {
      $('liquids').appendChild(el('li', null, [el('i', { style: 'background:rgb(' + x[1].join(',') + ')' }), x[0]]));
    });
    Object.keys(PARTS).sort(function (a, b) { return PARTS[a].name.localeCompare(PARTS[b].name); }).forEach(function (id) { $('pickSel').appendChild(el('option', { value: id, text: PARTS[id].name })); });
    window.Words.SOURCES.forEach(function (s) { $('srcList').appendChild(el('li', null, [el('a', { href: s.url, target: '_blank', rel: 'noopener', text: s.title })])); });
    $('viewSel').appendChild(el('option', { value: '', text: 'View…' }));
    VIEW_NAMES.forEach(function (v) { $('viewSel').appendChild(el('option', { value: v[0], text: v[1] })); });
    $('viewSel').value = 'all';
    $('viewSel').addEventListener('change', function () { if ($('viewSel').value) lab.view($('viewSel').value, 850); });
    $('namesBtn').addEventListener('click', function () { app.names = !app.names; render(); });
    $('zoomIn').addEventListener('click', function () { lab.zoom(0.8); }); $('zoomOut').addEventListener('click', function () { lab.zoom(1.25); });
    $('pickGo').addEventListener('click', function () { onPick($('pickSel').value); });
    $('toast').addEventListener('click', function () { toast(''); });
    $('gl').addEventListener('pointerdown', function () { $('vHint').hidden = true; }, { once: true });
    window.addEventListener('resize', function () { lab.invalidate(); });

    render();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { lab.invalidate(); });
    requestAnimationFrame(function frame(now) { var dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; if (app.inside) drawInside(dt); else { lab.resize(); lab.frame(now, dt); } requestAnimationFrame(frame); });
  }

  window.VLab = { app: app, pick: onPick, lab: function () { return lab; }, way: flowNow, inside: openInside };   // for the console and the tests
  /* three.js normally comes with the page. If that copy did not load, try a second source before giving up on the 3D view. */
  if (window.THREE) start();
  else {
    var sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'; sc.onload = start; sc.onerror = start;
    document.head.appendChild(sc);
  }
})();
