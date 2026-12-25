/* The 3D room: what stands on the bench, where the student can stand, and the movements.
   Units are centimetres; the bench top is y = 0. Nothing is taught here: every word is in the panel.
   The plunge-freezer is a generic machine of the kind the lab uses, not a copy of a product. */
(function (root) {
  'use strict';
  var T;

  /* eye, target, vertical field of view on a wide screen */
  var SPOTS = {
    room: [[-30, 46, 92], [2, 17, 0], 46], freezer: [[16, 36, 56], [1, 21, 0], 42], clip: [[60.7, 6.1, 17.6], [60.02, 4.5, 15.45], 25], station: [[63.4, 10.4, 23.5], [61, 5, 14.2], 32], clipper: [[60.5, 7.15, 19.9], [60.05, 6.0, 16.5], 27], cassette: [[63.4, 8.6, 21.6], [61.65, 5, 14.6], 30], cab: [[70, 27, 45], [73.5, 6, 13], 36], inside: [[402, 8, 24], [400, 1.2, -1], 39], screen: [[33, 25, 40], [33, 9, 9], 40],
    ethane: [[7, 33, 24], [0, 13, 2], 34], glow: [[-46, 25, 38], [-46, 9, -4], 40], dish: [[24.25, 1.75, 22.35], [24.02, 0.3, 21.02], 28],
    side: [[8.5, 28, 17], [0.4, 25.2, 2], 34], grid: [[1.55, 24.25, 2.95], [0, 23.93, 2], 26], shutter: [[13, 21, 25], [0, 17, 2], 40],
    splash: [[3.6, 16.3, 9], [0, 13.1, 2], 38], pool: [[6.5, 24, 15], [1.6, 11.6, 2], 34], idea: [[800, 7, 40], [800, 0, 0], 46], map: [[800, 3, 26], [800, 0, 0], 33], desk: [[-33, 27, -92], [-34, 15, -143], 46], scope: [[20, 34, -40], [33, 16, -165], 60]
  };
  var HOME = 24, POOL = 11.2;                               // height of the grid in the chamber, and in the ethane

  function Room(canvas, labels, calm, shell) {
    T = root.THREE;
    this.ok = false;
    var self = this, R;
    try { R = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return; }
    if (!R.getContext()) return;
    this.ok = true;
    R.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.92;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    var S = new T.Scene(); S.background = new T.Color(0x07191f); S.fog = new T.Fog(0x07191f, 150, 420);
    var cam = new T.PerspectiveCamera(45, 1, 0.08, 600);

    /* ---------- materials and shapes ---------- */
    var cache = {};
    function mat(color, rough, metal, more) {
      var k = [color, rough, metal, JSON.stringify(more || 0)].join();
      if (cache[k]) return cache[k];
      var p = { color: color, roughness: rough === undefined ? 0.6 : rough, metalness: metal || 0 };
      for (var q in more) p[q] = more[q];
      return cache[k] = new T.MeshStandardMaterial(p);
    }
    var white = mat(0xe4ebec, 0.42), grey = mat(0x8fa1a8, 0.5), dark = mat(0x1d2f37, 0.5), steel = mat(0xc9d2d5, 0.24, 0.95), teal = mat(0x0b7485, 0.45), black = mat(0x0b1418, 0.5), glove = mat(0x3d7fc4, 0.55), foam = mat(0x9fb0b6, 0.9);
    var glass = new T.MeshPhysicalMaterial({ color: 0xbfe6ee, roughness: 0.06, transparent: true, opacity: 0.13, side: T.DoubleSide, depthWrite: false });
    function put(m, x, y, z, parent) { m.position.set(x || 0, y || 0, z || 0); (parent || S).add(m); return m; }
    function solid(geo, m, x, y, z, parent) { var o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = !m.transparent; return put(o, x, y, z, parent); }
    function box(w, h, d, m, x, y, z, parent, r) {          // boxes with rounded edges, so that they catch the light
      r = Math.min(r === undefined ? 0.5 : r, w / 2.01, h / 2.01, d / 2.01);
      var s = new T.Shape(), a = w / 2 - r, b = h / 2 - r;
      s.absarc(a, b, r * 0.98, 0, 1.5708); s.absarc(-a, b, r * 0.98, 1.5708, 3.1416); s.absarc(-a, -b, r * 0.98, 3.1416, 4.7124); s.absarc(a, -b, r * 0.98, 4.7124, 6.2832);
      var bev = Math.min(0.25, r * 0.5), g = new T.ExtrudeGeometry(s, { depth: d - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 5 });
      g.translate(0, 0, -d / 2 + bev); return solid(g, m, x, y, z, parent);
    }
    function cyl(r, h, m, x, y, z, parent, top, open, seg) { return solid(new T.CylinderGeometry(top === undefined ? r : top, r, h, seg || 40, 1, !!open), m, x, y, z, parent); }
    function lathe(pts, m, x, y, z, parent) { return solid(new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), 48), m, x, y, z, parent); }
    function group(x, y, z, parent) { return put(new T.Group(), x, y, z, parent); }
    function tex(w, h, paint) { var c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.canvas = c; return t; }
    function pick(o, id) { o.traverse(function (m) { m.userData.pick = id; }); return o; }

    /* ---------- light ---------- */
    (function () {                                          // something for the steel and the glass to reflect
      var e = new T.Scene(); e.background = new T.Color(0.045, 0.07, 0.08);
      function panel(w, h, x, y, z, c) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); }
      panel(9, 3, 0, 8, 3, new T.Color(3.4, 3.4, 3.3)); panel(3, 8, -9, 2, 2, new T.Color(0.5, 0.95, 1.1)); panel(3, 8, 9, 2, 3, new T.Color(1.9, 1.6, 1.25)); panel(14, 14, 0, -6, 0, new T.Color(0.05, 0.1, 0.12));
      var p = new T.PMREMGenerator(R); S.environment = p.fromScene(e, 0.03).texture; p.dispose();
    })();
    S.add(new T.HemisphereLight(0xdcecef, 0x0c2027, 0.2));
    var lamp = new T.SpotLight(0xffe9c9, 1.0, 0, 0.72, 0.55, 0); lamp.position.set(38, 105, 62); lamp.target.position.set(-4, 0, 0); S.add(lamp, lamp.target);
    lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.camera.near = 40; lamp.shadow.camera.far = 190; lamp.shadow.bias = -0.0006; lamp.shadow.radius = 4;
    var rim = new T.DirectionalLight(0x4fb6cc, 0.4); rim.position.set(-80, 50, -60); S.add(rim);

    /* ---------- the room ---------- */
    var bench = mat(0x16353f, 0.38), wall = mat(0x17414d, 0.9);
    box(190, 4, 74, bench, 0, -2, 0, null, 0.8); box(186, 60, 66, mat(0x0d262e, 0.8), 0, -34, -2);
    solid(new T.PlaneGeometry(700, 400), mat(0x0b2027, 0.7), 0, -76, 0).rotation.x = -Math.PI / 2;
    box(150, 170, 4, wall, -115, 40, -92, null, 0.2); box(150, 170, 4, wall, 145, 40, -92, null, 0.2); box(120, 60, 4, wall, 15, -36, -92, null, 0.2); box(120, 40, 4, wall, 15, 106, -92, null, 0.2);
    [[15, -4.5, 113, 3], [15, 84.5, 113, 3]].forEach(function (f) { box(f[2], f[3], 6, grey, f[0], f[1], -91); });
    [-40, 70].forEach(function (x) { box(3, 90, 6, grey, x, 40, -91); });
    solid(new T.PlaneGeometry(108, 88), glass, 15, 40, -90);
    box(300, 5, 3, new T.MeshBasicMaterial({ color: 0xd8f3f7 }), 0, 124, -88);
    box(420, 300, 4, mat(0x1f5563, 0.9), 0, 60, -250, null, 0.2); box(420, 4, 160, mat(0x12343e, 0.8), 0, -78, -170, null, 0.2);
    var scope = group(24, -76, -165);                       // the electron microscope, behind the glass
    var room2 = new T.PointLight(0x9fdfee, 1.1, 420, 1); room2.position.set(-30, 70, -120); S.add(room2);
    box(96, 176, 78, white, 0, 90, -4, scope, 5); box(88, 10, 70, grey, 0, 181, -4, scope, 3); box(100, 5, 82, dark, 0, 2.5, -4, scope, 1);
    box(34, 92, 3, black, 14, 122, 35.6, scope, 3); box(1, 168, 1, grey, -10, 90, 35.4, scope, 0.3); box(1, 168, 1, grey, 38, 90, 35.4, scope, 0.3);
    box(36, 40, 5, grey, 14, 52, 36, scope, 3); box(22, 24, 2, dark, 14, 52, 38.4, scope, 2);                              // the door for the cassette
    var lampMat = new T.MeshBasicMaterial({ color: 0xe3b341 }); box(34, 1.6, 0.8, lampMat, 14, 76, 38.4, scope, 0.3);
    var capsule = group(14, 52, 100, scope); cyl(6.4, 11, steel, 0, 0, 0, capsule); cyl(6.8, 2, mat(0xd9a93a, 0.4, 0.5), 0, 5.6, 0, capsule); cyl(2, 4, dark, 0, 8.4, 0, capsule); capsule.visible = false;
    box(40, 26, 3, black, -58, 96, 20, scope); solid(new T.PlaneGeometry(36, 22), new T.MeshBasicMaterial({ map: tex(720, 440, function (c, w, h) {
      c.fillStyle = '#0c2f38'; c.fillRect(0, 0, w, h); c.fillStyle = '#04090b'; c.fillRect(16, 52, w - 32, 318); c.fillStyle = '#e3b341'; c.fillRect(16, 16, 200, 20); c.fillStyle = '#7fd6a4'; c.fillRect(w - 60, 16, 44, 20);
      for (var i = 0; i < 15; i++) for (var j = 0; j < 15; j++) if (Math.hypot(i - 7, j - 7) < 7.2) { var g = 200 - i * 6 - j * 5; c.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')'; c.fillRect(w / 2 - 146 + i * 19.6, 64 + j * 19.6, 14, 14); }
      for (i = 0; i < 5; i++) { c.fillStyle = i ? '#1f5c6d' : '#e3b341'; c.fillRect(16 + i * 139, 384, 128, 42); }
    }), toneMapped: false }), -58, 96, 21.8, scope); box(84, 3, 34, grey, -60, 73, 32, scope, 0.8); box(30, 1.4, 10, black, -60, 75.4, 40, scope, 0.5); box(5, 1.8, 8, white, -38, 75.4, 40, scope, 0.8); box(5, 84, 5, dark, -58, 42, 16, scope);
    box(66, 2.4, 20, grey, -78, 52, -80); [[-100, 12, 0xe3b341], [-90, 9, 0xe4ebec], [-83, 14, 0x0b7485], [-74, 10, 0xe4ebec], [-60, 12, 0x3d7fc4]].forEach(function (b) { box(7.5, b[1], 12, mat(b[2], 0.6), b[0], 53.2 + b[1] / 2, -80); });
    lathe([[0, 0], [20, 0], [21, 3], [21, 44], [17, 54], [8, 60], [8, 68], [6.4, 68], [6.4, 58]], steel, -112, -76, -30); // liquid nitrogen
    cyl(7, 6, dark, -112, -7, -30);

    /* ---------- the plunge-freezer ---------- */
    var F = group(0, 0, 0);
    box(38, 4, 32, white, 0, 2, -3, F, 1.6); box(15, 50, 11, white, 0, 28, -13, F, 1.6); box(16.5, 11, 22, white, 0, 51.5, -5, F, 2); box(12, 0.7, 0.4, teal, 0, 48.5, 6.1, F, 0.2);
    box(3, 26, 0.6, steel, -4.4, 31, -7.2, F, 0.2); box(3, 26, 0.6, steel, 4.4, 31, -7.2, F, 0.2);
    pick(F, 'freezer');
    var chamber = group(0, 0, 2, F);                        // comes down around the tweezers
    box(15, 1.6, 13.6, grey, 0, 34, -0.4, chamber); box(15, 1.6, 4.4, grey, 0, 18.3, -5, chamber); box(15, 1.6, 4.4, grey, 0, 18.3, 4.2, chamber); box(5.4, 1.6, 6, grey, -4.8, 18.3, -0.4, chamber); box(5.4, 1.6, 6, grey, 4.8, 18.3, -0.4, chamber);
    [[-7, -6.6], [7, -6.6], [-7, 5.8], [7, 5.8]].forEach(function (p) { box(0.9, 15, 0.9, grey, p[0], 26.2, p[1], chamber, 0.3); });
    solid(new T.PlaneGeometry(13.4, 14.4), glass, 0, 26.2, 6, chamber); [-7.1, 7.1].forEach(function (x) { solid(new T.PlaneGeometry(12, 14.4), glass, x, 26.2, -0.4, chamber).rotation.y = Math.PI / 2; });
    cyl(1.1, 0.5, dark, 7.3, 25.4, 1.2, chamber).rotation.z = Math.PI / 2;                                                  // the port for the pipette
    var glowIn = new T.PointLight(0xe9fbff, 0.5, 30, 1); glowIn.position.set(3, 32, 3); chamber.add(glowIn);

    var arm = group(-7, HOME, 2, chamber); arm.position.set(-6, HOME, 0);                                                    // carries the filter paper
    var paperTex = tex(256, 256, function (c) { c.fillStyle = '#f7f5ee'; c.fillRect(0, 0, 256, 256); });
    cyl(2.9, 0.5, grey, 0, 0, 0, arm).rotation.z = Math.PI / 2; box(3, 0.9, 0.9, steel, -1.4, 0, 0, arm);
    var paperMat = new T.MeshStandardMaterial({ map: paperTex, roughness: 0.95 });
    var paper = solid(new T.CircleGeometry(2.8, 48), paperMat, 0.29, 0, 0, arm); paper.rotation.y = Math.PI / 2;

    var pool = group(0, 0, 2);                              // nitrogen bath with the ethane cup and the grid box in it
    pick(pool, 'ethane');
    lathe([[0, 4], [9, 4], [9.4, 4.6], [9.4, 13], [8.6, 13.4], [7.8, 13], [7.8, 5.4], [0, 5.4]], foam, 0, 0, 0, pool);
    var n2 = solid(new T.CircleGeometry(7.8, 48), mat(0xa9d3dd, 0.08, 0, { transparent: true, opacity: 0.55 }), 0, 11, 0, pool); n2.rotation.x = -Math.PI / 2;
    lathe([[0, 6], [2.5, 6], [2.5, 12.6], [2.2, 12.8], [2, 12.6], [2, 6.4], [0, 6.4]], steel, 0, 0, 0, pool);
    var ethMat = new T.MeshPhysicalMaterial({ color: 0x5fc4dc, roughness: 0.04, transparent: true, opacity: 0.62, clearcoat: 1 }), eth = solid(new T.CircleGeometry(2, 40), ethMat, 0, 12, 0, pool); eth.rotation.x = -Math.PI / 2;
    var ring = solid(new T.RingGeometry(0.86, 1, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }), 0, 12.03, 0, pool); ring.rotation.x = -Math.PI / 2;
    var store = group(4.7, 11.1, 0.6, pool); cyl(1.7, 1.2, mat(0xd9a93a, 0.4, 0.5), 0, 0, 0, store); [0, 1, 2, 3].forEach(function (i) { box(0.12, 0.1, 0.6, black, Math.cos(i * 1.571) * 0.95, 0.62, Math.sin(i * 1.571) * 0.95, store, 0.02).rotation.y = -i * 1.571; });

    /* the grid: 3 mm, copper bars and a foil with holes that are far too small to see here */
    var gridTex = tex(512, 512, function (c, s) {
      c.clearRect(0, 0, s, s); c.save(); c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 1, 0, 6.283); c.clip();
      c.fillStyle = 'rgba(150,120,80,0.5)'; c.fillRect(0, 0, s, s); c.fillStyle = '#c4703a';
      for (var i = 0; i < 17; i++) { c.fillRect(i * 32 - 4, 0, 8, s); c.fillRect(0, i * 32 - 4, s, 8); }
      c.restore(); c.strokeStyle = '#d98650'; c.lineWidth = 34; c.beginPath(); c.arc(s / 2, s / 2, s / 2 - 18, 0, 6.283); c.stroke();
    });
    var gridMat = new T.MeshStandardMaterial({ map: gridTex, metalness: 0.55, roughness: 0.38, transparent: true, side: T.DoubleSide, alphaTest: 0.05 });
    function makeGrid(parent) { return new T.Mesh(new T.CircleGeometry(0.15, 48), gridMat.clone()); }

    var hand = group(0, HOME, 2);                           // rod, tweezers and the grid between their tips
    cyl(0.45, 30, steel, 0, 25.5, 0, hand); box(1.6, 2.2, 1.6, dark, 0, 10.6, 0, hand);
    function prongs(parent, m) { [-1, 1].forEach(function (s) { var g = new T.CylinderGeometry(0.22, 0.012, 9.9, 10); g.scale(1, 1, 0.5); var p = solid(g, m, s * 0.115, 5, 0, parent); p.rotation.z = -s * 0.022; }); }
    prongs(hand, steel);
    var held = put(makeGrid(), 0, -0.05, 0, hand); held.rotation.y = Math.PI / 2;
    var dropMat = new T.MeshPhysicalMaterial({ color: 0xcdf2fb, roughness: 0.02, transparent: true, opacity: 0.5, clearcoat: 1, depthWrite: false });
    var drop = solid(new T.SphereGeometry(0.128, 40, 28), dropMat, 0.004, -0.05, 0, hand);
    var filmMat = new T.MeshPhysicalMaterial({ color: 0x9fe4f3, roughness: 0.02, transparent: true, opacity: 0, clearcoat: 1, side: T.DoubleSide, depthWrite: false });
    var film = put(new T.Mesh(new T.CircleGeometry(0.128, 40), filmMat), 0.006, -0.05, 0, hand); film.rotation.y = Math.PI / 2;

    /* ---------- the other things on the bench ---------- */
    var G = group(-46, 0, -4); pick(box(28, 13, 25, white, 0, 6.5, 0, G, 1.6), 'glow'); box(24, 0.6, 0.4, teal, 0, 11, 12.5, G, 0.2);
    cyl(9, 1, dark, 0, 13.4, 0, G); cyl(8, 7, glass, 0, 17.2, 0, G, 8, true); cyl(8.6, 1.3, steel, 0, 21.2, 0, G); cyl(3, 1.5, dark, 0, 22.5, 0, G);
    box(6, 0.2, 2.4, mat(0xd6eef2, 0.1, 0, { transparent: true, opacity: 0.5 }), 0, 14.1, 0, G, 0.05);
    [-1.5, 0, 1.5].forEach(function (x) { var m = makeGrid(); m.scale.setScalar(2); m.rotation.x = -Math.PI / 2; put(m, x, 14.24, 0, G); });
    var knob = cyl(1.4, 1, dark, 9, 6, 12.8, G); knob.rotation.x = Math.PI / 2;
    var dial = solid(new T.PlaneGeometry(9, 4.4), new T.MeshBasicMaterial({ color: 0x0a2c35 }), -5, 6.2, 12.55, G);
    var plasmaMat = new T.MeshBasicMaterial({ color: 0xb06cff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    [7.4, 5.4, 3.2].forEach(function (r) { solid(new T.CylinderGeometry(r, r, 6.2, 40), plasmaMat, 0, 17, 0, G); });
    var plasma = new T.PointLight(0xa35cff, 0, 90, 1.2); plasma.position.set(0, 17, 0); G.add(plasma); G.traverse(function (m) { m.userData.pick = 'glow'; });

    var tablet = group(33, 0, 7); tablet.rotation.x = -0.5; tablet.position.y = 8;
    box(21, 14.5, 1.4, dark, 0, 0, 0, tablet, 1.2); box(3, 10, 5, dark, 0, -5, -4, tablet);
    var screenTex = tex(640, 420, function () {}), screen = solid(new T.PlaneGeometry(19, 12.5), new T.MeshBasicMaterial({ map: screenTex, toneMapped: false }), 0, 0, 0.75, tablet); pick(tablet, 'screen');

    var dish = group(24, 0, 21); cyl(3.6, 0.12, mat(0xb9c3c2, 0.95), 0, 0.2, 0, dish); lathe([[0, 0], [4, 0], [4, 1.1], [3.9, 1.1], [3.9, 0.12], [0, 0.12]], glass, 0, 0, 0, dish);
    var lying = makeGrid(); lying.rotation.x = -Math.PI / 2; put(lying, 0, 0.275, 0, dish);
    [[0.6, 0.22], [-0.55, -0.3], [-0.42, 0.42]].forEach(function (p) { var m = makeGrid(); m.rotation.x = -Math.PI / 2; m.rotation.z = p[0]; put(m, p[0], 0.275, p[1], dish); });
    pick(dish, 'dish');
    var tw = group(24, 3, 21); tw.rotation.set(-0.45, 0, -0.75); prongs(tw, steel); box(0.5, 5, 0.35, steel, 0, 12, 0, tw, 0.12); tw.visible = false;

    /* the cold box where grids are clipped into their rings and put into the cassette */
    var cb = group(64, 0, 14); lathe([[0, 0], [10.4, 0], [11, 0.8], [11, 6.6], [10.2, 7.2], [9.6, 6.8], [9.6, 1.2], [0, 1.2]], foam, 0, 0, 0, cb);
    var n3 = solid(new T.CircleGeometry(9.6, 48), mat(0xa9d3dd, 0.08, 0, { transparent: true, opacity: 0.55 }), 0, 3.4, 0, cb); n3.rotation.x = -Math.PI / 2;
    cyl(1.5, 2.6, dark, -4, 2.5, 1.5, cb); cyl(0.3, 0.5, steel, -4, 4, 1.5, cb);
    var POST = [-4, 4.27, 1.5], SLOT = [-1.2, 5.33, 0.62], gold = mat(0xe0ab3a, 0.32, 0.7), silver = mat(0xdfe7ea, 0.2, 0.9), cblue = mat(0x1f6fd0, 0.35, 0.2);   // the C-ring is blue so that it can be told from the ring
    function hoop(r, t, m, arc) { var h = new T.Mesh(new T.TorusGeometry(r, t, 12, 56, arc || 6.2832), m); h.rotation.x = Math.PI / 2; h.castShadow = true; return h; }
    var clip = group(POST[0], POST[1], POST[2], cb), clipGrid = makeGrid(), cclip = hoop(0.142, 0.017, cblue, 5.6); clip.add(hoop(0.172, 0.026, gold));       // ring, grid and C-clip, one on the other
    clipGrid.rotation.x = -Math.PI / 2; put(clipGrid, 0, 0, 0, clip); put(cclip, 0, 0.026, 0, clip);
    var twC = group(0, 0, 0, cb); prongs(twC, steel); twC.rotation.set(-0.3, 0, -0.75);
    var tool = group(0, 0, 0, cb); cyl(0.17, 1.6, silver, 0, 0.8, 0, tool); cyl(0.42, 3.4, dark, 0, 3.3, 0, tool); cyl(0.46, 0.4, teal, 0, 1.7, 0, tool); put(hoop(0.142, 0.017, cblue, 5.6), 0, -0.01, 0, tool);
    var cring = tool.children[3], mouth = solid(new T.CircleGeometry(0.125, 32), black, 0, -0.002, 0, tool); mouth.rotation.x = Math.PI / 2; var TOOL = [-6.6, 4.3, -1.2], SHOW = [-4.1, 6.05, 2.4], TILT = -1.25, TURN = 0.7;           // SHOW: held up, with its open end towards us
    var cas = group(0, 0, 0, cb); box(1.5, 3.9, 1.5, steel, -1.2, 4, -0.2, cas, 0.15); box(0.5, 1.4, 0.5, dark, -1.2, 6.5, -0.2, cas, 0.1);
    var others = group(0, 0, 0, cas);
    for (var sl = 0; sl < 12; sl++) { box(0.62, 0.075, 0.1, black, -1.2, 2.35 + sl * 0.27, 0.56, cas, 0.02); if (sl < 11) put(hoop(0.172, 0.026, gold), -1.2, 2.35 + sl * 0.27, 0.5, others); }
    var mine = put(hoop(0.172, 0.026, gold), -1.2, SLOT[1], 0.5, cas);

    /* the NanoCab: a small insulated can that carries the cassette to the microscope */
    var cab = group(82, 0, 13); lathe([[0, 0], [4.4, 0], [4.8, 0.5], [4.8, 9.4], [4.4, 9.8], [3.4, 9.8], [3.4, 1.4], [0, 1.4]], steel, 0, 0, 0, cab); cyl(4.86, 1.2, gold, 0, 7.6, 0, cab, 4.86, true);
    var n4 = solid(new T.CircleGeometry(3.4, 40), mat(0xa9d3dd, 0.08, 0, { transparent: true, opacity: 0.6 }), 0, 7.8, 0, cab); n4.rotation.x = -Math.PI / 2;
    var lid = group(0, 0, 0, cab); cyl(4.9, 1.3, dark, 0, 0.65, 0, lid); cyl(1.1, 1.2, teal, 0, 1.8, 0, lid);
    var CASIN = [82 - 64 + 1.2, 1.4, 13 - 14 + 0.2];        // where the cassette stands in the can, seen from the cold box

    /* inside the autoloader: a set of its own, far away from the room */
    var ins = group(400, 0, 0), bulb = new T.PointLight(0xdff5ff, 1.25, 70, 1); bulb.position.set(1, 13, 17); ins.add(bulb);
    box(170, 110, 2, mat(0x123a45, 0.85), 0, 0, -11, ins, 0.2); box(170, 2, 60, mat(0x0d2a33, 0.6), 0, -9, 14, ins, 0.2);
    box(3.4, 11.6, 3.4, steel, -7.4, -2, 0, ins, 0.3);
    function big() { var g = group(0, 0, 0, ins), m = makeGrid(); m.scale.setScalar(7.6); m.rotation.x = -Math.PI / 2; g.add(m); g.add(hoop(1.28, 0.17, gold)); return g; }
    for (sl = 0; sl < 8; sl++) { box(0.2, 0.42, 2.9, black, -5.72, -6.4 + sl * 1.3, 0, ins, 0.05); if (sl < 7) big().position.set(-5.7, -6.4 + sl * 1.3, 0); }
    var ONE = 2.7, load1 = big();
    cyl(1.1, 15, white, 0, -1.6, -3.2, ins); var arm2 = group(0, ONE, -3.2, ins); box(2.6, 1.5, 2.6, teal, 0, 0, 0, arm2, 0.3); var slide = group(0, 0, 0, arm2); box(4.6, 0.42, 0.8, silver, 1.2, 0, 0, slide, 0.1); [-0.34, 0.34].forEach(function (z) { box(1.3, 0.16, 0.2, silver, 3.9, 0, z, slide, 0.05); });
    [[8.2, 6], [-3, 6]].forEach(function (p) { cyl(3, p[1], white, 6.6, p[0], 0, ins, p[0] > 0 ? 2.1 : 3); }); cyl(3.2, 0.7, teal, 6.6, 0.4, 0, ins); cyl(3.2, 0.7, teal, 6.6, 5, 0, ins, 2.6);
    var beamMat = new T.MeshBasicMaterial({ color: 0x8df0ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }); cyl(1, 5, beamMat, 6.6, 2.8, 0, ins, 0.5); cyl(0.5, 5, beamMat, 6.6, 2.8, 0, ins, 0.25);
    /* the arm turns from the cassette (1) to the column (0) and reaches out (0..1); held: it carries grid 1 */
    var arms = { turn: 1, out: 0, held: false };
    function armTo() {
      var a = Math.PI * arms.turn * -1 + (1 - arms.turn) * 0; arm2.rotation.y = a - (arms.turn - 0.5) * 2 * 0.51; slide.position.x = arms.out * 2.9;
      if (arms.held) { var r = 4.5 + arms.out * 2.9; load1.position.set(Math.cos(arm2.rotation.y) * r, ONE, -3.2 - Math.sin(arm2.rotation.y) * r); }
    }

    /* the 3D map: a set of its own as well */
    var shelf = group(800, 0, 0), map = null; box(700, 600, 2, mat(0x0f3a46, 0.95), 0, 0, -60, shelf, 0.2);
    if (shell) { shell.T = T; shell.parent = shelf; shell.calm = calm; shell.run = function (a, b, c) { run(a, b, c); }; map = new root.Shell(shell); }
    var builder = shell ? new root.Builder({ T: T, parent: shelf, data: shell.model, geometry: map.geometry, turns: map.turns, run: shell.run, calm: calm }) : null; this.builder = builder;
    this.map = map; R.localClippingEnabled = true;

    function makeHand() {                                   // a blue glove, curled around whatever it holds along y
      var h = group(0, 0, 0), palm = solid(new T.SphereGeometry(1, 24, 18), glove, 0.5, 0, -2.6, h); palm.scale.set(2.5, 4.1, 2); h.remove(palm); h.add(palm);
      function seg(a, b, r) { var d = new T.Vector3().subVectors(b, a), m = cyl(r, d.length(), glove, 0, 0, 0, h, r * 0.94, true, 14); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); solid(new T.SphereGeometry(r, 14, 10), glove, b.x, b.y, b.z, h); }
      [2.7, 0.95, -0.8, -2.4].forEach(function (y, i) { var r = 0.82 - i * 0.05, p = [[2.5, y, -2.4], [2.9, y - 0.1, -0.1], [1.2, y - 0.2, 1.45], [-0.6, y - 0.25, 1.2]].map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }); solid(new T.SphereGeometry(r, 14, 10), glove, p[0].x, p[0].y, p[0].z, h); for (var k = 0; k < 3; k++) seg(p[k], p[k + 1], r); });
      var th = [[-1.4, 0.4, -3], [-2.2, 3, -1.4], [-0.9, 5.2, 0.4]].map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }); seg(th[0], th[1], 0.98); seg(th[1], th[2], 0.86);
      seg(new T.Vector3(0.4, -1, -3), new T.Vector3(-0.4, 0, -8.5), 1.9); seg(new T.Vector3(-0.4, 0, -8.5), new T.Vector3(-4, 5, -34), 2.9);
      return h;
    }
    var pip = group(20, 30, 14); cyl(0.035, 5, mat(0xd5f3f8, 0.2, 0, { transparent: true, opacity: 0.75 }), 0, 2.5, 0, pip, 0.33, false, 20); cyl(0.42, 7, white, 0, 8.5, 0, pip, 0.6); cyl(1.05, 11, white, 0, 17.4, 0, pip, 1.2); cyl(1.1, 1.6, teal, 0, 23.6, 0, pip); cyl(0.5, 2.6, dark, 0, 25.4, 0, pip); box(1.2, 3, 0.2, black, 0, 18.5, 1.12, pip, 0.05);
    var ph = makeHand(); ph.position.set(0, 16.5, 0); ph.rotation.y = 3.84; pip.add(ph); pip.visible = false;
    var th = makeHand(); th.scale.setScalar(0.85); th.position.set(0, 13, 0); tw.add(th);

    /* ---------- cold vapour ---------- */
    var puff = tex(64, 64, function (c) { var g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    var fog = []; for (var i = 0; i < 46; i++) { var sp = new T.Sprite(new T.SpriteMaterial({ map: puff, color: 0xcdeef5, transparent: true, opacity: 0, depthWrite: false })); sp.userData = { a: i * 2.4, t: i / 46, v: 0.1 + (i % 7) * 0.012 }; S.add(sp); fog.push(sp); }
    var cold = 1, burst = 0, boxFog = 0;
    function vapour(dt, now) {
      fog.forEach(function (s, i) {
        var u = s.userData; u.t = (u.t + dt * u.v) % 1;
        var r = 2.5 + u.t * 9.5, y = 12.6 + Math.sin(u.t * 3.14) * 1.7 - Math.max(0, u.t - 0.6) * 20;
        s.position.set(Math.cos(u.a + now * 0.05) * r, y, 2 + Math.sin(u.a + now * 0.05) * r * 0.9); s.scale.setScalar(3 + u.t * 6 + burst * 2); if (boxFog && i % 2) s.position.set(64 + Math.cos(u.a) * r, 4 + Math.sin(u.t * 3.14) * 2.4, 14 + Math.sin(u.a) * r);
        s.material.opacity = cold * Math.sin(u.t * 3.14) * (0.13 + burst * 0.12);
      });
    }

    /* ---------- moving ---------- */
    var acts = [], eye = new T.Vector3(), aim = new T.Vector3(), fov = 45, look = { x: 0, y: 0, tx: 0, ty: 0 }, dead = false;
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    /* run step(0..1) over some seconds, then then(). Calm viewers get the end at once. */
    function run(sec, step, then, linear) {
      if (calm()) { step(1); if (then) then(); return; }
      acts.push({ t: 0, sec: sec, step: step, then: then, linear: linear });
    }
    var spot = 'room';
    function set(name) { var s = SPOTS[name]; eye.set(s[0][0], s[0][1], s[0][2]); aim.set(s[1][0], s[1][1], s[1][2]); fov = s[2]; spot = name; }
    function goTo(name, sec, then) {
      var s = SPOTS[name], e0 = eye.clone(), a0 = aim.clone(), f0 = fov, e1 = new T.Vector3().fromArray(s[0]), a1 = new T.Vector3().fromArray(s[1]);
      look.tx = look.ty = 0; spot = name;
      run(sec === undefined ? 1.5 : sec, function (k) { eye.lerpVectors(e0, e1, k); aim.lerpVectors(a0, a1, k); fov = f0 + (s[2] - f0) * k; }, then);
    }
    function num(from, to, sec, f, then, linear) { run(sec, function (k) { f(from + (to - from) * k); }, then, linear); }

    var W = 0, H = 0;
    function fit() { var w = canvas.parentNode.clientWidth, h = canvas.parentNode.clientHeight; if (w === W && h === H || !w || !h) return; W = w; H = h; R.setSize(w, h, false); cam.aspect = w / h; }
    var hots = [];
    function hot(list) {                                    // gold buttons and white labels that float over things
      labels.textContent = '';
      hots = list.map(function (h) {
        var b = document.createElement(h.tag ? 'span' : 'button'); b.className = h.tag ? 'tag' : 'hot'; b.textContent = h.label;
        if (!h.tag) { b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.onclick = h.act; }
        labels.appendChild(b); return { b: b, at: new T.Vector3().fromArray(h.at), act: h.act, id: h.id, tag: h.tag };
      });
      return hots.map(function (h) { return h.b; });
    }
    /* a slow phone first loses the fine pixels, then the shadows and the finest map; the tests give a ratio and get the lightest */
    var slow = 0, level = 0;
    this.speed = 1; this.pad = 0; this.head = 0; var pad = 0;
    this.lighter = function (ratio) { level = ratio ? 2 : level + 1; if (level === 1) R.setPixelRatio(1); else { R.setPixelRatio(ratio || 0.8); lamp.castShadow = false; if (map) map.slim(ratio ? 0 : 2); } W = 0; };
    var v = new T.Vector3(), last = 0;
    function frame(ms) {
      if (dead) return; requestAnimationFrame(frame);
      var gap = ms - last, dt = Math.min(0.1, gap / 1000) * self.speed; last = ms;
      if (document.hidden || self.paused) return;
      if (gap < 500) { slow += ((gap > 42 ? 1 : 0) - slow) * 0.03; if (slow > 0.75 && level < 2) { slow = 0; self.lighter(); } }
      acts.slice().forEach(function (a) {
        a.t = Math.min(1, a.t + dt / a.sec); a.step(a.linear ? a.t : ease(a.t));
        if (a.t >= 1) { acts.splice(acts.indexOf(a), 1); if (a.then) a.then(); }
      });
      fit(); if (!W) return;
      look.x += (look.tx - look.x) * 0.16; look.y += (look.ty - look.y) * 0.16;
      cam.position.copy(eye); cam.lookAt(aim); cam.rotateOnWorldAxis(new T.Vector3(0, 1, 0), look.x); cam.rotateX(look.y);
      /* the free part of the screen lies between the bar on top and the bubble below: fit the view to that, and let the rest show more room */
      pad += (self.pad - pad) * Math.min(1, dt * 7); if (calm()) pad = self.pad;
      var free = Math.max(H * 0.25, H - pad - self.head), a = W / free;
      var half = Math.tan(fov * Math.PI / 360) * (a < 1.25 ? Math.min(1.7, 1.25 / a) : 1) * H / free;
      cam.fov = Math.min(100, 2 * Math.atan(half) * 180 / Math.PI);
      cam.setViewOffset(W, H, 0, H / 2 - (self.head + free / 2), W, H);
      var far = spot === 'map' || spot === 'idea'; bulb.position.x = far ? 408 : 1; shelf.visible = far; if (map && far) { map.tick(dt); builder.tick(dt); }
      burst *= 0.97; if (!calm()) vapour(dt, ms / 1000);
      R.render(S, cam);
      hots.forEach(function (h) {
        v.copy(h.at).project(cam); var on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; h.b.style.visibility = on ? '' : 'hidden';
        var x = Math.max(h.b.offsetWidth / 2 + 8, Math.min(W - h.b.offsetWidth / 2 - 8, (v.x + 1) / 2 * W)), y = Math.max(self.head + 26, Math.min(H - self.pad - 26, (1 - v.y) / 2 * H - (h.tag ? h.b.offsetHeight / 2 + 9 : 0))); h.b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%)';
      });
    }

    /* drag to look around, tap to use */
    var down = null, ray = new T.Raycaster();
    canvas.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY, lx: look.tx, ly: look.ty, far: 0 }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', function (e) {
      if (down && map && (spot === 'map' || spot === 'idea')) { (builder.shows() ? builder : map).turn(e.clientX - (down.px || down.x), e.clientY - (down.py || down.y)); down.px = e.clientX; down.py = e.clientY; down.far = 99; return; }
      if (!down) return; var dx = e.clientX - down.x, dy = e.clientY - down.y; down.far = Math.max(down.far, Math.hypot(dx, dy));
      var k = cam.fov / 60; look.tx = Math.max(-1.1 * k, Math.min(1.1 * k, down.lx + dx * 0.0042 * k)); look.ty = Math.max(-0.5 * k, Math.min(0.45 * k, down.ly + dy * 0.0042 * k));
    });
    function up(e) {
      var d = down; down = null; if (!d || d.far > 7 || e.type !== 'pointerup') return;
      var b = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, cam);
      var hit = ray.intersectObjects(S.children, true).filter(function (h) { return h.object.userData.pick; })[0];
      if (hit) hots.some(function (h) { if (h.act) { h.act(); return true; } });
    }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

    /* ---------- what the game can ask for ---------- */
    function stain(k) { var c = paperTex.canvas.getContext('2d'); c.fillStyle = '#f7f5ee'; c.fillRect(0, 0, 256, 256); if (k > 0) { var r = 8 + 34 * Math.sqrt(k), g = c.createRadialGradient(128, 128, 0, 128, 128, r); g.addColorStop(0, '#b3d3d8'); g.addColorStop(0.85, '#c3dcdf'); g.addColorStop(1, 'rgba(195,220,223,0)'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, r, 0, 6.283); c.fill(); } paperTex.needsUpdate = true; }
    function water(k) { drop.visible = k > 0.03; drop.scale.set(Math.max(0.03, 0.5 * k), 0.98, 0.98); }
    /* a picture of the map for the cards: 'fine', 'blob' or 'stretched' */
    var album = {};
    this.photo = function (what) {
      if (!map) return null; if (album[what]) return album[what];
      var c = document.createElement('canvas'), n = 440, look = new T.PerspectiveCamera(30, 1, 1, 400), was = map.level(), q = map.ball.quaternion.clone(), sc = map.ball.scale.clone(), bx = bulb.position.x, ratio = R.getPixelRatio(), sv = shelf.visible, bq = builder.ball.quaternion.clone(), piece = { fitok: {}, slipped: { slip: 1 }, turnok: {}, turnbad: { turn: true } }[what]; c.width = c.height = n;
      builder.put(piece ? { show: 'zoom', slip: piece.slip, turn: piece.turn } : null); if (piece) builder.ball.quaternion.copy(builder.view);
      map.colour(false); map.put(piece ? null : { level: what === 'fine' ? 3 : what === 'blob' ? 0 : what === 'rods' ? 1 : 2 }); map.ball.quaternion.setFromEuler(new T.Euler(0.35, 0.5, 0)); if (what === 'stretched') map.stretch(1.55);
      bulb.position.x = 408; shelf.visible = true; look.position.set(800, 3, what === 'stretched' ? 38 : piece ? (what.indexOf('turn') ? 27 : 15) : 29); look.lookAt(800, 0, 0); R.setPixelRatio(1); R.setSize(n, n, false); R.render(S, look); c.getContext('2d').drawImage(canvas, 0, 0);
      R.setPixelRatio(ratio); W = 0; bulb.position.x = bx; shelf.visible = sv; map.put(was < 0 ? null : { level: was }); map.ball.quaternion.copy(q); map.ball.scale.copy(sc); builder.put(self.build); builder.ball.quaternion.copy(bq); return album[what] = c;
    };
    this.set = set; this.goTo = goTo; this.hot = hot;
    this.spot = function () { return spot; };
    this.busy = function () { return acts.length > 0; };
    this.screen = function (paint) { paint(screenTex.canvas.getContext('2d'), 640, 420); screenTex.needsUpdate = true; };
    this.ethane = function (temp) { var solidEth = temp <= -183.2; ethMat.opacity = solidEth ? 0.95 : 0.62; ethMat.roughness = solidEth ? 0.7 : 0.04; ethMat.color.set(solidEth ? 0xe6f3f6 : 0x5fc4dc).convertSRGBToLinear(); cold = 0.5 + 0.7 * Math.min(1, (-temp - 100) / 80); };
    /* put everything where it belongs at the start of a step */
    this.pose = function (o) {
      acts.length = 0; chamber.position.y = o.closed ? 0 : 10; if (o.pool) num(0, 10, 1.2, function (y) { chamber.position.y = y; }); arm.position.x = -6; stain(0); hand.position.set(0, HOME, 2);
      held.visible = !!o.held; lying.visible = true; drop.visible = false; filmMat.opacity = 0; pip.visible = tw.visible = false; plasmaMat.opacity = 0; plasma.intensity = 0; burst = 0; ring.material.opacity = 0;
      gearPose(o.gear || 0); if (o.pipette) { pip.visible = true; pip.rotation.z = -0.95; pip.position.set(0.2, HOME - 0.02, 2); } if (o.drop) water(1); if (o.pool) hand.position.y = POOL;
    };
    this.glow = function (then) { run(4.2, function (k) { var a = Math.min(1, k * 6, (1 - k) * 6) * (0.88 + 0.12 * Math.sin(k * 90)); plasmaMat.opacity = 0.2 * a; plasma.intensity = 2.6 * a; }, then, true); };
    this.hover = function () { tw.visible = true; tw.position.set(24.32, 0.62, 21); };
    this.pick = function (then) {
      var x = 24, z = 21.13, from = tw.position.clone(); tw.visible = true;
      run(0.9, function (k) { tw.position.set(from.x + (x - from.x) * k, from.y + (0.3 - from.y) * k, from.z + (z - from.z) * k); }, function () {
        run(1, function (k) { tw.position.y = 0.3 + k * 5; lying.position.y = 0.275 + k * 5; }, function () {
          lying.position.y = 0.275; lying.visible = false; tw.visible = false; held.visible = true;
          goTo('freezer', 1.6, function () { num(10, 0, 1.5, function (y) { chamber.position.y = y; }, then); });
        });
      });
    };
    this.pipette = function (then) {
      pip.visible = true; pip.rotation.z = -0.95;
      var a = new T.Vector3(10, 30, 6), b = new T.Vector3(0.2, HOME - 0.02, 2);
      run(2, function (k) { pip.position.lerpVectors(a, b, k); }, function () {
        goTo('grid', 1.5, function () {
          run(1.3, function (k) { water(k); }, function () { run(1.1, function (k) { pip.position.lerpVectors(b, a, k); }, function () { pip.visible = false; if (then) then(); }); });
        });
      });
    };
    /* blot for some seconds, wait, then drop into the ethane. tick(phase, 0..1) lets the panel follow along */
    this.blotAndPlunge = function (sec, wait, tick, then) {
      goTo('grid', 1.8, function () {
        num(-6, -0.31, 0.9, function (x) { arm.position.x = x; }, function () {
          run(sec, function (k) { var q = Math.pow(1 - k, 1.6); water(q); stain(k); filmMat.opacity = 0.3 * k; tick('blot', k); }, function () {
            num(-0.31, -6, 0.35, function (x) { arm.position.x = x; });
            run(wait, function (k) { drop.visible = false; tick('wait', k); }, function () {
              goTo('splash', 0.9, function () {
                tick('plunge', 0);
                run(2.4, function (k) { hand.position.y = HOME + (POOL - HOME) * k * k; if (k > 0.94) burst = 1; }, function () {
                  tick('plunge', 1); filmMat.opacity = 0.2;
                  run(1.6, function (k) { ring.scale.setScalar(0.3 + k * 1.6); ring.material.opacity = 0.55 * (1 - k); }, then, true);
                }, true);
              });
            }, true);
          }, true);
        });
      });
    };
    this.stow = function (then) {
      function down() { run(1.5, function (k) { hand.position.x = 4.7 * k + 0; hand.position.z = 2 + 0.6 * k; hand.position.y = 13.4; }, function () { num(13.4, 12, 0.9, function (y) { hand.position.y = y; }, function () { held.visible = false; filmMat.opacity = 0; num(12, HOME, 1, function (y) { hand.position.y = y; }, then); }); }); }
      num(POOL, 13.4, 0.8, function (y) { hand.position.y = y; }, down);
    };
    /* the colours above are written as they look on a screen; the light is computed in linear colour */
    function lin(c) { return c.convertSRGBToLinear(); }
    function inside(o, g) { for (; o; o = o.parent) if (o === g) return true; return false; }
    var seen = []; S.traverse(function (o) { var m = o.material; if (m && m.color && seen.indexOf(m) < 0 && !(map && (inside(o, map.ball) || inside(o, builder.ball)))) { seen.push(m); lin(m.color); } });
    lin(S.background); lin(S.fog.color);
    /* clipping and loading. n: how many of the nine movements below are done */
    var geared = 0; this.gearDone = function () { return geared; };
    function gearPose(n) {
      geared = n; boxFog = n > 1 && n < 8 ? 1 : 0;
      n3.position.y = n > 1 ? 3.4 : 1.3; others.visible = n > 1;                                                        // liquid nitrogen in the box, and grids only when it is cold
      clip.visible = n < 6; clip.position.set(POST[0], POST[1], POST[2]); clip.rotation.x = 0; clipGrid.visible = n > 1; clipGrid.position.y = n > 2 ? 0.012 : 1.25; clipGrid.position.x = n > 2 ? 0 : 0.35; cclip.visible = n > 3;
      twC.visible = n === 2; twC.position.set(POST[0] + 0.48, POST[1] + 1.25, POST[2]);
      var p = n ? TOOL : SHOW; tool.position.set(p[0], p[1], p[2]); tool.rotation.set(n ? 0 : TILT, 0, n ? 0 : TURN); cring.visible = n < 4; cring.position.y = n ? -0.01 : -0.85;
      mine.visible = n > 5; if (n > 6) cas.position.set(CASIN[0], CASIN[1], CASIN[2]); else cas.position.set(0, 0, 0); if (n > 6) lid.position.set(0, 9.8, 0); else lid.position.set(-1, 0, 11);
      cab.visible = n < 8; cas.visible = n < 8; capsule.visible = n > 7; capsule.position.z = 47; lampMat.color.set(n > 7 ? 0x7fd6a4 : 0xe3b341).convertSRGBToLinear();
      arms.turn = n > 8 ? 0 : 1; arms.out = 0; arms.held = false; load1.position.set(n > 8 ? 6.6 : -5.7, ONE, 0); beamMat.opacity = n > 8 ? 0.3 : 0; armTo();
    }
    gearPose(0);
    function wait(sec, then) { run(sec, function () {}, then); }
    function glide(o, p, sec, then) { var a = o.position.clone(), b = new T.Vector3().fromArray(p); run(sec, function (k) { o.position.lerpVectors(a, b, k); }, then); }
    this.gear = {
      clipper: function (then) {                            // the C-ring goes into the open end of the clipper
        run(1.5, function (k) { cring.position.y = -0.85 + 0.84 * k; }, function () { wait(0.7, function () { num(1, 0, 1, function (k) { tool.rotation.set(TILT * k, 0, TURN * k); }); glide(tool, TOOL, 1.2, then); }); });
      },
      cool: function (then) { burst = 1; run(2.4, function (k) { n3.position.y = 1.3 + 2.1 * k; boxFog = Math.min(1, k * 2); }, function () { others.visible = clipGrid.visible = twC.visible = true; if (then) then(); }); },
      lay: function (then) {
        run(1.4, function (k) { clipGrid.position.set(0.35 * (1 - k), 1.25 + (0.012 - 1.25) * k, 0); twC.position.set(POST[0] + 0.48 - 0.35 * k, POST[1] + 1.25 - 1.238 * k, POST[2]); }, function () { glide(twC, [POST[0] + 3, POST[1] + 5, POST[2]], 0.9, function () { twC.visible = false; if (then) then(); }); });
      },
      press: function (then) {
        glide(tool, [POST[0], POST[1] + 1.1, POST[2]], 1.2, function () { glide(tool, [POST[0], POST[1] + 0.035, POST[2]], 0.6, function () {
          cclip.visible = true; cring.visible = false; wait(0.4, function () { glide(tool, [POST[0], POST[1] + 2.4, POST[2]], 0.8, function () { glide(tool, TOOL, 0.7, then); }); });
        }); });
      },
      flip: function (then) { num(POST[1], POST[1] + 0.75, 0.6, function (y) { clip.position.y = y; }, function () { num(0, Math.PI * 2, 2.2, function (a) { clip.rotation.x = a; }, function () { clip.rotation.x = 0; num(POST[1] + 0.75, POST[1], 0.5, function (y) { clip.position.y = y; }, then); }); }); },
      slot: function (then) {
        glide(clip, [POST[0], POST[1] + 2.4, POST[2]], 0.8, function () { glide(clip, [SLOT[0], SLOT[1], SLOT[2] + 0.7], 1.2, function () { glide(clip, [SLOT[0], SLOT[1], 0.5], 0.7, function () { clip.visible = false; mine.visible = true; wait(0.4, then); }); }); });
      },
      cab: function (then) { glide(cas, [0, 9, 0], 1.1, function () { glide(cas, [CASIN[0], 9, CASIN[2]], 1.4, function () { glide(cas, CASIN, 1.1, function () { glide(lid, [0, 13, 5], 0.7, function () { glide(lid, [0, 9.8, 0], 0.7, then); }); }); }); }); },
      dock: function (then) { goTo('scope', 1.8, function () { cab.visible = cas.visible = false; capsule.visible = true; num(110, 47, 2, function (z) { capsule.position.z = z; }, function () { lampMat.color.set(0x7fd6a4).convertSRGBToLinear(); wait(0.9, then); }); }); },
      arm: function (then) {
        function out(a, b, next) { num(a, b, 0.8, function (v) { arms.out = v; armTo(); }, next); }
        out(0, 1, function () { arms.held = true; armTo(); out(1, 0, function () { num(1, 0, 1.5, function (v) { arms.turn = v; armTo(); }, function () { out(0, 1, function () { arms.held = false; load1.position.set(6.6, ONE, 0); out(1, 0, function () { run(1.2, function (k) { beamMat.opacity = 0.3 * k; }, function () { wait(0.6, then); }); }); }); }); }); });
      }
    };
    Object.keys(this.gear).forEach(function (k, i) { var f = self.gear[k]; self.gear[k] = function (then) { f(function () { geared = i + 1; if (then) then(); }); }; });

    set('room'); requestAnimationFrame(frame);
  }
  root.Room = Room;
})(this);
