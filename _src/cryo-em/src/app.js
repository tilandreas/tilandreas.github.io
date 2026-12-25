/* The game: eight steps, what the student chose, and the screens on top of the 3D room.
   Every action has a plain button in the panel; the gold labels in the room do the same thing. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  function calm() { return quiet.matches; }
  function el(tag, props, kids) { var e = document.createElement(tag); for (var k in props) if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); (kids || []).forEach(function (c) { if (c) e.append(c); }); return e; }
  function btn(text, act, cls) { return el('button', { type: 'button', className: 'btn ' + (cls || ''), textContent: text, onclick: act }); }

  var STEPS = [['setup', 'Settings'], ['ethane', 'Ethane'], ['glow', 'Glow discharge'], ['pick', 'Pick up'], ['sample', 'Sample'], ['freeze', 'Freeze'], ['store', 'Store'], ['look', 'Look']];
  var NAMES = {}; STEPS.forEach(function (s, i) { NAMES[s[0]] = { name: s[1], i: i }; });
  var FRESH = { step: 'start', hum: 60, blot: 1, eth: null, glow: null, pick: null, warm: null, runs: [], seed: 11, redo: false };
  var S = Object.assign({}, FRESH, { runs: [] }), timer = 0, serial = 0;
  var room = new Room($('gl'), $('labels'), calm);
  if (!room.ok) document.body.classList.add('no3d');
  /* without WebGL the movements are skipped and the texts still work */
  function D(name) { var a = [].slice.call(arguments, 1); if (room.ok) return room[name].apply(room, a); a.reverse().some(function (f) { if (typeof f === 'function') { f(); return true; } }); }

  /* ---------- the panel ---------- */
  function panel(o) {
    var p = $('panel'); p.textContent = '';
    var h = el('h2', { tabIndex: -1, textContent: o.title }); p.append(h);
    (o.text || []).forEach(function (t) { p.append(el('p', { textContent: t })); });
    (o.body || []).forEach(function (b) { p.append(b); });
    if (o.acts) p.append(el('div', { className: 'acts' }, o.acts));
    if (o.why) p.append(el('details', {}, [el('summary', { textContent: o.ask || 'Why?' })].concat(o.why.map(function (t) { return el('p', { textContent: t }); }))));
    p.scrollTop = 0; if (o.focus !== false && S.step !== 'start') h.focus({ preventScroll: true });
    steps();
  }
  function busy(title, text, body) { D('hot', []); panel({ title: title, text: [text], body: body, focus: false }); }
  function steps() {
    var at = S.step === 'start' ? -1 : NAMES[S.step].i, ol = $('steps'); ol.textContent = '';
    STEPS.forEach(function (s, i) { ol.append(el('li', { className: i < at ? 'done' : i === at ? 'now' : '' }, [el('span', { textContent: s[1] })])); });
    var now = ol.children[Math.max(0, at)]; if (now) ol.scrollLeft = now.offsetLeft - 60;
    $('count').textContent = S.runs.length ? 'Grid ' + (S.runs.length + (S.step === 'look' ? 0 : 1)) : 'Grid 1';
  }
  function next(id) { clearInterval(timer); S.step = id; serial++; save(); $('monitor').hidden = true; room.paused = false; if (room.ok) room.pose(pose(id)); draw[id](); }
  function after(id) { return function () { if (S.redo) { S.redo = false; next('sample'); } else next(id); }; }     // a new grid with one thing changed goes straight to the sample
  function pose(id) { var i = id === 'start' ? 0 : NAMES[id].i; return { closed: i > 3, held: i > 3, drop: i === 5, wet: S.glow === 'now' ? 1 : 0.3, torn: i > 3 && S.pick === 'middle', pool: i > 5 }; }
  function tablet() {
    if (!room.ok) return;
    room.ethane(S.eth === null ? -120 : S.eth);
    room.screen(function (c, w, h) {
      c.fillStyle = '#082730'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle';
      [['Chamber', '4 °C'], ['Humidity', S.hum + ' %'], ['Blot time', S.blot.toFixed(1) + ' s'], ['Ethane', S.eth === null ? 'off' : Math.round(S.eth) + ' °C']].forEach(function (r, i) {
        var y = 58 + i * 101; c.fillStyle = '#103f4b'; c.fillRect(20, y - 42, w - 40, 84);
        c.fillStyle = '#a9d5de'; c.font = '400 38px Outfit, sans-serif'; c.textAlign = 'left'; c.fillText(r[0], 46, y); c.fillStyle = '#fff'; c.font = '600 46px Outfit, sans-serif'; c.textAlign = 'right'; c.fillText(r[1], w - 46, y);
      });
    });
  }
  function slider(id, label, min, max, step, unit, value, set) {
    var out = el('output', { textContent: (step < 1 ? value.toFixed(1) : value) + unit }), i = el('input', { type: 'range', id: id, min: min, max: max, step: step }); i.value = value;
    i.oninput = function () { set(+i.value); out.textContent = (step < 1 ? (+i.value).toFixed(1) : i.value) + unit; i.setAttribute('aria-valuetext', out.textContent); tablet(); save(); };
    return el('div', { className: 'slide' }, [el('label', { htmlFor: id, textContent: label }), out, i]);
  }

  /* ---------- the steps ---------- */
  var draw = {
    start: function () {
      tablet(); D('set', 'room');
      D('hot', [{ id: 'freezer', label: 'Plunge-freezer', at: [0, 52, 6], act: begin }]);
      panel({ title: 'Freeze your first grid', text: ['You have a tube of purified apoferritin, a round, hollow protein 12 nm wide. Your job is to freeze it in a film of ice so thin that electrons can pass through it.', 'You make the choices. At the end you look at your grid and find out what they did. Most first grids fail, and that is fine: you find the cause, change it and freeze another one.'],
        acts: [btn('Start', begin, 'main'), btn('Good and bad ice', library)], why: ['Drag in the picture to look around. Tap a gold label, or use the buttons here. Both do the same.'], ask: 'How do I move?' });
      function begin() { next('setup'); }
    },
    setup: function () {
      tablet(); D('goTo', 'screen'); D('hot', []);
      panel({ title: 'Set up the machine', text: ['Filter paper will touch the wet grid and drink away almost all of the water. Then the grid waits about a second before it drops. Choose how long the paper touches, and how damp the air in the chamber is.'],
        body: [slider('hum', 'Humidity in the chamber', 40, 95, 5, ' %', S.hum, function (v) { S.hum = v; }), slider('blot', 'Blot time', 0.5, 8, 0.5, ' s', S.blot, function (v) { S.blot = v; })],
        acts: [btn('Use these settings', after('ethane'), 'main')],
        why: ['Longer blotting leaves a thinner film. You want ice only a little thicker than the protein: thick ice hides it, and ice that is too thin pushes it out.', 'The film is so thin that drying matters. At 4 °C and 90 % humidity it loses about 10 nm of water every second. In dry air it loses more, and the salt left behind gets stronger.', 'The chamber is kept at 4 °C here. Real machines need about 20 minutes to get the paper and the air damp.'] });
    },
    ethane: function () {
      if (S.eth === null) S.eth = -120;
      var mode = 'cool', T = -120, t0 = performance.now(), read = el('strong', { className: 'temp' }), say = el('p', { className: 'note', role: 'status' }), needle = el('i', {});
      S.eth = T; tablet(); D('goTo', 'ethane'); D('hot', [{ id: 'ethane', label: 'Hold here', at: [0, 17, 2], act: hold }]);
      var bHold = btn('Hold at this temperature', hold, 'main'), bGo = btn('Use this ethane', after('glow'), 'main'), bCool = btn('Cool more', function () { mode = 'cool'; show(); }), bWarm = btn('Warm it a little', function () { mode = 'warm'; show(); });
      panel({ title: 'Cool the ethane', text: ['Liquid nitrogen around the cup is cooling the ethane. The colder the ethane, the faster your grid freezes. But ethane itself turns solid at about −183 °C. Stop just before that.'],
        body: [el('div', { className: 'gauge' }, [read, el('div', { className: 'bar' }, [needle])]), say], acts: [bHold, bCool, bWarm, bGo],
        why: ['Water has to cool faster than about 100 000 °C each second. Then the molecules stop before they can line up into crystals, and the ice is like glass. This is called vitreous ice.', 'Liquid nitrogen is colder than ethane but does this job badly. It boils where the grid touches it, and the gas works like a blanket.', 'In the real lab: liquid ethane causes severe burns and burns easily, and nitrogen gas can push the air out of a room. Wear eye protection, and only do this after training.'] });
      function hold() { if (mode !== 'hold' && T > -183.2) { mode = 'hold'; show(); } }
      function show() {
        read.textContent = '−' + Math.abs(Math.round(T)) + ' °C'; needle.style.left = Math.max(0, Math.min(100, (-T - 110) / 80 * 100)) + '%'; S.eth = Math.round(T * 10) / 10; tablet();
        var ice = T <= -183.2; bHold.hidden = mode !== 'cool' || ice; bCool.hidden = mode !== 'hold' || ice; bWarm.hidden = !ice || mode === 'warm'; bGo.hidden = mode !== 'hold' || ice;
        say.textContent = ice && mode !== 'warm' ? 'The ethane has frozen solid. A grid would crash into it.' : mode === 'hold' ? 'The temperature is steady.' : mode === 'warm' ? 'Warming …' : 'Cooling …';
      }
      show(); clearInterval(timer);
      timer = setInterval(function () {
        var now = performance.now(), dt = Math.min(0.3, (now - t0) / 1000); t0 = now;
        if (mode === 'cool') { T = Math.max(-184, T - dt * (T > -165 ? 9 : 4)); if (T <= -183.9 && mode === 'cool') mode = 'solid'; show(); }
        if (mode === 'warm') { T += dt * 3; if (T >= -180) mode = 'hold'; show(); }
      }, 100);
    },
    glow: function () {
      tablet(); D('goTo', 'glow'); D('hot', [{ id: 'glow', label: 'Glow discharge', at: [-46, 26, -4], act: now }]);
      panel({ title: 'Prepare the grid surface', text: ['A new grid repels water, a bit like a waxed car. A glow discharger fills its chamber with electrically charged gas, which cleans the surface and makes water spread on it. What do you do?'],
        acts: [btn('Treat the grids now', now, 'main'), btn('Use a grid treated yesterday', function () { S.glow = 'old'; after('pick')(); }), btn('Skip it, the grids are new', function () { S.glow = 'none'; after('pick')(); })],
        why: ['The effect fades, because the surface collects dirt from the air again. One published protocol says to use treated grids within an hour. That is why you do this last, when the machine and the ethane are ready.', 'The time and power depend on the instrument and the grid type, so this step has no number here.'] });
      function now() { S.glow = 'now'; busy('Glow discharging', 'The purple light is the charged gas. The grids lie on a glass slide with the foil side up.'); D('glow', after('pick')); }
    },
    pick: function () {
      tablet(); D('goTo', 'dish', 1.6); D('hover'); D('hot', [{ label: 'Rim', at: [24, 0.28, 21.3], act: rim }, { label: 'Middle', at: [24, 0.28, 20.72], act: mid }]);
      panel({ title: 'Pick up a grid', text: ['The grid is a copper disc 3 mm wide with many small square windows. A foil full of tiny holes lies across them. Your protein will be frozen in those holes. Where do you grip the grid?'],
        acts: [btn('By the rim', rim), btn('In the middle, for a firm hold', mid)], why: ['Hold a grid with sharp, straight tweezers. Check it under a light microscope first: a bent grid is damaged even more when it hits the ethane.'], ask: 'What else should I know?' });
      function rim() { grab('rim'); } function mid() { grab('middle'); }
      function grab(w) { if (S.busy === serial) return; S.busy = serial; S.pick = w; busy('Into the machine', 'The tweezers hang in the machine, and the damp chamber closes around them.'); D('pick', w, after('sample')); }
    },
    sample: function () {
      tablet(); D('goTo', 'side'); D('hot', [{ id: 'freezer', label: 'Add 3 µL', at: [3.4, 25.5, 4], act: add }]);
      panel({ title: 'Add the sample', text: ['The pipette goes in through a small port in the side of the chamber. A 3 µL drop holds far more protein than you need. Almost all of it will end up in the paper.'], acts: [btn('Add 3 µL of apoferritin', add, 'main')],
        why: ['Published protocols for this kind of machine use between 3 and 8 µL.', 'The tube holds 8 mg/mL in this game, so there are about 400 particles in each square micrometre of 40 nm thick ice. In a real project you try several concentrations.'], ask: 'How much protein is that?' });
      function add() { if (S.busy === serial) return; S.busy = serial; busy('Adding the sample', S.glow === 'now' ? 'The drop spreads out flat over the whole grid.' : 'The drop stays round, like rain on a waxed car. Remember that when you look at the ice.'); D('goTo', 'freezer', 1.2); D('pipette', S.glow === 'now' ? 1 : 0.3, function () { next('freeze'); }); }
    },
    freeze: function () {
      tablet(); D('goTo', 'side', 1.2); D('hot', [{ id: 'freezer', label: 'Blot and plunge', at: [2.4, 23.4, 3], act: go }]);
      panel({ title: 'Blot and plunge', text: ['Now it goes fast. The paper touches the grid for ' + S.blot.toFixed(1) + ' seconds, pulls back, and the grid drops into the ethane.'], acts: [btn('Blot and plunge', go, 'main')],
        why: ['The machine does this by itself, because a hand is never this even. Many people start it with a foot pedal, so that both hands stay free.'], ask: 'Why does a machine do this?' });
      function go() {
        if (S.busy === serial) return; S.busy = serial;
        var o = Model.thickness(S.blot, S.hum), c = el('canvas', { width: 720, height: 260, className: 'film', role: 'img', 'aria-label': 'Side view of the water film in one hole, getting thinner' }), cap = el('p', { className: 'note', textContent: 'One hole from the side, enlarged: water in blue, protein in white, foil in gold.' });
        busy('Blotting', 'The paper drinks the water from the drop.', [c, cap]); Ice.film(c, 400);
        var h = $('panel').querySelector('h2'), p = $('panel').querySelector('p');
        function tick(ph, k) {
          if (ph === 'blot') { h.textContent = 'Blotting'; Ice.film(c, 400 * Math.pow(o.after / 400, k)); }
          if (ph === 'wait') { h.textContent = 'Paper away'; p.textContent = 'For about a second the film stands in the air, and water leaves it.'; Ice.film(c, o.after + (o.t - o.after) * k); }
          if (ph === 'plunge') { h.textContent = 'Plunge!'; p.textContent = 'Slow motion. The real drop is over in the blink of an eye, and the water is solid in less than a thousandth of a second.'; Ice.film(c, o.t); }
        }
        if (!room.ok) { tick('wait', 1); return next('store'); }
        room.blotAndPlunge(S.blot, Model.WAIT, S.glow === 'now' ? 1 : 0.3, tick, function () { next('store'); });
      }
    },
    store: function () {
      tablet(); D('goTo', 'pool', 1.3); D('hot', [{ id: 'ethane', label: 'Grid box', at: [4.7, 13.4, 2.6], act: cold }]);
      panel({ title: 'Move it to the grid box', text: ['Your grid is frozen and sits in the ethane. The gold grid box waits next to it, in liquid nitrogen. The cold gas between them is all that protects the grid on the way. How do you move it?'],
        acts: [btn('Low and quick, straight into the box', cold), btn('Lift it into the light and check it first', warm)], why: ['The grid must stay below −160 °C from now on, in the box, in the storage tank and in the microscope. The grid is tiny, so it warms up almost at once.'], ask: 'How cold must it stay?' });
      function cold() { stow(false); } function warm() { stow(true); }
      function stow(w) {
        if (S.busy === serial) return; S.busy = serial; S.warm = w;
        busy(w ? 'Checking the grid' : 'Into the box', w ? 'It looks fine to the eye. Now it goes into the box.' : 'It stays in the cold gas the whole way.');
        D('stow', w, function () { S.seed = 1 + Math.floor(Math.random() * 9999); S.runs.push({ hum: S.hum, blot: S.blot, eth: S.eth, glow: S.glow, pick: S.pick, warm: S.warm, seed: S.seed }); next('look'); });
      }
    },
    look: function () { S.redo = false; if (room.ok) { room.set('scope'); room.hot([]); } panel({ title: 'Your grid is in the microscope', text: ['The images are on the monitor.'], acts: [btn('Show the images', result, 'main')], focus: false }); result(); }
  };

  /* ---------- the monitor: your grid ---------- */
  var LEVELS = [['grid', 'The whole grid', '3 mm'], ['square', 'One square', 'about 60 µm'], ['hole', 'One hole', '1.2 µm'], ['image', 'One image', '400 nm']];
  var CAUSE = {
    crystal: function (f) { return f.step === 'store' ? ['You lifted the frozen grid out of the cold gas. Above about −160 °C the glassy ice turns into crystals, and it does not turn back.', 'Keep it low and cold'] : ['The ethane was only at ' + Math.round(S.eth).toString().replace('-', '−') + ' °C. The water cooled too slowly and had time to form crystals.', 'Cool the ethane further']; },
    uneven: function () { return [S.glow === 'none' ? 'The grid was never treated, so the water pulled together in the middle of each square.' : 'The grid was treated yesterday and the effect had faded, so the water pulled together in the middle of each square.', 'Treat the grid again']; },
    broken: function () { return ['The tweezers gripped the foil in the middle of the grid and tore it.', 'Pick up a new grid']; },
    dry: function () { return ['After blotting there were ' + nm('after') + ' nm of water left. At ' + S.hum + ' % humidity about ' + nm('lost') + ' nm dries away in the second before the plunge, so nothing remained. Keep the air damper, or blot for a shorter time.', 'Change the settings']; },
    thin: function () { return ['The film ended at about ' + nm('t') + ' nm. The protein is 12 nm wide, so it was squeezed out of the middle of the holes. Blot for a shorter time, or keep the air damper.', 'Change the settings']; },
    thick: function () { return ['The film ended at about ' + nm('t') + ' nm, five or more proteins deep. They lie on top of each other and fade into the ice. Blot for longer.', 'Change the settings']; }
  };
  function nm(k) { return Math.round(Model.thickness(S.blot, S.hum)[k]); }
  function shots(out, seed) {
    return el('div', { className: 'shots' }, LEVELS.map(function (l) { var c = el('canvas', { role: 'img', 'aria-label': 'Simulated image: ' + l[1] }); Ice.paint(c, l[0], out, seed); return el('figure', {}, [c, el('figcaption', {}, [el('b', { textContent: l[1] }), ' ' + l[2]])]); }));
  }
  function open(title) { D('hot', []); room.paused = true; var m = $('screen'); m.textContent = ''; m.append(el('h2', { tabIndex: -1, textContent: title })); $('monitor').hidden = false; $('monitor').scrollTop = 0; m.firstChild.focus({ preventScroll: true }); return m; }
  function result() {
    var last = S.runs[S.runs.length - 1], out = Model.freeze(last), m = open('Your grid under the microscope'), told = el('div', { className: 'told', 'aria-live': 'polite' });
    m.append(el('p', { textContent: 'Four steps closer, from the whole grid to a single image. Simulated from the choices you made.' }), shots(out, last.seed));
    var ids = ['good', 'thick', 'thin', 'dry', 'crystal', 'uneven', 'broken'], true_ = out.good ? ['good'] : out.found.map(function (f) { return f.id; });
    var ask = el('div', { className: 'ask' }, [el('h3', { textContent: 'What do you see?' }), el('div', { className: 'opts' }, ids.map(function (id) { return btn(Model.ISSUES[id], function () { tell(id, this); }); }))]);
    m.append(ask, told, el('p', { className: 'acts' }, [btn('Compare with good and bad ice', library)]));
    function tell(id, b) {
      var right = true_.indexOf(id) > -1; ask.querySelectorAll('button').forEach(function (x, i) { x.disabled = true; if (true_.indexOf(ids[i]) > -1) x.classList.add('right'); }); if (!right) b.classList.add('wrong');
      told.textContent = '';
      if (out.good) {
        told.append(el('h3', { textContent: right ? 'Yes. This is a grid worth keeping.' : 'This one is actually good.' }), el('p', { textContent: 'The ice is clear and about ' + Math.round(out.t) + ' nm thick. The proteins lie side by side, and most squares are whole. A few squares are always thicker, thinner or torn, and you simply collect somewhere else.' }),
          el('p', { textContent: S.runs.length === 1 ? 'And on your first grid. That hardly ever happens at the real bench.' : 'It took you ' + S.runs.length + ' grids. That is a normal day.' }), el('div', { className: 'acts' }, [btn('Freeze another from the beginning', function () { S = Object.assign({}, FRESH, { runs: [] }); next('start'); }, 'main'), btn('Practise telling good from bad', library)]));
      } else {
        told.append(el('h3', { textContent: right ? (out.found.length > 1 ? 'Right, and there is more.' : 'Right.') : 'Not quite.' }));
        out.found.forEach(function (f) { var c = CAUSE[f.id](f); told.append(el('div', { className: 'cause' }, [el('h4', { textContent: Model.ISSUES[f.id] }), el('p', { textContent: c[0] }), btn(c[1], function () { fix(f.step); }, 'main')])); });
        told.append(el('p', { className: 'note', textContent: out.found.length > 1 ? 'You can only fix one thing at a time. Which one would you start with?' : 'Your other choices stay as they were.' }));
      }
      told.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    }
    function fix(step) { S.redo = step !== 'store'; if (step === 'store') return next('sample'); next(step); }
  }

  /* ---------- the monitor: good and bad ice ---------- */
  var KINDS = [
    { n: 'Good ice', ok: 1, o: { t: 36, wet: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Even grey, and each protein stands alone and clear.', c: 'Collect here.' },
    { n: 'Good, a little thicker', ok: 1, o: { t: 48, wet: 1 }, l: ['image', 'hole'], s: 'Slightly less contrast, but the proteins are easy to see.', c: 'Still thin enough. Collect here.' },
    { n: 'Too thick', o: { t: 150, wet: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Dark and grainy. Proteins are faint and lie over each other.', c: 'Too little blotting.' },
    { n: 'Too thin', o: { t: 9, wet: 1 }, l: ['hole', 'image'], s: 'A bright, empty middle with proteins crowded at the edge.', c: 'Too much blotting, or air that was too dry.' },
    { n: 'Dried out', o: { t: 0, wet: 1 }, l: ['hole', 'square', 'image'], s: 'Very bright, empty holes. Only salt and debris on the edges.', c: 'The film disappeared before the plunge.' },
    { n: 'Crystalline ice', o: { t: 45, wet: 1, crystal: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Sharp patches and stripes with hard edges.', c: 'Cooled too slowly, or warmed up later.' },
    { n: 'Uneven ice', o: { t: 38, wet: 0.2 }, l: ['square', 'grid'], s: 'A dark mound in the middle of each square and dry edges.', c: 'The surface did not take the water. Glow discharge again.' },
    { n: 'Broken squares', o: { t: 38, wet: 1, broken: 1 }, l: ['grid', 'square'], s: 'Pure white areas with ragged edges, where the foil is gone.', c: 'Rough handling with the tweezers.' },
    { n: 'Frost on top', o: { t: 38, wet: 1, frost: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Separate dark lumps with bright outlines on otherwise good ice.', c: 'Water from the air landed on the cold grid. A few are normal. Many are not.' },
    { n: 'Clumped protein', o: { t: 38, wet: 1, clump: 1 }, l: ['image', 'hole'], s: 'The ice is fine, but the proteins sit in heaps.', c: 'A sample problem. Freezing again will not solve it.' },
    { n: 'Too few particles', o: { t: 36, wet: 1, few: 1 }, l: ['image', 'hole'], s: 'Good, clear ice with almost nothing in it.', c: 'The sample is too dilute, or the protein stuck to the foil.' }
  ];
  var LV = {}; LEVELS.forEach(function (l) { LV[l[0]] = l; });
  function rnd(n) { return Math.floor(Math.random() * n); }
  function library() {
    var m = open('Good and bad ice'), hit = 0, all = 0, was = -1, cur, tabs = el('div', { className: 'opts', role: 'group', 'aria-label': 'Choose a view' }), body = el('div', {});
    var a = btn('Practise', drill), b = btn('Look at all of them', album); tabs.append(a, b);
    m.append(el('p', { textContent: 'All of these are simulated, with real apoferritin shapes. No two are the same.' }), tabs, body, el('p', { className: 'acts' }, [btn(S.step === 'look' ? 'Back to my grid' : 'Back to the lab', function () { if (S.step === 'look') return result(); $('monitor').hidden = true; room.paused = false; draw[S.step](); })]));
    function mark(x) { [a, b].forEach(function (t) { t.setAttribute('aria-pressed', t === x); }); }
    function drill() {
      mark(a); body.textContent = ''; var i; do { i = Math.random() < 0.38 ? rnd(2) : 2 + rnd(KINDS.length - 2); } while (i === was); was = i; cur = KINDS[i];
      var l = cur.l[rnd(cur.l.length)], c = el('canvas', { role: 'img', 'aria-label': 'Simulated image: ' + LV[l][1] }), say = el('div', { 'aria-live': 'polite' }); Ice.paint(c, l, cur.o, 1 + rnd(99999));
      var y = btn('Good: collect here', function () { judge(1); }), n = btn('Bad: move on', function () { judge(0); });
      body.append(el('div', { className: 'drill' }, [el('figure', {}, [c, el('figcaption', {}, [el('b', { textContent: LV[l][1] }), ' ' + LV[l][2]])]), el('div', { className: 'judge' }, [el('h3', { textContent: 'Would you collect data here?' }), el('div', { className: 'acts' }, [y, n]), say])]));
      function judge(v) {
        var ok = !!v === !!cur.ok; all++; if (ok) hit++; y.disabled = n.disabled = true; (v ? y : n).classList.add(ok ? 'right' : 'wrong');
        var go = btn('Next image', drill, 'main'); say.append(el('h3', { textContent: (ok ? 'Right. ' : 'No. ') + cur.n + '.' }), el('p', { textContent: cur.s }), el('p', { textContent: cur.c }), go, el('p', { className: 'note', textContent: hit + ' of ' + all + ' right' })); go.focus({ preventScroll: true });
      }
    }
    function album() {
      mark(b); body.textContent = '';
      body.append(el('div', { className: 'album' }, KINDS.map(function (k) {
        var c = el('canvas', { role: 'img', 'aria-label': 'Simulated image: ' + k.n }), at = 0, cap = el('small', {});
        function show() { var l = k.l[at % k.l.length]; Ice.paint(c, l, k.o, 1 + rnd(99999)); cap.textContent = LV[l][1] + ', ' + LV[l][2]; } show();
        return el('figure', {}, [c, el('figcaption', {}, [el('b', { textContent: k.n }), cap, el('p', { textContent: k.s }), el('p', { textContent: k.c }), btn('Another example', function () { at++; show(); })])]);
      })));
    }
    drill();
  }

  /* ---------- start ---------- */
  function save() { var h = window.claude && window.claude.hot; if (h && h.snapshot && !save.on) { save.on = true; h.snapshot(function () { return S; }); } }
  $('about').onclick = function () { $('sources').showModal ? $('sources').showModal() : $('sources').setAttribute('open', ''); };
  $('shut').onclick = function () { $('sources').close(); };
  $('ice').onclick = library;
  function boot(d) {
    if (d && d.step && (d.step === 'start' || NAMES[d.step])) { S = Object.assign({}, FRESH, d); delete S.busy; }
    if (S.step === 'look' && !S.runs.length) S.step = 'start';
    next(S.step); document.body.classList.add('ready');
  }
  window.game = { state: function () { return S; }, room: room, next: next };                 // for the tests
  Ice.load($('sprites').src, function () { var h = window.claude && window.claude.hot; if (h && h.ready) h.ready(boot); else boot(h && h.data); });
})();
