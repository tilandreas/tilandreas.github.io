/* The furniture of the lab in 3D: one function per sprite name, so rooms/*.json decides what stands where in both views.
   Everything is drawn here from simple shapes; the machines are generic, and their shapes and colours are illustrative.
   Lengths are in squares of the floor. A model stands on y = 0 with its middle at x = 0, z = 0; its front looks to +z. */
(function (root) {
  'use strict';
  var C = {
    white: '#f3f7f8', body: '#e3eaed', shade: '#c6d2d8', steel: '#9fb0b9', mid: '#71858f', dark: '#344157', ink: '#1f2738', navy: '#0c2f38',
    top: '#eef3f5', edge: '#7fb2c8', blue: '#51789d', teal: '#2f9a9b', aqua: '#8fd6d8', violet: '#7a5cd6', amber: '#e8954a', gold: '#e3b341',
    red: '#d9535c', green: '#4fa36a', leaf: '#3f8f57', leaf2: '#5fae6c', wood: '#c9a274', wood2: '#a87f55', paper: '#fbfaf4', skin: '#4b74b8'
  };
  var TOP = 0.92;   // the height of a worktop

  function bench(k, w, cupboards) {
    k.box(w - 0.03, 0.055, 0.88, 0, TOP - 0.055, 0, C.top, { r: 0.015 });
    k.box(w - 0.05, 0.05, 0.84, 0, TOP - 0.105, 0, C.edge);
    var i, s, u = 0.52;
    if (cupboards) {
      k.box(w - 0.12, 0.74, 0.7, 0, 0.07, 0, C.body); k.box(w - 0.2, 0.07, 0.62, 0, 0, 0, C.dark);
      for (i = 0; i < w; i++) for (s = -1; s <= 1; s += 2) { k.box(0.92 - 0.06, 0.66, 0.02, i + 0.5 - w / 2, 0.11, s * 0.355, C.white, { r: 0.008 }); k.box(0.025, 0.16, 0.025, i + 0.5 - w / 2 + (i % 2 ? -0.34 : 0.34), 0.52, s * 0.378, C.mid); }
      return;
    }
    for (i = -1; i <= 1; i += 2) {
      var x = i * (w / 2 - u / 2 - 0.05);
      k.box(u, 0.74, 0.7, x, 0.07, 0, C.body); k.box(u - 0.06, 0.07, 0.62, x, 0, 0, C.dark);
      for (s = -1; s <= 1; s += 2) for (var d = 0; d < 3; d++) { k.box(u - 0.06, 0.21, 0.02, x, 0.1 + d * 0.235, s * 0.355, C.white, { r: 0.008 }); k.box(0.17, 0.02, 0.025, x, 0.235 + d * 0.235, s * 0.378, C.mid); }
    }
    if (w > 1.5) k.box(w - 2 * u - 0.1, 0.5, 0.03, 0, 0.3, 0, C.shade);
  }

  /* ---------- small things that stand on a bench ---------- */
  function rack(k, x, z, colour) {
    k.box(0.36, 0.09, 0.2, x, TOP, z, C.teal, { r: 0.01 });
    for (var i = 0; i < 5; i++) for (var j = 0; j < 3; j++) { k.cyl(0.02, 0.014, 0.07, x - 0.136 + i * 0.068, TOP + 0.075, z - 0.06 + j * 0.06, colour || C.aqua, { seg: 8 }); k.cyl(0.023, 0.023, 0.016, x - 0.136 + i * 0.068, TOP + 0.143, z - 0.06 + j * 0.06, C.white, { seg: 8 }); }
  }
  function flask(k, x, z, colour, s) {
    s = s || 1; var y = TOP + 0.002;
    k.lathe([[0, 0.012], [0.105, 0.012], [0.118, 0.03], [0.09, 0.115], [0, 0.115]], x, y, z, colour, { s: s });
    k.lathe([[0.118, 0], [0.135, 0.025], [0.05, 0.24], [0.045, 0.33], [0.06, 0.345]], x, y, z, '#dff2f5', { s: s, m: 'glass' });
    k.cyl(0.05 * s, 0.05 * s, 0.05 * s, x, y + 0.33 * s, z, C.steel, { seg: 16 });
  }
  function bottle(k, x, y, z, colour, s) {
    s = s || 1;
    k.lathe([[0, 0.006], [0.062, 0.006], [0.062, 0.13], [0, 0.13]], x, y, z, colour, { s: s });
    k.lathe([[0.066, 0], [0.068, 0.17], [0.032, 0.215], [0.03, 0.245]], x, y, z, '#e6f4f7', { s: s, m: 'glass' });
    k.cyl(0.036 * s, 0.036 * s, 0.045 * s, x, y + 0.24 * s, z, C.blue, { seg: 14 });
    k.cyl(0.0695 * s, 0.0695 * s, 0.06 * s, x, y + 0.055 * s, z, C.paper, { seg: 18 });
  }
  function pipettes(k, x, z) {
    k.cyl(0.13, 0.14, 0.025, x, TOP, z, C.dark); k.cyl(0.014, 0.014, 0.4, x, TOP, z, C.steel); k.cyl(0.1, 0.1, 0.02, x, TOP + 0.37, z, C.mid);
    [C.red, C.gold, C.blue, C.green].forEach(function (c, i) {
      var a = i * Math.PI / 2 + 0.6, px = x + Math.cos(a) * 0.105, pz = z + Math.sin(a) * 0.105;
      k.cyl(0.02, 0.016, 0.16, px, TOP + 0.24, pz, C.white, { seg: 10 }); k.cyl(0.009, 0.005, 0.15, px, TOP + 0.09, pz, C.shade, { seg: 8 }); k.cyl(0.013, 0.013, 0.05, px, TOP + 0.4, pz, c, { seg: 10 });
    });
  }
  function screen(k, w, h, x, y, z, art, o) { k.box(w + 0.03, h + 0.03, 0.025, x, y - 0.015, z, C.ink, Object.assign({ r: 0.006 }, o)); k.pic(w, h, x, y, z + 0.0145, art, o); }

  /* ---------- the pictures on screens and pages ---------- */
  function text(g, w, h, colours, n) { g.fillStyle = '#12303a'; g.fillRect(0, 0, w, h); for (var i = 0; i < n; i++) { g.fillStyle = colours[i % colours.length]; g.fillRect(w * 0.1, h * (0.12 + i * 0.8 / n), w * (0.3 + ((i * 37) % 50) / 100), h * 0.35 / n); } }
  var art = {
    code: function (g, w, h) { text(g, w, h, ['#63ced1', '#ef8949', '#cfe6ef', '#8fd053'], 7); },
    panel: function (g, w, h) { text(g, w, h, ['#7bf3f1', '#63ced1'], 3); },
    ready: function (g, w, h) { g.fillStyle = '#12303a'; g.fillRect(0, 0, w, h); g.fillStyle = '#8fd053'; g.fillRect(w * 0.12, h * 0.3, w * 0.5, h * 0.4); g.fillStyle = '#ef8949'; g.fillRect(w * 0.72, h * 0.3, w * 0.14, h * 0.4); },
    trace: function (g, w, h) { g.fillStyle = '#12303a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7bf3f1'; g.lineWidth = 3; g.beginPath(); for (var i = 0; i <= 60; i++) { var t = i / 60; g.lineTo(w * (0.06 + 0.88 * t), h * (0.85 - 0.62 * Math.exp(-Math.pow((t - 0.62) / 0.07, 2)) - 0.2 * Math.exp(-Math.pow((t - 0.25) / 0.05, 2)))); } g.stroke(); },
    gel: function (g, w, h) { g.fillStyle = '#e8f0f4'; g.fillRect(0, 0, w, h); for (var l = 0; l < 6; l++) for (var b = 0; b < (l ? 3 : 7); b++) { g.fillStyle = 'rgba(38,60,130,' + (l && b === 1 ? 0.9 : 0.4) + ')'; g.fillRect(w * (0.08 + l * 0.15), h * (l ? 0.18 + ((b * 29 + l * 7) % 60) / 100 : 0.1 + b * 0.12), w * 0.1, h * 0.035); } },
    page: function (g, w, h) { g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, w, h); g.fillStyle = '#7d8c99'; for (var c = 0; c < 2; c++) for (var i = 0; i < 9; i++) g.fillRect(w * (0.06 + c * 0.5), h * (0.1 + i * 0.09), w * (0.22 + ((i * 13 + c * 5) % 14) / 100), h * 0.02); g.fillStyle = '#c9ccc6'; g.fillRect(w * 0.495, 0, w * 0.01, h); },
    grid: function (g, w, h) { g.fillStyle = '#1b2f3a'; g.fillRect(0, 0, w, h); for (var i = 0; i < 7; i++) for (var j = 0; j < 5; j++) { g.fillStyle = 'rgba(160,214,216,' + (0.35 + ((i * 7 + j * 3) % 6) / 10) + ')'; g.beginPath(); g.arc(w * (0.1 + i * 0.133), h * (0.14 + j * 0.18), h * 0.06, 0, 7); g.fill(); } }
  };

  var MODELS = {
    /* mol-bio */
    'thermocycler': function (k) {
      bench(k, 2); k.box(0.5, 0.22, 0.56, -0.42, TOP, 0, C.body, { r: 0.04 }); k.box(0.46, 0.1, 0.4, -0.42, TOP + 0.21, -0.06, C.blue, { r: 0.04 }); k.box(0.2, 0.025, 0.05, -0.42, TOP + 0.27, 0.16, C.white);
      screen(k, 0.24, 0.12, -0.42, TOP + 0.05, 0.285, art.panel); rack(k, 0.35, 0.1);
    },
    'heat-block': function (k) {
      bench(k, 2); k.box(0.62, 0.15, 0.46, 0, TOP, 0, C.dark, { r: 0.03 }); k.box(0.5, 0.05, 0.26, 0, TOP + 0.14, -0.05, C.steel);
      for (var i = 0; i < 6; i++) for (var j = 0; j < 3; j++) k.cyl(0.024, 0.02, 0.05, -0.2 + i * 0.08, TOP + 0.18, -0.13 + j * 0.08, (i + j) % 3 ? C.white : C.amber, { seg: 10 });
      screen(k, 0.2, 0.07, -0.12, TOP + 0.04, 0.235, art.ready); bottle(k, 0.6, TOP, 0.1, C.teal);
    },
    'agarose-tank': function (k) {
      bench(k, 2, true); k.box(0.74, 0.03, 0.42, -0.26, TOP, 0, C.dark); k.box(0.66, 0.09, 0.34, -0.26, TOP + 0.03, 0, C.violet, { r: 0.01 }); k.box(0.72, 0.17, 0.4, -0.26, TOP + 0.03, 0, '#bfe4ea', { m: 'glass' });
      k.box(0.34, 0.02, 0.26, -0.26, TOP + 0.12, 0, '#d9ccff'); supply(k, 0.55); wire(k, -0.05, 0.36, C.red); wire(k, 0.02, 0.42, C.ink);
    },
    'plate-incubator': function (k) { cabinet(k, 1.9, 1.72, C.body, C.blue); for (var s = 0; s < 3; s++) { k.box(1.2, 0.02, 0.5, 0, 0.82 + s * 0.25, 0.08, C.steel); for (var i = 0; i < 4; i++) dishes(k, -0.42 + i * 0.28, 0.84 + s * 0.25, 0.12, 2 + (i + s) % 3); } },
    'bench-cloning': function (k) { bench(k, 3); pipettes(k, -1, 0.02); rack(k, -0.35, 0.12); rack(k, 0.12, -0.14, C.amber); fuge(k, 0.95, 0); k.box(0.26, 0.004, 0.36, -0.62, TOP, 0.18, C.paper, { ry: 0.2 }); },
    /* growth */
    'shaking-incubator': function (k) { cabinet(k, 1.9, 1.86, C.body, C.blue); k.box(1.3, 0.03, 0.55, 0, 0.86, 0.04, C.steel); [-0.42, 0, 0.42].forEach(function (x) { k.at(0, 0.88 - TOP, 0.08, function () { flask(k, x, 0, C.amber, 1.45); }); }); },
    'flasks': function (k) { bench(k, 2); flask(k, -0.5, 0.05, C.amber, 1.35); flask(k, -0.05, -0.08, C.amber, 1.1); flask(k, 0.45, 0.08, '#efc08c', 1.35); },
    'spectrophotometer': function (k) { bench(k, 2, true); k.box(0.9, 0.24, 0.55, 0, TOP, 0, C.body, { r: 0.04 }); k.box(0.3, 0.09, 0.4, -0.26, TOP + 0.23, -0.02, C.blue, { r: 0.03 }); k.box(0.06, 0.1, 0.06, -0.26, TOP + 0.3, 0.05, C.aqua, { m: 'glass' }); screen(k, 0.34, 0.22, 0.2, TOP + 0.25, 0.02, art.trace, { rx: -0.35 }); },
    'plates': function (k) { bench(k, 2); dishes(k, -0.55, TOP, 0.05, 5); dishes(k, -0.2, TOP, -0.1, 3); dishes(k, 0.2, TOP, 0.08, 4); dishes(k, 0.58, TOP, -0.05, 1); },
    'bench-expression': function (k) { bench(k, 3); flask(k, -1.05, 0.02, C.amber, 1.45); flask(k, -0.6, -0.08, '#efc08c', 1.2); flask(k, -0.3, 0.16, C.amber, 0.9); rack(k, 0.25, 0.08); pipettes(k, 0.95, 0); },
    /* cold room */
    'cold-shelf': function (k) {
      k.box(1.94, 0.18, 0.8, 0, 0, 0, C.mid); k.box(1.94, 0.3, 0.84, 0, 1.75, 0, C.white, { r: 0.03 }); k.box(1.94, 1.6, 0.04, 0, 0.18, -0.38, C.white);
      [-0.95, 0, 0.95].forEach(function (x) { k.box(0.05, 1.6, 0.78, x, 0.18, 0, C.steel); }); k.box(1.8, 0.03, 0.02, 0, 1.73, 0.4, '#dff6ff', { m: 'glow' });
      var c = [C.aqua, C.blue, '#e59aa2', C.teal, C.gold, C.violet];
      for (var s = 0; s < 4; s++) { k.box(1.86, 0.02, 0.66, 0, 0.2 + s * 0.39, -0.02, C.shade); for (var i = 0; i < 8; i++) if ((i * 5 + s * 3) % 7) bottle(k, -0.78 + i * 0.222, 0.22 + s * 0.39, 0.06 + ((i + s) % 2) * 0.1, c[(i * 2 + s) % 6], 1.05); }
      [-0.475, 0.475].forEach(function (x) { k.box(0.88, 1.52, 0.02, x, 0.2, 0.39, '#cdeaf3', { m: 'pane' }); k.box(0.025, 0.5, 0.04, x + (x < 0 ? 0.36 : -0.36), 0.75, 0.42, C.mid); });
    },
    'ice-bench': function (k) {
      bench(k, 2); k.box(0.52, 0.3, 0.44, -0.38, TOP, 0, C.blue, { r: 0.05 }); k.box(0.44, 0.02, 0.36, -0.38, TOP + 0.285, 0, '#eaf7fc');
      for (var i = 0; i < 16; i++) k.box(0.07, 0.06, 0.07, -0.55 + (i % 5) * 0.085, TOP + 0.27, -0.13 + (i % 4) * 0.085, '#f4fcff', { rx: i, ry: i * 2, r: 0.012 });
      [C.red, C.gold].forEach(function (c, j) { k.cyl(0.028, 0.016, 0.12, -0.45 + j * 0.17, TOP + 0.29, 0.02, C.white, { seg: 10 }); k.cyl(0.03, 0.03, 0.02, -0.45 + j * 0.17, TOP + 0.4, 0.02, c, { seg: 10 }); });
      bottle(k, 0.35, TOP, 0.05, C.teal, 1.15); bottle(k, 0.6, TOP, -0.12, C.aqua, 1.15);
    },
    'chromatography': function (k) {
      bench(k, 3); k.box(0.92, 0.94, 0.56, -0.25, TOP, -0.08, C.white, { r: 0.03 }); k.box(0.94, 0.06, 0.58, -0.25, TOP + 0.8, -0.08, C.blue);
      for (var r = 0; r < 2; r++) for (var i = 0; i < 3; i++) { var x = -0.53 + i * 0.27, y = TOP + 0.42 + r * 0.22; k.cyl(0.075, 0.075, 0.05, x, y, 0.22, C.dark, { rx: Math.PI / 2 }); k.cyl(0.035, 0.035, 0.03, x, y + 0.01, 0.258, C.steel, { rx: Math.PI / 2 }); }
      k.box(0.3, 0.14, 0.03, -0.5, TOP + 0.08, 0.21, C.shade); k.box(0.3, 0.14, 0.03, -0.05, TOP + 0.08, 0.21, C.shade);
      [C.aqua, C.teal, C.blue].forEach(function (c, j) { bottle(k, -0.52 + j * 0.27, TOP + 0.94, -0.08, c, 1.3); });
      k.cyl(0.05, 0.05, 0.5, -0.92, TOP + 0.2, 0.1, '#e6f4f7', { m: 'glass' }); k.cyl(0.043, 0.043, 0.32, -0.92, TOP + 0.24, 0.1, C.violet); k.cyl(0.06, 0.06, 0.05, -0.92, TOP + 0.68, 0.1, C.dark); k.cyl(0.06, 0.06, 0.05, -0.92, TOP + 0.17, 0.1, C.dark); k.box(0.04, 0.8, 0.04, -0.92, TOP, -0.02, C.steel); k.box(0.2, 0.02, 0.24, -0.92, TOP, 0.04, C.steel);
      k.tube([[-0.92, TOP + 0.73, 0.1], [-0.9, TOP + 0.9, 0.18], [-0.65, TOP + 0.75, 0.28], [-0.53, TOP + 0.65, 0.27]], 0.007, C.teal); k.tube([[-0.92, TOP + 0.17, 0.1], [-0.85, TOP + 0.08, 0.2], [-0.65, TOP + 0.3, 0.3], [-0.53, TOP + 0.42, 0.27]], 0.007, C.teal);
      k.box(0.62, 0.2, 0.5, 0.86, TOP, 0, C.body, { r: 0.03 }); for (i = 0; i < 6; i++) for (r = 0; r < 4; r++) k.cyl(0.026, 0.026, 0.1, 0.65 + i * 0.085, TOP + 0.19, -0.14 + r * 0.09, (i + r * 6) === 9 || (i + r * 6) === 8 ? C.violet : '#d8edf2', { seg: 10 });
      k.box(0.04, 0.42, 0.04, 1.14, TOP + 0.15, -0.2, C.dark); k.box(0.36, 0.035, 0.035, 0.98, TOP + 0.55, -0.2, C.dark); k.tube([[0.2, TOP + 0.5, 0.2], [0.45, TOP + 0.75, 0.15], [0.82, TOP + 0.62, -0.1], [0.82, TOP + 0.34, -0.12]], 0.007, C.teal);
    },
    /* gel room */
    'casting-stand': function (k) { bench(k, 2); [-0.36, 0.36].forEach(function (x) { k.box(0.5, 0.07, 0.3, x, TOP, 0, C.dark, { r: 0.015 }); k.box(0.42, 0.42, 0.012, x, TOP + 0.05, 0.03, '#cfeef0', { m: 'glass' }); k.box(0.42, 0.45, 0.012, x, TOP + 0.05, -0.03, '#cfeef0', { m: 'glass' }); k.box(0.38, 0.28, 0.03, x, TOP + 0.06, 0, C.aqua); [-0.21, 0.21].forEach(function (d) { k.box(0.03, 0.4, 0.09, x + d, TOP + 0.05, 0, C.blue); }); }); },
    'gel-tank': function (k) {
      bench(k, 2); k.box(0.72, 0.42, 0.42, 0, TOP, 0, '#bfe4ea', { m: 'glass' }); k.box(0.66, 0.27, 0.36, 0, TOP + 0.02, 0, '#a9d5e6'); k.box(0.74, 0.05, 0.44, 0, TOP + 0.42, 0, C.dark, { r: 0.012 }); k.pic(0.4, 0.26, 0, TOP + 0.03, 0.185, art.gel);
      k.cyl(0.02, 0.02, 0.1, -0.22, TOP + 0.46, 0, C.red); k.cyl(0.02, 0.02, 0.1, 0.22, TOP + 0.46, 0, C.ink); wire(k, -0.22, 0.75, C.red, TOP + 0.55); wire(k, 0.22, 0.82, C.ink, TOP + 0.55);
    },
    'power-supply': function (k) { bench(k, 2, true); k.box(0.8, 0.28, 0.5, 0, TOP, 0, C.body, { r: 0.03 }); screen(k, 0.3, 0.13, -0.18, TOP + 0.09, 0.255, art.ready); [C.red, C.ink].forEach(function (c, i) { k.cyl(0.03, 0.03, 0.04, 0.16 + i * 0.13, TOP + 0.07, 0.26, c, { rx: Math.PI / 2 }); k.cyl(0.03, 0.03, 0.04, 0.16 + i * 0.13, TOP + 0.18, 0.26, C.steel, { rx: Math.PI / 2 }); }); },
    'gel-imager': function (k) { k.box(1.8, 0.7, 0.86, 0, 0, 0, C.body, { r: 0.03 }); k.box(1.4, 0.34, 0.04, 0, 0.18, 0.43, C.white, { r: 0.01 }); k.box(0.4, 0.035, 0.04, 0, 0.36, 0.46, C.mid); k.box(1.8, 1, 0.8, 0, 0.7, -0.02, C.shade, { r: 0.03 }); screen(k, 1.2, 0.68, 0, 0.88, 0.39, art.gel); k.box(1.2, 0.16, 0.6, 0, 1.7, -0.04, C.dark, { r: 0.04 }); },
    'bench-gel': function (k) { bench(k, 3); k.box(0.6, 0.02, 0.5, -0.9, TOP, 0.02, C.dark, { r: 0.008 }); k.pic(0.52, 0.42, -0.9, TOP + 0.022, 0.23, art.gel, { flat: true }); k.cyl(0.13, 0.12, 0.13, -0.15, TOP + 0.005, 0, C.aqua); k.cyl(0.14, 0.13, 0.27, -0.15, TOP, 0, '#e6f4f7', { m: 'glass' }); rack(k, 0.35, 0.05); pipettes(k, 0.98, 0); },
    /* em suite */
    'glow-discharger': function (k) { bench(k, 2, true); k.box(0.95, 0.24, 0.6, 0, TOP, 0, C.body, { r: 0.04 }); screen(k, 0.24, 0.12, -0.26, TOP + 0.06, 0.305, art.panel); k.cyl(0.24, 0.24, 0.03, 0.18, TOP + 0.235, 0, C.dark); k.ball(0.15, 0.18, TOP + 0.3, 0, '#a379f3', { m: 'glow', sy: 0.75 }); k.ball(0.22, 0.18, TOP + 0.27, 0, '#cdb8ff', { m: 'glass' }); },
    'grid-boxes': function (k) { bench(k, 2); [C.blue, C.teal, C.red, C.gold, C.violet].forEach(function (c, i) { k.cyl(0.075, 0.075, 0.05, -0.55 + i * 0.27, TOP, 0.06 - (i % 2) * 0.18, c); k.cyl(0.02, 0.02, 0.02, -0.55 + i * 0.27, TOP + 0.05, 0.06 - (i % 2) * 0.18, C.white); }); },
    'plunge-freezer': function (k) {
      bench(k, 3); k.box(0.92, 1.12, 0.6, -0.4, TOP, -0.06, C.white, { r: 0.04 }); k.box(0.94, 0.07, 0.62, -0.4, TOP + 0.92, -0.06, C.blue); k.box(0.66, 0.42, 0.02, -0.4, TOP + 0.42, 0.245, C.ink); k.box(0.6, 0.36, 0.03, -0.4, TOP + 0.45, 0.25, '#bfe4ea', { m: 'glass' });
      k.cyl(0.012, 0.012, 0.62, -0.4, TOP + 0.3, 0.3, C.steel); k.box(0.02, 0.1, 0.01, -0.4, TOP + 0.24, 0.3, C.gold); k.cyl(0.19, 0.16, 0.17, -0.4, TOP, 0.24, C.steel); k.cyl(0.165, 0.165, 0.01, -0.4, TOP + 0.165, 0.24, '#eafaff', { m: 'glow' });
      k.box(0.3, 0.02, 0.2, 0.72, TOP, 0, C.dark); k.box(0.04, 0.2, 0.04, 0.72, TOP, -0.03, C.dark); screen(k, 0.6, 0.38, 0.72, TOP + 0.2, 0, art.grid);
    },
    'dewar': function (k, w, h) { k.lathe([[0, 0], [0.32, 0], [0.35, 0.05], [0.35, 0.78], [0.29, 0.94], [0.15, 1.02], [0.15, 1.12], [0, 1.12]], 0, 0.08, 0, C.steel, { m: 'metal' }); k.cyl(0.18, 0.18, 0.12, 0, 1.18, 0, C.blue); k.cyl(0.36, 0.36, 0.06, 0, 0.04, 0, C.dark); [-1, 1].forEach(function (s) { k.box(0.05, 0.22, 0.12, s * 0.35, 0.72, 0, C.dark, { r: 0.015 }); }); k.box(0.02, 0.26, 0.26, 0.345, 0.45, 0, C.gold, { r: 0.004 }); },
    'microscope': function (k) {
      k.box(2.1, 0.8, 0.96, 0, 0, 0, C.body, { r: 0.05 }); screen(k, 0.7, 0.36, 0, 0.25, 0.485, art.grid); k.cyl(0.42, 0.42, 0.3, 0, 0.8, 0, C.shade, { m: 'metal' }); k.cyl(0.32, 0.32, 0.4, 0, 1.1, 0, C.white); k.cyl(0.46, 0.46, 0.18, 0, 1.32, 0, C.steel, { m: 'metal' }); k.box(0.5, 0.12, 0.2, -0.55, 1.3, 0, C.gold, { r: 0.03 });
      k.cyl(0.33, 0.33, 0.44, 0, 1.5, 0, C.white); k.cyl(0.34, 0.34, 0.06, 0, 1.68, 0, C.teal); k.cyl(0.48, 0.48, 0.16, 0, 1.94, 0, C.steel, { m: 'metal' }); k.cyl(0.4, 0.44, 0.55, 0, 2.1, 0, C.blue); k.box(0.1, 1.9, 0.1, -0.85, 0.8, -0.3, C.dark); k.box(0.1, 1.9, 0.1, 0.85, 0.8, -0.3, C.dark);
    },
    /* write-up */
    'bookshelf': function (k) {
      var b = [C.red, C.blue, C.gold, C.teal, C.violet, C.green, C.amber, C.dark]; k.box(1.92, 2, 0.04, 0, 0, -0.36, C.wood2); [-0.95, 0.95].forEach(function (x) { k.box(0.05, 2.02, 0.5, x, 0, -0.14, C.wood); });
      for (var s = 0; s < 5; s++) { k.box(1.86, 0.04, 0.5, 0, 0.06 + s * 0.485, -0.14, C.wood); if (s < 4) for (var i = 0, x = -0.88; x < 0.78; i++) { var w = 0.045 + ((i * 7 + s * 3) % 5) * 0.012, hh = 0.27 + ((i * 11 + s * 5) % 6) * 0.022; if ((i + s * 4) % 13 === 12) { x += 0.12; continue; } k.box(w, hh, 0.28, x + w / 2, 0.1 + s * 0.485, -0.12, b[(i * 5 + s * 3) % 8], { r: 0.005 }); x += w + 0.006; } }
    },
    'desk-notebook': function (k) { bench(k, 2); k.box(0.72, 0.025, 0.5, -0.1, TOP, 0.05, C.red, { r: 0.006 }); k.box(0.68, 0.02, 0.46, -0.1, TOP + 0.02, 0.05, C.paper); k.pic(0.68, 0.46, -0.1, TOP + 0.042, 0.28, art.page, { flat: true }); k.cyl(0.011, 0.011, 0.26, 0.5, TOP - 0.11, 0.1, C.blue, { rx: Math.PI / 2, ry: 0.3, seg: 8 }); k.cyl(0.06, 0.055, 0.12, 0.66, TOP, -0.22, C.teal); },
    'desk-computer': function (k) { bench(k, 2); k.box(0.34, 0.02, 0.22, 0, TOP, -0.16, C.dark); k.box(0.05, 0.22, 0.05, 0, TOP, -0.2, C.dark); screen(k, 0.82, 0.48, 0, TOP + 0.18, -0.14, art.trace); k.box(0.6, 0.02, 0.2, 0, TOP, 0.2, C.dark, { r: 0.006 }); for (var i = 0; i < 10; i++) for (var j = 0; j < 3; j++) k.box(0.045, 0.012, 0.045, -0.25 + i * 0.055, TOP + 0.018, 0.145 + j * 0.055, C.shade); k.ball(0.045, 0.45, TOP + 0.01, 0.2, C.dark, { sy: 0.5 }); },
    'plant': function (k) { k.cyl(0.24, 0.18, 0.4, 0, 0, 0, C.white); k.cyl(0.215, 0.215, 0.02, 0, 0.385, 0, '#5b4636'); for (var i = 0; i < 26; i++) { var a = i * 2.4, u = i / 26, r = 0.27 * (1 - u * 0.8); k.ball(0.15 * (1.1 - u * 0.5), Math.cos(a) * r, 0.55 + u * 0.85, Math.sin(a) * r, i % 3 ? C.leaf : C.leaf2, { sx: 0.55, sy: 1.25, sz: 0.55, rz: -Math.cos(a) * 0.6, rx: Math.sin(a) * 0.6 }); } },
    'coat-rack': function (k) { k.cyl(0.24, 0.26, 0.04, 0, 0, 0, C.dark); k.cyl(0.025, 0.025, 1.78, 0, 0.03, 0, C.mid); k.box(0.6, 0.035, 0.035, 0, 1.7, 0, C.dark); k.box(0.035, 0.035, 0.4, 0, 1.7, 0, C.dark); }
  };
  /* The student, seen from behind: the two people of art/people-*.txt, in their own clothes or in coat and gloves. It faces -z.
     Legs and arms are meshes of their own, which swing from the hip and the shoulder. */
  var PEOPLE = {
    ponytail: { hair: '#8a5743', top: '#397484', legs: '#455469', shoes: '#45393e' },
    goggles: { hair: '#45393e', top: '#6594bc', legs: '#344157', shoes: '#8a5743' }
  };
  function student(kit, T, who, coat) {
    var p = PEOPLE[who] || PEOPLE.ponytail, SKIN = '#f5c18b', top = coat ? '#eff5f6' : p.top, all = new T.Group(), body = new T.Group();
    function limb(x, y, f) { var k = kit(); f(k); var g = k.done(false); g.position.set(x, y, 0); body.add(g); return g; }
    var legs = [-1, 1].map(function (s) { return limb(s * 0.09, 0.76, function (k) { k.cyl(0.075, 0.06, 0.7, 0, -0.7, 0, p.legs); k.box(0.13, 0.08, 0.23, 0, -0.76, -0.035, p.shoes, { r: 0.03 }); }); });
    var arms = [-1, 1].map(function (s) { return limb(s * 0.235, 1.34, function (k) {
      k.ball(0.062, 0, 0, 0, top); k.cyl(0.046, 0.06, 0.5, s * 0.025, -0.5, 0, top, { rz: s * 0.1 }); k.ball(0.05, s * 0.055, -0.54, 0, coat ? '#49a6e1' : SKIN);
    }); });
    var k = kit();
    if (coat) { k.lathe([[0, 0.56], [0.235, 0.56], [0.19, 0.95], [0.22, 1.28], [0.18, 1.39], [0, 1.42]], 0, 0, 0, top); k.box(0.012, 0.3, 0.01, 0, 0.58, 0.225, '#b9cad1'); }
    else { k.lathe([[0, 0.72], [0.17, 0.72], [0.175, 0.95], [0.21, 1.28], [0.17, 1.39], [0, 1.42]], 0, 0, 0, top); k.cyl(0.176, 0.176, 0.07, 0, 0.72, 0, p.legs); }
    k.cyl(0.05, 0.055, 0.08, 0, 1.39, 0, SKIN); k.ball(0.14, 0, 1.58, 0, SKIN);
    if (who === 'goggles') {   // short hair, and the strap of the goggles around it
      k.ball(0.15, 0, 1.615, 0.015, p.hair); k.cyl(0.153, 0.153, 0.035, 0, 1.585, 0.012, '#778c9a');
      [-1, 1].forEach(function (s) { k.ball(0.03, s * 0.14, 1.555, -0.01, SKIN); });
    } else {
      k.ball(0.148, 0, 1.605, 0.02, p.hair); k.cyl(0.042, 0.042, 0.03, 0, 1.545, 0.155, '#eaa94a', { rx: Math.PI / 2 });
      k.ball(0.072, 0, 1.53, 0.185, p.hair); k.ball(0.055, 0, 1.44, 0.21, p.hair); k.ball(0.035, 0, 1.37, 0.215, p.hair);
    }
    body.add(k.done(false)); all.add(body);
    return { g: all, body: body, legs: legs, arms: arms };
  }
  function coat(k) {   // hangs on the rack until the student wears it
    k.lathe([[0.27, 0.62], [0.24, 1.1], [0.23, 1.4], [0.13, 1.6], [0.05, 1.66]], 0, 0, 0, C.white, { sz: 0.6 }); k.box(0.012, 0.9, 0.012, 0, 0.66, 0.15, C.shade);
    [-1, 1].forEach(function (s) { k.tube([[s * 0.06, 1.585, 0], [s * 0.15, 1.555, 0], [s * 0.225, 1.45, 0], [s * 0.262, 1.2, 0.01], [s * 0.275, 0.86, 0.03]], 0.057, C.white, 16); k.cyl(0.06, 0.06, 0.05, s * 0.276, 0.83, 0.032, C.body, { rz: s * 0.03 }); k.box(0.12, 0.13, 0.01, s * 0.12, 0.84, 0.155, C.body); k.box(0.07, 0.2, 0.05, s * 0.06 + 0.02, 0.5, 0.14, C.skin, { r: 0.02, rz: s * 0.15 }); });
  }
  function dishes(k, x, y, z, n) { for (var i = 0; i < n; i++) { k.cyl(0.11, 0.11, 0.028, x, y + i * 0.036, z, '#f2d3a2', { seg: 22 }); k.cyl(0.117, 0.117, 0.006, x, y + i * 0.036 + 0.028, z, C.white, { seg: 22 }); } }
  function supply(k, x) { k.box(0.4, 0.2, 0.34, x, TOP, 0, C.body, { r: 0.025 }); screen(k, 0.2, 0.08, x - 0.05, TOP + 0.08, 0.175, art.ready); }
  function wire(k, x0, x1, c, y) { y = y || TOP + 0.18; k.tube([[x0, y, 0], [x0 + (x1 - x0) * 0.3, y + 0.14, 0.04], [x0 + (x1 - x0) * 0.7, y + 0.04, 0.12], [x1, TOP + 0.08, 0.15]], 0.01, c); }
  function fuge(k, x, z) { k.box(0.44, 0.24, 0.46, x, TOP, z, C.body, { r: 0.05 }); k.cyl(0.18, 0.18, 0.02, x, TOP + 0.235, z - 0.02, C.dark); k.cyl(0.13, 0.05, 0.05, x, TOP + 0.24, z - 0.02, C.steel); k.cyl(0.2, 0.2, 0.05, x, TOP + 0.38, z - 0.2, C.blue, { rx: -1.15 }); screen(k, 0.2, 0.07, x, TOP + 0.08, z + 0.235, art.ready); }
  function cabinet(k, w, h, body, band) {   // a tall machine with a window: the shelves inside belong to the model that calls this
    var x0 = 0.71, d = 0.84; k.box(w, 0.66, d, 0, 0.04, 0, band, { r: 0.03 }); k.box(w, h - 1.62 > 0.1 ? h - 1.6 : 0.12, d, 0, 1.6, 0, body, { r: 0.03 });
    [-1, 1].forEach(function (s) { k.box(w / 2 - x0, 0.92, d, s * (x0 + (w / 2 - x0) / 2), 0.69, 0, body); }); k.box(w - 0.1, 0.92, 0.05, 0, 0.69, -d / 2 + 0.03, C.shade);
    k.box(2 * x0, 0.9, 0.015, 0, 0.7, d / 2 - 0.02, '#cdeaf3', { m: 'pane' }); k.box(0.03, 0.4, 0.05, x0 + 0.08, 0.95, d / 2 + 0.02, C.mid); k.box(1.35, 0.02, 0.02, 0, 1.585, 0.2, '#fff2d8', { m: 'glow' });
    screen(k, 0.42, 0.1, -0.5, h - 0.17, d / 2 + 0.005, art.ready); for (var i = 0; i < 6; i++) k.box(0.05, 0.22, 0.012, 0.3 + i * 0.09, 0.22, d / 2 + 0.002, C.dark);
  }
  root.LabModels = { student: student, models: MODELS, coat: coat, colours: C };
})(this);
