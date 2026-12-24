/* The bench: the machinery every facing-off station shares.

   A station brings its own scene (what is drawn on the canvas) and its own panels (what is read below
   it). This file brings the rest: the canvas, the wipe when the scene opens, the animation loop, the
   source marks, the questions, the menu of jobs, the meter, the banner and the way back to the lab.

   A station module exports make(bench) and gets back everything it needs from here. It returns a scene:

     height(wide)   how tall the canvas is, in pixels before scaling
     paint()        draw the scene; called whenever anything moves
     start()        the scene is on screen: start any idle animation
     win(then)      the last job is done: play the finish, then call then()
     over()         true once the finish has played, so a click on the scene leaves
     state()        what the tests want to know about the scene

   The scene teaches nothing by itself. Every word is in the panel below it. */
(function (root) {
  'use strict';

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
    var calm = o.calm, C = o.look, sheet = o.sheet;
    var done = {}, sub = {}, openTab = null, wonYet = false, alive = true;
    data.menu.forEach(function (m) { done[m.id] = false; });

    /* ---------- the canvas ---------- */
    var view = { w: 0, h: 0, scale: 2 }, sweep = 0, scene = null;
    function fit() {
      if (!pen || !scene) return;
      var room = arena.parentNode.clientWidth;
      if (!room) return;
      view.scale = room >= 640 ? 3 : 2;
      view.w = Math.floor(room / view.scale);
      view.h = scene.height(room >= 640);
      arena.width = view.w; arena.height = view.h;
      arena.style.width = view.w * view.scale + 'px';
      arena.style.height = view.h * view.scale + 'px';
      paint();
    }
    function paint() {
      if (!pen || !view.w || !scene) return;
      scene.paint();
      if (sweep > 0) {   // the wipe when the scene opens
        pen.fillStyle = C.ink;
        for (var i = 0; i < view.h; i += 8) {
          var w = Math.max(0, Math.min(view.w, view.w * (sweep - (i / view.h) * 0.3) * 1.4));
          pen.fillRect(i % 16 ? view.w - w : 0, i, w, 8);
        }
      }
    }
    /* One animation: step(seconds) is called every frame and returns false when it is over. */
    function loop(step) {
      if (!pen) return;
      var t0 = performance.now();
      (function frame(now) {
        if (!alive) return;
        var more = step((now - t0) / 1000);
        paint();
        if (more !== false) requestAnimationFrame(frame);
      })(t0);
    }
    function enter(then) {
      if (!pen) { sweep = 0; return then(); }
      if (calm()) { sweep = 0; fit(); return then(); }
      sweep = 1; fit();
      loop(function (t) {
        sweep = 1 - Math.min(1, t / 0.42);
        if (sweep > 0) return true;
        then();
        return false;
      });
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

    /* ---------- the questions ---------- */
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

    /* ---------- the bench itself ---------- */
    var head = el('h2', { id: 'battleHead' }), bar = el('div', { className: 'meter', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(data.menu.length), 'aria-valuenow': '0', 'aria-label': 'Jobs done' }, [el('i', {})]);
    var banner = el('p', { className: 'win', role: 'status', hidden: true }), endRow = el('div', { className: 'row' }), say = el('div', { className: 'say', 'aria-live': 'polite' }), menu = el('div', { className: 'bmenu' }), body = el('div', { className: 'bbody' }), refs = el('div', { className: 'refs' });

    function count() { return data.menu.filter(function (m) { return done[m.id]; }).length; }
    function finish(which) {
      if (done[which]) return;
      done[which] = true; paint(); sources();
      bar.setAttribute('aria-valuenow', count());
      bar.firstChild.style.width = (count() / data.menu.length * 100) + '%';
      buttons();
      if (count() === data.menu.length && !wonYet) {
        wonYet = true; o.onWin();
        // the student is deep in the questions: clear them away and put the scene back on screen for the finish
        openTab = null; buttons(); body.textContent = '';
        banner.hidden = true; banner.textContent = '';
        (pen ? arena.parentNode : panel).scrollIntoView({ block: pen ? 'center' : 'nearest', behavior: calm() ? 'auto' : 'smooth' });
        var go = function () {
          scene.win(function () {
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
        ol.append(el('li', { id: 'src-' + key }, [document.createTextNode(s.text + ' '),
          s.doi ? el('a', { href: 'https://doi.org/' + s.doi, textContent: 'doi:' + s.doi, rel: 'noreferrer' }) : el('i', { textContent: s.where })]));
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
      body.append(scene.panel(topic));
      sources();
      body.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
      var first = body.querySelector('button');
      if (first) first.focus({ preventScroll: true });
    }
    // Run is a student stepping away from an unfinished job, so that is the only time the bench says anything about it.
    function leave() { alive = false; o.onLeave(wonYet ? null : data.run.text.map(function (p) { return p.t; })); }

    scene = o.station.make({
      data: data, C: C, pen: pen, view: view, sheet: sheet, calm: calm, person: o.person,
      done: done, sub: sub, el: el, svg: svg, mark: mark, para: para, paras: paras,
      quiz: quiz, finish: finish, loop: loop, paint: paint
    });

    head.textContent = data.opponent.name;
    panel.textContent = '';
    panel.append(head, el('p', { className: 'small', textContent: data.opponent.sub }), bar, banner, say, endRow, menu, body, refs);
    buttons(); tell(data.opponent.meet); sources();
    bar.firstChild.style.width = '0%';
    enter(function () { if (scene.start) scene.start(); });
    if (pen) arena.addEventListener('click', function () { if (scene.over()) leave(); });   // the finished scene itself takes you back
    window.addEventListener('resize', fit);

    return {
      fit: fit, paint: paint,
      close: function () { alive = false; window.removeEventListener('resize', fit); },
      state: function () {
        var s = { done: done, tab: openTab, used: used, sub: sub };
        var extra = scene.state ? scene.state() : {};
        for (var k in extra) s[k] = extra[k];
        return s;
      },
      tab: tab
    };
  }

  var api = { open: open, el: el, svg: svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LabBench = api;
})(this);
