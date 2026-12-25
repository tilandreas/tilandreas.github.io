/* The protein expression station: a facing-off scene with a flask of living cells, and the three jobs
   that turn it into a pellet. The bench machinery is in bench.js; this file is the scene, the diagrams
   and the three panels. Nothing is taught by the picture alone: every word is in the panel below it. */
(function (root) {
  'use strict';

  function make(b) {
    var data = b.data, pen = b.pen, view = b.view, C = b.C, done = b.done, sub = b.sub;
    var el = b.el, svg = b.svg, para = b.para, paras = b.paras, calm = b.calm;
    var sway = 0, spun = false, pour = null;

    /* ---------- the scene ---------- */
    function dot(x, y, c, s) { pen.fillStyle = c; pen.fillRect(Math.round(x), Math.round(y), s || 1, s || 1); }
    function platform(cx, cy, rx) {
      for (var j = -4; j <= 4; j++) for (var i = -rx; i <= rx; i++) {
        var d = (i / rx) * (i / rx) + (j / 4) * (j / 4);
        if (d <= 1) dot(cx + i, cy + j, d > 0.72 ? C.line : C.mist);
      }
    }
    function grown() {   // how far the culture has come: one step per job done
      return (done.host ? 1 : 0) + (done.grow ? 1 : 0) + (done.fix ? 1 : 0);
    }
    var FH = 26;
    function halfWidth(j) { return j < 5 ? 3 : j < 10 ? Math.round(3 + (j - 4) * 0.8) : Math.round(7 + (j - 10) * 8 / 15); }
    /* A conical flask. level is how full it is, cloud how cloudy, lean a shear across its height. */
    function flask(cx, by, level, cloud, lean) {
      var top = by - FH + 1;
      for (var j = 0; j < FH; j++) {
        var w = halfWidth(j), y = top + j, off = Math.round(lean * (FH - j) / FH * 6);
        var liquid = j >= FH - Math.max(1, Math.round(level * 3));   // the lowest row is the glass; two more are about a fifth of the flask, and it is never filled further
        var body = liquid ? [C.glass, C.mist, C.agar, C.agar][cloud] : C.navy;   // clear medium, then cloudier and browner
        for (var i = -w; i <= w; i++) {
          var edge = i <= -w || i >= w || j === FH - 1 || j === 0;
          // glass against the dark room: a light wall where it is empty, a dark one against the medium
          dot(cx + off + i, y, edge ? (liquid ? C.ink : C.steel) : body);
        }
        if (liquid && cloud > 1 && j > FH - 9 && j < FH - 1) for (var k = 0; k < cloud; k++) {   // cells in the medium
          dot(cx + off + ((j * 7 + k * 11) % (2 * w - 2)) - w + 1, y, C.steel);
        }
        if (j > 1 && j < 6) dot(cx + off - w + 1, y, C.white);   // the highlight down the neck
      }
      if (done.grow && level > 0.5) for (var f = 0; f < 3; f++) dot(cx + Math.round(lean * 3) - 6 + f * 6, by - 2, C.gold);   // induced
    }
    /* The harvest tube. Once it has been spun, the cells are a pellet at the bottom of it. */
    function tube(cx, by, filled, caught) {
      for (var j = 0; j < 15; j++) {
        var w = j < 3 ? 5 : j < 10 ? 4 : 4 - Math.floor((j - 9) / 2), y = by - 14 + j;
        for (var i = -w; i <= w; i++) {
          var edge = i <= -w || i >= w;
          var body = j < 3 ? C.teal : filled && j >= 9 ? C.agar : caught ? C.mist : C.glass;
          dot(cx + i, y, edge ? C.ink : body);
        }
        if (filled && j === 9) dot(cx - w + 1, y, C.ink, 1);
        if (j === 4 || j === 5) dot(cx - w + 1, y, C.white);
      }
      dot(cx - 3, by - 15, C.ink, 7);
    }
    function paint() {
      pen.fillStyle = C.navy; pen.fillRect(0, 0, view.w, view.h);
      pen.fillStyle = C.pale; pen.fillRect(0, view.h - 34, view.w, 34);
      pen.fillStyle = C.mist; pen.fillRect(0, view.h - 34, view.w, 1);
      var right = Math.round(view.w * 0.74), left = Math.round(view.w * 0.26);
      var shelf = Math.round(view.h * 0.40) + 8;
      platform(right, shelf, Math.min(38, view.w / 4.4));
      platform(left, view.h - 16, Math.min(38, view.w / 4));
      var t = pour ? pour.t : 0;
      var lean = pour ? Math.min(1, Math.max(0, (t - 0.25) / 0.5)) * (t > 1.5 ? Math.max(0, 1 - (t - 1.5) / 0.4) : 1) : Math.sin(sway) * 0.12;
      var level = pour ? Math.max(0.32, 1 - Math.max(0, (t - 0.45) / 0.9)) : 1;   // a little always stays behind
      flask(right, shelf + 2 + Math.round(Math.cos(sway) * 1.5), level, grown(), lean);
      if (pour) {
        var tx = right - 40, ty = shelf + 3;
        tube(tx, ty, spun, t > 0.5);
        if (t > 0.5 && t < 1.5) for (var d = 0; d < 7; d++) {   // the culture running into the tube
          var f = (t * 3 + d / 7) % 1;
          dot(right - 14 - Math.round(f * 22), shelf - 10 + Math.round(f * 16), C.mist, 2);
        }
        if (t > 1.7 && t < 2.3) for (var s = 0; s < 5; s++) {   // the spin
          dot(tx - 6 + s * 3, ty - 19 - Math.round(Math.sin((t - 1.7) * 30 + s) * 2), C.white);
        }
      }
      var who = b.sheet[b.person()];
      if (who) pen.drawImage(who, left - Math.round(who.width / 2), view.h - 16 - who.height + 4);
    }
    function shake() {   // the flask rocks on the shaker, unless the visitor asked for less motion
      if (calm() || !pen) return;
      b.loop(function (t) { sway = t * 2.4; return t < 5.2; });   // two rounds: nothing moves for long beside a text
    }
    function win(then) {
      if (!pen || calm()) { pour = { t: 3 }; spun = true; b.paint(); return then(); }
      pour = { t: 0 };
      b.loop(function (t) {
        pour.t = t;
        if (t > 2.3) spun = true;
        if (t < 2.7) return true;
        then();
        return false;
      });
    }

    /* ---------- the diagrams ---------- */
    var W = 300, H = 86;
    function frame(label) { return svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'dia', role: 'img', 'aria-label': label }); }
    function label(g, x, y, t, cls) { g.append(svg('text', { x: x, y: y, class: cls || 'dl' }, [document.createTextNode(t)])); }
    function box(g, x, y, w, h, fill, r) { g.append(svg('rect', { x: x, y: y, width: w, height: h, rx: r === undefined ? 2 : r, fill: fill, stroke: C.navy, 'stroke-width': 1.5 })); }
    function arrow(g, x1, y1, x2, y2, colour) {
      var c = colour || C.ink, a = Math.atan2(y2 - y1, x2 - x1);
      g.append(svg('path', { d: 'M ' + x1 + ' ' + y1 + ' L ' + x2 + ' ' + y2, stroke: c, 'stroke-width': 2, fill: 'none' }));
      g.append(svg('path', { d: 'M ' + x2 + ' ' + y2 + ' l ' + (-7 * Math.cos(a - 0.4)) + ' ' + (-7 * Math.sin(a - 0.4)) + ' l ' + (-7 * Math.cos(a + 0.4) + 7 * Math.cos(a - 0.4)) + ' ' + (-7 * Math.sin(a + 0.4) + 7 * Math.sin(a - 0.4)) + ' z', fill: c }));
    }
    function ring(g, cx, cy, r, c) { g.append(svg('circle', { cx: cx, cy: cy, r: r, fill: 'none', stroke: c || C.gold, 'stroke-width': 3 })); }
    function host(g, kind, cx, cy, scale, colour) {
      var k = scale || 1, n = function (v) { return v * k; };
      if (kind === 'ecoli') {
        g.append(svg('rect', { x: cx - 34 * k, y: cy - 13 * k, width: 68 * k, height: 26 * k, rx: 13 * k, fill: C.teal, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('path', { d: 'M ' + (cx + 34 * k) + ' ' + cy + ' q 8 -6 14 0 q 6 6 12 0', fill: 'none', stroke: C.navy, 'stroke-width': 1.5 }));
      } else if (kind === 'yeast') {
        g.append(svg('circle', { cx: cx, cy: cy, r: 22 * k, fill: C.teal, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('circle', { cx: cx + 20 * k, cy: cy - 15 * k, r: 9 * k, fill: C.teal, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('circle', { cx: cx - 5 * k, cy: cy + 2 * k, r: 8 * k, fill: C.navy }));
      } else {
        g.append(svg('path', { d: 'M ' + (cx - 24 * k) + ' ' + cy + ' q ' + [2, -20, 24, -18].map(n).join(' ') + ' q ' + [24, -2, 24, 18].map(n).join(' ') + ' q ' + [0, 18, -24, 17].map(n).join(' ') + ' q ' + [-26, 1, -24, -17].map(n).join(' ') + ' z', fill: colour || C.teal, stroke: C.navy, 'stroke-width': k < 0.6 ? 1.5 : 2 }));
        g.append(svg('circle', { cx: cx + 2 * k, cy: cy, r: 9 * k, fill: C.navy }));
      }
    }

    /* the four pictures each host is walked through */
    function hostView(who, step) {
      var names = {
        cell: 'The host cell', 'switch': 'What switches the gene on',
        course: 'How the culture runs', fate: 'Where the protein ends up'
      };
      var s = frame(names[step] + ', ' + who), g = svg('g', {});
      s.append(g);
      if (step === 'cell') {
        host(g, who, 90, 40);
        ring(g, 90, 40, 7, C.gold);
        label(g, 90, 72, 'your plasmid, in gold');
        if (who === 'ecoli') { label(g, 215, 26, 'no nucleus, no compartments'); label(g, 215, 40, 'everything in one bag'); label(g, 215, 54, 'cheap medium, overnight'); }
        else if (who === 'yeast') { label(g, 215, 26, 'nucleus, in dark blue'); label(g, 215, 40, 'a wall you must break'); label(g, 215, 54, 'a secretory pathway'); }
        else { label(g, 215, 26, 'human cell, no wall'); label(g, 215, 40, 'floating in suspension'); label(g, 215, 54, 'folds and modifies as we do'); }
      } else if (step === 'switch') {
        if (who === 'ecoli') {
          box(g, 8, 15, 134, 17, C.mist); label(g, 75, 11, 'host chromosome');
          box(g, 14, 17, 40, 13, C.gold, 1); label(g, 34, 26.5, 'lac');
          box(g, 56, 17, 80, 13, C.link, 1); label(g, 96, 26.5, 'T7 polymerase', 'dl on');
          g.append(svg('circle', { cx: 158, cy: 23.5, r: 8, fill: C.flame, stroke: C.navy, 'stroke-width': 1.5 })); label(g, 158, 11, 'IPTG');
          arrow(g, 96, 34, 62, 53, C.link);   // the polymerase goes to its promoter
          box(g, 8, 55, 134, 17, C.mist); label(g, 75, 82, 'your plasmid');
          box(g, 14, 57, 64, 13, C.teal, 1); label(g, 46, 66.5, 'T7 promoter', 'dl on');
          box(g, 80, 57, 56, 13, C.link, 1); label(g, 108, 66.5, 'your gene', 'dl on');
          label(g, 230, 38, 'IPTG frees the lac promoter,'); label(g, 230, 52, 'the polymerase appears,'); label(g, 230, 66, 'and it reads only T7 promoters');
        } else if (who === 'yeast') {
          box(g, 59, 28, 58, 14, C.gold, 1); label(g, 88, 38, 'shared UAS');
          box(g, 8, 28, 48, 14, C.link, 1); label(g, 32, 38, 'GAL10', 'dl on');
          box(g, 120, 28, 48, 14, C.link, 1); label(g, 144, 38, 'GAL1', 'dl on');
          arrow(g, 56, 51, 14, 51, C.navy); arrow(g, 120, 51, 162, 51, C.navy);
          label(g, 88, 20, 'head to head, 680 bases apart');
          label(g, 231, 26, 'galactose: both on'); label(g, 231, 44, 'glucose: both off');
          label(g, 231, 66, 'raffinose: off, and out of the way');
        } else {
          g.append(svg('circle', { cx: 40, cy: 40, r: 13, fill: C.gold, stroke: C.navy, 'stroke-width': 1.5 }));
          label(g, 40, 68, 'DNA + PEI');
          arrow(g, 58, 40, 86, 40);
          host(g, 'hek', 140, 40, 1.1);
          g.append(svg('circle', { cx: 130, cy: 52, r: 8, fill: C.pale, stroke: C.navy, 'stroke-width': 1.5 }));
          g.append(svg('circle', { cx: 130, cy: 52, r: 3, fill: C.gold }));
          label(g, 140, 82, 'swallowed, then out of the vesicle');
          label(g, 243, 30, 'every third atom of PEI'); label(g, 243, 44, 'can take up a proton:'); label(g, 243, 58, 'a proton sponge');
        }
      } else if (step === 'course') {
        g.append(svg('path', { d: 'M 24 70 L 276 70', stroke: C.line, 'stroke-width': 1.5 }));
        g.append(svg('path', { d: 'M 24 70 L 24 14', stroke: C.line, 'stroke-width': 1.5 }));
        var cut = who === 'hek' ? 70 : who === 'yeast' ? 130 : 110;
        g.append(svg('path', { d: 'M 24 70 Q ' + (cut - 30) + ' 66 ' + cut + ' 44 T 276 26', fill: 'none', stroke: C.link, 'stroke-width': 2.5 }));
        g.append(svg('path', { d: 'M ' + cut + ' 14 L ' + cut + ' 74', stroke: C.flame, 'stroke-width': 2, 'stroke-dasharray': '3 3' }));
        label(g, 12, 40, 'cells');
        if (who === 'ecoli') { label(g, cut, 10, 'induce at OD600 0.6–0.8'); label(g, 200, 48, '0.1–0.5 mM IPTG, 18 °C'); label(g, 200, 62, '16–20 h, then harvest'); }
        else if (who === 'yeast') { label(g, cut, 10, 'galactose at OD600 1–2'); label(g, 215, 48, '2 % galactose, 30 °C'); label(g, 215, 62, '16–24 h, then harvest'); }
        else { label(g, cut, 10, 'transfect, day 0'); label(g, 190, 48, 'secreted: harvest day 4–6'); label(g, 190, 62, 'inside the cell: 48–72 h'); }
      } else {
        if (who === 'ecoli') {
          host(g, 'ecoli', 76, 30, 0.8);
          [[60, 30], [76, 24], [90, 34], [68, 36]].forEach(function (q) { g.append(svg('circle', { cx: q[0], cy: q[1], r: 3.5, fill: C.gold })); });
          label(g, 76, 54, 'cold and slow: folded, in solution');
          host(g, 'ecoli', 76, 70, 0.8);
          g.append(svg('ellipse', { cx: 80, cy: 70, rx: 13, ry: 8, fill: C.crit }));
          label(g, 190, 70, 'warm and fast: more protein,'); label(g, 190, 82, 'much of it in inclusion bodies');
          label(g, 200, 24, 'the same cells, two temperatures');
        } else if (who === 'yeast') {
          host(g, 'yeast', 70, 40);
          g.append(svg('circle', { cx: 70, cy: 40, r: 26, fill: 'none', stroke: C.gold, 'stroke-width': 3 }));
          label(g, 70, 78, 'the wall, in gold');
          [[166, 22], [181, 36], [166, 50], [151, 36]].forEach(function (q) { g.append(svg('circle', { cx: q[0], cy: q[1], r: 5, fill: C.white, stroke: C.navy })); });
          label(g, 170, 78, 'glass beads, in bursts, on ice');
          label(g, 245, 34, 'a sonicator alone'); label(g, 245, 48, 'will not open it');
        } else {
          host(g, 'hek', 80, 40);
          [[120, 24], [140, 36], [126, 54], [154, 52]].forEach(function (q) { g.append(svg('circle', { cx: q[0], cy: q[1], r: 4, fill: C.gold })); });
          arrow(g, 104, 38, 124, 34, C.navy);
          label(g, 80, 72, 'the cells keep growing');
          label(g, 232, 34, 'secreted into the medium:'); label(g, 232, 48, 'spin, filter, straight to the column');
        }
      }
      return s;
    }

    /* the seven pictures of the run itself */
    function growView(kind) {
      var titles = {
        plate: 'Transformed cells spread on a selection plate', starter: 'A single colony in a small overnight culture',
        expand: 'A baffled flask, filled to a fifth, on a shaker', induce: 'The inducer going into the cooled culture',
        harvest: 'A cell pellet after centrifugation', lyse: 'Cells being broken open on ice',
        gel: 'Four samples side by side on a gel'
      };
      var s = frame(titles[kind]), g = svg('g', {});
      s.append(g);
      function flaskShape(cx, by, w, fill) {
        g.append(svg('path', { d: 'M ' + (cx - 5) + ' ' + (by - 46) + ' l 10 0 l 0 16 l ' + w + ' 30 l ' + (-2 * w - 10) + ' 0 z', fill: C.glass, stroke: C.navy, 'stroke-width': 2 }));
        if (fill) g.append(svg('path', { d: 'M ' + (cx - w - 5 + 4) + ' ' + (by - 4) + ' l ' + (2 * w + 2) + ' 0 l 0 4 l ' + (-2 * w - 2) + ' 0 z', fill: fill }));
      }
      if (kind === 'plate') {
        g.append(svg('circle', { cx: 86, cy: 42, r: 30, fill: C.agar, stroke: C.navy, 'stroke-width': 2 }));
        [[-14, -8], [6, -14], [13, 8], [-7, 12], [18, -2]].forEach(function (q) { g.append(svg('circle', { cx: 86 + q[0], cy: 42 + q[1], r: 3.5, fill: C.white, stroke: C.line })); });
        label(g, 86, 82, 'overnight at 37 °C');
        label(g, 210, 26, '50 ng plasmid, 20 min on ice,'); label(g, 210, 40, '45 s at 42 °C, 2 min on ice,'); label(g, 210, 54, 'then recover before plating');
      } else if (kind === 'starter') {
        g.append(svg('circle', { cx: 60, cy: 40, r: 24, fill: C.agar, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('circle', { cx: 52, cy: 34, r: 3.5, fill: C.white, stroke: C.line }));
        arrow(g, 86, 38, 126, 38);
        g.append(svg('path', { d: 'M 142 12 l 20 0 l 0 40 q -10 10 -20 0 z', fill: C.glass, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('path', { d: 'M 142 36 l 20 0 l 0 16 q -10 10 -20 0 z', fill: C.teal }));
        label(g, 152, 68, '5–10 mL'); label(g, 236, 32, 'one colony, 12–16 h,'); label(g, 236, 46, '200–220 rpm, with antibiotic');
      } else if (kind === 'expand') {
        flaskShape(70, 70, 28, null);
        g.append(svg('path', { d: 'M 41.6 66 l 56.8 0 l 3.2 4 l -63.2 0 z', fill: C.teal }));   // a fifth of a cone is a thin layer
        g.append(svg('path', { d: 'M 52 70 l 4 -7 l 4 7 M 80 70 l 4 -7 l 4 7', fill: C.glass, stroke: C.navy, 'stroke-width': 1.5 }));   // the baffles
        g.append(svg('path', { d: 'M 38 70 l 64 0', stroke: C.navy, 'stroke-width': 2 }));
        label(g, 70, 82, 'a fifth full, baffled');
        g.append(svg('path', { d: 'M 120 30 q 10 -8 20 0 q 10 8 20 0', fill: 'none', stroke: C.link, 'stroke-width': 2 }));
        label(g, 150, 20, 'air in, as it swirls');
        label(g, 230, 44, '0.5–1 L at 37 °C, 200 rpm,'); label(g, 230, 58, 'to OD600 0.6–0.8 in 2–3 h');
      } else if (kind === 'induce') {
        flaskShape(80, 70, 26, null);
        g.append(svg('path', { d: 'M 53.4 66 l 53.2 0 l 3 4 l -59.2 0 z', fill: C.teal }));
        g.append(svg('circle', { cx: 80, cy: 14, r: 7, fill: C.flame, stroke: C.navy, 'stroke-width': 1.5 }));
        arrow(g, 80, 22, 80, 34, C.flame);
        label(g, 104, 17, 'IPTG');
        g.append(svg('rect', { x: 150, y: 38, width: 22, height: 30, rx: 2, fill: C.glass, stroke: C.navy, 'stroke-width': 2 }));
        label(g, 161, 80, '1 mL kept');
        label(g, 243, 44, 'the before sample,'); label(g, 243, 58, 'taken first, every time');
      } else if (kind === 'harvest') {
        g.append(svg('path', { d: 'M 70 14 l 36 0 l -4 40 l -28 0 z', fill: C.glass, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('path', { d: 'M 76 44 l 24 0 l -2 10 l -20 0 z', fill: C.agar }));
        label(g, 88, 70, 'the pellet');
        g.append(svg('circle', { cx: 190, cy: 40, r: 26, fill: 'none', stroke: C.line, 'stroke-width': 10 }));
        g.append(svg('path', { d: 'M 190 14 a 26 26 0 0 1 22 12', fill: 'none', stroke: C.link, 'stroke-width': 10 }));
        label(g, 190, 82, '4,000–5,000 x g, 4 °C');
      } else if (kind === 'lyse') {
        g.append(svg('rect', { x: 110, y: 20, width: 80, height: 44, rx: 4, fill: C.glass, stroke: C.navy, 'stroke-width': 2 }));
        g.append(svg('rect', { x: 142, y: 4, width: 16, height: 22, rx: 2, fill: C.steel, stroke: C.navy, 'stroke-width': 2 }));
        [0, 1, 2].forEach(function (i) { g.append(svg('circle', { cx: 150, cy: 34 + i * 8, r: 5 + i * 3, fill: 'none', stroke: C.link, 'stroke-width': 1.5 })); });
        label(g, 150, 78, 'sonicate on ice, or two passes through a disruptor');
        label(g, 58, 30, 'buffer, salt,'); label(g, 58, 44, 'inhibitors,'); label(g, 58, 58, 'DNase I');
        label(g, 243, 40, 'then clear it'); label(g, 243, 54, 'at high speed');
      } else {
        var lanes = ['before', 'after', 'lysate', 'pellet'];
        g.append(svg('rect', { x: 60, y: 14, width: 180, height: 54, fill: C.pale, stroke: C.navy, 'stroke-width': 1.5 }));
        lanes.forEach(function (n, i) {
          var x = 70 + i * 44;
          [21, 33, 52].forEach(function (y) { g.append(svg('rect', { x: x, y: y, width: 30, height: 3, fill: C.steel, opacity: 0.6 })); });
          if (i >= 1) g.append(svg('rect', { x: x, y: 41, width: 30, height: i === 3 ? 3 : 6, fill: C.gold, opacity: i === 3 ? 0.6 : 1 }));   // a little of it always ends up in the pellet
          label(g, x + 15, 80, n);
        });
        label(g, 150, 10, 'your band, in gold');
      }
      return s;
    }

    /* the pictures of what has gone wrong */
    function caseView(item) {
      if (item.view === 'gel') {
        var s = frame('A gel of the four samples: ' + item.name), g = svg('g', {});
        s.append(g);
        g.append(svg('rect', { x: 46, y: 8, width: 208, height: 58, fill: C.pale, stroke: C.navy, 'stroke-width': 1.5 }));
        ['before', 'after', 'lysate', 'pellet'].forEach(function (n, i) {
          var x = 56 + i * 50, code = item.gel.charAt(i);
          [16, 28, 50].forEach(function (y) { g.append(svg('rect', { x: x, y: y, width: 34, height: 3, fill: C.steel, opacity: 0.55 })); });
          if (code === 'B') g.append(svg('rect', { x: x, y: 36, width: 34, height: 7, fill: C.gold }));
          if (code === 'S') {
            g.append(svg('rect', { x: x, y: 36, width: 34, height: 5, fill: C.gold }));
            [44, 50, 56].forEach(function (y, k) { g.append(svg('rect', { x: x, y: y, width: 34, height: 3, fill: C.gold, opacity: 0.8 - k * 0.2 })); });
          }
          label(g, x + 17, 78, n);
        });
        return s;
      }
      if (item.view === 'curve') {
        var c = frame(item.curve === 'stall' ? 'A growth curve that flattens after induction' : 'Yield per litre falling across a culture'), gg = svg('g', {});
        c.append(gg);
        gg.append(svg('path', { d: 'M 30 70 L 270 70', stroke: C.line, 'stroke-width': 1.5 }));
        gg.append(svg('path', { d: 'M 30 70 L 30 12', stroke: C.line, 'stroke-width': 1.5 }));
        if (item.curve === 'stall') {
          gg.append(svg('path', { d: 'M 30 68 Q 90 64 130 36 L 270 34', fill: 'none', stroke: C.line, 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
          gg.append(svg('path', { d: 'M 30 68 Q 90 64 130 36 Q 170 34 200 46 L 270 54', fill: 'none', stroke: C.crit, 'stroke-width': 2.5 }));
          gg.append(svg('path', { d: 'M 130 14 L 130 74', stroke: C.flame, 'stroke-width': 2, 'stroke-dasharray': '3 3' }));
          label(gg, 130, 10, 'induced here');
          label(gg, 232, 27, 'what you wanted'); label(gg, 226, 65, 'what happened');
        } else {
          [0, 1, 2, 3].forEach(function (i) {
            gg.append(svg('rect', { x: 50 + i * 50, y: 24 + i * 11, width: 30, height: 46 - i * 11, fill: C.link, opacity: 1 - i * 0.18 }));
            label(gg, 65 + i * 50, 80, 'batch ' + (i + 1));
          });
          label(gg, 200, 20, 'cells without the plasmid take over');
        }
        return c;
      }
      var d = frame(item.cells === 'efficiency' ? 'A dish where only some cells took the DNA' : 'Protein made but held inside the cells'), h = svg('g', {});
      d.append(h);
      if (item.cells === 'efficiency') {
        [[60, 26], [100, 20], [140, 30], [180, 22], [220, 32], [80, 56], [120, 60], [160, 52], [200, 58], [240, 48]].forEach(function (q, i) {
          host(h, 'hek', q[0], q[1] - 2, 0.56, i % 3 === 0 ? C.leaf : null);
        });
        label(h, 150, 81, 'green where the plasmid was read: too few');
      } else {
        host(h, 'hek', 90, 38, 1.2);
        [[78, 32], [92, 44], [102, 30], [84, 46]].forEach(function (q) { h.append(svg('circle', { cx: q[0], cy: q[1], r: 4, fill: C.gold })); });
        h.append(svg('path', { d: 'M 130 38 L 176 38', stroke: C.crit, 'stroke-width': 2 }));
        h.append(svg('path', { d: 'M 146 24 L 162 52 M 162 24 L 146 52', stroke: C.crit, 'stroke-width': 2.5 }));
        label(h, 90, 76, 'all of it still inside');
        label(h, 232, 32, 'the medium stays empty:'); label(h, 232, 46, 'check the signal peptide');
      }
      return d;
    }

    /* ---------- the three panels ---------- */
    function hostPanel(topic) {
      var wrap = el('div', {});
      paras(topic.intro).forEach(function (p) { wrap.append(p); });
      var pick = el('div', { className: 'ways three', role: 'group', 'aria-label': 'Three hosts that can make your protein' });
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
        if (pen) stage.append(hostView(way.id, step.view));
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
        stage.append(el('p', { className: 'small', textContent: Object.keys(sub).filter(function (k) { return ['ecoli', 'yeast', 'hek'].indexOf(k) >= 0; }).length + ' of 3 hosts seen' }));
        if (again) b.read(stage.firstChild);
      }
      wrap.append(pick, stage);
      pick.firstChild.click();
      wrap.append(el('h3', { textContent: 'Check yourself' }), b.quiz(topic, function () { b.finish('host'); }));
      return wrap;
    }

    function growPanel(topic) {
      var wrap = el('div', {});
      paras(topic.intro).forEach(function (p) { wrap.append(p); });
      var tabs = el('div', { className: 'ways many', role: 'group', 'aria-label': 'The steps of a run' }), stage = el('div', { className: 'stage' });
      topic.steps.forEach(function (step, i) {
        var bt = el('button', { type: 'button', className: 'btn', 'aria-pressed': 'false', textContent: (i + 1) + '. ' + step.name });
        bt.onclick = function () {
          Array.prototype.forEach.call(tabs.children, function (c) { c.setAttribute('aria-pressed', c === bt); });
          stage.textContent = '';
          stage.append(el('h4', { textContent: step.name }));
          if (pen) stage.append(growView(step.view));
          paras(step.text).forEach(function (p) { stage.append(p); });
          sub[step.id] = true;
          stage.append(el('div', { className: 'row' }, [b.onward(tabs.children, i, function (n) { return topic.steps[n].name; })]));
          b.reveal(stage);
        };
        tabs.append(bt);
      });
      wrap.append(tabs, stage);
      tabs.firstChild.click();
      wrap.append(el('h3', { textContent: 'Check yourself' }), b.quiz(topic, function () { b.finish('grow'); }));
      return wrap;
    }

    function fixPanel(topic) {
      var wrap = el('div', {});
      paras(topic.intro).forEach(function (p) { wrap.append(p); });
      var row = el('div', { className: 'blocks', role: 'group', 'aria-label': 'What you are seeing' }), out = el('div', { className: 'partbox' });
      topic.cases.forEach(function (item, i) {
        var bt = el('button', { type: 'button', className: 'block tall', 'aria-pressed': 'false' }, [
          el('b', { textContent: item.label }), el('small', { textContent: item.host })]);
        bt.onclick = function () {
          Array.prototype.forEach.call(row.children, function (c) { c.setAttribute('aria-pressed', c === bt); });
          out.textContent = '';
          out.append(el('h4', { textContent: item.name }));
          if (pen) out.append(caseView(item));
          paras(item.text).forEach(function (p) { out.append(p); });
          out.append(el('div', { className: 'row' }, [b.onward(row.children, i, function (n) { return topic.cases[n].label; })]));
          sub[item.id] = true; b.reveal(out);
        };
        row.append(bt);
      });
      wrap.append(row, out);
      row.firstChild.click();
      wrap.append(el('h3', { textContent: 'Check yourself' }), b.quiz(topic, function () { b.finish('fix'); }));
      return wrap;
    }

    return {
      height: 104,
      paint: paint,
      start: shake,
      win: win,
      pose: function () { return { grown: grown(), induced: !!done.grow, spun: spun, t: pour ? pour.t : null }; },
      state: function () { return { spun: spun, pouring: !!pour && !spun, grown: grown() }; },
      panel: function (topic) { return topic.id === 'host' ? hostPanel(topic) : topic.id === 'grow' ? growPanel(topic) : fixPanel(topic); }
    };
  }

  var api = { make: make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LabExpression = api;
})(this);
