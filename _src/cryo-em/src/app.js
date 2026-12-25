/* The guided tour, one speech bubble at a time. The student chooses nothing: one button goes on, one goes back.
   A step is a list of beats. A beat is one bubble, and may bring
     pair   a good and a bad picture          tags   small labels pinned to things in the room
     dive   the picture in the program        act    a movement, started by the button
     tool   the tool that is pressed          click  the place in the picture that is clicked
     marks  places that are clicked one by one  st   what the program reports
   Everything has to fit on a small phone without scrolling; test/fit.js checks every beat. Keep the texts short. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, P = Model.PROTOCOL, MODEL = window.MODEL = JSON.parse(document.getElementById('model').textContent);
  var quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  function calm() { return quiet.matches; }
  function el(tag, props, kids) { var e = document.createElement(tag); for (var k in props) if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); (kids || []).forEach(function (c) { if (c) e.append(c); }); return e; }
  function deg(t) { return (t < 0 ? '−' : '') + Math.abs(Math.round(t)) + ' °C'; }
  function rnd() { return 1 + Math.floor(Math.random() * 99999); }

  /* ---------- the pictures ---------- */
  var LEVELS = { grid: 'Whole grid, 3 mm', square: 'One square, about 60 µm', hole: 'One hole, 1.2 µm', image: 'One image, 400 nm', fft: 'Power spectrum of an image', beam: 'Beam on a hole', picks: 'Picked proteins', klass: 'One class average', views: 'Four classes', box: 'One box', map: 'The 3D map', fsc: 'Two half maps compared', fit: 'Atoms in the map', rama: 'Backbone angles' };
  var KINDS = {
    good: { n: 'Good ice', ok: 1, o: { t: 36, wet: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Even grey. Every protein stands alone.' },
    fine: { n: 'A little thicker', ok: 1, o: { t: 48, wet: 1 }, l: ['image', 'hole'], s: 'Less contrast, but still easy to see.' },
    thick: { n: 'Too thick', o: { t: 150, wet: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Dark and grainy. The proteins are hidden.' },
    weak: { n: 'Too few electrons', o: { t: 36, wet: 1, weak: 1 }, l: ['image'], s: 'Only noise. The proteins are lost in it.' },
    burnt: { n: 'Too many electrons', o: { t: 36, wet: 1, burnt: 1 }, l: ['image'], s: 'Bubbles in the ice. The proteins are destroyed.' },
    smear: { n: 'Smeared', o: { t: 36, wet: 1, smear: 1 }, l: ['image'], s: 'The ice moved, and the frames were not lined up.' },
    missed: { n: 'Beside the hole', o: { t: 36, wet: 1, missed: 1 }, l: ['image'], s: 'The dark part is foil. Half the picture is wasted.' },
    oval: { n: 'Oval rings', o: { oval: 1 }, l: ['fft'], s: 'The focus is not the same in all directions.' },
    cut: { n: 'Rings cut off', o: { cut: 1 }, l: ['fft'], s: 'Rings on two sides only. The picture drifted.' },
    rings: { n: 'Round rings', ok: 1, o: {}, l: ['fft'], s: 'Round, and many of them. The picture is sharp.' },
    sharp: { n: 'Good class', ok: 1, o: {}, l: ['klass'], s: 'Round and sharp, with rods and dots inside.' },
    fuzzy: { n: 'Blurry class', o: { bad: 'blur' }, l: ['klass'], s: 'No inner detail. Different views were mixed.' },
    iceclass: { n: 'Ice, not protein', o: { bad: 'ice' }, l: ['klass'], s: 'Hard edges. This is a piece of frost.' },
    pairclass: { n: 'Two proteins', o: { bad: 'double' }, l: ['klass'], s: 'The box sits between two neighbours.' },
    picked: { n: 'Picked well', ok: 1, hide: 1, o: {}, l: ['picks'], s: 'One circle on each protein.' }, mispicked: { n: 'Picked badly', hide: 1, o: { bad: 1 }, l: ['picks'], s: 'Circles on empty ice and on frost.' },
    roomy: { n: 'Box with room', ok: 1, hide: 1, o: { tight: 0.001 }, l: ['box'], s: 'Empty ice all around.' }, tight: { n: 'Box too small', hide: 1, o: { tight: 0.24 }, l: ['box'], s: 'The protein is cut off.' },
    allviews: { n: 'Many views', ok: 1, hide: 1, o: { set: 'many' }, l: ['views'], s: 'Seen from all sides.' }, oneview: { n: 'Only one view', hide: 1, o: { set: 'one' }, l: ['views'], s: 'All seen from the same side.' },
    sharpmap: { n: 'Sharp map', ok: 1, o: { photo: 'fine' }, l: ['map'], s: 'Rods with small bumps: helices with side chains.' }, blob: { n: 'Blurry map', o: { photo: 'blob', bad: 1 }, l: ['map'], s: 'Smooth, without any detail.' },
    stretched: { n: 'Stretched map', o: { photo: 'stretched', bad: 1 }, l: ['map'], s: 'Pulled in one direction. Views are missing.' },
    infit: { n: 'Atoms in the map', ok: 1, o: { photo: 'fitok' }, l: ['fit'], s: 'Every side chain fills its own bump.' }, slipped: { n: 'Slipped sequence', o: { photo: 'slipped', bad: 1 }, l: ['fit'], s: 'Side chains stick out, and bumps stay empty.' },
    turnok: { n: 'Side chain in place', ok: 1, hide: 1, o: { photo: 'turnok' }, l: ['fit'], s: 'It lies in the net.' }, turnbad: { n: 'Side chain turned wrongly', o: { photo: 'turnbad', bad: 1 }, l: ['fit'], s: 'It points into empty space, and its bump is empty.' },
    dots: { n: 'Good backbone', ok: 1, hide: 1, o: {}, l: ['rama'], s: 'Nearly all dots lie in the light areas.' }, astray: { n: 'Bad backbone', o: { bad: 1 }, l: ['rama'], s: 'Many dots lie outside the light areas.' },
    curve: { n: 'Curve falls to zero', ok: 1, hide: 1, o: {}, l: ['fsc'], s: 'The two half maps agree up to one point.' }, nofall: { n: 'Curve stays up', hide: 1, o: { bad: 1 }, l: ['fsc'], s: 'It never falls to zero.' },
    coarse: { n: 'Big pixels', hide: 1, o: { t: 36, wet: 1, coarse: 1 }, l: ['image'], s: 'No fine detail.' }, low: { n: 'Little defocus', ok: 1, hide: 1, o: { t: 58, wet: 1 }, l: ['image'], s: 'Less contrast, finer detail.' }, high: { n: 'More defocus', ok: 1, hide: 1, o: { t: 26, wet: 1 }, l: ['image'], s: 'More contrast.' },
    beamok: { n: 'Beam in the middle', ok: 1, hide: 1, o: {}, l: ['beam'], s: 'The same rim of foil on all sides.' }, beamoff: { n: 'Beam off centre', hide: 1, o: { off: 1 }, l: ['beam'], s: 'Part of the hole stays dark.' },
    clipok: { n: 'Clipped well', ok: 1, hide: 1, o: {}, l: ['clip'], s: 'Flat grid, the clip all around.' }, clipbad: { n: 'Clipped badly', hide: 1, o: { bad: 1 }, l: ['clip'], s: 'Bent grid, the clip not in place.' },
    slotok: { n: 'Straight in the cassette', ok: 1, hide: 1, o: {}, l: ['slot'], s: 'All grids in line.' }, slotbad: { n: 'Crooked in the cassette', hide: 1, o: { bad: 1 }, l: ['slot'], s: 'One grid is tilted, one sticks out.' },
    black: { n: 'Far too thick', hide: 1, o: { t: 320, wet: 1 }, l: ['grid'], s: 'Almost every square is dark.' },
    thin: { n: 'Too thin', o: { t: 9, wet: 1 }, l: ['hole', 'image'], s: 'The middle is empty. Proteins crowd at the edge.' },
    dry: { n: 'Dried out', o: { t: 0, wet: 1 }, l: ['hole', 'square', 'image'], s: 'Bright, empty holes. The water is gone.' },
    crystal: { n: 'Crystals', o: { t: 45, wet: 1, crystal: 1 }, l: ['image', 'hole', 'square', 'grid'], s: 'Sharp patches and stripes. Frozen too slowly, or warmed up.' },
    uneven: { n: 'Uneven ice', o: { t: 38, wet: 0.2 }, l: ['square', 'grid'], s: 'A dark mound in each square. The grid repelled the water.' },
    broken: { n: 'Torn foil', o: { t: 38, wet: 1, broken: 1 }, l: ['grid', 'square'], s: 'White areas with ragged edges. The foil is gone.' },
    frost: { n: 'Frost', o: { t: 38, wet: 1, frost: 1 }, l: ['hole', 'image', 'square', 'grid'], s: 'Dark lumps on top. Water from the air landed here.' },
    clump: { n: 'Clumped protein', o: { t: 38, wet: 1, clump: 1 }, l: ['image', 'hole'], s: 'Good ice, but the proteins sit in heaps.' },
    focus: { n: 'In perfect focus', o: { t: 36, wet: 1, flat: 1 }, l: ['image'], s: 'The proteins are there, but you can hardly see them.' },
    many: { n: 'Too crowded', o: { t: 45, wet: 1, many: 1 }, l: ['image', 'hole'], s: 'So many proteins that they lie on top of each other.' },
    few: { n: 'Too few proteins', o: { t: 36, wet: 1, few: 1 }, l: ['image', 'hole'], s: 'Good ice, but almost nothing in it.' }
  };
  function paint(c, level, o, seed, close) {               // close: twice as near, so that proteins show on a small card
    var z = close && level === 'image' ? 2 : 1, s = Ice.SIZE; if (z === 1) return Ice.paint(c, level, o, seed);
    var big = document.createElement('canvas'); Ice.paint(big, level, o, seed); c.width = c.height = s / z; c.getContext('2d').drawImage(big, s * 0.4, s * 0.25, s / z, s / z, 0, 0, s / z, s / z);
  }
  /* fix: instead of good or bad, the name of the problem and, below it, what to change */
  function card(id, level, text, fix) {
    var k = KINDS[id], c = el('canvas', { role: 'img', 'aria-label': 'Simulated picture. ' + k.n + '. ' + k.s }); paint(c, level, k.o, rnd(), true);
    return el('figure', { className: 'card ' + (k.ok ? 'ok' : 'no') }, [c, el('figcaption', { className: fix ? 'fix' : '' }, [el('b', { textContent: fix || (k.ok ? 'Good' : 'Bad') }), ' ' + (text || k.n)])]);
  }

  /* ---------- the tour ---------- */
  function mark(i, j, label, kind, d, below) { return { at: Dive.atlasAt(i, j), d: d, label: label, kind: kind, below: below }; }
  var THREE = [mark(4, 5, 'Thinner', '', 0.08), mark(7, 7, 'Medium', '', 0.08, true), mark(10, 9, 'Thicker', '', 0.08, true)], ALLHOLES = [];
  for (var h = 0; h < 81; h++) ALLHOLES.push({ at: Dive.holeAt(h % 9, Math.floor(h / 9)), d: 0.078, thin: true });
  var GOODHOLES = ALLHOLES.filter(function (m, h) { var x = h % 9, y = Math.floor(h / 9); return x > 0 && y > 0 && x < 8 && y < 8; }).map(function (m) { return { at: m.at, d: m.d, thin: true, kind: 'ok' }; });
  var HOLES3 = [{ at: Dive.holeAt(4, 4), d: 0.1, label: '1' }, { at: Dive.holeAt(6, 3), d: 0.1, label: '2' }, { at: Dive.holeAt(3, 6), d: 0.1, label: '3', below: true }];
  var BEST = [[7, 7], [6, 8], [8, 6], [7, 8], [6, 7], [8, 7], [5, 9], [9, 5], [7, 6]].map(function (p) { return mark(p[0], p[1], '', 'ok', 0.064); });
  function zoom(level, msg) { return function (d) { state(msg || 'Moving the stage …', 1); dive.show(level, {}, d); }; }
  function later(ms, f) { if (calm()) return f(); setTimeout(f, ms / dive.speed); }
  function inMap(k) { return MODEL.score.slip[k] + ' % in the map'; }
  /* the letters slide over the helix: two places too far, one, none */
  function slide(d) { var mine = run; (function one(k) { if (mine !== run) return; if (k < 0) return later(500, d); strip(k); (room.ok ? function (f) { room.builder.slip(k, f); } : function (f) { f(); })(function () { if (mine !== run) return; state(inMap(k), 1); later(1300, function () { one(k - 1); }); }); })(1); }
  function strip(k) {
    var s = $('strip'); s.hidden = k === undefined; if (k === undefined) return; s.textContent = ''; var size = MODEL.zoom[0].letters.length;
    MODEL.sequence.slice(k, k + size + 8).split('').forEach(function (c, i) { s.append(el('span', { textContent: c, className: i > 3 && i < size + 4 ? 'in' + ('FWYHRKM'.indexOf(c) > -1 ? ' big' : '') : '' })); });
  }
  /* the nine movements of clipping and loading, in this order; the room counts them */
  function gear(name) { var f = function (d) { if (room.ok) room.gear[name](d); else d(); }; f.gear = true; return f; }
  /* the scenes of the menu. To add one: a line here, and its steps in TOUR with the same number as ch */
  var SCENES = [['Freezing', 'From a drop of protein to a frozen grid'], ['Clipping and loading', 'Ring, cassette and autoloader'], ['Screening', 'On the Glacios: is the grid any good?'], ['Data collection', 'Hundreds of movies, overnight'], ['2D classification', 'From noise to a clear protein'], ['3D map', 'From flat pictures to a shell'], ['Model building', 'Put the protein into the map']];
  var TOUR = [
    /* ---- scene 1: freezing ---- */
    { name: 'Hello', ch: 1, spot: 'room', beats: [
      { t: 'Hi! Let’s freeze a protein, so that an electron microscope can see it.', go: 'Start', tags: [['Plunge-freezer', [0, 50, 7]]] },
      { t: 'We want ice as clear as glass. Not crystals.', pair: [['good', 'image', 'like glass'], ['crystal', 'image', 'crystals']] }] },
    { name: 'Chamber', ch: 1, spot: 'freezer', beats: [
      { t: 'This chamber must be cold and damp. New filter paper goes in 20 minutes before.', tags: [['4 °C, 95 % humidity', [0, 41, 8]]] },
      { t: 'The water film is very thin. In dry air it is gone in a moment.', pair: [['good', 'hole', 'damp air'], ['dry', 'hole', 'dry air']] }] },
    { name: 'Ethane', ch: 1, spot: 'ethane', beats: [
      { t: 'Liquid nitrogen cools the ethane. We stop just before it turns solid.', cool: true, tags: [['', [0, 14.6, 2]], ['Liquid nitrogen', [-5.4, 11.2, 4.6]]] },
      { t: 'Cold ethane freezes water in an instant. Too warm, and crystals grow.', pair: [['good', 'image', 'cold'], ['crystal', 'hole', 'too warm']] },
      { t: 'Careful! Ethane burns skin and eyes, and catches fire. Wear safety glasses, and train first.', warn: true }] },
    { name: 'Glow discharge', ch: 1, spot: 'glow', beats: [
      { t: 'New grids repel water, like a waxed car. Charged gas fixes that.', go: 'Switch it on', at: [-46, 19.5, 5], during: 'The purple light is the charged gas.', act: function (d) { D('glow', d); }, tags: [['90 seconds', [-40, 7, 10]]] },
      { t: 'Now the water spreads evenly. Use the grids within 20 minutes.', pair: [['good', 'square', 'treated'], ['uneven', 'square', 'untreated']] }] },
    { name: 'Pick up', ch: 1, spot: 'dish', beats: [
      { t: 'This is a grid. Its foil has tiny holes, and the protein will freeze in them.', tags: [['3 mm wide', [24, 0.28, 20.74]]] },
      { t: 'Hold only the rim! The foil tears at a touch.', pair: [['good', 'grid', 'whole'], ['broken', 'grid', 'torn']] },
      { t: 'Gently, by the rim.', go: 'Pick it up', at: [24, 0.28, 21.28], during: 'Into the damp chamber.', act: function (d) { D('hover'); D('pick', d); }, tags: [] }] },
    { name: 'Sample', ch: 1, spot: 'side', beats: [
      { t: 'A tiny drop of protein goes on the foil side. The tip must not touch the grid.', go: 'Add the drop', at: [3.4, 25.5, 4], during: 'The drop spreads over the whole grid.', act: function (d) { D('goTo', 'freezer', 1.2); D('pipette', d); }, tags: [['3 µL', [-1.5, 22.2, 3]]] },
      { t: 'The protein must be pure. Freezing cannot repair clumps.', pair: [['good', 'image', 'single'], ['clump', 'image', 'clumps']] }] },
    { name: 'Blot and plunge', ch: 1, spot: 'side', beats: [
      { t: 'Paper drinks the water for 6 seconds. Then the grid drops. Ready?', go: 'Blot and plunge', at: [2.6, 23.4, 3], act: plunge, tags: [['Filter paper', [-4.6, 27.4, 2]]] },
      { t: 'Frozen! Too much water left makes thick ice that hides the protein.', pair: [['good', 'image', 'just right'], ['thick', 'image', 'too thick']] },
      { t: 'Too little water, and the proteins are pushed to the edge.', pair: [['good', 'hole', 'just right'], ['thin', 'hole', 'too thin']] }] },
    { name: 'Store', ch: 1, spot: 'pool', beats: [
      { t: 'Now into the grid box. Stay low, in the cold gas.', go: 'Move it', at: [4.7, 13.4, 2.6], during: 'Low and quick.', act: function (d) { D('stow', d); }, tags: [] },
      { t: 'Lift it into the room, and frost lands on it.', pair: [['good', 'hole', 'kept low'], ['frost', 'hole', 'frost']] },
      { t: 'Keep it below −160 °C from now on. If it warms up, crystals grow and never go away.', pair: [['good', 'image', 'kept cold'], ['crystal', 'image', 'warmed']] },
      { t: 'Your grid is frozen! Next we get it ready for the microscope.', go: 'Clip the grid' }] },
    /* ---- scene 2: clipping and loading ---- */
    { name: 'Clip', ch: 2, spot: 'clip', beats: [
      { t: 'The microscope’s robot cannot hold a bare grid. So each grid gets a stiff ring around it.', spot: 'station', tags: [['Ring', [60, 4.6, 15.5]], ['Clipper', [60, 6.5, 16.6]], ['Cassette', [62.8, 7.5, 13.8]]] },
      { t: 'First the clipper. The springy C-ring goes into its open end.', spot: 'clipper', go: 'Put the C-ring in', at: [59.6, 6.95, 16.2], during: 'It sits flat, all the way in.', act: gear('clipper'), tags: [['C-ring', [60.45, 6.05, 17.1]]] },
      { t: 'Now make everything cold. Careful! Liquid nitrogen burns skin. Wear safety glasses.', warn: true, spot: 'station', go: 'Pour liquid nitrogen', during: 'Wait until it stops boiling hard.', act: gear('cool'), tags: [] },
      { t: 'The ring lies in the holder. The grid goes flat into it.', go: 'Lay it in', at: [60, 4.95, 15.5], during: 'Gently. Hold it by the rim.', spot: 'clip', act: gear('lay'), tags: [['Ring', [59.84, 4.3, 15.5]]] },
      { t: 'Put the clipper straight onto the grid and press. The C-ring locks it in.', go: 'Press', at: [60, 4.95, 15.5], during: 'Ring, grid, C-ring: like a sandwich.', spot: 'clip', act: gear('press') },
      { t: 'Turn it over to check. Nothing may fall out!', go: 'Turn it over', at: [60, 4.95, 15.5], during: 'It holds!', spot: 'clip', act: gear('flip') },
      { t: 'The grid is flat, and the C-ring sits all the way in. A bent grid is hard to focus.', pair: [['clipok', 'clip', 'flat, locked'], ['clipbad', 'clip', 'bent, loose']] }] },
    { name: 'Cassette', ch: 2, spot: 'cassette', beats: [
      { t: 'The cassette has 12 places. Write down which grid goes where!', go: 'Put it in', at: [60, 4.9, 15.5], during: 'Into place 12.', act: gear('slot'), tags: [['12 places', [62.8, 6.1, 14.5]]] },
      { t: 'Every grid sits straight and all the way in, so that the robot can take it.', pair: [['slotok', 'slot', 'straight'], ['slotbad', 'slot', 'crooked']] }] },
    { name: 'Autoloader', ch: 2, spot: 'cab', beats: [
      { t: 'The cassette travels in the NanoCab, a small can with liquid nitrogen.', spot: 'cab', go: 'Put it in', at: [66, 10, 14], during: 'Quick, and keep it cold. Then the lid.', act: gear('cab'), tags: [['NanoCab', [82, 11, 13]]] },
      { t: 'Now we dock the NanoCab on the Glacios, our electron microscope.', spot: 'cab', go: 'Dock it', at: [82, 13, 13], during: 'The autoloader pulls the cassette in. No damp air gets inside.', act: gear('dock') },
      { t: 'Look inside! A robot arm takes one grid at a time and puts it in the beam.', spot: 'inside', cut: true, go: 'Load grid 12', at: [400, 5.4, -1], during: 'From the cassette, into the microscope.', act: gear('arm'), tags: [['Cassette', [392.8, 4.4, 1]], ['Microscope', [406.4, 9.4, 2]]] }] },
    /* ---- scene 3: screening ---- */
    { name: 'Glacios', ch: 3, spot: 'scope', beats: [
      { t: 'The grid is inside the Glacios, a 200 kV electron microscope. Is it any good? Let’s look.', tags: [['Glacios', [30, 86, -128]]] }] },
    { name: 'Computer', ch: 3, spot: 'desk', beats: [
      { t: 'Nobody looks into the microscope. We steer it from this computer.', tags: [['Computer', [-34, 32.5, -142]]] },
      { t: 'We use the program EPU. This is a simple version of it: the picture, and EPU’s tasks below.', dive: 'grid', see: { blank: true }, st: 'Grid 12 loaded' }] },
    { name: 'Atlas', ch: 3, spot: 'scope', beats: [
      { t: 'First a map of the whole grid. In the task Atlas, we press Acquire.', tool: 'Atlas', go: 'Acquire', dive: 'grid', see: { blank: true }, st: 'Grid 12 loaded', during: 'The stage moves, and the program joins many small pictures.', act: function (d) { state('Taking the atlas …', 1); dive.show('grid', { reveal: true }, d); } },
      { t: 'Read the greys. Dark: thick ice. Very bright: no ice, or no foil.', dive: 'grid', see: { marks: [mark(12, 11, 'Too thick', 'no', 0.2), mark(8, 3, 'Torn', 'no', 0.2), mark(7, 7, 'Good', 'ok', 0.24, true)] } },
      { t: 'Many even, grey squares? Keep the grid. Almost all dark? Take the next one.', dive: 'grid', pair: [['good', 'grid', 'keep it'], ['black', 'grid', 'next grid']] }] },
    { name: 'Squares', ch: 3, spot: 'scope', beats: [
      { t: 'In Square Selection, we add 3 squares: thinner, medium and thicker ice. Which is best?', tool: 'Square Selection', go: 'Add them', dive: 'grid', marks: THREE, act: function (d) { d(); } },
      { t: 'We choose the medium one: Move stage to grid square.', go: 'Move stage', dive: 'grid', see: { marks: THREE }, click: Dive.atlasAt(7, 7), st: '3 squares marked', during: 'The stage is moving …', act: zoom('square') },
      { t: 'Now the height. In Auto Functions, we start Auto-eucentric by stage tilt.', tool: 'Auto Functions', go: 'Start', dive: 'square', during: 'Tilt left, tilt right. When nothing shifts, the height is right.', act: function (d) { state('Finding the height …', 1); dive.show('square', { wobble: true }, d); } },
      { t: 'Look at the square. It must be whole. No cracks!', dive: 'square', st: 'Height found', pair: [['good', 'square', 'whole'], ['broken', 'square', 'cracked']] },
      { t: 'Is it clean? Frost and crystals hide the protein.', dive: 'square', pair: [['good', 'square', 'clean'], ['frost', 'square', 'frost']] }] },
    { name: 'Holes', ch: 3, spot: 'scope', beats: [
      { t: 'In Hole Selection, we measure one hole. Then Find Holes finds all the others.', tool: 'Hole Selection', go: 'Find Holes', dive: 'square', during: 'Every circle is a hole that EPU found.', act: function (d) { state('Finding holes …', 1); dive.show('square', { marks: ALLHOLES }); later(1600, d); } },
      { t: 'For a check, 3 are enough. Not at the bars, where the ice is often bad.', go: 'Keep 3', dive: 'square', see: { marks: ALLHOLES }, st: '81 holes found', marks: HOLES3, act: function (d) { d(); } },
      { t: 'Now go to hole 1.', go: 'Click on it', dive: 'square', see: { marks: HOLES3 }, click: Dive.holeAt(4, 4), st: '3 holes marked', during: 'Closer …', act: zoom('hole') },
      { t: 'One hole. We want proteins everywhere in it, not only at the edge.', dive: 'hole', pair: [['good', 'hole', 'all over'], ['thin', 'hole', 'edge only']] }] },
    { name: 'Template', ch: 3, spot: 'scope', beats: [
      { t: 'In Template Definition, we tell EPU where to focus and where to take the picture.', tool: 'Template', go: 'Define it', dive: 'hole', during: 'Focus on the foil, picture in the hole. They must not touch.', act: function (d) { var a = { at: [0.5, 0.5], d: 0.3, kind: 'ok', label: 'Acquisition' }, f = { at: [0.09, 0.13], d: 0.13, label: 'Autofocus', below: true }; state('Autofocus area added', 1); dive.show('hole', { marks: [f] }); var mine = run; later(1300, function () { if (mine !== run) return; state('Acquisition area added', 1); dive.show('hole', { marks: [f, a] }); later(1900, d); }); } },
      { t: 'We stay 2.5 µm out of focus on purpose. In perfect focus, proteins almost vanish.', dive: 'hole', st: 'Defocus −2.5 µm', pair: [['good', 'image', 'defocused'], ['focus', 'image', 'in focus']] }] },
    { name: 'Test image', ch: 3, spot: 'scope', beats: [
      { t: 'Electrons harm the protein, so each place gets one real picture. Template Execution tries it.', tool: 'Template', go: 'Execute', dive: 'hole', see: { marks: [{ at: [0.5, 0.5], d: 0.3 }] }, st: 'Defocus −2.5 µm', during: 'Beam on …', act: zoom('image', 'Taking a picture …') },
      { t: 'There they are! Each small ring is one apoferritin, 12 nm wide.', dive: 'image', see: { flash: true }, st: 'Picture saved' },
      { t: 'The best picture: many proteins side by side, none on top of each other.', dive: 'image', pair: [['good', 'image', 'spread out'], ['many', 'image', 'crowded']] },
      { t: 'And enough of them. Empty pictures cost time.', dive: 'image', pair: [['good', 'image', 'enough'], ['few', 'image', 'too few']] },
      { t: 'Last check: is it really clear ice? Stripes mean crystals.', dive: 'image', pair: [['good', 'image', 'clear'], ['crystal', 'image', 'crystals']] }] },
    { name: 'Decide', ch: 3, spot: 'scope', beats: [
      { t: 'This grid is good! We mark the best squares in the atlas. Here we collect data.', st: '9 squares marked', dive: 'grid', see: { marks: BEST } },
      { t: 'A bad grid helps too. It tells you what to change next time.', pair: [['thick', 'image', 'Blot longer', 'Too thick'], ['thin', 'hole', 'Blot shorter', 'Too thin']], go: 'Next' },
      { t: 'Not enough protein, or a mound in each square? This helps.', pair: [['few', 'image', 'More protein', 'Too few'], ['uneven', 'square', 'Treat again', 'Uneven']], go: 'Next' },
      { t: 'With automatic screening, 12 grids take about 6 hours. Not all will be good. That is normal.', go: 'Collect data' }] },
    /* ---- scene 4: data collection. The numbers are those of Hamdi and others, apoferritin on a Glacios ---- */
    { name: 'Settings', ch: 4, spot: 'scope', beats: [
      { t: 'Now we collect the real data. Our best squares are still marked.', dive: 'grid', see: { marks: BEST }, st: '9 squares marked' },
      { t: 'First the settings. In EPU they are called presets, and they are in Preparation.', tool: 'Preparation', go: 'Open the presets', dive: 'grid', see: { marks: BEST }, st: '9 squares marked', act: function (d) { d(); } },
      { t: 'We go closer than before: 150 000×. One pixel is 0.96 Å, about as small as an atom.', dive: 'grid', sheet: 0 },
      { t: 'Big pixels cannot show small details.', dive: 'grid', sheet: 0, pair: [['good', 'image', 'small pixels'], ['coarse', 'image', 'big pixels']] }] },
    { name: 'Dose', ch: 4, spot: 'scope', beats: [
      { t: 'The dose: 28 electrons for each Å². Enough to see the protein, few enough to spare it.', dive: 'grid', sheet: 1 },
      { t: 'Too few electrons, and the picture is only noise.', dive: 'grid', sheet: 1, pair: [['good', 'image', 'right dose'], ['weak', 'image', 'too few']] },
      { t: 'Too many, and the beam destroys the protein.', dive: 'grid', sheet: 1, pair: [['good', 'image', 'right dose'], ['burnt', 'image', 'too many']] }] },
    { name: 'Movie', ch: 4, spot: 'scope', beats: [
      { t: 'Each picture is really a short movie of 30 frames. EPU calls them fractions. Why a movie?', dive: 'grid', sheet: 2 },
      { t: 'Because the ice moves a little when the beam hits it. Watch!', go: 'Play the movie', dive: 'image', during: 'It moves most at the beginning.', act: function (d) { var n = 0, mine = run; if (!calm()) (function tick() { if (mine !== run || n > 29) return; state('Frame ' + ++n + ' of 30', 1); later(110, tick); })(); dive.show('image', { drift: true }, d); } },
      { t: 'Afterwards the computer lines up the frames. If not, everything is smeared.', dive: 'image', pair: [['good', 'image', 'lined up'], ['smear', 'image', 'smeared']] }] },
    { name: 'Defocus', ch: 4, spot: 'scope', beats: [
      { t: 'In the template we give a list: every movie gets another defocus, from −0.8 to −1.6 µm.', dive: 'grid', sheet: 3 },
      { t: 'Each defocus hides some details. Together, the movies show them all.', dive: 'grid', sheet: 3, pair: [['low', 'image', 'finer detail', '−0.8 µm'], ['high', 'image', 'more contrast', '−1.6 µm']] }] },
    { name: 'Holes', ch: 4, spot: 'scope', beats: [
      { t: 'Now the holes, in all good squares. Find Holes again.', tool: 'Hole Selection', go: 'Find Holes', dive: 'square', during: 'All of them, square after square.', act: function (d) { state('Finding holes …', 1); dive.show('square', { marks: ALLHOLES }); later(1600, d); } },
      { t: 'Filter Ice Quality takes out holes with bad ice. Holes at the bars go too.', dive: 'square', see: { marks: GOODHOLES }, st: '49 of 81 holes kept' }] },
    { name: 'Beam', ch: 4, spot: 'scope', beats: [
      { t: 'In Template Definition, we place the beam on the hole.', tool: 'Template Definition', go: 'Place the beam', dive: 'hole', during: 'It covers the hole and a rim of foil.', act: function (d) { state('Beam on …', 1); dive.show('hole', { marks: [{ at: [0.5, 0.5], d: 0.97, kind: 'ok', label: 'Beam', inside: true }] }); later(1900, d); } },
      { t: 'The rim must be equally wide on all sides.', dive: 'hole', st: 'Beam centred', pair: [['beamok', 'beam', 'centred'], ['beamoff', 'beam', 'off centre']] }] },
    { name: 'Start', ch: 4, spot: 'scope', beats: [
      { t: 'All set. In Automated Acquisition, we press Start!', tool: 'Automated Acquisition', go: 'Start', dive: 'hole', st: '300 holes chosen', during: 'Move, focus, movie, next hole. All by itself.', act: collect },
      { t: '300 movies take less than 12 hours, so it often runs at night.', dive: 'hole', wall: true, st: 'Movie 300 of 300' },
      { t: 'We still look in now and then: check focus and beam every 20 to 30 holes.', tags: [['Collecting', [30, 86, -128]]] }] },
    { name: 'Check', ch: 4, spot: 'scope', beats: [
      { t: 'While EPU collects, a second program like cryoSPARC Live checks every picture.', dive: 'image', live: true, st: 'Movie 57 checked' },
      { t: 'It turns a picture into a pattern of rings. This is the power spectrum.', dive: 'image', live: true, wall: 'rings', st: 'Movie 57 checked' },
      { t: 'Round rings, and many of them: the picture is sharp. Oval rings: correct the lenses.', dive: 'image', live: true, pair: [['rings', 'fft', 'round'], ['oval', 'fft', 'oval']] },
      { t: 'Rings on two sides only? The picture drifted. Leave it out.', dive: 'image', live: true, pair: [['rings', 'fft', 'all round'], ['cut', 'fft', 'cut off']] },
      { t: 'And did we hit the hole?', dive: 'image', live: true, pair: [['good', 'image', 'in the hole'], ['missed', 'image', 'half on foil']] },
      { t: 'Done! 300 movies hold about 210 000 proteins. Next, the computer sorts them.', go: 'Sort the proteins' }] },
    /* ---- scene 5: 2D classification, in cryoSPARC's order of work ---- */
    { name: 'Import', ch: 5, spot: 'desk', beats: [
      { t: 'The microscope has done its part. Now the computer works.', tags: [['Computer', [-34, 32.5, -142]]] },
      { t: 'Press Import. First each movie is lined up, and its defocus is measured.', tool: 'Import', dive: 'image', st: '300 movies', during: 'One sharp picture from each movie.', act: function (d) { state('Lining up frames …', 1); var mine = run; later(2400, function () { if (mine === run && !calm()) state('Measuring defocus …', 1); }); dive.show('image', { drift: true }, d); } },
      { t: 'Bad movies go out now. They would only add noise.', dive: 'image', pair: [['good', 'image', 'keep it'], ['smear', 'image', 'throw it out']] }] },
    { name: 'Pick', ch: 5, spot: 'desk', beats: [
      { t: 'Press Pick. The program looks for round things as wide as our protein.', tool: 'Pick', dive: 'image', st: 'Movies ready', during: 'There! And there!', act: function (d) { state('Looking for proteins …', 1); dive.show('image', { marks: picks() }); later(1500, d); } },
      { t: 'We look at some pictures. Does each protein have a circle, and only the proteins?', dive: 'image', see: function () { return { marks: picks() }; }, st: 'Proteins found', pair: [['picked', 'picks', 'on proteins'], ['mispicked', 'picks', 'on dirt']] }] },
    { name: 'Extract', ch: 5, spot: 'desk', beats: [
      { t: 'Press Extract. Each protein is cut out in a small box of its own.', tool: 'Extract', dive: 'image', see: function () { return { marks: picks() }; }, st: 'Proteins found', during: 'Box after box …', act: boxes },
      { t: 'Can you see the proteins? Barely. Each box is almost only noise.', dive: 'image', wall: 'boxes', st: 'Thousands of boxes' },
      { t: 'The box is about twice as wide as the protein. Too small, and it is cut off.', dive: 'image', wall: 'boxes', pair: [['roomy', 'box', 'enough room'], ['tight', 'box', 'too small']] }] },
    { name: 'Average', ch: 5, spot: 'desk', beats: [
      { t: 'Here is one protein. Now we add up many boxes of the same view. Watch!', go: 'Add them up', dive: 'image', wall: 'one', st: '1 box', during: 'Noise is different each time, so it fades. The protein stays.', act: addUp },
      { t: '1000 boxes together, and there it is. This is the whole trick!', dive: 'image', wall: 'sum', st: '1000 boxes added' }] },
    { name: 'Classify', ch: 5, spot: 'desk', beats: [
      { t: 'But the proteins lie in all directions. Press Classify to sort them by view.', tool: 'Classify', dive: 'image', wall: 'mixed', st: 'Not sorted yet', during: 'Compare, sort, add up. Again and again.', act: sorting },
      { t: 'Each circle is a class: the average of one view. The bright rods and dots are helices.', dive: 'image', wall: 'classes', st: '20 classes' }] },
    { name: 'Select', ch: 5, spot: 'desk', beats: [
      { t: 'Not all are good. We keep sharp classes with detail inside.', dive: 'image', wall: 'classes', pair: [['sharp', 'klass', 'sharp'], ['fuzzy', 'klass', 'blurry']] },
      { t: 'Ice is no protein! It has hard edges.', dive: 'image', wall: 'classes', pair: [['sharp', 'klass', 'protein'], ['iceclass', 'klass', 'ice']] },
      { t: 'And there should be one protein in the box, not two.', dive: 'image', wall: 'classes', pair: [['sharp', 'klass', 'one'], ['pairclass', 'klass', 'two']] },
      { t: 'Press Select, and we click on the good ones.', tool: 'Select', dive: 'image', wall: 'classes', st: '20 classes', during: 'Green stays, red goes.', act: choose },
      { t: '14 classes stay. All proteins in the other 6 are thrown out.', dive: 'image', wall: 'chosen', st: '14 classes kept' },
      { t: 'We need many different views to build the protein in 3D. Only one? Back to freezing!', dive: 'image', wall: 'chosen', pair: [['allviews', 'views', 'many views'], ['oneview', 'views', 'only one']] },
      { t: 'Done! In one run on a Glacios, 750 000 proteins went in and 694 000 stayed.', go: 'Build the 3D map' }] },
    /* ---- scene 6: the 3D map ---- */
    { name: 'Idea', ch: 6, spot: 'idea', beats: [
      { t: 'How do flat pictures become 3D? Each class shows our protein from another side.', map: { cards: 1 } },
      { t: 'Here each one stands where it was seen from. Turn them with your finger!', map: { cards: 1 } }] },
    { name: 'First map', ch: 6, spot: 'map', beats: [
      { t: 'Press Build. The program finds out by itself which picture belongs where.', tool: 'Build', dive: 'image', glass: true, map: { cards: 1 }, spot: 'idea', st: '14 classes', during: 'All pictures are put together …', act: function (d) { state('Finding directions …', 1); D('goTo', 'map', 2.4); M('gather', d); } },
      { t: 'A first map! Round and smooth. We cannot see any detail yet.', dive: 'image', glass: true, map: { level: 0 }, st: 'About 16 Å' }] },
    { name: 'Refine', ch: 6, spot: 'map', beats: [
      { t: 'Press Refine. Each picture is compared with the map and put in a better place.', tool: 'Refine', dive: 'image', glass: true, map: { level: 0 }, st: 'About 16 Å', during: 'A better map gives better places. Better places give a better map.', act: refine([1]) },
      { t: 'Rods appear! Each rod is a helix of the protein. Turn it with your finger.', dive: 'image', glass: true, map: { level: 1 }, st: 'About 7 Å' },
      { t: 'It can still get better. Press Refine again.', tool: 'Refine', dive: 'image', glass: true, map: { level: 1 }, st: 'About 7 Å', during: 'Round after round …', act: refine([2, 3]) },
      { t: 'Now the rods have small bumps. Those are the side chains!', dive: 'image', glass: true, map: { level: 3 }, st: 'About 3 Å' },
      { t: 'The smaller the number in Å, the finer the detail.', dive: 'image', glass: true, map: { level: 3 }, pair: [['sharpmap', 'map', '3 Å'], ['blob', 'map', '16 Å']] },
      { t: 'Views missing? Then the map is stretched. That is why we checked the classes.', dive: 'image', glass: true, map: { level: 3 }, pair: [['sharpmap', 'map', 'all views'], ['stretched', 'map', 'views missing']] }] },
    { name: 'Symmetry', ch: 6, spot: 'map', beats: [
      { t: 'Our shell is built from equal parts. Press Copies to see one.', tool: 'Copies', dive: 'image', glass: true, map: { level: 3 }, st: 'About 3 Å', during: 'The gold part is one copy of the protein.', act: function (d) { M('one', d); } },
      { t: '24 equal copies! Each picture shows all of them, so it counts 24 times.', dive: 'image', glass: true, map: { level: 3, one: 1 }, st: '24 copies' }] },
    { name: 'Inside', ch: 6, spot: 'map', beats: [
      { t: 'And what is inside? Press Cut.', tool: 'Cut', dive: 'image', glass: true, map: { level: 3, one: 1 }, st: '24 copies', during: 'Careful …', act: function (d) { M('cut', d); } },
      { t: 'It is hollow! In our body, this shell stores iron. Apoferritin is the empty shell.', dive: 'image', glass: true, map: { level: 3, one: 1, cut: 1 }, st: 'Cut in half' }] },
    { name: 'Check', ch: 6, spot: 'map', beats: [
      { t: 'How sharp is it really? Press Check. It makes 2 maps, each from half of the proteins.', tool: 'Check', dive: 'image', glass: true, map: { level: 3 }, st: 'About 3 Å', during: 'Now it compares the two maps.', act: function (d) { state('Comparing …', 1); later(1600, d); } },
      { t: 'Left: rough shape. Right: fine detail. Below the dashed line, the 2 maps no longer agree.', dive: 'image', wall: 'fsc', st: 'Resolution 2.7 Å' },
      { t: 'The curve must fall to zero. If it stays up, something is wrong with the data.', dive: 'image', wall: 'fsc', pair: [['curve', 'fsc', 'falls'], ['nofall', 'fsc', 'stays up']] },
      { t: 'Done! 2.7 Å from a Glacios. Next, we build the protein into the map.', map: { level: 3, one: 1 }, go: 'Build the model' }] },
    /* ---- scene 7: model building, in the order of Hamdi and others ---- */
    { name: 'Start', ch: 7, spot: 'map', beats: [
      { t: 'This is the map of one copy. Now we put the protein into it, atom by atom.', build: { show: 'copy', chain: 'none' } },
      { t: 'We need not start from nothing. A known or predicted structure is a good start.', build: { show: 'copy', chain: 'away' } }] },
    { name: 'Fit', ch: 7, spot: 'map', beats: [
      { t: 'Press Fit. The structure is moved and turned until it lies in the map.', tool: 'Fit', dive: 'image', glass: true, build: { show: 'copy', chain: 'away' }, st: 'Not fitted', act: function (d) { state('Fitting …', 1); B('fit', d); }, during: 'A bit up, a bit round …' },
      { t: 'Every helix, in gold, lies in its own rod. Turn it and look!', dive: 'image', glass: true, build: { show: 'copy', chain: 'in' }, st: 'Fitted' }] },
    { name: 'Sequence', ch: 7, spot: 'map', beats: [
      { t: 'Closer! The net is the map, the sticks are atoms. But many side chains stick out.', dive: 'image', glass: true, strip: 2, build: { show: 'zoom', slip: 2 }, st: inMap(2) },
      { t: 'The chain has slipped. Press Sequence: we move the letters along until they fit.', tool: 'Sequence', dive: 'image', glass: true, strip: 2, build: { show: 'zoom', slip: 2 }, st: inMap(2), during: 'One place … and one more …', act: slide },
      { t: 'Now it fits! Big side chains lie in big bumps, like Y, tyrosine.', dive: 'image', glass: true, strip: 0, build: { show: 'zoom' }, st: inMap(0) },
      { t: 'The same helix, slipped by only one place. Always check the sequence!', dive: 'image', glass: true, build: { show: 'zoom' }, pair: [['infit', 'fit', '100 % in'], ['slipped', 'fit', MODEL.score.slip[1] + ' % in']] }] },
    { name: 'Side chain', ch: 7, spot: 'map', beats: [
      { t: 'One side chain still points the wrong way. The red one! Its bump is empty.', tool: 'Turn', dive: 'image', glass: true, build: { show: 'zoom', turn: true }, st: MODEL.score.whole + ' % in the map', during: 'Round the bond … there!', act: function (d) { state('Turning …', 1); B('rotamer', d); } },
      { t: 'Side chains turn only about their bonds, in a few favourite ways.', dive: 'image', glass: true, build: { show: 'zoom' }, pair: [['turnok', 'fit', 'in the net'], ['turnbad', 'fit', 'in nothing']] }] },
    { name: 'Refine', ch: 7, spot: 'map', beats: [
      { t: 'Press Refine. The computer moves all atoms a little, for the best fit and normal bonds.', tool: 'Refine', dive: 'image', glass: true, build: { show: 'zoom', rough: true }, st: 'Before', during: 'Every atom finds its place.', act: function (d) { state('Refining …', 1); B('refine', d); } },
      { t: 'An honest rule: where the map shows nothing, we build nothing.', dive: 'image', glass: true, build: { show: 'zoom' }, st: 'Refined' }] },
    { name: 'Check', ch: 7, spot: 'map', beats: [
      { t: 'Does it make sense as a protein? Press Check.', tool: 'Check', dive: 'image', glass: true, build: { show: 'zoom' }, st: 'Refined', during: 'Every amino acid is measured.', act: function (d) { state('Checking …', 1); later(1300, d); } },
      { t: 'Each dot is one amino acid. A backbone bends only in some ways: the light areas.', dive: 'image', wall: 'rama', st: 'One dot, one amino acid' },
      { t: 'In the published Glacios model, 98.9 % lie in the best areas. Many dots outside? Go back!', dive: 'image', pair: [['dots', 'rama', 'inside'], ['astray', 'rama', 'outside']] }] },
    { name: 'Finish', ch: 7, spot: 'map', beats: [
      { t: '24 copies, and the shell is complete. Every atom has its place!', build: { show: 'shell' } },
      { t: 'We share it: the map goes to the database EMDB, the model to the PDB. Free for everyone.', build: { show: 'shell' } },
      { t: 'You did it! From a drop of protein to its atoms. That is cryo-EM.', build: { show: 'shell' }, go: 'Good and bad pictures', end: true }] }
  ];
  var BEATS = []; TOUR.forEach(function (s, i) { s.beats.forEach(function (b, k) { b.step = i; b.k = k; b.i = BEATS.length; b.done = s.beats.slice(0, k).some(function (x) { return x.act; }); b.gear = BEATS.filter(function (x) { return x.act && x.act.gear; }).length; BEATS.push(b); }); });
  /* where the camera stands once a movement is over */
  var AFTER = { 'Pick up': 'freezer', Sample: 'grid', 'Blot and plunge': 'splash' };

  var S = { at: 0, n: BEATS.length }, run = 0, timer = 0, shell = { text: $('maps').textContent, pictures: $('views'), turns: JSON.parse($('turns').textContent), model: MODEL }, room = new Room($('gl'), $('labels'), calm, shell);
  window.photo = function (what) { return room.ok ? room.photo(what) : null; };
  function B(name, a) { if (room.ok) room.builder[name](a); else a(); }
  /* a movement of the map; without 3D it is skipped */
  function M(name, a, b) { if (room.ok) room.map[name](a, b); else (b || a)(); }
function refine(list) { return function (d) { var mine = run, A = ['16', '7', '5', '3']; (function one(k) { if (mine !== run) return; if (k === list.length) return later(300, d); state('Round ' + (list[0] + k) + ' …', 1); M('to', list[k], function () { if (mine !== run) return; state('About ' + A[list[k]] + ' Å', 1); later(800, function () { one(k + 1); }); }); })(0); }; }
  var dive = new Dive($('dive'), $('marks'), calm);
  if (!room.ok) document.body.classList.add('no3d');
  /* without WebGL the movements are skipped and the texts still work */
  function D(name) { var a = [].slice.call(arguments, 1); if (room.ok) return room[name].apply(room, a); a.reverse().some(function (f) { if (typeof f === 'function') { f(); return true; } }); }

  function say(text, warn) { $('words').textContent = text; $('bubble').classList.toggle('warn', !!warn); if (!calm()) { $('bubble').classList.remove('pop'); void $('bubble').offsetWidth; $('bubble').classList.add('pop'); } }
  function cards(list) { var c = $('cards'); c.textContent = ''; c.className = list.length === 1 ? 'one' : TOUR[BEATS[S.at].step].ch > 1 ? 'big' : ''; list.forEach(function (x) { c.append(x); }); frame(); }
  /* the room moves up, so that what matters is never behind the bubble */
  function frame() { room.pad = $('ui').offsetHeight + 8; room.head = $('top').offsetHeight; var low = document.body.classList.contains('beside') && matchMedia('(max-height: 480px) and (min-width: 540px)').matches; lens(); dive.right = low ? innerWidth * 0.46 : 0; dive.pad = low ? 6 : $('talk').offsetHeight + $('nav').offsetHeight + 30; dive.head = $('top').offsetHeight; dive.wake(); }
  function first(step) { return TOUR[step].beats[0].i; }
  /* Back goes one bubble back; on the very first bubble its place is taken by the list of scenes */
  /* on the 3D map the window of the program is the lens: what matters has to lie inside it */
  var port = null;
  function lens() { if (port && BEATS[S.at].glass) { room.head = port.y; room.pad = innerHeight - port.y - port.h; } }
  function buttons(go, act) {
    var n = $('next'), b = $('back'); n.hidden = b.hidden = !go; n.textContent = go || ''; n.onclick = act || null;
    b.textContent = S.at ? 'Back' : 'Choose a scene'; b.onclick = S.at ? back : function () { menu(true); };
  }
  function pins(list, hot) { return room.ok ? room.hot((list || []).map(function (t) { return { label: t[0], at: t[1], tag: true }; }).concat(hot || [])) : []; }

  function pose(s, done, gearDone) {
    var n = s + (done ? 1 : 0);                            // how far the grid has come
    if (room.ok) room.pose({ closed: n > 4 && n < 8, held: n > 4 && n < 8, drop: n === 6, pool: n === 7, gear: gearDone });
    tablet(s < 2 ? null : P.eth);
  }
  /* fresh: the room is not already in the right state, because we came from another step or went back */
  function show(i, fresh) {
    clearInterval(timer); var mine = ++run, b = BEATS[i], s = TOUR[b.step]; S.at = i; save();
    room.paused = !!b.dive && !b.glass; if (room.ok) { room.map.put(b.map); room.builder.put(b.build); room.build = b.build; }
    if (fresh) { var spot = b.spot || b.done && AFTER[s.name] || s.spot; pose(b.step, b.done, b.gear); if (b.dive) D('set', spot); else D('goTo', spot, i ? 1.3 : 0.01); }
    else if (b.spot && room.ok && room.spot() !== b.spot) D(b.cut ? 'set' : 'goTo', b.spot);
    if (b.dive) dive.show(b.dive, b.pair ? { dark: true, glass: b.glass && room.ok } : b.glass ? { glass: room.ok, blank: true } : typeof b.see === 'function' ? b.see() : b.see); else dive.hide();
    progress(b.step); say(b.t, b.warn);
    cards(b.pair ? b.pair.map(function (p) { return card.apply(null, p); }) : []);
    var label = b.go || b.tool && 'Press ' + b.tool || (b.pair ? 'Got it' : 'Next');
    function next() {
      if (mine !== run) return; clearInterval(timer);
      if (b.end) return library();
      if (!b.act) return go(i + 1);
      mine = ++run; buttons(null); pins([]); cards([]); if (b.during) say(b.during); frame();
      later(b.tool || b.click || b.marks ? 400 : 0, function () { if (mine === run) use(b, act); });         // first let the window come to rest under the new bubble
      function act() { if (mine === run) b.act(function () { if (mine === run) go(i + 1); }); }
    }
    function go(k) { show(k, BEATS[k].step !== b.step); }
    program(b, next); buttons(label, next); frame();
    var nodes = pins(b.tags, b.act && b.at ? [{ label: b.go, at: b.at, act: next }] : []);
    if (b.cool) cool(nodes[0]);
    if (i) $('next').focus({ preventScroll: true });
  }
  function back() { if (S.at) show(S.at - 1, true); }
  function progress(at) {
    $('name').textContent = TOUR[at].name; var ol = $('steps'); ol.textContent = ''; ol.setAttribute('aria-label', 'Scene ' + TOUR[at].ch + ', ' + TOUR[at].name);
    TOUR.forEach(function (t, k) { if (t.ch === TOUR[at].ch) ol.append(el('li', { className: k < at ? 'done' : k === at ? 'now' : '' })); });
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

  /* ---------- the program: EPU in scenes 3 and 4, with its tasks and their order but not its screens; a made-up one afterwards ---------- */
  var SETS = { 3: ['EPU, simplified', 'Atlas', 'Square Selection', 'Auto Functions', 'Hole Selection', 'Template'], 4: ['EPU, simplified', 'Preparation', 'Hole Selection', 'Template Definition', 'Automated Acquisition'], live: ['Live processing', 'Import', 'Pick', 'Extract', 'Classify', 'Select'], 5: ['Processing', 'Import', 'Pick', 'Extract', 'Classify', 'Select'], 6: ['3D map', 'Build', 'Refine', 'Copies', 'Cut', 'Check'], 7: ['Model building', 'Fit', 'Sequence', 'Turn', 'Refine', 'Check'] }, TOOLS = [], tools = {}, shown = 0;
  function toolset(ch, live) {
    dive.top = ch === 4 ? 150000 : 0; dive.plain = ch > 4; if (live) ch = 'live';
    if (shown === ch) return; shown = ch; $('title').textContent = SETS[ch][0]; TOOLS = SETS[ch].slice(1); tools = {}; $('tools').textContent = ''; $('tools').style.gridTemplateColumns = 'repeat(' + TOOLS.length + ', minmax(0, 1fr))';
    TOOLS.forEach(function (t) { tools[t] = el('button', { type: 'button', className: 'tool', textContent: t, tabIndex: -1 }); $('tools').append(tools[t]); });
  }
  [['Magnification', '150 000×'], ['Dose', '28 e⁻/Å²'], ['Movie', '30 frames'], ['Defocus', '−0.8 to −1.6 µm']].forEach(function (x) { $('sheet').append(el('p', {}, [el('span', { textContent: x[0] }), el('b', { textContent: x[1] })])); });
  /* the movies as they come in: twelve small pictures stand for 300 */
  function tile(k) { var c = $('wall').getContext('2d'), t = document.createElement('canvas'); Ice.paint(t, 'image', { t: 30 + (k * 7) % 22, wet: 1 }, 40 + k); c.drawImage(t, 90, 60, 220, 220, (k % 4) * 162 + 4, Math.floor(k / 4) * 162 + 4, 154, 154); }
  function wall(full) { var w = $('wall'); w.width = 652; w.height = 490; w.hidden = false; if (full) for (var k = 0; k < 12; k++) tile(k); }
  /* 2D classification: what the wall shows while the program works */
  function picks() { return dive.proteins().map(function (q) { return { at: q, d: 0.058, thin: true, kind: 'ok' }; }); }
  function pen() { var w = $('wall'); w.hidden = false; return w.getContext('2d'); }
  function repeat(times, ms, f, d) { var mine = run, k = 0; (function one() { if (mine !== run) return; if (k === times) return later(500, d); f(k++); later(ms, one); })(); }
  function boxes(d) { if (calm()) return d(); var c = pen(); Classes.clear(c); repeat(20, 130, function (k) { Classes.box(c, k); state('Box ' + (k + 1), 1); }, d); }
  var STEPS = [1, 2, 3, 5, 8, 12, 20, 32, 50, 80, 125, 200, 320, 500, 700, 1000];
  function addUp(d) { if (calm()) return d(); var c = pen(), a = new Classes.Average(0); repeat(STEPS.length, 330, function (k) { a.add(STEPS[k] - a.n); Classes.large(c, a); state(a.n + (a.n > 1 ? ' boxes' : ' box') + ' added', 1); }, d); }
  function sorting(d) { if (calm()) return d(); var c = pen(); repeat(20, 210, function (k) { Classes.classes(c, (k + 1) / 20); state('Round ' + (k + 1) + ' of 20', 1); }, d); }
  function choose(d) {
    if (calm()) return d(); var c = pen(), kept = 0;
    repeat(20, 260, function (k) {
      var w = $('wall').getBoundingClientRect(), o = $('pc').getBoundingClientRect(), z = Math.min(w.width / Classes.W, w.height / Classes.H), p = Classes.cell(k);
      move([w.left - o.left + (w.width - Classes.W * z) / 2 + (p[0] + Classes.T * 0.6) * z, w.top - o.top + (w.height - Classes.H * z) / 2 + (p[1] + Classes.T * 0.6) * z], 0.16);
      Classes.mark(c, k); if (Classes.good(k)) kept++; state(kept + ' kept', 1);
    }, d);
  }
  function collect(d) {
    var mine = run, k = 0; if (calm()) return d(); wall();
    (function one() { if (mine !== run) return; if (k === 12) return later(500, d); tile(k++); state('Movie ' + k * 25 + ' of 300', 1); later(330, one); })();
  }
  function state(text, busy) { $('state').textContent = text; $('state').className = busy ? 'busy' : ''; }
  dive.moved = function (p) { port = p; lens(); var s = $('pc').style; s.left = p.x + 'px'; s.width = p.w + 'px'; s.top = p.y - $('pctop').offsetHeight + 'px'; s.height = p.h + $('pctop').offsetHeight + $('tools').offsetHeight + 'px'; };
  function program(b, press) {                             // b: the beat, or nothing to close the program
    var on = !!(b && b.dive); if (on) toolset(TOUR[b.step].ch, b.live); $('sheet').hidden = !(on && b.sheet >= 0 && !b.pair); $('wall').hidden = true; strip(on ? b.strip : undefined); if (on && b.wall === true) wall(true); else if (on && ['fsc', 'rings', 'rama'].indexOf(b.wall) > -1 && !b.pair) { $('wall').hidden = false; Ice.paint($('wall'), b.wall === 'rings' ? 'fft' : b.wall, {}, 1, 600); } else if (on && b.wall && !b.pair) { $('wall').hidden = false; Classes.wall($('wall'), b.wall); }
    [].forEach.call($('sheet').children, function (p, k) { p.className = k === b.sheet ? 'on' : ''; });
    document.body.classList.toggle('beside', on && !b.pair); $('pc').hidden = !on; if (!on) return;
    dive.bars = { top: $('pctop').offsetHeight, bottom: $('tools').offsetHeight }; if (port) dive.moved(port);      // measured only now: a hidden window has no height
    $('pc').classList.toggle('off', !!b.pair); state(b.st || 'Ready');
    TOOLS.forEach(function (t) { var hot = b.tool === t; tools[t].classList.toggle('use', hot); tools[t].disabled = !hot; tools[t].onclick = hot ? press : null; });
    function rest() { var p = $('pc').getBoundingClientRect(); move([p.width * 0.72, p.height * 0.6], 0); }
    rest(); setTimeout(rest, 120);                         // again once the window has its size
    $('mouse').style.visibility = b.tool || b.click || b.marks ? '' : 'hidden';
  }
  function move(p, sec) { var m = $('mouse').style; m.transitionDuration = sec / dive.speed + 's'; m.transform = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)'; }
  /* move the pointer to a place on the screen, click, then go on */
  function clickAt(p, f) {
    if (calm()) return f(); var o = $('pc').getBoundingClientRect(); move([p[0] - o.left, p[1] - o.top], 0.6);
    later(700, function () { $('mouse').classList.add('down'); later(220, function () { $('mouse').classList.remove('down'); f(); }); });
  }
  function use(b, f) {
    if (b.tool) { var r = tools[b.tool].getBoundingClientRect(); return clickAt([r.left + r.width / 2, r.top + r.height / 2], function () { tools[b.tool].classList.remove('use'); if (b.marks) one(0); else f(); }); }
    if (b.click) return clickAt(dive.at(b.click[0], b.click[1]), f);
    if (!b.marks) return f();
    one(0);
    function one(k) { if (k === b.marks.length) return later(500, f); clickAt(dive.at(b.marks[k].at[0], b.marks[k].at[1]), function () { dive.show(b.dive, { marks: b.marks.slice(0, k + 1) }); state(k + 1 + (k ? ' places' : ' place') + ' marked'); one(k + 1); }); }
  }

  /* ---------- good and bad ice: one picture at a time ---------- */
  var ids = Object.keys(KINDS).filter(function (k) { return !KINDS[k].hide; }), at = 0, turn = 0;
  function library() { at = turn = 0; $('book').hidden = false; room.paused = true; page(); $('fwd').focus({ preventScroll: true }); }
  function page() {
    var k = KINDS[ids[at]], l = k.l[turn % k.l.length], c = $('pic'); paint(c, l, k.o, rnd()); c.setAttribute('aria-label', 'Simulated picture. ' + k.n);
    $('frame').className = k.ok ? 'ok' : 'no'; $('kind').textContent = k.ok ? 'Good' : 'Bad'; $('what').textContent = k.n; $('sign').textContent = k.s; $('zoom').textContent = LEVELS[l]; $('num').textContent = at + 1 + ' of ' + ids.length;
  }
  $('fwd').onclick = function () { at = (at + 1) % ids.length; turn = 0; page(); };
  $('prev').onclick = function () { at = (at + ids.length - 1) % ids.length; turn = 0; page(); };
  $('more').onclick = function () { turn++; page(); };
  $('leave').onclick = function () { $('book').hidden = true; room.paused = !!BEATS[S.at].dive && !BEATS[S.at].glass; if (BEATS[S.at].end) show(0, true); };
  $('ice').onclick = function () { $('menu').hidden = true; library(); };

  /* ---------- the menu: go to any scene ---------- */
  function menu(open) { $('menu').hidden = !open; room.paused = open || !!BEATS[S.at].dive && !BEATS[S.at].glass; if (open) { [].forEach.call($('scenes').children, function (b, k) { b.setAttribute('aria-current', k + 1 === TOUR[BEATS[S.at].step].ch); }); $('shutMenu').focus({ preventScroll: true }); } }
  SCENES.forEach(function (c, k) {
    var start = TOUR.map(function (t) { return t.ch; }).indexOf(k + 1);
    $('scenes').append(el('button', { type: 'button', className: 'scene', onclick: function () { $('menu').hidden = true; show(first(start), true); } }, [el('i', { textContent: k + 1 }), el('b', { textContent: c[0] }), el('span', { textContent: c[1] })]));
  });
  $('open').onclick = function () { menu(true); }; $('shutMenu').onclick = function () { menu(false); };

  /* ---------- sources, in three short pages ---------- */
  function tab(n) { [].forEach.call($('sources').querySelectorAll('section'), function (s, i) { s.hidden = i !== n; }); [].forEach.call($('tabs').children, function (b, i) { b.setAttribute('aria-pressed', i === n); }); }
  [].forEach.call($('tabs').children, function (b, i) { b.onclick = function () { tab(i); }; });
  $('about').onclick = function () { menu(false); tab(0); $('sources').showModal(); }; $('shut').onclick = function () { $('sources').close(); };

  /* ---------- start ---------- */
  function save() { var h = window.claude && window.claude.hot; if (h && h.snapshot && !save.on) { save.on = true; h.snapshot(function () { return S; }); } }
  window.addEventListener('resize', frame);
  function boot(d) { dive.fresh(rnd()); show(d && d.n === BEATS.length && BEATS[d.at] ? d.at : 0, true); document.body.classList.add('ready'); }
  window.game = { state: function () { return S; }, room: room, dive: dive, beats: BEATS, show: show };        // for the tests
  Ice.load($('sprites').src, function () { Classes.load($('views').src, start); });
  function start() { var h = window.claude && window.claude.hot; if (h && h.ready) h.ready(boot); else boot(h && h.data); }
})();
