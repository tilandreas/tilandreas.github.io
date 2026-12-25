/* The 3D map of apoferritin: four real maps, from 16 to 3 angstrom, calculated from the published structure 7A4M by
   tools/maps.py. Only the part of one copy is stored; it is drawn 24 times with the symmetry of the shell. Around it
   stand the class pictures, each where it was seen from. One unit is 10 angstrom. */
(function (root) {
  'use strict';
  function parse(text) {
    var bin = atob(text.trim()), n = bin.length, b = new Uint8Array(n), i; for (i = 0; i < n; i++) b[i] = bin.charCodeAt(i);
    var end = b.indexOf(10) + 1, head = JSON.parse(String.fromCharCode.apply(null, b.subarray(0, end))), at = end;
    head.maps.forEach(function (m) {
      var p = new Int16Array(b.buffer, at, m.points * 3); at += Math.ceil(m.points * 6 / 4) * 4;
      var q = new Int8Array(b.buffer, at, m.points * 4); at += m.points * 4;
      m.index = new Uint16Array(b.buffer, at, m.triangles * 3); at += Math.ceil(m.triangles * 6 / 4) * 4;
      m.pos = new Float32Array(p.length); m.nor = new Float32Array(p.length); for (i = 0; i < p.length; i++) m.pos[i] = p[i] / 1000; for (i = 0; i < m.points; i++) for (var k = 0; k < 3; k++) m.nor[i * 3 + k] = q[i * 4 + k] / 127;
    });
    return head;
  }
  /* o: { T, parent, text, pictures, turns, run, calm } */
  function Shell(o) {
    var T = o.T, self = this, data = parse(o.text), ball = new T.Group(), maps = [], cards = [], blue = new T.Color(0x5fb9d0).convertSRGBToLinear(), gold = new T.Color(0xf0b429).convertSRGBToLinear();
    o.parent.add(ball); this.ball = ball; this.free = 0;     // free: seconds until it turns by itself again after a touch
    var front = null, slim = 3;                             // front: where the first copy lies; slim: the finest surface that is drawn, less on a slow phone
    var knife = new T.Plane(new T.Vector3(-0.28, -0.62, -0.73).normalize(), 99), skin = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, envMapIntensity: 0.45, vertexColors: true, side: T.DoubleSide, clippingPlanes: [knife] }), m4 = new T.Matrix4();
    data.maps.forEach(function (m) {
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new T.BufferAttribute(m.nor, 3)); 
      var tint = new Float32Array(m.pos.length), mid = new T.Vector3();                                                  // deeper is darker, so that rods and grooves can be told apart
      for (var i = 0; i < m.points; i++) { var x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], d = Math.max(0.13, Math.min(1, (Math.hypot(x, y, z) - 3.9) / 2.0)); tint[i * 3] = tint[i * 3 + 1] = tint[i * 3 + 2] = d; mid.x += x; mid.y += y; mid.z += z; }
      g.setAttribute('color', new T.BufferAttribute(tint, 3)); front = mid.normalize(); g.setIndex(new T.BufferAttribute(m.index, 1));
      var mesh = new T.InstancedMesh(g, skin, 24); mesh.frustumCulled = false; mesh.visible = false;
      data.turns.forEach(function (r, i) { m4.set(r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1); mesh.setMatrixAt(i, m4); mesh.setColorAt(i, blue); });
      ball.add(mesh); maps.push(mesh);
    });
    o.turns.forEach(function (t, k) {                      // x points down the picture, y across it, z to the viewer
      var c = document.createElement('canvas'), g; c.width = c.height = 128; g = c.getContext('2d'); g.beginPath(); g.arc(64, 64, 62, 0, 6.2832); g.save(); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(o.pictures, k * 96, 0, 96, 96, 0, 0, 128, 128); g.restore(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
      var x = new T.CanvasTexture(c); x.encoding = T.sRGBEncoding; var p = new T.Mesh(new T.PlaneGeometry(5.6, 5.6), new T.MeshBasicMaterial({ map: x, transparent: true, side: T.DoubleSide, toneMapped: false }));
      m4.makeBasis(new T.Vector3(t[3], t[4], t[5]), new T.Vector3(-t[0], -t[1], -t[2]), new T.Vector3(t[6], t[7], t[8])); p.quaternion.setFromRotationMatrix(m4); p.userData.z = new T.Vector3(t[6], t[7], t[8]); p.visible = false; ball.add(p); cards.push(p);
      var q = new T.Mesh(p.geometry, p.material); q.quaternion.copy(p.quaternion); q.userData.z = p.userData.z.clone().negate(); q.visible = false; ball.add(q); cards.push(q);      // from the opposite side the same picture is seen as in a mirror
    });
    /* the plane is given in the room, and the map stands far from the middle of the room */
    function knifeAt(d) { knife.constant = d - knife.normal.dot(o.parent.position); }
    knifeAt(99);
    var level = -1, spread = 12.5;
    function pick(n) { level = n; maps.forEach(function (m, i) { m.visible = i === Math.min(n, slim); }); }
    this.slim = function (most) { slim = most; pick(level); };
    function paint(one) { maps.forEach(function (m) { m.setColorAt(0, one ? gold : blue); m.instanceColor.needsUpdate = true; }); }
    function around(r, a) { cards.forEach(function (p) { p.position.copy(p.userData.z).multiplyScalar(r); p.material.opacity = a; p.visible = a > 0.01; }); }
    /* s: { cards, level, one, cut } or nothing, when the map is not on show */
    this.put = function (s) { s = s || {}; pick(s.level === undefined ? -1 : s.level); around(spread, s.cards ? 1 : 0); paint(s.one); knifeAt(s.cut ? 0.4 : 99); ball.scale.setScalar(1); if (s.one && !was) { ball.quaternion.copy(facing()); self.free = 3; } was = s.one; };
    var was = 0;
    this.level = function () { return level; };
    this.tick = function (dt) {                            // the knife stays in front of the viewer while the ball turns
      if (self.free > 0) self.free -= dt; else if (!o.calm() && (level >= 0 || cards[0].visible)) ball.rotateOnWorldAxis(new T.Vector3(0, 1, 0), dt * 0.22);
    };
    this.turn = function (dx, dy) { self.free = 4; ball.rotateOnWorldAxis(new T.Vector3(0, 1, 0), dx * 0.009); ball.rotateOnWorldAxis(new T.Vector3(1, 0, 0), dy * 0.009); };
    this.gather = function (then) { o.run(2.6, function (k) { around(spread - (spread - 1) * k, 1 - Math.max(0, k - 0.45) / 0.55); if (k > 0.45) { if (level !== 0) pick(0); ball.scale.setScalar(1); maps[0].scale.setScalar(0.3 + 0.7 * (k - 0.45) / 0.55); } }, function () { maps[0].scale.setScalar(1); then(); }); };
    this.to = function (n, then) { o.run(0.55, function (k) { ball.scale.setScalar(1 - 0.12 * k); }, function () { pick(n); o.run(0.6, function (k) { ball.scale.setScalar(0.88 + 0.12 * k); }, then); }); };
    function facing() { return new T.Quaternion().setFromUnitVectors(front, new T.Vector3(0.12, 0.1, 1).normalize()); }
    this.one = function (then) { var a = ball.quaternion.clone(), b = facing(); self.free = 9; paint(true); o.run(1.8, function (k) { T.Quaternion.slerp(a, b, ball.quaternion, k); }, then); };
    this.cut = function (then) { o.run(2, function (k) { knifeAt(7.5 - 7.1 * k); }, then); };
    this.stretch = function (z) { ball.scale.set(1, z, 1); };
    this.colour = paint; this.geometry = maps[3].geometry; this.turns = data.turns;
  }
  root.Shell = Shell;
})(this);
