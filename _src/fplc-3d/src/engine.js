/* FPLC run trainer: simulation engine.

   Plain JavaScript with no page access, so the same file runs in the browser and in the Node tests.
   The model is a teaching approximation, not a predictor of real runs.
   Numbers tagged [src] come from the manufacturer documents listed in SOURCES.
   Numbers tagged [ill] are illustrative: chosen so the curves look and behave plausibly. */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FPLC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SOURCES = [
    { id: 'akta', title: 'ÄKTA pure User Manual (Cytiva, 29119969)',
      url: 'https://ueb1.sci.muni.cz/ofiz/wp-content/uploads/2023/09/16308_10061.pdf' },
    { id: 'strep', title: 'StrepTrap XT, 1 mL and 5 mL, Instructions for Use (Cytiva, 29401328 AC)',
      url: 'https://cdn.cytivalifesciences.com/api/public/content/digi-32763-pdf' },
    { id: 'sdx', title: 'Superdex 200 Increase 5/150 GL and 10/300 GL, Instructions for Use (Cytiva, 29027271 AI)',
      url: 'https://cdn.cytivalifesciences.com/api/public/content/digi-16443-pdf' }
  ];

  /* The liquid at any point is a vector of fractions and concentrations:
     [0] running-buffer salts (0 = water, 1 = buffer)   [1] elution buffer B (0..1)
     [2] storage solution, 20% ethanol (0..1)            [3...] sample species, mg/mL */
  var BUF = 0, BB = 1, ETH = 2, SP0 = 3;

  var SCENARIOS = {
    affinity: {
      id: 'affinity',
      label: 'Strep-Tactin XT affinity',
      dv: 0.005,            // mL pumped per simulation step
      rec: 0.02,            // mL between recorded chromatogram points
      flowStart: 1, flowStep: 0.5, flowMax: 6,
      usesB: true,
      fracSize: 0.5,        // mL per fraction tube
      condBuffer: 20,       // [ill] mS/cm of the binding buffer
      condB: 3,             // [ill] extra mS/cm of the elution buffer
      bufferA: 'Binding buffer: 100 mM Tris-HCl, 150 mM NaCl, 1 mM EDTA, pH 8',   // [src strep]
      bufferB: 'Elution buffer: binding buffer with 50 mM biotin',                 // [src strep]
      column: {
        kind: 'affinity',
        name: 'Strep-Tactin XT column, 1 mL',
        product: 'StrepTrap XT 1 mL',
        cv: 1,              // [src strep] column volume, mL
        recFlow: 1,         // [src strep] mL/min
        maxFlow: 4,         // [src strep] mL/min
        preLimit: 0.5,      // [src strep] MPa, column hardware limit = pre-column pressure limit
        deltaLimit: null,   // the instructions give no packed-bed limit for this column
        washCV: 5,          // [src strep] water, to remove the ethanol
        equilCV: 5,         // [src strep] binding buffer, at least
        dbc: 10,            // [src strep] mg tagged protein per mL resin at 1 mL/min
        liquid: 0.85,       // [ill] liquid volume as a fraction of the column volume
        cells: 24,          // model resolution along the column
        capacity: 12,       // [ill] mg, static capacity of the 1 mL column
        resist: 0.06,       // [ill] MPa per mL/min in water
        kOn: 6,             // [ill] per min: how fast the tag finds the resin
        kOff: 3,            // [ill] per min: how fast biotin releases the protein
        kOcc: 6,            // [ill] per min: how fast biotin occupies free sites
        b50: 0.05           // [ill] fraction of B at which release runs at half speed
      },
      loops: [2], loop: 2,
      sample: 'clarified, filtered lysate',
      species: [
        { id: 'tgt', name: 'Target protein', color: 1, feed: 1.5, uv: 200, cond: 0, binds: true },
        { id: 'host', name: 'Other proteins', color: 2, feed: 8, uv: 200, cond: 0.2, visc: 0.5 }
      ]
    },

    sec: {
      id: 'sec',
      label: 'Size exclusion',
      dv: 0.01,
      rec: 0.04,
      flowStart: 0.5, flowStep: 0.05, flowMax: 2.5,
      usesB: false,
      fracSize: 0.5,
      condBuffer: 15.5,     // [ill] mS/cm of PBS
      condB: 0,
      bufferA: 'Running buffer: 10 mM phosphate, 140 mM NaCl, pH 7.4 (PBS)',        // [src sdx]
      bufferB: 'Not used in this run',
      column: {
        kind: 'sec',
        name: 'Superdex 200 Increase 10/300 GL',
        product: 'Superdex 200 Increase 10/300 GL',
        cv: 24,             // [src sdx] approximate bed volume, mL
        recFlow: 0.75,      // [src sdx] mL/min, water at 20-25 °C
        maxFlow: 1.8,       // [src sdx] mL/min, water at 20-25 °C
        maxFlowEth: 0.9,    // [src sdx] mL/min, 20% ethanol at 20-25 °C
        preLimit: 5.0,      // [src sdx] MPa, column hardware limit
        deltaLimit: 3.0,    // [src sdx] MPa, typical pressure drop over the packed bed at maximum flow
        washCV: 2,          // [src sdx] water, at least
        equilCV: 2,         // [src sdx] eluent, at least
        sampleMax: 0.5,     // [src sdx] mL, upper end of the recommended sample volume
        resist: 3.0 / 1.8,  // MPa per mL/min in water, from the two [src] numbers above
        bulkVol: 21.3,      // [ill] mL travelled by salts and other small molecules
        bulkCells: 120,
        q0: 0.56,           // [ill] mL/min: peaks broaden with flow as 1 + flow/q0
        bin: 0.02,          // mL of inflow gathered into one tracked parcel
        tubing: 0.12        // mL between injection valve, column and UV cell in this model
      },
      loops: [0.1, 0.5, 2], loop: 0.5,
      sample: 'concentrated affinity eluate',
      /* Elution volumes [ill]: void 8.2 mL and a 44 kDa protein at 14.1 mL are anchored on one published
         calibration of this column type; the target is placed like a protein of about 150 kDa. */
      species: [
        { id: 'tgt', name: 'Target protein', color: 1, feed: 3.0, uv: 200, cond: 0, ve: 12.4, n0: 14000 },
        { id: 'agg', name: 'Aggregates', color: 2, feed: 0.5, uv: 200, cond: 0, ve: 8.2, n0: 9000 },
        { id: 'con', name: 'Smaller protein', color: 3, feed: 0.8, uv: 200, cond: 0, ve: 14.1, n0: 14000 },
        { id: 'lmw', name: 'Small molecules from the sample buffer', color: 0, feed: 1, uv: 8, cond: 7.5, ve: 21.4, n0: 20000, small: true }
      ]
    }
  };

  /* The same affinity column with the sample applied by the sample pump: 10 mL of a more dilute lysate. */
  SCENARIOS.affinityPump = (function () {
    var base = SCENARIOS.affinity, sc = {}, k;
    for (k in base) sc[k] = base[k];
    sc.id = 'affinityPump'; sc.label = 'Strep-Tactin XT affinity, sample pump';
    sc.route = 'pump';
    sc.vessel = 10;                                                  // [ill] mL of sample in the tube at the sample pump inlet
    sc.species = [
      { id: 'tgt', name: 'Target protein', color: 1, feed: 0.3, uv: 200, cond: 0, binds: true },
      { id: 'host', name: 'Other proteins', color: 2, feed: 3, uv: 200, cond: 0.5, visc: 0.5 }
    ];
    return sc;
  })();
  SCENARIOS.affinity.route = 'loop'; SCENARIOS.sec.route = 'loop';

  /* System constants shared by all runs. */
  var SYS = {
    mixer: 1.4,         // [src akta] mL, mixer chamber mounted at delivery on an ÄKTA pure 25
    restrictor: 0.2,    // [src akta] MPa, back pressure of the flow restrictor
    lineA: 0.9,         // [ill] mL of inlet tubing and pump head on the A side
    tube: 0.06,         // [ill] mL of tubing between valves
    rAfter: 0.01,       // [ill] MPa per mL/min, tubing after the column
    rBefore: 0.03,      // [ill] MPa per mL/min, tubing before the column
    bottle: { water: 500, buffer: 500, B: 100 }   // mL at the start
  };

  /* ---------- small helpers ---------- */

  function prng(seed) {                       // deterministic noise, so a replayed run is identical
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* A chain of stirred cells. Liquid pushed in at one end mixes through each cell in turn.
     push() is exact for each cell and conserves mass: cout is the average outflow over the step. */
  function Chain(n, vol, K) {
    this.n = n; this.K = K; this.vol = vol; this.vc = vol / n;
    this.c = new Float64Array(n * K);
    this._t = new Float64Array(K);
  }
  Chain.prototype.fill = function (comp) {
    for (var i = 0; i < this.n; i++) for (var k = 0; k < this.K; k++) this.c[i * this.K + k] = comp[k];
  };
  Chain.prototype.push = function (dv, cin, cout) {
    var K = this.K, n = this.n, c = this.c, t = this._t;
    var x = dv / this.vc, f = Math.exp(-x), g = (1 - f) / x, i, k, o, old;
    for (k = 0; k < K; k++) t[k] = cin[k];
    for (i = 0; i < n; i++) {
      o = i * K;
      for (k = 0; k < K; k++) {
        old = c[o + k];
        c[o + k] = t[k] + (old - t[k]) * f;
        t[k] = t[k] * (1 - g) + old * g;
      }
    }
    for (k = 0; k < K; k++) cout[k] = t[k];
  };
  Chain.prototype.mass = function (k) {
    var m = 0; for (var i = 0; i < this.n; i++) m += this.c[i * this.K + k];
    return m * this.vc;
  };
  Chain.prototype.last = function (k) { return this.c[(this.n - 1) * this.K + k]; };

  /* ---------- affinity column: stirred cells with binding and biotin elution ---------- */

  function AffinityColumn(cfg, K, species) {
    this.cfg = cfg; this.K = K;
    this.n = cfg.cells;
    this.vc = cfg.cv * cfg.liquid / this.n;
    this.qmax = cfg.capacity / this.n;
    this.c = new Float64Array(this.n * K);
    this.q = new Float64Array(this.n);        // mg of target bound in each cell
    this.occ = new Float64Array(this.n);      // fraction of sites taken by biotin
    this._t = new Float64Array(K);
    this.iT = -1; this.iH = -1; this.hostFeed = 1; this.hostVisc = 0; this.tFeed = 1;
    for (var s = 0; s < species.length; s++) {
      if (species[s].binds) { this.iT = SP0 + s; this.tFeed = species[s].feed; }
      if (species[s].visc) { this.iH = SP0 + s; this.hostFeed = species[s].feed; this.hostVisc = species[s].visc; }
    }
    for (var i = 0; i < this.n; i++) this.c[i * K + ETH] = 1;       // delivered in 20% ethanol
  }
  AffinityColumn.prototype.push = function (dv, dtMin, cin, cout) {
    var K = this.K, n = this.n, c = this.c, t = this._t, cfg = this.cfg, vc = this.vc, iT = this.iT;
    var x = dv / vc, f = Math.exp(-x), g = (1 - f) / x, i, k, o, old, b, beff, free, cT, bind, des;
    var pOn = 1 - Math.exp(-cfg.kOn * dtMin);
    for (k = 0; k < K; k++) t[k] = cin[k];
    for (i = 0; i < n; i++) {
      o = i * K;
      for (k = 0; k < K; k++) {
        old = c[o + k];
        c[o + k] = t[k] + (old - t[k]) * f;
        t[k] = t[k] * (1 - g) + old * g;
      }
      b = c[o + BB]; beff = b / (b + cfg.b50);
      cT = c[o + iT];
      free = this.qmax * (1 - this.occ[i]) - this.q[i];
      if (cT > 0 && free > 0) {                                      // the tag binds free sites
        bind = Math.min(cT * vc, free) * pOn * (1 - beff);
        this.q[i] += bind; c[o + iT] -= bind / vc;
      }
      if (this.q[i] > 0 && beff > 0) {                               // biotin releases bound protein
        des = this.q[i] * (1 - Math.exp(-cfg.kOff * beff * dtMin));
        this.q[i] -= des; c[o + iT] += des / vc;
      }
      if (b > 0) this.occ[i] += (1 - this.occ[i]) * (1 - Math.exp(-cfg.kOcc * b * dtMin));
    }
    for (k = 0; k < K; k++) cout[k] = t[k];
  };
  AffinityColumn.prototype.bound = function () { var m = 0; for (var i = 0; i < this.n; i++) m += this.q[i]; return m; };
  AffinityColumn.prototype.mobile = function (k) { var m = 0; for (var i = 0; i < this.n; i++) m += this.c[i * this.K + k]; return m * this.vc; };
  AffinityColumn.prototype.range = function (k) {
    var lo = Infinity, hi = -Infinity, v;
    for (var i = 0; i < this.n; i++) { v = this.c[i * this.K + k]; if (v < lo) lo = v; if (v > hi) hi = v; }
    return [lo, hi];
  };
  AffinityColumn.prototype.outlet = function (k) { return this.c[(this.n - 1) * this.K + k]; };
  AffinityColumn.prototype.viscosity = function () {
    var e = 0, h = 0;
    for (var i = 0; i < this.n; i++) { e += this.c[i * this.K + ETH]; if (this.iH >= 0) h += this.c[i * this.K + this.iH]; }
    return 1 + e / this.n + this.hostVisc * (h / this.n) / this.hostFeed;
  };
  /* What the column holds, slice by slice from top to bottom, each value 0..1, for drawing. */
  AffinityColumn.prototype.profile = function (nSp) {
    var n = this.n, K = this.K, out = { n: n, eth: new Float64Array(n), b: new Float64Array(n), sp: [] }, s, i;
    for (s = 0; s < nSp; s++) out.sp.push(new Float64Array(n));
    for (i = 0; i < n; i++) {
      out.eth[i] = this.c[i * K + ETH];
      out.b[i] = this.c[i * K + BB];
      for (s = 0; s < nSp; s++) {
        var idx = SP0 + s, v;
        if (idx === this.iT) v = this.c[i * K + idx] / this.tFeed + this.q[i] / (this.qmax * 0.6);
        else v = this.c[i * K + idx] / (idx === this.iH ? this.hostFeed : 1);
        out.sp[s][i] = v > 1 ? 1 : v;
      }
    }
    return out;
  };

  /* ---------- size exclusion column ----------
     Nothing binds, so each species simply takes its own volume to travel the column and spreads
     as it goes. Small buffer molecules use a chain of cells; proteins are tracked as parcels
     whose outflow is a bell curve around the species' elution volume. */

  function SecColumn(cfg, K, species) {
    this.cfg = cfg; this.K = K; this.species = species; this.nSp = species.length;
    this.bulk = new Chain(cfg.bulkCells, cfg.bulkVol, 3);
    this.bulk.fill([0, 0, 1]);                                       // delivered in 20% ethanol
    this.parcels = [];
    this.V = 0;                                                      // mL pushed through the column
    this.A = 0;                                                      // the same, weighted by flow-dependent broadening
    this.binVol = 0; this.binM = new Float64Array(this.nSp);
    this.damage = 1;                                                 // < 1 after the bed has been compressed
    this._bi = new Float64Array(3); this._bo = new Float64Array(3);
    this.ve = []; this.n0 = []; this.veMax = 0;
    for (var s = 0; s < this.nSp; s++) {
      this.ve.push(species[s].ve - cfg.tubing);
      this.n0.push(species[s].n0);
      if (this.ve[s] > this.veMax) this.veMax = this.ve[s];
    }
  }
  SecColumn.prototype.push = function (dv, dtMin, cin, cout, flow) {
    var s, p, i, d, favg, sd, x, m, any = false, nSp = this.nSp;
    var broad = 1 + flow / this.cfg.q0;
    this._bi[0] = cin[BUF]; this._bi[1] = cin[BB]; this._bi[2] = cin[ETH];
    this.bulk.push(dv, this._bi, this._bo);
    cout[BUF] = this._bo[0]; cout[BB] = this._bo[1]; cout[ETH] = this._bo[2];

    for (s = 0; s < nSp; s++) this.binM[s] += cin[SP0 + s] * dv;
    this.binVol += dv; this.V += dv; this.A += dv * broad;
    if (this.binVol >= this.cfg.bin - 1e-9) {
      for (s = 0; s < nSp; s++) if (this.binM[s] > 1e-10) any = true;
      if (any) this.parcels.push({ v: this.V - this.binVol / 2, a: this.A - this.binVol / 2 * broad, m: this.binM });
      this.binM = new Float64Array(nSp); this.binVol = 0;
    }

    for (s = 0; s < nSp; s++) cout[SP0 + s] = 0;
    for (i = 0; i < this.parcels.length; i++) {
      p = this.parcels[i]; d = this.V - p.v;
      if (d <= 0) continue;
      favg = (this.A - p.a) / d;
      for (s = 0; s < nSp; s++) {
        m = p.m[s]; if (m <= 0) continue;
        sd = this.ve[s] * Math.sqrt(favg / (this.n0[s] * this.damage));
        x = d - this.ve[s];
        if (x > -5 * sd && x < 5 * sd) cout[SP0 + s] += m * Math.exp(-0.5 * x * x / (sd * sd)) / (sd * 2.5066282746);
      }
    }
    while (this.parcels.length && this.V - this.parcels[0].v > this.veMax * 1.25 + 2) this.parcels.shift();
  };
  SecColumn.prototype.range = function (k) {
    var j = k === BUF ? 0 : k === BB ? 1 : 2, lo = Infinity, hi = -Infinity, v;
    for (var i = 0; i < this.bulk.n; i++) { v = this.bulk.c[i * 3 + j]; if (v < lo) lo = v; if (v > hi) hi = v; }
    return [lo, hi];
  };
  SecColumn.prototype.outlet = function (k) { return this.bulk.last(k === BUF ? 0 : k === BB ? 1 : 2); };
  SecColumn.prototype.viscosity = function () {
    var e = 0; for (var i = 0; i < this.bulk.n; i++) e += this.bulk.c[i * 3 + 2];
    return 1 + e / this.bulk.n;                                      // 20% ethanol: twice the back pressure of water
  };
  SecColumn.prototype.inColumn = function (s) {                       // mg of species s still travelling
    var m = this.binM[s], p, d, sd, favg;
    for (var i = 0; i < this.parcels.length; i++) {
      p = this.parcels[i]; d = this.V - p.v;
      favg = d > 0 ? (this.A - p.a) / d : 1;
      sd = this.ve[s] * Math.sqrt(favg / (this.n0[s] * this.damage));
      if (d < this.ve[s] + 4 * sd) m += p.m[s] * (d < this.ve[s] - 4 * sd ? 1 : 0.5);
    }
    return m;
  };
  SecColumn.prototype.profile = function (nSp) {
    var n = 60, out = { n: n, eth: new Float64Array(n), b: new Float64Array(n), sp: [] }, s, i, j, p, d, favg, sd, z, x, v;
    var step = this.bulk.n / n;
    for (i = 0; i < n; i++) out.eth[i] = this.bulk.c[Math.floor((i + 0.5) * step) * 3 + 2];
    for (s = 0; s < nSp; s++) {
      var arr = new Float64Array(n), ve = this.ve[s], feed = this.species[s].feed;
      if (!this.species[s].small) {
        for (j = 0; j < this.parcels.length; j++) {
          p = this.parcels[j]; if (p.m[s] <= 0) continue;
          d = this.V - p.v; if (d <= 0 || d > ve * 1.05) continue;
          favg = (this.A - p.a) / d;
          sd = Math.sqrt(ve * d * favg / (this.n0[s] * this.damage)) + 0.02;
          for (i = 0; i < n; i++) {
            z = (i + 0.5) / n * ve; x = z - d;
            if (x > -4 * sd && x < 4 * sd) arr[i] += p.m[s] * Math.exp(-0.5 * x * x / (sd * sd)) / (sd * 2.5066282746);
          }
        }
        for (i = 0; i < n; i++) { v = arr[i] / feed; arr[i] = v > 1 ? 1 : v; }
      }
      out.sp.push(arr);
    }
    return out;
  };

  /* ---------- the instrument ---------- */

  function Sim(id, seed, opts) {
    var sc = SCENARIOS[id];
    if (!sc) throw new Error('Unknown run type: ' + id);
    var nSp = sc.species.length, K = SP0 + nSp, s;
    this.sc = sc; this.K = K; this.nSp = nSp; this.dv = sc.dv;
    this.rand = prng(seed || 7);

    this.st = {
      running: false, flow: sc.flowStart, pctB: 0, inletA: 'water',
      inj: 'load', colv: 'bypass', out: 'waste',
      alarmPre: null, alarmDelta: null, loop: sc.loop,
      t: 0, vol: 0, n: 0,                       // simulated seconds, mL pumped, steps taken
      uvZero: 0, uv: 0, uvRaw: 0, cond: 0, pPre: 0, pDelta: 0, pSys: 0, sampleFlow: sc.column.recFlow, methodEnded: false, hold: false,
      alarm: null                               // the alarm that last stopped the pump
    };
    this.bottle = { water: SYS.bottle.water, buffer: SYS.bottle.buffer, B: SYS.bottle.B };

    this.inletComp = { water: new Float64Array(K), buffer: new Float64Array(K) };
    this.inletComp.buffer[BUF] = 1;
    this.compB = new Float64Array(K); this.compB[BUF] = 1; this.compB[BB] = 1;
    this.sampleComp = new Float64Array(K); this.sampleComp[BUF] = 1;
    for (s = 0; s < nSp; s++) this.sampleComp[SP0 + s] = sc.species[s].feed;

    this.lineA = new Chain(3, SYS.lineA, K);
    this.mixer = new Chain(1, SYS.mixer, K);
    this.loopC = new Chain(10, sc.loop, K);
    this.t1 = new Chain(2, SYS.tube, K);
    this.byp = new Chain(1, SYS.tube / 2, K);
    this.t2 = new Chain(2, SYS.tube, K);
    this.col = sc.column.kind === 'sec' ? new SecColumn(sc.column, K, sc.species) : new AffinityColumn(sc.column, K, sc.species);
    this.prepared = !!(opts && opts.prepared);
    if (this.prepared) {                                             // column already connected and washed with water
      if (this.col.bulk) this.col.bulk.fill([0, 0, 0]);
      else for (s = 0; s < this.col.n; s++) this.col.c[s * K + ETH] = 0;
      /* the pumps, the mixer and the tubing up to the column valve were flushed with buffer */
      this.lineA.fill(this.inletComp.buffer); this.mixer.fill(this.inletComp.buffer); this.t1.fill(this.inletComp.buffer);
      this.loopC.fill(this.inletComp.buffer);
    }
    this.vessel = 0; this.vessel0 = 0;                               // mL of sample in the tube at the sample pump inlet
    this.sampleLine = new Chain(2, 0.3, K); this.sampleLine.fill(this.inletComp.buffer);
    this.fracSize = sc.fracSize;
    this.rack = (opts && opts.rack) || Infinity;                     // how many tubes the fraction collector holds
    this.program = null; this.method = null; this.phaseMarks = [];

    this._a = new Float64Array(K); this._x = new Float64Array(K); this._y = new Float64Array(K);
    this.uvCell = new Float64Array(K);          // what is in the UV cell right now
    this.afterInj = new Float64Array(K);        // what leaves the injection valve right now

    this.budget = 0;                            // mL the pump still owes
    this.nextRec = 0;

    this.data = { vol: [], t: [], uv: [], cond: [], pb: [], pPre: [], pDel: [], sp: [] };
    for (s = 0; s < nSp; s++) this.data.sp.push([]);
    this.tubes = [];                            // fraction collector
    this.openTube = null;
    this.marks = [];                            // injections
    this.log = [];                              // what the user did, for the run log
    this.actions = [];                          // the same, in replayable form

    this.led = {                                // mass ledger, mg per species
      loaded: new Float64Array(nSp), applied: new Float64Array(nSp), entered: new Float64Array(nSp),
      bypassed: new Float64Array(nSp), waste: new Float64Array(nSp), frac: new Float64Array(nSp),
      discarded: new Float64Array(nSp), flowThrough: 0, collectedAfterElution: 0, wastedAfterElution: 0
    };
    this.flags = {
      alarmAtColumnStart: null, firstColumnVol: null, ethMetSalt: false, trips: [], sampleEmpty: null,
      hardware: null, bed: null, overVol: 0, overBedVol: 0, air: null, rackFull: null,
      loadFlowMax: 0, zeroedAt: null, zeroedEquilibrated: false,
      elutionStart: null, hostAtElution: null, uvAtElution: null,
      sinceInlet: 0, flowAtInjection: null, sepFlowMax: 0
    };
    this._event('Run set up. The column is stored in 20% ethanol.', 'info');
  }

  Sim.prototype._event = function (text, kind) {
    this.log.push({ vol: this.st.vol, t: this.st.t, text: text, kind: kind || 'act' });
  };
  Sim.prototype._act = function (name, value) { this.actions.push({ n: this.st.n, a: name, v: value }); };

  Sim.prototype.columnState = function () {
    var e = this.col.range(ETH), b = this.col.range(BUF), x = this.col.range(BB);
    return { ethMax: e[1], bufMin: b[0], bMax: x[1], ethOut: this.col.outlet(ETH), bufOut: this.col.outlet(BUF) };
  };
  Sim.prototype.equilibrated = function () {
    var c = this.columnState();
    return c.bufMin >= 0.95 && c.ethMax <= 0.02 && c.bMax <= 0.02;
  };
  Sim.prototype.loopMass = function (s) { return this.loopC.mass(SP0 + s); };

  /* ----- controls: each returns { ok, msg } so the page can explain a refusal ----- */

  Sim.prototype.setFlow = function (q) {
    q = Math.max(0, Math.min(this.sc.flowMax, Math.round(q * 100) / 100));
    if (q === this.st.flow) return { ok: true };
    this.st.flow = q; this._act('flow', q);
    this._event('Flow set to ' + q.toFixed(2) + ' mL/min.');
    if (q === 0 && this.st.running) { this.st.running = false; }
    return { ok: true };
  };
  Sim.prototype.setPctB = function (p) {
    if (!this.sc.usesB) return { ok: false, msg: 'This run uses one buffer only.' };
    p = Math.max(0, Math.min(100, Math.round(p)));
    if (p === this.st.pctB) return { ok: true };
    this.st.pctB = p; this._act('pctB', p);
    this._event('Buffer mix set to ' + p + '% B.');
    if (p > 0 && this.marks.length && this.flags.elutionStart === null) {
      this.flags.elutionStart = this.st.vol;
      this.flags.uvAtElution = this.st.uv;
      var iH = this.col.iH;
      this.flags.hostAtElution = iH >= 0 ? this.uvCell[iH] / this.col.hostFeed : 0;
    }
    return { ok: true };
  };
  Sim.prototype.setInletA = function (which) {
    if (which !== 'water' && which !== 'buffer') return { ok: false, msg: 'Inlet A is either water or buffer.' };
    if (which === this.st.inletA) return { ok: true };
    this.st.inletA = which; this.flags.sinceInlet = 0; this._act('inletA', which);
    this._event('Inlet A switched to ' + (which === 'water' ? 'water.' : 'buffer.'));
    return { ok: true };
  };
  Sim.prototype.setInj = function (pos) {
    if (pos !== 'load' && pos !== 'inject' && pos !== 'direct') return { ok: false, msg: 'Unknown valve position.' };
    if (pos === this.st.inj) return { ok: true };
    this.st.inj = pos; this._act('inj', pos);
    if (pos === 'load') { this._event('Injection valve to Manual load.'); return { ok: true }; }
    var pumpRoute = pos === 'direct', has = pumpRoute && this.vessel > 1e-6;
    if (!pumpRoute) for (var s = 0; s < this.nSp; s++) if (this.loopMass(s) > 1e-6) has = true;
    if (has) {
      this.marks.push({
        technique: pumpRoute ? 'pump' : 'loop',
        vol: this.st.vol, n: this.st.n, colv: this.st.colv, flow: pumpRoute ? this.st.sampleFlow : this.st.flow, loop: this.st.loop,
        equilibrated: this.equilibrated(), state: this.columnState(),
        zeroed: this.flags.zeroedEquilibrated, alarmPre: this.st.alarmPre, alarmDelta: this.st.alarmDelta
      });
      if (this.flags.flowAtInjection === null) this.flags.flowAtInjection = pumpRoute ? this.st.sampleFlow : this.st.flow;
      this._event(pumpRoute ? 'Injection valve to Direct inject: the sample pump delivers the sample onto the column.'
        : 'Injection valve to Inject: the pump pushes the sample out of the loop.', 'mark');
    } else this._event(pumpRoute ? 'Injection valve to Direct inject. There is no sample at the sample pump inlet.' : 'Injection valve to Inject. The loop holds no sample.');
    return { ok: true };
  };
  Sim.prototype.setColv = function (pos) {
    if (pos !== 'bypass' && pos !== 'column') return { ok: false, msg: 'Unknown valve position.' };
    if (pos === this.st.colv) return { ok: true };
    this.st.colv = pos; this._act('colv', pos);
    this._event(pos === 'column' ? 'Column valve to Column (down flow).' : 'Column valve to By-pass.');
    return { ok: true };
  };
  Sim.prototype.setOut = function (pos) {
    if (pos !== 'waste' && pos !== 'frac') return { ok: false, msg: 'Unknown valve position.' };
    if (pos === this.st.out) return { ok: true };
    this.st.out = pos; this._act('out', pos);
    if (pos === 'waste') this._closeTube();
    this._event(pos === 'frac' ? 'Outlet valve to the fraction collector.' : 'Outlet valve to waste.');
    return { ok: true };
  };
  Sim.prototype.setAlarm = function (which, value) {
    var key = which === 'delta' ? 'alarmDelta' : 'alarmPre';
    if (value !== null) {
      value = Math.round(Number(value) * 100) / 100;
      if (!(value > 0) || value > 20) return { ok: false, msg: 'Enter a limit between 0.01 and 20 MPa.' };
    }
    if (this.st[key] === value) return { ok: true };
    this.st[key] = value; this._act(key, value);
    this._event((which === 'delta' ? 'Delta column' : 'Pre-column') + ' pressure alarm ' + (value === null ? 'switched off.' : 'set to ' + value.toFixed(2) + ' MPa.'));
    return { ok: true };
  };
  Sim.prototype.autoZero = function () {
    this.st.uvZero = this.st.uvRaw; this.st.uv = 0; this._act('zero', 1);
    this.flags.zeroedAt = this.st.vol;
    this.flags.zeroedEquilibrated = this.st.colv === 'column' && this.equilibrated();
    this._event('UV auto-zeroed.');
    return { ok: true };
  };
  Sim.prototype.setLoop = function (vol) {
    if (this.sc.loops.indexOf(vol) < 0) return { ok: false, msg: 'That loop size is not available here.' };
    if (vol === this.st.loop) return { ok: true };
    if (this.st.inj !== 'load') return { ok: false, msg: 'Turn the injection valve to Load before you change the loop.' };
    for (var s = 0; s < this.nSp; s++) if (this.loopMass(s) > 1e-6) return { ok: false, msg: 'The loop still holds sample. Inject it first, or restart the run.' };
    this.st.loop = vol; this._act('loop', vol);
    this.loopC = new Chain(10, vol, this.K);
    this.loopC.fill(this.mixer.c);
    this._event('Sample loop changed to ' + fmtVol(vol) + '.');
    return { ok: true };
  };
  Sim.prototype.fillLoop = function () {
    if (this.st.inj !== 'load') return { ok: false, msg: 'Turn the injection valve to Load first. In Inject the loop is part of the flow path and cannot be filled.' };
    for (var s = 0; s < this.nSp; s++) {
      this.led.discarded[s] += this.loopMass(s);            // an earlier filling is pushed out to waste
      this.led.loaded[s] += this.sc.species[s].feed * this.st.loop;
    }
    this.loopC.fill(this.sampleComp); this._act('fill', 1);
    this._event('Loop filled by syringe with ' + fmtVol(this.st.loop) + ' of ' + this.sc.sample + '.');
    return { ok: true };
  };
  Sim.prototype.start = function () {
    if (this.st.running) return { ok: true };
    if (this.st.flow <= 0) return { ok: false, msg: 'Set a flow rate above zero first.' };
    this.st.alarm = null; this.st.running = true; this._act('start', 1);
    this._event('Pump started at ' + this.st.flow.toFixed(2) + ' mL/min.');
    return { ok: true };
  };
  Sim.prototype.pause = function () {
    if (!this.st.running) return { ok: true };
    this.st.running = false; this.budget = 0; this._act('pause', 1);
    this._event('Pump paused.');
    return { ok: true };
  };
  Sim.prototype.refill = function () {
    this.bottle.water = SYS.bottle.water; this.bottle.buffer = SYS.bottle.buffer; this.bottle.B = SYS.bottle.B;
    this._act('refill', 1); this._event('Buffer bottles refilled.');
    return { ok: true };
  };

  function fmtVol(v) { return v < 1 ? Math.round(v * 1000) + ' µL' : v + ' mL'; }

  /* ----- time ----- */

  /* Advance by simulated seconds. Returns the number of steps taken. */
  Sim.prototype.advance = function (seconds, maxSteps) {
    var st = this.st, n = 0, cap = maxSteps || 4000;
    var q = this.q();
    if (!st.running || q <= 0) return 0;
    this.budget += q / 60 * seconds;
    if (this.budget > cap * this.dv) this.budget = cap * this.dv;
    while (this.budget >= this.dv && st.running) { this._step(); this.budget -= this.dv; n++; }
    if (!st.running) this.budget = 0;
    return n;
  };
  /* Pump a given volume, for tests and for the example run. */
  Sim.prototype.pump = function (ml) {
    var steps = Math.round(ml / this.dv), n = 0;
    while (n < steps && this.st.running && this.q() > 0) { this._step(); n++; }
    return n * this.dv;
  };

  Sim.prototype.q = function () { return this.st.inj === 'direct' ? this.st.sampleFlow : this.st.flow; };

  Sim.prototype._trip = function (kind, value, limit) {
    var st = this.st;
    st.running = false; this.budget = 0;
    st.alarm = { kind: kind, value: value, limit: limit, vol: st.vol };
    this.flags.trips.push({ kind: kind, value: value, limit: limit, vol: st.vol, flow: this.q() });
    var name = kind === 'pre' ? 'Pre-column pressure' : kind === 'delta' ? 'Delta column pressure' : 'Air sensor';
    this._event(kind === 'air' ? 'Alarm: a buffer bottle is empty. The pump stopped before air reached the column.'
      : kind === 'sample' ? 'Alarm: there is no sample left at the sample pump inlet. The air sensor stopped the sample pump before air reached the column.'
      : 'Alarm: ' + name.toLowerCase() + ' ' + value.toFixed(2) + ' MPa is over the limit of ' + limit.toFixed(2) + ' MPa. The pump stopped.', 'alarm');
  };

  Sim.prototype._step = function () {
    var st = this.st, sc = this.sc, col = sc.column, dv = this.dv, K = this.K, nSp = this.nSp;
    if (this.program) { if (st.hold) this.program.t0 += this.dv; else { this._tick(); if (!st.running) return; } }
    var direct = st.inj === 'direct';
    var q = direct ? st.sampleFlow : st.flow, dtMin = dv / q, fB = sc.usesB ? st.pctB / 100 : 0;
    var a = this._a, x = this._x, y = this._y, k, s, inline = st.colv === 'column';

    if (direct) {
      /* sample pump: the sample goes straight to the column, the system pump flow goes to waste */
      if (this.vessel < dv - 1e-7) { this._trip('sample', 0, 0); this.flags.sampleEmpty = st.vol; return; }
      this.vessel -= dv;
      this.sampleLine.push(dv, this.sampleComp, x);
      for (s = 0; s < nSp; s++) this.led.applied[s] += x[SP0 + s] * dv;
    } else {
      /* inlets and pumps */
      var dvA = dv * (1 - fB);
      if (dvA > 0) {
        if (this.bottle[st.inletA] < dvA) { this._trip('air', 0, 0); this.flags.air = st.vol; return; }
        this.lineA.push(dvA, this.inletComp[st.inletA], a);
        this.bottle[st.inletA] -= dvA;
      } else for (k = 0; k < K; k++) a[k] = 0;
      if (fB > 0) {
        if (this.bottle.B < dv * fB) { this._trip('air', 0, 0); this.flags.air = st.vol; return; }
        this.bottle.B -= dv * fB;
      }
      for (k = 0; k < K; k++) x[k] = (1 - fB) * a[k] + fB * this.compB[k];
      this.mixer.push(dv, x, y);

      /* injection valve */
      if (st.inj === 'inject') {
        this.loopC.push(dv, y, x);
        for (s = 0; s < nSp; s++) this.led.applied[s] += x[SP0 + s] * dv;
      } else for (k = 0; k < K; k++) x[k] = y[k];
    }
    for (k = 0; k < K; k++) this.afterInj[k] = x[k];
    this.t1.push(dv, x, y);

    /* column valve */
    if (inline) {
      if (this.flags.firstColumnVol === null) {
        this.flags.firstColumnVol = st.vol;
        this.flags.alarmAtColumnStart = this._alarmsFit();
      }
      for (s = 0; s < nSp; s++) this.led.entered[s] += y[SP0 + s] * dv;
      if (y[SP0] > 1e-4 && q > this.flags.loadFlowMax) this.flags.loadFlowMax = q;
      this.col.push(dv, dtMin, y, x, q);
      if (this.flags.elutionStart === null) this.led.flowThrough += x[SP0] * dv;
      this.flags.sinceInlet += dv;
      if (!this.flags.ethMetSalt) {
        var cs = this.col.range(ETH), cb = this.col.range(BUF);
        if (cs[1] > 0.3 && cb[1] > 0.3) this.flags.ethMetSalt = true;
      }
    } else {
      for (s = 0; s < nSp; s++) this.led.bypassed[s] += y[SP0 + s] * dv;
      this.byp.push(dv, y, x);
    }
    this.t2.push(dv, x, y);
    for (k = 0; k < K; k++) this.uvCell[k] = y[k];

    /* monitors */
    var uv = 3 * y[BUF] + 1.5 * y[ETH], cond = 0.02 + sc.condBuffer * y[BUF] + sc.condB * y[BB];
    for (s = 0; s < nSp; s++) { uv += sc.species[s].uv * y[SP0 + s]; cond += sc.species[s].cond * y[SP0 + s]; }
    st.uvRaw = uv; st.uv = uv - st.uvZero; st.cond = cond;

    /* outlet valve */
    var elut = this.flags.elutionStart !== null, iT = this.col.iT;
    var toFrac = st.out === 'frac';
    if (toFrac && !this.openTube && this.tubes.length >= this.rack) {
      toFrac = false;
      if (this.flags.rackFull === null) {
        this.flags.rackFull = st.vol;
        this._event('The fraction collector has no empty tube left. The eluate goes to waste.', 'alarm');
      }
    }
    if (toFrac) {
      var tube = this.openTube;
      if (!tube) {
        tube = this.openTube = { i: this.tubes.length + 1, v0: st.vol, v1: st.vol, vol: 0, m: new Float64Array(nSp), uvMax: 0, done: false };
        this.tubes.push(tube);
      }
      tube.vol += dv; tube.v1 = st.vol + dv;
      for (s = 0; s < nSp; s++) { tube.m[s] += y[SP0 + s] * dv; this.led.frac[s] += y[SP0 + s] * dv; }
      if (st.uv > tube.uvMax) tube.uvMax = st.uv;
      if (elut && iT >= 0) this.led.collectedAfterElution += y[iT] * dv;
      if (tube.vol >= this.fracSize - 1e-9) { tube.done = true; this.openTube = null; }
    } else {
      for (s = 0; s < nSp; s++) this.led.waste[s] += y[SP0 + s] * dv;
      if (elut && iT >= 0) this.led.wastedAfterElution += y[iT] * dv;
    }

    /* pressure */
    var eta = this.col.viscosity();
    var dP = inline ? col.resist * q * eta : 0;
    var after = SYS.restrictor + SYS.rAfter * q;
    st.pDelta = dP; st.pPre = dP + after; st.pSys = st.pPre + SYS.rBefore * q;
    if (this.marks.length && inline && q > this.flags.sepFlowMax) this.flags.sepFlowMax = q;

    st.vol += dv; st.t += dtMin * 60; st.n++;

    if (st.vol >= this.nextRec - 1e-9) {
      var D = this.data;
      D.vol.push(st.vol); D.t.push(st.t);
      D.uv.push(st.uv + (this.rand() - 0.5) * 0.4);
      D.cond.push(cond); D.pb.push(sc.usesB ? st.pctB : 0);
      D.pPre.push(st.pPre); D.pDel.push(dP);
      for (s = 0; s < nSp; s++) D.sp[s].push(sc.species[s].uv * y[SP0 + s]);
      this.nextRec = st.vol + sc.rec;
    }

    /* alarms, and what happens when no alarm protects the column */
    if (st.alarmPre !== null && st.pPre > st.alarmPre + 1e-9) { this._trip('pre', st.pPre, st.alarmPre); return; }
    if (st.alarmDelta !== null && inline && dP > st.alarmDelta + 1e-9) { this._trip('delta', dP, st.alarmDelta); return; }
    if (inline && st.pPre > col.preLimit + 1e-9) {
      this.flags.overVol += dv;
      if (this.flags.overVol > 0.2 && !this.flags.hardware) {
        this.flags.hardware = { vol: st.vol, value: st.pPre, flow: q };
        this._event('The pre-column pressure reached ' + st.pPre.toFixed(2) + ' MPa, above the ' + col.preLimit.toFixed(1) + ' MPa the column hardware tolerates. No alarm was set to stop it.', 'alarm');
      }
    }
    if (inline && col.deltaLimit !== null && dP > col.deltaLimit + 1e-9) {
      this.flags.overBedVol += dv;
      if (this.flags.overBedVol > 0.2 && !this.flags.bed) {
        this.flags.bed = { vol: st.vol, value: dP, flow: q };
        if (this.col.damage !== undefined) this.col.damage = 0.3;
        this._event('The pressure drop over the packed bed reached ' + dP.toFixed(2) + ' MPa, above its ' + col.deltaLimit.toFixed(1) + ' MPa limit. The bed is compressed and peaks will be broader from now on.', 'alarm');
      }
    }
  };

  Sim.prototype._alarmsFit = function () {
    var st = this.st, col = this.sc.column;
    if (st.alarmPre === null || st.alarmPre > col.preLimit + 1e-9) return false;
    if (col.deltaLimit !== null && (st.alarmDelta === null || st.alarmDelta > col.deltaLimit + 1e-9)) return false;
    return true;
  };
  Sim.prototype._closeTube = function () {
    if (this.openTube) { this.openTube.done = true; this.openTube = null; }
  };

  /* ----- what the page asks about the run ----- */

  Sim.prototype.sinceInjection = function () { return this.marks.length ? this.st.vol - this.marks[0].vol : null; };
  Sim.prototype.targetIndex = function () { for (var s = 0; s < this.nSp; s++) if (this.sc.species[s].id === 'tgt') return s; return 0; };
  Sim.prototype.loopLeft = function () {                               // fraction of the loaded sample still in the loop
    var s = this.targetIndex(), loaded = this.led.loaded[s] - this.led.discarded[s];
    return loaded > 0 ? this.loopMass(s) / loaded : 0;
  };
  Sim.prototype.targetInColumn = function () {
    var s = this.targetIndex();
    if (this.col.bound) return this.col.bound() + this.col.mobile(SP0 + s);
    return this.col.inColumn(s);
  };

  /* The pooled tubes: volume, mass of each species, yield and purity. from/to are tube numbers. */
  Sim.prototype.pool = function (from, to) {
    var nSp = this.nSp, m = new Float64Array(nSp), vol = 0, i, s, t = this.targetIndex(), prot = 0;
    for (i = 0; i < this.tubes.length; i++) {
      var tube = this.tubes[i];
      if (tube.i >= from && tube.i <= to) { vol += tube.vol; for (s = 0; s < nSp; s++) m[s] += tube.m[s]; }
    }
    for (s = 0; s < nSp; s++) if (!this.sc.species[s].small) prot += m[s];
    var loaded = this.led.loaded[t];
    return { from: from, to: to, vol: vol, mass: m, protein: prot,
      yield: loaded > 0 ? m[t] / loaded : 0, purity: prot > 1e-9 ? m[t] / prot : 0,
      conc: vol > 0 ? m[t] / vol : 0 };
  };
  /* A sensible pool for comparison: the smallest run of neighbouring tubes that holds at least 90% of the
     collected target at 95% purity or better. If no such run exists, the best compromise. */
  Sim.prototype.suggestPool = function () {
    var tubes = this.tubes, n = tubes.length, nSp = this.nSp, t = this.targetIndex(), i, j, s;
    var collected = 0;
    for (i = 0; i < n; i++) collected += tubes[i].m[t];
    if (collected < 1e-6) return null;
    var best = null, fallback = null, fbScore = -1;
    for (i = 0; i < n; i++) {
      var tm = 0, prot = 0, vol = 0;
      for (j = i; j < n; j++) {
        vol += tubes[j].vol; tm += tubes[j].m[t];
        for (s = 0; s < nSp; s++) if (!this.sc.species[s].small) prot += tubes[j].m[s];
        if (tm < 1e-6) continue;
        var share = tm / collected, purity = tm / prot;
        if (share >= 0.9 && purity >= 0.95) {
          if (!best || vol < best.vol - 1e-9 || (Math.abs(vol - best.vol) < 1e-9 && purity > best.purity)) best = { from: tubes[i].i, to: tubes[j].i, vol: vol, purity: purity };
          break;                                                     // a longer run from the same start is never smaller
        }
        var score = share * purity * purity;
        if (score > fbScore) { fbScore = score; fallback = { from: tubes[i].i, to: tubes[j].i }; }
      }
    }
    var pick = best || fallback;
    return pick ? this.pool(pick.from, pick.to) : null;
  };

  /* A list of findings about how the run was carried out. status: ok, warn, bad or info. */
  Sim.prototype.report = function () {
    var sc = this.sc, col = sc.column, f = this.flags, led = this.led, st = this.st, t = this.targetIndex();
    var items = [], m0 = this.marks[0] || null, loaded = led.loaded[t] - led.discarded[t];
    function add(status, title, text) { items.push({ status: status, title: title, text: text }); }
    function pct(x) { return Math.round(x * 100) + '%'; }

    /* pressure alarms */
    var need = col.deltaLimit !== null ? 'pre-column alarm at or below ' + col.preLimit.toFixed(1) + ' MPa and a delta column alarm at or below ' + col.deltaLimit.toFixed(1) + ' MPa'
      : 'pre-column alarm at or below ' + col.preLimit.toFixed(1) + ' MPa';
    if (f.firstColumnVol === null) add('info', 'Pressure alarm', 'The column was never put in line.');
    else if (f.alarmAtColumnStart) add('ok', 'Pressure alarm set before the column saw flow', 'The alarm would have stopped the pump before the column could be damaged.');
    else if (this._alarmsFit()) add('warn', 'Pressure alarm set late', 'Liquid was already flowing through the column when you set the alarm. Set it first: it needs a ' + need + '.');
    else add('bad', 'No fitting pressure alarm', 'The column ran without protection. It needs a ' + need + '.');

    if (f.hardware) add('bad', 'Column hardware limit exceeded', 'The pre-column pressure reached ' + f.hardware.value.toFixed(2) + ' MPa at ' + f.hardware.flow.toFixed(2) + ' mL/min. On a real column this can damage the column hardware.');
    if (f.bed) add('bad', 'Packed bed compressed', 'The pressure drop over the bed reached ' + f.bed.value.toFixed(2) + ' MPa at ' + f.bed.flow.toFixed(2) + ' mL/min. A compressed bed gives broader peaks, and the column may not recover.');
    if (!f.hardware && !f.bed && f.trips.length) {
      var pt = f.trips.filter(function (x) { return x.kind !== 'air'; });
      if (pt.length) add('warn', 'The pressure alarm stopped the pump ' + (pt.length === 1 ? 'once' : pt.length + ' times'),
        'It did its job. The first stop was at ' + pt[0].flow.toFixed(2) + ' mL/min: too fast for the liquid that was in the column at that moment.');
    }
    if (f.air !== null) add('warn', 'A buffer bottle ran empty', 'The air sensor stopped the pump. Check buffer volumes before you start, so that the pumps never draw air.');

    /* storage solution and equilibration */
    if (f.firstColumnVol !== null && !this.prepared) {
      if (f.ethMetSalt) add('warn', 'Buffer met the storage ethanol in the column', 'The column instructions call for a water wash first (' + col.washCV + ' column volumes), then buffer.');
      else add('ok', 'Storage solution washed out with water first', 'No buffer salts met the 20% ethanol.');
    }
    if (m0) {
      if (m0.colv !== 'column') add('bad', 'Column valve was in By-pass at injection', 'The sample did not go onto the column.');
      else if (m0.equilibrated) add('ok', 'Column equilibrated when the sample went on', 'Conductivity was stable at the buffer level.');
      else if (m0.state.ethMax > 0.02) add('bad', 'Sample injected onto a column still holding storage solution', 'Ethanol was still in the column. Wash with water and equilibrate with buffer before injecting.');
      else add('bad', 'Sample injected before the column was equilibrated', 'The column was not yet full of buffer. Wait until conductivity is flat at the buffer level.');
      if (m0.zeroed) add('ok', 'UV zeroed on the equilibrated column', 'Peak heights are measured from a true baseline.');
      else add('warn', 'UV not zeroed on the equilibrated column', 'Auto-zero once the column is equilibrated and before injecting, so the baseline reads 0 mAU.');
    } else add('info', 'No sample injected yet', 'Fill the loop and turn the injection valve to Inject.');

    /* the sample itself */
    if (m0 && loaded > 0) {
      var byp = led.bypassed[t] / loaded, left = this.loopMass(t) / loaded;
      if (byp > 0.02) add('bad', pct(byp) + ' of the sample bypassed the column', 'With the column valve in By-pass the sample goes straight to the UV monitor and is not separated.');
      if (m0.technique === 'pump') {
        var unused = this.vessel0 > 0 ? this.vessel / this.vessel0 : 0;
        if (f.sampleEmpty !== null) add('warn', 'The sample tube ran empty during the injection', 'The method asked for more sample than the tube held. The air sensor stopped the sample pump; without one, air would have gone onto the column.');
        else if (unused > 0.02) add('warn', pct(unused) + ' of the sample never left the tube', 'The sample volume in the method was smaller than what the tube holds.');
        else add('ok', 'The sample tube was emptied', 'The sample pump drew all ' + this.vessel0 + ' mL from the tube.');
        var inLine = this.sampleLine.mass(SP0 + t) / loaded;
        if (inLine > 0.005) add('info', pct(inLine) + ' of the sample is still in the sample pump tubing', 'The tubing between the sample tube and the injection valve holds liquid. What is in it when the pump stops does not reach the column.');
      } else {
        if (left > 0.02) add('warn', pct(left) + ' of the sample is still in the loop', 'Flush the loop with 3 to 5 loop volumes before you turn the valve back to Load.');
        else add('ok', 'Loop emptied', 'The whole sample was pushed out of the loop.');
        if (col.sampleMax && m0.loop > col.sampleMax + 1e-9) add('warn', 'Sample volume too large for this column', 'You injected ' + fmtVol(m0.loop) + '. This column is meant for 25 to 500 µL: a larger volume gives broad, overlapping peaks.');
        else if (col.sampleMax) add('ok', 'Sample volume within the recommended range', fmtVol(m0.loop) + ' on a column meant for 25 to 500 µL.');
      }
    }

    if (col.kind === 'affinity' && m0 && led.entered[t] > 1e-6) {
      var capture = 1 - led.flowThrough / led.entered[t];
      if (capture >= 0.95) add('ok', 'Target captured by the resin', pct(capture) + ' of the target that reached the column bound. Loading flow was at most ' + f.loadFlowMax.toFixed(2) + ' mL/min.');
      else add('warn', 'Only ' + pct(capture) + ' of the target bound', 'You loaded at up to ' + f.loadFlowMax.toFixed(2) + ' mL/min. Binding needs contact time: load at the recommended ' + col.recFlow + ' mL/min or slower.');
      if (f.elutionStart !== null) {
        if (f.hostAtElution > 0.01) add('warn', 'Elution started before the wash was complete', 'Other proteins were still coming off the column (UV ' + Math.round(f.uvAtElution) + ' mAU). Wash until the UV is flat near zero, or they end up in your eluate.');
        else add('ok', 'Washed to baseline before elution', 'The UV was back near zero when you switched to buffer B.');
        var eluted = led.collectedAfterElution + led.wastedAfterElution;
        if (eluted > 1e-6) {
          var got = led.collectedAfterElution / eluted;
          if (got >= 0.9) add('ok', 'Elution peak collected', pct(got) + ' of the eluted target went into fraction tubes.');
          else add('bad', pct(1 - got) + ' of the eluted target went to waste', 'Turn the outlet valve to the fraction collector before you start the elution.');
        }
        var still = this.col.bound() / Math.max(1e-9, led.entered[t]);
        if (still > 0.05) add('warn', pct(still) + ' of the target is still on the column', 'Keep buffer B running: the instructions call for 6 column volumes of elution buffer.');
      } else add('info', 'Not eluted yet', 'Switch to 100% B to release the bound protein.');
    }

    if (col.kind === 'sec' && m0 && loaded > 0) {
      var out = led.frac[t] + led.waste[t];
      if (out > 0.02 * loaded) {
        var kept = led.frac[t] / out;
        if (kept >= 0.9) add('ok', 'Target peak collected', pct(kept) + ' of the target that has left the column is in fraction tubes.');
        else add('bad', pct(1 - kept) + ' of the eluted target went to waste', 'Turn the outlet valve to the fraction collector before the first peak arrives.');
      }
      if (this.col.inColumn(t) > 0.05 * loaded) add('info', 'Target still in the column', 'Everything elutes within one column volume (' + col.cv + ' mL) after injection.');
      if (f.sepFlowMax > col.recFlow + 1e-9 && !f.bed) add('info', 'Separation run above the recommended flow', 'You ran at up to ' + f.sepFlowMax.toFixed(2) + ' mL/min. The recommended ' + col.recFlow + ' mL/min gives sharper peaks.');
    }
    if (f.rackFull !== null) add('bad', 'The fraction collector ran out of tubes', 'After tube ' + this.rack + ' the eluate went to waste. Choose a fraction size that fits the rack.');
    if (this.method) {
      /* the same findings, worded for a run that a method controlled */
      var reword = [
        [/^Sample injected before the column was equilibrated/, 'The column was not yet full of buffer when the sample went on. Give the Equilibration phase more column volumes.'],
        [/^UV not zeroed/, 'Switch on auto-zero at the end of the Equilibration phase, so the baseline reads 0 mAU.'],
        [/^No sample injected yet/, 'The run stopped before the Sample application phase.'],
        [/still in the loop$/, 'Empty the loop with 3 to 5 loop volumes in the Sample application phase.'],
        [/of the eluted target went to waste$/, 'Switch on fractionation in the Elution phase.'],
        [/of the target is still on the column$/, 'The elution was too short or too weak. The column instructions call for 6 column volumes of undiluted elution buffer.'],
        [/^Not eluted yet/, 'The run stopped before the Elution phase.'],
        [/^Elution started before the wash was complete/, 'Other proteins were still coming off the column when the elution began. Give the Column wash phase more column volumes.'],
        [/^Pressure alarm set late/, 'Set the alarm in the method settings.']
      ];
      items.forEach(function (it) {
        for (var i = 0; i < reword.length; i++) if (reword[i][0].test(it.title)) it.text = reword[i][1];
        it.text = it.text.replace('You loaded at', 'The sample was loaded at').replace('You ran at', 'The run went at').replace('when you switched to buffer B', 'when the elution began');
        if (it.title === 'No sample injected yet') it.title = 'No sample applied';
        if (it.title === 'Not eluted yet') it.title = 'Not eluted';
      });
      if (this.endedEarly) items.unshift({ status: 'info', title: 'Run ended before the method was finished', text: 'You pressed End. The findings below cover what had happened until then.' });
    }
    return items;
  };

  /* ----- sample pump ----- */

  Sim.prototype.placeSample = function () {
    var sc = this.sc, s;
    if (!sc.vessel) return { ok: false, msg: 'This run uses the sample loop.' };
    this.vessel = this.vessel0 = sc.vessel;
    for (s = 0; s < this.nSp; s++) this.led.loaded[s] += sc.species[s].feed * sc.vessel;
    this._event('Sample inlet tubing placed in ' + sc.vessel + ' mL of ' + sc.sample + '.');
    return { ok: true };
  };

  /* ----- methods: a list of phases that the instrument works through by volume -----
     A method object looks like this (volumes of phases in column volumes, CV):
     { column: 'StrepTrap XT 1 mL', cv: 1, flow: 1, alarmPre: 0.5, alarmDelta: null,
       equil: { cv: 5, zero: true },
       sample: { technique: 'pump', volume: 10, flow: 1, untilEmpty: false, emptyLoop: 1.5 },
       wash: { cv: 5 },
       elution: { pctB: 100, cv: 6, fractionate: true, fracSize: 0.5 } } */

  var COLUMNS = { 'StrepTrap XT 1 mL': 1, 'Superdex 200 Increase 10/300 GL': 24 };   // column volumes, mL [src]

  function compile(m, sim) {
    var sc = sim.sc, cv = m.cv, phases = [];
    phases.push({ key: 'equil', label: 'Equilibration', vol: m.equil.cv * cv,
      start: function (s) { s.setInj('load'); s.setOut('waste'); s.setPctB(0); },
      end: function (s) { if (m.equil.zero) s.autoZero(); } });
    if (m.sample.technique === 'pump') phases.push({ key: 'sample', label: 'Sample application', vol: m.sample.volume, untilEmpty: !!m.sample.untilEmpty,
      start: function (s) { s.st.sampleFlow = m.sample.flow; s.setInj('direct'); },
      end: function (s) { s.setInj('load'); } });
    else phases.push({ key: 'sample', label: 'Sample application', vol: m.sample.emptyLoop,
      start: function (s) { s.setInj('inject'); },
      end: function (s) { s.setInj('load'); } });
    if (m.wash) phases.push({ key: 'wash', label: 'Column wash', vol: m.wash.cv * cv, start: function () {}, end: function () {} });
    phases.push({ key: 'elution', label: 'Elution', vol: m.elution.cv * cv,
      start: function (s) { if (m.elution.fractionate) { s.fracSize = m.elution.fracSize; s.setOut('frac'); } if (sc.usesB) s.setPctB(m.elution.pctB); },
      end: function (s) { s.setOut('waste'); if (sc.usesB) s.setPctB(0); } });
    return phases.filter(function (p) { return p.untilEmpty || p.vol > 0; });
  }

  Sim.prototype.startMethod = function (m) {
    var phases = compile(m, this);
    if (!phases.length) return { ok: false, msg: 'The method has no phase with a volume.' };
    if (!(m.flow > 0)) return { ok: false, msg: 'The method has no flow rate.' };
    this.method = m;
    this.setAlarm('pre', m.alarmPre > 0 ? m.alarmPre : null);
    this.setAlarm('delta', m.alarmDelta > 0 ? m.alarmDelta : null);
    this.setFlow(m.flow); this.setColv('column'); this.setInletA('buffer');
    this.program = { phases: phases, i: 0, t0: this.st.vol };
    this.phaseMarks = [{ vol: this.st.vol, label: phases[0].label, key: phases[0].key }];
    this._event('Method started: ' + phases.map(function (p) { return p.label; }).join(', ') + '.', 'info');
    phases[0].start(this);
    return this.start();
  };
  /* Called before every step of a method run: moves to the next phase when the present one is done. */
  Sim.prototype._tick = function () {
    var p = this.program, st = this.st, ph;
    for (;;) {
      ph = p.phases[p.i];
      if (!(ph.untilEmpty ? this.vessel < this.dv - 1e-7 : st.vol - p.t0 >= ph.vol - 1e-9)) return;
      ph.end(this);
      p.i++;
      if (p.i >= p.phases.length) { this.endMethod('Method finished.'); return; }
      p.t0 = st.vol;
      this.phaseMarks.push({ vol: st.vol, label: p.phases[p.i].label, key: p.phases[p.i].key });
      p.phases[p.i].start(this);
    }
  };
  /* Leave the present phase and go on with the next one, for example after the sample tube ran empty. */
  Sim.prototype.skipPhase = function () {
    var p = this.program;
    if (!p) return { ok: false, msg: 'No method is running.' };
    p.phases[p.i].end(this);
    p.i++;
    if (p.i >= p.phases.length) return this.endMethod('Method finished.');
    p.t0 = this.st.vol;
    this.phaseMarks.push({ vol: this.st.vol, label: p.phases[p.i].label, key: p.phases[p.i].key });
    p.phases[p.i].start(this);
    this._event('Skipped to the next phase: ' + p.phases[p.i].label + '.', 'info');
    return this.start();
  };
  /* Hold: pumps and valves stay as they are, the method stops counting volume until Continue. */
  Sim.prototype.setHold = function (on) {
    if (!this.program || !!on === this.st.hold) return { ok: true };
    this.st.hold = !!on;
    this._event(on ? 'Hold: the flow and the valve positions stay, the method waits.' : 'Continue: the method goes on.', 'info');
    return { ok: true };
  };
  Sim.prototype.endMethod = function (text) {
    this.st.running = false; this.budget = 0; this.st.methodEnded = true; this.st.hold = false; this.endedEarly = !text; this.program = null;
    this._closeTube();
    this._event(text || 'Run ended by the user.', 'info');
    return { ok: true };
  };
  Sim.prototype.progress = function () {
    var p = this.program;
    if (!p) return null;
    var ph = p.phases[p.i];
    return { i: p.i, n: p.phases.length, key: ph.key, label: ph.label, done: this.st.vol - p.t0, vol: ph.untilEmpty ? this.vessel0 : ph.vol, labels: p.phases.map(function (x) { return x.label; }) };
  };

  /* What a careful colleague would say about a method before it runs. Nothing here stops the run. */
  function checkMethod(m, sim) {
    var sc = sim.sc, col = sc.column, items = [], sec = col.kind === 'sec';
    function add(status, title, text) { items.push({ status: status, title: title, text: text }); }

    if (m.column !== col.product) add('bad', 'The method is written for another column', 'The ' + col.product + ' is mounted, but the method says ' + m.column + '. Every volume given in column volumes would be wrong.');
    else add('ok', 'Column type matches the mounted column', 'One column volume is ' + col.cv + ' mL.');

    if (!(m.flow > 0)) add('bad', 'No flow rate', 'Enter the system flow in mL/min.');
    else if (m.flow > col.maxFlow + 1e-9) add('bad', 'Flow above the column maximum', m.flow + ' mL/min is set. This column takes at most ' + col.maxFlow + ' mL/min.');
    else if (m.flow > col.recFlow + 1e-9) add('warn', 'Flow above the recommended rate', 'Recommended is ' + col.recFlow + ' mL/min. Faster ' + (sec ? 'costs resolution.' : 'gives the tag less time to bind and raises the pressure.'));
    else add('ok', 'Flow rate within the recommendation', m.flow + ' mL/min, recommended up to ' + col.recFlow + ' mL/min.');

    if (!(m.alarmPre > 0)) add('bad', 'No pre-column pressure alarm', 'Set it at or below ' + col.preLimit.toFixed(1) + ' MPa, the limit of the column hardware.');
    else if (m.alarmPre > col.preLimit + 1e-9) add('bad', 'Pre-column alarm above the column limit', m.alarmPre + ' MPa is set. The column hardware tolerates ' + col.preLimit.toFixed(1) + ' MPa.');
    else add('ok', 'Pre-column pressure alarm protects the column hardware', 'Set to ' + m.alarmPre + ' MPa, limit ' + col.preLimit.toFixed(1) + ' MPa.');
    if (col.deltaLimit !== null) {
      if (!(m.alarmDelta > 0)) add('bad', 'No delta column pressure alarm', 'Set it at or below ' + col.deltaLimit.toFixed(1) + ' MPa to protect the packed bed.');
      else if (m.alarmDelta > col.deltaLimit + 1e-9) add('bad', 'Delta column alarm above the bed limit', m.alarmDelta + ' MPa is set. The packed bed tolerates ' + col.deltaLimit.toFixed(1) + ' MPa.');
      else add('ok', 'Delta column pressure alarm protects the packed bed', 'Set to ' + m.alarmDelta + ' MPa, limit ' + col.deltaLimit.toFixed(1) + ' MPa.');
    }

    if (!(m.equil.cv >= col.equilCV)) add('warn', 'Short equilibration', 'The column instructions call for at least ' + col.equilCV + ' column volumes of buffer before the sample.');
    else add('ok', 'Equilibration long enough', m.equil.cv + ' column volumes, at least ' + col.equilCV + ' asked for.');
    if (!m.equil.zero) add('warn', 'UV is not zeroed before the sample', 'Auto-zero at the end of equilibration, so the baseline reads 0 mAU.');

    var want = sc.route === 'pump' ? 'pump' : 'loop';
    if (m.sample.technique !== want) add('bad', 'Sample technique does not match the set-up',
      want === 'pump' ? 'The sample waits at the sample pump inlet, but the method injects from the loop.' : 'The sample is in the loop, but the method uses the sample pump.');
    else if (want === 'pump') {
      if (!m.sample.untilEmpty && m.sample.volume > sc.vessel + 1e-9) add('bad', 'The method asks for more sample than the tube holds', m.sample.volume + ' mL asked for, ' + sc.vessel + ' mL in the tube. The pump would draw air.');
      else if (!m.sample.untilEmpty && m.sample.volume < sc.vessel - 1e-9) add('warn', 'Part of the sample stays in the tube', m.sample.volume + ' mL of ' + sc.vessel + ' mL will be applied.');
      else add('ok', 'The whole sample is applied', sc.vessel + ' mL with the sample pump, straight onto the column.');
      if (!(m.sample.flow > 0)) add('bad', 'No sample flow', 'Enter the flow of the sample pump in mL/min.');
      else if (m.sample.flow > col.recFlow + 1e-9) add('warn', 'Sample flow above the recommended rate', 'Binding needs contact time. Load at ' + col.recFlow + ' mL/min or slower.');
    } else {
      if (!(m.sample.emptyLoop >= 3 * sim.st.loop - 1e-9)) add('warn', 'Loop flushed with less than 3 loop volumes', 'Part of the sample would stay in the loop. Empty a ' + fmtVol(sim.st.loop) + ' loop with at least ' + (3 * sim.st.loop) + ' mL.');
      else add('ok', 'Loop emptied with enough buffer', m.sample.emptyLoop + ' mL for a ' + fmtVol(sim.st.loop) + ' loop.');
    }

    if (!sec) {
      if (!(m.wash && m.wash.cv >= 5)) add('warn', 'Short column wash', 'The column instructions suggest 5 to 10 column volumes, or until the UV is flat.');
      else add('ok', 'Column wash long enough', m.wash.cv + ' column volumes.');
      if (!(m.elution.pctB >= 100)) add('warn', 'Elution below 100% B', 'The elution buffer is used undiluted: step to 100% B.');
      if (!(m.elution.cv >= 6)) add('warn', 'Short elution', 'The column instructions call for 6 column volumes of elution buffer.');
      else if (m.elution.pctB >= 100) add('ok', 'Elution as the column instructions describe', 'A step to 100% B for ' + m.elution.cv + ' column volumes.');
    } else {
      if (!(m.elution.cv >= 1)) add('bad', 'Elution shorter than one column volume', 'Small molecules need a full column volume to leave the column. Later peaks would be cut off.');
      else add('ok', 'Elution covers the whole column volume', m.elution.cv + ' column volumes, isocratic.');
    }
    if (!m.elution.fractionate) add('bad', 'Fractionation is off', 'Everything that elutes would go to waste.');
    else if (!(m.elution.fracSize > 0)) add('bad', 'No fraction size', 'Enter the volume per tube in mL.');
    else {
      var tubesNeeded = Math.ceil(m.elution.cv * m.cv / m.elution.fracSize - 1e-9);
      if (isFinite(sim.rack) && tubesNeeded > sim.rack) add('bad', 'More fractions than the rack has tubes', 'The elution needs ' + tubesNeeded + ' tubes of ' + m.elution.fracSize + ' mL. The rack holds ' + sim.rack + '.');
      else add('ok', 'Eluate is collected in fractions', tubesNeeded + ' tubes of ' + m.elution.fracSize + ' mL.');
    }
    return items;
  }

  /* ----- an example of a careful run, used for the preview curve and in the tests ----- */

  function runExample(id) {
    var sim = new Sim(id, 11), col = sim.sc.column;
    sim.setAlarm('pre', col.preLimit);
    if (col.deltaLimit !== null) sim.setAlarm('delta', col.deltaLimit);
    sim.setColv('column'); sim.setInletA('water'); sim.setFlow(col.recFlow); sim.start();
    if (id === 'affinity') {
      sim.pump(6); sim.setInletA('buffer'); sim.pump(9); sim.autoZero();
      sim.fillLoop(); sim.setInj('inject'); sim.pump(6); sim.setInj('load'); sim.pump(5);
      sim.setOut('frac'); sim.setPctB(100); sim.pump(8); sim.pause();
    } else {
      sim.pump(48); sim.setInletA('buffer'); sim.pump(48); sim.autoZero();
      sim.fillLoop(); sim.setOut('frac'); sim.setInj('inject'); sim.pump(25); sim.pause();
    }
    return sim;
  }

  /* Rebuild a run from its list of actions: same steps, same result. */
  function replay(id, actions, seed) {
    var sim = new Sim(id, seed || 7), i, a;
    for (i = 0; i < actions.length; i++) {
      a = actions[i];
      while (sim.st.n < a.n && sim.st.running && sim.st.flow > 0) sim._step();
      if (sim.st.n < a.n) break;                                     // the recorded run diverged; keep what we have
      switch (a.a) {
        case 'flow': sim.setFlow(a.v); break;
        case 'pctB': sim.setPctB(a.v); break;
        case 'inletA': sim.setInletA(a.v); break;
        case 'inj': sim.setInj(a.v); break;
        case 'colv': sim.setColv(a.v); break;
        case 'out': sim.setOut(a.v); break;
        case 'alarmPre': sim.setAlarm('pre', a.v); break;
        case 'alarmDelta': sim.setAlarm('delta', a.v); break;
        case 'zero': sim.autoZero(); break;
        case 'loop': sim.setLoop(a.v); break;
        case 'fill': sim.fillLoop(); break;
        case 'start': sim.start(); break;
        case 'pause': sim.pause(); break;
        case 'refill': sim.refill(); break;
      }
    }
    return sim;
  }

  return {
    Sim: Sim, SCENARIOS: SCENARIOS, SYS: SYS, SOURCES: SOURCES, Chain: Chain, checkMethod: checkMethod, COLUMNS: COLUMNS,
    runExample: runExample, replay: replay, fmtVol: fmtVol,
    BUF: BUF, BB: BB, ETH: ETH, SP0: SP0
  };
});
