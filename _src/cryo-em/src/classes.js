/* 2D classification. The averages are really computed here: every small picture is a view of apoferritin (from the
   published structure 7A4M) turned into noise, and an average is the sum of such pictures. Only the slow sorting of
   the pictures into groups is acted out: the classes start blurred and mixed, and get sharper from round to round. */
(function (root) {
  'use strict';
  var N = 96, ZERO = 80, VIEWS = 14, views = [], NOISE = 2.5;          // noise in units of the protein's own contrast
  function rng(seed) { var a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function load(src, then) {
    var im = new Image();
    im.onload = function () {
      var c = document.createElement('canvas'); c.width = N * VIEWS; c.height = N; var x = c.getContext('2d'); x.drawImage(im, 0, 0);
      for (var v = 0; v < VIEWS; v++) { var d = x.getImageData(v * N, 0, N, N).data, f = new Float32Array(N * N); for (var i = 0; i < f.length; i++) f[i] = (d[i * 4] - ZERO) / 175; views.push(f); }
      then();
    };
    im.src = src;
  }
  function gauss(r) { return (r() + r() + r() + r() - 2) * 1.73; }
  function shift(f, dx, dy) { var o = new Float32Array(N * N); dx = Math.round(dx); dy = Math.round(dy); for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var a = x - dx, b = y - dy; if (a >= 0 && b >= 0 && a < N && b < N) o[y * N + x] = f[b * N + a]; } return o; }
  function blur(f, n) {                                    // n rounds of a small box blur
    for (; n > 0; n--) { var o = new Float32Array(N * N); for (var y = 1; y < N - 1; y++) for (var x = 1; x < N - 1; x++) { var i = y * N + x; o[i] = (f[i] * 2 + f[i - 1] + f[i + 1] + f[i - N] + f[i + N]) / 6; } f = o; }
    return f;
  }
  function add(a, b, k) { for (var i = 0; i < a.length; i++) a[i] += b[i] * k; return a; }
  /* the sum of n noisy pictures of one view, divided by n */
  function Average(v) { this.n = 0; this.sum = new Float32Array(N * N); this.f = views[v]; this.r = rng(v * 77 + 5); }
  Average.prototype.add = function (n) { for (var k = 0; k < n; k++) for (var i = 0; i < this.sum.length; i++) this.sum[i] += this.f[i] + NOISE * gauss(this.r); this.n += n; return this; };
  Average.prototype.image = function () { var o = new Float32Array(N * N); return add(o, this.sum, 1 / this.n); };
  /* put a picture on a canvas; grey values are stretched to the noise, as a real program does */
  function show(c, f, x, y, s, round) {
    var t = document.createElement('canvas'); t.width = t.height = N; var g = t.getContext('2d'), d = g.createImageData(N, N), m = 0, q = 0, i;
    for (i = 0; i < f.length; i++) m += f[i]; m /= f.length; for (i = 0; i < f.length; i++) q += (f[i] - m) * (f[i] - m); q = Math.sqrt(q / f.length) || 1;
    for (i = 0; i < f.length; i++) { var e = round && Math.hypot(i % N - N / 2, Math.floor(i / N) - N / 2) > N * 0.48; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = e ? 14 : 92 + (f[i] - m) / q * 50; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(t, x, y, s, s);
  }

  /* the twenty classes: fourteen views and six that are no use */
  var LIST = [0, 'blur', 1, 3, 4, 5, 'ice', 6, 2, 'double', 7, 8, 9, 'edge', 10, 'blur', 11, 12, 'none', 13];
  function bad(kind, r) {
    var o = new Float32Array(N * N), i, x, y;
    if (kind === 'blur') { for (i = 0; i < 14; i++) add(o, shift(views[i], (r() - 0.5) * 26, (r() - 0.5) * 26), 1 / 9); return blur(o, 9); }
    if (kind === 'double') { add(o, shift(views[3], -31, -9), 1); return add(o, shift(views[6], 30, 12), 1); }
    if (kind === 'ice') { for (i = 0; i < o.length; i++) { x = i % N - 52; y = Math.floor(i / N) - 45; var h = Math.max(Math.abs(x), Math.abs(x * 0.5 + y * 0.87), Math.abs(x * 0.5 - y * 0.87)); o[i] = h < 26 ? 1.3 - h * 0.012 : h < 29 ? -0.7 : 0; } return blur(o, 2); }
    if (kind === 'edge') { for (i = 0; i < o.length; i++) { x = i % N; y = Math.floor(i / N); var q = Math.hypot(x + 60, y - 150) - 138; o[i] = q > 0 ? 0.9 : 0; if (Math.abs(q) < 2) o[i] = -0.6; } return blur(o, 2); }
    for (i = 0; i < o.length; i++) o[i] = gauss(r) * 0.4; return blur(o, 5);
  }
  /* one class after t of its rounds (0..1) */
  var ends = [], mixes = [];                               // remembered, because a phone is slow at this
  function klass(k, t) {
    var r = rng(k * 131 + 9), w = LIST[k], end = ends[k] = ends[k] || (typeof w === 'number' ? views[w] : bad(w, r)), o = new Float32Array(N * N);
    add(o, blur(end, Math.round((1 - t) * 16)), 0.25 + 0.75 * t); if (t < 1) add(o, mixes[k] = mixes[k] || bad('blur', r), 1 - t);
    var noise = new Float32Array(N * N); for (var i = 0; i < noise.length; i++) noise[i] = gauss(r); return add(o, noise, 0.95 * Math.pow(1 - t, 1.4) + 0.05);
  }
  function good(k) { return typeof LIST[k] === 'number'; }

  /* the picture area of the program: 5 x 4 small pictures, or one large one */
  var W = 760, H = 610, T = 146, GAP = 6;
  function cell(k) { return [k % 5 * (T + GAP) + 3, Math.floor(k / 5) * (T + GAP) + 3]; }
  function clear(c) { c.canvas.width = W; c.canvas.height = H; c.fillStyle = '#07191f'; c.fillRect(0, 0, W, H); }
  function box(c, k) { var p = cell(k), a = new Average(k * 5 % VIEWS); a.r = rng(k * 991 + 3); show(c, a.add(1).image(), p[0], p[1], T); }
  function classes(c, t) { for (var k = 0; k < 20; k++) { var p = cell(k); show(c, klass(k, t), p[0], p[1], T, true); } }
  function mark(c, k) {
    var p = cell(k), ok = good(k); if (!ok) { c.fillStyle = 'rgba(7,25,31,0.62)'; c.fillRect(p[0], p[1], T, T); }
    c.strokeStyle = ok ? '#7fd6a4' : '#ff9d86'; c.lineWidth = 7; c.strokeRect(p[0] + 3.5, p[1] + 3.5, T - 7, T - 7);
  }
  var full = null;
  function large(c, avg) { full = avg; clear(c); show(c, avg.image(), (W - H) / 2 + 5, 5, H - 10); }
  function wall(canvas, what) {
    var c = canvas.getContext('2d'), k; if (what === 'one') return large(c, new Average(0).add(1)); if (what === 'sum') return large(c, full = full && full.n === 1000 ? full : new Average(0).add(1000));
    clear(c); if (what === 'boxes') for (k = 0; k < 20; k++) box(c, k); if (what === 'mixed') classes(c, 0); if (what === 'classes' || what === 'chosen') classes(c, 1); if (what === 'chosen') for (k = 0; k < 20; k++) mark(c, k);
  }

  /* for the cards */
  function card(c, s, o, r) {
    if (o.set) {                                           // four views, or four times the same
      c.fillStyle = '#07191f'; c.fillRect(0, 0, s, s); for (var k = 0; k < 4; k++) show(c, add(blur(views[o.set === 'many' ? [0, 1, 2, 7][k] : 0], 1), bad('none', rng(k + 3)), 0.1), k % 2 * s / 2 + 3, Math.floor(k / 2) * s / 2 + 3, s / 2 - 6, true); return;
    }
    if (o.tight) { var a = new Average(1 + Math.floor(r() * 12)).add(260), t = document.createElement('canvas'); t.width = t.height = s; show(t.getContext('2d'), a.image(), 0, 0, s); var z = o.tight; c.drawImage(t, s * z, s * z, s * (1 - 2 * z), s * (1 - 2 * z), 0, 0, s, s); return; }
    show(c, o.bad ? add(bad(o.bad, r), bad('none', r), 0.15) : add(blur(views[Math.floor(r() * VIEWS)], 1), bad('none', r), 0.12), 0, 0, s, true);
  }
  root.Classes = { load: load, Average: Average, wall: wall, large: large, clear: clear, box: box, classes: classes, mark: mark, good: good, cell: cell, card: card, W: W, H: H, T: T };
})(this);
