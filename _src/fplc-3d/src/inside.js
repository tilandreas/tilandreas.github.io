/* FPLC 3D trainer: a look inside the column. A small model of proteins between beads, and the drawing of it.
   Illustrative: nothing is to scale, and the numbers only make the picture readable. No page access: draw() gets
   a canvas context, and the model runs in Node. The same run comes out every time. */
(function (root) {
  'use strict';
  var W = 120, H = 96, R = 8, FLOW = 14, DT = 1 / 60;
  var BEADS = [];
  [14, 31, 48, 65, 82].forEach(function (y, i) { for (var x = i % 2 ? 0 : 12; x <= W; x += 24) BEADS.push({ x: x, y: y }); });

  /* who goes in, how many and in which step, spread over the first seconds of it; how long each step runs */
  var KINDS = {
    affinity: { time: [9, 5, 12], feed: [{ is: 'target', step: 0, n: 24, over: 5, r: 1.8 }, { is: 'other', step: 0, n: 44, over: 5, r: 1.8 }, { is: 'biotin', step: 2, n: 110, over: 8, r: 0.8 }] },
    sec: { time: [2.5, 4.3, 10.2], feed: [{ is: 'large', step: 0, n: 18, over: 0.9, r: 2.2 }, { is: 'small', step: 0, n: 26, over: 0.9, r: 1.1 }] }
  };

  function make(kind) {
    var K = KINDS[kind], seed = 7, now = 0, step = -1, left = 0;
    var S = { kind: kind, parts: [], out: [], total: K.time.reduce(function (a, b) { return a + b; }, 0) };
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

    S.begin = function (i) {
      while (left > 0) tick();                                          // finish the step before
      step = i; left = Math.round(K.time[i] / DT);
      K.feed.forEach(function (f) {
        if (f.step !== i) return;
        for (var k = 0; k < f.n; k++) S.parts.push({ is: f.is, r: f.r, x: 4 + rnd() * (W - 8), y: -f.r, at: now + (k + rnd()) / f.n * f.over, side: rnd() < 0.5 ? -1 : 1, state: 'waiting' });
      });
    };
    function tick() {
      left--; now += DT;
      S.parts = S.parts.filter(function (p) { move(p); if (p.y > H + p.r) { S.out.push({ t: now, is: p.is }); return false; } return true; });
    }
    function move(p) {
      if (p.state === 'waiting') { if (now < p.at) return; p.state = 'free'; }
      if (p.state === 'bound') return;
      if (p.state === 'in') {                                           // a small molecule wanders through a bead
        p.x += (rnd() - 0.5) * 1.3; p.y += FLOW * 0.3 * DT + (rnd() - 0.5) * 0.9;
        var ix = p.x - p.bead.x, iy = p.y - p.bead.y, id = Math.hypot(ix, iy);
        if (id > R - p.r) { if (iy > R * 0.5) { p.state = 'free'; p.last = p.bead; } else { p.x = p.bead.x + ix / id * (R - p.r); p.y = p.bead.y + iy / id * (R - p.r); } }
        p.x = Math.max(p.r, Math.min(W - p.r, p.x)); return;
      }
      p.y += FLOW * DT; p.x += (rnd() - 0.5) * 0.25;
      for (var i = 0; i < BEADS.length; i++) {
        var b = BEADS[i], dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 0.01, min = R + p.r;
        if (d >= min) continue;
        if (p.is === 'small') { if (b !== p.last && dy < R * 0.4 && rnd() < 0.12) { p.state = 'in'; p.bead = b; p.x = b.x + dx / d * (R - p.r); p.y = b.y + dy / d * (R - p.r); return; } if (b === p.last && d < R) continue; }
        var nx = dx / d, ny = dy / d, s = Math.abs(nx) < 0.05 ? p.side : nx < 0 ? -1 : 1;
        if (ny < 0.95) { p.x = b.x + nx * min + s * Math.abs(ny) * FLOW * DT * 0.7; p.y = b.y + ny * min + Math.abs(nx) * FLOW * DT * 0.7; }
        if (p.is === 'target' && !p.freed && rnd() < 0.1 && room(b, p)) { p.state = 'bound'; p.bead = b; return; }
        if (p.is === 'biotin') swap(b, p);
        if (p.state === 'bound') return;
      }
      p.x = Math.max(p.r, Math.min(W - p.r, p.x));
    }
    function room(b, p) { return p.x > p.r + 0.5 && p.x < W - p.r - 0.5 && !S.parts.some(function (q) { return q !== p && q.bead === b && q.state === 'bound' && Math.hypot(q.x - p.x, q.y - p.y) < 4; }); }
    /* biotin takes the place of a tagged protein near by; the protein cannot bind again */
    function swap(b, p) {
      for (var i = 0; i < S.parts.length; i++) {
        var q = S.parts[i];
        if (q.is !== 'target' || q.state !== 'bound' || q.bead !== b || Math.hypot(q.x - p.x, q.y - p.y) > 6) continue;
        var a = Math.atan2(q.y - b.y, q.x - b.x);
        q.state = 'free'; q.freed = true; q.bead = null; p.state = 'bound'; p.bead = b; p.x = b.x + Math.cos(a) * (R + p.r); p.y = b.y + Math.sin(a) * (R + p.r); return;
      }
    }
    var spare = 0;
    S.advance = function (dt) { spare += dt; while (spare >= DT) { spare -= DT; if (left > 0) tick(); } };
    S.finish = function () { while (left > 0) tick(); };
    S.running = function () { return left > 0; };
    S.now = function () { return now; };
    /* what the UV monitor sees at time t: biotin does not count */
    S.uv = function (t) { var u = 0; S.out.forEach(function (o) { if (o.is !== 'biotin') u += Math.exp(-Math.pow((t - o.t) / 0.75, 2) / 2); }); return u; };
    return S;
  }

  var COLOUR = { target: '#257de0', large: '#257de0', other: '#d6803a', small: '#d6803a', biotin: '#00966f' };
  var PEAK = { target: 'your protein', other: 'flow-through', large: 'large proteins', small: 'small proteins' };
  var INK = '#16242e', SOFT = '#4b5d68';
  function draw(g, w, h, S, top) {
    /* top: the height the page keeps free for the legend */
    var plotH = Math.max(74, h * 0.24), k = Math.min((w - 28) / W, (h - top - plotH - 24) / H), x0 = (w - W * k) / 2, y0 = top, i;
    g.clearRect(0, 0, w, h);
    g.save(); g.translate(x0, y0); g.scale(k, k);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    BEADS.forEach(function (b, n) {
      g.beginPath(); g.arc(b.x, b.y, R, 0, 6.2832); g.fillStyle = '#dbe5e9'; g.fill(); g.lineWidth = 0.4; g.strokeStyle = '#9aabb4';
      if (S.kind === 'sec') {                                           // pores: a broken edge and holes
        g.setLineDash([2.2, 1.6]); g.stroke(); g.setLineDash([]); g.fillStyle = '#ffffff';
        for (i = 0; i < 9; i++) { var a = i * 2.4 + n, q = 1.9 * Math.sqrt(i); g.beginPath(); g.arc(b.x + q * Math.cos(a), b.y + q * Math.sin(a), 1.2, 0, 6.2832); g.fill(); }
      } else g.stroke();
    });
    S.parts.forEach(function (p) {
      if (p.state === 'waiting') return;
      g.fillStyle = COLOUR[p.is];
      if (p.is === 'biotin') { g.beginPath(); g.moveTo(p.x, p.y - 1.1); g.lineTo(p.x + 1.1, p.y); g.lineTo(p.x, p.y + 1.1); g.lineTo(p.x - 1.1, p.y); g.fill(); return; }
      if (p.is === 'target') {                                          // the tag: a short tail, towards the bead when bound
        var t = p.bead ? Math.atan2(p.bead.y - p.y, p.bead.x - p.x) : -1.57;
        g.strokeStyle = INK; g.lineWidth = 0.7; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + Math.cos(t) * 3.1, p.y + Math.sin(t) * 3.1); g.stroke();
      }
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.2832); g.fill();
    });
    g.restore();
    g.fillStyle = '#30444f'; g.fillRect(x0 - 5, y0, 5, H * k); g.fillRect(x0 + W * k, y0, 5, H * k);

    /* the UV curve below: what leaves the column, from left to right */
    var px = x0, pw = W * k, py = h - 22, ph = plotH - 24, now = S.now(), n = Math.round(160 * now / S.total), max = 1, v = [];
    for (i = 0; i <= n; i++) { v.push(S.uv(i / 160 * S.total)); max = Math.max(max, v[i]); }
    g.strokeStyle = '#c3ced4'; g.lineWidth = 1; g.beginPath(); g.moveTo(px, py + 0.5); g.lineTo(px + pw, py + 0.5); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); v.forEach(function (u, j) { g[j ? 'lineTo' : 'moveTo'](px + j / 160 * pw, py - u / Math.max(17, max * 1.15) * ph); }); g.stroke();
    g.fillStyle = SOFT; g.font = '13px Archivo, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('UV after the column, against volume', px, py - ph - 4);
    /* the name of a peak, once most of it is out */
    g.textAlign = 'center';
    KINDS[S.kind].feed.forEach(function (f) {
      var t = S.out.filter(function (o) { return o.is === f.is; }).map(function (o) { return o.t; });
      if (PEAK[f.is] && t.length > f.n / 2) g.fillText(PEAK[f.is], px + t[Math.floor(f.n / 2)] / S.total * pw, py + 16);
    });
  }
  root.Inside = { make: make, draw: draw, KINDS: KINDS, COLOUR: COLOUR };
})(typeof self !== 'undefined' ? self : this);
