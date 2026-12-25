/* The way down through the microscope: whole grid, square, hole, image, as one continuous zoom on a 2D canvas.
   depth 0, 1, 2, 3 is one of the four pictures; in between, the next picture lies inside its place in the one before. */
(function (root) {
  'use strict';
  var LEVELS = ['grid', 'square', 'hole', 'image'], PX = 880;
  /* where the next picture sits: centre and width, as parts of this one. These follow the drawings in ice.js. */
  var DOWN = [{ x: 0.5, y: 0.5, f: 0.94 / 15 * 0.74 / 0.88 }, { x: 0.5, y: 0.5, f: 0.88 / 9 * 0.33 / 0.43 }, { x: 0.5, y: 0.5, f: 0.4 * 0.86 / 1.2 }];
  var MAG = [210, 2600, 6700, 120000];                      // screening on a Glacios, 10.3791/66007, table 1
  var OUT = [{ t: 38, wet: 1, mix: 1 }, { t: 36, wet: 1 }, { t: 36, wet: 1 }, { t: 36, wet: 1 }];
  function atlasAt(i, j) { return [0.03 + (i + 0.5) * 0.94 / 15, 0.03 + (j + 0.5) * 0.94 / 15]; }
  function holeAt(i, j) { return [0.06 + (i + 0.5) * 0.88 / 9, 0.06 + (j + 0.5) * 0.88 / 9]; }

  function Dive(canvas, layer, calm) {
    var self = this, c = canvas.getContext('2d'), pics = [], seed = 5, W = 0, H = 0, dpr = 1;
    var depth = 0, from = 0, to = 0, k = 1, sec = 1, then = null, alpha = 0, want = 0, side = 0, mid = 0, reveal = 1, flash = 0, marks = [], tags = [], running = false, last = 0;
    var chip = document.createElement('span'); chip.className = 'mag'; layer.appendChild(chip);
    this.top = 0;                                           // another magnification for the last picture
    var proteins = []; this.proteins = function () { pic(3); return proteins; }; this.plain = false;      // plain: no magnification in the corner
    var glass = false;                                      // glass: the picture area is a window on the 3D room
    var drift = 0, wob = 0, blank = false, port = { x: 0, y: 0, w: 1, h: 1 }; this.bars = { top: 0, bottom: 0 }; this.moved = function () {};         // bars: the program's own rows above and below the picture
    this.pad = 0; this.head = 0; this.right = 0; this.speed = 1;                     // right: kept free for the bubble when the phone lies on its side
    var dim = 0, dark = 0;
    function pic(i) { if (!pics[i]) { pics[i] = document.createElement('canvas'); var at = Ice.paint(pics[i], LEVELS[i], OUT[i], seed + i, PX); if (i === 3) proteins = at; } return pics[i]; }
    this.fresh = function (s) { seed = s; pics = []; };

    function mag(i) { return i === 3 && self.top || MAG[i]; }
    function region() { var free = Math.max(90, H - self.pad - self.head - 12 - self.bars.top - self.bars.bottom); return { side: Math.min(W - self.right - 16, free), mid: self.head + 6 + self.bars.top + free / 2 }; }
    function place(i, S) {                                  // the rectangle of picture i when it is S times its resting size
      var d = DOWN[i] || { x: 0.5, y: 0.5, f: 0.5 }, w = S <= 1 ? 1 : (1 / S - d.f) / (1 - d.f), s = side * S;
      return { x: (W - self.right) / 2 - (d.x + (0.5 - d.x) * w) * s, y: mid - (d.y + (0.5 - d.y) * w) * s, s: s };
    }
    function put(i, r, a) { if (a <= 0) return; c.globalAlpha = a; c.drawImage(pic(i), r.x, r.y, r.s, r.s); c.globalAlpha = 1; }
    function draw() {
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.fillStyle = '#07191f'; c.fillRect(0, 0, W, H); c.imageSmoothingQuality = 'high';
      var pw = Math.min(W - self.right - 16, Math.max(side, 640)), px = (W - self.right - pw) / 2; if (Math.abs(port.x - px) + Math.abs(port.y - (mid - side / 2)) + Math.abs(port.w - pw) + Math.abs(port.h - side) > 0.4) { port = { x: px, y: mid - side / 2, w: pw, h: side }; self.moved(port); }
      c.save(); c.beginPath(); c.rect(port.x, port.y, port.w, port.h); c.clip(); c.fillStyle = '#04090b'; c.fillRect(0, 0, W, H);
      var i = Math.min(3, Math.floor(depth + 1e-6)), q = Math.max(0, depth - i), r;
      if (q < 1e-4) {
        if (i && !glass) put(i - 1, place(i - 1, 1 / DOWN[i - 1].f), 0.3);                                                         // what lies around it
        r = place(i, 1); if (wob > 0) r.x += Math.sin(wob * 16) * wob * r.s * 0.055;                                    // the picture shifts while the stage tilts
        if (drift > 0) { var z = 1 - drift; r.x += (Math.sqrt(z) - 1 + Math.sin(z * 70) * 0.05) * r.s * 0.09; r.y += (Math.sqrt(z) - 1) * r.s * 0.05; }     // the ice moves, fast at first
        if (!blank && !glass) put(i, r, 1);
        if (i === 0 && reveal < 1) {                                                                                   // the atlas comes in tile by tile
          var n = 5, shown = Math.floor(reveal * n * n), t = r.s / n; c.fillStyle = '#04090b';
          for (var a = shown; a < n * n; a++) { var row = Math.floor(a / n), col = row % 2 ? n - 1 - a % n : a % n; c.fillRect(r.x + col * t - 0.5, r.y + row * t - 0.5, t + 1, t + 1); }
          c.strokeStyle = '#e3b341'; c.lineWidth = 2; row = Math.floor(shown / n); col = row % 2 ? n - 1 - shown % n : shown % n; c.strokeRect(r.x + col * t, r.y + row * t, t, t);
        } else rings(r);
      } else {
        var S = Math.pow(1 / DOWN[i].f, q), d = DOWN[i]; r = place(i, S); put(i, r, 1);
        var e = Math.max(0, Math.min(1, (q - 0.35) / 0.45)); put(i + 1, { x: r.x + (d.x - d.f / 2) * r.s, y: r.y + (d.y - d.f / 2) * r.s, s: r.s * d.f }, e);
        tags.forEach(function (t) { if (t) t.style.visibility = 'hidden'; });
      }
      var m = Math.exp(Math.log(mag(i)) * (1 - q) + Math.log(mag(Math.min(3, i + 1))) * q), step = m < 1000 ? 10 : m < 10000 ? 100 : 1000;
      chip.textContent = '×' + (q ? Math.round(m / step) * step : mag(i)).toLocaleString('en-GB').replace(',', ' '); chip.style.transform = 'translate(' + (port.x + 8).toFixed(1) + 'px,' + (port.y + port.h - 34).toFixed(1) + 'px)'; chip.style.visibility = dark || blank || self.plain ? 'hidden' : '';
      c.restore(); if (glass) c.clearRect(port.x, port.y, port.w, port.h);
      if (dim > 0) { c.fillStyle = 'rgba(4,9,11,' + dim + ')'; c.fillRect(0, 0, W, H); }
      if (flash > 0) { c.fillStyle = 'rgba(255,255,255,' + flash + ')'; c.fillRect(0, 0, W, H); }
      canvas.style.opacity = layer.style.opacity = alpha;
    }
    function rings(r) {
      marks.forEach(function (m, j) {
        var x = r.x + m.at[0] * r.s, y = r.y + m.at[1] * r.s, R = m.d / 2 * r.s;
        c.lineWidth = m.thin ? 1.5 : 3; c.strokeStyle = { ok: '#7fd6a4', no: '#ff9d86' }[m.kind] || '#e3b341'; c.beginPath(); c.arc(x, y, Math.max(m.thin ? 3 : 7, R), 0, 6.2832); c.stroke();
        var t = tags[j]; if (!t) return; t.style.visibility = '';
        var w = t.offsetWidth / 2 + 6, below = m.below, ty = m.inside ? y - R + 24 : below ? y + Math.max(7, R) + 9 + t.offsetHeight / 2 : y - Math.max(7, R) - 9 - t.offsetHeight / 2;
        t.style.transform = 'translate(' + Math.max(w, Math.min(W - w, x)).toFixed(1) + 'px,' + ty.toFixed(1) + 'px) translate(-50%,-50%)';
      });
    }
    function fit() { var w = canvas.parentNode.clientWidth, h = canvas.parentNode.clientHeight; if (w === W && h === H) return; W = w; H = h; dpr = Math.min(2, root.devicePixelRatio || 1); canvas.width = W * dpr; canvas.height = H * dpr; side = 0; }
    function frame(now) {
      if (!running) return;
      var dt = Math.min(0.1, (now - last) / 1000) * self.speed; last = now; fit();
      var g = region(), jump = calm() || !side, near = jump ? 1 : Math.min(1, dt * 8);
      side += (g.side - side) * near; mid += (g.mid - mid) * near; if (Math.abs(g.side - side) < 0.5) { side = g.side; mid = g.mid; }
      alpha = jump && calm() ? want : want > alpha ? Math.min(want, alpha + dt * 3) : Math.max(want, alpha - dt * 3);
      dim = calm() ? dark : dim < dark ? Math.min(dark, dim + dt * 3) : Math.max(dark, dim - dt * 3);
      if (reveal < 1) reveal = calm() ? 1 : Math.min(1, reveal + dt / 2.4);
      if (wob > 0) wob = calm() ? 0 : Math.max(0, wob - dt / 2.6);
      if (drift > 0) drift = calm() ? 0 : Math.max(0, drift - dt / 3.4);
      if (flash > 0) flash = calm() ? 0 : Math.max(0, flash - dt * 1.6);
      if (k < 1) { k = calm() ? 1 : Math.min(1, k + dt / sec); var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; depth = from + (to - from) * e; if (k === 1) depth = to; }
      draw();
      var rest = side === g.side && dim === dark && alpha === want && reveal === 1 && flash === 0 && wob === 0 && drift === 0 && k === 1;
      if (k === 1 && reveal === 1 && wob === 0 && drift === 0 && then) { var f = then; then = null; setTimeout(f, 0); }
      if (rest) { running = false; if (!want) canvas.hidden = layer.hidden = true; } else requestAnimationFrame(frame);
    }
    function wake() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
    this.wake = function () { if (want) wake(); };
    this.busy = function () { return running; };
    this.look = function () { return { depth: depth, k: k, alpha: alpha, want: want, side: side, goal: region(), reveal: reveal, flash: flash, drift: drift, running: running }; };   // for the tests
    this.depth = function () { return want ? depth : -1; };
    /* o: { marks, reveal, flash }. Zooms there from the picture that is shown now. */
    this.show = function (level, o, done) {
      o = o || {}; var i = LEVELS.indexOf(level); canvas.hidden = layer.hidden = false;
      layer.textContent = ''; layer.appendChild(chip); marks = o.marks || []; tags = marks.map(function (m) { if (!m.label) return null; var t = document.createElement('span'); t.className = 'tag' + (m.below ? ' below' : '') + (m.kind ? ' ' + m.kind : ''); t.textContent = m.label; t.style.visibility = 'hidden'; layer.appendChild(t); return t; });
      from = depth; to = i; sec = Math.max(0.01, Math.abs(to - from) * 1.9); k = want && from !== to ? 0 : 1; if (k === 1) depth = to; want = 1; reveal = o.reveal ? 0 : 1; wob = o.wobble ? 1 : 0; drift = o.drift ? 1 : 0; blank = !!o.blank; glass = !!o.glass; flash = o.flash ? 0.9 : 0; dark = o.dark ? 0.72 : 0; then = done || null; wake();
    };
    this.at = function (x, y) { var r = place(Math.round(depth), 1); return [r.x + x * r.s, r.y + y * r.s]; };
    this.hide = function () { if (!want) return; want = 0; then = null; layer.textContent = ''; layer.appendChild(chip); marks = []; tags = []; k = 1; wake(); };
  }
  root.Dive = Dive; root.Dive.atlasAt = atlasAt; root.Dive.holeAt = holeAt;
})(this);
