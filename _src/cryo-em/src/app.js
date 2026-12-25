/* The guided tour: one published protocol, eight steps, one button to go on. The student chooses nothing.
   Each step says what is done and why, gives the setting, and shows what good and bad look like. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, P = Model.PROTOCOL;
  var quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  function calm() { return quiet.matches; }
  function el(tag, props, kids) { var e = document.createElement(tag); for (var k in props) if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); (kids || []).forEach(function (c) { if (c) e.append(c); }); return e; }
  function btn(text, act, cls) { return el('button', { type: 'button', className: 'btn ' + (cls || ''), textContent: text, onclick: act }); }
  function deg(t) { return (t < 0 ? '−' : '') + Math.abs(Math.round(t)) + ' °C'; }
  function rnd() { return 1 + Math.floor(Math.random() * 99999); }

  /* ---------- the examples ---------- */
  var LEVELS = { grid: ['The whole grid', '3 mm'], square: ['One square', 'about 60 µm'], hole: ['One hole', '1.2 µm'], image: ['One image', '400 nm'] };
  var KINDS = {
    good: { n: 'Good ice', ok: 1, o: { t: 36, wet: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Even grey, and each protein stands alone and clear.', c: 'This is where you collect data.' },
    fine: { n: 'Good, a little thicker', ok: 1, o: { t: 48, wet: 1 }, l: ['image', 'hole'], s: 'Slightly less contrast, but the proteins are easy to see.', c: 'Still thin enough to use.' },
    thick: { n: 'Too thick', o: { t: 150, wet: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Dark and grainy. The proteins are faint and lie over each other.', c: 'Too little water was blotted away.' },
    thin: { n: 'Too thin', o: { t: 9, wet: 1 }, l: ['hole', 'image'], s: 'A bright, empty middle, with the proteins crowded at the edge.', c: 'Too much water was blotted away.' },
    dry: { n: 'Dried out', o: { t: 0, wet: 1 }, l: ['hole', 'square', 'image'], s: 'Very bright, empty holes with salt and debris on the edges.', c: 'The film disappeared before the plunge.' },
    crystal: { n: 'Crystalline ice', o: { t: 45, wet: 1, crystal: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Sharp patches and stripes with hard edges.', c: 'The water froze too slowly, or the grid warmed up later.' },
    uneven: { n: 'Uneven ice', o: { t: 38, wet: 0.2 }, l: ['square', 'grid'], s: 'A dark mound in the middle of each square, and dry edges.', c: 'The surface repelled the water.' },
    broken: { n: 'Broken squares', o: { t: 38, wet: 1, broken: 1 }, l: ['grid', 'square'], s: 'Pure white areas with ragged edges, where the foil is gone.', c: 'The tweezers touched the foil.' },
    frost: { n: 'Frost on top', o: { t: 38, wet: 1, frost: 1 }, l: ['hole', 'image', 'square', 'grid'], s: 'Separate dark lumps with bright outlines, on ice that is otherwise good.', c: 'Water from the air landed on the cold grid. A few lumps are normal, many are not.' },
    clump: { n: 'Clumped protein', o: { t: 38, wet: 1, clump: 1 }, l: ['image', 'hole'], s: 'The ice is fine, but the proteins sit in heaps.', c: 'This is a problem with the sample, not with the freezing.' },
    few: { n: 'Too few particles', o: { t: 36, wet: 1, few: 1 }, l: ['image', 'hole'], s: 'Good, clear ice with almost nothing in it.', c: 'The sample is too dilute, or the protein stuck to the foil.' }
  };
  function badge(k) { return el('span', { className: 'badge ' + (k.ok ? 'ok' : 'no'), textContent: k.ok ? 'Good' : 'Bad' }); }
  /* one small example in the panel; single images are shown twice as close, so that the proteins can be seen */
  function example(e) {
    var k = KINDS[e[0]], l = e[1], c = el('canvas', { role: 'img', 'aria-label': (k.ok ? 'Good: ' : 'Bad: ') + k.n + '. ' + k.s }), seed = rnd(), big = el('canvas', {});
    Ice.paint(big, l, k.o, seed); var z = l === 'image' ? 2 : 1, s = Ice.SIZE; c.width = c.height = s / z; c.getContext('2d').drawImage(big, s * 0.4 * (z - 1), s * 0.25 * (z - 1), s / z, s / z, 0, 0, s / z, s / z);
    return el('figure', {}, [el('button', { type: 'button', className: 'zoom', 'aria-label': 'Show larger: ' + k.n, onclick: function () { enlarge(k, l, seed); } }, [c, badge(k)]), el('figcaption', {}, [el('b', { textContent: k.n }), e[2]])]);
  }
  function enlarge(k, l, seed) {
    var m = open(k.n), c = el('canvas', { role: 'img', 'aria-label': 'Simulated image: ' + k.n }); Ice.paint(c, l, k.o, seed);
    m.append(el('div', { className: 'large' }, [el('figure', {}, [c, el('figcaption', {}, [el('b', { textContent: LEVELS[l][0] }), ' ' + LEVELS[l][1] + ', simulated'])]), el('div', {}, [badge(k), el('p', { textContent: k.s }), el('p', { textContent: k.c }), btn('Back', close, 'main')])]));
  }

  /* ---------- the steps ---------- */
  var BLOT = P.blot + ' seconds';
  var STEPS = [
    { id: 'start', title: 'Freeze a grid, step by step', spot: 'room', hot: ['freezer', [0, 52, 6]], go: 'Start',
      text: ['You have a tube of purified apoferritin, a round, hollow protein 12 nm wide. Before an electron microscope can take pictures of it, it must be frozen in a film of ice only a little thicker than the protein itself.', 'We go through a standard protocol together. At each step you see what good and bad results look like, so that you recognise them later.'],
      ex: [['good', 'image', 'What we want'], ['crystal', 'image', 'What can go wrong']], ask: 'How do I move?', why: ['Tap the gold button or the gold label in the picture to go on. Drag in the picture to look around. Tap an example to see it larger.'] },
    { id: 'setup', name: 'Set-up', title: 'Set up the machine', spot: 'screen', hot: ['screen', [33, 17.5, 7]], go: 'Next: cool the ethane',
      text: ['The grid hangs in a small chamber that is kept cold and damp. The cold is good for the protein. The damp air keeps the thin film of water from drying out.', 'New filter paper goes in first. Then the machine gets at least 20 minutes, so that the paper and the air are damp too.'],
      set: [['Chamber', P.temp + ' °C'], ['Humidity', P.hum + ' %'], ['Blot time', P.blot + ' s'], ['Extra waiting', 'none']],
      ex: [['good', 'hole', 'Damp air: the film is still there'], ['dry', 'hole', 'Dry air: the film is gone']],
      why: ['The film is so thin that drying matters. At 4 °C and 90 % humidity it loses about 10 nm of water every second. The salt left behind gets stronger, which can harm the protein.'] },
    { id: 'ethane', name: 'Ethane', title: 'Cool the ethane', spot: 'ethane', hot: ['ethane', [0, 17, 2]], go: 'Next: treat the grids', gauge: true,
      text: ['Liquid nitrogen around the cup cools the ethane. We want it as cold as possible but still liquid. Ethane turns solid at about −183 °C, so we stop just above that.'],
      set: [['Ethane', 'just above −183 °C']],
      ex: [['good', 'image', 'Cold ethane: ice like glass'], ['crystal', 'hole', 'Ethane too warm: crystals']],
      why: ['Water has to cool faster than about 100 000 °C each second. Then the molecules stop before they can line up into crystals, and the ice is like glass. This is called vitreous ice.', 'Liquid nitrogen is colder than ethane but does this job badly. It boils where the grid touches it, and the gas works like a blanket.', 'Safety: liquid ethane can cause severe burns and blindness, and it catches fire easily. Nitrogen gas can push the air out of a room. Always wear safety glasses, and only do this after training.'] },
    { id: 'glow', name: 'Glow discharge', title: 'Glow discharge the grids', spot: 'glow', hot: ['glow', [-46, 19.5, 5]], go: 'Next: glow discharge', label: 'Switch it on',
      text: ['A new grid repels water, a bit like a waxed car. The glow discharger fills its chamber with electrically charged gas. This cleans the surface and makes water spread on it.', 'We do this late, because the effect fades. Use the grids within an hour.'],
      set: [['Time', P.glow + ' s'], ['Grids', 'foil side up, on a glass slide'], ['Use within', '1 hour']],
      ex: [['good', 'square', 'Treated: the water spreads evenly'], ['uneven', 'square', 'Not treated: a mound in the middle']],
      busy: ['Glow discharging', 'The purple light is the charged gas.'], act: function (then) { D('glow', then); } },
    { id: 'pick', name: 'Pick up', title: 'Pick up a grid by the rim', spot: 'dish', hot: ['dish', [24, 0.28, 21.3]], go: 'Next: pick it up', label: 'Grip the rim',
      text: ['The grid is a copper disc 3 mm wide with many small square windows. A foil full of tiny holes lies across them, and the protein will be frozen in those holes.', 'The foil tears at a touch. Use sharp, straight tweezers and hold only the rim. Throw away a grid that is bent or bumped.'],
      ex: [['good', 'grid', 'Held by the rim: squares are whole'], ['broken', 'grid', 'Touched in the middle: squares are torn']], why: ['Check the grids under a light microscope first. That takes little time compared with everything that follows. A bent grid is damaged even more when it hits the ethane.'],
      busy: ['Into the machine', 'The tweezers hang in the machine, and the damp chamber closes around them.'], act: function (then) { D('pick', then); } },
    { id: 'sample', name: 'Sample', title: 'Add the sample', spot: 'side', hot: ['freezer', [3.4, 25.5, 4]], go: 'Next: add the drop', label: 'Add ' + P.volume + ' µL',
      text: ['The pipette goes in through a small port in the side of the chamber. Only the drop touches the grid, on the foil side. The pipette tip never does.', 'The protein must be pure and must not clump. Freezing cannot repair a bad sample.'],
      set: [['Volume', P.volume + ' µL'], ['Side', 'foil side']],
      ex: [['good', 'image', 'Good sample: single proteins'], ['clump', 'image', 'Bad sample: proteins in heaps'], ['fine', 'image', 'Enough protein'], ['few', 'image', 'Too dilute: hardly any']],
      busy: ['Adding the sample', 'The drop spreads out flat over the whole grid. Almost all of it will end up in the filter paper.'], act: function (then) { D('goTo', 'freezer', 1.2); D('pipette', then); } },
    { id: 'freeze', name: 'Blot and plunge', title: 'Blot and plunge', spot: 'side', hot: ['freezer', [2.4, 23.4, 3]], go: 'Next: blot and plunge', label: 'Blot and plunge',
      text: ['The filter paper touches the grid for ' + BLOT + ' and drinks almost all of the water. Then the grid drops straight into the ethane, without waiting.', 'This step decides how thick the ice is. It should be only a little thicker than the protein.'],
      set: [['Blot time', P.blot + ' s'], ['Wait before the plunge', 'none']],
      ex: [['good', 'image', 'Right: proteins are clear'], ['thick', 'image', 'Too thick: proteins are hidden'], ['fine', 'hole', 'Right: spread over the hole'], ['thin', 'hole', 'Too thin: pushed to the edge']],
      why: ['Published blot times at 4 °C lie between 2 and 4 seconds for a similar machine. Every sample is different, so people freeze several grids with slightly different settings and compare them.'], act: plunge },
    { id: 'store', name: 'Store', title: 'Move it to the grid box', spot: 'pool', hot: ['ethane', [4.7, 13.4, 2.6]], go: 'Next: into the grid box', label: 'Into the box',
      text: ['Wait about a minute while the tweezers cool down. Then move the grid through the cold gas just above the liquid nitrogen, straight into the grid box. Never lift it into the room.', 'From now on it stays colder than −160 °C, in the box, in the storage tank and in the microscope.'],
      set: [['Keep below', '−160 °C']],
      ex: [['good', 'hole', 'Kept cold and low'], ['frost', 'hole', 'Damp room air: frost lands on it'], ['good', 'image', 'Still like glass'], ['crystal', 'image', 'Warmed up: crystals, for good']],
      why: ['The grid is so small that it warms up almost at once. Above about −160 °C the glassy ice turns into crystals, and it does not turn back.'],
      busy: ['Into the box', 'It stays in the cold gas the whole way.'], act: function (then) { D('stow', then); } },
    { id: 'look', name: 'Look', title: 'Your grid is ready', spot: 'scope', hot: ['scope', [24, 42, -120]], go: 'Show the images', text: ['The grid is in the microscope behind the glass. The images are on the monitor.'], act: function () { result(); } }
  ];
  var S = { step: 'start' }, serial = 0, timer = 0, room = new Room($('gl'), $('labels'), calm);
  if (!room.ok) document.body.classList.add('no3d');
  /* without WebGL the movements are skipped and the texts still work */
  function D(name) { var a = [].slice.call(arguments, 1); if (room.ok) return room[name].apply(room, a); a.reverse().some(function (f) { if (typeof f === 'function') { f(); return true; } }); }
  function index(id) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i].id === id) return i; return -1; }

  function enter(i) {
    clearInterval(timer); serial++; var s = STEPS[i], mine = serial; S.step = s.id; save();
    $('monitor').hidden = true; room.paused = false;
    if (room.ok) room.pose({ closed: i > 4, held: i > 4, drop: i === 6, pool: i === 7 });
    tablet(i < 2 ? null : P.eth); D('goTo', s.spot, i ? 1.5 : 0.01); if (s.id === 'pick') D('hover');
    function next() {
      if (mine !== serial) return; clearInterval(timer); mine = -1; serial++; var run = serial;
      function then() { if (run === serial) enter(i + 1); }
      if (!s.act) return then();
      if (s.busy) { D('hot', []); panel(i, { title: s.busy[0], text: [s.busy[1]] }); }
      s.act(then, i);
    }
    D('hot', [{ id: s.hot[0], label: s.label || s.go.replace('Next: ', '').replace(/^./, function (c) { return c.toUpperCase(); }), at: s.hot[1], act: next }]);
    panel(i, s, next); if (i) $('panel').querySelector('h2').focus({ preventScroll: true });
  }
  function panel(i, s, next) {
    var p = $('text'); p.textContent = ''; p.append(el('h2', { tabIndex: -1, textContent: s.title }));
    s.text.forEach(function (t, k) { p.append(el('p', { textContent: t })); if (!k && s.ex) p.append(el('div', { className: 'pairs' }, s.ex.slice(0, 2).map(example))); });
    if (s.gauge) p.append(gauge());
    if (s.set) p.append(el('dl', {}, s.set.map(function (r) { return el('div', {}, [el('dt', { textContent: r[0] }), el('dd', { textContent: r[1] })]); })));
    (s.body || []).forEach(function (b) { p.append(b); });
    if (s.ex && s.ex.length > 2) p.append(el('div', { className: 'pairs' }, s.ex.slice(2).map(example)));
    if (s.why) p.append(el('details', {}, [el('summary', { textContent: s.ask || (s.id === 'pick' ? 'Good to know' : 'Why?') })].concat(s.why.map(function (t) { return el('p', { textContent: t }); }))));
    p.scrollTop = 0;
    var f = $('foot'); f.textContent = ''; f.hidden = !next;
    if (next) { if (i) f.append(btn('Back', function () { enter(i - 1); })); f.append(btn(s.go, next, 'main')); }
    var ol = $('steps'); ol.textContent = '';
    STEPS.forEach(function (t, k) { if (k) ol.append(el('li', { className: k < i ? 'done' : k === i ? 'now' : '' }, [el('span', { textContent: t.name })])); });
    var now = ol.children[Math.max(0, i - 1)]; ol.scrollLeft = now.offsetLeft - 60;
  }

  function tablet(eth) {
    if (!room.ok) return; room.ethane(eth === null ? -120 : eth);
    room.screen(function (c, w, h) {
      c.fillStyle = '#082730'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle';
      [['Chamber', P.temp + ' °C'], ['Humidity', P.hum + ' %'], ['Blot time', P.blot.toFixed(1) + ' s'], ['Ethane', eth === null ? 'off' : deg(eth)]].forEach(function (r, i) {
        var y = 58 + i * 101; c.fillStyle = '#103f4b'; c.fillRect(20, y - 42, w - 40, 84);
        c.fillStyle = '#a9d5de'; c.font = '400 38px Outfit, sans-serif'; c.textAlign = 'left'; c.fillText(r[0], 46, y); c.fillStyle = '#fff'; c.font = '600 46px Outfit, sans-serif'; c.textAlign = 'right'; c.fillText(r[1], w - 46, y);
      });
    });
  }
  /* the ethane cools by itself and stops at the right place */
  function gauge() {
    var read = el('strong', { className: 'temp' }), needle = el('i', {}), say = el('p', { className: 'note' }), T = calm() ? P.eth : -120, t0 = performance.now();
    function show() { read.textContent = deg(T); needle.style.left = (-T - 110) / 80 * 100 + '%'; say.textContent = T > P.eth ? 'Cooling …' : 'Ready. The machine holds it here.'; tablet(T); }
    show();
    if (T > P.eth) timer = setInterval(function () { var n = performance.now(); T = Math.max(P.eth, T - Math.min(0.3, (n - t0) / 1000) * 11); t0 = n; if (T <= P.eth) clearInterval(timer); show(); }, 100);
    return el('div', {}, [read, el('div', { className: 'bar' }, [needle]), say]);
  }
  function plunge(then, i) {
    var o = Model.thickness(P.blot, P.hum), c = el('canvas', { width: 720, height: 260, className: 'film', role: 'img', 'aria-label': 'Side view of the water film in one hole, getting thinner' });
    D('hot', []); panel(i, { title: 'Blotting', text: ['The paper drinks the water from the drop.'], body: [c, el('p', { className: 'note', textContent: 'One hole from the side, enlarged: water in blue, protein in white, foil in gold.' })] }); Ice.film(c, 400);
    var h = $('text').querySelector('h2'), p = $('text').querySelector('p');
    function tick(ph, k) {
      if (ph === 'blot') Ice.film(c, 400 * Math.pow(o.after / 400, k));
      if (ph === 'wait') { h.textContent = 'Paper away'; p.textContent = 'For a moment the film stands in the air. The damp chamber keeps it from drying out.'; Ice.film(c, o.after + (o.t - o.after) * k); }
      if (ph === 'plunge') { h.textContent = 'Plunge!'; p.textContent = 'Slow motion. In reality the drop is over in the blink of an eye, and the water is solid in less than a thousandth of a second.'; Ice.film(c, o.t); }
    }
    if (!room.ok) return then();
    room.blotAndPlunge(P.blot, Model.WAIT, tick, then);
  }

  /* ---------- the monitor ---------- */
  function open(title) { room.paused = true; var m = $('screen'); m.textContent = ''; m.append(el('h2', { tabIndex: -1, textContent: title })); $('monitor').hidden = false; $('monitor').scrollTop = 0; m.firstChild.focus({ preventScroll: true }); return m; }
  function close() { $('monitor').hidden = true; room.paused = false; }
  var LOOK = { grid: 'Most squares are whole and evenly grey. A few are darker, brighter or torn, and that is normal.', square: 'The holes look alike from edge to edge, so the ice is even.', hole: 'Clear ice, with proteins spread over the whole hole.', image: 'Each small ring is one apoferritin, seen in projection.' };
  function result() {
    var m = open('Your grid under the microscope'), seed = rnd(), out = { t: Model.thickness(P.blot, P.hum).t, wet: 1 };
    m.append(el('p', { textContent: 'We followed the protocol, and this is a good grid. Look at it from far away to close up.' }),
      el('div', { className: 'shots' }, Object.keys(LEVELS).map(function (l) { var c = el('canvas', { role: 'img', 'aria-label': 'Simulated image: ' + LEVELS[l][0] }); Ice.paint(c, l, out, seed); return el('figure', {}, [c, el('figcaption', {}, [el('b', { textContent: LEVELS[l][0] }), ' ' + LEVELS[l][1], el('p', { textContent: LOOK[l] })])]); })),
      el('p', { textContent: 'In real work, not every grid is good, even with a standard protocol. That is why people freeze several and look at them all first. Next you can compare yours with everything that can go wrong.' }),
      el('div', { className: 'row' }, [btn('Compare good and bad ice', library, 'main'), btn('Start again', function () { enter(0); })]));
  }
  function library() {
    var from = S.step === 'look' && !$('monitor').hidden, m = open('Good and bad ice');
    m.append(el('p', { textContent: 'All of these are simulated, with real apoferritin shapes. Each new example is a new picture, often at another magnification.' }),
      el('div', { className: 'album' }, Object.keys(KINDS).map(function (id) {
        var k = KINDS[id], c = el('canvas', { role: 'img', 'aria-label': 'Simulated image: ' + k.n + '. ' + k.s }), at = 0, cap = el('small', {});
        function show() { var l = k.l[at++ % k.l.length]; Ice.paint(c, l, k.o, rnd()); cap.textContent = LEVELS[l][0] + ', ' + LEVELS[l][1]; } show();
        return el('figure', {}, [el('div', { className: 'pic' }, [c, badge(k)]), el('figcaption', {}, [el('b', { textContent: k.n }), cap, el('p', { textContent: k.s }), el('p', { textContent: k.c }), btn('Another example', show)])]);
      })), el('div', { className: 'row' }, [btn(from ? 'Back to my grid' : 'Back to the lab', from ? result : close, 'main')]));
  }

  /* ---------- start ---------- */
  function save() { var h = window.claude && window.claude.hot; if (h && h.snapshot && !save.on) { save.on = true; h.snapshot(function () { return S; }); } }
  $('about').onclick = function () { $('sources').showModal(); };
  $('shut').onclick = function () { $('sources').close(); };
  $('ice').onclick = library;
  function boot(d) { enter(Math.max(0, index(d && d.step))); document.body.classList.add('ready'); }
  window.game = { state: function () { return S; }, room: room };                 // for the tests
  Ice.load($('sprites').src, function () { var h = window.claude && window.claude.hot; if (h && h.ready) h.ready(boot); else boot(h && h.data); });
})();
