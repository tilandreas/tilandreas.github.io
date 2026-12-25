/* The lab in 3D, seen through the student's own eyes. It draws the floor that world.js describes, with the furniture of
   models.js, and moves the camera. It knows nothing about texts, stations or panels: app.js asks it what is ahead or under
   a tap, and does the rest, as it does for the map. Needs three.js r128 as the global THREE; without it, make() returns null. */
(function (root) {
  'use strict';
  var T, HIGH = 2.75, EYE = 1.56, WIDE = 0.27, DOOR = 2.15, SPEED = 2.9, TURN = 2.1;
  var ACCENT = { 'write-up': '#c9a274', 'mol-bio': '#2f9a9b', 'growth': '#e8954a', 'cold-room': '#51a3d1', 'gel-room': '#7a5cd6', 'em-suite': '#4fa36a', 'corridor': '#0c2f38' };
  var YAW = { up: 0, left: Math.PI / 2, down: Math.PI, right: -Math.PI / 2 };   // yaw 0 looks up on the map, to -z

  function col(c) { return new T.Color(c).convertSRGBToLinear(); }
  function near(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }
  function round(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function picture(w, h, paint, soft) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; if (soft === false) t.magFilter = T.NearestFilter; return t;
  }

  /* ---------- shapes: everything of one material in one place becomes one mesh, so the whole lab is a few dozen draws ---------- */
  function Kit(mats) {
    var bins = {}, group = new T.Group(), off = [0, 0, 0], arts = [], kit = {}, unit = {}, m4, q, e;
    m4 = new T.Matrix4(); q = new T.Quaternion(); e = new T.Euler();
    kit.group = group; kit.top = 0;
    function add(geo, x, y, z, c, o, middle) {   // y is the lower end of the shape, before it is turned
      o = o || {};
      e.set(o.rx || 0, o.ry || 0, o.rz || 0); q.setFromEuler(e);
      m4.compose(new T.Vector3(x + off[0], y + off[1] + middle, z + off[2]), q, new T.Vector3((o.s || 1) * (o.sx || 1), (o.s || 1) * (o.sy || 1), (o.s || 1) * (o.sz || 1)));
      geo.applyMatrix4(m4);
      var name = o.m || 'plain', b = bins[name] || (bins[name] = { p: [], n: [], c: [], i: [] }), base = b.p.length / 3, p = geo.attributes.position, n = geo.attributes.normal, k = col(c);
      for (var i = 0; i < p.count; i++) { b.p.push(p.getX(i), p.getY(i), p.getZ(i)); b.n.push(n.getX(i), n.getY(i), n.getZ(i)); b.c.push(k.r, k.g, k.b); if (p.getY(i) > kit.top) kit.top = p.getY(i); }
      for (i = 0; i < geo.index.count; i++) b.i.push(base + geo.index.getX(i));
      geo.dispose();
    }
    kit.at = function (x, y, z, f) { var was = off; off = [off[0] + x, off[1] + y, off[2] + z]; f(); off = was; };
    kit.box = function (w, h, d, x, y, z, c, o) {   // a box with softened edges, which catch the light
      var r = Math.min((o && o.r) || 0.01, w / 2.2, h / 2.2, d / 2.2), g, i, p, n, half = [w / 2, h / 2, d / 2];
      if (Math.min(w, h, d) < 0.03 || (o && o.m === 'glow')) g = new T.BoxGeometry(w, h, d);
      else {
        g = new T.BoxGeometry(1, 1, 1, 3, 3, 3); p = g.attributes.position.array; n = g.attributes.normal.array;
        for (i = 0; i < p.length; i += 3) {
          var v = [0, 0, 0], l = 0, a, s;
          for (a = 0; a < 3; a++) { s = p[i + a]; v[a] = Math.abs(s) > 0.4 ? (s > 0 ? 1 : -1) : 0; p[i + a] = (s > 0 ? 1 : -1) * (half[a] - r); l += v[a] * v[a]; }
          l = Math.sqrt(l); for (a = 0; a < 3; a++) { n[i + a] = v[a] / l; p[i + a] += r * v[a] / l; }
        }
      }
      add(g, x, y, z, c, o, h / 2);
    };
    kit.cyl = function (r1, r2, h, x, y, z, c, o) { add(new T.CylinderGeometry(r1, r2, h, (o && o.seg) || 28), x, y, z, c, o, h / 2); };
    kit.ball = function (r, x, y, z, c, o) { add(new T.SphereGeometry(r, 18, 12), x, y, z, c, o, 0); };
    kit.lathe = function (pts, x, y, z, c, o) { add(new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), 26), x, y, z, c, o, 0); };
    kit.tube = function (pts, r, c) { add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), 24, r, 6), 0, 0, 0, c, null, 0); };
    kit.pic = function (w, h, x, y, z, paint, o) {
      o = o || {}; var t = unit[arts.indexOf(paint)] || picture(256, Math.max(32, Math.round(256 * h / w)), paint); if (arts.indexOf(paint) < 0) { arts.push(paint); unit[arts.length - 1] = t; }
      var m = new T.Mesh(new T.PlaneGeometry(w, h), o.flat ? new T.MeshStandardMaterial({ map: t, roughness: 0.9 }) : new T.MeshBasicMaterial({ map: t }));
      if (o.flat) { m.rotation.x = -Math.PI / 2; m.position.set(x + off[0], y + off[1], z + off[2] - h / 2); } else { m.rotation.set(o.rx || 0, o.ry || 0, 0); m.position.set(x + off[0], y + off[1] + h / 2, z + off[2]); }
      group.add(m);
    };
    kit.done = function (shadows) {
      for (var name in bins) {
        var b = bins[name], g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
        var m = new T.Mesh(g, mats[name]); m.castShadow = shadows && !/glass|pane|glow/.test(name); m.receiveShadow = name !== 'glow'; if (name === 'glass') m.renderOrder = 1; if (name === 'pane') m.renderOrder = 2; group.add(m);
      }
      return group;
    };
    return kit;
  }

  function make(o) {
    T = root.THREE;
    if (!T || !root.LabModels) return null;
    var gl;
    try { gl = new T.WebGLRenderer({ canvas: o.canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    var floor = o.floor, DIRS = o.DIRS, scene = new T.Scene(), cam = new T.PerspectiveCamera(64, 1.6, 0.05, 60);
    var ratio = Math.min(root.devicePixelRatio || 1, 2);
    gl.setPixelRatio(ratio); gl.outputEncoding = T.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
    scene.background = col('#cfdde2'); cam.rotation.order = 'YXZ';
    o.canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (o.lost) o.lost(); });

    /* light: an even glow from the ceiling, which also shows as reflections, and one lamp for the shadows */
    (function () {
      var room = new T.Scene(), b = new T.Mesh(new T.BoxGeometry(10, 5, 10), new T.MeshBasicMaterial({ color: col('#eaf0f1'), side: T.BackSide })), i, p;
      room.add(b);
      for (i = -1; i <= 1; i++) { p = new T.Mesh(new T.BoxGeometry(1.2, 0.1, 8), new T.MeshBasicMaterial({ color: new T.Color(2.2, 2.2, 2.2) })); p.position.set(i * 3, 2.4, 0); room.add(p); }
      p = new T.Mesh(new T.BoxGeometry(10, 0.1, 10), new T.MeshBasicMaterial({ color: col('#93a3a8') })); p.position.y = -2.4; room.add(p);
      var g = new T.PMREMGenerator(gl); scene.environment = g.fromScene(room, 0.04).texture; g.dispose();
      scene.add(new T.HemisphereLight(0xffffff, 0xc9d2d4, 0.1));
      var l = new T.DirectionalLight(0xfff3e0, 0.32), s = l.shadow.camera, cx = floor.w / 2, cz = floor.h / 2, half = Math.max(cx, cz) + 1;
      l.position.set(cx + 5, 22, cz + 9); l.target.position.set(cx, 0, cz); scene.add(l, l.target);
      l.castShadow = true; l.shadow.mapSize.set(2048, 2048); s.left = s.bottom = -half; s.right = s.top = half; s.near = 1; s.far = 50; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02;
    })();
    var mats = {
      plain: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 }),
      metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.75 }),
      glow: new T.MeshBasicMaterial({ vertexColors: true }),
      glass: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide }),
      pane: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false })
    };

    /* ---------- the building ---------- */
    function open(x, y) { var c = floor.cell(x, y); return !!c && c.ch !== '#' && c.ch !== ' '; }
    function roomOf(x, y) { var c = floor.cell(x, y); return (c && c.room) || 'corridor'; }
    var FLOORS = { 'floor-wood': 'wood', 'floor-cold': '#cfe4ee', 'floor-lab': '#e3eaec', 'floor-corridor': '#cdd8dd', 'floor-door': '#b4c2c9' };
    var windows = [];
    function shell() {
      var S = 64, x, y, d;
      var walls = {}, kit = Kit(mats);
      function quad(bin, x0, z0, x1, z1, y0, y1, u0, u1) {   // seen from the side where (x0, z0) is on the left
        var b = walls[bin] || (walls[bin] = { p: [], n: [], u: [], i: [] }), k = b.p.length / 3, nx = -(z1 - z0), nz = x1 - x0, l = Math.hypot(nx, nz);
        b.p.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0); for (var i = 0; i < 4; i++) b.n.push(nx / l, 0, nz / l);
        b.u.push(u0, y0 / HIGH, u1, y0 / HIGH, u1, y1 / HIGH, u0, y1 / HIGH); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
      // the side of an open square that looks at a wall: left and right end as the student sees them
      var SIDE = { up: function (x, y) { return [x, y, x + 1, y]; }, down: function (x, y) { return [x + 1, y + 1, x, y + 1]; }, left: function (x, y) { return [x, y + 1, x, y]; }, right: function (x, y) { return [x + 1, y, x + 1, y + 1]; } };
      function tall(x, y) { var c = floor.cell(x, y); return c && c.obj && !c.obj.kind.tile && /shelf|rack|incub|imager|freezer|micro|dewar/.test(c.obj.kind.sprite); }
      for (y = 0; y < floor.h; y++) for (x = 0; x < floor.w; x++) {
        if (!open(x, y)) continue;
        var door = floor.cell(x, y).ch === '+';
        for (d in DIRS) {
          var a = x + DIRS[d][0], b = y + DIRS[d][1], s = SIDE[d](x, y);
          if (!open(a, b)) {
            quad(door ? 'door' : roomOf(x, y), s[0], s[1], s[2], s[3], 0, door ? DOOR : HIGH, 0, 1);
            // windows in the outer walls to the left and the right
            var out = !floor.cell(a + DIRS[d][0], b);
            if (out && !door && (d === 'left' || d === 'right') && !/cold|em/.test(roomOf(x, y)) && !tall(x, y)) windows.push({ x: d === 'left' ? x : x + 1, y: y, d: d });
          } else if (door && floor.cell(a, b).ch !== '+') quad(roomOf(a, b), s[2], s[3], s[0], s[1], DOOR, HIGH, 0, 1);   // above a door, seen from the room
        }
      }
      // only squares with a neighbour on each side get glass, so that a window never meets a corner
      windows = windows.filter(function (w, i, all) { return all.some(function (q) { return q.x === w.x && q.y === w.y - 1; }) && all.some(function (q) { return q.x === w.x && q.y === w.y + 1; }); });
      function wallArt(name) {
        return picture(32, 512, function (g, w, h) {
          function band(y0, y1, c) { g.fillStyle = c; g.fillRect(0, h * (1 - y1 / HIGH), w, h * (y1 - y0) / HIGH); }
          g.fillStyle = name === 'write-up' ? '#f3eee4' : name === 'cold-room' ? '#e6f0f4' : '#eef2f2'; g.fillRect(0, 0, w, h);
          band(0, 1.02, name === 'write-up' ? '#e6dccb' : name === 'cold-room' ? '#d3e4ec' : '#dde6e8'); band(1.02, 1.1, ACCENT[name] || '#51789d'); band(0, 0.11, '#7c8f99');
          var t = g.createLinearGradient(0, 0, 0, h); t.addColorStop(0, 'rgba(30,50,60,.24)'); t.addColorStop(0.09, 'rgba(30,50,60,.05)'); t.addColorStop(0.3, 'rgba(30,50,60,0)'); t.addColorStop(0.75, 'rgba(30,50,60,.02)'); t.addColorStop(1, 'rgba(30,50,60,.26)');
          g.fillStyle = t; g.fillRect(0, 0, w, h);
        });
      }
      for (var name in walls) {
        var q = walls[name], geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); geo.setIndex(q.i);
        var wall = new T.Mesh(geo, name === 'door' ? new T.MeshStandardMaterial({ color: col('#9db0ba'), roughness: 0.6, side: T.DoubleSide }) : new T.MeshStandardMaterial({ map: wallArt(name), roughness: 0.85, side: T.DoubleSide }));
        wall.receiveShadow = true; scene.add(wall);
      }

      /* the floor is one picture, with the shade under furniture and along the walls painted in */
      var big = picture(floor.w * S, floor.h * S, function (g, w, h) {
        var i, j;
        for (y = 0; y < floor.h; y++) for (x = 0; x < floor.w; x++) {
          var c = floor.cell(x, y); if (!open(x, y)) continue;
          var f = FLOORS[c.floor] || '#e3eaec'; g.save(); g.translate(x * S, y * S);
          if (f === 'wood') for (j = 0; j < 4; j++) { var n = (x * 7 + y * 13 + j * 5) % 5; g.fillStyle = ['#d3b28a', '#cda97f', '#d9ba94', '#c9a478', '#d2ae84'][n]; g.fillRect(0, j * S / 4, S, S / 4); g.fillStyle = 'rgba(90,60,30,.3)'; g.fillRect(0, j * S / 4, S, 1); if ((x + j * 2 + y) % 3 === 0) g.fillRect(n * 9, j * S / 4, 1, S / 4); }
          else { g.fillStyle = f; g.fillRect(0, 0, S, S); for (i = 0; i < 40; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(60,85,100,.1)'; g.fillRect((i * 37 + x * 11) % S, (i * 23 + y * 17) % S, 2, 2); } g.fillStyle = 'rgba(70,100,115,.22)'; g.fillRect(0, 0, S, 1.5); g.fillRect(0, 0, 1.5, S); }
          g.restore();
        }
        if (floor.coatDoor) { g.fillStyle = '#e3b341'; g.fillRect(floor.coatDoor[0] * S, (floor.coatDoor[1] + 0.86) * S, S, S * 0.1); }
        windows.forEach(function (v) { var s = v.d === 'left' ? 1 : -1, t = g.createLinearGradient(v.x * S, 0, (v.x + s * 2.6) * S, 0); t.addColorStop(0, 'rgba(255,240,200,.5)'); t.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = t; g.beginPath(); g.moveTo(v.x * S, v.y * S + 4); g.lineTo((v.x + s * 2.6) * S, (v.y + 0.9) * S); g.lineTo((v.x + s * 2.6) * S, (v.y + 1.8) * S); g.lineTo(v.x * S, (v.y + 0.95) * S); g.fill(); });
        for (y = 0; y < floor.h; y++) for (x = 0; x < floor.w; x++) if (open(x, y)) for (d in DIRS) if (!open(x + DIRS[d][0], y + DIRS[d][1])) {
          var X = x * S, Y = y * S, D = S * 0.55, t = d === 'up' ? g.createLinearGradient(0, Y, 0, Y + D) : d === 'down' ? g.createLinearGradient(0, Y + S, 0, Y + S - D) : d === 'left' ? g.createLinearGradient(X, 0, X + D, 0) : g.createLinearGradient(X + S, 0, X + S - D, 0);
          t.addColorStop(0, 'rgba(25,45,60,.32)'); t.addColorStop(1, 'rgba(25,45,60,0)'); g.fillStyle = t; g.fillRect(X, Y, S, S);
        }
        g.shadowColor = 'rgba(25,45,60,.55)'; g.shadowBlur = S * 0.3; g.fillStyle = 'rgba(25,45,60,.4)';
        floor.objects.forEach(function (q) { if (!q.kind.tile && q.kind.role !== 'guide') g.fillRect((q.x + 0.12) * S, (q.y + 0.18) * S, (q.w - 0.24) * S, (q.h - 0.36) * S); });
      });
      function sheet(y, up, mat) { var m = new T.Mesh(new T.PlaneGeometry(floor.w, floor.h), mat); m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; m.position.set(floor.w / 2, y, floor.h / 2); scene.add(m); return m; }
      sheet(0, true, new T.MeshStandardMaterial({ map: big, color: 0xe2e2e2, roughness: 0.42 })).receiveShadow = true;
      var tile = picture(128, 128, function (g) { g.fillStyle = '#f2f5f5'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#c9d3d7'; g.fillRect(0, 0, 128, 3); g.fillRect(0, 0, 3, 128); }); tile.wrapS = tile.wrapT = T.RepeatWrapping; tile.repeat.set(floor.w, floor.h);
      sheet(HIGH, false, new T.MeshBasicMaterial({ map: tile, color: col('#dfe7e9') }));
      for (y = 0; y < floor.h; y++) for (x = 0; x < floor.w; x++) {
        if (!open(x, y)) continue;
        if (floor.cell(x, y).ch === '+') { kit.box(1, 0.02, 1, x + 0.5, DOOR, y + 0.5, '#e9eff0'); continue; }
        if (x % 3 === 1 && y % 3 === 1 && open(x + 1, y)) kit.box(1.9, 0.02, 0.55, x + 1, HIGH - 0.02, y + 0.5, '#ffffff', { m: 'glow' });
      }

      /* doors: a frame, and a sign with the name of the room behind it, on both sides */
      for (y = 0; y < floor.h; y++) for (x = 0; x < floor.w; x++) {
        if (floor.cell(x, y).ch !== '+') continue;
        [-1, 1].forEach(function (s) {
          if (floor.cell(x, y + s).ch === '+' || (floor.cell(x - 1, y).ch === '+')) return;
          var w = floor.cell(x + 1, y).ch === '+' ? 2 : 1, z = s < 0 ? y : y + 1, far = y; while (floor.cell(x, far).ch === '+') far -= s;
          [0, w].forEach(function (i) { kit.box(0.09, DOOR + 0.08, 0.09, x + i, 0, z, '#30586a'); }); kit.box(w + 0.09, 0.1, 0.09, x + w / 2, DOOR, z, '#30586a');
          sign(floor.roomName(x, far), ACCENT[roomOf(x, far)] || '#51789d', x + w / 2, z + s * 0.035, s);
        });
      }
      function sign(words, colour, x, z, s) {
        var m = new T.Mesh(new T.PlaneGeometry(1.5, 0.3), new T.MeshBasicMaterial({ map: picture(640, 128, function (g, w, h) { g.fillStyle = '#0c2f38'; g.fillRect(0, 0, w, h); g.fillStyle = colour; g.fillRect(0, 0, 18, h); g.fillStyle = '#ffffff'; g.font = '500 60px Outfit, system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(words, w / 2 + 9, h / 2 + 4, w - 60); }) }));
        m.position.set(x, 2.46, z); if (s < 0) m.rotation.y = Math.PI; scene.add(m);
      }

      /* the view from the windows */
      if (windows.length) {
        var view = picture(256, 256, function (g, w, h) {
          var t = g.createLinearGradient(0, 0, 0, h); t.addColorStop(0, '#8cc4e6'); t.addColorStop(0.62, '#e6f3f6'); g.fillStyle = t; g.fillRect(0, 0, w, h);
          ['#a9c4b4', '#7fae8e', '#5d9470'].forEach(function (c, k) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (var i = 0; i <= 32; i++) g.lineTo(i * 8, h * (0.62 + k * 0.1) - Math.sin(i / 32 * Math.PI * 2 * (k + 1) + k) * 10 - (k === 2 ? Math.abs(Math.sin(i * Math.PI / 4)) * 14 : 0)); g.lineTo(w, h); g.fill(); });
          g.fillStyle = 'rgba(255,255,255,.75)'; [[60, 60, 26], [84, 54, 32], [112, 62, 24], [190, 92, 18], [208, 88, 22]].forEach(function (c) { g.beginPath(); g.ellipse(c[0], c[1], c[2], c[2] * 0.45, 0, 0, 7); g.fill(); });
        });
        windows.forEach(function (v) {
          var s = v.d === 'left' ? 1 : -1, m = new T.Mesh(new T.PlaneGeometry(1, 1.1), new T.MeshBasicMaterial({ map: view })); m.position.set(v.x + s * 0.02, 1.72, v.y + 0.5); m.rotation.y = s * Math.PI / 2; scene.add(m);
          kit.box(0.07, 0.06, 1, v.x + s * 0.03, 1.14, v.y + 0.5, '#f7fafa'); kit.box(0.05, 0.05, 1, v.x + s * 0.02, 2.25, v.y + 0.5, '#f7fafa'); [0, 1].forEach(function (e) { kit.box(0.05, 1.12, 0.05, v.x + s * 0.02, 1.15, v.y + e, '#f7fafa'); });
        });
      }
      /* pictures on the long corridor wall: a helix, a density map, a gel */
      var PICS = [
        function (g, w, h) { g.fillStyle = '#0c2f38'; g.fillRect(0, 0, w, h); for (var i = 0; i < 40; i++) { var t = i / 40, a = t * 12, x1 = w / 2 + Math.sin(a) * w * 0.27, x2 = w / 2 - Math.sin(a) * w * 0.27, y = h * (0.08 + t * 0.84); g.strokeStyle = 'rgba(143,214,216,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke(); g.fillStyle = '#e3b341'; g.beginPath(); g.arc(x1, y, 7 + Math.cos(a) * 3, 0, 7); g.fill(); g.fillStyle = '#8fd6d8'; g.beginPath(); g.arc(x2, y, 7 - Math.cos(a) * 3, 0, 7); g.fill(); } },
        function (g, w, h) { g.fillStyle = '#eef3f1'; g.fillRect(0, 0, w, h); for (var k = 9; k > 0; k--) { g.beginPath(); for (var i = 0; i <= 90; i++) { var a = i / 90 * Math.PI * 2, r = w * 0.042 * k * (1 + 0.13 * Math.sin(a * 6) + 0.05 * Math.sin(a * 3 + k)); g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fillStyle = ['#0c2f38', '#0b5a6e', '#2f9a9b', '#8fd6d8'][k % 4]; g.fill(); } },
        function (g, w, h) { g.fillStyle = '#f6efe1'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; ['#7a5cd6', '#e8954a', '#2f9a9b'].forEach(function (c, k) { g.strokeStyle = c; g.lineWidth = 22; g.beginPath(); for (var i = 0; i <= 60; i++) { var t = i / 60; g.lineTo(w * (0.2 + 0.6 * t), h * (0.25 + k * 0.25) + Math.sin(t * 16 + k) * h * 0.075); } g.stroke(); }); }
      ], at = 0;
      for (y = 1; y < floor.h; y++) for (x = 1; x < floor.w - 1; x++) {
        if (roomOf(x, y) !== 'corridor' || floor.cell(x, y).ch !== ',' || open(x, y - 1) || x % 4 !== 3 || open(x - 1, y - 1) || open(x + 1, y - 1)) continue;
        var pic = new T.Mesh(new T.PlaneGeometry(0.72, 0.96), new T.MeshStandardMaterial({ map: picture(240, 320, PICS[at++ % 3]), roughness: 0.6 })); pic.position.set(x + 0.5, 1.72, y + 0.035); scene.add(pic); kit.box(0.78, 1.02, 0.03, x + 0.5, 1.21, y + 0.012, '#30444f');
      }
      scene.add(kit.done(false));
    }

    /* ---------- the furniture, the guide, the diamonds ---------- */
    var things = [], marks = [], guide = null, coat = null;
    function sprite(name) {   // a picture from the map, standing up: for furniture that has no model yet
      var rows = o.data.sprites[name], w = rows[0].length, h = rows.length;
      return { t: picture(w, h, function (g) { rows.forEach(function (r, y) { for (var x = 0; x < w; x++) if (r[x] !== '.') { g.fillStyle = o.data.palette[r[x]]; g.fillRect(x, y, 1, 1); } }); }, false), w: w / 16, h: h / 16 };
    }
    function furnish() {
      var M = root.LabModels, rooms = {}, gold = new T.MeshStandardMaterial({ color: col('#f0b93a'), emissive: col('#b9791a'), roughness: 0.25, metalness: 0.2, flatShading: true });
      floor.objects.forEach(function (q) {
        var kit = rooms[q.room] || (rooms[q.room] = Kit(mats)), cx = q.x + q.w / 2, cz = q.y + q.h / 2, high = 1, f = M.models[q.kind.sprite];
        if (q.kind.role === 'guide') { guide = robot(); guide.g.position.set(cx, 0, cz); scene.add(guide.g); high = 1.45; }
        else if (q.kind.tile) {
          q.cells.forEach(function (c) { pane(kit, q, c); }); high = HIGH;
        } else if (f) {
          kit.top = 0; kit.at(cx, 0, cz, function () { f(kit, q.w, q.h); }); high = kit.top;
          if (q.kind.role === 'coat') { var c = Kit(mats); c.at(cx, 0, cz, function () { M.coat(c); }); coat = c.done(true); scene.add(coat); }
        } else if (o.data.sprites[q.kind.sprite]) {
          var s = sprite(q.kind.sprite), m = new T.Sprite(new T.SpriteMaterial({ map: s.t, alphaTest: 0.5 })); m.scale.set(s.w, s.h, 1); m.position.set(cx, s.h / 2, cz); scene.add(m); high = s.h;
        }
        things.push({ o: q, high: high, x: cx, z: cz });
        if (q.kind.station) { var d = new T.Mesh(new T.OctahedronGeometry(0.11), gold); d.scale.y = 1.35; d.position.set(cx, Math.min(HIGH - 0.35, high + 0.38), cz + 0.05); d.userData.y = d.position.y; scene.add(d); marks.push(d); }
      });
      for (var r in rooms) scene.add(rooms[r].done(true));
    }
    function pane(kit, q, c) {   // glass from floor to ceiling, along the line of its squares
      function same(x, y) { return q.cells.some(function (k) { return k[0] === x && k[1] === y; }); }
      var x = c[0], y = c[1], lr = same(x - 1, y) || same(x + 1, y), ud = same(x, y - 1) || same(x, y + 1);
      if (lr || !ud) { var l = same(x - 1, y) || !ud ? 0 : 0.46, r = same(x + 1, y) || !open(x + 1, y) || !ud ? 1 : 0.54; paneX(kit, x + l, x + r, y + 0.5); }
      if (ud) { var t = same(x, y - 1) || !open(x, y - 1) ? 0 : 0.46, u = same(x, y + 1) ? 1 : 0.54; paneZ(kit, x + 0.5, y + t, y + u); }
      kit.box(0.08, HIGH, 0.08, x + 0.5, 0, y + 0.5, '#51789d');
    }
    function paneX(kit, a, b, z) { var m = (a + b) / 2, w = b - a; kit.box(w, 0.5, 0.07, m, 0, z, '#c6d2d8'); kit.box(w, HIGH - 0.6, 0.02, m, 0.5, z, '#bfe4ea', { m: 'pane' }); kit.box(w, 0.1, 0.07, m, HIGH - 0.1, z, '#51789d'); }
    function paneZ(kit, x, a, b) { var m = (a + b) / 2, w = b - a; kit.box(0.07, 0.5, w, x, 0, m, '#c6d2d8'); kit.box(0.02, HIGH - 0.6, w, x, 0.5, m, '#bfe4ea', { m: 'pane' }); kit.box(0.07, 0.1, w, x, HIGH - 0.1, m, '#51789d'); }
    function robot() {
      var k = Kit(mats), C = root.LabModels.colours, faces = [0, 1].map(function (smile) {
        return picture(256, 160, function (g, w, h) { g.fillStyle = '#16303c'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#7bf3f1'; g.lineWidth = 12; g.lineCap = 'round'; [0.3, 0.7].forEach(function (x) { g.beginPath(); if (smile) { g.arc(w * x, h * 0.46, 20, Math.PI, 0); g.stroke(); } else { g.ellipse(w * x, h * 0.4, 14, 20, 0, 0, 7); g.fill(); } }); g.lineWidth = 8; g.beginPath(); g.arc(w / 2, h * (smile ? 0.6 : 0.66), smile ? 24 : 14, 0.2, Math.PI - 0.2); g.stroke(); });
      });
      k.lathe([[0, 0.3], [0.16, 0.32], [0.27, 0.45], [0.29, 0.62], [0.2, 0.8], [0, 0.82]], 0, 0, 0, C.white); k.cyl(0.293, 0.293, 0.035, 0, 0.56, 0, C.teal); k.cyl(0.2, 0.12, 0.09, 0, 0.2, 0, C.dark); k.cyl(0.13, 0.09, 0.02, 0, 0.17, 0, '#7bf3f1', { m: 'glow' });
      k.box(0.58, 0.4, 0.42, 0, 0.86, 0, C.white, { r: 0.12 }); k.box(0.47, 0.28, 0.05, 0, 0.92, 0.19, C.ink, { r: 0.022 }); k.cyl(0.012, 0.012, 0.14, 0, 1.25, 0, C.steel); k.ball(0.04, 0, 1.41, 0, C.gold);
      [-1, 1].forEach(function (s) { k.cyl(0.07, 0.07, 0.06, s * 0.31, 1.03, 0, C.teal, { rz: Math.PI / 2 }); k.cyl(0.04, 0.05, 0.26, s * 0.33, 0.45, 0.04, C.shade, { rz: s * 0.35 }); k.ball(0.06, s * 0.38, 0.43, 0.06, C.teal); });
      var g = k.done(false), f = new T.Mesh(new T.PlaneGeometry(0.42, 0.24), new T.MeshBasicMaterial({ map: faces[0] })); f.position.set(0, 1.06, 0.246); g.add(f);
      var all = new T.Group(); all.add(g);
      var sh = new T.Mesh(new T.CircleGeometry(0.34, 24), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: picture(64, 64, function (c) { var t = c.createRadialGradient(32, 32, 0, 32, 32, 32); t.addColorStop(0, 'rgba(20,40,50,.5)'); t.addColorStop(1, 'rgba(20,40,50,0)'); c.fillStyle = t; c.fillRect(0, 0, 64, 64); }) })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.006; all.add(sh);
      return { g: all, body: g, face: f, faces: faces };
    }

    /* ---------- where the student is, and how the student moves ---------- */
    var me = { x: 0, z: 0, yaw: 0, pitch: -0.05 }, held = [], walk = null, look = null, steps = 0, pace = 1, owed = { go: 0, turn: 0 }, pulse = 0, again = 0;
    function solid(x, z) { return !floor.walkable(Math.floor(x), Math.floor(z)); }
    function fits(x, z) { return !solid(x - WIDE, z - WIDE) && !solid(x + WIDE, z - WIDE) && !solid(x - WIDE, z + WIDE) && !solid(x + WIDE, z + WIDE); }
    function refused(x, z) { return floor.coatDoor && !o.coat() && Math.floor(x) === floor.coatDoor[0] && Math.floor(z) === floor.coatDoor[1]; }
    function move(dx, dz) {   // along each axis by itself, so that the student slides along a wall
      var was = [me.x, me.z], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1));
      for (var i = 0; i < n; i++) {
        if (refused(me.x + dx / n, me.z + dz / n)) { rest(); o.blocked(); break; }
        if (fits(me.x + dx / n, me.z)) me.x += dx / n;
        if (fits(me.x, me.z + dz / n)) me.z += dz / n;
      }
      return Math.hypot(me.x - was[0], me.z - was[1]);
    }
    function rest() { held = []; walk = null; owed.go = owed.turn = 0; look = null; }
    function clear(a, b) {   // can the student walk straight from a to b?
      var l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.1);
      for (var i = 0; i <= n; i++) { var x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; if (!fits(x, z)) return false; }
      return true;
    }
    function follow(path, then) {   // path is a list of directions, as floor.path() gives it
      var x = Math.floor(me.x), y = Math.floor(me.z), all = [[me.x, me.z]], out = [], i = 0, j;
      if (path.length) all.push([x + 0.5, y + 0.5]);
      path.forEach(function (d) { x += DIRS[d][0]; y += DIRS[d][1]; all.push([x + 0.5, y + 0.5]); });
      while (i < all.length - 1) { for (j = all.length - 1; j > i + 1 && !clear(all[i], all[j]); j--); out.push(all[j]); i = j; }
      rest(); walk = { to: out, then: then || null, all: all };
      if (o.calm()) { all.some(function (p) { if (refused(p[0], p[1])) return walk = null, o.blocked(), true; me.x = p[0]; me.z = p[1]; return false; }); o.moved(); if (walk) arrive(); }
      wake();
    }
    function arrive() { var f = walk && walk.then; walk = null; if (f) f(); }
    function aim(q) {   // yaw and pitch towards the middle of a thing
      var t = things.filter(function (k) { return k.o === q; })[0]; if (!t) return null;
      var tx = Math.max(q.x + Math.min(0.5, q.w / 2), Math.min(q.x + q.w - Math.min(0.5, q.w / 2), me.x)), tz = Math.max(q.y + Math.min(0.5, q.h / 2), Math.min(q.y + q.h - Math.min(0.5, q.h / 2), me.z));
      tx = (tx + t.x) / 2; tz = (tz + t.z) / 2;
      // stand back a little within the same square, to have more of the thing in view
      var nx = me.x - Math.max(q.x, Math.min(q.x + q.w, me.x)), nz = me.z - Math.max(q.y, Math.min(q.y + q.h, me.z)), l = Math.hypot(nx, nz), bx = me.x, bz = me.z;
      if (l && l < 0.88) { nx = me.x + nx / l * (0.88 - l); nz = me.z + nz / l * (0.88 - l); if (fits(nx, nz) && Math.floor(nx) === Math.floor(me.x) && Math.floor(nz) === Math.floor(me.z)) { bx = nx; bz = nz; } }
      return { x: bx, z: bz, yaw: Math.atan2(-(tx - me.x), -(tz - me.z)), pitch: Math.atan2(Math.min(1.35, t.high * 0.8) - EYE, Math.max(0.8, Math.hypot(tx - me.x, tz - me.z))) * 0.8 };
    }
    function face(q, then) { look = aim(q); if (!look) return then && then(); if (o.calm()) { me.x = look.x; me.z = look.z; me.yaw = look.yaw; me.pitch = look.pitch; look = null; o.moved(); wake(); return then && then(); } look.then = then; look.t = 0; wake(); }
    function step(dt) {
      var calm = o.calm(), go = 0, side = 0, turn = 0, moved = 0;
      if (walk) {
        var to = walk.to[0];
        if (!to) arrive();
        else {
          var dx = to[0] - me.x, dz = to[1] - me.z, l = Math.hypot(dx, dz), want = Math.atan2(-dx, -dz), off = round(want - me.yaw), left = l;
          for (var i = 1; i < walk.to.length; i++) left += Math.hypot(walk.to[i][0] - walk.to[i - 1][0], walk.to[i][1] - walk.to[i - 1][1]);
          if (l > 0.15) me.yaw = round(me.yaw + off * (1 - Math.exp(-7 * dt)));
          var v = Math.min(SPEED + left * 0.12, 5) * Math.max(0.12, 1 - Math.abs(off) * 0.75) * Math.min(1, 0.25 + left), s = Math.min(l, v * dt * pace);
          if (refused(me.x + dx / (l || 1) * s, me.z + dz / (l || 1) * s)) { rest(); o.blocked(); }
          else { if (l) { me.x += dx / l * s; me.z += dz / l * s; } moved = s; me.pitch = near(me.pitch, -0.07, 3, dt); if (l - s < 0.02) { walk.to.shift(); if (!walk.to.length) arrive(); } }
        }
      } else if (calm && held.length) {   // one step at a time, for as long as the key is down
        if ((again -= dt) <= 0) { again = 0.35; held.forEach(nudge); }
      } else if (held.length) {
        held.forEach(function (h) { if (h === 'up') go += 1; if (h === 'down') go -= 0.75; if (h === 'left') turn += 1; if (h === 'right') turn -= 1; if (h === 'sidel') side -= 0.8; if (h === 'sider') side += 0.8; });
      }
      if (owed.go) { var g = calm ? owed.go : Math.sign(owed.go) * Math.min(Math.abs(owed.go), SPEED * dt); owed.go -= g; moved += move(-Math.sin(me.yaw) * g, -Math.cos(me.yaw) * g); }
      if (owed.turn) { var r = calm ? owed.turn : Math.sign(owed.turn) * Math.min(Math.abs(owed.turn), TURN * 1.4 * dt); owed.turn -= r; me.yaw = round(me.yaw + r); }
      if (go || side || turn) {
        look = null; pulse = Math.min(1, pulse + dt * 6);
        me.yaw = round(me.yaw + turn * TURN * pulse * dt); var n = Math.hypot(go, side) > 1 ? Math.hypot(go, side) : 1; go *= SPEED * dt / n; side *= SPEED * dt / n;
        moved += move(-Math.sin(me.yaw) * go + Math.cos(me.yaw) * side, -Math.cos(me.yaw) * go - Math.sin(me.yaw) * side);
        if (go) me.pitch = near(me.pitch, -0.06, 1.5, dt);
      } else pulse = 0.35;
      if (look) {
        look.t += dt; me.yaw = round(me.yaw + round(look.yaw - me.yaw) * (1 - Math.exp(-9 * dt))); me.pitch = near(me.pitch, look.pitch, 9, dt); me.x = near(me.x, look.x, 6, dt); me.z = near(me.z, look.z, 6, dt);
        if (look && look.then && (Math.abs(round(look.yaw - me.yaw)) < 0.25 || look.t > 0.6)) { var f = look.then; look.then = null; f(); }
        if (look && look.t > 1.2) look = null;
      }
      steps += moved;
      if (moved || turn || side) o.moved();
      return moved > 0 || !!(go || side || turn || held.length || walk || look || owed.go || owed.turn);
    }
    function hold(list) {
      var more = list.filter(function (d) { return held.indexOf(d) < 0; }); held = list.slice(); if (more.length) { walk = null; look = null; }
      if (o.calm() && more.length) { again = 0.35; more.forEach(nudge); } wake();
    }
    function nudge(d) { look = null; if (d === 'up') owed.go = 1; else if (d === 'down') owed.go = -1; else if (d === 'left') owed.turn = Math.PI / 6; else if (d === 'right') owed.turn = -Math.PI / 6; else move((d === 'sider' ? 1 : -1) * Math.cos(me.yaw), (d === 'sider' ? -1 : 1) * Math.sin(me.yaw)); wake(); }
    function turnBy(dx, dy) { look = null; me.yaw = round(me.yaw + dx); me.pitch = Math.max(-1.1, Math.min(0.8, me.pitch + dy)); o.moved(); wake(); }
    function place(x, y, dir) { rest(); me.x = x + 0.5; me.z = y + 0.5; me.yaw = YAW[dir] || 0; me.pitch = -0.05; wake(); }
    function direction() { var a = round(me.yaw), b = 'up', c = 9; for (var d in YAW) if (Math.abs(round(a - YAW[d])) < c) { c = Math.abs(round(a - YAW[d])); b = d; } return b; }

    /* ---------- what is ahead, and what is under a tap ---------- */
    function ahead() {
      var best = null, score = 9;
      things.forEach(function (t) {
        if (!floor.talks(t.o)) return;
        var q = t.o, l = 9, a = 9;
        q.cells.forEach(function (c) { var nx = Math.max(c[0], Math.min(c[0] + 1, me.x)), nz = Math.max(c[1], Math.min(c[1] + 1, me.z)), d = Math.hypot(nx - me.x, nz - me.z); if (d > 1.3) return; l = Math.min(l, d); a = Math.min(a, Math.abs(round(Math.atan2(-(c[0] + 0.5 - me.x), -(c[1] + 0.5 - me.z)) - me.yaw))); });
        if (l < 1.3 && a < 0.8 && a + l * 0.6 < score) { score = a + l * 0.6; best = q; }
      });
      return best;
    }
    function pick(px, py) {   // follow the line of sight until it meets something; px and py run from 0 to 1 over the picture
      cam.updateMatrixWorld();
      var p = new T.Vector3(px * 2 - 1, 1 - py * 2, 0.5).unproject(cam), d = p.sub(cam.position).normalize(), c = cam.position, last = null;
      for (var i = 1; i < 1600; i++) {
        var l = i * 0.025, x = c.x + d.x * l, y = c.y + d.y * l, z = c.z + d.z * l, cell = floor.cell(Math.floor(x), Math.floor(z));
        if (!cell || cell.ch === '#' || cell.ch === ' ') return last;
        if (y <= 0) return { x: Math.floor(x), y: Math.floor(z), o: null };
        if (y >= HIGH || (cell.ch === '+' && y > DOOR)) return last;
        if (cell.obj) { var t = things.filter(function (k) { return k.o === cell.obj; })[0]; if (t && y < t.high) return { x: Math.floor(x), y: Math.floor(z), o: cell.obj }; }
        else last = { x: Math.floor(x), y: Math.floor(z), o: null };   // a tap on a wall walks up to it
      }
      return last;
    }

    /* ---------- the small map ---------- */
    var mini = o.mini && o.mini.getContext('2d'), ground = null;
    function chart() {
      if (!mini) return;
      var S = 6, w = floor.w * S, h = floor.h * S;
      if (!ground) {
        o.mini.width = w; o.mini.height = h; ground = document.createElement('canvas'); ground.width = w; ground.height = h; var g = ground.getContext('2d');
        for (var y = 0; y < floor.h; y++) for (var x = 0; x < floor.w; x++) if (open(x, y)) { var c = floor.cell(x, y); g.fillStyle = c.obj && c.obj.kind.role !== 'guide' ? '#8ea3ad' : c.room === 'corridor' || c.ch === '+' ? '#c3d0d6' : '#f1f5f6'; g.fillRect(x * S, y * S, S, S); }
        floor.objects.forEach(function (q) { if (!q.kind.station) return; g.fillStyle = '#e3a51f'; g.beginPath(); var a = (q.x + q.w / 2) * S, b = (q.y + 0.5) * S; g.moveTo(a, b - 7); g.lineTo(a + 7, b); g.lineTo(a, b + 7); g.lineTo(a - 7, b); g.fill(); });
      }
      mini.clearRect(0, 0, w, h); mini.drawImage(ground, 0, 0);
      mini.save(); mini.translate(me.x * S, me.z * S); mini.rotate(-me.yaw); mini.fillStyle = 'rgba(11,90,110,.25)'; mini.beginPath(); mini.moveTo(0, 0); mini.arc(0, 0, 26, -Math.PI / 2 - 0.65, -Math.PI / 2 + 0.65); mini.fill(); mini.fillStyle = '#d9402f'; mini.beginPath(); mini.moveTo(0, -10); mini.lineTo(7, 7); mini.lineTo(0, 3); mini.lineTo(-7, 7); mini.fill(); mini.restore();
    }

    /* ---------- the picture: every frame while something moves, now and then for the diamonds, not at all when out of sight ---------- */
    var on = false, asked = 0, last = 0, drawn = 0, dirty = true, slow = 0, frames = 0, inView = true;
    if (root.IntersectionObserver) new IntersectionObserver(function (e) { inView = e[e.length - 1].isIntersecting; if (inView) wake(); }).observe(o.canvas);
    function wake() { dirty = true; if (on && !asked) { last = performance.now(); asked = requestAnimationFrame(frame); } }
    function render(now) {
      var calm = o.calm();
      cam.position.set(me.x, EYE + (calm ? 0 : Math.sin(steps * 4.6) * 0.018), me.z); cam.rotation.set(me.pitch, me.yaw, 0);
      if (coat) coat.visible = !o.coat();
      marks.forEach(function (m, i) { m.rotation.y = calm ? 0.5 : now / 900 + i; m.position.y = m.userData.y + (calm ? 0 : Math.sin(now / 600 + i) * 0.035); });
      if (guide) { guide.g.rotation.y = Math.atan2(me.x - guide.g.position.x, me.z - guide.g.position.z); guide.body.position.y = calm ? 0 : Math.sin(now / 700) * 0.025; guide.face.material.map = guide.faces[o.guide.smile ? 1 : 0]; }
      gl.render(scene, cam); chart(); drawn = now; dirty = false;
    }
    function frame(now) {
      asked = 0; if (!on || !inView) return;
      var dt = Math.min((now - last) / 1000, 0.1), took = now - last; last = now;
      var active = step(dt), calm = o.calm();
      if (active || dirty || now - drawn > 45) render(now);
      if (active && took < 400) {   // a slow phone gets fewer pixels, not fewer frames
        slow += took; if (++frames === 40) { if (slow / frames > 34 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.75); gl.setPixelRatio(ratio); dirty = true; } slow = frames = 0; }
      }
      if (on && !asked && (active || dirty || !calm)) asked = requestAnimationFrame(frame);
    }
    function size(w, h) { gl.setSize(w, h); cam.aspect = w / h; cam.fov = w / h > 1.5 ? 60 : 66; cam.updateProjectionMatrix(); wake(); }

    shell(); furnish();
    scene.traverse(function (m) { if (m.material && m.material.isMeshStandardMaterial) m.material.envMapIntensity = 0.58; });
    gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;   // nothing that casts a shadow moves
    return {
      me: me, size: size, place: place, hold: hold, nudge: nudge, turnBy: turnBy, walk: follow, face: face, ahead: ahead, pick: pick, direction: direction, stop: rest, wake: wake,
      at: function () { return [Math.floor(me.x), Math.floor(me.z)]; },
      busy: function () { return !!(walk || look || held.length || owed.go || owed.turn); },
      show: function (yes) { on = yes; if (yes) wake(); },
      where: function (q) { cam.updateMatrixWorld(); var t = things.filter(function (k) { return k.o === q; })[0], v = new T.Vector3(t.x, t.high * 0.6, t.z).project(cam); return v.z < 1 ? [(v.x + 1) / 2, (1 - v.y) / 2] : null; },   // for the tests
      pace: function (n) { pace = n; },   // so that the tests need not wait for every walk
      push: function (l) { move(-Math.sin(me.yaw) * l, -Math.cos(me.yaw) * l); },
      info: function () { return gl.info.render; }
    };
  }
  root.LabPov = { make: make, can: function () { return !!(root.THREE && root.LabModels); } };
})(this);
