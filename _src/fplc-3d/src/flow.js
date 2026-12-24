/* FPLC 3D trainer: which way the liquid goes. No page access, so it also runs in Node.
   TUBES says what each tubing joins; the valve positions themselves are CHANNELS in scene.js. */
(function (root) {
  'use strict';
  /* from and to: a part, and for a valve also its port. "on" is a part that sits on the tubing itself. */
  var TUBES = {
    inA1: { from: ['bottle:buffer'], to: ['inletv', 'A1'] }, inA2: { from: ['bottle:water'], to: ['inletv', 'A2'] }, inB1: { from: ['bottle:elution'], to: ['inletv', 'B1'] },
    ivA: { from: ['inletv', 'A'], to: ['pumpA'] }, ivB: { from: ['inletv', 'B'], to: ['pumpB'] },
    pA: { from: ['pumpA'], to: ['pmon'] }, pB: { from: ['pumpB'], to: ['pmon'] },
    pm: { from: ['pmon'], to: ['mixer'] }, mx: { from: ['mixer'], to: ['inj', 'SyP'] },
    spIn: { from: ['vial:sample'], to: ['spump'], on: 'airsensor' }, spOut: { from: ['spump'], to: ['inj', 'SaP'] },
    loop: { from: ['inj', 'LoopF'], to: ['inj', 'LoopE'], on: 'loop' },
    ic: { from: ['inj', 'Col'], to: ['colv', 'In'] },
    c1a: { from: ['colv', '1A'], to: ['column'] }, c1b: { from: ['column'], to: ['colv', '1B'] },
    cu: { from: ['colv', 'Out'], to: ['uv'] }, uc: { from: ['uv'], to: ['cond'] }, cr: { from: ['cond'], to: ['restrictor'] }, ro: { from: ['restrictor'], to: ['outv', 'In'] },
    of: { from: ['outv', 'Frac'], to: ['collector'] }, ow: { from: ['outv', 'W'], to: ['waste'] },
    w1: { from: ['inj', 'W1'], to: ['waste'] }, w2: { from: ['inj', 'W2'], to: ['waste'] }
  };
  var START = { inj: 'load', colv: 'down', outv: 'waste', inletv: 'a1' };
  /* the pump that has work to do in each position of the injection valve */
  var PUMP = { load: 'system', inject: 'system', syswaste: 'system', direct: 'sample', sampleload: 'sample', samplewaste: 'sample' };

  function other(channels, port) {
    for (var i = 0; i < channels.length; i++) { if (channels[i][0] === port) return channels[i][1]; if (channels[i][1] === port) return channels[i][0]; }
    return null;
  }
  function leaving(part, port) {
    for (var k in TUBES) if (TUBES[k].from[0] === part && (port === undefined || TUBES[k].from[1] === port)) return k;
    return null;
  }
  /* Follows the liquid from its bottle or tube to where it ends. Gives the parts in order, and what each tubing carries. */
  function trace(pos, channels) {
    var sample = PUMP[pos.inj] === 'sample', liquid = sample ? 'sample' : pos.inletv === 'a2' ? 'water' : 'buffer';
    var t = sample ? 'spIn' : pos.inletv === 'a2' ? 'inA2' : 'inA1', parts = [TUBES[t].from[0]], tubes = {};
    while (t && !tubes[t]) {
      var T = TUBES[t], to = T.to[0];
      if (t === 'loop' && !sample) liquid = 'sample';                   // the pumps push out what the loop holds
      tubes[t] = liquid;
      if (T.on) parts.push(T.on);
      parts.push(to);
      if (to === 'waste' || to === 'collector') break;
      t = channels[to] ? leaving(to, other(channels[to][pos[to]], T.to[1])) : leaving(to);
    }
    return { pump: sample ? 'spump' : 'pumpA', parts: parts, tubes: tubes };
  }
  /* what a part is connected to: the parts before it, the parts after it, and the tubing between */
  function around(id) {
    var r = { before: [], after: [], tubes: [] }, k, T;
    function add(list, x) { if (x !== id && list.indexOf(x) < 0) list.push(x); }
    for (k in TUBES) {
      T = TUBES[k];
      if (T.on === id) { add(r.before, T.from[0]); add(r.after, T.to[0]); r.tubes.push(k); continue; }
      if (T.to[0] === id) add(r.before, T.from[0]);
      if (T.from[0] === id) add(r.after, T.to[0]);
      if (T.to[0] === id || T.from[0] === id) r.tubes.push(k);
    }
    return r;
  }
  root.Flow = { TUBES: TUBES, START: START, trace: trace, around: around };
})(typeof self !== 'undefined' ? self : this);
