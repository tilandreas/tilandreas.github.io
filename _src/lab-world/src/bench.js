/* The bench: the machinery every facing-off station shares.

   A station brings its own scene (what is drawn on the canvas) and its own panels (what is read below
   it). This file brings the rest: the canvas, the wipe when the scene opens, the animation loop, the
   source marks, the questions, the menu of jobs, the meter, the banner and the way back to the lab.

   A station module exports make(bench) and gets back everything it needs from here. It returns a scene:

     height         how tall the drawing wants to be, in pixels before scaling
     paint()        draw the scene; called whenever anything moves
     pose()         the same scene as plain facts, for the 3D lab, which draws it itself (plasmid3d.js, flask3d.js)
     start()        the scene is on screen: start any idle animation
     win(then)      the last job is done: play the finish, then call then()
     state()        what the tests want to know about the scene
     panel(topic)   everything to read for one job, as one element: texts, diagrams, questions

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
    var done = o.done || {}, sub = {}, openTab = null, wonYet = false, alive = true;   // o.done: what was finished before the student stepped away
    data.menu.forEach(function (m) { done[m.id] = !!done[m.id]; });

    /* ---------- the canvas: it fills the cell it stands in; in the 3D lab (o.solid) pov.js draws instead ---------- */
    var view = { w: 0, h: 0, scale: 2 }, sweep = 0, scene = null;
    function fit() {
      if (!pen || !scene || o.solid) return;
      var w = arena.parentNode.clientWidth, h = arena.parentNode.clientHeight;
      if (!w || !h) return;
      view.scale = Math.max(2, Math.floor(Math.min(h / scene.height, w / 150)));
      view.w = Math.ceil(w / view.scale); view.h = Math.ceil(h / view.scale);
      arena.width = view.w; arena.height = view.h;
      arena.style.width = view.w * view.scale + 'px';
      arena.style.height = view.h * view.scale + 'px';
      paint();
    }
    function paint() {
      if (o.solid) return o.solid();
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
      if (calm() || o.solid) { sweep = 0; fit(); return then(); }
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
      if (used.indexOf(src) < 0) { used.push(src); sources(); }
      var n = used.indexOf(src) + 1;
      return el('a', { className: 'tag', href: '#src-' + src, textContent: '[' + n + ']', 'aria-label': 'Source ' + n + ': ' + data.sources[src].text, onclick: function (e) {
        if (!pen) return;   // in the plain document the link leads to the list at the end
        e.preventDefault();
        var p = this.parentNode, open = p.nextSibling, mine = open && open.className === 'small src' && open.key === src;
        if (open && open.className === 'small src') open.remove();
        if (!mine) { var note = el('p', { className: 'small src' }, entry(src)); note.key = src; p.after(note); reveal(note); }
      } });
    }
    function entry(key) {   // one source, with the way to it
      var s = data.sources[key];
      return [document.createTextNode(s.text + ' '), s.doi ? el('a', { href: 'https://doi.org/' + s.doi, textContent: 'doi:' + s.doi, rel: 'noreferrer' }) : el('i', { textContent: s.where })];
    }
    function para(p) { return el('p', { textContent: p.t }, [mark(p.src)]); }
    function paras(list) { return list.map(para); }

    function read(e, all) {   // the focus goes to a new piece of text, so that it is read, and the keys go on scrolling from there; all: what belongs to it and has to be in view as well
      if (!e || !e.isConnected) return;
      e.tabIndex = -1; e.focus({ preventScroll: true }); reveal(all || e);
    }
    /* Brings what a press has changed into view: on a phone it is often below the edge. What is not on the page yet stays quiet. */
    function reveal(e) { if (e && e.isConnected) e.scrollIntoView({ block: e.offsetHeight > panel.clientHeight - 90 ? 'start' : 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }   // of what is taller than the box, the beginning
    function toQuiz() { var q = body.querySelector('.quiz'); read(q.firstChild, q); }   // the question with its answers or, once all are answered, what came of them
    /* The button at the end of a part, a step or a case: to the next one, and after the last one to the questions. */
    function onward(buttons, i, name) {
      return el('button', { type: 'button', className: 'btn primary', textContent: i + 1 < buttons.length ? 'Next: ' + name(i + 1) : 'To the questions', onclick: function () {
        if (i + 1 >= buttons.length) return toQuiz();
        buttons[i + 1].click(); buttons[i + 1].focus({ preventScroll: true });
      } });
    }

    /* ---------- the questions ---------- */
    function quiz(topic, onDone) {
      var qs = topic.quiz, at = 0, right = 0;
      var box = el('div', { className: 'quiz' });
      function draw(again) {   // again: the button that was pressed is gone, so the focus goes to what took its place
        box.textContent = '';
        if (at >= qs.length) {
          box.append(el('p', { className: 'note good', textContent: right === qs.length ? 'All answered. ' + topic.name + ' is done.' : 'Answered. Go through the ones you missed and try again.' }));
          if (right !== qs.length) box.append(el('button', { type: 'button', className: 'btn', textContent: 'Try the questions again', onclick: function () { at = 0; right = 0; draw(true); } }));
          else {
            onDone();
            var next = data.menu.filter(function (m) { return !done[m.id]; })[0];
            if (next) box.append(el('button', { type: 'button', className: 'btn primary', textContent: 'Next job: ' + next.name, onclick: function () { tab(next.id); } }));
          }
          if (again) read(box.firstChild, box);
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
              var why = el('p', { className: 'note ' + (ok ? 'good' : 'bad'), textContent: (ok ? 'Yes. ' : 'Not that one. ') + q.why }, [mark(q.src)]);
              var after = el('div', { className: 'after' }, [why, el('button', { type: 'button', className: 'btn primary', textContent: at + 1 < qs.length ? 'Next question' : 'Finish', onclick: function () { at++; draw(true); } })]);
              box.append(after); read(why, after);
            }
          }));
        });
        box.append(answers);
        if (again) read(box.querySelector('.qh'), box);
      }
      draw();
      return box;
    }

    /* ---------- the bench itself ---------- */
    var head = el('h2', { id: 'battleHead', tabIndex: -1 }), bar = el('div', { className: 'meter', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(data.menu.length), 'aria-valuenow': '0', 'aria-label': 'Jobs done' }, [el('i', {})]), tally = el('span', { className: 'small', 'aria-hidden': 'true' });
    var banner = el('p', { className: 'win', role: 'status', hidden: true }), endRow = el('div', { className: 'row' }), say = el('div', { className: 'say', 'aria-live': 'polite' }), menu = el('div', { className: 'bmenu' }), body = el('div', { className: 'bbody' }), refs = el('div', { className: 'refs' });

    function progress() { bar.setAttribute('aria-valuenow', count()); bar.firstChild.style.width = (count() / data.menu.length * 100) + '%'; tally.textContent = count() + ' of ' + data.menu.length + ' jobs done'; }
    function count() { return data.menu.filter(function (m) { return done[m.id]; }).length; }
    function finish(which) {
      if (done[which]) return;
      done[which] = true; paint(); sources(); progress(); buttons();
      if (count() < data.menu.length && scene.start && !o.solid) scene.start();   // it stirs again for a moment
      if (count() === data.menu.length && !wonYet) {
        wonYet = true; o.onWin();
        // the student is deep in the questions: clear them away and put the scene back on screen for the finish
        openTab = null; buttons(); body.textContent = ''; head.focus({ preventScroll: true });
        banner.hidden = true; banner.textContent = '';
        // beside the scene the panel scrolls by itself; without a scene it is part of the page
        if (pen) panel.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); else panel.scrollIntoView({ block: 'nearest' });
        var go = function () {
          scene.win(function () {
            banner.textContent = data.opponent.banner; banner.hidden = false; tell(data.opponent.won); panel.classList.add('won');
            if (pen) arena.style.cursor = 'pointer';
            endRow.textContent = '';
            var b = el('button', { type: 'button', className: 'btn primary big', textContent: data.opponent.back, onclick: function () { leave(); } });
            endRow.append(b);
            b.focus({ preventScroll: true }); reveal(b);
          });
        };
        if (calm() || !pen) go(); else setTimeout(function () { if (alive) go(); }, o.solid ? 1100 : 430);   // let the panel finish scrolling first, and in 3D the last job show what it has changed
      }
    }
    function tell(list) { say.textContent = ''; paras(list).forEach(function (p) { say.append(p); }); }
    function sources() {
      refs.textContent = '';
      if (!used.length) return;
      refs.append(el('h3', { textContent: 'Where this comes from' }));
      var ol = el('ol');
      used.forEach(function (key) {
        ol.append(el('li', { id: 'src-' + key }, entry(key)));
      });
      refs.append(ol);
      refs.append(el('p', { className: 'small', textContent: 'Text with no mark is standard textbook knowledge and not taken from a document. "The lab\u2019s own figure" means the lab supplied the number; "not verified" means that no document was found for it.' }));
    }
    function buttons() {
      menu.textContent = ''; panel.classList.toggle('open', !!openTab);   // open: the jobs become a row that stays at the top
      data.menu.forEach(function (topic) {
        var b = el('button', { type: 'button', className: 'btn wide' + (openTab === topic.id ? ' primary' : ''), 'data-m': topic.id, 'aria-pressed': openTab === topic.id }, [
          el('b', { textContent: topic.name }), el('small', { textContent: topic.short }), el('i', { className: done[topic.id] ? 'ready' : '', textContent: done[topic.id] ? 'Done ✓' : topic.quiz.length + ' questions' })]);   // answering them is what finishes a job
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
      body.append(el('h3', { className: 'job', textContent: topic.name, tabIndex: -1 }), scene.panel(topic));
      sources(); paint();
      body.firstChild.focus({ preventScroll: true });
      body.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    }
    // Run is a student stepping away from an unfinished job, so that is the only time the bench says anything about it.
    function leave() { if (!alive) return; alive = false; o.onLeave(wonYet ? null : data.run.text.map(function (p) { return p.t; })); }

    scene = o.station.make({
      data: data, C: C, pen: pen, view: view, sheet: sheet, calm: calm, person: o.person,
      done: done, sub: sub, el: el, svg: svg, mark: mark, para: para, paras: paras,
      quiz: quiz, finish: finish, loop: loop, paint: paint, read: read, reveal: reveal, onward: onward, toQuiz: toQuiz
    });

    head.textContent = data.opponent.name;
    panel.textContent = ''; panel.classList.remove('won');
    panel.append(head, el('p', { className: 'small', textContent: data.opponent.sub }), el('div', { className: 'jobs' }, [bar, tally]), banner, say, endRow, menu, body, refs);
    buttons(); tell(data.opponent.meet); sources();
    progress();
    enter(function () { if (scene.start && !o.solid) scene.start(); });   // in 3D pov.js moves it by its own clock
    if (pen) { arena.style.cursor = ''; arena.onclick = tap; }   // one handler, not one more at every visit
    function tap() { if (!banner.hidden) leave(); }   // the finished scene itself takes you back

    return {
      flat: function () { o.solid = null; fit(); if (scene.start && !wonYet) scene.start(); },   // the 3D view is gone: the drawing takes over
      fit: fit, paint: paint, leave: leave, tap: tap, pose: function () { return scene.pose(); },
      close: function () { alive = false; },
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
