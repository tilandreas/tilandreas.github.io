/* The cloning station: a facing-off scene with the finished plasmid, and the three jobs that build it.
   The scene is drawn on a canvas and teaches nothing by itself; every word is in the panel below it. */
(function (root) {
  'use strict';
  var T = 16;

  function el(tag, props, kids) {
    var e = document.createElement(tag);
    for (var k in props) if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]);
    (kids || []).forEach(function (c) { if (c) e.append(c); });
    return e;
  }
  function svg(tag, props, kids) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in props) e.setAttribute(k, props[k]);
    (kids || []).forEach(function (c) { if (c) e.append(c); });
    return e;
  }

  function open(o) {
    var data = o.data, panel = o.panel, arena = o.arena, pen = null;
    try { pen = arena.getContext('2d'); } catch (e) { pen = null; }
    var palette = o.palette, sheet = o.sheet, calm = o.calm;
    var C = {};   // the colours this station draws with, by the names the texts use
    'A B C D E F G H I J K L M N O P Q R S T U V W X Y Z'.split(' ');
    var look = o.look;   // name -> '#rrggbb'
    C = look;

    var done = { design: false, strategy: false, prep: false };
    var openTab = null, sub = {}, wonYet = false, glow = 0;

    /* ---------- the scene ---------- */
    var view = { w: 0, h: 0, scale: 2 }, sweep = 0;
    function fit() {
      if (!pen) return;
      var room = arena.parentNode.clientWidth;
      if (!room) return;
      view.scale = room >= 640 ? 3 : 2;
      view.w = Math.floor(room / view.scale);
      view.h = room >= 640 ? 118 : 104;
      arena.width = view.w; arena.height = view.h;
      arena.style.width = view.w * view.scale + 'px';
      arena.style.height = view.h * view.scale + 'px';
      paint();
    }
    function dot(x, y, c, s) { pen.fillStyle = c; pen.fillRect(Math.round(x), Math.round(y), s || 1, s || 1); }
    function platform(cx, cy, rx) {
      for (var j = -4; j <= 4; j++) for (var i = -rx; i <= rx; i++) {
        var d = (i / rx) * (i / rx) + (j / 4) * (j / 4);
        if (d <= 1) dot(cx + i, cy + j, d > 0.72 ? C.line : C.mist);
      }
    }
    /* The plasmid: a ring of the parts in the map, dim until the student has designed it. */
    function plasmid(cx, cy, r) {
      var parts = data.menu[0].map, total = parts.reduce(function (s, p) { return s + p.w; }, 0), at = -Math.PI / 2, gap = done.strategy ? 0 : 0.26;
      parts.forEach(function (p, i) {
        var span = (Math.PI * 2 - gap) * p.w / total, c = done.design ? (C[p.colour] || C.link) : C.steel;
        for (var a = at; a < at + span; a += 0.02) {
          var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.92;
          dot(x - 1, y - 1, C.ink, 3);
        }
        for (var b = at; b < at + span; b += 0.02) dot(cx + Math.cos(b) * r, cy + Math.sin(b) * r * 0.92, c, 2);
        at += span + (i === parts.length - 1 ? 0 : 0);
      });
      if (gap) {   // the ends that still have to be joined
        var ga = at, gb = at + gap;
        dot(cx + Math.cos(ga) * r, cy + Math.sin(ga) * r * 0.92, C.crit, 2);
        dot(cx + Math.cos(gb) * r, cy + Math.sin(gb) * r * 0.92, C.crit, 2);
      }
      if (done.prep) for (var k = 0; k < 7; k++) {   // colonies on the plate behind it, once it has been through cells
        var an = k / 7 * Math.PI * 2 + 0.4;
        dot(cx + Math.cos(an) * (r + 7), cy + Math.sin(an) * (r + 7) * 0.92, C.agar, 2);
      }
    }
    /* A sample tube: the lab's own object, thrown to collect the finished plasmid. */
    function tube(cx, by, tilt) {
      for (var j = 0; j < 15; j++) {
        var w = j < 3 ? 5 : j < 10 ? 4 : 4 - Math.floor((j - 9) / 2);
        var off = Math.round(tilt * (14 - j) / 14 * 3), x = cx + off, y = by - 14 + j;
        for (var i = -w; i <= w; i++) {
          var edge = i <= -w + 0 || i >= w - 0;
          var body = j < 3 ? C.teal : caught && j > 6 ? C.gold : j > 6 ? C.link : C.glass;
          dot(x + i, y, edge ? C.ink : body);
        }
        if (j === 4 || j === 5) dot(x - w + 1, y, C.white);
      }
      dot(cx + Math.round(tilt * 3) - 3, by - 15, C.ink, 7);
    }
    function paint() {
      if (!pen || !view.w) return;
      pen.fillStyle = C.navy; pen.fillRect(0, 0, view.w, view.h);
      pen.fillStyle = C.pale; pen.fillRect(0, view.h - 34, view.w, 34);
      pen.fillStyle = C.mist; pen.fillRect(0, view.h - 34, view.w, 1);
      var right = Math.round(view.w * 0.74), left = Math.round(view.w * 0.26);
      platform(right, Math.round(view.h * 0.40) + 4, Math.min(38, view.w / 4.4));
      platform(left, view.h - 16, Math.min(38, view.w / 4));
      var py = Math.round(view.h * 0.40) - 16 - glow, pr = Math.min(21, Math.max(14, view.w / 9));
      var t = shot ? shot.t : 0, scale = shot ? (t < 0.62 ? 1 : t < 1 ? Math.max(0, 1 - (t - 0.62) / 0.38) : 0) : caught ? 0 : 1;
      if (scale > 0.05) plasmid(right, py, pr * scale);
      if (shot || caught) {
        var rest = Math.round(view.h * 0.40) + 6;   // it comes to rest on the plasmid's own platform
        var tx = right, ty = rest, tilt = 0;
        if (shot && t < 0.62) {   // the throw: an arc from the student's hand to the plasmid
          var u = t / 0.62, k = 1 - u;
          tx = Math.round(k * k * left + 2 * k * u * ((left + right) / 2) + u * u * right);
          ty = Math.round(k * k * (view.h - 26) + 2 * k * u * (py - 34) + u * u * py);
          tilt = Math.sin(t * 26) * 0.9;
        } else if (shot && t < 2.1) {   // it settles and rocks three times, as the plasmid goes in
          ty = Math.min(py + 12 + (t - 1) * 52, rest);
          tilt = t > 1.2 ? Math.sin((t - 1.2) * 9) * Math.max(0, 0.8 - (t - 1.2) * 0.35) : 0;
        } else ty = rest;
        tube(tx, ty, tilt);
        if (shot && t > 0.5 && t < 0.72) for (var a = 0; a < 8; a++) {   // the snap as it closes
          var rr = 10 + (t - 0.5) * 70;
          dot(tx + Math.cos(a / 8 * 6.28) * rr, ty - 7 + Math.sin(a / 8 * 6.28) * rr * 0.8, C.white, 2);
        }
      }
      var s = sheet[o.person()];
      if (s) pen.drawImage(s, left - Math.round(s.width / 2), view.h - 16 - s.height + 4);
      if (sweep > 0) {   // the wipe when the scene opens
        pen.fillStyle = C.ink;
        for (var i = 0; i < view.h; i += 8) {
          var w = Math.max(0, Math.min(view.w, view.w * (sweep - (i / view.h) * 0.3) * 1.4));
          pen.fillRect(i % 16 ? view.w - w : 0, i, w, 8);
        }
      }
    }
    function enter(then) {
      if (!pen) return then();
      if (calm()) { sweep = 0; fit(); return then(); }
      sweep = 1; fit();
      var t0 = performance.now();
      (function step(now) {
        sweep = 1 - Math.min(1, (now - t0) / 420);
        paint();
        if (sweep > 0) requestAnimationFrame(step); else then();
      })(t0);
    }
    function bob() {   // the plasmid drifts a little, unless the visitor asked for less motion
      if (calm() || !pen) return;
      var t0 = performance.now();
      (function step(now) {
        if (!alive) return;
        glow = Math.round(Math.sin((now - t0) / 700) * 1.5 + 1.5);
        paint();
        requestAnimationFrame(step);
      })(t0);
    }
    var alive = true, caught = false, shot = null;
    function capture(then) {
      if (!pen || calm()) { caught = true; paint(); return then(); }
      shot = { t: 0 };
      var t0 = performance.now();
      (function step(now) {
        if (!alive) { shot = null; return; }
        shot.t = (now - t0) / 1000;
        if (shot.t > 0.62) caught = true;
        paint();
        if (shot.t < 2.3) requestAnimationFrame(step); else { shot = null; paint(); then(); }
      })(t0);
    }

    /* ---------- texts and their sources ---------- */
    var used = [];
    function mark(src) {
      if (src === 'general') return null;
      if (src === 'example') return el('span', { className: 'tag', textContent: 'example' });
      if (src === 'unverified') return el('span', { className: 'tag warn', textContent: 'not verified' });
      if (src === 'lab') return el('span', { className: 'tag warn', textContent: "the lab's own figure" });
      if (used.indexOf(src) < 0) used.push(src);
      var n = used.indexOf(src) + 1;
      return el('a', { className: 'tag', href: '#src-' + src, textContent: '[' + n + ']', 'aria-label': 'Source ' + n + ': ' + data.sources[src].text });
    }
    function para(p) { return el('p', { textContent: p.t }, [mark(p.src)]); }
    function paras(list) { return list.map(para); }

    /* ---------- the diagrams ---------- */
    var W = 300, H = 86;
    function frame(label) {
      var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'dia', role: 'img', 'aria-label': label });
      return s;
    }
    function strand(x, y, w, fill, h) { return svg('rect', { x: x, y: y, width: w, height: h || 7, rx: 1, fill: fill }); }
    function piece(g, x, w, top, bottom, colour, lead, tail) {
      // a double strand: top and bottom can stick out, which is what an overhang looks like
      g.append(strand(x + Math.max(0, -top), 26, w + Math.min(0, top) + Math.min(0, tail || 0) + Math.max(0, 0), colour));
      g.append(strand(x + Math.max(0, -bottom), 35, w, colour));
    }
    function label(g, x, y, t, cls) { g.append(svg('text', { x: x, y: y, class: cls || 'dl' }, [document.createTextNode(t)])); }

    /* Vector on both sides, fragment in the middle. The two strands are drawn separately, so an
       overhang is simply one strand reaching further than the other, and annealing is them interlocking. */
    function assembly(way, step) {
      var names = { ends: 'The pieces before anything is cut', cut: 'The ends after cutting', anneal: 'The ends pairing up', ligate: 'The joins being sealed', done: 'The finished plasmid' };
      var s = frame(names[step] || 'Diagram'), g = svg('g', {});
      s.append(g);
      var TOP = 30, BOT = 39, TH = 8;
      if (step === 'done') {
        var cx = W / 2, cy = 40, r = 24;
        g.append(svg('circle', { cx: cx, cy: cy, r: r, fill: 'none', stroke: C.navy, 'stroke-width': 8 }));
        g.append(svg('path', { d: 'M ' + (cx - r) + ' ' + cy + ' A ' + r + ' ' + r + ' 0 0 1 ' + (cx + r) + ' ' + cy, fill: 'none', stroke: C.link, 'stroke-width': 8 }));
        label(g, cx, cy - r - 7, 'your gene, joined in');
        if (way === 'restriction') {
          [cx - r, cx + r].forEach(function (x, i) { g.append(svg('rect', { x: x - 3, y: cy - 5, width: 6, height: 10, fill: i ? C.flame : C.gold })); });
          label(g, cx, cy + r + 15, 'the two sites stay in the product');
        } else label(g, cx, cy + r + 15, 'no scar: nothing left between the parts');
        return s;
      }
      var ov = 12, cut = step !== 'ends', joined = step === 'anneal' || step === 'ligate';
      var apart = joined ? -ov : 13;   // annealed, the pieces overlap by the length of the overhang
      var fw = 104, fx = (W - fw) / 2, lx = 12, lw = fx - apart - lx, rx = fx + fw + apart, rw = W - 12 - rx;
      function strands(x, w, colour, leftOver, rightOver) {
        // leftOver / rightOver: + the top strand reaches further, − the bottom strand does
        var tx = x + (leftOver > 0 ? 0 : Math.abs(leftOver)), tw = w - (leftOver > 0 ? 0 : Math.abs(leftOver)) - (rightOver > 0 ? 0 : Math.abs(rightOver));
        var bx = x + (leftOver < 0 ? 0 : leftOver), bw = w - (leftOver < 0 ? 0 : leftOver) - (rightOver < 0 ? 0 : rightOver);
        g.append(svg('rect', { x: tx, y: TOP, width: Math.max(2, tw), height: TH, rx: 1, fill: colour }));
        g.append(svg('rect', { x: bx, y: BOT, width: Math.max(2, bw), height: TH, rx: 1, fill: colour }));
      }
      // the cut leaves the top strand of the piece on the left long, and the bottom strand of the piece on the right long
      strands(lx, lw, C.navy, 0, cut ? ov : 0);
      strands(fx, fw, C.link, cut ? -ov : 0, cut ? ov : 0);
      strands(rx, rw, C.navy, cut ? -ov : 0, 0);
      if (cut) {   // the single-stranded ends themselves, in the colour of the end they belong to
        [[lx + lw - ov, TOP, C.gold], [fx, BOT, C.gold], [fx + fw - ov, TOP, C.flame], [rx, BOT, C.flame]].forEach(function (q) {
          g.append(svg('rect', { x: q[0], y: q[1], width: ov, height: TH, rx: 1, fill: q[2] }));
        });
      }
      label(g, lx + lw / 2, 22, 'vector'); label(g, fx + fw / 2, 22, 'your fragment'); label(g, rx + rw / 2, 22, 'vector');
      if (step === 'ends') {
        if (way === 'restriction') {
          [[fx + 4, C.gold], [fx + fw - 16, C.flame]].forEach(function (q) { g.append(svg('rect', { x: q[0], y: TOP, width: 12, height: 17, fill: q[1], opacity: 0.95 })); });
          label(g, W / 2, 62, 'a different enzyme site at each end');
        } else if (way === 'golden') {
          [[fx + 4, 1], [fx + fw - 16, -1]].forEach(function (q) {
            g.append(svg('rect', { x: q[0], y: TOP, width: 12, height: 17, fill: C.gold }));
            g.append(svg('path', { d: 'M ' + (q[0] + (q[1] > 0 ? 13 : -1)) + ' 38 l ' + (q[1] * 8) + ' -5 l 0 10 z', fill: C.ink }));
          });
          label(g, W / 2, 62, 'type IIS sites, pointing in: the enzyme cuts past itself');
        } else {
          [[lx + lw - ov, C.gold], [fx, C.gold], [fx + fw - ov, C.flame], [rx, C.flame]].forEach(function (q, i) {
            g.append(svg('rect', { x: q[0], y: TOP, width: ov, height: 17, fill: q[1], opacity: i % 2 ? 0.5 : 0.9 }));
          });
          label(g, W / 2, 62, 'each end repeats its neighbour: the overlap');
        }
      }
      if (step === 'cut') label(g, W / 2, 62, way === 'gibson' ? 'the exonuclease has chewed back the 5′ ends' : 'staggered cuts leave short single-stranded ends');
      if (step === 'anneal') label(g, W / 2, 62, 'the matching ends pair up');
      if (step === 'ligate') {
        label(g, W / 2, 62, way === 'gibson' ? 'polymerase fills, ligase seals' : 'ligase seals the nicks');
        [fx, fx + fw].forEach(function (x) { g.append(svg('circle', { cx: x, cy: TOP + TH + 1, r: 3.5, fill: C.gold, stroke: C.ink })); });
      }
      if (way === 'golden' && joined) label(g, W / 2, 74, 'the recognition sites left with the offcuts');
      if (way === 'gibson' && step === 'ligate') label(g, W / 2, 74, 'nothing left between the parts');
      return s;
    }

    /* the small pictures of the preparation steps */
    function prepView(kind) {
      var titles = { shock: 'A cell taking up DNA after a warm pulse', electro: 'A cell in a cuvette during an electrical pulse', select: 'Colonies on a selection plate', grow: 'A colony picked into liquid medium', harvest: 'Cleared lysate running through a silica column', ready: 'Pure plasmid going on to producer cells' };
      var s = frame(titles[kind]), g = svg('g', {});
      s.append(g);
      function cell(cx, cy, open) {
        g.append(svg('ellipse', { cx: cx, cy: cy, rx: 26, ry: 14, fill: C.teal, stroke: C.navy, 'stroke-width': 2 }));
        if (open) [[-14, -10], [12, 8], [-4, 11]].forEach(function (q) { g.append(svg('circle', { cx: cx + q[0], cy: cy + q[1], r: 2.5, fill: C.pale })); });
      }
      function ring(cx, cy, r, c) { g.append(svg('circle', { cx: cx, cy: cy, r: r, fill: 'none', stroke: c || C.gold, 'stroke-width': 3 })); }
      if (kind === 'shock') {
        cell(96, 40, true); ring(40, 40, 8);
        g.append(svg('path', { d: 'M 52 40 L 74 40', stroke: C.ink, 'stroke-width': 2, 'marker-end': '' }));
        g.append(svg('path', { d: 'M 70 36 l 8 4 l -8 4 z', fill: C.ink }));
        ring(96, 40, 7, C.gold);
        label(g, 40, 64, 'plasmid'); label(g, 96, 64, 'competent cell'); label(g, 200, 26, 'ice → brief warm pulse → ice');
        g.append(svg('rect', { x: 150, y: 34, width: 100, height: 12, fill: C.mist }));
        g.append(svg('path', { d: 'M 150 46 L 180 46 L 190 34 L 200 46 L 250 46', fill: 'none', stroke: C.flame, 'stroke-width': 2 }));
        label(g, 200, 64, 'then rich medium to recover');
      } else if (kind === 'electro') {
        g.append(svg('rect', { x: 120, y: 18, width: 60, height: 44, fill: C.glass, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('rect', { x: 120, y: 18, width: 8, height: 44, fill: C.steel }));
        g.append(svg('rect', { x: 172, y: 18, width: 8, height: 44, fill: C.steel }));
        cell(150, 42, true); ring(150, 42, 6);
        g.append(svg('path', { d: 'M 128 30 l 10 8 l -6 2 l 10 8', fill: 'none', stroke: C.gold, 'stroke-width': 2 }));
        label(g, 150, 12, 'one brief, intense pulse'); label(g, 60, 42, 'cuvette, salt washed out'); label(g, 245, 42, 'field strength × length');
      } else if (kind === 'select') {
        g.append(svg('circle', { cx: 150, cy: 38, r: 32, fill: C.agar, stroke: C.navy, 'stroke-width': 2 }));
        [[-16, -8], [4, -14], [14, 6], [-8, 12], [20, -4], [-20, 2]].forEach(function (q) { g.append(svg('circle', { cx: 150 + q[0], cy: 38 + q[1], r: 3.5, fill: C.white, stroke: C.line })); });
        label(g, 150, 76, 'agar + antibiotic: only cells with the marker grow');
        label(g, 54, 38, 'one colony'); label(g, 54, 50, '= one cell');
      } else if (kind === 'grow') {
        g.append(svg('path', { d: 'M 52 14 l 16 0 l 0 14 l 12 30 l -40 0 l 12 -30 z', fill: C.glass, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('path', { d: 'M 45 46 l 30 0 l 5 12 l -40 0 z', fill: C.agar, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('circle', { cx: 150, cy: 38, r: 26, fill: C.agar, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('circle', { cx: 142, cy: 32, r: 3.5, fill: C.white, stroke: C.line }));
        g.append(svg('path', { d: 'M 84 30 L 138 31', stroke: C.ink, 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
        g.append(svg('path', { d: 'M 92 26 l -10 4 l 10 4 z', fill: C.ink }));
        label(g, 60, 72, 'one colony, picked'); label(g, 232, 30, 'overnight, with the same'); label(g, 232, 42, 'antibiotic in the medium');
      } else if (kind === 'harvest') {
        g.append(svg('rect', { x: 128, y: 10, width: 44, height: 30, fill: C.glass, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('rect', { x: 130, y: 30, width: 40, height: 8, fill: C.steel }));
        g.append(svg('path', { d: 'M 128 40 l 22 22 l 22 -22 z', fill: C.white, stroke: C.navy, 'stroke-width': 2 }));
        ring(150, 24, 6);
        label(g, 150, 8, 'cleared lysate'); label(g, 62, 34, 'DNA binds the silica'); label(g, 62, 46, 'in chaotropic salt'); label(g, 240, 40, 'wash, then elute');
      } else {
        ring(50, 38, 12);
        [[150, 'E. coli or yeast'], [240, 'mammalian or insect cells']].forEach(function (q, i) {
          cell(q[0], 38, false); ring(q[0], 38, 6, C.gold);
          label(g, q[0], 64, q[1]);
        });
        g.append(svg('path', { d: 'M 68 38 L 110 38', stroke: C.ink, 'stroke-width': 2 }));
        g.append(svg('path', { d: 'M 106 34 l 8 4 l -8 4 z', fill: C.ink }));
        label(g, 50, 64, 'pure plasmid'); label(g, 195, 20, 'transformation'); label(g, 258, 20, 'transfection');
      }
      return s;
    }

    /* ---------- quizzes ---------- */
    function quiz(topic, onDone) {
      var qs = topic.quiz, at = 0, right = 0;
      var box = el('div', { className: 'quiz' });
      function draw() {
        box.textContent = '';
        if (at >= qs.length) {
          box.append(el('p', { className: 'note good', textContent: right === qs.length ? 'All answered. ' + topic.name + ' is done.' : 'Answered. Go through the ones you missed and try again.' }));
          if (right !== qs.length) box.append(el('button', { type: 'button', className: 'btn', textContent: 'Try the questions again', onclick: function () { at = 0; right = 0; draw(); } }));
          else onDone();
          return;
        }
        var q = qs[at];
        box.append(el('h4', { className: 'qh', textContent: 'Question ' + (at + 1) + ' of ' + qs.length }), el('p', { textContent: q.q }));
        var answers = el('div', { className: 'answers' });
        q.a.forEach(function (text, i) {
          answers.append(el('button', {
            type: 'button', className: 'btn wide', textContent: text, onclick: function () {
              var ok = i === q.right;
              if (ok) right++;
              answers.textContent = '';
              box.append(el('p', { className: 'note ' + (ok ? 'good' : 'bad'), textContent: (ok ? 'Yes. ' : 'Not that one. ') + q.why }, [mark(q.src)]));
              box.append(el('button', { type: 'button', className: 'btn primary', textContent: at + 1 < qs.length ? 'Next question' : 'Finish', onclick: function () { at++; draw(); } }));
              box.querySelector('.note').scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
            }
          }));
        });
        box.append(answers);
      }
      draw();
      return box;
    }

    /* ---------- the three panels ---------- */
    function designPanel(topic) {
      var wrap = el('div', {});
      paras(topic.intro).forEach(function (p) { wrap.append(p); });
      var strip = el('div', { className: 'map', role: 'group', 'aria-label': 'The parts of the construct, in reading direction' });
      strip.append(el('div', { className: 'arrow', textContent: "5′ → 3′  transcription runs this way" }));
      var row = el('div', { className: 'blocks' }), out = el('div', { className: 'partbox' });
      topic.map.forEach(function (part) {
        var b = el('button', { type: 'button', className: 'block', 'data-c': part.colour, 'aria-pressed': 'false', textContent: part.label });
        b.style.flexGrow = part.w;
        b.onclick = function () {
          Array.prototype.forEach.call(row.children, function (c) { c.setAttribute('aria-pressed', c === b); });
          out.textContent = '';
          out.append(el('h4', { textContent: part.name }));
          paras(part.text).forEach(function (p) { out.append(p); });
        };
        row.append(b);
      });
      strip.append(row); wrap.append(strip, out);
      row.firstChild.click();
      wrap.append(el('h3', { textContent: 'Check yourself' }), quiz(topic, function () { finish('design'); }));
      return wrap;
    }

    function strategyPanel(topic) {
      var wrap = el('div', {});
      paras(topic.intro).forEach(function (p) { wrap.append(p); });
      var pick = el('div', { className: 'ways', role: 'group', 'aria-label': 'Three ways to join the fragment to the vector' });
      var stage = el('div', { className: 'stage' });
      topic.ways.forEach(function (way) {
        var b = el('button', { type: 'button', className: 'btn wide', 'aria-pressed': 'false' }, [el('b', { textContent: way.name }), el('small', { textContent: way.line })]);
        b.onclick = function () {
          Array.prototype.forEach.call(pick.children, function (c) { c.setAttribute('aria-pressed', c === b); });
          show(way, 0);
        };
        pick.append(b);
      });
      function show(way, at) {
        var step = way.steps[at];
        stage.textContent = '';
        stage.append(el('h4', { textContent: way.name + ': step ' + (at + 1) + ' of ' + way.steps.length }));
        if (pen) stage.append(assembly(way.id, step.view));
        stage.append(para(step));
        var row = el('div', { className: 'row' });
        if (at + 1 < way.steps.length) row.append(el('button', { type: 'button', className: 'btn primary', textContent: 'Next', onclick: function () { show(way, at + 1); } }));
        if (at) row.append(el('button', { type: 'button', className: 'btn', textContent: 'Back', onclick: function () { show(way, at - 1); } }));
        if (at + 1 === way.steps.length) { sub[way.id] = true; row.append(el('button', { type: 'button', className: 'btn', textContent: 'Start again', onclick: function () { show(way, 0); } })); }
        stage.append(row);
        stage.append(el('p', { className: 'small', textContent: Object.keys(sub).length + ' of 3 routes seen' }));
      }
      wrap.append(pick, stage);
      pick.firstChild.click();
      wrap.append(el('h3', { textContent: 'Check yourself' }), quiz(topic, function () { finish('strategy'); }));
      return wrap;
    }

    function prepPanel(topic) {
      var wrap = el('div', {});
      paras(topic.intro).forEach(function (p) { wrap.append(p); });
      var tabs = el('div', { className: 'ways', role: 'group', 'aria-label': 'The steps of a preparation' }), stage = el('div', { className: 'stage' });
      topic.steps.forEach(function (step, i) {
        var b = el('button', { type: 'button', className: 'btn', 'aria-pressed': 'false', textContent: (i + 1) + '. ' + step.name });
        b.onclick = function () {
          Array.prototype.forEach.call(tabs.children, function (c) { c.setAttribute('aria-pressed', c === b); });
          stage.textContent = '';
          stage.append(el('h4', { textContent: step.name }));
          if (pen) stage.append(prepView(step.view));
          paras(step.text).forEach(function (p) { stage.append(p); });
          sub[step.id] = true;
          if (i + 1 < topic.steps.length) stage.append(el('button', { type: 'button', className: 'btn primary', textContent: 'Next: ' + topic.steps[i + 1].name, onclick: function () { tabs.children[i + 1].click(); tabs.children[i + 1].focus(); } }));
        };
        tabs.append(b);
      });
      wrap.append(tabs, stage);
      tabs.firstChild.click();
      wrap.append(el('h3', { textContent: 'Check yourself' }), quiz(topic, function () { finish('prep'); }));
      return wrap;
    }

    /* ---------- the bench itself ---------- */
    var head = el('h2', { id: 'battleHead' }), bar = el('div', { className: 'meter', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '3', 'aria-valuenow': '0', 'aria-label': 'Jobs done' }, [el('i', {})]);
    var banner = el('p', { className: 'win', role: 'status', hidden: true }), endRow = el('div', { className: 'row' }), say = el('div', { className: 'say', 'aria-live': 'polite' }), menu = el('div', { className: 'bmenu' }), body = el('div', { className: 'bbody' }), refs = el('div', { className: 'refs' });

    function count() { return (done.design ? 1 : 0) + (done.strategy ? 1 : 0) + (done.prep ? 1 : 0); }
    function finish(which) {
      if (done[which]) return;
      done[which] = true; paint(); sources();
      bar.setAttribute('aria-valuenow', count());
      bar.firstChild.style.width = (count() / 3 * 100) + '%';
      buttons();
      if (count() === 3 && !wonYet) {
        wonYet = true; o.onWin();
        // the student is deep in the questions: clear them away and put the plasmid back on screen for the throw
        openTab = null; buttons(); body.textContent = '';
        banner.hidden = true; banner.textContent = '';
        (pen ? arena.parentNode : panel).scrollIntoView({ block: pen ? 'center' : 'nearest', behavior: calm() ? 'auto' : 'smooth' });
        var go = function () {
          capture(function () {
            banner.textContent = data.opponent.banner; banner.hidden = false; tell(data.opponent.won);
            if (pen) { arena.style.cursor = 'pointer'; arena.title = data.opponent.back; }
            endRow.textContent = '';
            var b = el('button', { type: 'button', className: 'btn primary big', textContent: data.opponent.back, onclick: function () { leave(); } });
            endRow.append(b);
            b.focus({ preventScroll: true });
          });
        };
        if (calm() || !pen) go(); else setTimeout(go, 430);   // let the page finish scrolling first
      }
    }
    function tell(list) { say.textContent = ''; paras(list).forEach(function (p) { say.append(p); }); }
    function sources() {
      refs.textContent = '';
      if (!used.length) return;
      refs.append(el('h3', { textContent: 'Where this comes from' }));
      var ol = el('ol');
      used.forEach(function (key) {
        var s = data.sources[key];
        ol.append(el('li', { id: 'src-' + key }, [document.createTextNode(s.text + ' '), el('a', { href: 'https://doi.org/' + s.doi, textContent: 'doi:' + s.doi, rel: 'noreferrer' })]));
      });
      refs.append(ol);
      refs.append(el('p', { className: 'small', textContent: 'Text with no mark is standard textbook knowledge and not taken from a document. "The lab\u2019s own figure" means the lab supplied the number; "not verified" means a document was wanted and could not be opened from this page.' }));
    }
    function buttons() {
      menu.textContent = '';
      data.menu.forEach(function (topic) {
        var b = el('button', { type: 'button', className: 'btn wide' + (openTab === topic.id ? ' primary' : ''), 'data-m': topic.id, 'aria-pressed': openTab === topic.id }, [
          el('b', { textContent: topic.name }), el('small', { textContent: topic.short }), el('i', { className: done[topic.id] ? 'ready' : '', textContent: done[topic.id] ? 'Done ✓' : 'To do' })]);
        b.onclick = function () { tab(topic.id); };
        menu.append(b);
      });
      var r = el('button', { type: 'button', className: 'btn wide', 'data-m': 'run' }, [el('b', { textContent: data.run.name }), el('small', { textContent: data.run.short })]);
      r.onclick = function () { leave(); };
      menu.append(r);
    }
    function tab(id) {
      openTab = id; buttons(); body.textContent = '';
      var topic = data.menu.filter(function (m) { return m.id === id; })[0];
      body.append(id === 'design' ? designPanel(topic) : id === 'strategy' ? strategyPanel(topic) : prepPanel(topic));
      sources();
      body.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
      var first = body.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }
    // Run is a student stepping away from an unfinished job, so that is the only time the bench says anything about it.
    function leave() { alive = false; o.onLeave(wonYet ? null : data.run.text.map(function (p) { return p.t; })); }

    head.textContent = data.opponent.name;
    panel.textContent = '';
    panel.append(head, el('p', { className: 'small', textContent: data.opponent.sub }), bar, banner, say, endRow, menu, body, refs);
    buttons(); tell(data.opponent.meet); sources();
    bar.firstChild.style.width = '0%';
    enter(bob);
    if (pen) arena.addEventListener('click', function () { if (caught && !shot) leave(); });   // the tube itself takes you back
    window.addEventListener('resize', fit);

    return {
      fit: fit, paint: paint,
      close: function () { alive = false; window.removeEventListener('resize', fit); },
      state: function () { return { done: done, tab: openTab, used: used, sub: sub, caught: caught, throwing: !!shot }; },
      tab: tab
    };
  }

  var api = { open: open };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LabCloning = api;
})(this);
