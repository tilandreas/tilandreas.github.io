/* The opening scene: a black screen, the guide who fades in, and a few speech bubbles. It asks for a name, who the student is and
   what they want to learn, then hands the answers to app.js and gets out of the way. The words are the lab's own.
   LabIntro.run({ sheet, done }) - sheet: the pixel art as canvases; done({ name, who, path }). */
(function (root) {
  'use strict';
  var PATHS = [['structure', 'From gene to structure', true], ['binder', 'De novo binder design'], ['therapy', 'Gene therapy']];   // true: open; the others are still to be built
  var PEOPLE = [['goggles', 'Boy'], ['ponytail', 'Girl']];

  function run(o) {
    var d = document.getElementById('intro'), says = d.querySelector('.says'), form = d.querySelector('.answer'), next = d.querySelector('.next');
    var name = '', who = 'goggles', path = 'structure', at = 0;
    function el(tag, text) { var e = document.createElement(tag); if (text) e.textContent = text; return e; }
    function draw(canvas, sprite) { var s = o.sheet[sprite]; canvas.width = s.width; canvas.height = s.height; canvas.getContext('2d').drawImage(s, 0, 0); }
    function say(text, on) {   // one bubble: what the guide says, and the way on
      says.textContent = text; form.textContent = ''; next.hidden = !on; next.onclick = on || null;
      if (on) next.focus();
    }
    function choice(label, f, sprite) {
      var b = el('button'); b.type = 'button';
      if (sprite) { var c = el('canvas'); c.setAttribute('aria-hidden', 'true'); draw(c, sprite); b.appendChild(c); }
      b.appendChild(el('span', label)); b.onclick = f; form.appendChild(b); return b;
    }
    var steps = [
      function () { say('Hello! Welcome to Sørensen lab! I’ll be your guide.', go); },
      function () { say('In the Sørensen lab you will aim to understand the atomic machinery of life and use those blueprints to engineer better proteins and therapies.', go); },
      function () {
        say('Now what did you say your name was?');
        var f = el('form'), i = el('input'), b = el('button', 'That is my name'); i.type = 'text'; i.maxLength = 24; i.required = true; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Your name'); b.type = 'submit';
        f.appendChild(i); f.appendChild(b); form.appendChild(f);
        f.onsubmit = function (e) { e.preventDefault(); name = i.value.trim(); if (name) go(); else i.value = ''; };
        i.focus();
      },
      function () {
        say('Ok, ' + name + '. Are you a boy or a girl?');
        PEOPLE.map(function (p) { return choice(p[1], function () { who = p[0]; go(); }, 'student-' + p[0] + '-plain-down-0'); })[0].focus();
      },
      function () {
        say('Super, ' + name + ', what are you interested in learning today?');
        PATHS.map(function (p) { var b = choice(p[2] ? p[1] : p[1] + ' (Under construction)', function () { path = p[0]; go(); }); b.disabled = !p[2]; return b; })[0].focus();
      },
      function () { say('No time to waste, funding is running! Let’s get to the lab!', function () { d.close(); o.done({ name: name, who: who, path: path }); }); }
    ];
    function go() { steps[++at](); }
    draw(d.querySelector('.host'), 'guide-down-1');
    d.oncancel = function (e) { e.preventDefault(); };   // Escape does not skip the way in
    d.onkeydown = function (e) { e.stopPropagation(); };   // the lab behind does not hear the keys
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    steps[0]();
  }
  root.LabIntro = { run: run };
})(this);
