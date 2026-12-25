/* The simulated microscope images. One result from model.js can be drawn at four magnifications:
   grid (3 mm), square, hole and image (400 nm across). The particles are projections of the published
   apoferritin structure 7A4M; everything else is drawn. The same seed always gives the same picture. */
(function (root) {
  'use strict';
  var spots = [];                                          // where the proteins of the last image lie, as parts of its width
  var sprites = null, SIZE = 440;
  var C = 8, MASS = 480;                                   // mg/mL and kDa, for the number of particles

  function rng(seed) { var a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function g(v, a) { v = Math.max(0, Math.min(255, Math.round(v))); return 'rgba(' + v + ',' + v + ',' + v + ',' + (a === undefined ? 1 : a) + ')'; }
  function disc(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); }

  function load(src, then) {
    var im = new Image();
    im.onload = function () {
      sprites = [];
      for (var i = 0; i < 16; i++) {
        var c = document.createElement('canvas'); c.width = c.height = 48;
        var x = c.getContext('2d'); x.drawImage(im, -48 * i, 0);
        var d = x.getImageData(0, 0, 48, 48);
        for (var k = 0; k < d.data.length; k += 4) { d.data[k + 3] = d.data[k]; d.data[k] = d.data[k + 1] = d.data[k + 2] = 12; }
        x.putImageData(d, 0, 0); sprites.push(c);
      }
      then();
    };
    im.src = src;
  }
  function noise(c, s, r, amount, soft) {                  // grain, drawn small and stretched when soft
    var n = Math.round(s / (soft || 1)), t = document.createElement('canvas'); t.width = t.height = n;
    var x = t.getContext('2d'), d = x.createImageData(n, n);
    for (var i = 0; i < d.data.length; i += 4) { var v = r() + r() + r() - 1.5; d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0 ? 255 : 0; d.data[i + 3] = Math.abs(v) * amount; }
    x.putImageData(d, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(t, 0, 0, s, s);
  }
  function bright(t) { return t <= 0 ? 238 : 50 + 172 * Math.exp(-t / 95); }  // more ice, fewer electrons through

  /* crystalline ice: grains that scatter strongly, each with its own streaks */
  function grains(c, s, r, size) {
    var n = Math.ceil((s / size) * (s / size) * 1.3);
    for (var i = 0; i < n; i++) {
      var x = r() * s, y = r() * s, R = size * (0.5 + r() * 0.8), a = r() * 6.28, k = 5 + Math.floor(r() * 3);
      c.save(); c.beginPath();
      for (var j = 0; j < k; j++) { var q = a + j / k * 6.2832, l = R * (0.75 + r() * 0.35); c.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); }
      c.closePath(); c.fillStyle = g(25 + r() * 190, 0.55); c.fill(); c.clip();
      c.translate(x, y); c.rotate(a); c.lineWidth = Math.max(1, size / 22);
      for (var b = -R; b < R; b += size / (4 + r() * 5)) { c.strokeStyle = g(r() * 255, 0.35); c.beginPath(); c.moveTo(-R, b); c.quadraticCurveTo(0, b + (r() - 0.5) * size * 0.3, R, b); c.stroke(); }
      c.restore();
    }
  }
  function frost(c, s, r, n, size) {                       // crystals that landed on top afterwards
    for (var i = 0; i < n; i++) {
      var x = r() * s, y = r() * s, R = size * (0.4 + r());
      c.beginPath(); for (var j = 0; j < 6; j++) { var q = j / 6 * 6.2832 + x, l = R * (0.75 + r() * 0.4); c.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); }
      c.closePath(); c.fillStyle = g(18 + r() * 30, 0.92); c.fill(); c.strokeStyle = g(245, 0.55); c.lineWidth = 1.5; c.stroke();
    }
  }
  function perArea(o) { return C / MASS * 6.022e-1 * 1e6 * Math.max(6, Math.min(o.t, 90)) / 1000 * (o.wet < 0.9 ? 0.25 : 1) * (o.few ? 0.12 : 1) * (o.many ? 5 : 1); } // per square micrometre
  /* places for n particles; thin ice pushes them out of the middle of the hole (away from ex, ey) */
  function places(n, s, r, gap, ok) {
    var p = [], tries = n * 30;
    while (p.length < n && tries--) {
      var x = r() * s, y = r() * s;
      if (ok && !ok(x, y)) continue;
      if (gap && p.some(function (q) { return Math.hypot(q[0] - x, q[1] - y) < gap; })) continue;
      p.push([x, y]);
    }
    return p;
  }

  var draw = {
    grid: function (c, s, o, r) {
      c.fillStyle = g(8); c.fillRect(0, 0, s, s);
      disc(c, s / 2, s / 2, s * 0.485); c.fillStyle = g(26); c.fill();
      var n = 15, w = s * 0.94 / n, tilt = r() * 6.28;
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
        var x = s * 0.03 + i * w, y = s * 0.03 + j * w, u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1;
        if (Math.hypot(u, v) > 0.9) continue;
        var t = o.t * (1 + 0.55 * (u * Math.cos(tilt) + v * Math.sin(tilt)) + (r() - 0.5) * 0.25), m = w * 0.13, e = w - 2 * m;
        if (o.mix) t = o.t * Math.exp((u * 0.8 + v * 0.6) * 1.9) * (0.9 + r() * 0.2);     // an atlas with everything in it, thin to thick
        var torn = o.mix ? Math.hypot(u - 0.1, v + 0.62) < 0.2 : r() < 0.012 || (o.broken && Math.hypot(u - 0.12, v + 0.1) < 0.34 + r() * 0.16);
        if (torn) {
          c.fillStyle = g(252); c.fillRect(x + m, y + m, e, e);
          c.fillStyle = g(120); c.beginPath(); c.moveTo(x + m, y + m); c.lineTo(x + m + e * r(), y + m); c.lineTo(x + m, y + m + e * r()); c.fill();
          continue;
        }
        if (o.wet < 0.9) {
          var gr = c.createRadialGradient(x + w / 2, y + w / 2, 0, x + w / 2, y + w / 2, e * 0.62);
          gr.addColorStop(0, g(bright(t * 5))); gr.addColorStop(0.45, g(bright(t * 3.4))); gr.addColorStop(1, g(bright(2))); c.fillStyle = gr;
        } else c.fillStyle = g(bright(t) - 8 + r() * 8);
        c.fillRect(x + m, y + m, e, e);
        if (o.crystal) { c.save(); c.beginPath(); c.rect(x + m, y + m, e, e); c.clip(); for (var k = 0; k < 7; k++) { c.fillStyle = g(20 + r() * 80, 0.5); disc(c, x + r() * w, y + r() * w, w * (0.06 + r() * 0.14)); c.fill(); } c.restore(); }
      }
      if (o.frost) frost(c, s, r, 40, s * 0.012);
      noise(c, s, r, 26);
    },
    square: function (c, s, o, r) {
      c.fillStyle = g(10); c.fillRect(0, 0, s, s);
      var m = s * 0.06, e = s - 2 * m, n = 9, p = e / n;
      c.save(); c.beginPath(); c.rect(m, m, e, e); c.clip();
      var base = bright(o.t) * 0.72;
      c.fillStyle = g(base); c.fillRect(m, m, e, e);
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
        var x = m + (i + 0.5) * p, y = m + (j + 0.5) * p, d = Math.hypot(x - s / 2, y - s / 2) / (s / 2);
        var t = o.wet < 0.9 ? o.t * Math.max(0, 4.2 - 5 * d) : o.t * (0.85 + r() * 0.3);
        disc(c, x, y, p * 0.33); c.fillStyle = g(bright(t)); c.fill(); c.strokeStyle = g(40, 0.5); c.lineWidth = 1; c.stroke();
      }
      if (o.wet < 0.9) { var gr = c.createRadialGradient(s * 0.5, s * 0.5, s * 0.05, s * 0.5, s * 0.5, s * 0.46); gr.addColorStop(0, g(10, 0.75)); gr.addColorStop(0.55, g(20, 0.45)); gr.addColorStop(1, g(20, 0)); c.fillStyle = gr; c.fillRect(m, m, e, e); }
      if (o.crystal) { c.globalAlpha = 0.6; grains(c, s, r, s * 0.05); c.globalAlpha = 1; }
      if (o.broken) {
        c.fillStyle = g(252); c.beginPath(); c.moveTo(s * 0.12, m); c.lineTo(s * 0.86, m); c.lineTo(s * 0.68, s * 0.42); c.lineTo(s * 0.74, s * 0.62); c.lineTo(s * 0.45, s * 0.55); c.lineTo(s * 0.36, s * 0.74); c.lineTo(s * 0.3, s * 0.4); c.closePath(); c.fill();
        c.strokeStyle = g(30); c.lineWidth = 5; c.stroke();
      }
      if (o.frost) frost(c, s, r, 26, s * 0.022);
      c.restore(); noise(c, s, r, 30);
    },
    hole: function (c, s, o, r) {
      var R = s * 0.43, um = 1.2 / (2 * R), t = o.wet < 0.9 ? o.t * 3 : o.t, mid = s / 2;   // a 1.2 micrometre hole
      c.fillStyle = g(bright(t) * 0.68); c.fillRect(0, 0, s, s); noise(c, s, r, 34, 2);
      c.save(); disc(c, mid, mid, R); c.clip();
      c.fillStyle = g(bright(t)); c.fillRect(0, 0, s, s);
      var empty = o.t <= 3 ? R : o.t < 16 ? R * 0.72 : 0;
      if (empty) { var gr = c.createRadialGradient(mid, mid, empty * 0.75, mid, mid, empty * 1.1); gr.addColorStop(0, g(240)); gr.addColorStop(1, g(240, 0)); c.fillStyle = gr; c.fillRect(0, 0, s, s); }
      if (o.crystal) grains(c, s, r, s * 0.13);
      else if (o.t > 3) {
        var n = Math.min(1500, perArea(o) * 1.13), a = Math.min(0.62, 24 / t), w = 0.0125 / um;
        var at = o.clump ? clumps(n, s, r, w) : places(n, s, r, 0, function (x, y) { var d = Math.hypot(x - mid, y - mid); return d < R && d > empty; });
        c.fillStyle = g(15, a); at.forEach(function (q) { disc(c, q[0], q[1], w / 2); c.fill(); });
      } else { for (var i = 0; i < 40; i++) { var q = r() * 6.28; disc(c, mid + Math.cos(q) * R * 0.97, mid + Math.sin(q) * R * 0.97, 3 + r() * 9); c.fillStyle = g(30, 0.6); c.fill(); } }
      if (o.frost) frost(c, s, r, 7, s * 0.05);
      c.restore();
      disc(c, mid, mid, R); c.strokeStyle = g(35, 0.7); c.lineWidth = 3; c.stroke();
      noise(c, s, r, 40);
    },
    image: function (c, s, o, r) {
      var nm = s / 400, t = o.wet < 0.9 ? o.t * 3 : o.t, w = 14.4 * nm;                      // 400 nm across
      c.fillStyle = g(o.t <= 3 ? 205 : 172 - Math.min(80, t * 0.45)); c.fillRect(0, 0, s, s);
      if (o.t < 16) { var gr = c.createLinearGradient(0, 0, s, s * 0.4); gr.addColorStop(0, g(232, 0.95)); gr.addColorStop(0.62, g(215, 0.7)); gr.addColorStop(0.8, g(160, 0)); c.fillStyle = gr; c.fillRect(0, 0, s, s); }
      if (o.crystal) { grains(c, s, r, s * 0.3); noise(c, s, r, 60, 1.6); return; }
      if (o.t > 3) {
        var n = perArea(o) * 0.16, a = Math.min(0.95, Math.max(0.2, 30 / t)) * (o.flat ? 0.16 : 1);
        if (o.t < 16) n *= 2;                              // the same protein, crowded where the ice is thicker
        var at = o.clump ? clumps(n * 1.6, s, r, w) : places(n, s, r, o.many ? 0 : t > 60 ? w * 0.25 : w * 0.85, o.t < 16 ? function (x, y) { return x + y * 0.4 > s * 0.93; } : null);
        spots = at.map(function (q) { return [q[0] / s, q[1] / s]; });
        at.forEach(function (q) {
          var h = c.createRadialGradient(q[0], q[1], w * 0.42, q[0], q[1], w * 0.72); h.addColorStop(0, g(255, 0.26 * a)); h.addColorStop(1, g(255, 0)); c.fillStyle = h; c.fillRect(q[0] - w, q[1] - w, 2 * w, 2 * w);
          c.globalAlpha = a; if (sprites) c.drawImage(sprites[Math.floor(r() * 16)], q[0] - w / 2, q[1] - w / 2, w, w); c.globalAlpha = 1;
        });
      }
      if (o.frost) frost(c, s, r, 3, s * 0.13);
      noise(c, s, r, 70, 1.5); noise(c, s, r, 46 + Math.min(60, t * 0.5), 2.6);
    }
  };
  /* data collection: the same image with one thing wrong, the power spectrum of an image, and the beam on a hole */
  var plain = draw.image;
  draw.image = function (c, s, o, r) {
    plain(c, s, o, r); var t = document.createElement('canvas'), x, i; t.width = t.height = s; x = t.getContext('2d');
    if (o.coarse) { x.drawImage(c.canvas, 0, 0, s / 13, s / 13); c.imageSmoothingEnabled = false; c.drawImage(t, 0, 0, s / 13, s / 13, 0, 0, s, s); c.imageSmoothingEnabled = true; }
    if (o.smear) { x.drawImage(c.canvas, 0, 0); for (i = 1; i < 16; i++) { c.globalAlpha = 1 / (i + 1); c.drawImage(t, i * s * 0.0032, i * s * 0.0017); } c.globalAlpha = 1; noise(c, s, r, 34, 1.5); }
    if (o.weak) { c.fillStyle = g(128, 0.72); c.fillRect(0, 0, s, s); noise(c, s, r, 235, 1.2); noise(c, s, r, 130, 2.4); }
    if (o.burnt) { c.fillStyle = g(165, 0.5); c.fillRect(0, 0, s, s); for (i = 0; i < 130; i++) { var bx = r() * s, by = r() * s, R = s * (0.006 + r() * 0.022); disc(c, bx, by, R); c.fillStyle = g(228, 0.6); c.fill(); c.strokeStyle = g(70, 0.55); c.lineWidth = 1.5; c.stroke(); } noise(c, s, r, 50, 1.5); }
    if (o.missed) { c.save(); c.beginPath(); c.arc(s * 1.05, s * 1.15, s * 0.92, 0, 6.2832); c.rect(s, 0, -s, s); c.clip('evenodd'); c.fillStyle = g(62, 0.93); c.fillRect(0, 0, s, s); c.restore(); disc(c, s * 1.05, s * 1.15, s * 0.92); c.strokeStyle = g(20, 0.8); c.lineWidth = s * 0.012; c.stroke(); noise(c, s, r, 34, 1.5); }
  };
  draw.fft = function (c, s, o, r) {
    var n = 200, t = document.createElement('canvas'), x, d; t.width = t.height = n; x = t.getContext('2d'); d = x.createImageData(n, n);
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
      var u = (i - n / 2) / (n / 2), v = (j - n / 2) / (n / 2), q = o.oval ? (u * 0.8 + v * 0.6) * (u * 0.8 + v * 0.6) * 0.45 + (v * 0.8 - u * 0.6) * (v * 0.8 - u * 0.6) * 1.75 : u * u + v * v, far = Math.exp(-q * 2.3);
      if (o.cut) { var w = Math.abs(u * 0.85 + v * 0.5) * 9; far *= w < 0.01 ? 1 : Math.max(0, Math.sin(Math.min(w, 3.1416)) / w); }
      var a = 28 + 190 * Math.pow(Math.sin(q * 26 + 0.5), 2) * far + 90 * Math.exp(-q * 60) + (r() - 0.5) * 62, k = (j * n + i) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = a; d.data[k + 3] = 255;
    }
    x.putImageData(d, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(t, 0, 0, s, s);
  };
  draw.beam = function (c, s, o, r) {
    c.fillStyle = g(74); c.fillRect(0, 0, s, s); disc(c, s / 2, s / 2, s * 0.27); c.fillStyle = g(120); c.fill(); noise(c, s, r, 34, 2);
    var bx = s * (o.off ? 0.7 : 0.5), by = s * (o.off ? 0.36 : 0.5); c.save(); disc(c, bx, by, s * 0.385); c.clip(); c.fillStyle = 'rgba(141,240,255,0.42)'; c.fillRect(0, 0, s, s); c.restore();
    disc(c, bx, by, s * 0.385); c.strokeStyle = '#8df0ff'; c.lineWidth = s * 0.014; c.stroke(); disc(c, s / 2, s / 2, s * 0.27); c.strokeStyle = g(18); c.lineWidth = s * 0.012; c.stroke();
  };
  draw.picks = function (c, s, o, r) {                     // circles on the proteins, or on everything but
    draw.image(c, s, { t: 34, wet: 1, frost: o.bad }, r); var at = spots, i; c.lineWidth = s * 0.008; c.strokeStyle = o.bad ? '#ff9d86' : '#7fd6a4';
    if (o.bad) { at = []; for (i = 0; i < 26; i++) at.push([r(), r()]); }
    at.forEach(function (q) { disc(c, q[0] * s, q[1] * s, s * 0.032); c.stroke(); });
  };
  draw.map = function (c, s, o, r) { var p = root.photo && root.photo(o.photo); if (p) c.drawImage(p, 0, 0, s, s); else root.Classes.card(c, s, { bad: o.bad ? 'blur' : '' }, r); };
  draw.fit = draw.map;
  /* backbone angles: the light areas are where they are normally found (drawn), the dots are those of the structure */
  draw.rama = function (c, s, o, r) {
    var X = function (a) { return s * 0.06 + (a + 180) / 360 * s * 0.88; }, Y = function (a) { return s * 0.94 - (a + 180) / 360 * s * 0.88; };
    c.fillStyle = '#0a2a33'; c.fillRect(0, 0, s, s); c.save(); c.beginPath(); c.rect(X(-180), Y(180), s * 0.88, s * 0.88); c.fillStyle = '#103f4b'; c.fill(); c.clip();
    [[-68, -35, 34, 26, 0.6], [-105, 135, 62, 36, 0.1], [58, 42, 16, 26, 0.3]].forEach(function (e) { [1.35, 1].forEach(function (z) { c.beginPath(); c.ellipse(X(e[0]), Y(e[1]), e[2] * z / 360 * s * 0.88, e[3] * z / 360 * s * 0.88, e[4], 0, 6.2832); c.fillStyle = z > 1 ? 'rgba(127,190,205,0.3)' : 'rgba(170,220,230,0.42)'; c.fill(); }); });
    var at = root.MODEL.rama; if (o.bad) at = at.map(function (p) { return r() < 0.45 ? [r() * 360 - 180, r() * 360 - 180] : p; });
    at.forEach(function (p) { disc(c, X(p[0]), Y(p[1]), s * 0.011); c.fillStyle = o.bad ? '#ff9d86' : '#f2c14e'; c.fill(); c.strokeStyle = '#14262c'; c.lineWidth = 1; c.stroke(); }); c.restore();
    c.strokeStyle = '#6f9aa6'; c.lineWidth = s * 0.006; c.strokeRect(X(-180), Y(180), s * 0.88, s * 0.88); c.beginPath(); c.moveTo(X(0), Y(180)); c.lineTo(X(0), Y(-180)); c.moveTo(X(-180), Y(0)); c.lineTo(X(180), Y(0)); c.globalAlpha = 0.5; c.stroke(); c.globalAlpha = 1;
  };
  /* the curve that compares two half maps; the dashed line is 0.143 */
  draw.fsc = function (c, s, o) {
    var l = s * 0.1, b = s * 0.9, w = s * 0.84, h = s * 0.8, x, i; c.fillStyle = '#0a2a33'; c.fillRect(0, 0, s, s); c.strokeStyle = '#6f9aa6'; c.lineWidth = s * 0.008; c.beginPath(); c.moveTo(l, b - h); c.lineTo(l, b); c.lineTo(l + w, b); c.stroke();
    c.setLineDash([s * 0.025, s * 0.02]); c.strokeStyle = '#e3b341'; c.beginPath(); c.moveTo(l, b - 0.143 * h); c.lineTo(l + w, b - 0.143 * h); c.stroke(); c.setLineDash([]);
    c.strokeStyle = o.bad ? '#ff9d86' : '#7fd6a4'; c.lineWidth = s * 0.02; c.lineJoin = 'round'; c.beginPath();
    for (i = 0; i <= 100; i++) { x = i / 100; var y = o.bad ? 0.38 + 0.6 / (1 + Math.exp((x - 0.42) * 13)) + Math.sin(i * 0.5) * 0.02 : 0.985 / (1 + Math.exp((x - 0.6) * 13.8)) + Math.sin(i * 0.7) * 0.008 * x; c[i ? 'lineTo' : 'moveTo'](l + x * w, b - Math.max(0, y) * h); } c.stroke();
    if (!o.bad) { disc(c, l + 0.73 * w, b - 0.143 * h, s * 0.026); c.fillStyle = '#fff'; c.fill(); }
  };
  draw.klass = draw.views = draw.box = function (c, s, o, r) { root.Classes.card(c, s, o, r); };
  /* drawings of the clipped grid and of the cassette, for the good and bad cards */
  draw.clip = function (c, s, o) {
    c.fillStyle = '#0f333d'; c.fillRect(0, 0, s, s); c.save(); c.translate(s / 2, s / 2);
    disc(c, 0, 0, s * 0.43); c.fillStyle = '#e0ab3a'; c.fill(); disc(c, 0, 0, s * 0.33); c.fillStyle = '#0a252d'; c.fill(); disc(c, 0, 0, s * 0.345); c.strokeStyle = '#a87a1c'; c.lineWidth = s * 0.012; c.stroke();
    c.save(); if (o.bad) { c.translate(s * 0.055, s * 0.05); c.rotate(0.22); c.scale(1, 0.86); }
    var R = s * 0.325; disc(c, 0, 0, R); c.clip(); c.fillStyle = '#7f6a4c'; c.fillRect(-R, -R, 2 * R, 2 * R); c.strokeStyle = '#d98650'; c.lineWidth = s * 0.012;
    for (var i = -7; i < 8; i++) { var x = i * R / 7.2; c.beginPath(); c.moveTo(x, -R); if (o.bad) c.quadraticCurveTo(x + R * 0.28, R * 0.1, x, R); else c.lineTo(x, R); c.stroke(); c.beginPath(); c.moveTo(-R, x); if (o.bad) c.quadraticCurveTo(R * 0.1, x + R * 0.3, R, x); else c.lineTo(R, x); c.stroke(); }
    if (o.bad) { var g2 = c.createLinearGradient(-R, -R, R, R); g2.addColorStop(0.35, 'rgba(0,0,0,0)'); g2.addColorStop(0.5, 'rgba(0,0,0,0.5)'); g2.addColorStop(0.56, 'rgba(255,255,255,0.4)'); g2.addColorStop(0.72, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(-R, -R, 2 * R, 2 * R); }
    c.restore(); disc(c, 0, 0, 1);
    c.save(); if (o.bad) { c.translate(-s * 0.075, -s * 0.06); c.rotate(0.5); }
    c.lineCap = 'round'; [['#0c2f38', 0.056], ['#4b9bf0', 0.036]].forEach(function (k) { c.beginPath(); c.arc(0, 0, s * 0.31, -1.2, 4.35); c.strokeStyle = k[0]; c.lineWidth = s * k[1]; c.stroke(); });
    c.restore(); c.restore();
  };
  draw.slot = function (c, s, o) {
    c.fillStyle = '#0f333d'; c.fillRect(0, 0, s, s); c.fillStyle = '#b9c8cd'; c.fillRect(s * 0.1, s * 0.05, s * 0.5, s * 0.9); c.fillStyle = '#e3ecee'; c.fillRect(s * 0.1, s * 0.05, s * 0.05, s * 0.9);
    for (var i = 0; i < 5; i++) {
      var y = s * (0.17 + i * 0.165); c.fillStyle = '#12303a'; c.fillRect(s * 0.24, y - s * 0.034, s * 0.36, s * 0.068);
      c.save(); c.translate(s * 0.29, y); if (o.bad && i === 2) { c.translate(s * 0.2, -s * 0.02); c.rotate(-0.24); } if (o.bad && i === 3) c.translate(s * 0.17, 0);
      c.fillStyle = '#e0ab3a'; c.fillRect(0, -s * 0.019, s * 0.42, s * 0.038); c.fillStyle = '#fff'; c.fillRect(s * 0.03, -s * 0.026, s * 0.36, s * 0.01); c.restore();
    }
  };
  function clumps(n, s, r, w) {
    var p = [], k = 3 + Math.floor(r() * 2);
    for (var i = 0; i < k; i++) { var x = s * (0.2 + r() * 0.6), y = s * (0.2 + r() * 0.6); for (var j = 0; j < n / k; j++) { x += (r() - 0.5) * w * 1.7; y += (r() - 0.5) * w * 1.7; p.push([x, y]); } }
    return p;
  }

  function paint(canvas, level, out, seed, size) {
    size = size || SIZE; canvas.width = canvas.height = size;
    spots = []; draw[level](canvas.getContext('2d'), size, out, rng(seed * 7 + level.length)); return spots;
  }

  /* the side view of the film while the paper takes the water away: 400 nm wide, height to scale with the protein */
  function film(canvas, t, wet) {
    var W = canvas.width, H = canvas.height, c = canvas.getContext('2d'), nm = W / 300, mid = H * 0.56, r = rng(5);
    c.clearRect(0, 0, W, H);
    var h = Math.min(H, t * nm), i;
    c.fillStyle = '#2d8fa6'; c.fillRect(0, mid - h / 2, W, h);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, mid - h / 2, W, 2); c.fillRect(0, mid + h / 2 - 2, W, 2);
    c.fillStyle = '#e3b341'; c.fillRect(0, mid - 6 * nm, W * 0.13, 12 * nm); c.fillRect(W * 0.87, mid - 6 * nm, W * 0.13, 12 * nm);
    var n = Math.round(t * 0.32) + 5, d = 12 * nm;
    for (i = 0; i < n; i++) {
      var x = W * (0.17 + 0.66 * r()), y = mid + (r() - 0.5) * Math.max(0, h - d);
      if (t < 16 && Math.abs(x - W / 2) < W * 0.27) x = x < W / 2 ? W * 0.17 + r() * 20 : W * 0.83 - r() * 20;
      disc(c, x, y, d / 2); c.fillStyle = '#fff'; c.fill(); disc(c, x, y, d / 3.4); c.fillStyle = '#9fc6cf'; c.fill();
    }
  }
  root.Ice = { load: load, paint: paint, film: film, SIZE: SIZE, perArea: perArea };
})(this);
