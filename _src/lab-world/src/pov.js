/* The lab in 3D, seen from behind the student, who is in the picture (third person). It draws the floor that world.js describes, with the furniture of
   models.js, and moves the student and the camera that follows. It knows nothing about texts, stations or panels: app.js asks it what is ahead or under
   a tap, and does the rest, as it does for the map. At a station's bench the camera stands in front of the bench, and what
   the student works on there (plasmid3d.js, flask3d.js) hovers above it. Needs three.js r128 as the global THREE; without it, make()
   returns null. */
(function (root) {
  'use strict';
  var T, HIGH = 2.75, EYE = 1.56, FAR = 1.9, WIDE = 0.27, DOOR = 2.15, SPEED = 2.9, TURN = 2.1;
  var PIXELS = 3.6e6, REST = 30000, READING = 5000;   // the most pixels to draw; how long things go on swaying when nobody touches the picture, and beside a text
  var ACCENT = { 'write-up': '#c9a274', 'mol-bio': '#2f9a9b', 'growth': '#e8954a', 'cold-room': '#51a3d1', 'gel-room': '#7a5cd6', 'em-suite': '#4fa36a', 'corridor': '#0c2f38' };
  var LETTERS = "600 60px Archivo, system-ui, sans-serif";   // on the signs over the doors: the font of the site
  var YAW = { up: 0, left: Math.PI / 2, down: Math.PI, right: -Math.PI / 2 };   // yaw 0 looks up on the map, to -z

  function col(c) { return new T.Color(c).convertSRGBToLinear(); }
  function near(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }
  function ease(t) { return t * t * (3 - 2 * t); }
  function round(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function picture(w, h, paint, soft) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; if (soft === false) t.magFilter = T.NearestFilter; return t;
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
      if (kit.relief) kit.relief.add(p, geo.index);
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
    kit.tube = function (pts, r, c, sides) { add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); })), 24, r, sides || 6), 0, 0, 0, c, null, 0); };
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

  /* How high a thing is at each place on its squares, twelve places to a side. A tap that goes past the machines on a bench belongs
     to what one sees behind it, and not to the bench. */
  function Relief(q) {
    var G = 12, w = q.w * G, h = q.h * G, top = new Float32Array(w * h);
    return {
      add: function (p, index) {   // the triangles of one shape. A place under one is as high as its highest corner, and so are the places next to it: a finger is not a needle
        for (var i = 0; i < index.count; i += 3) {
          var a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2), y = Math.max(p.getY(a), p.getY(b), p.getY(c));
          var x0 = Math.floor((Math.min(p.getX(a), p.getX(b), p.getX(c)) - q.x) * G) - 1, x1 = Math.floor((Math.max(p.getX(a), p.getX(b), p.getX(c)) - q.x) * G) + 1;
          var z0 = Math.floor((Math.min(p.getZ(a), p.getZ(b), p.getZ(c)) - q.y) * G) - 1, z1 = Math.floor((Math.max(p.getZ(a), p.getZ(b), p.getZ(c)) - q.y) * G) + 1;
          for (var z = Math.max(0, z0); z <= z1 && z < h; z++) for (var x = Math.max(0, x0); x <= x1 && x < w; x++) if (top[z * w + x] < y) top[z * w + x] = y;
        }
      },
      at: function (x, z) { x = Math.floor((x - q.x) * G); z = Math.floor((z - q.y) * G); return x < 0 || z < 0 || x >= w || z >= h ? 0 : top[z * w + x]; }
    };
  }

  function make(o) {
    T = root.THREE;
    if (!T || !root.LabModels) return null;
    var gl;
    try { gl = new T.WebGLRenderer({ canvas: o.canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    var floor = o.floor, DIRS = o.DIRS, scene = new T.Scene(), cam = new T.PerspectiveCamera(64, 1.6, 0.05, 60);
    gl.outputEncoding = T.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
    scene.background = col('#cfdde2'); cam.rotation.order = 'YXZ';
    /* The graphics card has dropped the picture: this view is over, and app.js builds another one on a new canvas. Once: the browser
       brings the old canvas back, and can lose it again. */
    o.canvas.addEventListener('webglcontextlost', function () { on = false; if (watch) watch.disconnect(); gl.dispose(); o.canvas.width = o.canvas.height = 1; if (o.lost) o.lost(); }, { once: true });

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
    var windows = [], signs = [];
    function shell() {
      var S = Math.max(screen.width, screen.height) > 1100 ? 96 : 64, x, y, d;   // pixels of the floor picture per square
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
        return picture(256, 512, function (g, w, h) {   // one square wide: a panel, with a joint at its edge
          function band(y0, y1, c) { g.fillStyle = c; g.fillRect(0, h * (1 - y1 / HIGH), w, h * (y1 - y0) / HIGH); }
          g.fillStyle = name === 'write-up' ? '#f3eee4' : name === 'cold-room' ? '#e6f0f4' : '#eef2f2'; g.fillRect(0, 0, w, h);
          band(0, 1.02, name === 'write-up' ? '#e6dccb' : name === 'cold-room' ? '#d3e4ec' : '#dde6e8'); 
          for (var i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.5)' : 'rgba(40,70,85,.09)'; g.fillRect((i * 97 + (i * i) % 89) % w, (i * 151 + (i * i) % 211) % h, 1.5, 1.5); }   // a fine grain, which one sees only from close by
          g.fillStyle = 'rgba(40,70,85,.2)'; g.fillRect(0, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(2, 0, 2, h);
          band(1.02, 1.1, ACCENT[name] || '#51789d'); band(0, 0.11, '#7c8f99');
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
          var words = floor.roomName(x, far), colour = ACCENT[roomOf(x, far)] || '#51789d';
          sign(words, colour, x + w / 2, z + s * 0.035, s);
          if (roomOf(x, y + s) !== 'corridor') return;
          // along the corridor a flat sign is seen edge-on, so one sticks out of the wall as well
          var a = x + w / 2, b = z + s * 0.5; kit.box(0.05, 0.27, 0.86, a, 2.29, b, '#7c8f99', { r: 0.004 }); kit.box(0.03, 0.2, 0.03, a, 2.56, b, '#30586a');
          [-1, 1].forEach(function (e) { sign(words, colour, a + e * 0.027, b, 0, e, 0.84, 0.24, 2.425); });
        });
      }
      function sign(words, colour, x, z, s, side, w, h, y) {   // s: which way it looks, up or down the map; side: to the left or the right instead
        var plate = function (g, w, h) { g.fillStyle = '#7c8f99'; g.fillRect(0, 0, w, h); g.fillStyle = '#fbfcfc'; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = colour; g.fillRect(4, 4, 34, h - 8); g.fillStyle = '#121311'; g.font = LETTERS; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(words, w / 2 + 17, h / 2 + 4, w - 76); };
        var m = new T.Mesh(new T.PlaneGeometry(w || 1.5, h || 0.3), new T.MeshBasicMaterial({ map: picture(w ? 448 : 640, 128, plate) })); signs.push([m.material.map, plate]);
        m.position.set(x, y || 2.46, z); m.rotation.y = side ? side * Math.PI / 2 : s < 0 ? Math.PI : 0; scene.add(m);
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
    var things = [], marks = [], gems = {}, guide = null, coat = null;
    function sprite(name) {   // a picture from the map, standing up: for furniture that has no model yet
      var rows = o.data.sprites[name], w = rows[0].length, h = rows.length;
      return { t: picture(w, h, function (g) { rows.forEach(function (r, y) { for (var x = 0; x < w; x++) if (r[x] !== '.') { g.fillStyle = o.data.palette[r[x]]; g.fillRect(x, y, 1, 1); } }); }, false), w: w / 16, h: h / 16 };
    }
    function furnish() {
      var M = root.LabModels, rooms = {}, gem = function (c, e) { return new T.MeshStandardMaterial({ color: col(c), emissive: col(e), roughness: 0.25, metalness: 0.2, flatShading: true }); };
      gems.open = gems.next = gem('#f0b93a', '#b9791a'); gems.done = gem('#58b980', '#1f7a4a'); gems.coming = gem('#aab7be', '#64747d');
      floor.objects.forEach(function (q) {
        var kit = rooms[q.room] || (rooms[q.room] = Kit(mats)), cx = q.x + q.w / 2, cz = q.y + q.h / 2, high = 1, f = M.models[q.kind.sprite], relief = null;
        if (q.kind.role === 'guide') { guide = robot(); guide.g.position.set(cx, 0, cz); scene.add(guide.g); high = 1.45; relief = { at: function (x, z) { return Math.hypot(x - cx, z - cz) < 0.42 ? high : 0; } }; }
        else if (q.kind.tile) {
          q.cells.forEach(function (c) { pane(kit, q, c); }); high = HIGH;
        } else if (f) {
          kit.top = 0; kit.relief = relief = Relief(q); kit.at(cx, 0, cz, function () { f(kit, q.w, q.h); }); high = kit.top; kit.relief = null;
          if (q.kind.role === 'coat') { var c = Kit(mats); c.relief = relief; c.at(cx, 0, cz, function () { M.coat(c); }); coat = c.done(true); scene.add(coat); }
        } else if (o.data.sprites[q.kind.sprite]) {
          var s = sprite(q.kind.sprite), m = new T.Sprite(new T.SpriteMaterial({ map: s.t, alphaTest: 0.5 })); m.scale.set(s.w, s.h, 1); m.position.set(cx, s.h / 2, cz); scene.add(m); high = s.h;
        }
        things.push({ o: q, high: high, x: cx, z: cz, relief: relief });
        if (q.kind.station) { var d = new T.Mesh(new T.OctahedronGeometry(0.11), gems.open); d.position.set(cx, Math.min(HIGH - 0.35, high + 0.38), cz + 0.05); d.userData.y = d.position.y; d.userData.o = q; scene.add(d); marks.push(d); }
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
    var me = { x: 0, z: 0, yaw: 0, pitch: -0.05 }, held = [], walk = null, look = null, steps = 0, pace = 1, owed = { go: 0, turn: 0 }, pulse = 0, again = 0, stuck = 0, back = 1.9, aside = 0, stride = 0, told = {};   // told: where the page thinks the student is
    function solid(x, z) { return !floor.walkable(Math.floor(x), Math.floor(z)); }
    function fits(x, z) { return !solid(x - WIDE, z - WIDE) && !solid(x + WIDE, z - WIDE) && !solid(x - WIDE, z + WIDE) && !solid(x + WIDE, z + WIDE); }
    function refused(x, z) { return floor.coatDoor && !o.coat() && Math.floor(x) === floor.coatDoor[0] && Math.floor(z) === floor.coatDoor[1]; }
    function move(dx, dz) {   // along each axis by itself, so that the student slides along a wall
      var was = [me.x, me.z], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1));
      for (var i = 0; i < n; i++) {
        if (refused(me.x + dx / n, me.z + dz / n)) { rest(); o.blocked(); break; }
        if (fits(me.x + dx / n, me.z)) me.x += dx / n;
        if (fits(me.x, me.z + dz / n)) me.z += dz / n;
        else for (var s = -1; s <= 1; s += 2) if (fits(me.x + s * 0.4, me.z + dz / n)) {   // an opening a little to one side, as a door is: slip in
          var k = s * Math.min(0.4, Math.abs(dz / n)); if (fits(me.x + k, me.z)) me.x += k; break;
        }
      }
      return Math.hypot(me.x - was[0], me.z - was[1]);
    }
    function rest() { held = []; walk = null; owed.go = owed.turn = 0; look = null; }
    function clear(a, b) {   // can the student walk straight from a to b?
      var l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.1);
      for (var i = 0; i <= n; i++) { var x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; if (!fits(x, z)) return false; }
      return true;
    }
    function follow(path, then, q) {   // path is a list of directions, as floor.path() gives it; q: the thing it leads to
      ready();
      var x = Math.floor(me.x), y = Math.floor(me.z), all = [[me.x, me.z]], out = [], i = 0, j;
      if (path.length) all.push([x + 0.5, y + 0.5]);
      path.forEach(function (d) { x += DIRS[d][0]; y += DIRS[d][1]; all.push([x + 0.5, y + 0.5]); });
      if (q && path.length) { var end = aim(q, x + 0.5, y + 0.5); if (end) all[all.length - 1] = [end.x, end.z]; }   // to where one sees it well
      while (i < all.length - 1) { for (j = all.length - 1; j > i + 1 && !clear(all[i], all[j]); j--); out.push(all[j]); i = j; }
      rest(); walk = { to: out, then: then || null, all: all, q: q };
      if (o.calm()) { all.some(function (p) { if (refused(p[0], p[1])) return walk = null, o.blocked(), true; me.x = p[0]; me.z = p[1]; return false; }); o.moved(); if (walk) arrive(); }
      wake();
    }
    function arrive() { var f = walk && walk.then; walk = null; if (f) f(); }
    function tall(t) { return t.high > 1.7; }
    function aim(q, x, z, stay) {   // from (x, z): the best place to see a thing from, and yaw and pitch towards its middle; stay: only turn
      var t = things.filter(function (k) { return k.o === q; })[0]; if (!t) return null;
      var tx = Math.max(q.x + Math.min(0.5, q.w / 2), Math.min(q.x + q.w - Math.min(0.5, q.w / 2), x)), tz = Math.max(q.y + Math.min(0.5, q.h / 2), Math.min(q.y + q.h - Math.min(0.5, q.h / 2), z));
      tx = (tx + t.x) / 2; tz = (tz + t.z) / 2;
      // stand back, to have more of the thing in view: within the same square, or from something tall as far as one still reaches it
      var nx = x - Math.max(q.x, Math.min(q.x + q.w, x)), nz = z - Math.max(q.y, Math.min(q.y + q.h, z)), l = Math.hypot(nx, nz), bx = x, bz = z, away = l;
      if (l && !stay) for (var d = tall(t) ? 1.7 : 0.88; d > l; d -= 0.1) {
        var ax = x + nx / l * (d - l), az = z + nz / l * (d - l);
        if (fits(ax, az) && (tall(t) ? floor.cell(Math.floor(ax), Math.floor(az)).room === q.room && clear([x, z], [ax, az]) : Math.floor(ax) === Math.floor(x) && Math.floor(az) === Math.floor(z))) { bx = ax; bz = az; away = d; break; }
      }
      return { x: bx, z: bz, away: away, yaw: Math.atan2(-(tx - bx), -(tz - bz)), pitch: Math.atan2(Math.min(1.35, t.high * 0.8) - EYE, Math.max(0.8, Math.hypot(tx - bx, tz - bz))) * 0.8 };
    }
    /* How well q is seen from the square (x, y) beside it: 2 is well. Something tall shows only its side from the gap next to it, so there it
       takes a place in front of it (1: beside it) from which one can step back (0: one cannot). */
    function view(q, x, y) { var t = things.filter(function (k) { return k.o === q; })[0]; return !t || !tall(t) ? 2 : aim(q, x + 0.5, y + 0.5).away < 1.2 ? 0 : y >= q.y + q.h ? 2 : 1; }
    function face(q, then) { ready(); look = aim(q, me.x, me.z); if (!look) return then && then(); if (o.calm()) { me.x = look.x; me.z = look.z; me.yaw = look.yaw; me.pitch = look.pitch; look = null; o.moved(); wake(); return then && then(); } look.then = then; look.t = 0; wake(); }
    function glance(q) {   // turn to a thing without going there, or, with nothing given, to the door the student has to take
      if (o.calm()) return;
      var d = floor.coatDoor, a = q ? aim(q, me.x, me.z, true) : { yaw: Math.atan2(me.x - d[0] - 0.5, me.z - d[1] - 0.5), pitch: -0.05 }; if (!a) return;
      look = { x: me.x, z: me.z, yaw: a.yaw, pitch: Math.max(-0.12, a.pitch), t: 0, slow: 4.5 }; wake();
    }
    /* ---------- the camera behind the student ----------
       It wants to be FAR behind and a little above the student's head. Where a wall or something tall is in the way it comes
       closer and rises, so that it looks down over the student instead. Through a doorway it stays under the lintel. */
    function above(x, z, y) { var c = floor.cell(Math.floor(x), Math.floor(z)), t = c && c.obj && things.filter(function (k) { return k.o === c.obj; })[0]; return !c || c.ch === '#' || c.ch === ' ' || !!t && (t.relief ? t.relief.at(x, z) : t.high) > y; }
    function room() {   // how far behind the student the camera can be
      var s = Math.sin(me.yaw), c = Math.cos(me.yaw), rx = c * 0.16, rz = -s * 0.16, b = 0;
      function free(x, z) { return !above(x, z, 1.75); }
      while (b < FAR) { var x = me.x + s * (b + 0.22), z = me.z + c * (b + 0.22); if (!free(x, z) || !free(x + rx, z + rz) || !free(x - rx, z - rz)) break; b += 0.05; }
      return Math.min(FAR, b);
    }
    function door(x, z) { var c = floor.cell(Math.floor(x), Math.floor(z)); return !!c && c.ch === '+'; }
    function view3() {   // where the camera is, and how far it looks down
      var x = me.x + Math.sin(me.yaw) * back, z = me.z + Math.cos(me.yaw) * back, near3 = 1 - back / FAR, y = 2.15 + near3 * 0.45;
      y += 0.4 * aside;   // while a text is open: up and over the right shoulder, to see past the student
      var sx = x + Math.cos(me.yaw) * 0.6 * aside, sz = z - Math.sin(me.yaw) * 0.6 * aside; if (aside && !above(sx, sz, 1.75)) { x = sx; z = sz; }
      if (door(x, z) || door(me.x, me.z) || door((x + me.x) / 2, (z + me.z) / 2)) y = Math.min(y, DOOR - 0.12);
      var down = Math.atan2(y - 0.4 * aside - 1.05 + near3 * 0.1, back + 1.15);   // rising for a text does not tip the camera further
      return { x: x, y: y, z: z, pitch: Math.max(-1.25, Math.min(0.45, (me.pitch + 0.05) * 0.8 - down)) };
    }
    var hero = null, blob = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: picture(64, 64, function (c) { var t = c.createRadialGradient(32, 32, 0, 32, 32, 32); t.addColorStop(0, 'rgba(20,40,50,.5)'); t.addColorStop(1, 'rgba(20,40,50,0)'); c.fillStyle = t; c.fillRect(0, 0, 64, 64); }) });
    function dress() {   // the figure as the student has chosen it, with or without the coat
      var as = o.who() + (o.coat() ? ' coat' : '');
      if (hero && hero.as === as) return;
      if (hero) { scene.remove(hero.g); hero.g.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); }
      hero = root.LabModels.student(function () { return Kit(mats); }, T, o.who(), o.coat()); hero.as = as;
      hero.g.traverse(function (m) { if (m.material && m.material.isMeshStandardMaterial) m.material.envMapIntensity = 0.58; });
      var sh = new T.Mesh(new T.CircleGeometry(0.3, 24), blob); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.007; hero.g.add(sh);
      scene.add(hero.g);
    }
    function pose(calm) {
      dress(); hero.g.visible = !stage; hero.g.position.set(me.x, 0, me.z); hero.g.rotation.y = me.yaw;
      var a = calm ? 0 : Math.sin(steps * 4.6) * 0.55 * stride;
      hero.legs[0].rotation.x = a; hero.legs[1].rotation.x = -a; hero.arms[0].rotation.x = -a * 0.7; hero.arms[1].rotation.x = a * 0.7;
      hero.body.position.y = calm ? 0 : Math.abs(Math.cos(steps * 4.6)) * 0.022 * stride;
    }
    function step(dt) {
      var calm = o.calm(), go = 0, side = 0, turn = 0, moved = 0, wall = false;
      if (walk) {
        var to = walk.to[0];
        if (!to) arrive();
        else {
          var dx = to[0] - me.x, dz = to[1] - me.z, l = Math.hypot(dx, dz), want = Math.atan2(-dx, -dz), eyes = walk.q && walk.to.length < 2 && aim(walk.q, me.x, me.z, true);
          if (eyes && Math.abs(round(want - eyes.yaw)) > 1.2) want = eyes.yaw;   // the last steps lead back from the thing: the eyes stay on it
          var off = round(want - me.yaw), left = l;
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
      if (owed.go) {
        var g = calm ? owed.go : Math.sign(owed.go) * Math.min(Math.abs(owed.go), SPEED * dt); owed.go -= g; moved += move(-Math.sin(me.yaw) * g, -Math.cos(me.yaw) * g);
        if (!owed.go && owed.at && Math.hypot(me.x - owed.at[0], me.z - owed.at[1]) < 0.15) wall = true; if (!owed.go) owed.at = null;
      }
      if (owed.turn) { var r = calm ? owed.turn : Math.sign(owed.turn) * Math.min(Math.abs(owed.turn), TURN * 1.4 * dt); owed.turn -= r; me.yaw = round(me.yaw + r); }
      if (go || side || turn) {
        look = null; pulse = Math.min(1, pulse + dt * 6);
        me.yaw = round(me.yaw + turn * TURN * pulse * dt); var n = Math.hypot(go, side) > 1 ? Math.hypot(go, side) : 1; go *= SPEED * dt / n; side *= SPEED * dt / n;
        moved += move(-Math.sin(me.yaw) * go + Math.cos(me.yaw) * side, -Math.cos(me.yaw) * go - Math.sin(me.yaw) * side);
        if (go) me.pitch = near(me.pitch, -0.06, 1.5, dt);
        stuck = go > 0 && moved < go * 0.25 ? stuck + dt : 0; if (stuck > 0.5) { stuck = -1e9; wall = true; }   // said once, until the key is lifted
      } else { pulse = 0.35; stuck = 0; }
      if (look) {
        look.t += dt; me.yaw = round(me.yaw + round(look.yaw - me.yaw) * (1 - Math.exp(-(look.slow || 9) * dt))); me.pitch = near(me.pitch, look.pitch, look.slow || 9, dt); me.x = near(me.x, look.x, 6, dt); me.z = near(me.z, look.z, 6, dt);
        if (look && look.then && (Math.abs(round(look.yaw - me.yaw)) < 0.25 || look.t > 0.6)) { var f = look.then; look.then = null; f(); }
        if (look && look.t > 1.2) look = null;
      }
      steps += moved;
      stride = near(stride, moved > 0 ? 1 : 0, 10, dt); if (stride < 0.01) stride = 0;
      if (me.x !== told.x || me.z !== told.z || me.yaw !== told.yaw) { told = { x: me.x, z: me.z, yaw: me.yaw }; o.moved(stuck < 0); }   // whatever has moved or turned the student, the page has to know. stuck < 0: only creeps along the wall it was just told about
      if (wall) o.stuck();   // after that, or its line would be gone at once
      return moved > 0 || !!(go || side || turn || held.length || walk || look || owed.go || owed.turn);
    }
    function hold(list) {
      if (list.length) ready();
      var more = list.filter(function (d) { return held.indexOf(d) < 0; }); held = list.slice(); if (more.length) { walk = null; look = null; }
      if (o.calm() && more.length) { again = 0.35; more.forEach(nudge); } wake();
    }
    function nudge(d) { ready(); look = null; owed.at = d === 'up' ? [me.x, me.z] : null; if (d === 'up') owed.go = 1; else if (d === 'down') owed.go = -1; else if (d === 'left') owed.turn = Math.PI / 6; else if (d === 'right') owed.turn = -Math.PI / 6; else move((d === 'sider' ? 1 : -1) * Math.cos(me.yaw), (d === 'sider' ? -1 : 1) * Math.sin(me.yaw)); wake(); }
    function turnBy(dx, dy) {
      if (stage && stage.to) { stage.spin = Math.max(-1, Math.min(1, stage.spin + dx * 1.6)); return wake(); }   // at a bench a drag turns what hovers there
      ready(); if (look && look.then) return wake();   // about to open what the student walked to
      look = null; me.yaw = round(me.yaw + dx); me.pitch = Math.max(-1.1, Math.min(0.8, me.pitch + dy)); o.moved(); wake();
    }
    function place(x, y, dir) { ready(); rest(); me.x = x + 0.5; me.z = y + 0.5; me.yaw = YAW[dir] || 0; me.pitch = -0.05; wake(); }
    function direction() { var a = round(me.yaw), b = 'up', c = 9; for (var d in YAW) if (Math.abs(round(a - YAW[d])) < c) { c = Math.abs(round(a - YAW[d])); b = d; } return b; }

    /* ---------- at a station's bench ----------
       bench(q, build, pose) puts the camera in front of the thing q. build(tools) makes what hovers above it: a group;
       update(pose(), seconds, calm), called before every picture, which only moves, turns, shows and hides; and reset(), called
       when the student comes back. leave() goes back to where the student stood. */
    var stage = null, foes = {};
    function depth(q, d) {   // how far one can step back from the thing on this side
      var x = q.x + q.w / 2, z = q.y + q.h / 2, dx = DIRS[d][0], dz = DIRS[d][1], l = (dx ? q.w : q.h) / 2, r = 0;
      function inside(x, z) { return !solid(x, z) && roomOf(Math.floor(x), Math.floor(z)) === q.room; }   // not into a doorway
      while (r < 1.8 && inside(x + dx * (l + r + 0.25), z + dz * (l + r + 0.25))) r += 0.05;
      return r;
    }
    function bench(q, build, pose) {
      if (stage) drop();
      rest();
      var side = 'down', d, r = depth(q, side), x = q.x + q.w / 2, z = q.y + q.h / 2;
      if (r < 1.2) for (d in DIRS) if (depth(q, d) > r + 0.1) { r = depth(q, d); side = d; }
      var far = (DIRS[side][0] ? q.w : q.h) / 2 + r, a = Math.atan2(DIRS[side][0], DIRS[side][1]), id = q.kind.station, foe = foes[id] || (foes[id] = build({ T: T, col: col, mats: mats, picture: picture, kit: function () { return Kit(mats); } }));   // built once and kept
      if (foe.reset) foe.reset();
      foe.group.position.set(x, 0, z); foe.group.rotation.y = a; scene.add(foe.group);
      foe.group.traverse(function (m) { if (m.material && m.material.isMeshStandardMaterial) m.material.envMapIntensity = 0.58; });
      var from = view3(), l = Math.hypot(from.x - x, from.z - z);
      stage = { o: q, foe: foe, pose: pose, spin: 0, x: x, z: z, k: 0, to: 1, a: a, r: far, y: 1.66, fov: cam.fov,
        from: { a: a + round(Math.atan2(from.x - x, from.z - z) - a), r: l, y: from.y, yaw: me.yaw, pitch: from.pitch } };
      // from afar, or where nobody sees it, there is no flight around the bench
      if (o.calm() || Math.hypot(me.x - x, me.z - z) >= 3 || !o.canvas.clientWidth) { stage.k = 1; stage.cut = true; if (!o.calm() && o.veil) o.veil(); }
      wake();
    }
    function frameOf() {   // the opening of the lens that shows the bench top and what hovers above it
      return 2 * Math.atan(Math.max(1.72, 1.36 / cam.aspect) / 2 / stage.r) * 180 / Math.PI;
    }
    function stand() {   // the camera on its way around the bench, or in front of it
      var k = ease(stage.k), f = stage.from, a = f.a + (stage.a - f.a) * k, r = f.r + (stage.r - f.r) * k, x = stage.x + Math.sin(a) * r, z = stage.z + Math.cos(a) * r, y = f.y + (stage.y - f.y) * k;
      var yaw = Math.atan2(x - stage.x, z - stage.z), pitch = Math.atan2(1.42 - y, r);
      cam.position.set(x, y, z); cam.rotation.set(f.pitch + (pitch - f.pitch) * k, f.yaw + round(yaw - f.yaw) * k, 0);
      var fov = plain() + (frameOf() - plain()) * k; if (Math.abs(fov - stage.fov) > 0.01) { stage.fov = fov; lens(); }
    }
    function glide(dt) {
      if (stage.spin) { stage.spin = Math.abs(stage.spin) < 0.01 || o.calm() ? 0 : near(stage.spin, 0, 1.6, dt); stage.foe.group.rotation.y = stage.a + stage.spin; }   // and it swings back
      if (stage.k === stage.to) return !!stage.spin;
      stage.k = stage.to ? Math.min(1, stage.k + dt / 0.95) : Math.max(0, stage.k - dt / 0.6);
      if (!stage.to && !stage.k) drop();
      return true;
    }
    function leave() {
      if (!stage) return;
      if (stage.cut) { if (!o.calm() && o.veil) o.veil(); drop(); } else stage.to = 0;
      wake();
    }
    function drop() { scene.remove(stage.foe.group); stage = null; lens(); dirty = true; }
    function ready() { if (stage && !stage.to) drop(); }   // whoever moves on while the camera is still going back has left

    /* ---------- what is ahead, and what is under a tap ---------- */
    function walled(x, z) { for (var i = 1; i < 10; i++) { var c = floor.cell(Math.floor(me.x + (x - me.x) * i / 10), Math.floor(me.z + (z - me.z) * i / 10)); if (!c || c.ch === '#') return true; } return false; }
    function ahead() {
      var best = null, score = 9;
      things.forEach(function (t) {
        if (!floor.talks(t.o)) return;
        var q = t.o, l = 9, a = 9;
        q.cells.forEach(function (c) { var nx = Math.max(c[0], Math.min(c[0] + 1, me.x)), nz = Math.max(c[1], Math.min(c[1] + 1, me.z)), d = Math.hypot(nx - me.x, nz - me.z); if (d > (tall(t) ? 1.9 : 1.3) || walled(nx, nz)) return; l = Math.min(l, d); a = Math.min(a, Math.abs(round(Math.atan2(-(c[0] + 0.5 - me.x), -(c[1] + 0.5 - me.z)) - me.yaw))); });
        if (a < (l > 1.3 ? 0.45 : 0.8) && a + l * 0.6 < score) { score = a + l * 0.6; best = q; }
      });
      return best;
    }
    function pick(px, py) {   // follow the line of sight until it meets something; px and py run from 0 to 1 over the picture
      cam.updateMatrixWorld();
      var p = new T.Vector3(px * 2 - 1, 1 - py * 2, 0.5).unproject(cam), d = p.sub(cam.position).normalize(), c = cam.position, last = null, gem = null;
      marks.forEach(function (m) {   // the diamond above a station stands for the station
        var v = m.position.clone().sub(c), at = v.dot(d);
        if (m.visible && at > 0 && v.addScaledVector(d, -at).length() < 0.26 && (!gem || at < gem.at)) gem = { at: at, o: m.userData.o };
      });
      for (var i = 1; i < 1600; i++) {
        var l = i * 0.025, x = c.x + d.x * l, y = c.y + d.y * l, z = c.z + d.z * l, cell = floor.cell(Math.floor(x), Math.floor(z));
        if (!cell || cell.ch === '#' || cell.ch === ' ') return last;
        if (gem && l >= gem.at) return { x: gem.o.x, y: gem.o.y, o: gem.o };
        if (y <= 0) return { x: Math.floor(x), y: Math.floor(z), o: null };
        if (y >= HIGH || (cell.ch === '+' && y > DOOR)) return last;
        if (cell.obj) { var t = things.filter(function (k) { return k.o === cell.obj; })[0]; if (t && y < (t.relief ? t.relief.at(x, z) : t.high)) return { x: Math.floor(x), y: Math.floor(z), o: cell.obj }; }
        else last = { x: Math.floor(x), y: Math.floor(z), o: null };   // a tap on a wall walks up to it
      }
      return last;
    }

    /* ---------- the small map ---------- */
    var mini = o.mini && o.mini.getContext('2d'), ground = null;
    function chart() {
      if (!mini || o.mini.hidden) return;
      var S = 6, w = floor.w * S, h = floor.h * S;
      if (!ground) {
        o.mini.width = w; o.mini.height = h; ground = document.createElement('canvas'); ground.width = w; ground.height = h; var g = ground.getContext('2d');
        for (var y = 0; y < floor.h; y++) for (var x = 0; x < floor.w; x++) if (open(x, y)) { var c = floor.cell(x, y); g.fillStyle = c.obj && c.obj.kind.role !== 'guide' ? '#8ea3ad' : c.room === 'corridor' || c.ch === '+' ? '#c3d0d6' : '#f1f5f6'; g.fillRect(x * S, y * S, S, S); }
      }
      mini.clearRect(0, 0, w, h); mini.drawImage(ground, 0, 0);
      marks.forEach(function (m) {
        var q = m.userData.o, is = o.state(q.kind.station), a = (q.x + q.w / 2) * S, b = (q.y + 0.5) * S, r = is === 'next' ? 10 : 7;
        mini.fillStyle = is === 'done' ? '#2f9a63' : is === 'coming' ? '#75868f' : '#e3a51f'; mini.beginPath(); mini.moveTo(a, b - r); mini.lineTo(a + r, b); mini.lineTo(a, b + r); mini.lineTo(a - r, b); mini.fill();
        if (is === 'next') { mini.strokeStyle = '#121311'; mini.lineWidth = 2; mini.stroke(); }
      });
      mini.save(); mini.translate(me.x * S, me.z * S); mini.rotate(-me.yaw); mini.fillStyle = 'rgba(47,75,255,.22)'; mini.beginPath(); mini.moveTo(0, 0); mini.arc(0, 0, 26, -Math.PI / 2 - 0.65, -Math.PI / 2 + 0.65); mini.fill(); mini.fillStyle = '#2f4bff'; mini.beginPath(); mini.moveTo(0, -10); mini.lineTo(7, 7); mini.lineTo(0, 3); mini.lineTo(-7, 7); mini.fill(); mini.restore();
    }

    /* ---------- the picture: every frame while something moves, now and then for the diamonds, not at all when out of sight
       or when nobody has touched anything for a while ---------- */
    var stirred = performance.now(), clock = 0, rest30 = REST, on = false, asked = 0, last = 0, drawn = 0, dirty = true, slow = 0, late = 0, frames = 0, inView = true, dpr = root.devicePixelRatio;
    var watch = root.IntersectionObserver ? new IntersectionObserver(function (e) { inView = e[e.length - 1].isIntersecting; if (inView) wake(); }) : null;
    if (watch) watch.observe(o.canvas);
    function wake() { dirty = true; if (on && !asked) { last = performance.now(); asked = requestAnimationFrame(frame); } }
    function render(now) {
      var calm = o.calm();
      if (stage) stand(); else { var at = view3(); cam.position.set(at.x, at.y, at.z); cam.rotation.set(at.pitch, me.yaw, 0); }
      pose(calm);
      if (stage) stage.foe.update(stage.pose(), clock, calm);
      if (coat && coat.visible === o.coat()) { coat.visible = !o.coat(); gl.shadowMap.needsUpdate = true; }   // its shadow goes with it
      marks.forEach(function (m, i) { 
        // open, done or still to come; the next one is larger; close by, the label takes over
        var is = o.state(m.userData.o.kind.station), d = Math.hypot(m.position.x - me.x, m.position.z - me.z);
        m.visible = !(stage && m.userData.o === stage.o) && d > 2.1; m.material = gems[is] || gems.open; m.scale.setScalar(is === 'next' ? 1.4 : is === 'coming' ? 0.8 : 1); m.scale.y *= 1.35;
        m.rotation.y = calm ? 0.5 : clock * 1.1 + i; m.position.y = m.userData.y + (calm ? 0 : Math.sin(clock * 1.7 + i) * 0.035);
      });
      if (guide) { guide.g.rotation.y = Math.atan2(me.x - guide.g.position.x, me.z - guide.g.position.z); guide.body.position.y = calm ? 0 : Math.sin(clock * 1.43) * 0.025; guide.face.material.map = guide.faces[o.guide.smile ? 1 : 0]; }
      gl.render(scene, cam); chart(); drawn = now; dirty = false;
    }
    function frame(now) {
      asked = 0; if (!on || !inView) return;
      if (now - last < 9) { asked = requestAnimationFrame(frame); return; }   // a screen of 120 pictures a second gets every other one, one of 100 gets them all
      var dt = Math.min((now - last) / 1000, 0.1), took = now - last; last = now;
      if (dpr !== root.devicePixelRatio) { dpr = root.devicePixelRatio; sharp(); dirty = true; }   // the window has moved to another screen
      var active = stage ? glide(dt) : step(dt); if (active) stirred = now;   // what is on its way counts as play
      var calm = o.calm(), still = calm || now - stirred > (o.reading() ? READING : rest30);
      if (!still) clock += dt;
      if (!stage) {
        var space = room(); if (Math.abs(space - back) > 0.002) { back = calm || space < back ? space : near(back, space, 5, dt); active = true; }   // in at once, so that no wall comes between; out softly
      }
      var want = !stage && o.talking() ? 1 : 0;
      if (aside !== want) { aside = calm || Math.abs(want - aside) < 0.005 ? want : near(aside, want, 5, dt); active = true; }
      if (cover.x !== cover.tx || cover.y !== cover.ty) {
        cover.x = calm || Math.abs(cover.tx - cover.x) < 0.5 ? cover.tx : near(cover.x, cover.tx, 9, dt); cover.y = calm || Math.abs(cover.ty - cover.y) < 0.5 ? cover.ty : near(cover.y, cover.ty, 9, dt); lens(); active = true;
      }
      if (active && took < 3000) {   // a slow device gets fewer pixels, not fewer pictures; one that saves power at 30 a second is not slow
        slow += took; if (took > 45) late++;
        if (++frames === 40 || (slow > 2000 && frames > 5)) { if (late > frames * 0.4 && less > 0.4) { less *= 0.75; sharp(); dirty = true; } slow = late = frames = 0; }
      }
      if (active || dirty || (!still && now - drawn > (stage ? 24 : 45))) render(now);
      if (on && !asked && (active || dirty || !still)) asked = requestAnimationFrame(frame);
    }
    var wide = 1, high = 1, less = 1, cover = { x: 0, y: 0, tx: 0, ty: 0 };
    function sharp() { gl.setPixelRatio(Math.max(0.5, Math.min(root.devicePixelRatio || 1, 2, Math.sqrt(PIXELS / (wide * high))) * less)); }
    function size(w, h) {
      if (w === wide && h === high) return;
      wide = w; high = h; sharp(); gl.setSize(w, h); lens();
      if (on) render(performance.now());   // at once: a canvas that changes size is empty until it is drawn again
    }
    function plain() {   // 60 degrees from top to bottom, but from left to right never under 58, a tunnel, nor over 90, a door viewer
      var D = Math.PI / 180, a = Math.max(58 * D, Math.min(90 * D, 2 * Math.atan(Math.tan(30 * D) * wide / high)));
      return 2 * Math.atan(Math.tan(a / 2) * high / wide) / D;
    }
    function lens() {
      cam.aspect = wide / high; cam.fov = stage ? stage.fov : plain();
      // what a text covers at the right or at the lower edge does not count: the middle of the view is the middle of what is left
      if (cover.x || cover.y) cam.setViewOffset(wide, high, cover.x / 2, cover.y / 2, wide, high); else if (cam.view) cam.clearViewOffset();
      cam.updateProjectionMatrix();
    }

    shell(); furnish();
    // the font of the signs may arrive later than the lab
    if (document.fonts && document.fonts.load) document.fonts.load(LETTERS).then(function () { signs.forEach(function (q) { var c = q[0].image; q[1](c.getContext('2d'), c.width, c.height); q[0].needsUpdate = true; }); wake(); }, function () { /* the letters of the system will do */ });
    scene.traverse(function (m) { if (m.material && m.material.isMeshStandardMaterial) m.material.envMapIntensity = 0.58; });
    gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;   // nothing that casts a shadow moves
    return {
      me: me, size: size, place: place, hold: hold, nudge: nudge, turnBy: turnBy, walk: follow, view: view, face: face, ahead: ahead, pick: pick, direction: direction, stop: rest, wake: wake,
      at: function () { return [Math.floor(me.x), Math.floor(me.z)]; },
      busy: function () { return !!(walk || look || held.length || owed.go || owed.turn || (stage && stage.k !== stage.to) || (on && !stage && aside !== (o.talking() ? 1 : 0))); },
      glance: glance, bench: bench, leave: leave, staged: function () { return stage ? { k: stage.k, to: stage.to, cut: !!stage.cut } : null; },
      cover: function (right, down) { if (right === cover.tx && down === cover.ty) return wake(); cover.tx = right; cover.ty = down; wake(); },
      rest: function (ms) { rest30 = ms; },   // for the tests
      stir: function () { stirred = performance.now(); if (!asked) wake(); },
      show: function (yes) { on = yes; if (yes) wake(); },
      where: function (q, gem) {   // for the tests: a place in the picture that shows q, as near to its middle as there is one, or the diamond above it
        cam.updateMatrixWorld();
        function at(x, y, z) { var v = new T.Vector3(x, y, z).project(cam); return v.z < 1 ? [(v.x + 1) / 2, (1 - v.y) / 2] : null; }
        if (gem) { var m = marks.filter(function (k) { return k.userData.o === q; })[0].position; return at(m.x, m.y, m.z); }
        var t = things.filter(function (k) { return k.o === q; })[0], mid = at(t.x, t.high * 0.6, t.z), best = null, score = 9;
        if (!t.relief) return mid;
        for (var x = q.x + 0.1; x < q.x + q.w; x += 0.2) for (var z = q.y + 0.1; z < q.y + q.h; z += 0.2) {
          var h = t.relief.at(x, z), s = h && at(x, h * 0.95, z); if (!s || s[0] < 0.02 || s[0] > 0.98 || s[1] < 0.02 || s[1] > 0.98) continue;
          var l = Math.hypot(s[0] - (mid ? mid[0] : 0.5), s[1] - (mid ? mid[1] : 0.5)), hit = l < score && pick(s[0], s[1]); if (hit && hit.o === q) { score = l; best = s; }
        }
        return best;
      },
      pace: function (n) { pace = n; },   // so that the tests need not wait for every walk
      crisp: function () { less = 1; frames = -1e9; sharp(); wake(); },   // for pictures taken on a slow machine: never fewer pixels
      push: function (l) { move(-Math.sin(me.yaw) * l, -Math.cos(me.yaw) * l); },
      high: function (q) { return things.filter(function (k) { return k.o === q; })[0].high; },
      drawn: function (px, py) { cam.updateMatrixWorld(); var r = new T.Raycaster(); r.setFromCamera({ x: px * 2 - 1, y: 1 - py * 2 }, cam); var h = r.intersectObjects(scene.children, true).filter(function (k) { return k.object.visible && !k.object.isSprite && !(k.object.material.transparent); })[0]; return h ? [h.point.x, h.point.y, h.point.z] : null; },   // for the tests: what the picture really shows there, exact but slow
      eye: function () { return [cam.position.x, cam.position.z]; },
      hero: function () { return hero && { as: hero.as, seen: hero.g.visible, at: [hero.g.position.x, hero.g.position.z], head: (function (v) { cam.updateMatrixWorld(); v.project(cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; })(new T.Vector3(me.x, 1.6, me.z)) }; },   // for the tests
      yaw: YAW, info: function () { return { calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs.length, frame: gl.info.render.frame }; }
    };
  }
  root.LabPov = { make: make, can: function () { return !!(root.THREE && root.LabModels); } };
})(this);
