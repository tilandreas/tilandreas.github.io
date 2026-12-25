/* The cloning station: a facing-off scene with the finished plasmid, and the three jobs that build it.
   The bench machinery is in bench.js; this file is the scene, the diagrams and the three panels. */
(function (root) {
  'use strict';

  function make(b) {
    var data = b.data, pen = b.pen, view = b.view, C = b.C, done = b.done, sub = b.sub;
    var el = b.el, svg = b.svg, para = b.para, paras = b.paras, calm = b.calm;
    var glow = 0, caught = false, shot = null, part = null;   // part: the one the student is reading about
    var ring = data.menu[0].map.map(function (p) { return { w: p.w, colour: C[p.colour] || C.link }; });   // the parts, for the 3D bench

    /* ---------- the scene ---------- */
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
      parts.forEach(function (p) {
        var span = (Math.PI * 2 - gap) * p.w / total, c = done.design ? (C[p.colour] || C.link) : C.steel;
        for (var a = at; a < at + span; a += 0.02) dot(cx + Math.cos(a) * r - 1, cy + Math.sin(a) * r * 0.92 - 1, C.ink, 3);
        for (var bb = at; bb < at + span; bb += 0.02) dot(cx + Math.cos(bb) * r, cy + Math.sin(bb) * r * 0.92, c, 2);
        at += span;
      });
      if (gap) {   // the ends that still have to be joined
        dot(cx + Math.cos(at) * r, cy + Math.sin(at) * r * 0.92, C.crit, 2);
        dot(cx + Math.cos(at + gap) * r, cy + Math.sin(at + gap) * r * 0.92, C.crit, 2);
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
          var edge = i <= -w || i >= w;
          var body = j < 3 ? C.teal : caught && j > 6 ? C.gold : j > 6 ? C.link : C.glass;
          dot(x + i, y, edge ? C.ink : body);
        }
        if (j === 4 || j === 5) dot(x - w + 1, y, C.white);
      }
      dot(cx + Math.round(tilt * 3) - 3, by - 15, C.ink, 7);
    }
    function paint() {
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
        }
        tube(tx, ty, tilt);
        if (shot && t > 0.5 && t < 0.72) for (var a = 0; a < 8; a++) {   // the snap as it closes
          var rr = 10 + (t - 0.5) * 70;
          dot(tx + Math.cos(a / 8 * 6.28) * rr, ty - 7 + Math.sin(a / 8 * 6.28) * rr * 0.8, C.white, 2);
        }
      }
      var s = b.sheet[b.person()];
      if (s) pen.drawImage(s, left - Math.round(s.width / 2), view.h - 16 - s.height + 4);
    }
    function bob() {   // the plasmid drifts a little, unless the visitor asked for less motion
      if (calm() || !pen || shot) return;
      b.loop(function (t) { glow = Math.round(Math.sin(t * 1.43) * 1.5 + 1.5); return t < 4.4; });   // once up and down: nothing moves for long beside a text
    }
    function win(then) {
      if (!pen || calm()) { caught = true; b.paint(); return then(); }
      shot = { t: 0 };
      b.loop(function (t) {
        shot.t = t;
        if (t > 0.62) caught = true;
        if (t < 2.3) return true;
        shot = null; then();
        return false;
      });
    }

    /* ---------- the diagrams ---------- */
    var W = 300, H = 86;
    function frame(label) { return svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'dia', role: 'img', 'aria-label': label }); }
    function strand(x, y, w, fill, h) { return svg('rect', { x: x, y: y, width: w, height: h || 7, rx: 1, fill: fill }); }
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
      /* The top strand runs from 5′ on the left to 3′ on the right. The common cloning enzymes and the type IIS ones leave the 5′ ends
         long: at the right end of a piece that is the bottom strand. Gibson's exonuclease chews the 5′ ends back, so there it is the other one. */
      var three = way === 'gibson', long = cut ? (three ? ov : -ov) : 0, A = three ? TOP : BOT, B = three ? BOT : TOP;
      strands(lx, lw, C.navy, 0, long);
      strands(fx, fw, C.link, -long, long);
      strands(rx, rw, C.navy, -long, 0);
      if (cut) {   // the single-stranded ends themselves, in the colour of the end they belong to
        [[lx + lw - ov, A, C.gold], [fx, B, C.gold], [fx + fw - ov, A, C.flame], [rx, B, C.flame]].forEach(function (q) {
          g.append(svg('rect', { x: q[0], y: q[1], width: ov, height: TH, rx: 1, fill: q[2] }));
        });
      }
      label(g, lx + lw / 2, 22, 'vector'); label(g, fx + fw / 2, 22, 'your fragment'); label(g, rx + rw / 2, 22, 'vector');
      label(g, 6, TOP + 6, '5′'); label(g, 6, BOT + 8, '3′'); label(g, W - 6, TOP + 6, '3′'); label(g, W - 6, BOT + 8, '5′');
      if (step === 'ends') {
        if (way === 'restriction') {
          [[fx + 4, C.gold], [fx + fw - 16, C.flame]].forEach(function (q) { g.append(svg('rect', { x: q[0], y: TOP, width: 12, height: 17, fill: q[1], opacity: 0.95 })); });
          label(g, W / 2, 62, 'a different enzyme site at each end');
        } else if (way === 'golden') {
          [[fx + 4, 1], [fx + fw - 16, -1]].forEach(function (q) {
            g.append(svg('rect', { x: q[0], y: TOP, width: 12, height: 17, fill: C.gold }));
            g.append(svg('path', { d: 'M ' + (q[0] + (q[1] > 0 ? 13 : -1)) + ' 33 l ' + (q[1] * 9) + ' 5.5 l ' + (q[1] * -9) + ' 5.5 z', fill: C.white, stroke: C.ink, 'stroke-width': 1 }));   // it points into the fragment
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
        [fx, fx + fw - ov].forEach(function (x) {   // one nick in each strand, the length of the overhang apart
          [[x, B], [x + ov, A]].forEach(function (q) { g.append(svg('circle', { cx: q[0], cy: q[1] + TH / 2, r: 2.8, fill: C.white, stroke: C.ink })); });
        });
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
        g.append(svg('path', { d: 'M 52 40 L 74 40', stroke: C.ink, 'stroke-width': 2 }));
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
        g.append(svg('circle', { cx: 150, cy: 35, r: 30, fill: C.agar, stroke: C.navy, 'stroke-width': 2 }));
        [[-16, -8], [4, -14], [14, 6], [-8, 12], [20, -4], [-20, 2]].forEach(function (q) { g.append(svg('circle', { cx: 150 + q[0], cy: 35 + q[1], r: 3.5, fill: C.white, stroke: C.line })); });
        label(g, 150, 79, 'agar + antibiotic: only cells with the marker grow');
        label(g, 62, 33, 'one colony'); label(g, 62, 45, '= one cell');
      } else if (kind === 'grow') {
        g.append(svg('path', { d: 'M 52 14 l 16 0 l 0 14 l 12 30 l -40 0 l 12 -30 z', fill: C.glass, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('path', { d: 'M 45 46 l 30 0 l 5 12 l -40 0 z', fill: C.agar, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('circle', { cx: 150, cy: 38, r: 26, fill: C.agar, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('circle', { cx: 142, cy: 32, r: 3.5, fill: C.white, stroke: C.line }));
        g.append(svg('path', { d: 'M 84 30 L 138 31', stroke: C.ink, 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
        g.append(svg('path', { d: 'M 92 26 l -10 4 l 10 4 z', fill: C.ink }));
        label(g, 60, 72, 'one colony, picked'); label(g, 232, 30, 'overnight, with the same'); label(g, 232, 42, 'antibiotic in the medium');
      } else if (kind === 'harvest') {
        g.append(svg('rect', { x: 128, y: 15, width: 44, height: 30, fill: C.glass, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('rect', { x: 130, y: 35, width: 40, height: 8, fill: C.steel }));
        g.append(svg('path', { d: 'M 128 45 l 22 22 l 22 -22 z', fill: C.white, stroke: C.navy, 'stroke-width': 2 }));
        ring(150, 26, 5.5);
        label(g, 150, 10, 'cleared lysate'); label(g, 62, 34, 'DNA binds the silica'); label(g, 62, 46, 'in chaotropic salt'); label(g, 240, 40, 'wash, then elute');
      } else {
        ring(50, 38, 12);
        [[150, 'E. coli or yeast'], [240, 'mammalian or insect cells']].forEach(function (q) {
          cell(q[0], 38, false); ring(q[0], 38, 6, C.gold);
          label(g, q[0], 64, q[1]);
        });
        g.append(svg('path', { d: 'M 68 38 L 110 38', stroke: C.ink, 'stroke-width': 2 }));
        g.append(svg('path', { d: 'M 106 34 l 8 4 l -8 4 z', fill: C.ink }));
        label(g, 50, 64, 'pure plasmid'); label(g, 150, 17, 'transformation'); label(g, 240, 17, 'transfection');
      }
      return s;
    }

    /* ---------- the three panels ---------- */
    function designPanel(topic) {
      var wrap = el('div', {});
      paras(topic.intro).forEach(function (p) { wrap.append(p); });
      var strip = el('div', { className: 'map', role: 'group', 'aria-label': 'The parts of the construct, in reading direction' });
      strip.append(el('div', { className: 'arrow', textContent: "5′ → 3′  transcription runs this way" }));
      var row = el('div', { className: 'blocks' }), out = el('div', { className: 'partbox' });
      topic.map.forEach(function (piece, i) {
        var bt = el('button', { type: 'button', className: 'block', 'data-c': piece.colour, 'aria-pressed': 'false', textContent: piece.label });
        bt.style.flexGrow = piece.w;
        bt.onclick = function () {
          Array.prototype.forEach.call(row.children, function (c) { c.setAttribute('aria-pressed', c === bt); });
          out.textContent = '';
          out.append(el('h4', { textContent: piece.name }));
          paras(piece.text).forEach(function (p) { out.append(p); });
          out.append(el('div', { className: 'row' }, [b.onward(row.children, i, function (n) { return topic.map[n].label; })]));
          part = i; b.paint();   // it lights up in the 3D ring
          b.reveal(out);
        };
        row.append(bt);
      });
      strip.append(row); wrap.append(strip, out);
      row.firstChild.click();
      wrap.append(el('h3', { textContent: 'Check yourself' }), b.quiz(topic, function () { part = null; b.finish('design'); }));
      return wrap;
    }

    function strategyPanel(topic) {
      var wrap = el('div', {});
      paras(topic.intro).forEach(function (p) { wrap.append(p); });
      var pick = el('div', { className: 'ways three', role: 'group', 'aria-label': 'Three ways to join the fragment to the vector' });
      var stage = el('div', { className: 'stage' });
      topic.ways.forEach(function (way) {
        var bt = el('button', { type: 'button', className: 'btn wide', 'aria-pressed': 'false' }, [el('b', { textContent: way.name }), el('small', { textContent: way.line })]);
        bt.onclick = function () {
          Array.prototype.forEach.call(pick.children, function (c) { c.setAttribute('aria-pressed', c === bt); });
          show(way, 0); b.reveal(stage);
        };
        pick.append(bt);
      });
      function show(way, at, again) {
        var step = way.steps[at];
        stage.textContent = '';
        stage.append(el('h4', { textContent: way.name + ': step ' + (at + 1) + ' of ' + way.steps.length }));
        if (pen) stage.append(assembly(way.id, step.view));
        stage.append(para(step));
        var row = el('div', { className: 'row' });
        if (at + 1 < way.steps.length) row.append(el('button', { type: 'button', className: 'btn primary', textContent: 'Next', onclick: function () { show(way, at + 1, true); } }));
        if (at) row.append(el('button', { type: 'button', className: 'btn', textContent: 'Back', onclick: function () { show(way, at - 1, true); } }));
        if (at + 1 === way.steps.length) {
          sub[way.id] = true;
          var rest = topic.ways.filter(function (w) { return !sub[w.id]; })[0], n = rest ? topic.ways.indexOf(rest) : 0;
          row.append(rest ? el('button', { type: 'button', className: 'btn primary', textContent: 'Next: ' + rest.name, onclick: function () { pick.children[n].click(); pick.children[n].focus({ preventScroll: true }); } }) : el('button', { type: 'button', className: 'btn primary', textContent: 'To the questions', onclick: b.toQuiz }));
          row.append(el('button', { type: 'button', className: 'btn', textContent: 'Start again', onclick: function () { show(way, 0, true); } }));
        }
        stage.append(row);
        stage.append(el('p', { className: 'small', textContent: topic.ways.filter(function (w) { return sub[w.id]; }).length + ' of 3 routes seen' }));
        if (again) b.read(stage.firstChild);
      }
      wrap.append(pick, stage);
      pick.firstChild.click();
      wrap.append(el('h3', { textContent: 'Check yourself' }), b.quiz(topic, function () { b.finish('strategy'); }));
      return wrap;
    }

    function prepPanel(topic) {
      var wrap = el('div', {});
      paras(topic.intro).forEach(function (p) { wrap.append(p); });
      var tabs = el('div', { className: 'ways many', role: 'group', 'aria-label': 'The steps of a preparation' }), stage = el('div', { className: 'stage' });
      topic.steps.forEach(function (step, i) {
        var bt = el('button', { type: 'button', className: 'btn', 'aria-pressed': 'false', textContent: (i + 1) + '. ' + step.name });
        bt.onclick = function () {
          Array.prototype.forEach.call(tabs.children, function (c) { c.setAttribute('aria-pressed', c === bt); });
          stage.textContent = '';
          stage.append(el('h4', { textContent: step.name }));
          if (pen) stage.append(prepView(step.view));
          paras(step.text).forEach(function (p) { stage.append(p); });
          sub[step.id] = true;
          stage.append(el('div', { className: 'row' }, [b.onward(tabs.children, i, function (n) { return topic.steps[n].name; })]));
          b.reveal(stage);
        };
        tabs.append(bt);
      });
      wrap.append(tabs, stage);
      tabs.firstChild.click();
      wrap.append(el('h3', { textContent: 'Check yourself' }), b.quiz(topic, function () { b.finish('prep'); }));
      return wrap;
    }

    return {
      height: 104,
      paint: paint,
      start: bob,
      win: win,
      pose: function () { return { parts: ring, designed: !!done.design, joined: !!done.strategy, prepared: !!done.prep, caught: caught, t: shot ? shot.t : null, part: part }; },
      state: function () { return { caught: caught, throwing: !!shot, part: part }; },
      panel: function (topic) { part = null; return topic.id === 'design' ? designPanel(topic) : topic.id === 'strategy' ? strategyPanel(topic) : prepPanel(topic); }
    };
  }

  var api = { make: make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LabCloning = api;
})(this);
