/* The opening. A click anywhere, or Enter on the name, opens the menu.
   In the picture one virus is half lost in the noise of an electron microscope. The same click clears the noise, and the virus stands there
   in 3D and starts to turn. Without WebGL 2 a still picture stands in, and the menu works all the same.

   <canvas data-model data-signal data-still>   the two files that landing.py in _src/pictures/ writes, and the still picture
     model    one of the 60 identical units of the virus; it is drawn 60 times
     signal   what the microscope would record of the virus at the starting angle, without noise; the noise is made here, new in every frame
   Place, size and movement of the virus stand in site.css, under ".landing canvas". */
(function () {
  'use strict';
  var root = document.querySelector('.landing');
  if (!root) return;
  var button = root.querySelector('.name'), cv = root.querySelector('canvas');
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var openAt = 0, clickAt = 0, near = false, wake = function () {};

  function open(e) {
    if (root.classList.contains('is-open')) {
      // the second click of a double-click must not follow a link that is only just appearing
      if (e.timeStamp - clickAt < 700) e.preventDefault();
      return;
    }
    clickAt = e.timeStamp;
    root.classList.add('is-open');
    button.setAttribute('aria-expanded', 'true');
    openAt = performance.now();
    wake();
  }
  root.addEventListener('click', open);
  // with the pointer or the keyboard on the name, the noise gives way a little
  ['pointerenter', 'focus'].forEach(function (e) { button.addEventListener(e, function () { near = true; }); });
  ['pointerleave', 'blur'].forEach(function (e) { button.addEventListener(e, function () { near = false; }); });

  function still() {
    var i = new Image();
    i.className = 'still';
    i.alt = '';
    i.onerror = function () { i.remove(); };
    i.src = cv.dataset.still;
    cv.replaceWith(i);
  }
  try { if (cv) picture(); } catch (e) { still(); }

  function picture() {
    var gl = cv.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) return still();
    cv.addEventListener('webglcontextlost', still);

    // ---- the virus: pale capsid, coloured antibody fragments, lit from the upper left, fading into the ground at the back
    var virus = program(`#version 300 es
      layout(location=0) in vec3 point; layout(location=1) in vec3 normal; layout(location=2) in vec2 mark; layout(location=3) in mat3 copy;
      uniform mat3 turn; uniform vec4 place; uniform vec3 inner, outer, low, high;
      out vec3 n, colour; out float light, depth;
      void main() {
        vec3 p = point * 200.0, w = turn * (copy * p);
        float r = length(p);
        n = turn * (copy * normal); light = mark.x; depth = w.z / 165.0;
        colour = mix(mix(inner, outer, smoothstep(96.0, 136.0, r)), mix(low, high, smoothstep(122.0, 166.0, r)), mark.y);
        gl_Position = vec4(w.xy * place.zw + place.xy, -w.z / 400.0, 1.0);
      }`, `#version 300 es
      precision highp float;
      in vec3 n, colour; in float light, depth; uniform vec3 ground; out vec4 o;
      void main() {
        vec3 m = normalize(n);
        float shade = pow(clamp(light * 1.12, 0.0, 1.0), 1.2);
        float key = max(dot(m, normalize(vec3(-0.55, 0.65, 0.62))), 0.0), fill = max(dot(m, normalize(vec3(0.8, -0.15, 0.35))), 0.0);
        float rim = pow(1.0 - max(m.z, 0.0), 3.0), gloss = pow(max(dot(m, normalize(vec3(-0.35, 0.42, 0.95))), 0.0), 38.0) * 0.14;
        vec3 c = colour * shade * (0.42 + 0.92 * key + 0.2 * fill + 0.3 * rim) + gloss * shade;
        c = mix(ground, c, smoothstep(-0.8, 0.45, depth) * 0.88 + 0.12);
        o = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
      }`);

    // ---- the micrograph that lies over it, with a frayed edge that gives way
    var noise = program(`#version 300 es
      void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`, `#version 300 es
      precision highp float;
      uniform vec2 size, from, to; uniform float ratio, frame, gone; uniform vec4 place; uniform sampler2D signal; out vec4 o;
      float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float soft(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec2 px = gl_FragCoord.xy / ratio, uv = gl_FragCoord.xy / size;
        // from 0, where the noise is thick, to 1, where it has gone; soft clumps and single grains fray the edge
        float along = dot(px - from, to - from) / dot(to - from, to - from);
        float clump = soft(px / 46.0) * 0.5 + soft(px / 15.0 + 7.0) * 0.32 + soft(px / 5.0 + 3.0) * 0.18;
        float edge = (1.0 - clump) * 0.95 + (grain(floor(px / 1.6) + 11.0) - 0.5) * 0.42;
        if (along + gone > edge) discard;
        // the signal of the virus, and the grains of a low dose of electrons
        vec2 at = ((uv * 2.0 - 1.0) - place.xy) / place.zw / 420.0 + 0.5, g = px / 1.35;
        float s = at == clamp(at, 0.0, 1.0) ? texture(signal, vec2(at.x, 1.0 - at.y)).r - 0.502 : 0.0;
        float n = soft(g + frame * 17.31) + soft(g * 1.9 + frame * 9.7 + 40.0) * 0.8 + grain(floor(g * 1.35) + frame * 3.1) * 0.55 - 1.175;
        o = vec4(vec3(207.0, 207.0, 204.0) / 255.0 + s * 0.62 + n * 0.2 + (uv.x - uv.y) * 0.02, 1.0);
      }`);

    var body = gl.createVertexArray(), screen = gl.createVertexArray(), d = cv.dataset;
    var turn = about(Number(d.tilt), Number(d.yaw)), corners = 0, copies = 0, speed = 0, hint = 0, slow = 0, last = 0, drawn = -1, seen = true, waiting = 0;
    gl.useProgram(virus.p);
    ['inner', 'outer', 'low', 'high', 'ground'].forEach(function (k) { gl.uniform3fv(virus.at(k), linear(d[k])); });

    function draw(now) {
      var w = cv.clientWidth, h = cv.clientHeight, ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8e6 / (w * h || 1)));
      var W = Math.round(w * ratio), H = Math.round(h * ratio);
      if (!W || !H) return;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      var css = getComputedStyle(cv), value = function (k) { return parseFloat(css.getPropertyValue(k)); };
      var x = value('--virus-x') / 100 * w, y = h - value('--virus-y') / 100 * h, wide = Math.min(value('--virus-wide') / 100 * w, value('--virus-tall') / 100 * h);
      var place = [2 * x / w - 1, 2 * y / h - 1, wide / 165 / w, wide / 165 / h];
      gl.viewport(0, 0, W, H);
      gl.clearColor(207 / 255, 207 / 255, 204 / 255, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.useProgram(virus.p);
      gl.bindVertexArray(body);
      gl.uniformMatrix3fv(virus.at('turn'), false, turn);
      gl.uniform4fv(virus.at('place'), place);
      gl.drawElementsInstanced(gl.TRIANGLES, corners, gl.UNSIGNED_SHORT, 0, copies);

      var t = openAt ? (calm ? 1 : Math.min((now - openAt) / 1700, 1)) : 0;
      if (t === 1) return;
      var angle = value('--angle') * Math.PI / 180, reach = value('--reach') / 100 * wide / 2, dx = Math.cos(angle) * reach, dy = Math.sin(angle) * reach;
      // how far the edge has to move until the farthest corner is clear
      var far = Math.max.apply(null, [[0, 0], [w, 0], [0, h], [w, h]].map(function (c) { return -((c[0] - x + dx) * dx + (c[1] - y + dy) * dy) / (2 * reach * reach); }));
      var rest = calm ? 0 : hint * .16 + Math.sin(now / 2400) * .03; // it breathes a little
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(noise.p);
      gl.bindVertexArray(screen);
      gl.uniform2f(noise.at('size'), W, H);
      gl.uniform2f(noise.at('from'), x - dx, y - dy);
      gl.uniform2f(noise.at('to'), x + dx, y + dy);
      gl.uniform1f(noise.at('ratio'), ratio);
      gl.uniform1f(noise.at('frame'), calm ? 1 : Math.floor(now / 90) % 997);
      gl.uniform1f(noise.at('gone'), rest + t * t * (3 - 2 * t) * (1.25 + Math.max(far, 0)));
      gl.uniform4fv(noise.at('place'), place);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function step(now) {
      waiting = 0;
      var gap = (now - last) / 1000, dt = Math.min(gap, .05);
      last = now;
      hint += ((near ? 1 : 0) - hint) * Math.min(dt * 5, 1);
      if (openAt && !calm) {
        speed += (.11 * Math.min(Math.max((now - openAt - 900) / 1500, 0), 1) - speed) * Math.min(dt * 3, 1);
        turn = times(about(0, speed * dt), turn);
        slow = now - openAt > 2500 && gap > .12 ? slow + 1 : 0;
        if (slow > 12) calm = true; // too much for this computer: the virus stands still
      }
      // at rest only the grains change, eleven times a second; once the virus turns, every frame counts
      var beat = openAt ? now : Math.floor(now / 90);
      if (beat !== drawn) { drawn = beat; draw(now); }
      if (seen && !calm) waiting = requestAnimationFrame(step);
    }
    wake = function () { if (corners && !waiting) { drawn = -1; waiting = requestAnimationFrame(step); } };

    var record = new Image();
    record.src = d.signal;
    Promise.all([fetch(d.model).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), record.decode()]).then(function (files) {
      // the model: four numbers, then points, normals, marks, the 60 rotations and the triangles; landing.py writes it
      var file = files[0], head = new DataView(file), points = head.getUint32(4, true), at = 16;
      copies = head.getUint32(12, true);
      function next(Type, count) { var a = new Type(file, at, count); at += Math.ceil(a.byteLength / 4) * 4; return a; }
      function load(target, data) { gl.bindBuffer(target, gl.createBuffer()); gl.bufferData(target, data, gl.STATIC_DRAW); }
      function field(slot, size, type, whole, stride, offset) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, type, whole, stride, offset); }
      gl.bindVertexArray(body);
      load(gl.ARRAY_BUFFER, next(Int16Array, points * 3)); field(0, 3, gl.SHORT, true, 0, 0);
      load(gl.ARRAY_BUFFER, next(Int8Array, points * 3)); field(1, 3, gl.BYTE, true, 0, 0);
      load(gl.ARRAY_BUFFER, next(Uint8Array, points * 2)); field(2, 2, gl.UNSIGNED_BYTE, true, 0, 0);
      load(gl.ARRAY_BUFFER, next(Float32Array, copies * 9));
      [3, 4, 5].forEach(function (slot, i) { field(slot, 3, gl.FLOAT, false, 36, i * 12); gl.vertexAttribDivisor(slot, 1); });
      load(gl.ELEMENT_ARRAY_BUFFER, next(Uint16Array, head.getUint32(8, true)));
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, record);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      corners = head.getUint32(8, true);
      last = performance.now();
      draw(last);
      cv.classList.add('is-drawn');
      new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (seen) wake(); }).observe(cv);
      new ResizeObserver(function () { draw(performance.now()); }).observe(cv);
      cv.addEventListener('transitionend', function () { draw(performance.now()); }); // it has reached its place, also when it stands still
      wake();
    }).catch(still);

    // ---- small helpers
    function program(vertex, fragment) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(function (s) {
        var x = gl.createShader(s[0]);
        gl.shaderSource(x, s[1]);
        gl.compileShader(x);
        gl.attachShader(p, x);
      });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader');
      return { p: p, at: function (name) { return gl.getUniformLocation(p, name); } };
    }
    function linear(hex) { return [1, 3, 5].map(function (i) { return Math.pow(parseInt(hex.substr(i, 2), 16) / 255, 2.2); }); }
    function times(a, b) { // 3 by 3 matrices, column by column
      var o = [];
      for (var c = 0; c < 3; c++) for (var r = 0; r < 3; r++) o.push(a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]);
      return o;
    }
    function about(x, y) { // a turn about the upright axis by y, then about the level axis by x
      var cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y);
      return times([1, 0, 0, 0, cx, sx, 0, -sx, cx], [cy, 0, -sy, 0, 1, 0, sy, 0, cy]);
    }
  }
})();
