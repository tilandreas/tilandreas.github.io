/* The guided tour, one speech bubble at a time. The student chooses nothing: one button goes on, one goes back.
   A step is a list of beats. A beat is one bubble, and may bring
     pair   a good and a bad picture          tags   small labels pinned to things in the room
     shot   one large picture of your grid    act    a movement in the room, started by the button
   Everything has to fit on a small phone without scrolling; test/fit.js checks every beat. Keep the texts short. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, P = Model.PROTOCOL;
  var quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  function calm() { return quiet.matches; }
  function el(tag, props, kids) { var e = document.createElement(tag); for (var k in props) if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); (kids || []).forEach(function (c) { if (c) e.append(c); }); return e; }
  function deg(t) { return (t < 0 ? '−' : '') + Math.abs(Math.round(t)) + ' °C'; }
  function rnd() { return 1 + Math.floor(Math.random() * 99999); }

  /* ---------- the pictures ---------- */
  var LEVELS = { grid: 'Whole grid, 3 mm', square: 'One square, about 60 µm', hole: 'One hole, 1.2 µm', image: 'One image, 400 nm' };
  var KINDS = {
    good: { n: 'Good ice', ok: 1, o: { t: 36, wet: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Even grey. Every protein stands alone.' },
    fine: { n: 'A little thicker', ok: 1, o: { t: 48, wet: 1 }, l: ['image', 'hole'], s: 'Less contrast, but still easy to see.' },
    thick: { n: 'Too thick', o: { t: 150, wet: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Dark and grainy. The proteins are hidden.' },
    thin: { n: 'Too thin', o: { t: 9, wet: 1 }, l: ['hole', 'image'], s: 'The middle is empty. Proteins crowd at the edge.' },
    dry: { n: 'Dried out', o: { t: 0, wet: 1 }, l: ['hole', 'square', 'image'], s: 'Bright, empty holes. The water is gone.' },
    crystal: { n: 'Crystals', o: { t: 45, wet: 1, crystal: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Sharp patches and stripes. Frozen too slowly, or warmed up.' },
    uneven: { n: 'Uneven ice', o: { t: 38, wet: 0.2 }, l: ['square', 'grid'], s: 'A dark mound in each square. The grid repelled the water.' },
    broken: { n: 'Torn foil', o: { t: 38, wet: 1, broken: 1 }, l: ['grid', 'square'], s: 'White areas with ragged edges. The foil is gone.' },
    frost: { n: 'Frost', o: { t: 38, wet: 1, frost: 1 }, l: ['hole', 'image', 'square', 'grid'], s: 'Dark lumps on top. Water from the air landed here.' },
    clump: { n: 'Clumped protein', o: { t: 38, wet: 1, clump: 1 }, l: ['image', 'hole'], s: 'Good ice, but the proteins sit in heaps.' },
    few: { n: 'Too few proteins', o: { t: 36, wet: 1, few: 1 }, l: ['image', 'hole'], s: 'Good ice, but almost nothing in it.' }
  };
  function paint(c, level, o, seed, close) {               // close: twice as near, so that proteins show on a small card
    var z = close && level === 'image' ? 2 : 1, s = Ice.SIZE; if (z === 1) return Ice.paint(c, level, o, seed);
    var big = document.createElement('canvas'); Ice.paint(big, level, o, seed); c.width = c.height = s / z; c.getContext('2d').drawImage(big, s * 0.4, s * 0.25, s / z, s / z, 0, 0, s / z, s / z);
  }
  function card(id, level, text) {
    var k = KINDS[id], c = el('canvas', { role: 'img', 'aria-label': 'Simulated picture. ' + k.n + '. ' + k.s }); paint(c, level, k.o, rnd(), true);
    return el('figure', { className: 'card ' + (k.ok ? 'ok' : 'no') }, [c, el('figcaption', {}, [el('b', { textContent: k.ok ? 'Good' : 'Bad' }), ' ' + (text || k.n)])]);
  }

  /* ---------- the tour ---------- */
  var GRID = [24, 0.28, 21.0], TOUR = [
    { name: 'Hello', spot: 'room', beats: [
      { t: 'Hi! Let’s freeze a protein, so that an electron microscope can see it.', go: 'Start', tags: [['Plunge-freezer', [0, 50, 7]]] },
      { t: 'We want ice as clear as glass. Not crystals.', pair: [['good', 'image', 'like glass'], ['crystal', 'image', 'crystals']] }] },
    { name: 'Chamber', spot: 'freezer', beats: [
      { t: 'This chamber must be cold and damp. New filter paper goes in 20 minutes before.', tags: [['4 °C, 95 % humidity', [0, 41, 8]]] },
      { t: 'The water film is very thin. In dry air it is gone in a moment.', pair: [['good', 'hole', 'damp air'], ['dry', 'hole', 'dry air']] }] },
    { name: 'Ethane', spot: 'ethane', beats: [
      { t: 'Liquid nitrogen cools the ethane. We stop just before it turns solid.', cool: true, tags: [['', [0, 14.6, 2]], ['Liquid nitrogen', [-5.4, 11.2, 4.6]]] },
      { t: 'Cold ethane freezes water in an instant. Too warm, and crystals grow.', pair: [['good', 'image', 'cold'], ['crystal', 'hole', 'too warm']] },
      { t: 'Careful! Ethane burns skin and eyes, and catches fire. Wear safety glasses, and train first.', warn: true }] },
    { name: 'Glow discharge', spot: 'glow', beats: [
      { t: 'New grids repel water, like a waxed car. Charged gas fixes that.', go: 'Switch it on', at: [-46, 19.5, 5], during: 'The purple light is the charged gas.', act: function (d) { D('glow', d); }, tags: [['30 seconds', [-40, 7, 10]]] },
      { t: 'Now the water spreads evenly. Use the grids within 1 hour.', pair: [['good', 'square', 'treated'], ['uneven', 'square', 'untreated']] }] },
    { name: 'Pick up', spot: 'dish', beats: [
      { t: 'This is a grid. Its foil has tiny holes, and the protein will freeze in them.', tags: [['3 mm wide', [24, 0.28, 20.74]]] },
      { t: 'Hold only the rim! The foil tears at a touch.', pair: [['good', 'grid', 'whole'], ['broken', 'grid', 'torn']] },
      { t: 'Gently, by the rim.', go: 'Pick it up', at: [24, 0.28, 21.28], during: 'Into the damp chamber.', act: function (d) { D('hover'); D('pick', d); }, tags: [] }] },
    { name: 'Sample', spot: 'side', beats: [
      { t: 'A tiny drop of protein goes on the foil side. The tip must not touch the grid.', go: 'Add the drop', at: [3.4, 25.5, 4], during: 'The drop spreads over the whole grid.', act: function (d) { D('goTo', 'freezer', 1.2); D('pipette', d); }, tags: [['3 µL', [-1.5, 22.2, 3]]] },
      { t: 'The protein must be pure. Freezing cannot repair clumps.', pair: [['good', 'image', 'single'], ['clump', 'image', 'clumps']] }] },
    { name: 'Blot and plunge', spot: 'side', beats: [
      { t: 'Paper drinks the water for 3 seconds. Then the grid drops. Ready?', go: 'Blot and plunge', at: [2.6, 23.4, 3], act: plunge, tags: [['Filter paper', [-4.6, 27.4, 2]]] },
      { t: 'Frozen! Too much water left makes thick ice that hides the protein.', pair: [['good', 'image', 'just right'], ['thick', 'image', 'too thick']] },
      { t: 'Too little water, and the proteins are pushed to the edge.', pair: [['good', 'hole', 'just right'], ['thin', 'hole', 'too thin']] }] },
    { name: 'Store', spot: 'pool', beats: [
      { t: 'Now into the grid box. Stay low, in the cold gas.', go: 'Move it', at: [4.7, 13.4, 2.6], during: 'Low and quick.', act: function (d) { D('stow', d); }, tags: [] },
      { t: 'Lift it into the room, and frost lands on it.', pair: [['good', 'hole', 'kept low'], ['frost', 'hole', 'frost']] },
      { t: 'Keep it below −160 °C from now on. If it warms up, crystals grow and never go away.', pair: [['good', 'image', 'kept cold'], ['crystal', 'image', 'warmed']] }] },
    { name: 'Look', spot: 'scope', beats: [
      { t: 'Your grid is in the microscope. Let’s go closer and closer.', tags: [['Electron microscope', [24, 84, -140]]] },
      { t: 'The whole grid. Most squares are even and grey. Good!', shot: 'grid' },
      { t: 'One square. All the holes look alike.', shot: 'square' },
      { t: 'One hole. Clear ice, with protein everywhere.', shot: 'hole' },
      { t: 'And here they are! Each small ring is one apoferritin, 12 nm wide.', shot: 'image' },
      { t: 'Well done! Now see everything that can go wrong.', go: 'Good and bad ice', end: true }] }
  ];
  var BEATS = []; TOUR.forEach(function (s, i) { s.beats.forEach(function (b, k) { b.step = i; b.k = k; b.i = BEATS.length; b.done = s.beats.slice(0, k).some(function (x) { return x.act; }); BEATS.push(b); }); });
  /* where the camera stands once a movement is over */
  var AFTER = { 'Pick up': 'freezer', Sample: 'grid', 'Blot and plunge': 'splash' };

  var S = { at: 0 }, run = 0, timer = 0, seed = rnd(), room = new Room($('gl'), $('labels'), calm);
  if (!room.ok) document.body.classList.add('no3d');
  /* without WebGL the movements are skipped and the texts still work */
  function D(name) { var a = [].slice.call(arguments, 1); if (room.ok) return room[name].apply(room, a); a.reverse().some(function (f) { if (typeof f === 'function') { f(); return true; } }); }

  function say(text, warn) { $('words').textContent = text; $('bubble').classList.toggle('warn', !!warn); if (!calm()) { $('bubble').classList.remove('pop'); void $('bubble').offsetWidth; $('bubble').classList.add('pop'); } }
  function cards(list) { var c = $('cards'); c.textContent = ''; c.className = list.length === 1 ? 'one' : ''; list.forEach(function (x) { c.append(x); }); frame(); }
  /* the room moves up, so that what matters is never behind the bubble */
  function frame() { room.pad = $('ui').offsetHeight + 8; room.head = $('top').offsetHeight; }
  function buttons(go, act) { var n = $('next'), b = $('back'); n.hidden = !go; n.textContent = go || ''; n.onclick = act || null; b.hidden = !go || S.at === 0; }
  function pins(list, hot) { return room.ok ? room.hot((list || []).map(function (t) { return { label: t[0], at: t[1], tag: true }; }).concat(hot || [])) : []; }

  function pose(s, done) {
    var n = s + (done ? 1 : 0);                            // how far the grid has come
    if (room.ok) room.pose({ closed: n > 4 && n < 8, held: n > 4 && n < 8, drop: n === 6, pool: n === 7 });
    tablet(s < 2 ? null : P.eth);
  }
  /* fresh: the room is not already in the right state, because we came from another step or went back */
  function show(i, fresh) {
    clearInterval(timer); var mine = ++run, b = BEATS[i], s = TOUR[b.step]; S.at = i; save();
    if (fresh) { pose(b.step, b.done); D('goTo', b.done && AFTER[s.name] || s.spot, i ? 1.3 : 0.01); }
    progress(b.step); say(b.t, b.warn);
    cards(b.pair ? b.pair.map(function (p) { return card.apply(null, p); }) : b.shot ? [shot(b.shot)] : []);
    var label = b.go || (b.pair || b.shot ? 'Got it' : 'Next');
    function next() {
      if (mine !== run) return; clearInterval(timer);
      if (b.end) return library();
      if (!b.act) return go(i + 1);
      mine = ++run; buttons(null); pins([]); cards([]); if (b.during) say(b.during); frame();
      b.act(function () { if (mine === run) go(i + 1); });
    }
    function go(k) { show(k, BEATS[k].step !== b.step); }
    buttons(label, next); frame();
    var nodes = pins(b.tags, b.act ? [{ label: b.go, at: b.at, act: next }] : []);
    if (b.cool) cool(nodes[0]);
    if (i) $('next').focus({ preventScroll: true });
  }
  function back() { if (S.at) show(S.at - 1, true); }
  function shot(level) {
    var c = el('canvas', { role: 'img', 'aria-label': 'Simulated picture of your grid: ' + LEVELS[level] }); paint(c, level, { t: Model.thickness(P.blot, P.hum).t, wet: 1 }, seed);
    return el('figure', { className: 'card' }, [c, el('figcaption', { textContent: LEVELS[level] })]);
  }
  function progress(at) {
    $('name').textContent = TOUR[at].name; var ol = $('steps'); ol.textContent = ''; ol.setAttribute('aria-label', 'Step ' + (at + 1) + ' of ' + TOUR.length);
    TOUR.forEach(function (t, k) { ol.append(el('li', { className: k < at ? 'done' : k === at ? 'now' : '' })); });
  }

  /* the ethane cools by itself and stops at the right place */
  function cool(tag) {
    var T = calm() || !room.ok ? P.eth : -110, t0 = performance.now();
    function put() { if (tag) { tag.textContent = 'Ethane ' + deg(T); tag.classList.toggle('ready', T <= P.eth); } tablet(T); } put();
    if (T > P.eth) timer = setInterval(function () { var n = performance.now(); T = Math.max(P.eth, T - Math.min(0.3, (n - t0) / 1000) * 18); t0 = n; if (T <= P.eth) clearInterval(timer); put(); }, 100);
  }
  function plunge(done) {
    var o = Model.thickness(P.blot, P.hum), c = el('canvas', { width: 720, height: 200, className: 'film', role: 'img', 'aria-label': 'One hole from the side: the water film gets thinner' });
    if (!room.ok) return done();
    cards([el('figure', { className: 'card side' }, [c, el('figcaption', { textContent: 'One hole from the side' })])]); Ice.film(c, 270); say('The paper drinks …'); frame();
    var was = '';
    room.blotAndPlunge(P.blot, Model.WAIT, function (ph, k) {
      if (ph === 'blot') Ice.film(c, 270 * Math.pow(o.after / 270, k));
      if (ph === 'wait') Ice.film(c, o.after + (o.t - o.after) * k);
      if (ph !== was && ph !== 'blot') say(ph === 'wait' ? 'Paper away …' : 'Plunge! In real life this is faster than you can blink.'); was = ph;
    }, done);
  }
  function tablet(eth) {
    if (!room.ok) return; room.ethane(eth === null ? -110 : eth);
    room.screen(function (c, w, h) {
      c.fillStyle = '#082730'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle';
      [['Chamber', P.temp + ' °C'], ['Humidity', P.hum + ' %'], ['Blot time', P.blot.toFixed(1) + ' s'], ['Ethane', eth === null ? 'off' : deg(eth)]].forEach(function (r, i) {
        var y = 58 + i * 101; c.fillStyle = '#103f4b'; c.fillRect(20, y - 42, w - 40, 84);
        c.fillStyle = '#a9d5de'; c.font = '400 38px Outfit, sans-serif'; c.textAlign = 'left'; c.fillText(r[0], 46, y); c.fillStyle = '#fff'; c.font = '600 46px Outfit, sans-serif'; c.textAlign = 'right'; c.fillText(r[1], w - 46, y);
      });
    });
  }

  /* ---------- good and bad ice: one picture at a time ---------- */
  var ids = Object.keys(KINDS), at = 0, turn = 0;
  function library() { at = turn = 0; $('book').hidden = false; room.paused = true; page(); $('fwd').focus({ preventScroll: true }); }
  function page() {
    var k = KINDS[ids[at]], l = k.l[turn % k.l.length], c = $('pic'); paint(c, l, k.o, rnd()); c.setAttribute('aria-label', 'Simulated picture. ' + k.n);
    $('frame').className = k.ok ? 'ok' : 'no'; $('kind').textContent = k.ok ? 'Good' : 'Bad'; $('what').textContent = k.n; $('sign').textContent = k.s; $('zoom').textContent = LEVELS[l]; $('num').textContent = at + 1 + ' of ' + ids.length;
  }
  $('fwd').onclick = function () { at = (at + 1) % ids.length; turn = 0; page(); };
  $('prev').onclick = function () { at = (at + ids.length - 1) % ids.length; turn = 0; page(); };
  $('more').onclick = function () { turn++; page(); };
  $('leave').onclick = function () { $('book').hidden = true; room.paused = false; if (BEATS[S.at].end) { seed = rnd(); show(0, true); } };
  $('ice').onclick = library;
  $('back').onclick = back;

  /* ---------- sources, in three short pages ---------- */
  function tab(n) { [].forEach.call($('sources').querySelectorAll('section'), function (s, i) { s.hidden = i !== n; }); [].forEach.call($('tabs').children, function (b, i) { b.setAttribute('aria-pressed', i === n); }); }
  [].forEach.call($('tabs').children, function (b, i) { b.onclick = function () { tab(i); }; });
  $('about').onclick = function () { tab(0); $('sources').showModal(); }; $('shut').onclick = function () { $('sources').close(); };

  /* ---------- start ---------- */
  function save() { var h = window.claude && window.claude.hot; if (h && h.snapshot && !save.on) { save.on = true; h.snapshot(function () { return S; }); } }
  window.addEventListener('resize', frame);
  function boot(d) { show(d && BEATS[d.at] ? d.at : 0, true); document.body.classList.add('ready'); }
  window.game = { state: function () { return S; }, room: room, beats: BEATS, show: show };        // for the tests
  Ice.load($('sprites').src, function () { var h = window.claude && window.claude.hot; if (h && h.ready) h.ready(boot); else boot(h && h.data); });
})();
