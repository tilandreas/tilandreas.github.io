/* FPLC 3D trainer: the stylised instrument, built from simple shapes. Needs three.js r128 as the global THREE.
   Lengths are roughly centimetres. Module positions follow the "typical configuration" figure of the instrument
   manual; port positions on the valve heads are schematic. */
(function (root) {
  'use strict';
  var T = root.THREE;                                                 // read again when the instrument is built: the library may arrive late
  function V3(x, y, z) { return new T.Vector3(x, y, z); }
  function toV3(p) { return p.isVector3 ? p : new T.Vector3(p[0], p[1], p[2]); }

  var C = {
    body: 0xf4f7f8, shade: 0xe3eaed, plate: 0xd4dee3, dark: 0x30444f, darker: 0x1f2d35, steel: 0x9fb0b9, fit: 0x71858f,
    bench: 0xdde5e8, benchBody: 0xc6d1d7, glass: 0xe2eef2, gold: 0xe3b341, teal: 0x0b7485, deep: 0x0c2f38, edge: 0x9aabb4
  };
  /* what the liquids look like; the three species colours are the chart colours */
  var LIQ = { air: [231, 237, 240], water: [176, 212, 232], buffer: [128, 196, 203], b: [0, 184, 148], eth: [170, 182, 189],
    1: [37, 125, 224], 2: [244, 114, 48], 3: [0, 184, 148] };

  /* front panel grid */
  var FZ = 19, GX = [-20.5, -11, -1.5, 8, 17.5], GY = { top: 49, mid: 39, low: 29, mix: 18.5 };
  var VZ = FZ + 2.6;                                                  // front face of a valve head
  var FLOOR = -36;

  var VALVES = {
    inj: { x: GX[0], y: GY.mid, name: 'Injection valve', ports: { SaP: 180, SyP: 225, W1: 270, W2: 315, Syr: 0, Col: 45, LoopE: 90, LoopF: 135 } },
    colv: { x: GX[1], y: GY.top, name: 'Column valve',
      ports: { '1A': 162, '2A': 126, '3A': 90, '4A': 54, '5A': 18, '1B': 198, '2B': 234, '3B': 270, '4B': 306, '5B': 342, In: [-0.95, 0], Out: [0.95, 0] },
      plugs: ['2A', '3A', '4A', '5A', '2B', '3B', '4B', '5B'] },
    outv: { x: GX[0], y: GY.low, name: 'Outlet valve', ports: { In: 60, Out1: 150, W: 240, Frac: 330 }, plugs: ['Out1'] },
    inletv: { x: GX[3], y: GY.low, name: 'Inlet valve', ports: { A1: 150, A2: 110, B1: 70, B2: 30, A: 225, B: 315 }, plugs: ['B2'] }
  };
  /* which ports each valve position joins */
  var CHANNELS = {
    inj: {
      load: [['SyP', 'Col'], ['Syr', 'LoopF'], ['LoopE', 'W1']],
      inject: [['SyP', 'LoopF'], ['LoopE', 'Col'], ['SaP', 'W2']],
      direct: [['SaP', 'Col'], ['SyP', 'W1']],
      syswaste: [['SyP', 'W1'], ['SaP', 'Col']],
      samplewaste: [['SaP', 'W2'], ['SyP', 'LoopF'], ['LoopE', 'Col']],
      sampleload: [['SaP', 'LoopF'], ['LoopE', 'W1'], ['SyP', 'Col']]
    },
    colv: { bypass: [['In', 'Out']], down: [['In', '1A'], ['1B', 'Out']], up: [['In', '1B'], ['1A', 'Out']] },
    outv: { waste: [['In', 'W']], frac: [['In', 'Frac']], out1: [['In', 'Out1']] },
    inletv: { a1: [['A1', 'A'], ['B1', 'B']], a2: [['A2', 'A'], ['B1', 'B']] }
  };

  var VIEWS = {
    all: { t: [-2, 22, 6], th: 0.42, ph: 1.2, d: 250, wide: 1 },
    front: { t: [0, 31, 19], th: 0, ph: 1.44, d: 150, wide: 1 },
    valves: { t: [-13, 40, 20], th: 0.16, ph: 1.4, d: 66 },
    inj: { t: [-20.5, 39, 22], th: 0.1, ph: 1.44, d: 40 },
    colv: { t: [-11, 49, 22], th: 0.1, ph: 1.44, d: 38 },
    outv: { t: [-20.5, 29, 22], th: 0.1, ph: 1.44, d: 40 },
    inletv: { t: [8, 29, 22], th: 0.05, ph: 1.4, d: 44 },
    monitors: { t: [-7, 44, 21], th: 0.1, ph: 1.42, d: 48 },
    pumps: { t: [2, 12, 21], th: 0.05, ph: 1.36, d: 74 },
    mixer: { t: [-17, 17, 21], th: 0.1, ph: 1.4, d: 50 },
    bottles: { t: [-3, 66, 8], th: 0.22, ph: 1.08, d: 98 },
    columnS: { t: [-32, 28, 13], th: -0.5, ph: 1.36, d: 104 },
    columnA: { t: [-31.5, 37, 15], th: -0.42, ph: 1.36, d: 56 },
    samplePump: { t: [-56, 9, 15], th: -0.25, ph: 1.14, d: 84 },
    collector: { t: [48, 8, 5], th: 0.45, ph: 0.98, d: 88 },
    waste: { t: [-22, -8, 36], th: -0.25, ph: 1.16, d: 120 },
    benchFront: { t: [2, 3, 26], th: 0.05, ph: 0.95, d: 74 },
    columnBench: { t: [-34, 14, 20], th: -0.35, ph: 1.12, d: 96 },
    panel: { t: [22, 38, 20], th: 0.3, ph: 1.4, d: 62 }
  };

  function Lab(canvas, layer) {
    var self = this;
    this.ok = false;
    T = root.THREE;
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'low-power' });
    } catch (e) { this.error = String(e && e.message || e); return; }
    if (!renderer.getContext()) { this.error = 'no context'; return; }
    this.ok = true;
    renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
    var scene = new T.Scene(); scene.background = new T.Color(0xeef2f4);
    var camera = new T.PerspectiveCamera(32, 1, 3, 1200);
    scene.add(new T.HemisphereLight(0xffffff, 0xaebbc3, 0.8));
    var sun = new T.DirectionalLight(0xffffff, 0.36); sun.position.set(70, 150, 130); scene.add(sun);

    var parts = {}, ports = {}, tubes = {}, valves = {}, pickables = [], blockers = [], labels = [];
    var edgeMat = new T.LineBasicMaterial({ color: C.edge });
    var M = {};
    function mat(color, o) {
      var k = color + JSON.stringify(o || 0);
      if (!M[k]) { var p = { color: color }; if (o) for (var q in o) p[q] = o[q]; M[k] = new T.MeshLambertMaterial(p); }
      return M[k];
    }
    function own(color, o) { var p = { color: color }; if (o) for (var q in o) p[q] = o[q]; return new T.MeshLambertMaterial(p); }
    function box(w, h, d, m, x, y, z, parent, edged) {
      var g = new T.Mesh(new T.BoxGeometry(w, h, d), m); g.position.set(x, y, z); (parent || scene).add(g);
      if (edged) g.add(new T.LineSegments(new T.EdgesGeometry(g.geometry), edgeMat));
      return g;
    }
    function cyl(r, h, m, x, y, z, axis, parent, seg, rTop) {
      var g = new T.Mesh(new T.CylinderGeometry(rTop === undefined ? r : rTop, r, h, seg || 20), m);
      if (axis === 'z') g.rotation.x = Math.PI / 2; else if (axis === 'x') g.rotation.z = -Math.PI / 2;
      g.position.set(x, y, z); (parent || scene).add(g); return g;
    }
    function group(x, y, z, parent) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); (parent || scene).add(g); return g; }
    /* everything under obj answers to these ids when tapped, most specific first */
    function tag(obj, ids) {
      obj.traverse(function (o) { if (o.isMesh) { o.userData.pick = ids; if (pickables.indexOf(o) < 0) pickables.push(o); } });
    }
    function part(id, name, at, view, objs) {
      parts[id] = { id: id, name: name, at: toV3(at), view: view, objs: objs || [] };
      (objs || []).forEach(function (o) { tag(o, [id]); });
      return parts[id];
    }
    function proxy(ids, x, y, z, r) {
      var g = new T.Mesh(new T.SphereGeometry(r || 1.3, 8, 6), proxyMat); g.position.set(x, y, z); scene.add(g);
      g.userData.pick = ids; g.userData.proxy = true; pickables.push(g); return g;
    }
    var proxyMat = new T.MeshBasicMaterial({ visible: false });

    /* ---------- textures ---------- */
    function canvasTex(w, h, draw) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
      var t = new T.CanvasTexture(c); t.minFilter = T.LinearFilter; t.generateMipmaps = false; return t;
    }
    var stillTex = canvasTex(2, 2, function (g) { g.fillStyle = '#fff'; g.fillRect(0, 0, 2, 2); });
    var flowTex = canvasTex(32, 2, function (g) {
      g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 2);
      var gr = g.createLinearGradient(0, 0, 32, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.2)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 2);
    });
    flowTex.wrapS = T.RepeatWrapping; stillTex.wrapS = T.RepeatWrapping;
    var ringTex = canvasTex(96, 96, function (g) {
      g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(48, 48, 36, 0, 6.2832); g.stroke();
    });
    var shadowTex = canvasTex(128, 128, function (g) {
      var gr = g.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(12,47,56,0.22)'); gr.addColorStop(1, 'rgba(12,47,56,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
    function shadow(x, y, z, w, d) {
      var m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); return m;
    }

    /* ---------- tubing ---------- */
    function setTube(id, pts, o) {
      o = o || {};
      var t = tubes[id];
      if (!t) {
        t = tubes[id] = { id: id, mat: new T.MeshLambertMaterial({ color: 0xffffff, map: stillTex }), mesh: null, rgb: [0, 0, 0], flow: false };
        paint(t, LIQ.air);
      }
      var curve = new T.CatmullRomCurve3(pts.map(toV3), false, 'catmullrom', o.tension === undefined ? 0.4 : o.tension);
      var len = curve.getLength(), seg = Math.max(6, Math.round(len / (o.fine ? 0.6 : 1.5)));
      var geo = new T.TubeGeometry(curve, seg, o.r || 0.3, 7, false), uv = geo.attributes.uv, i;
      for (i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 4.4);
      if (t.mesh) { t.mesh.geometry.dispose(); t.mesh.geometry = geo; }
      else { t.mesh = new T.Mesh(geo, t.mat); scene.add(t.mesh); if (o.pick) tag(t.mesh, o.pick); }
      t.curve = curve; t.len = len;
      return t;
    }
    function paint(t, rgb, flowing) {
      if (typeof t === 'string') t = tubes[t];
      if (!t) return;
      if (t.rgb[0] !== rgb[0] || t.rgb[1] !== rgb[1] || t.rgb[2] !== rgb[2]) { t.rgb = [rgb[0], rgb[1], rgb[2]]; t.mat.color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255); }
      flowing = !!flowing;
      if (t.flow !== flowing) { t.flow = flowing; t.mat.map = flowing ? flowTex : stillTex; }
    }
    /* a tube between two ports that bulges out in front of the panel */
    function route(a, b, out, via) {
      var p = ports[a] ? ports[a].tip : toV3(a), q = ports[b] ? ports[b].tip : toV3(b), pts = [p.clone()];
      var n1 = ports[a] ? ports[a].n : V3(0, 0, 1), n2 = ports[b] ? ports[b].n : V3(0, 0, 1);
      pts.push(p.clone().addScaledVector(n1, 1.4));
      if (via) via.forEach(function (v) { pts.push(toV3(v)); });
      else { var m = p.clone().add(q).multiplyScalar(0.5); m.z = Math.max(p.z, q.z) + (out || 3); pts.push(m); }
      pts.push(q.clone().addScaledVector(n2, 1.4)); pts.push(q.clone());
      return pts;
    }

    /* ---------- ports and valves ---------- */
    function port(id, label, x, y, z, partId, n, plugged) {
      n = n || V3(0, 0, 1);
      var tip = V3(x, y, z).addScaledVector(n, 1.25);
      var f = new T.Mesh(new T.CylinderGeometry(0.42, 0.5, 1.25, 10), mat(plugged ? C.darker : C.fit));
      f.position.set(x, y, z).addScaledVector(n, 0.62);
      f.quaternion.setFromUnitVectors(V3(0, 1, 0), n);
      scene.add(f); tag(f, ['port:' + id, partId]);
      ports[id] = { id: id, label: label, tip: tip, n: n, part: partId, plugged: !!plugged };
      if (!plugged) proxy(['port:' + id, partId], tip.x, tip.y, tip.z, 1.05);
      addLabel('port:' + id, label, tip.clone().addScaledVector(n, 0.9), 'port', n);
      return ports[id];
    }
    function valve(id) {
      var v = VALVES[id], g = group(v.x, v.y, FZ);
      box(8.6, 8.6, 0.5, mat(C.plate), 0, 0, 0.25, g, true);
      cyl(3.7, 2.2, mat(C.dark), 0, 0, 1.5, 'z', g, 28);
      cyl(3.3, 0.2, mat(C.shade), 0, 0, 2.6, 'z', g, 28);
      var P = {}, k, a, lx, ly;
      for (k in v.ports) {
        a = v.ports[k];
        if (typeof a === 'number') { lx = 2.45 * Math.cos(a * Math.PI / 180); ly = 2.45 * Math.sin(a * Math.PI / 180); } else { lx = a[0]; ly = a[1]; }
        P[k] = [lx, ly];
        port(id + ':' + k, k, v.x + lx, v.y + ly, VZ, id, null, v.plugs && v.plugs.indexOf(k) >= 0);
      }
      valves[id] = { id: id, P: P, x: v.x, y: v.y, pos: null, chan: group(v.x, v.y, VZ + 0.12) };
      part(id, v.name, [v.x, v.y + 5.2, VZ], id, [g]);
    }
    var chanMat = new T.MeshBasicMaterial({ color: C.teal });
    function setValve(id, pos) {
      var v = valves[id];
      if (!v || v.pos === pos) return;
      v.pos = pos;
      while (v.chan.children.length) { var c = v.chan.children.pop(); c.geometry.dispose(); }
      (CHANNELS[id][pos] || []).forEach(function (pair) {
        var a = v.P[pair[0]], b = v.P[pair[1]];
        var mx = (a[0] + b[0]) * 0.22, my = (a[1] + b[1]) * 0.22;      // bend towards the centre, like the groove of a rotor
        var curve = new T.QuadraticBezierCurve3(V3(a[0], a[1], 0), V3(mx, my, 0), V3(b[0], b[1], 0));
        v.chan.add(new T.Mesh(new T.TubeGeometry(curve, 12, 0.26, 5, false), chanMat));
      });
    }

    /* ---------- labels: plain HTML over the canvas ---------- */
    function addLabel(id, text, at, kind, normal) {
      var el = document.createElement('span');
      el.className = 'l3 l3-' + kind; el.textContent = text; el.style.display = 'none';
      layer.appendChild(el);
      var L = { id: id, el: el, at: toV3(at), kind: kind, n: normal || null, on: false, shown: false, text: text };
      labels.push(L); return L;
    }

    /* =====================================================================  the bench and the cabinet */
    var bench = box(146, 3, 58, mat(C.bench), -2, -1.5, 3, null, true);
    var benchBody = box(140, 33, 50, mat(C.benchBody), -2, -19.5, 0);
    var floor = new T.Mesh(new T.PlaneGeometry(520, 420), mat(0xe6ecef)); floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, 20); scene.add(floor);
    shadow(-2, FLOOR + 0.05, 8, 220, 130); shadow(0, 0.06, 2, 92, 66);
    blockers.push(bench, benchBody, floor);

    var cab = box(54, 58, 38, mat(C.body), 0, 29, 0, null, true);
    blockers.push(cab);
    box(54, 1.2, 38, mat(C.shade), 0, 0.6, 0);                         // plinth
    /* the tray on top that holds the buffer bottles */
    var tray = group(0, 58, 0);
    box(53, 0.8, 36, mat(C.shade), 0, 0.4, 0, tray, true);
    box(53, 2.4, 0.6, mat(C.shade), 0, 1.6, 17.7, tray); box(53, 2.4, 0.6, mat(C.shade), 0, 1.6, -17.7, tray);
    box(0.6, 2.4, 36, mat(C.shade), -26.2, 1.6, 0, tray); box(0.6, 2.4, 36, mat(C.shade), 26.2, 1.6, 0, tray);
    part('tray', 'Buffer tray', [22, 62, 14], 'bottles', [tray]);

    /* blank module plates */
    [[GX[0], GY.top], [GX[3], GY.top], [GX[4], GY.top], [GX[1], GY.low], [GX[2], GY.low], [GX[4], GY.low], [GX[0], 8.5]].forEach(function (p) {
      box(8.6, 8.6, 0.5, mat(C.plate), p[0], p[1], FZ + 0.25, null, true);
    });
    box(27.6, 8.6, 0.5, mat(C.plate), 8, GY.mid, FZ + 0.25, null, true);  // multi-module panel
    box(27.6, 0.12, 0.6, mat(C.edge), 8, GY.mid, FZ + 0.25);

    /* instrument control panel: a slim strip with four lights */
    var panel = group(24.9, 38, FZ);
    box(2.6, 26, 0.6, mat(C.dark), 0, 0, 0.3, panel);
    [[0xffffff, 9], [0x2e9e5b, 3], [0xe08a1c, -3], [0xd0453c, -9]].forEach(function (d) { cyl(0.62, 0.3, mat(d[0]), 0, d[1], 0.7, 'z', panel, 14); });
    part('panel', 'Instrument control panel', [24.9, 53, FZ + 1], 'panel', [panel]);

    /* ----- valves ----- */
    valve('inj'); valve('colv'); valve('outv'); valve('inletv');

    /* ----- UV monitor ----- */
    var uv = group(GX[2], GY.top, FZ);
    box(8.6, 8.6, 0.5, mat(C.plate), 0, 0, 0.25, uv, true);
    box(6.4, 6.8, 3.4, mat(C.dark), 0, 0, 2.2, uv, true);
    box(2.2, 3.2, 1.4, mat(C.steel), -1.4, 0, 4.4, uv);
    cyl(0.55, 0.3, mat(0x7c5cd6), 1.7, 1.8, 4.0, 'z', uv, 12);          // lamp light
    part('uv', 'UV monitor', [GX[2], GY.top + 5.2, VZ], 'monitors', [uv]);
    port('uv:in', 'In', GX[2] - 1.4, GY.top - 1.0, FZ + 5.1, 'uv');
    port('uv:out', 'Out', GX[2] - 1.4, GY.top + 1.0, FZ + 5.1, 'uv');

    /* ----- conductivity monitor and flow restrictor ----- */
    var cond = group(GX[1], GY.mid, FZ);
    box(8.6, 8.6, 0.5, mat(C.plate), 0, 0, 0.25, cond, true);
    box(3.0, 3.0, 2.6, mat(C.dark), 0.4, 1.6, 1.8, cond, true);
    cyl(0.9, 4.6, mat(C.steel), 0.4, 1.6, 3.5, 'x', cond, 14);
    part('cond', 'Conductivity monitor', [GX[1] + 3.5, GY.mid + 5.0, VZ], 'monitors', [cond]);
    port('cond:in', 'In', GX[1] + 2.7, GY.mid + 1.6, FZ + 3.5, 'cond', V3(1, 0, 0));
    port('cond:out', 'Out', GX[1] - 1.9, GY.mid + 1.6, FZ + 3.5, 'cond', V3(-1, 0, 0));
    var restr = group(GX[1], GY.mid, FZ);
    cyl(0.75, 2.6, mat(C.gold), -1.2, -2.2, 2.2, 'x', restr, 12);
    box(1.2, 1.2, 1.6, mat(C.steel), -1.2, -2.2, 1.0, restr);
    part('restrictor', 'Flow restrictor', [GX[1] - 1.2, GY.mid - 4.6, VZ], 'monitors', [restr]);
    port('fr:in', 'In', GX[1] + 0.1, GY.mid - 2.2, FZ + 2.2, 'restrictor', V3(1, 0, 0));
    port('fr:out', 'Out', GX[1] - 2.5, GY.mid - 2.2, FZ + 2.2, 'restrictor', V3(-1, 0, 0));

    /* ----- mixer ----- */
    var mixer = group(GX[0], GY.mix, FZ);
    box(8.6, 8.6, 0.5, mat(C.plate), 0, 0, 0.25, mixer, true);
    cyl(2.9, 3.4, mat(C.dark), 0, 0, 2.2, 'z', mixer, 24);
    cyl(2.2, 0.3, mat(C.glass), 0, 0, 4.0, 'z', mixer, 24);
    part('mixer', 'Mixer', [GX[0], GY.mix + 5.2, VZ], 'mixer', [mixer]);
    port('mix:in', 'In', GX[0] + 1.2, GY.mix - 2.2, FZ + 3.9, 'mixer');
    port('mix:out', 'Out', GX[0] - 1.2, GY.mix + 2.2, FZ + 3.9, 'mixer');

    /* ----- system pumps, pressure monitor, rinsing tube ----- */
    var pumpHeads = [];
    function pump(id, name, cx, purgeIds) {
      var letter = name.slice(-1);
      var g = group(cx, 11.5, FZ);
      box(14, 17, 0.5, mat(C.plate), 0, 0, 0.25, g, true);
      [-3.5, 3.5].forEach(function (dx, i) {
        cyl(2.9, 4.6, mat(C.dark), dx, -1, 2.8, 'z', g, 24);
        cyl(2.3, 0.5, mat(C.steel), dx, -1, 5.3, 'z', g, 24);
        var piston = cyl(1.0, 0.9, mat(C.gold), dx, -1, 5.8, 'z', g, 14); pumpHeads.push({ m: piston, base: 5.8, ph: pumpHeads.length * 1.7, of: id });
        var pv = group(cx + dx, 11.5 + 2.6, FZ + 3.2);
        cyl(0.8, 1.5, mat(C.steel), 0, 0.5, 0, 'y', pv, 12); cyl(1.15, 0.7, mat(C.deep), 0, 1.5, 0, 'y', pv, 12);
        tag(pv, ['purge:' + purgeIds[i], id]);
        proxy(['purge:' + purgeIds[i], id], cx + dx, 11.5 + 4.4, FZ + 3.6, 2.7);
        parts['purge:' + purgeIds[i]] = { id: 'purge:' + purgeIds[i], name: 'Purge valve on pump ' + letter + ', ' + (i ? 'right' : 'left') + ' head', short: 'Purge', at: V3(cx + dx, 16.9, FZ + 3.2), view: 'pumps', objs: [pv], sub: true };
      });
      box(4.2, 1.6, 1.6, mat(C.steel), 0, 6.3, 1.3, g); box(4.2, 1.6, 1.6, mat(C.steel), 0, -6.6, 1.3, g);
      part(id, name, [cx, 21.4, VZ], 'pumps', [g]);
      port(id + ':in', 'In', cx, 11.5 - 6.6, FZ + 2.1, id);
      port(id + ':out', 'Out', cx, 11.5 + 6.3, FZ + 2.1, id);
    }
    pump('pumpA', 'System pump A', -8, ['A1', 'A2']);
    pump('pumpB', 'System pump B', 12, ['B1', 'B2']);
    var pmon = group(2, 15.5, FZ);
    box(5, 9, 0.5, mat(C.plate), 0, -4, 0.25, pmon, true);
    box(3.6, 4.6, 2.6, mat(C.darker), 0, 0, 1.8, pmon, true);
    part('pmon', 'Pressure monitor', [2, 19.6, VZ], 'pumps', [pmon]);
    port('pm:in', 'In', 2 + 0.9, 15.5 - 1.2, FZ + 3.1, 'pmon');
    port('pm:out', 'Out', 2 - 0.9, 15.5 + 1.2, FZ + 3.1, 'pmon');
    var rinse = group(22.9, 11.5, FZ);
    box(4.2, 17, 0.5, mat(C.plate), 0, 0, 0.25, rinse, true);
    cyl(1.25, 11, own(0xb7c2c8, { transparent: true, opacity: 0.75 }), 0, -0.5, 2.0, 'y', rinse, 14);
    cyl(1.4, 0.9, mat(C.deep), 0, 5.4, 2.0, 'y', rinse, 14);
    box(2.2, 1.2, 1.6, mat(C.steel), 0, -3, 0.9, rinse);
    part('rinse', 'Pump rinsing liquid tube', [22.9, 21.4, VZ], 'pumps', [rinse]);

    /* ----- buffer bottles ----- */
    var bottles = {};
    function bottle(id, name, x, z, r, h, liquid, capColor) {
      var g = group(x, 59, z);
      cyl(r, h, own(C.glass, { transparent: true, opacity: 0.42, depthWrite: false }), 0, h / 2, 0, 'y', g, 24);
      cyl(r * 0.42, 2.4, own(C.glass, { transparent: true, opacity: 0.42, depthWrite: false }), 0, h + 1.2, 0, 'y', g, 16, r * 0.42);
      cyl(r * 0.5, 2.0, mat(capColor), 0, h + 2.6, 0, 'y', g, 16);
      var liq = cyl(r - 0.35, h - 0.6, own(0xffffff), 0, 0, 0, 'y', g, 24);
      liq.material.color.setRGB(liquid[0] / 255, liquid[1] / 255, liquid[2] / 255);
      bottles[id] = { g: g, liq: liq, h: h - 0.6, x: x, z: z, top: 59 + h + 3.6, r: r, level: -1 };
      setLevel(id, 0.86);
      part('bottle:' + id, name, [x, 59 + h + 6.5, z], 'bottles', [g]);
      proxy(['bottle:' + id], x, 59 + h / 2, z, r + 0.6);
    }
    function setLevel(id, f) {
      var b = bottles[id]; f = Math.max(0.02, Math.min(1, f));
      if (Math.abs(b.level - f) < 0.002) return;
      b.level = f; b.liq.scale.y = f; b.liq.position.y = 0.3 + b.h * f / 2;
    }
    bottle('water', 'Water', -16, 3, 5.4, 15, LIQ.water, 0x4b89b8);
    bottle('buffer', 'Buffer', -3, 3, 5.4, 15, LIQ.buffer, C.teal);
    bottle('elution', 'Elution buffer', 9.5, 3, 4.2, 11, LIQ.b, 0x00966f);

    /* ----- column holder and the two columns ----- */
    var holder = group(-30.5, 0, 10);
    cyl(0.55, 54, mat(C.steel), 0, 29, 0, 'y', holder, 10);
    box(3.6, 1.2, 1.6, mat(C.steel), 1.8, 50, 0, holder); box(3.6, 1.2, 1.6, mat(C.steel), 1.8, 8, 0, holder);
    var clamp = box(5.4, 2.2, 2.6, mat(C.dark), -2.6, 36, 0, holder);
    part('holder', 'Column holder', [-30.5, 57, 10], 'columnS', [holder]);
    var CX = -35.2, CZ = 10;
    var colTexC = document.createElement('canvas'); colTexC.width = 4; colTexC.height = 96;
    var colTex = new T.CanvasTexture(colTexC); colTex.minFilter = T.LinearFilter; colTex.generateMipmaps = false;
    var colCtx = colTexC.getContext('2d');
    function makeColumn(kind) {
      var g = group(0, 0, 0), len = kind === 'sec' ? 30 : 3.6, r = kind === 'sec' ? 1.0 : 1.35;
      var bed = cyl(r, len, new T.MeshLambertMaterial({ map: colTex }), 0, 0, 0, 'y', g, 20);
      cyl(r + 0.16, len + 0.1, own(C.glass, { transparent: true, opacity: 0.3, depthWrite: false }), 0, 0, 0, 'y', g, 20);
      var e = kind === 'sec' ? 2.4 : 1.1;
      cyl(r + 0.45, e, mat(C.dark), 0, len / 2 + e / 2, 0, 'y', g, 16); cyl(r + 0.45, e, mat(C.dark), 0, -len / 2 - e / 2, 0, 'y', g, 16);
      cyl(0.5, 1.0, mat(C.fit), 0, len / 2 + e + 0.5, 0, 'y', g, 10); cyl(0.5, 1.0, mat(C.fit), 0, -len / 2 - e - 0.5, 0, 'y', g, 10);
      var plugT = cyl(0.62, 0.8, mat(C.gold), 0, len / 2 + e + 1.4, 0, 'y', g, 10), plugB = cyl(0.62, 0.8, mat(C.gold), 0, -len / 2 - e - 1.4, 0, 'y', g, 10);
      return { g: g, len: len, half: len / 2 + e + 1.0, plugT: plugT, plugB: plugB, kind: kind, bed: bed };
    }
    var columns = { sec: makeColumn('sec'), affinity: makeColumn('affinity') }, column = columns.sec, colY = 29;
    tag(columns.sec.g, ['column']); tag(columns.affinity.g, ['column']);
    parts.column = { id: 'column', name: 'Column', at: V3(CX, 50, CZ), view: 'columnS', objs: [columns.sec.g, columns.affinity.g] };
    var colTopProxy = proxy(['col:top', 'column'], CX, 0, CZ, 2.9), colBotProxy = proxy(['col:bottom', 'column'], CX, 0, CZ, 2.9);
    var colProxy = proxy(['column'], CX, 0, CZ, 3.2);
    addLabel('col:top', 'Column top', V3(0, 0, 0), 'port'); addLabel('col:bottom', 'Column outlet', V3(0, 0, 0), 'port');

    /* ----- sample pump with its air sensor, and the two tubes at its inlet ----- */
    var sp = group(-58, 0, 0);
    box(16, 20, 24, mat(C.body), 0, 10, 0, sp, true);
    box(14.4, 12, 0.5, mat(C.plate), 0, 10.5, 12.25, sp, true);
    [-3.4, 3.4].forEach(function (dx) {
      cyl(2.5, 4.0, mat(C.dark), dx, 9.6, 14.4, 'z', sp, 22); cyl(2.0, 0.5, mat(C.steel), dx, 9.6, 16.6, 'z', sp, 22);
      var piston = cyl(0.9, 0.8, mat(C.gold), dx, 9.6, 17.0, 'z', sp, 12); pumpHeads.push({ m: piston, base: 17.0, ph: pumpHeads.length * 1.7, of: 'spump' });
    });
    box(3.4, 2.4, 2.2, mat(C.darker), 0, 15.2, 13.4, sp, true);         // its pressure monitor
    var spPurge = group(-58 + 3.4, 12.6, 15.0);
    cyl(0.75, 1.4, mat(C.steel), 0, 0.4, 0, 'y', spPurge, 12); cyl(1.1, 0.7, mat(C.deep), 0, 1.4, 0, 'y', spPurge, 12);
    blockers.push(sp.children[0]);
    part('spump', 'Sample pump', [-58, 23.5, 6], 'samplePump', [sp]);
    tag(spPurge, ['purge:S', 'spump']); proxy(['purge:S', 'spump'], -54.6, 14.4, 15.4, 2.7);
    parts['purge:S'] = { id: 'purge:S', name: 'Purge valve on the sample pump', short: 'Purge', at: V3(-54.6, 15.9, 15.0), view: 'samplePump', objs: [spPurge], sub: true };
    port('sp:in', 'In', -58, 4.6, 12.5, 'spump');
    port('sp:out', 'Out', -58, 16.2, 14.5, 'spump');
    var air = group(-66.5, 6, 15);
    box(2.2, 2.6, 2.2, mat(C.deep), 0, 0, 0, air, true); cyl(0.5, 0.3, mat(C.gold), 0, 0, 1.2, 'z', air, 10);
    part('airsensor', 'Air sensor', [-66.5, 9, 15], 'samplePump', [air]);
    proxy(['airsensor'], -66.5, 6, 15, 2.2);
    var rack = group(-66, 0, 23);
    box(11, 2.4, 5.4, mat(C.shade), 0, 1.2, 0, rack, true);
    var vials = {};
    function vial(id, name, dx, liquid) {
      var g = group(dx, 2.4, 0, rack);
      cyl(1.45, 9, own(C.glass, { transparent: true, opacity: 0.42, depthWrite: false }), 0, 4.5, 0, 'y', g, 16);
      var liq = cyl(1.2, 8.4, own(0xffffff), 0, 0, 0, 'y', g, 16);
      liq.material.color.setRGB(liquid[0] / 255, liquid[1] / 255, liquid[2] / 255);
      vials[id] = { g: g, liq: liq, x: -66 + dx, z: 23, level: -1 };
      part('vial:' + id, name, [-66 + dx * 1.5, id === 'sample' ? 15.6 : 12.9, 23], 'samplePump', [g]);
      proxy(['vial:' + id], -66 + dx, 6.5, 23, 2.6);
      setVial(id, 0.8);
    }
    function setVial(id, f) {
      var v = vials[id]; f = Math.max(0.001, Math.min(1, f));
      if (Math.abs(v.level - f) < 0.002) return;
      v.level = f; v.liq.scale.y = f; v.liq.position.y = 0.3 + 8.4 * f / 2; v.liq.visible = f > 0.004;
    }
    vial('buffer', 'Buffer tube', -2.6, LIQ.buffer);
    vial('sample', 'Sample', 2.6, [214, 140, 86]);

    /* ----- fraction collector ----- */
    var FC = { x: 48, z: 5, rings: [[11.4, 40], [9.2, 30], [7.0, 20]] }, fc = group(FC.x, 0, FC.z);
    cyl(14.5, 4.4, mat(C.body), 0, 2.2, 0, 'y', fc, 40);
    var bowl = cyl(13.2, 1.6, mat(C.shade), 0, 5.2, 0, 'y', fc, 40);
    cyl(3.2, 5.2, mat(C.dark), 0, 8.6, 0, 'y', fc, 20);
    box(5, 24, 5, mat(C.body), 14.5, 12, -9.5, fc, true);
    blockers.push(fc.children[0]);
    var arm = group(14.5, 22.6, -9.5, fc);
    var armBar = box(15, 1.3, 2.2, mat(C.dark), -6.6, 0, 0, arm);
    var armHead = group(-13.2, 0, 0, arm);
    box(2.6, 2.6, 2.6, mat(C.deep), 0, -0.4, 0, armHead); cyl(0.35, 3.0, mat(C.steel), 0, -3.0, 0, 'y', armHead, 8);
    part('collector', 'Fraction collector', [FC.x, 27, FC.z - 6], 'collector', [fc]);
    tag(arm, ['arm', 'collector']); tag(bowl, ['rack', 'collector']);
    parts.arm = { id: 'arm', name: 'Delivery arm of the fraction collector', short: 'Delivery arm', at: V3(FC.x + 4, 26, FC.z - 6), view: 'collector', objs: [arm], sub: true };
    parts.rack = { id: 'rack', name: 'Tube rack of the fraction collector', short: 'Tube rack', at: V3(FC.x - 8, 16, FC.z + 8), view: 'collector', objs: [bowl], sub: true };
    proxy(['rack', 'collector'], FC.x - 6, 8, FC.z + 8, 5.5); proxy(['arm', 'collector'], FC.x + 6, 22.6, FC.z - 8, 3.2);
    var NT = 90, tubePos = [], ti, ri, k2;
    for (ri = 0; ri < FC.rings.length; ri++) for (k2 = 0; k2 < FC.rings[ri][1]; k2++) {
      var ang = Math.PI - k2 / FC.rings[ri][1] * Math.PI * 2;               // tube 1 on the left, then round the front, where they are easy to see
      tubePos.push([FC.rings[ri][0] * Math.cos(ang), FC.rings[ri][0] * Math.sin(ang)]);
    }
    var glassI = new T.InstancedMesh(new T.CylinderGeometry(0.62, 0.62, 7.5, 8, 1, true), own(C.glass, { transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide }), NT);
    var fillI = new T.InstancedMesh(new T.CylinderGeometry(0.5, 0.5, 1, 8), new T.MeshLambertMaterial({ color: 0xffffff }), NT);
    var dummy = new T.Object3D(), tubeFill = [];
    for (ti = 0; ti < NT; ti++) {
      dummy.position.set(tubePos[ti][0], 9.6, tubePos[ti][1]); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); glassI.setMatrixAt(ti, dummy.matrix);
      tubeFill.push(-1); fillI.setColorAt(ti, new T.Color(1, 1, 1));
    }
    fc.add(glassI); fc.add(fillI); glassI.visible = false; fillI.visible = false;
    function setTubeFill(i, f, rgb) {
      if (i < 0 || i >= NT) return;
      var key = Math.round(f * 50) + ':' + rgb[0] + ',' + rgb[1] + ',' + rgb[2];
      if (tubeFill[i] === key) return;
      tubeFill[i] = key; f = Math.max(0.0001, Math.min(1, f));
      dummy.position.set(tubePos[i][0], 5.95 + 6.6 * f / 2, tubePos[i][1]); dummy.scale.set(1, 6.6 * f, 1); dummy.updateMatrix(); fillI.setMatrixAt(i, dummy.matrix);
      fillI.setColorAt(i, new T.Color(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255));
      fillI.instanceMatrix.needsUpdate = true; fillI.instanceColor.needsUpdate = true;
    }
    var armAt = -1;
    function setArm(i, set) {
      /* the arm swings about its post so that the head sits over tube i (or parks outside the rack) */
      var key = i + ':' + set; if (armAt === key) return; armAt = key;
      var px = 14.5, pz = -9.5, tx, tz;
      if (i < 0) { tx = 14.5 - 13.2; tz = -9.5 - 4; } else { tx = tubePos[i][0]; tz = tubePos[i][1]; }
      var dx = tx - px, dz = tz - pz, d = Math.sqrt(dx * dx + dz * dz);
      arm.rotation.y = Math.atan2(-dz, dx) - Math.PI;                      // the bar points along -x when unrotated
      armBar.scale.x = d / 13.2; armBar.position.x = -d / 2; armHead.position.x = -d;
      arm.position.y = set ? 17.4 : 22.6;
    }
    setArm(-1, false);
    function armTip() { arm.updateMatrixWorld(true); return armHead.localToWorld(V3(0, 1.2, 0)); }

    /* ----- waste container on the floor in front of the bench ----- */
    var waste = group(-24, FLOOR, 40);
    box(15, 21, 11, own(0xf2f5f6, { transparent: true, opacity: 0.8 }), 0, 10.5, 0, waste, true);
    var wasteLiq = box(14.2, 1, 10.2, own(0x9eb8c2), 0, 0.6, 0, waste);
    cyl(2.4, 2.6, mat(C.dark), 0, 22.3, 0, 'y', waste, 16);
    part('waste', 'Waste container', [-24, FLOOR + 28, 40], 'waste', [waste]);
    proxy(['waste'], -24, FLOOR + 12, 40, 8.5);
    var WTOP = V3(-24, FLOOR + 23.4, 40);

    /* ----- loose things on the bench: sample syringe, three loops ----- */
    var syringe = group(-9, 1.1, 27);
    var syrBody = group(0, 0, 0, syringe);
    cyl(0.95, 6.2, own(C.glass, { transparent: true, opacity: 0.5, depthWrite: false }), 0, 0, 3.6, 'z', syrBody, 14);
    var syrLiq = cyl(0.75, 5.6, own(0xd68c56), 0, 0, 3.5, 'z', syrBody, 12);
    cyl(0.3, 1.1, mat(C.steel), 0, 0, 0.1, 'z', syrBody, 8);
    var plunger = group(0, 0, 0, syrBody);
    cyl(0.28, 6.0, mat(C.steel), 0, 0, 8.6, 'z', plunger, 8); cyl(1.15, 0.4, mat(C.dark), 0, 0, 11.7, 'z', plunger, 14); cyl(1.4, 0.3, mat(C.dark), 0, 0, 6.8, 'z', syrBody, 14);
    parts.syringe = { id: 'syringe', name: 'Sample syringe', at: V3(-9, 5, 30), view: 'benchFront', objs: [syringe] };
    tag(syringe, ['syringe']); var syrProxy = proxy(['syringe'], -9, 1.5, 31, 3.4);
    var purgeSyr = group(0, 0, 0); purgeSyr.visible = false;
    cyl(1.0, 6.5, own(C.glass, { transparent: true, opacity: 0.5, depthWrite: false }), 0, 4.2, 0, 'y', purgeSyr, 14);
    var purgeLiq = cyl(0.8, 1, own(0x80c4cb), 0, 0, 0, 'y', purgeSyr, 12);
    cyl(0.28, 5.4, mat(C.steel), 0, 10, 0, 'y', purgeSyr, 8); cyl(1.2, 0.4, mat(C.dark), 0, 12.8, 0, 'y', purgeSyr, 14);

    function helix(cx, cy, cz, r, turns, pitch, axis) {
      var pts = [], n = Math.max(12, Math.round(turns * 14)), i, a;
      for (i = 0; i <= n; i++) {
        a = i / n * turns * Math.PI * 2;
        if (axis === 'y') pts.push(V3(cx + r * Math.cos(a), cy + pitch * i / n, cz + r * Math.sin(a)));
        else pts.push(V3(cx + r * Math.cos(a), cy + r * Math.sin(a), cz + pitch * i / n));
      }
      return pts;
    }
    var LOOPS = { '0.1': { r: 1.5, turns: 2, x: 3 }, '0.5': { r: 2.2, turns: 3.5, x: 10 }, '2': { r: 3.0, turns: 6, x: 18.5 } }, loopMeshes = {};
    Object.keys(LOOPS).forEach(function (k) {
      var L = LOOPS[k], pts = helix(L.x, 0.5, 27, L.r, L.turns, L.turns * 0.75, 'y');
      var m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length * 2, 0.3, 6, false), mat(0xc9d5db));
      scene.add(m); loopMeshes[k] = m; tag(m, ['loop:' + k]);
      loopMeshes[k].proxy = proxy(['loop:' + k], L.x, 2, 27, L.r + 0.8);
      parts['loop:' + k] = { id: 'loop:' + k, name: (k === '0.1' ? '100 µL' : k === '0.5' ? '500 µL' : '2 mL') + ' sample loop', at: V3(L.x, 6 + L.turns, 27), view: 'benchFront', objs: [m] };
    });
    parts.loop = { id: 'loop', name: 'Sample loop', at: V3(GX[0] - 3, GY.mid + 9.5, VZ + 6), view: 'inj', objs: [] };

    /* ----- fixed tubing ----- */
    setTube('ivA', route('inletv:A', 'pumpA:in', 0, [[3, 20, 25.5], [-3, 3.6, 25], [-8, 2.6, 23.4]]));
    setTube('ivB', route('inletv:B', 'pumpB:in', 0, [[13, 22, 25], [16.5, 3.4, 24.6], [12, 2.6, 23.4]]));
    setTube('pA', route('pumpA:out', 'pm:in', 0, [[-6, 20.6, 24], [1, 20.4, 25], [4.4, 16, 24.6]]));
    setTube('pB', route('pumpB:out', 'pm:in', 0, [[10, 20.2, 24], [5.6, 17, 25.2]]));
    setTube('pm', route('pm:out', 'mix:in', 0, [[-1, 21.6, 25.4], [-9, 22.6, 25.6], [-17.4, 13.2, 25.6]]));
    setTube('mx', route('mix:out', 'inj:SyP', 0, [[-23.4, 23, 26.2], [-25.6, 29, 26.6], [-25, 35, 25.6]]));
    setTube('ic', route('inj:Col', 'colv:In', 0, [[-17.4, 43, 26.4], [-14.4, 47.4, 26.4]]));
    setTube('cu', route('colv:Out', 'uv:in', 0, [[-7.6, 47, 26.6], [-4.4, 46.6, 26.8]]));
    setTube('uc', route('uv:out', 'cond:in', 0, [[-2.4, 53.4, 27], [2.6, 50, 27], [0.4, 42, 25.6], [-6.4, 40.6, 23]]));
    setTube('cr', route('cond:out', 'fr:in', 0, [[-15.2, 40.6, 23.4], [-15.6, 37.4, 24.4], [-12, 34.4, 24.4], [-8.4, 36.8, 22.4]]));
    setTube('ro', route('fr:out', 'outv:In', 0, [[-15.4, 36.2, 23.4], [-17.2, 33.6, 25.2]]));
    setTube('rinse', [[22.9, 16.4, FZ + 2], [20.4, 19.4, FZ + 3.4], [15.5, 18.4, FZ + 5], [12, 11.4, FZ + 6.6]], { r: 0.2 });
    paint('rinse', LIQ.eth);
    /* outlet to the fraction collector: along the foot of the cabinet, then up to the delivery arm */
    function fracRoute() {
      var tip = armTip();
      return [ports['outv:Frac'].tip, [-17.6, 26.6, 24.6], [-15.4, 12, 23.6], [-14.4, 2.4, 22], [0, 1.2, 22.2], [22, 1.2, 22], [31, 1.4, 16], [44, 10, 1.5], [57, 24.6, -4.6], [(tip.x + 62.5) / 2, 25.8, (tip.z - 4.5) / 2], [tip.x, tip.y + 0.6, tip.z]];
    }
    setTube('of', fracRoute());
    setTube('spOut', route('sp:out', 'inj:SaP', 0, [[-57, 19.6, 17.6], [-49.5, 14, 19.5], [-45, 4.4, 22], [-35, 2.2, 25], [-29.6, 5, 24.4], [-28.4, 26, 24], [-26, 37.6, 25.2]]));

    /* ----- camera, orbit and taps ----- */
    var cam = { th: 0.42, ph: 1.2, d: 262, t: V3(-2, 20, 6) }, fly = null, dirty = true, size = { w: 1, h: 1 };
    function fit(d, wide) { var a = size.w / Math.max(1, size.h); return wide ? d * Math.max(1, 1.1 / a) : d * Math.max(1, 0.86 / a); }
    function placeCamera() {
      cam.ph = Math.max(0.18, Math.min(1.62, cam.ph)); cam.d = Math.max(16, Math.min(520, cam.d));
      cam.t.x = Math.max(-80, Math.min(76, cam.t.x)); cam.t.y = Math.max(-34, Math.min(84, cam.t.y)); cam.t.z = Math.max(-24, Math.min(48, cam.t.z));
      var s = Math.sin(cam.ph);
      camera.position.set(cam.t.x + cam.d * s * Math.sin(cam.th), cam.t.y + cam.d * Math.cos(cam.ph), cam.t.z + cam.d * s * Math.cos(cam.th));
      camera.lookAt(cam.t); dirty = true;
    }
    this.view = function (name, ms) {
      var v = VIEWS[name]; if (!v) return;
      if (name === 'columnS' && column.kind !== 'sec') v = VIEWS.columnA;
      var to = { th: v.th, ph: v.ph, d: fit(v.d, v.wide), t: toV3(v.t) };
      if (ms === 0 || reduced) { cam.th = to.th; cam.ph = to.ph; cam.d = to.d; cam.t.copy(to.t); fly = null; placeCamera(); return; }
      var dth = to.th - cam.th; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
      fly = { t0: performance.now(), ms: ms || 700, from: { th: cam.th, ph: cam.ph, d: cam.d, t: cam.t.clone() }, to: to, dth: dth };
      dirty = true;
    };
    var reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var ptrs = {}, nPtr = 0, tap = null, pinch = null;
    function xy(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      var p = xy(e); ptrs[e.pointerId] = p; nPtr = Object.keys(ptrs).length; fly = null;
      tap = nPtr === 1 ? { x: p.x, y: p.y, t: performance.now(), id: e.pointerId, pan: e.button === 2 || e.shiftKey } : null;
      pinch = null;
    });
    canvas.addEventListener('pointermove', function (e) {
      var prev = ptrs[e.pointerId]; if (!prev) return;
      var p = xy(e), dx = p.x - prev.x, dy = p.y - prev.y; ptrs[e.pointerId] = p;
      if (nPtr === 1) {
        if (tap && (Math.abs(p.x - tap.x) > 7 || Math.abs(p.y - tap.y) > 7)) { var pan = tap.pan; tap = null; if (pan) ptrs[e.pointerId].pan = true; }
        if (tap) return;
        if (ptrs[e.pointerId].pan || prev.pan) { ptrs[e.pointerId].pan = true; panBy(dx, dy); }
        else { cam.th -= dx * 0.0062; cam.ph -= dy * 0.0062; placeCamera(); }
      } else if (nPtr === 2) {
        var ids = Object.keys(ptrs), a = ptrs[ids[0]], b = ptrs[ids[1]];
        var dist = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (pinch) { cam.d *= pinch.dist / Math.max(1, dist); panBy(mx - pinch.mx, my - pinch.my); }
        pinch = { dist: dist, mx: mx, my: my };
      }
    });
    function panBy(dx, dy) {
      var k = cam.d * Math.tan(camera.fov * Math.PI / 360) * 2 / Math.max(1, size.h);
      var right = V3(Math.cos(cam.th), 0, -Math.sin(cam.th)), up = V3(0, 1, 0);
      cam.t.addScaledVector(right, -dx * k).addScaledVector(up, dy * k); placeCamera();
    }
    function up(e) {
      var p = ptrs[e.pointerId]; delete ptrs[e.pointerId]; nPtr = Object.keys(ptrs).length; pinch = null;
      if (tap && p && tap.id === e.pointerId && performance.now() - tap.t < 600) pickAt(tap.x, tap.y);
      tap = null;
    }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', function (e) { delete ptrs[e.pointerId]; nPtr = Object.keys(ptrs).length; tap = null; pinch = null; });
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); cam.d *= Math.exp(e.deltaY * 0.0012); fly = null; placeCamera(); }, { passive: false });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('keydown', function (e) {
      var k = e.key, used = true;
      if (k === 'ArrowLeft') cam.th -= 0.12; else if (k === 'ArrowRight') cam.th += 0.12;
      else if (k === 'ArrowUp') cam.ph -= 0.08; else if (k === 'ArrowDown') cam.ph += 0.08;
      else if (k === '+' || k === '=') cam.d *= 0.88; else if (k === '-' || k === '_') cam.d *= 1.14;
      else used = false;
      if (used) { e.preventDefault(); fly = null; placeCamera(); }
    });
    this.zoom = function (f) { cam.d *= f; fly = null; placeCamera(); };

    var ray = new T.Raycaster(), ndc = new T.Vector2();
    function visible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
    function pickAt(x, y) {
      ndc.set(x / size.w * 2 - 1, -(y / size.h) * 2 + 1); ray.setFromCamera(ndc, camera);
      var hits = ray.intersectObjects(pickables.concat(blockers), false), i, j, ids, found = null;
      for (i = 0; i < hits.length && !found; i++) {
        var o = hits[i].object;
        if (!visible(o) && !o.userData.proxy) continue;
        if (o.userData.proxy && o.userData.off) continue;
        ids = o.userData.pick;
        if (!ids) break;                                              // a solid body: nothing behind it can be tapped
        for (j = 0; j < ids.length; j++) if (!self.accept || self.accept(ids[j])) { found = ids[j]; break; }
      }
      if (self.onPick) self.onPick(found, { x: x, y: y });
    }
    this.accept = null; this.onPick = null;
    /* for tests: everything under a point of the canvas, nearest first */
    this.under = function (x, y) {
      ndc.set(x / size.w * 2 - 1, -(y / size.h) * 2 + 1); ray.setFromCamera(ndc, camera);
      return ray.intersectObjects(pickables.concat(blockers), false).map(function (h) { return (h.object.userData.pick || ['(solid)']).join('/') + (visible(h.object) ? '' : ' hidden') + (h.object.userData.off ? ' off' : '') + '@' + h.distance.toFixed(0); });
    };

    /* ---------- highlights ---------- */
    function beacon(color) {
      var s = new T.Sprite(new T.SpriteMaterial({ map: ringTex, color: color, depthTest: false, transparent: true })); s.visible = false; s.renderOrder = 10; scene.add(s); return s;
    }
    var hintSprites = [beacon(C.gold), beacon(C.gold), beacon(C.gold), beacon(C.gold)], heldSprite = beacon(C.teal), selSprite = beacon(C.teal);
    var hints = [], held = null, selected = null;
    function anchor(id) {
      if (id.indexOf('port:') === 0 && ports[id.slice(5)]) return ports[id.slice(5)].tip;
      if (dyn[id]) return dyn[id];
      var pt = parts[id];
      if (!pt) return null;
      if (pt.sub || !pt.objs.length) return pt.at;
      /* a ring around a whole part sits on its body, not on its name */
      if (!pt.ctr) pt.ctr = new T.Box3().setFromObject(pt.objs[0]).getCenter(new T.Vector3());
      return pt.ctr;
    }
    this.hint = function (ids) { hints = (ids || []).slice(0, 4); dirty = true; };
    this.hold = function (id) { held = id || null; dirty = true; };
    this.select = function (id) { selected = id || null; dirty = true; };
    this.anchor = anchor;

    /* ---------- everything that moves with the set-up ---------- */
    var dyn = {};                                                     // id -> where its beacon and label sit right now
    var rig = null, scenario = 'sec', drip = new T.Mesh(new T.SphereGeometry(0.62, 12, 10), own(0x5fa8d0)), dripAt = null; drip.visible = false; scene.add(drip);
    var ENDS = { inA1: { port: 'inletv:A1', loose: [-9.5, 59.9, 13.5], sag: -1 }, inA2: { port: 'inletv:A2', loose: [-1.5, 59.9, 13.5], sag: 0 }, inB1: { port: 'inletv:B1', loose: [6.5, 59.9, 13.5], sag: 1 } };
    var weights = {};
    Object.keys(ENDS).forEach(function (k) {
      var w = cyl(0.7, 1.6, mat(C.steel), 0, 0, 0, 'y', null, 10); weights[k] = w; tag(w, ['end:' + k]);
      w.proxy = proxy(['end:' + k], 0, 0, 0, 3.2);
      parts['end:' + k] = { id: 'end:' + k, name: 'End of inlet tubing ' + k.slice(2), short: k.slice(2), at: V3(0, 0, 0), view: 'bottles', objs: [w], sub: true };
    });
    var wasteEnd = cyl(0.8, 1.2, mat(C.fit), 0, 0, 0, 'y', null, 10); tag(wasteEnd, ['end:waste']); wasteEnd.proxy = proxy(['end:waste'], 0, 0, 0, 3.6);
    parts['end:waste'] = { id: 'end:waste', name: 'Ends of the waste tubing', short: 'Waste tubing', at: V3(0, 0, 0), view: 'waste', objs: [wasteEnd], sub: true };
    var spEnd = cyl(0.5, 1.4, mat(C.steel), 0, 0, 0, 'y', null, 8); tag(spEnd, ['end:spIn']); spEnd.proxy = proxy(['end:spIn'], 0, 0, 0, 2.8);
    parts['end:spIn'] = { id: 'end:spIn', name: 'End of the sample inlet tubing', short: 'Sample inlet', at: V3(0, 0, 0), view: 'samplePump', objs: [spEnd], sub: true };
    var endA = cyl(0.5, 1.0, mat(C.fit), 0, 0, 0, 'y', null, 8), endB = cyl(0.5, 1.0, mat(C.fit), 0, 0, 0, 'y', null, 8);
    tag(endA, ['end:c1a']); tag(endB, ['end:c1b']);
    parts['end:c1a'] = { id: 'end:c1a', name: 'Tubing from port 1A', short: 'from 1A', at: V3(0, 0, 0), view: 'columnS', objs: [endA], sub: true, noPick: true };
    parts['end:c1b'] = { id: 'end:c1b', name: 'Tubing to port 1B', short: 'to 1B', at: V3(0, 0, 0), view: 'columnS', objs: [endB], sub: true, noPick: true };

    function place(o, v) { o.position.copy(toV3(v)); if (o.proxy) o.proxy.position.copy(o.position); }
    this.setScenario = function (id) {
      scenario = id === 'sec' ? 'sec' : 'affinity';
      column = columns[scenario]; columns.sec.g.visible = scenario === 'sec'; columns.affinity.g.visible = scenario !== 'sec';
      bottles.elution.g.visible = scenario !== 'sec';
      parts['bottle:elution'].hidden = scenario === 'sec'; parts['vial:sample'].hidden = scenario === 'sec';
      vials.sample.g.visible = scenario !== 'sec';
      colY = scenario === 'sec' ? 29 : 36;
      parts.column.view = 'columnS'; dirty = true;
    };
    this.setRig = function (r) {
      rig = r;
      var k, e, b, p, tip;
      /* inlet tubing: loose on the tray, or through the cap of a bottle */
      for (k in ENDS) {
        e = ENDS[k]; p = ports[e.port].tip; b = r[k] ? bottles[r[k]] : null;
        if (b) {
          tip = V3(b.x + e.sag * 0.7, 59 + 1.6, b.z);
          setTube(k, [tip, [b.x + e.sag * 0.7, b.top - 1, b.z], [b.x + e.sag * 0.7, b.top + 3.4, b.z + 1.5], [b.x * 0.5 + p.x * 0.5, b.top + 2.5, 13], [p.x + e.sag * 1.5, 62, 21.6], [p.x + e.sag * 0.8, 44, 25.4], p.clone().add(V3(0, 0, 1.6)), p]);
        } else {
          tip = toV3(e.loose);
          setTube(k, [tip, [tip.x, 60.6, 15.5], [tip.x * 0.6 + p.x * 0.4, 63.4, 19.6], [p.x + e.sag * 1.5, 58, 22.4], [p.x + e.sag * 0.8, 44, 25.4], p.clone().add(V3(0, 0, 1.6)), p]);
        }
        place(weights[k], tip); weights[k].rotation.z = b ? 0 : Math.PI / 2;
        dyn['end:' + k] = b ? V3(tip.x, b.top + 3.2, b.z + 1.2) : tip.clone().add(V3(0, 1.4, 0));
        parts['end:' + k].at = dyn['end:' + k];
        weights[k].proxy.position.copy(dyn['end:' + k]);
      }
      /* waste tubing: lying on the bench, or in the container */
      var wEnd = r.waste ? WTOP.clone().add(V3(0, -1.5, 0)) : V3(-25, 0.7, 28.5);
      var over = r.waste ? [[-24, 1.6, 31.6], [-24, -6, 35.5], [-24, FLOOR + 27, 39.6]] : [];
      setTube('w1', [ports['inj:W1'].tip, ports['inj:W1'].tip.clone().add(V3(0, 0, 1.6)), [-21.6, 30, 27], [-22.6, 12, 26.6], [-23.6, 2.4, 26.6]].concat(over.length ? over : [[-24.6, 0.9, 27.6]]).concat([wEnd.clone().add(V3(-0.5, 0, 0))]));
      setTube('w2', [ports['inj:W2'].tip, ports['inj:W2'].tip.clone().add(V3(0, 0, 1.6)), [-17.6, 31, 27.4], [-20.4, 12, 27.4], [-22.6, 2.4, 27.2]].concat(over.length ? over.map(function (q) { return [q[0] + 0.6, q[1], q[2] + 0.3]; }) : [[-24.2, 0.9, 28.2]]).concat([wEnd.clone().add(V3(0.5, 0, 0))]));
      setTube('ow', [ports['outv:W'].tip, ports['outv:W'].tip.clone().add(V3(0, 0, 1.6)), [-23.4, 20, 26], [-24.4, 8, 26.4], [-24.6, 2.2, 26.8]].concat(over.length ? over.map(function (q) { return [q[0] - 0.6, q[1], q[2] + 0.2]; }) : [[-25.4, 0.9, 27.6]]).concat([wEnd.clone().add(V3(0, 0, 0.5))]));
      place(wasteEnd, wEnd); wasteEnd.rotation.z = r.waste ? 0 : Math.PI / 2;
      dyn['end:waste'] = r.waste ? WTOP.clone().add(V3(0, 3, 0)) : wEnd.clone().add(V3(0, 1.6, 0));
      parts['end:waste'].at = dyn['end:waste']; wasteEnd.proxy.position.copy(dyn['end:waste']);

      /* the column: lying on the bench, or in the holder */
      var mounted = r.column === 'holder', top, bot;
      if (mounted) { column.g.position.set(CX, colY, CZ); column.g.rotation.set(0, 0, 0); top = V3(CX, colY + column.half, CZ); bot = V3(CX, colY - column.half, CZ); clamp.position.y = colY; }
      else { column.g.position.set(-38, 2.3, 26.5); column.g.rotation.set(0, 0, Math.PI / 2); top = V3(-38 - column.half, 2.3, 26.5); bot = V3(-38 + column.half, 2.3, 26.5); }
      column.plugT.visible = !r.colTop; column.plugB.visible = !r.colBottom;
      colTopProxy.position.copy(top); colBotProxy.position.copy(bot); colProxy.position.copy(column.g.position);
      colTopProxy.userData.off = colBotProxy.userData.off = !mounted;
      dyn['col:top'] = top.clone().add(V3(0, 0.8, 0)); dyn['col:bottom'] = bot.clone().add(V3(0, -0.8, 0));
      parts.column.at = mounted ? V3(CX - 3.5, colY, CZ) : V3(-38, 5.5, 26.5);
      dyn.column = parts.column.at;
      labels.forEach(function (L) { if (L.id === 'col:top') L.at = dyn['col:top'].clone().add(V3(-2.2, 1, 0)); if (L.id === 'col:bottom') L.at = dyn['col:bottom'].clone().add(V3(-2.2, -1, 0)); });
      var pa = ports['colv:1A'].tip, pb = ports['colv:1B'].tip, la = V3(-30.2, 45.5, 21.5), lb = V3(-29.6, 24.5, 21.8);
      if (r.colTop) setTube('c1a', [pa, pa.clone().add(V3(0, 0, 1.6)), [-18, 53.6, 25.6], [-27.4, 55, 21], [-33.4, colY + column.half + 6.5, 13], [CX, colY + column.half + 2.6, CZ], top]);
      else setTube('c1a', [pa, pa.clone().add(V3(0, 0, 1.6)), [-18, 53.4, 25.4], [-26.5, 54, 23.4], la.clone().add(V3(0.2, 4.5, 0.3)), la]);
      if (r.colBottom) setTube('c1b', [bot, [CX, colY - column.half - 2.6, CZ], [-33.2, colY - column.half - 5.4, 14.5], [-27.6, (colY - column.half + 40) / 2, 22.4], [-18.4, 45.2, 25.4], pb.clone().add(V3(0, 0, 1.6)), pb]);
      else setTube('c1b', [lb, lb.clone().add(V3(0.2, 4.5, 0.3)), [-28.4, 38, 23.6], [-26.4, 45.4, 24.8], [-18.6, 46.6, 25.6], pb.clone().add(V3(0, 0, 1.6)), pb]);
      endA.visible = !r.colTop; endB.visible = !r.colBottom; place(endA, la); place(endB, lb);
      dyn['end:c1a'] = la; dyn['end:c1b'] = lb;
      parts['end:c1a'].at = la.clone().add(V3(-2.4, 0.4, 0)); parts['end:c1b'].at = lb.clone().add(V3(-2.4, 0.4, 0));
      parts['end:c1a'].hidden = !!r.colTop; parts['end:c1b'].hidden = !!r.colBottom;
      dripAt = r.drip === '1A' ? la.clone().add(V3(0, -0.9, 0)) : r.drip === 'col' ? bot.clone().add(V3(0, -0.9, 0)) : null;

      /* sample loop: one of three on the bench, or mounted between LoopF and LoopE */
      Object.keys(LOOPS).forEach(function (k) {
        var on = String(r.loop) === k; loopMeshes[k].visible = !on; loopMeshes[k].proxy.userData.off = on;
      });
      if (r.loop) {
        var L = LOOPS[String(r.loop)], f = ports['inj:LoopF'].tip, e2 = ports['inj:LoopE'].tip;
        var hx = helix(GX[0] - 0.9, GY.mid + 5.2 + L.r, VZ + 3.2, L.r, L.turns, L.turns * 0.8, 'z');
        setTube('loop', [f, f.clone().add(V3(0, 0, 1.6)), [f.x - 0.6, f.y + 2.2, VZ + 3.0]].concat(hx).concat([[e2.x + 0.6, e2.y + 2.6, VZ + 3.4 + L.turns * 0.8], [e2.x, e2.y + 0.4, VZ + 2.6], e2.clone().add(V3(0, 0, 1.6)), e2]), { tension: 0.5, pick: ['loop', 'inj'], fine: true });
        tubes.loop.mesh.visible = true; parts.loop.hidden = false;
        parts.loop.at = V3(GX[0] - 0.9, GY.mid + 6.4 + 2 * L.r, VZ + 5);
      } else { if (tubes.loop) tubes.loop.mesh.visible = false; parts.loop.hidden = true; }

      /* the sample syringe: on the bench or in the Syr port */
      if (r.syringe === 'syr') { var s = ports['inj:Syr'].tip; syringe.position.set(s.x, s.y, s.z + 0.4); syringe.rotation.set(-0.3, 1.0, 0); syrProxy.position.set(s.x + 4.2, s.y + 1.6, s.z + 3.4); }
      else { syringe.position.set(-9, 1.1, 27); syringe.rotation.set(0, 0, 0); syrProxy.position.set(-9, 1.5, 31); }
      syringe.visible = scenario === 'sec'; syrProxy.userData.off = scenario !== 'sec'; parts.syringe.hidden = scenario !== 'sec';
      Object.keys(LOOPS).forEach(function (k) { if (scenario !== 'sec') { loopMeshes[k].visible = false; loopMeshes[k].proxy.userData.off = true; } parts['loop:' + k].hidden = scenario !== 'sec' || String(r.loop) === k; });
      var pushed = r.loopFilled ? 1 : 0; plunger.position.z = -4.6 * pushed; syrLiq.scale.y = 1 - 0.82 * pushed; syrLiq.position.z = 3.5 - 2.3 * pushed;
      parts.syringe.at = syringe.position.clone().add(V3(0, 4, 4)); dyn.syringe = parts.syringe.at;

      /* sample pump inlet: in the buffer tube or in the sample tube */
      var v = vials[r.spIn === 'sample' ? 'sample' : 'buffer'], sEnd = V3(v.x, 3.6, v.z);
      setTube('spIn', [sEnd, [v.x, 12.5, v.z], [v.x - 0.6, 15.5, v.z - 2], [-67.4, 11, 17.4], [-66.5, 6, 16.4], [-64.4, 3.2, 15.6], [-60, 3.4, 15.2], ports['sp:in'].tip.clone().add(V3(0, 0, 1.6)), ports['sp:in'].tip]);
      place(spEnd, sEnd); dyn['end:spIn'] = V3(v.x, 19.4, v.z - 1.6); parts['end:spIn'].at = dyn['end:spIn']; spEnd.proxy.position.copy(dyn['end:spIn']);

      /* fraction collector */
      glassI.visible = !!r.tubes; fillI.visible = !!r.tubes;
      setArm(r.arm ? 0 : -1, !!r.arm);
      setTube('of', fracRoute());
      dyn.arm = parts.arm.at; dyn.rack = parts.rack.at;

      setValve('inj', r.inj || 'load'); setValve('colv', r.colv || 'bypass'); setValve('outv', r.out || 'waste'); setValve('inletv', r.inlet || 'a1');
      dirty = true;
    };

    /* a syringe at a purge valve while liquid is drawn through the pump head */
    this.purgeAt = function (id, f, rgb) {
      if (!id) { purgeSyr.visible = false; dirty = true; return; }
      if (!purgeSyr.parent) scene.add(purgeSyr);
      var a = parts[id].at; purgeSyr.visible = true; purgeSyr.position.set(a.x, a.y - 0.6, a.z);
      purgeLiq.material.color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
      purgeLiq.scale.y = Math.max(0.01, f * 6); purgeLiq.position.y = 1.2 + f * 3; purgeSyr.children[2].position.y = 10 + f * 2.4; purgeSyr.children[3].position.y = 12.8 + f * 2.4;
      dirty = true;
    };

    /* ---------- colours of the liquids ---------- */
    function mix(c, to, a) { if (a <= 0) return; if (a > 1) a = 1; c[0] += (to[0] - c[0]) * a; c[1] += (to[1] - c[1]) * a; c[2] += (to[2] - c[2]) * a; }
    function liquid(comp, species, k0) {
      /* comp: [buffer, B, ethanol, species...] as the model keeps it */
      var c = [LIQ.water[0], LIQ.water[1], LIQ.water[2]], s, w, tot = 0, ref = 0, m = [0, 0, 0];
      mix(c, LIQ.buffer, comp[0]); mix(c, LIQ.eth, comp[2] * 0.9); mix(c, LIQ.b, comp[1] * 0.85);
      for (s = 0; s < species.length; s++) {
        if (!species[s].color) continue;
        w = Math.max(0, comp[k0 + s]) * species[s].uv; ref += species[s].feed * species[s].uv; tot += w;
        m[0] += w * LIQ[species[s].color][0]; m[1] += w * LIQ[species[s].color][1]; m[2] += w * LIQ[species[s].color][2];
      }
      if (tot > 0) mix(c, [m[0] / tot, m[1] / tot, m[2] / tot], 0.94 * (1 - Math.exp(-tot / (ref * 0.1))));
      return [Math.round(c[0]), Math.round(c[1]), Math.round(c[2])];
    }
    this.liquid = liquid; this.LIQ = LIQ; this.paint = paint; this.setValve = setValve; this.setLevel = setLevel; this.setVial = setVial;
    this.setTubeFill = setTubeFill; this.setArm = function (i, set) { setArm(i, set); setTube('of', fracRoute()); dirty = true; };
    this.tubes = tubes; this.parts = parts; this.ports = ports; this.NT = NT;
    this.wasteLevel = function (f) { f = Math.max(0.03, Math.min(0.95, f)); wasteLiq.scale.y = f * 20; wasteLiq.position.y = 0.3 + f * 10; dirty = true; };
    this.wasteLevel(0.12);
    this.syringeColor = function (rgb) { syrLiq.material.color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255); vials.sample.liq.material.color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255); };

    /* what the column holds, slice by slice, painted on the bed; profile comes from the model */
    var lastCol = '';
    this.paintColumn = function (slices) {
      var n = slices.length, i, key = slices.join('|');
      if (key === lastCol) return; lastCol = key;
      for (i = 0; i < n; i++) { colCtx.fillStyle = slices[i]; colCtx.fillRect(0, Math.floor(i * 96 / n), 4, Math.ceil(96 / n) + 1); }
      colTex.needsUpdate = true; dirty = true;
    };

    /* ---------- labels ---------- */
    var showParts = false, showPorts = 'auto', portSet = null, extra = [];
    this.labels = function (o) {
      if (o.parts !== undefined) showParts = o.parts;
      if (o.ports !== undefined) { showPorts = o.ports; portSet = Array.isArray(o.ports) ? o.ports : null; }
      if (o.extra !== undefined) extra = o.extra || [];
      dirty = true;
    };
    var partLabels = {}, PRIO = ['inj', 'colv', 'column', 'pumpA', 'collector', 'spump', 'uv', 'mixer', 'outv', 'inletv', 'pumpB', 'waste', 'cond', 'bottle:buffer', 'pmon', 'restrictor', 'airsensor', 'loop'];
    function prio(L) { var i = PRIO.indexOf(L.id); return L.kind !== 'part' ? -1 : i < 0 ? 99 : i; }
    function syncPartLabels() {
      var made = false;
      Object.keys(parts).forEach(function (id) {
        var p = parts[id];
        if (!partLabels[id]) { partLabels[id] = addLabel(id, p.sub ? p.short : p.name, p.at, p.sub ? 'port' : 'part'); made = true; }
        partLabels[id].at = p.at; partLabels[id].hidden = !!p.hidden;
      });
      if (made) labels.sort(function (a, b) { return prio(a) - prio(b); });
    }
    this.rename = function (id, name) { if (parts[id]) { parts[id].name = name; if (partLabels[id]) { partLabels[id].el.textContent = name; partLabels[id].text = name; } } };
    var pv = new T.Vector3(), camDir = new T.Vector3();
    function placeLabels() {
      var i, L, on, x, y, boxes = [];
      camera.getWorldDirection(camDir);
      for (i = 0; i < labels.length; i++) {
        L = labels[i]; on = false;
        if (L.kind === 'part') on = (showParts || extra.indexOf(L.id) >= 0) && !L.hidden;
        else if (portSet) on = portSet.indexOf(L.id) >= 0;
        else if (showPorts === 'auto') on = !L.hidden && (extra.indexOf(L.id) >= 0 || (camera.position.distanceTo(L.at) < 62 && L.id.indexOf('col:') !== 0));
        if (on && L.n && L.n.dot(camDir) > -0.15) on = false;
        if (on && L.kind === 'port' && ports[L.id.slice(5)] && ports[L.id.slice(5)].plugged && extra.indexOf(L.id) < 0 && camera.position.distanceTo(L.at) > 44) on = false;
        if (on) {
          pv.copy(L.at).project(camera);
          if (pv.z > 1 || pv.x < -1.05 || pv.x > 1.05 || pv.y < -1.05 || pv.y > 1.05) on = false;
          else { x = (pv.x + 1) / 2 * size.w; y = (1 - pv.y) / 2 * size.h; }
        }
        if (on && L.kind === 'part') {
          /* skip a part label that would sit on top of one already placed */
          var w = L.text.length * (size.w < 480 ? 5.8 : 6.4) + 14, j, hit = false;
          x = Math.max(w / 2 + 3, Math.min(size.w - w / 2 - 3, x));       // keep a name whole at the edge of the view
          for (j = 0; j < boxes.length; j++) if (Math.abs(boxes[j][0] - x) < (boxes[j][2] + w) / 2 && Math.abs(boxes[j][1] - y) < 20) { hit = true; break; }
          if (hit) on = false; else boxes.push([x, y, w]);
        }
        if (on) { L.el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)'; if (!L.shown) { L.el.style.display = ''; L.shown = true; } }
        else if (L.shown) { L.el.style.display = 'none'; L.shown = false; }
      }
    }

    /* ---------- frame ---------- */
    this.resize = function () {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      if (w === size.w && h === size.h) return;
      size.w = w; size.h = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true;
    };
    this.invalidate = function () { dirty = true; };
    var flowing = false, pumping = {}, clock = 0;
    this.setFlowing = function (on, which) { flowing = !!on; pumping = which || {}; dirty = true; };
    this.frame = function (now, dt) {
      var i, s, a;
      if (fly) {
        var u = Math.min(1, (now - fly.t0) / fly.ms), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        cam.th = fly.from.th + fly.dth * e; cam.ph = fly.from.ph + (fly.to.ph - fly.from.ph) * e; cam.d = fly.from.d + (fly.to.d - fly.from.d) * e;
        cam.t.lerpVectors(fly.from.t, fly.to.t, e); if (u >= 1) fly = null; placeCamera();
      }
      var anim = flowing || hints.length || held || dripAt || fly;
      if (!dirty && !anim) return false;
      clock += dt;
      if (flowing && !reduced) flowTex.offset.x -= dt * 1.5;
      for (i = 0; i < pumpHeads.length; i++) { var h = pumpHeads[i]; h.m.position.z = h.base + (pumping[h.of] && !reduced ? 0.35 * Math.sin(clock * 9 + h.ph) : 0); }
      var pulse = reduced ? 1 : 1 + 0.22 * Math.sin(clock * 5);
      for (i = 0; i < hintSprites.length; i++) {
        s = hintSprites[i]; a = hints[i] ? anchor(hints[i]) : null;
        if (a) { s.visible = true; s.position.copy(a); var sc = camera.position.distanceTo(a) * 0.058 * pulse; s.scale.set(sc, sc, 1); } else s.visible = false;
      }
      a = held ? anchor(held) : null;
      if (a) { heldSprite.visible = true; heldSprite.position.copy(a); var hs = camera.position.distanceTo(a) * 0.07; heldSprite.scale.set(hs, hs, 1); } else heldSprite.visible = false;
      a = selected ? anchor(selected) : null;
      if (a && !held) { selSprite.visible = true; selSprite.position.copy(a); var ss = camera.position.distanceTo(a) * 0.045; selSprite.scale.set(ss, ss, 1); } else selSprite.visible = false;
      if (dripAt) { var ph = reduced ? 0.3 : (clock * 1.3) % 1; drip.visible = true; drip.position.set(dripAt.x, dripAt.y - ph * ph * 4.2, dripAt.z); drip.scale.setScalar(ph < 0.25 ? 0.5 + ph * 2 : 1); } else drip.visible = false;
      syncPartLabels(); placeLabels();
      renderer.render(scene, camera); dirty = false;
      return true;
    };
    this.dripColor = function (rgb) { drip.material.color.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255); };
    this.snapshot = function () { renderer.render(scene, camera); return canvas.toDataURL('image/jpeg', 0.8); };
    /* where a part sits on the canvas right now, in CSS pixels; null when it is off screen */
    this.screenOf = function (id, body) {
      var a = anchor(id); if (!a) return null;
      if (!body && parts[id]) a = parts[id].at;
      if (body && parts[id] && parts[id].objs[0]) a = new T.Box3().setFromObject(parts[id].objs[0]).getCenter(new T.Vector3());
      camera.updateMatrixWorld(); pv.copy(a).project(camera);
      if (pv.z > 1 || Math.abs(pv.x) > 1 || Math.abs(pv.y) > 1) return null;
      return { x: (pv.x + 1) / 2 * size.w, y: (1 - pv.y) / 2 * size.h };
    };
    this.camera = cam; this.three = { scene: scene, camera: camera, renderer: renderer };
    this.dispose = function () { renderer.dispose(); };
    this.paintColumn(['rgb(183,193,199)']);
    this.setScenario('sec');
    this.resize(); this.view('all', 0);
  }

  root.Lab3D = { Lab: Lab, VALVES: VALVES, CHANNELS: CHANNELS, VIEWS: VIEWS, LIQ: LIQ };
})(typeof self !== 'undefined' ? self : this);
