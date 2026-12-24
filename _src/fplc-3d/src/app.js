/* FPLC 3D trainer: the page around the model and the 3D instrument.
   Stages: explore the parts, set the instrument up, write the method, run it, look at the result. */
(function () {
  'use strict';
  var F = window.FPLC, L3 = window.Lab3D, SP0 = F.SP0;
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag), k;
    if (attrs) for (k in attrs) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'class') e.className = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function svgEl(tag, attrs) { var e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60), h = Math.floor(m / 60);
    if (h) return h + ' h ' + (m % 60) + ' min';
    return m + ' min ' + (s < 10 ? '0' : '') + s + ' s';
  }
  function fmtMin(min) { return min >= 90 ? (min / 60).toFixed(1) + ' h' : Math.round(min) + ' min'; }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function num(s) { s = String(s).trim().replace(',', '.'); return s === '' || !/^-?\d*\.?\d+$/.test(s) ? NaN : Number(s); }
  function p(text, cls) { return el('p', { text: text, 'class': cls || null }); }
  function btn(label, fn, o) { o = o || {}; return el('button', { type: 'button', 'class': 'btn' + (o.primary ? ' primary' : '') + (o.quiet ? ' quiet' : ''), text: label, onclick: fn, disabled: o.disabled || null, id: o.id || null }); }
  function link(label, fn) { return el('button', { type: 'button', 'class': 'linkbtn', text: label, onclick: fn }); }

  var SPEEDS = [1, 30, 120, 600], STAGES = ['explore', 'setup', 'method', 'run', 'results'];
  var POS = { inj: { load: 'Manual load', inject: 'Inject', direct: 'Direct inject', syswaste: 'System pump waste', samplewaste: 'Sample pump waste', sampleload: 'Sample pump load' },
    colv: { bypass: 'By-pass', down: 'Down flow' }, outv: { waste: 'Waste', frac: 'Fraction collector' } };
  var VIEW_NAMES = [['all', 'Whole bench'], ['front', 'Front panel'], ['valves', 'Valves'], ['monitors', 'Monitors'], ['pumps', 'Pumps'], ['bottles', 'Buffer bottles'],
    ['columnS', 'Column'], ['samplePump', 'Sample pump'], ['collector', 'Fraction collector'], ['waste', 'Waste'], ['benchFront', 'Bench']];

  var app = {
    run: 'affinityPump', stage: 'explore', rig: null, tasks: [], task: -1, held: null, misses: 0, showHint: false, busy: null,
    sel: null, quiz: null, tour: null, toured: false, names: true, touched: false,
    m: null, mErr: {}, checked: null, saved: null,
    sim: null, speed: 120, confirmEnd: false, lastPhase: -2, pool: null, poolChecked: false, hover: null, chartView: null
  };
  var lab = null, dirtyChart = true;
  function setView(name, ms) { lab.view(name, ms); var vs = $('viewSel'); if (vs) vs.value = VIEW_NAMES.some(function (v) { return v[0] === name; }) ? name : ''; }
  function narrow() { return window.matchMedia('(max-width: 999px)').matches; }
  function calm() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  /* on a phone the panel scrolls under the model: bring its top back into sight when its content changes */
  function revealPanel() {
    if (!narrow()) return;
    var v = $('viewCard').getBoundingClientRect(), pn = $('panel').getBoundingClientRect();
    if (v.height && pn.top < v.bottom + 2) window.scrollBy({ top: pn.top - v.bottom - 10, behavior: calm() ? 'auto' : 'smooth' });
  }
  function toStage() {
    var y = $('steps').getBoundingClientRect().top + window.scrollY - 6;
    if (narrow() || window.scrollY > y) window.scrollTo({ top: Math.max(0, y), behavior: calm() ? 'auto' : 'smooth' });
  }

  /* ------------------------------------------------------------------ what each part is */

  function info(id) {
    var sc = F.SCENARIOS[app.run], sec = sc.column.kind === 'sec';
    var I = {
      tray: 'Holds the buffer bottles above the pumps.',
      'bottle:buffer': (sec ? 'The running buffer for this run: PBS.' : 'The binding buffer for this run: 100 mM Tris-HCl, 150 mM NaCl, 1 mM EDTA, pH 8.') + ' Pump A draws it through inlet A1.',
      'bottle:water': 'Water, on inlet A2. It washes the 20% ethanol storage solution out of a column before any buffer goes on.',
      'bottle:elution': 'The elution buffer on inlet B1: binding buffer with 50 mM biotin. Biotin takes the place of the tagged protein on the resin, so the protein comes off.',
      inletv: 'Chooses which bottle each system pump draws from. Here A1 is buffer, A2 is water and B1 is ' + (sec ? 'not used' : 'elution buffer') + '.',
      pumpA: 'Delivers the liquid from inlet A. It has two pump heads, each with a purge valve on top for drawing out air.',
      pumpB: 'Delivers the liquid from inlet B. The share that pump B contributes to the total flow is the “% B” of a method.' + (sec ? ' This run does not use it.' : ''),
      pmon: 'Reads the system pressure directly after the pumps.',
      mixer: 'Blends the flows of pump A and pump B into one even mixture. Its chamber holds 1.4 mL here, so a change of buffer takes a few millilitres to come through.',
      inj: 'Decides how the sample gets onto the column: from a loop, or straight from the sample pump. Its ports: SyP from the system pumps, SaP from the sample pump, Syr for a syringe, LoopF and LoopE for the loop, Col to the column valve, W1 and W2 to waste.',
      loop: 'A piece of tubing with a known volume between ports LoopF and LoopE. A syringe fills it in Manual load, and the pumps empty it onto the column in Inject.',
      colv: 'Sends the flow through the column or past it (by-pass). It also measures the pressure before and after the column. The pre-column pressure protects the column hardware, the difference between the two (delta column pressure) protects the packed bed.',
      column: sec ? 'Superdex 200 Increase 10/300 GL, a size exclusion column of about 24 mL. Large molecules pass around the beads and come out first, small ones enter the beads and come out later.'
        : 'StrepTrap XT 1 mL, an affinity column. Its resin holds on to Strep-tagged protein while everything else flows through.',
      holder: 'Clamps the column upright beside the column valve, so the tubing to it stays short.',
      uv: 'Measures how much UV light the liquid from the column absorbs. Protein absorbs at 280 nm, so this is the main curve of the chromatogram.',
      cond: 'Measures conductivity, which follows the salt and buffer in the liquid. Its flow cell also measures the temperature.',
      restrictor: 'Adds a steady back pressure of about 0.2 MPa after the monitors, so that no air bubbles form in the UV cell. It is never removed to lower the pressure.',
      outv: 'Sends the flow to waste (W), to the fraction collector (Frac) or to an outlet port (Out1).',
      collector: 'Collects the liquid from the column in numbered tubes. Tubes go in from position 1, all of one size, without gaps.',
      spump: 'Loads large sample volumes straight onto the column, or fills a loop. It has two pump heads and its own pressure monitor.',
      airsensor: 'Sits on the sample inlet tubing and notices when air arrives instead of liquid. A method can use it to load all of the sample and stop before air is pumped.',
      'vial:sample': '10 mL of clarified, filtered lysate with the Strep-tagged target protein. The sample is made up for this trainer.',
      'vial:buffer': 'A tube of buffer. The sample inlet tubing rests in it while the sample pump is purged, so no sample is lost.',
      waste: 'Takes everything the valves send to waste: W from the outlet valve, W1 and W2 from the injection valve. It stands lower than the instrument.',
      panel: 'Four lights: power and communication, Continue (green), Pause (orange) and alarm (red). Pause and Continue act on a running method.',
      rinse: 'Holds 20% ethanol that flushes the space behind the pump pistons, so that salt does not dry on the seals.',
      syringe: 'Holds the sample for the loop. It goes into the Syr port and stays there until the run has injected, so that nothing siphons out of the loop.',
      'loop:0.1': 'A 100 µL sample loop.', 'loop:0.5': 'A 500 µL sample loop.', 'loop:2': 'A 2 mL sample loop.'
    };
    return I[id] || '';
  }
  var QUIZ = ['inletv', 'pumpA', 'pumpB', 'pmon', 'mixer', 'inj', 'colv', 'column', 'uv', 'cond', 'restrictor', 'outv', 'collector', 'spump', 'airsensor', 'waste', 'panel', 'rinse'];
  function nameOf(id) {
    if (id && id.indexOf('port:') === 0 && lab.ports[id.slice(5)]) { var pt = lab.ports[id.slice(5)]; return 'port ' + pt.label + ' of the ' + lab.parts[pt.part].name.toLowerCase(); }
    var pr = lab.parts[id];
    if (!pr) return id === 'col:top' ? 'the column inlet' : id === 'col:bottom' ? 'the column outlet' : 'that';
    var nm = /^[A-Z][a-z]/.test(pr.name) ? pr.name.charAt(0).toLowerCase() + pr.name.slice(1) : pr.name;
    return (pr.sub && !/^Purge|^Delivery|^Tube/.test(pr.name) ? '' : 'the ') + nm;
  }

  /* ------------------------------------------------------------------ messages */

  /* feedback appears on the model while the model is in use, and at the foot of the screen otherwise */
  var toastT = null;
  function toast(text, kind) {
    var foot = $('toast'), on3d = $('toast3d'), onModel = app.stage !== 'method' && app.stage !== 'results' && $('viewCard').offsetParent !== null;
    var t = onModel ? on3d : foot;
    (onModel ? foot : on3d).hidden = true;
    if (!text) { t.hidden = true; return; }
    t.textContent = text; t.className = 'toast' + (onModel ? ' in3d' : '') + (kind ? ' ' + kind : ''); t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 6000);
  }
  function say(text) { toast(text); }
  function good(text) { toast(text, 'good'); }
  function miss(text) { app.misses++; if (app.misses >= 2) app.showHint = true; toast(text); syncHints(); }

  /* ------------------------------------------------------------------ the set-up: state and steps */

  function freshRig(run) {
    return { inA1: null, inA2: null, inB1: run === 'sec' ? 'water' : null, waste: false, purged: {}, column: 'bench', colTop: false, colBottom: false, drip: null,
      washed: false, flushed: false, sys: 'water', loop: null, loopFilled: false, syringe: 'bench', spIn: 'buffer', spPurged: false, tubes: false, arm: false,
      inj: 'load', colv: 'bypass', out: 'waste', inlet: 'a1' };
  }
  function readyRig(run) {
    var r = freshRig(run), sec = run === 'sec';
    r.inA1 = 'buffer'; r.inA2 = 'water'; r.inB1 = sec ? 'water' : 'elution'; r.waste = true; r.purged = { A1: true, A2: true, B1: true, B2: true };
    r.column = 'holder'; r.colTop = r.colBottom = true; r.washed = r.flushed = true; r.sys = 'buffer'; r.colv = 'down';
    if (sec) { r.loop = 0.5; r.loopFilled = true; r.syringe = 'syr'; } else { r.spPurged = true; r.spIn = 'sample'; }
    r.tubes = r.arm = true;
    return r;
  }

  function moveTask(o) {
    o.hints = function () { return app.held === o.src ? o.goal : [o.src]; };
    o.pick = function (id) {
      if (id === o.src) { app.held = o.src; say('You hold ' + o.srcName + '. Now tap ' + o.where + '.'); return true; }
      if (o.dst[id] !== undefined) {
        if (app.held !== o.src) { miss('Tap ' + o.srcName + ' first, then ' + o.where + '.'); return true; }
        if (o.dst[id] === true) { app.held = null; o.apply(app.rig); good(o.ok); afterRig(); } else miss(o.dst[id]);
        return true;
      }
      return false;
    };
    return o;
  }
  function buildTasks(run) {
    var sc = F.SCENARIOS[run], col = sc.column, sec = col.kind === 'sec', list = [];
    list.push(moveTask({ id: 'inA1', title: 'Put inlet A1 into the buffer', view: 'bottles', labels: ['end:inA1', 'end:inA2', 'end:inB1', 'bottle:water', 'bottle:buffer', 'bottle:elution'],
      text: 'The inlet tubings end loose on the tray. Tap the end of A1, then tap the buffer bottle.',
      why: 'Pump A draws the running buffer through inlet A1. An inlet that hangs in the air feeds air to the pump.',
      src: 'end:inA1', srcName: 'the end of inlet tubing A1', where: 'the bottle it goes into', goal: ['bottle:buffer'],
      dst: { 'bottle:buffer': true, 'bottle:water': 'That is the water bottle. Inlet A1 is for the running buffer.', 'bottle:elution': 'That is the elution buffer. It belongs on inlet B1.' },
      apply: function (r) { r.inA1 = 'buffer'; }, ok: 'Inlet A1 is in the buffer.', done: function (r) { return r.inA1 === 'buffer'; } }));
    list.push(moveTask({ id: 'inA2', title: 'Put inlet A2 into the water', view: 'bottles', labels: ['end:inA1', 'end:inA2', 'end:inB1', 'bottle:water', 'bottle:buffer', 'bottle:elution'],
      text: 'Tap the end of A2, then tap the water bottle.' + (sec ? ' Inlet B1 is not used in this run. It already rests in the water, so that pump B never draws air.' : ''),
      why: 'The column is stored in 20% ethanol. Water has to wash it out before any buffer goes on.',
      src: 'end:inA2', srcName: 'the end of inlet tubing A2', where: 'the bottle it goes into', goal: ['bottle:water'],
      dst: { 'bottle:water': true, 'bottle:buffer': 'That is the buffer. Inlet A2 is for water in this set-up.', 'bottle:elution': 'That is the elution buffer. It belongs on inlet B1.' },
      apply: function (r) { r.inA2 = 'water'; }, ok: 'Inlet A2 is in the water.', done: function (r) { return r.inA2 === 'water'; } }));
    if (!sec) list.push(moveTask({ id: 'inB1', title: 'Put inlet B1 into the elution buffer', view: 'bottles', labels: ['end:inA1', 'end:inA2', 'end:inB1', 'bottle:water', 'bottle:buffer', 'bottle:elution'],
      text: 'Tap the end of B1, then tap the small bottle with the elution buffer.',
      why: 'Pump B delivers the elution buffer. In the method, “100% B” means that all of the flow comes from this bottle.',
      src: 'end:inB1', srcName: 'the end of inlet tubing B1', where: 'the bottle it goes into', goal: ['bottle:elution'],
      dst: { 'bottle:elution': true, 'bottle:water': 'That is the water bottle. B1 needs the elution buffer.', 'bottle:buffer': 'That is the binding buffer. B1 needs the elution buffer.' },
      apply: function (r) { r.inB1 = 'elution'; }, ok: 'Inlet B1 is in the elution buffer.', done: function (r) { return r.inB1 === 'elution'; } }));
    list.push(moveTask({ id: 'waste', title: 'Put the waste tubing into the waste container', view: 'waste', labels: ['end:waste', 'waste'],
      text: 'Three waste tubings lie on the bench in front of the instrument. Tap their ends, then tap the waste container on the floor.',
      why: 'W comes from the outlet valve, W1 and W2 from the injection valve. Everything that is not collected leaves here, so check that the container has room.',
      src: 'end:waste', srcName: 'the ends of the waste tubing', where: 'the waste container', goal: ['waste'], dst: { waste: true },
      apply: function (r) { r.waste = true; }, ok: 'The waste tubing ends in the container.', done: function (r) { return r.waste; } }));

    function purgeTask(id, pumpName, keys, liquid, other) {
      return { id: id, title: 'Purge system pump ' + pumpName, view: 'pumps', labels: keys.map(function (k) { return 'purge:' + k; }),
        text: 'Tap one purge valve on pump ' + pumpName + ', then the other. A syringe draws liquid through each pump head until no more air comes.',
        why: 'Air in a pump head makes flow and pressure unsteady. On the instrument you do this with a slow flow running and the injection valve in System pump waste.',
        done: function (r) { return r.purged[keys[0]] && r.purged[keys[1]]; },
        hints: function () { return keys.filter(function (k) { return !app.rig.purged[k]; }).map(function (k) { return 'purge:' + k; }); },
        pick: function (pid) {
          if (pid.indexOf('purge:') !== 0) return false;
          var k = pid.slice(6);
          if (keys.indexOf(k) < 0) { miss(k === 'S' ? 'That purge valve is on the sample pump. This step is about system pump ' + pumpName + '.' : 'That purge valve is on pump ' + other + '. This step is about pump ' + pumpName + '.'); return true; }
          if (app.rig.purged[k]) { say('This pump head is done. Tap the other purge valve.'); return true; }
          purge(pid, liquid, function () { app.rig.purged[k] = true; good('No more air in this pump head.'); });
          return true;
        } };
    }
    list.push(purgeTask('purgeA', 'A', ['A1', 'A2'], 'buffer', 'B'));
    if (!sec) list.push(purgeTask('purgeB', 'B', ['B1', 'B2'], 'b', 'A'));

    list.push({ id: 'mount', title: 'Mount the column', view: 'columnBench', labels: ['column', 'holder'],
      text: 'The column lies on the bench, closed with a stop plug at each end. Tap it to put it into the holder.',
      why: 'The column stands upright beside the column valve, inlet up, so the tubing stays short and the flow goes down through the bed.',
      done: function (r) { return r.column === 'holder'; }, hints: function () { return ['column']; },
      pick: function (id) { if (id !== 'column') return false; app.rig.column = 'holder'; good('The column is in the holder.'); afterRig(); return true; } });
    list.push({ id: 'top', title: 'Connect the column inlet while liquid flows', view: 'columnS', labels: ['end:c1a', 'end:c1b', 'col:top', 'col:bottom'],
      text: 'Start a slow flow with the button below. When water drips from the tubing that comes from port 1A, tap the top of the column.',
      why: 'A dry tubing end holds air, and that air would be pushed into the column. With liquid dripping from the tubing and the column inlet filled, no air gets in. Many labs call this connecting drop to drop.',
      done: function (r) { return r.colTop; }, hints: function () { return app.rig.drip ? ['col:top'] : []; },
      panel: function (box) {
        box.appendChild(btn(app.rig.drip ? 'Water is flowing at 0.2 mL/min' : 'Start 0.2 mL/min of water, column valve to down flow', function () {
          if (app.busy) return;
          app.rig.drip = '1A'; app.rig.colv = 'down'; app.rig.inlet = 'a2'; say('Water comes through inlet A2 and the column valve. It drips from the tubing on port 1A.'); afterRig();
        }, { primary: !app.rig.drip, disabled: !!app.rig.drip }));
      },
      pick: function (id) {
        if (id === 'col:bottom') { miss('Inlet first. The flow comes from port 1A and goes down through the column.'); return true; }
        if (id !== 'col:top' && id !== 'column' && id !== 'end:c1a') return false;
        if (!app.rig.drip) { miss('Start the slow flow first. A dry tubing end would push its air into the column.'); return true; }
        app.rig.colTop = true; app.rig.drip = 'col'; good('Inlet connected. Water now runs through the column and drips from its outlet.'); afterRig(); return true;
      } });
    list.push({ id: 'bottom', title: 'Connect the column outlet', view: 'columnS', labels: ['end:c1b', 'col:bottom'],
      text: 'Liquid drips from the column outlet. Tap the outlet to connect the tubing that leads to port 1B.',
      why: 'Port 1B is the partner of 1A on the column valve. From there the flow goes on to the UV monitor.',
      done: function (r) { return r.colBottom; }, hints: function () { return ['col:bottom']; },
      pick: function (id) {
        if (id !== 'col:bottom' && id !== 'column' && id !== 'end:c1b') return false;
        app.rig.colBottom = true; app.rig.drip = null; good('Outlet connected. The column is now part of the flow path.'); afterRig(); return true;
      } });
    var washOpts = sec ? [[0.5, true, ''], [1.5, false, 'Too fast for a column full of 20% ethanol. The column instructions allow at most ' + col.maxFlowEth + ' mL/min in 20% ethanol, half of what they allow in water.']]
      : [[1, true, ''], [5, false, 'Too fast. This column takes at most ' + col.maxFlow + ' mL/min, and the 20% ethanol in it is more viscous than water.']];
    list.push({ id: 'wash', title: 'Wash out the storage solution', view: 'columnS', labels: [],
      text: 'The column is stored in 20% ethanol. Wash it with ' + col.washCV + ' column volumes of water (' + (col.washCV * col.cv) + ' mL). Choose the flow.',
      why: 'Buffer salts can precipitate when they meet ethanol, so water goes first. A 20% ethanol solution is also about twice as viscous as water, so the pressure is higher at the same flow.',
      done: function (r) { return r.washed; }, hints: function () { return []; },
      panel: function (box) {
        var o = el('div', { 'class': 'opts' });
        washOpts.forEach(function (w) {
          o.appendChild(btn('Wash at ' + w[0] + ' mL/min', function () {
            if (!w[1]) { miss(w[2]); return; }
            flowDemo(['inA2', 'ivA', 'pA', 'pm', 'mx', 'ic', 'c1a', 'c1b', 'cu', 'uc', 'cr', 'ro', 'ow'], 'water', 2600, function (u) { paintBed(u); }, function () {
              app.rig.washed = true; good('The ethanol is out. The column now holds water. On the real instrument these ' + (col.washCV * col.cv) + ' mL take about ' + fmtMin(col.washCV * col.cv / w[0]) + '.');
            }, { pumpA: true });
          }));
        });
        box.appendChild(o);
      },
      pick: function () { return false; } });
    list.push({ id: 'flush', title: 'Fill the pumps and the mixer with buffer', view: 'inj', labels: [],
      text: 'The water wash left water in the pumps and in the mixer. Turn the injection valve to the position that sends the system pumps straight to waste, flush with buffer, then turn it back to Manual load.',
      why: 'In System pump waste the flow leaves through port W1 and does not pass the column. The teal lines on the valve show which ports are joined.',
      done: function (r) { return r.flushed && r.inj === 'load'; }, hints: function () { return ['inj']; },
      panel: function (box) {
        var o = el('div', { 'class': 'opts', role: 'group', 'aria-label': 'Injection valve position' });
        [['load', 'System pumps to the column. A syringe on Syr fills the loop.'], ['inject', 'System pumps push the loop contents to the column.'], ['syswaste', 'System pumps straight to waste port W1.'],
          ['direct', 'Sample pump to the column.'], ['sampleload', 'Sample pump fills the loop.'], ['samplewaste', 'Sample pump to waste port W2.']].forEach(function (q) {
          var b = btn(POS.inj[q[0]], function () { if (app.busy) return; app.rig.inj = q[0]; afterRig(); });
          b.setAttribute('aria-pressed', app.rig.inj === q[0] ? 'true' : 'false'); b.appendChild(el('small', { text: q[1] })); o.appendChild(b);
        });
        box.appendChild(o);
        box.appendChild(btn(app.rig.flushed ? 'Flushed with 10 mL of buffer' : 'Flush with 10 mL of buffer', function () {
          if (app.rig.inj !== 'syswaste') { miss(app.rig.inj === 'load' ? 'In Manual load the flow would go through the column. Choose the position that sends the system pumps to waste.' : 'In this position the system pumps do not go straight to waste. Look at the teal lines on the valve.'); return; }
          flowDemo(['inA1', 'ivA', 'pA', 'pm', 'mx', 'w1'], 'buffer', 2000, null, function () { app.rig.flushed = true; app.rig.sys = 'buffer'; app.rig.inlet = 'a1'; good('Pumps and mixer hold buffer. Now turn the valve back to Manual load.'); }, { pumpA: true });
        }, { primary: !app.rig.flushed, disabled: app.rig.flushed }));
      },
      pick: function (id) { if (id === 'inj' || id.indexOf('port:inj:') === 0) { say('Choose the valve position in the list below the model.'); return true; } return false; } });

    if (!sec) {
      list.push({ id: 'spPurge', title: 'Purge the sample pump', view: 'samplePump', labels: ['purge:S', 'end:spIn', 'vial:buffer', 'vial:sample'],
        text: 'The sample inlet tubing rests in a tube of buffer. Tap the purge valve on the sample pump.',
        why: 'Purging takes several millilitres, so it is done with buffer and not with your sample. On the instrument the injection valve is in Sample pump waste for this.',
        done: function (r) { return r.spPurged; }, hints: function () { return ['purge:S']; },
        pick: function (id) {
          if (id.indexOf('purge:') !== 0) return false;
          if (id !== 'purge:S') { miss('That purge valve is on a system pump. The sample pump stands to the left of the instrument.'); return true; }
          purge(id, 'buffer', function () { app.rig.spPurged = true; good('The sample pump and its tubing are full of buffer.'); }); return true;
        } });
      list.push(moveTask({ id: 'spSample', title: 'Move the sample inlet into the sample', view: 'samplePump', labels: ['end:spIn', 'vial:buffer', 'vial:sample'],
        text: 'Tap the end of the sample inlet tubing, then tap the tube with the sample.',
        why: 'The sample pump draws the lysate past the air sensor. The tubing still holds buffer, so buffer reaches the column first, and the last of the sample stays in the tubing when the tube runs empty.',
        src: 'end:spIn', srcName: 'the end of the sample inlet tubing', where: 'the tube with the sample', goal: ['vial:sample'],
        dst: { 'vial:sample': true, 'vial:buffer': 'It is in the buffer already. Move it to the sample.' },
        apply: function (r) { r.spIn = 'sample'; }, ok: 'The sample inlet is in the sample.', done: function (r) { return r.spIn === 'sample'; } }));
    } else {
      list.push({ id: 'loop', title: 'Mount a sample loop', view: 'benchFront', labels: ['loop:0.1', 'loop:0.5', 'loop:2'],
        text: 'Three loops lie on the bench: 100 µL, 500 µL and 2 mL. Tap the one you want, then tap the injection valve.',
        why: 'The loop sets the sample volume. The column instructions give 25 to 500 µL for this column.',
        done: function (r) { return !!r.loop; },
        hints: function () { return app.held && app.held.indexOf('loop:') === 0 ? ['inj'] : ['loop:0.1', 'loop:0.5', 'loop:2']; },
        pick: function (id) {
          if (id.indexOf('loop:') === 0) { app.held = id; say('You hold the ' + lab.parts[id].name + '. Now tap the injection valve.'); setView('inj', 800); return true; }
          if (id === 'inj' || id.indexOf('port:inj:') === 0) {
            if (!app.held || app.held.indexOf('loop:') !== 0) { miss('Tap a loop on the bench first.'); return true; }
            if (id !== 'inj' && id !== 'port:inj:LoopF' && id !== 'port:inj:LoopE') { miss('That is port ' + id.slice(9) + '. The loop goes between LoopF and LoopE.'); return true; }
            app.rig.loop = Number(app.held.slice(5)); app.held = null; good('The loop sits between LoopF and LoopE.'); afterRig(); return true;
          }
          return false;
        } });
      list.push({ id: 'fill', title: 'Fill the loop with sample', view: 'benchFront', labels: ['port:inj:Syr', 'syringe'],
        text: 'Tap the syringe on the bench, then tap port Syr on the injection valve. Then push the sample in with the button below.',
        why: 'In Manual load the syringe fills the loop, and what does not fit leaves through W1. Push in more than the loop holds, and leave the syringe in the port until the run has injected, so that nothing siphons out.',
        done: function (r) { return r.loopFilled; },
        hints: function () { return app.rig.syringe === 'syr' ? [] : app.held === 'syringe' ? ['port:inj:Syr'] : ['syringe']; },
        panel: function (box) {
          box.appendChild(btn('Push the sample into the loop', function () {
            if (app.rig.syringe !== 'syr') { miss('The syringe is not in the Syr port yet.'); return; }
            if (app.rig.inj !== 'load') { miss('The injection valve must be in Manual load to fill the loop.'); return; }
            flowDemo(['loop', 'w1'], 'sample', 1500, null, function () { app.rig.loopFilled = true; good('The loop is full. Leave the syringe where it is.'); });
          }, { primary: app.rig.syringe === 'syr', disabled: app.rig.syringe !== 'syr' }));
        },
        pick: function (id) {
          if (id === 'syringe') { if (app.rig.syringe === 'syr') { say('The syringe is in the port. Push the sample in with the button.'); return true; } app.held = 'syringe'; say('You hold the syringe. Now tap port Syr on the injection valve.'); setView('inj', 800); return true; }
          if (id === 'inj' || id.indexOf('port:inj:') === 0) {
            if (app.held !== 'syringe') { miss('Tap the syringe on the bench first.'); return true; }
            if (id !== 'inj' && id !== 'port:inj:Syr') { miss('That is port ' + id.slice(9) + '. The syringe goes into Syr.'); return true; }
            app.rig.syringe = 'syr'; app.held = null; good('The syringe is in the Syr port.'); afterRig(); return true;
          }
          return false;
        } });
    }
    list.push({ id: 'tubes', title: 'Load the fraction collector', view: 'collector', labels: ['rack', 'arm'],
      text: 'Tap the tube rack to fill it with tubes.',
      why: 'Tubes go in from position 1, all of the same length and width, with no gaps. Check that there are enough of them for the fractions your method will collect.',
      done: function (r) { return r.tubes; }, hints: function () { return ['rack']; },
      pick: function (id) { if (id !== 'rack' && id !== 'collector') return false; app.rig.tubes = true; good('90 tubes are in the rack.'); afterRig(); return true; } });
    list.push({ id: 'arm', title: 'Lower the delivery arm', view: 'collector', labels: ['rack', 'arm'],
      text: 'Tap the delivery arm. It swings over tube 1 and comes down until its tube sensor touches the tubes.',
      why: 'The manual asks for the tube sensor to touch the tubes of the outer ring. And one warning from it: the collector is never lifted by this arm.',
      done: function (r) { return r.arm; }, hints: function () { return ['arm']; },
      pick: function (id) { if (id === 'collector' || id === 'rack') { miss('Tap the arm above the rack.'); return true; } if (id !== 'arm') return false; app.rig.arm = true; good('The arm sits over tube 1.'); afterRig(); return true; } });
    return list;
  }

  function currentTask() { for (var i = 0; i < app.tasks.length; i++) if (!app.tasks[i].done(app.rig)) return i; return app.tasks.length; }
  function setupDone() { return app.tasks.length > 0 && currentTask() >= app.tasks.length; }
  function afterRig() {
    var before = app.task;
    app.task = currentTask();
    lab.setRig(app.rig); paintSetup();
    if (app.task !== before) {
      app.misses = 0; app.showHint = false; app.held = null;
      var t = app.tasks[app.task];
      if (t && app.stage === 'setup') setTimeout(function () { if (app.stage === 'setup' && app.tasks[app.task] === t) setView(t.view, 900); }, 700);
      render(); revealPanel(); return;
    }
    render();
  }

  /* short animations of the set-up: drawing liquid with a syringe, liquid moving along a path */
  function purge(id, liquid, done) {
    if (app.busy) return;
    var rgb = L3.LIQ[liquid];
    app.busy = { t0: performance.now(), ms: 1500, step: function (u) { lab.purgeAt(id, u, rgb); }, end: function () { lab.purgeAt(null); done(); afterRig(); } };
  }
  function flowDemo(ids, liquid, ms, step, done, pumps) {
    if (app.busy) return;
    var rgb = liquid === 'sample' ? sampleRGB() : L3.LIQ[liquid];
    ids.forEach(function (k) { lab.paint(k, rgb, true); });
    lab.setFlowing(true, pumps || {});
    app.busy = { t0: performance.now(), ms: ms, step: step, end: function () { lab.setFlowing(false); done(); afterRig(); } };
  }
  function sampleRGB() { var sim0 = probe(); return lab.liquid(sim0.sampleComp, sim0.sc.species, SP0); }
  var RESIN = [238, 243, 245];
  function paintBed(u) {
    /* u: how far the water front has come down the column, 0..1; before the wash the bed holds ethanol */
    var n = 24, s = [], i, c;
    for (i = 0; i < n; i++) {
      c = (i + 0.5) / n < u ? RESIN : [183, 193, 199];
      s.push('rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')');
    }
    lab.paintColumn(s);
  }
  /* what the tubing holds while the instrument is being set up */
  function paintSetup() {
    var r = app.rig, Q = L3.LIQ, sec = app.run === 'sec';
    var pa = r.purged.A1 || r.purged.A2, pb = sec ? true : (r.purged.B1 || r.purged.B2);
    lab.paint('inA1', r.inA1 && pa ? Q[r.inA1 === 'elution' ? 'b' : r.inA1] : Q.air);
    lab.paint('inA2', r.inA2 && pa ? Q.water : Q.air);
    lab.paint('inB1', r.inB1 && pb ? (r.inB1 === 'elution' ? Q.b : Q.water) : Q.air);
    lab.paint('ivA', pa ? (r.sys === 'buffer' ? Q.buffer : Q.water) : Q.air); lab.paint('pA', pa ? (r.sys === 'buffer' ? Q.buffer : Q.water) : Q.air);
    lab.paint('ivB', pb ? (sec ? Q.water : Q.b) : Q.air); lab.paint('pB', pb ? (sec ? Q.water : Q.b) : Q.air);
    lab.paint('pm', Q[r.sys]); lab.paint('mx', Q[r.sys]);
    ['ic', 'cu', 'uc', 'cr', 'ro', 'ow'].forEach(function (k) { lab.paint(k, Q.water); });
    lab.paint('c1a', r.drip || r.colTop ? Q.water : Q.air, !!r.drip);
    lab.paint('c1b', r.colBottom ? Q.water : Q.air);
    if (r.drip) ['inA2', 'ivA', 'pA', 'pm', 'mx', 'ic'].forEach(function (k) { lab.paint(k, Q.water, true); });
    lab.paint('w1', r.flushed ? Q.buffer : Q.air); lab.paint('w2', Q.air); lab.paint('of', Q.air);
    lab.paint('spIn', r.spPurged ? Q.buffer : Q.air); lab.paint('spOut', r.spPurged ? Q.buffer : Q.air);
    if (r.loop) lab.paint('loop', r.loopFilled ? sampleRGB() : Q.air);
    paintBed(r.washed ? 1 : 0);
    lab.dripColor(Q.water);
    lab.setLevel('buffer', 0.86); lab.setLevel('water', 0.86); lab.setLevel('elution', 0.86);
    lab.setVial('sample', 0.8);
    for (var i = 0; i < lab.NT; i++) lab.setTubeFill(i, 0, Q.buffer);
    lab.setFlowing(!!r.drip, { pumpA: !!r.drip });
  }

  /* ------------------------------------------------------------------ taps on the model */

  function onPick(id) {
    if (!app.touched) { app.touched = true; $('vHint').hidden = true; }
    if (app.busy) return;
    if (app.stage === 'explore') return exploreTap(id);
    if (app.stage === 'setup') return setupTap(id);
    if (id && lab.parts[id]) { app.sel = id; lab.select(id); say(lab.parts[id].name + '. ' + (liveInfo(id) || info(id))); }
  }
  /* what a part is doing right now, for taps during and after the run */
  function liveInfo(id) {
    var sim = app.sim; if (!sim || (app.stage !== 'run' && app.stage !== 'results')) return '';
    var st = sim.st, sc = sim.sc, fB = sc.usesB ? st.pctB : 0, on = st.running, direct = st.inj === 'direct', nt = sim.tubes.length;
    switch (id) {
      case 'inj': return 'Position now: ' + POS.inj[st.inj] + '. ' + (st.inj === 'load' ? 'The system pumps go to the column.' : st.inj === 'inject' ? 'The system pumps push the loop contents to the column.' : 'The sample pump goes to the column.');
      case 'colv': return 'Position now: ' + (st.colv === 'column' ? 'Down flow, through the column' : 'By-pass') + '. Pre-column pressure ' + st.pPre.toFixed(2) + ' MPa' + (sc.column.deltaLimit !== null ? ', delta column pressure ' + st.pDelta.toFixed(2) + ' MPa.' : '.');
      case 'outv': return 'Position now: ' + (st.out === 'frac' ? 'Fraction collector.' : 'Waste.');
      case 'uv': return 'Reading now: ' + Math.round(st.uv) + ' mAU.';
      case 'cond': return 'Reading now: ' + st.cond.toFixed(1) + ' mS/cm.';
      case 'pmon': return 'System pressure now: ' + st.pSys.toFixed(2) + ' MPa.';
      case 'pumpA': return on && !direct ? 'Delivering ' + (st.flow * (100 - fB) / 100).toFixed(2) + ' mL/min of buffer.' : 'Not pumping at the moment.';
      case 'pumpB': return on && !direct && fB > 0 ? 'Delivering ' + (st.flow * fB / 100).toFixed(2) + ' mL/min of elution buffer.' : 'Not pumping at the moment.';
      case 'spump': return on && direct ? 'Delivering ' + st.sampleFlow.toFixed(2) + ' mL/min of sample onto the column. ' + sim.vessel.toFixed(1) + ' mL are left in the tube.' : 'Not pumping at the moment.';
      case 'collector': return nt ? nt + (nt === 1 ? ' tube has' : ' tubes have') + ' been used.' : 'No fractions collected yet.';
      case 'mixer': return 'Buffer B in the mix now: ' + fB + '%.';
    }
    return '';
  }
  function setupTap(id) {
    var t = app.tasks[app.task];
    if (!id) return;
    if (!t) { if (lab.parts[id]) say(lab.parts[id].name + '.'); return; }
    if (t.pick(id)) { syncHints(); renderPanel(); return; }
    miss('That is ' + nameOf(id) + '. It is not part of this step.');
  }
  function syncHints() {
    if (app.stage !== 'setup') { lab.hint(app.tour ? [TOUR[app.tour.i].id] : app.quiz && app.quiz.show ? [app.quiz.show] : []); lab.hold(null); return; }
    var t = app.tasks[app.task];
    lab.hold(app.held);
    lab.hint(t && app.showHint && !app.busy ? t.hints() : []);
  }

  /* ------------------------------------------------------------------ stage 1: explore and quiz */

  /* the way of the liquid through the instrument, stop by stop */
  var TOUR = [
    { id: 'bottle:buffer', seg: [], view: 'bottles', lead: 'Everything starts in a bottle on the tray.' },
    { id: 'inletv', seg: ['inA1'], view: 'inletv', lead: 'Inlet tubing A1 brings the buffer down to the inlet valve.' },
    { id: 'pumpA', seg: ['ivA'], view: 'pumps', lead: 'From the inlet valve the buffer goes to system pump A.' },
    { id: 'pmon', seg: ['pA'], view: 'pumps', lead: 'The flows of pump A and pump B meet at the pressure monitor.' },
    { id: 'mixer', seg: ['pm'], view: 'mixer', lead: 'Next comes the mixer.' },
    { id: 'inj', seg: ['mx'], view: 'inj', lead: 'The mixed buffer enters the injection valve at port SyP. This is where the sample joins the flow.' },
    { id: 'colv', seg: ['ic'], view: 'colv', lead: 'From port Col the flow goes up to the column valve.' },
    { id: 'column', seg: ['c1a'], view: 'columnS', lead: 'Port 1A leads to the top of the column.' },
    { id: 'uv', seg: ['c1b', 'cu'], view: 'monitors', lead: 'From the column outlet the flow comes back to port 1B, and from the column valve it goes to the UV monitor.' },
    { id: 'cond', seg: ['uc'], view: 'monitors', lead: 'After the UV monitor comes the conductivity monitor.' },
    { id: 'restrictor', seg: ['cr'], view: 'monitors', lead: 'Then the flow restrictor.' },
    { id: 'outv', seg: ['ro'], view: 'outv', lead: 'The outlet valve decides where the liquid ends up.' },
    { id: 'collector', seg: ['of'], view: 'collector', lead: 'With the outlet valve on Frac, the liquid goes into the tubes of the fraction collector. Everything else goes to waste.' }
  ];
  var TOUR_SEGS = ['inA1', 'ivA', 'pA', 'pm', 'mx', 'ic', 'c1a', 'c1b', 'cu', 'uc', 'cr', 'ro', 'of'];
  function tourGo(i) {
    if (i < 0) i = 0;
    if (i >= TOUR.length) { app.tour = null; app.toured = true; showRig(); setView('all', 900); syncStage(); renderPanel(); return; }
    app.tour = { i: i }; app.quiz = null; app.sel = null; lab.select(null);
    var on = {}, k, Q = L3.LIQ;
    for (k = 0; k <= i; k++) TOUR[k].seg.forEach(function (x) { on[x] = true; });
    TOUR_SEGS.forEach(function (x) { lab.paint(x, on[x] ? Q.buffer : Q.air, !!on[x]); });
    ['inA2', 'inB1', 'ivB', 'pB', 'ow', 'w1', 'w2', 'spIn', 'spOut', 'loop'].forEach(function (x) { if (lab.tubes[x]) lab.paint(x, Q.air, false); });
    lab.setValve('outv', i >= TOUR.length - 1 ? 'frac' : 'waste');
    lab.setFlowing(true, { pumpA: i >= 2 });
    setView(TOUR[i].view, 900); syncStage(); renderPanel(); revealPanel();
  }
  function exploreTap(id) {
    if (app.tour) { if (id) say('You are on the tour. Use Next to go on, or leave the tour to tap parts freely.'); return; }
    var q = app.quiz;
    if (q && !q.done) {
      if (!id) return;
      var want = q.order[q.i];
      if (id === want) { q.right += q.missed ? 0 : 1; q.show = null; good('Yes, that is ' + nameOf(want) + '.'); q.i++; q.missed = false; if (q.i >= q.order.length) q.done = true; }
      else { q.missed = true; q.show = want; toast('That is ' + nameOf(id) + '. The ring shows ' + nameOf(want) + '. Tap it to go on.'); }
      syncHints(); renderPanel(); return;
    }
    app.sel = id || null; lab.select(app.sel); renderPanel();
  }
  function startQuiz() {
    var pool = QUIZ.filter(function (id) { return lab.parts[id] && !lab.parts[id].hidden; }), order = [], i;
    while (pool.length && order.length < 10) { i = Math.floor(Math.random() * pool.length); order.push(pool.splice(i, 1)[0]); }
    app.tour = null; showRig();
    app.quiz = { order: order, i: 0, right: 0, missed: false, show: null, done: false };
    app.sel = null; lab.select(null); setView('all', 700); syncStage(); renderPanel();
  }

  /* ------------------------------------------------------------------ stage 3: the method */

  function freshMethod() {
    return { column: '', flow: '', alarmPre: '', alarmDelta: '', equilCV: '', zero: false, technique: '', sampleVol: '', untilEmpty: false, sampleFlow: '', emptyLoop: '',
      washCV: '', pctB: '', elutionCV: '', fractionate: false, fracSize: '' };
  }
  function probe() {
    var sim = new F.Sim(app.run, 7, { prepared: true, rack: lab.NT || 90 }), r = app.rig || readyRig(app.run);
    if (app.run === 'sec') { if (r.loop && r.loop !== sim.st.loop) sim.setLoop(r.loop); if (r.loopFilled) sim.fillLoop(); }
    else if (r.spIn === 'sample') sim.placeSample();
    return sim;
  }
  /* turn what was typed into a method for the model; errors name the fields that cannot be used */
  function readMethod() {
    var m = app.m, sec = F.SCENARIOS[app.run].column.kind === 'sec', e = {};
    function need(key, min, max) {
      var raw = String(m[key]).trim(), v = num(raw);
      if (raw === '') e[key] = 'Enter a value.';
      else if (!isFinite(v)) e[key] = 'Enter a number.';
      else if (v < min) e[key] = min > 0 ? 'Must be at least ' + min + '.' : 'Cannot be negative.';
      else if (v > max) e[key] = 'At most ' + max + '.';
      return v;
    }
    function alarm(key) {
      var raw = String(m[key]).trim(), v = num(raw);
      if (raw === '') return null;
      if (!isFinite(v) || v <= 0) { e[key] = 'Enter a pressure above 0, or leave it empty for no alarm.'; return null; }
      if (v > 20) { e[key] = 'The instrument measures up to 20 MPa.'; return null; }
      return v;
    }
    if (!m.column) e.column = 'Choose the column.';
    var out = { column: m.column, cv: F.COLUMNS[m.column] || 0, flow: need('flow', 0.01, 25), alarmPre: alarm('alarmPre'), alarmDelta: sec ? alarm('alarmDelta') : null,
      equil: { cv: need('equilCV', 0, 50), zero: !!m.zero } };
    if (!m.technique) e.technique = 'Choose how the sample goes on.';
    if (m.technique === 'pump') out.sample = { technique: 'pump', untilEmpty: !!m.untilEmpty, volume: m.untilEmpty ? 0 : need('sampleVol', 0.01, 500), flow: need('sampleFlow', 0.01, 25), emptyLoop: 0 };
    else out.sample = { technique: 'loop', emptyLoop: m.technique ? need('emptyLoop', 0.01, 100) : 0, volume: 0, flow: 0 };
    out.wash = sec ? null : { cv: need('washCV', 0, 100) };
    out.elution = { pctB: sec ? 0 : need('pctB', 0, 100), cv: need('elutionCV', 0.01, 100), fractionate: !!m.fractionate, fracSize: m.fractionate ? need('fracSize', 0.05, 50) : 0 };
    return { ok: Object.keys(e).length === 0, method: out, errors: e };
  }
  function outline(method) {
    var rows = [], cv = method.cv, f = method.flow;
    rows.push({ key: 'equil', label: 'Equilibration', vol: method.equil.cv * cv, min: method.equil.cv * cv / f });
    if (method.sample.technique === 'pump') rows.push({ key: 'sample', label: 'Sample application, sample pump', vol: method.sample.untilEmpty ? null : method.sample.volume, min: method.sample.untilEmpty ? null : method.sample.volume / method.sample.flow });
    else rows.push({ key: 'sample', label: 'Sample application, loop', vol: method.sample.emptyLoop, min: method.sample.emptyLoop / f });
    if (method.wash) rows.push({ key: 'wash', label: 'Column wash', vol: method.wash.cv * cv, min: method.wash.cv * cv / f });
    rows.push({ key: 'elution', label: 'Elution' + (method.elution.fractionate ? ', fractions of ' + method.elution.fracSize + ' mL' : ', no fractions'), vol: method.elution.cv * cv, min: method.elution.cv * cv / f });
    return rows.filter(function (r) { return r.vol === null || r.vol > 0; });
  }

  /* ------------------------------------------------------------------ stage 4: the run on the instrument */

  function startRun() {
    var sim = probe();
    app.sim = sim; app.pool = null; app.poolChecked = false; app.confirmEnd = false; app.lastPhase = -2; logCount = 0; $('log').textContent = ''; app.chartView = null; syncChartView();
    lastArm = -2; lastTubes = -1;
    var r = sim.startMethod(app.saved);
    if (!r.ok) say(r.msg);
    syncRun(); dirtyChart = true; render();
  }
  function comp(chain) { var K = chain.K, a = new Array(K), k; for (k = 0; k < K; k++) a[k] = chain.last(k); return a; }
  function mean(chain) { var K = chain.K, n = chain.n, a = new Array(K), k, i; for (k = 0; k < K; k++) { a[k] = 0; for (i = 0; i < n; i++) a[k] += chain.c[i * K + k]; a[k] /= n; } return a; }
  var lastArm = -2, lastTubes = -1, RGBs = { resin: RESIN, eth: [170, 182, 189], b: [0, 184, 148], 1: [37, 125, 224], 2: [244, 114, 48], 3: [0, 184, 148] };
  function mixc(c, to, a) { if (a <= 0) return; if (a > 1) a = 1; c[0] += (to[0] - c[0]) * a; c[1] += (to[1] - c[1]) * a; c[2] += (to[2] - c[2]) * a; }
  /* bring the 3D instrument in line with the model: valves, liquids in the tubing, column, tubes */
  function syncRun() {
    var sim = app.sim; if (!sim) return;
    var st = sim.st, sc = sim.sc, spc = sc.species, running = st.running, direct = st.inj === 'direct', inline = st.colv === 'column';
    var fB = sc.usesB ? st.pctB / 100 : 0, sysOn = running && !direct, aOn = sysOn && fB < 1, bOn = sysOn && fB > 0, Q = L3.LIQ, sec = sc.column.kind === 'sec';
    function L(c) { return lab.liquid(c, spc, SP0); }
    lab.setValve('inj', st.inj); lab.setValve('colv', inline ? 'down' : 'bypass'); lab.setValve('outv', st.out === 'frac' ? 'frac' : 'waste'); lab.setValve('inletv', 'a1');
    lab.paint('inA1', Q.buffer, aOn); lab.paint('ivA', Q.buffer, aOn); lab.paint('pA', Q.buffer, aOn); lab.paint('inA2', Q.water, false);
    lab.paint('inB1', sec ? Q.water : Q.b, bOn); lab.paint('ivB', sec ? Q.water : Q.b, bOn); lab.paint('pB', sec ? Q.water : Q.b, bOn);
    var pre = [Q.buffer[0], Q.buffer[1], Q.buffer[2]]; mixc(pre, Q.b, fB * 0.85);
    lab.paint('pm', pre.map(Math.round), sysOn); lab.paint('mx', L(comp(sim.mixer)), sysOn);
    if (lab.tubes.loop && lab.tubes.loop.mesh.visible) lab.paint('loop', L(mean(sim.loopC)), sysOn && st.inj === 'inject');
    lab.paint('spIn', sim.vessel > 0.001 ? L(sim.sampleComp) : (sim.vessel0 ? Q.air : Q.buffer), running && direct);
    lab.paint('spOut', L(comp(sim.sampleLine)), running && direct);
    lab.paint('ic', L(sim.afterInj), running);
    lab.paint('c1a', L(comp(sim.t1)), running && inline);
    var co = []; for (var k = 0; k < sim.K; k++) co.push(sim.col.outlet(k));
    lab.paint('c1b', L(co), running && inline);
    var uvc = L(sim.uvCell);
    ['cu', 'uc', 'cr', 'ro'].forEach(function (id) { lab.paint(id, uvc, running); });
    if (st.out === 'frac') { lab.paint('of', uvc, running); lab.paint('ow', lab.tubes.ow.rgb, false); } else { lab.paint('ow', uvc, running); lab.paint('of', lab.tubes.of.rgb, false); }
    lab.paint('w1', lab.tubes.w1.rgb, false); lab.paint('w2', lab.tubes.w2.rgb, false);
    lab.setFlowing(running, { pumpA: aOn, pumpB: bOn, spump: running && direct });
    lab.setLevel('buffer', 0.86 * sim.bottle.buffer / F.SYS.bottle.buffer); lab.setLevel('elution', 0.86 * sim.bottle.B / F.SYS.bottle.B);
    if (sim.vessel0) lab.setVial('sample', 0.8 * sim.vessel / sim.vessel0);
    /* the column bed, slice by slice */
    var pr = sim.col.profile(sim.nSp), n = pr.n, s, i, c, slices = [];
    for (i = 0; i < n; i++) {
      c = [RESIN[0], RESIN[1], RESIN[2]];
      mixc(c, RGBs.eth, pr.eth[i] * 0.85); if (sc.usesB) mixc(c, RGBs.b, pr.b[i] * 0.5);
      for (s = 0; s < sim.nSp; s++) if (spc[s].color) mixc(c, RGBs[spc[s].color], Math.min(1, pr.sp[s][i]) * 0.92);
      slices.push('rgb(' + Math.round(c[0] / 4) * 4 + ',' + Math.round(c[1] / 4) * 4 + ',' + Math.round(c[2] / 4) * 4 + ')');
    }
    lab.paintColumn(slices);
    /* fraction tubes and the delivery arm */
    var tubes = sim.tubes, nt = tubes.length, t, cc, at;
    for (i = Math.max(0, Math.min(lastTubes, nt) - 1); i < nt && i < lab.NT; i++) {
      t = tubes[i]; cc = [1, 0, 0];
      for (s = 0; s < sim.nSp; s++) cc.push(t.vol > 0 ? t.m[s] / t.vol : 0);
      lab.setTubeFill(i, 0.85 * Math.min(1, t.vol / Math.max(0.2, sim.fracSize)), L(cc));
    }
    lastTubes = nt;
    at = nt ? Math.min(nt, lab.NT) - 1 : 0;
    if (at !== lastArm) { lastArm = at; lab.setArm(at, true); }
    lab.wasteLevel(0.12 + Math.min(0.6, st.vol / 400));
    /* the state of the valves in words, over the corner of the model */
    var ph = sim.progress(), lines = [];
    if (ph) lines.push(ph.label + (st.hold ? ' (hold)' : ''));
    lines.push('Injection valve: ' + POS.inj[st.inj]); lines.push('Column valve: ' + (inline ? 'Down flow' : 'By-pass')); lines.push('Outlet valve: ' + (st.out === 'frac' ? 'Fraction collector' : 'Waste'));
    var key = lines.join('|'), vs = $('vState');
    if (vs.getAttribute('data-k') !== key) { vs.setAttribute('data-k', key); vs.textContent = ''; lines.forEach(function (x) { vs.appendChild(el('span', { text: x })); }); }
  }
  var textCache = {};
  function setText(id, s) { var e = $(id); if (e && textCache[id] !== s) { textCache[id] = s; e.textContent = s; } }
  function tickRun() {
    var sim = app.sim; if (!sim) return;
    var st = sim.st, sc = sim.sc, useDelta = sc.column.deltaLimit !== null, ph = sim.progress();
    textCache = $('rUv') ? textCache : {};
    setText('rUv', Math.round(st.uv) + ' mAU'); setText('rCond', st.cond.toFixed(1) + ' mS/cm');
    setText('rP', (useDelta ? st.pDelta : st.pPre).toFixed(2) + ' MPa'); setText('rFlow', (st.running ? sim.q() : 0).toFixed(2) + ' mL/min');
    setText('rB', (sc.usesB ? st.pctB : 0) + '%'); setText('rVol', st.vol.toFixed(1) + ' mL'); setText('rTime', fmtTime(st.t));
    var i = ph ? ph.i : -1;
    if (i !== app.lastPhase) { app.lastPhase = i; renderPanel(); }
    if (ph) { var bar = $('phBar'); if (bar) bar.style.width = Math.min(100, ph.done / Math.max(1e-9, ph.vol) * 100).toFixed(1) + '%'; setText('phText', ph.label + ': ' + ph.done.toFixed(1) + ' of ' + (ph.vol || 0).toFixed(1) + ' mL'); }
  }
  function onStop() {
    var sim = app.sim;
    if (sim.st.alarm) toast(sim.st.alarm.kind === 'sample' ? 'Air sensor: the sample tube is empty. The pump stopped.' : sim.st.alarm.kind === 'air' ? 'A buffer bottle is empty. The pumps stopped.' : 'Pressure alarm: the pumps stopped.');
    else if (sim.st.methodEnded) good('The method has finished.');
    syncRun(); render();
  }

  /* ------------------------------------------------------------------ chromatogram */

  var cv = $('cv'), ctx = cv.getContext('2d'), plot = $('plot'), tip = $('tip'), lay = null;
  var INK = '#16242e', INK2 = '#4b5d68', GRID = '#e6ecef', AXIS = '#c3ced4', SPC = { 1: '#257de0', 2: '#f47230', 3: '#00b894' };
  function layout() {
    var w = Math.max(260, plot.clientWidth), narrow = w < 520, sc = app.sim.sc, dpr = window.devicePixelRatio || 1;
    var panels = [{ k: 'uv', h: narrow ? 170 : 210, label: 'UV 280 nm, mAU' }, { k: 'cond', h: 44, label: 'Conductivity, mS/cm' }];
    if (sc.usesB) panels.push({ k: 'pb', h: 44, label: 'Buffer B, %' });
    panels.push({ k: 'p', h: 44, label: (sc.column.deltaLimit !== null ? 'Delta column' : 'Pre-column') + ' pressure, MPa' });
    var y = 34;
    panels.forEach(function (pn, i) { pn.y = y; y += pn.h + (i === 0 ? 42 : 24); });
    var H = y - 24 + 34;
    if (!lay || lay.w !== w || lay.H !== H || lay.dpr !== dpr) { cv.width = Math.round(w * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; }
    lay = { w: w, H: H, dpr: dpr, left: 42, right: 12, panels: panels };
    lay.pw = w - lay.left - lay.right;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return lay;
  }
  function niceMax(v) {
    var steps = [1, 1.5, 2, 3, 4, 5, 6, 8, 10], mag = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), i;
    for (i = 0; i < steps.length; i++) if (steps[i] * mag >= v - 1e-9) return steps[i] * mag;
    return 10 * mag;
  }
  function xStep(span) { return span <= 13 ? 2 : span <= 32 ? 5 : span <= 65 ? 10 : span <= 130 ? 20 : span <= 320 ? 50 : span <= 650 ? 100 : 200; }
  function lowerBound(arr, x) { var lo = 0, hi = arr.length; while (lo < hi) { var m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; }
  function planned() { var t = 0; if (app.saved) outline(app.saved).forEach(function (r) { t += r.vol === null ? (app.sim ? app.sim.vessel0 : 0) : r.vol; }); return t; }
  function drawChart() {
    var sim = app.sim; if (!sim) return;
    var L = layout(), D = sim.data, sc = sim.sc, n = D.vol.length, x0 = 0, x1 = niceMax(Math.max(10, planned(), sim.st.vol) * 1.02), left = L.left, pw = L.pw, i, s;
    var sm = null; sim.phaseMarks.forEach(function (m) { if (m.key === 'sample' && !sm) sm = m; });
    if (sm && app.chartView === null) { app.chartView = 'sample'; syncChartView(); }
    if (sm && app.chartView === 'sample') { x1 = Math.max(planned(), sim.st.vol) * 1.01; x0 = sm.vol - (x1 - sm.vol) * 0.04; if (x1 - x0 < 5) x1 = x0 + 5; }
    function X(v) { return left + (v - x0) / (x1 - x0) * pw; }
    ctx.clearRect(0, 0, L.w, L.H);
    ctx.font = '11px Outfit, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    var i0 = Math.max(0, lowerBound(D.vol, x0) - 1), i1 = n - 1, stride = Math.max(1, Math.floor((i1 - i0) / (pw * 2))), reveal = app.poolChecked;
    var uvMax = 50;
    for (i = i0; i <= i1; i++) if (D.uv[i] > uvMax) uvMax = D.uv[i];
    uvMax = niceMax(uvMax * 1.08);
    var usesDelta = sc.column.deltaLimit !== null, pArr = usesDelta ? D.pDel : D.pPre;
    var pLimit = usesDelta ? sc.column.deltaLimit : sc.column.preLimit, pAlarm = usesDelta ? sim.st.alarmDelta : sim.st.alarmPre, pMax = pLimit * 1.25;
    for (i = i0; i <= i1; i++) if (pArr[i] > pMax) pMax = pArr[i];
    pMax = niceMax(pMax);
    var ranges = { uv: [-0.04 * uvMax, uvMax], cond: [0, 25], pb: [0, 100], p: [0, pMax] }, series = { uv: D.uv, cond: D.cond, pb: D.pb, p: pArr };

    var step = xStep(x1 - x0), lastPanel = L.panels[L.panels.length - 1], bottom = lastPanel.y + lastPanel.h, v;
    ctx.textAlign = 'center'; ctx.fillStyle = INK2;
    for (v = Math.ceil(x0 / step) * step; v <= x1 + 1e-9; v += step) {
      var gx = Math.round(X(v)) + 0.5;
      ctx.strokeStyle = GRID; ctx.lineWidth = 1;
      L.panels.forEach(function (pn) { ctx.beginPath(); ctx.moveTo(gx, pn.y); ctx.lineTo(gx, pn.y + pn.h); ctx.stroke(); });
      ctx.fillText(String(Math.round(v * 100) / 100), gx, bottom + 11);
    }
    ctx.fillText('Volume pumped, mL', left + pw / 2, bottom + 26);

    var uvP = L.panels[0];
    if (app.pool) {
      var a = null, b = null;
      sim.tubes.forEach(function (t) { if (t.i === app.pool.from) a = t.v0; if (t.i === app.pool.to) b = t.v1; });
      if (a !== null && b !== null) {
        ctx.fillStyle = 'rgba(227,179,65,0.24)';
        var px0 = Math.max(left, X(a)), px1 = Math.min(left + pw, X(b));
        if (px1 > px0) { ctx.fillRect(px0, uvP.y, px1 - px0, uvP.h); ctx.fillStyle = '#e3b341'; ctx.fillRect(px0, uvP.y, px1 - px0, 3); }
      }
    }
    L.panels.forEach(function (pn) {
      var r = ranges[pn.k], arr = series[pn.k], y0 = r[0], y1 = r[1];
      function Y(val) { return pn.y + pn.h - (val - y0) / (y1 - y0) * pn.h; }
      var ticks = pn.k === 'uv' ? [0, uvMax / 2, uvMax] : [r[0], r[1]];
      ctx.textAlign = 'right'; ctx.fillStyle = INK2; ctx.lineWidth = 1;
      ticks.forEach(function (tv, ti) {
        var gy = Math.round(Y(tv)) + 0.5;
        ctx.strokeStyle = ti === 0 ? AXIS : GRID;
        ctx.beginPath(); ctx.moveTo(left, gy); ctx.lineTo(left + pw, gy); ctx.stroke();
        ctx.fillText(String(Math.round(tv * 100) / 100), left - 6, pn.k === 'uv' ? gy : (ti === 0 ? gy - 5 : gy + 5));
      });
      ctx.save(); ctx.beginPath(); ctx.rect(left, pn.y - 1, pw, pn.h + 2); ctx.clip();
      if (pn.k === 'p' && pAlarm !== null) {
        var ay = Y(pAlarm);
        ctx.strokeStyle = INK2; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(left, ay); ctx.lineTo(left + pw, ay); ctx.stroke(); ctx.setLineDash([]);
        ctx.textAlign = 'right'; ctx.fillStyle = INK2; ctx.fillText('alarm ' + pAlarm.toFixed(2), left + pw - 4, ay + (ay < pn.y + 14 ? 9 : -8));
      }
      if (n > 1) {
        if (pn.k === 'uv') {
          ctx.beginPath(); ctx.moveTo(X(D.vol[i0]), Y(0));
          for (i = i0; i <= i1; i += stride) ctx.lineTo(X(D.vol[i]), Y(arr[i]));
          ctx.lineTo(X(D.vol[i1]), Y(arr[i1])); ctx.lineTo(X(D.vol[i1]), Y(0)); ctx.closePath();
          ctx.fillStyle = 'rgba(22,36,46,0.09)'; ctx.fill();
          if (reveal) for (s = 0; s < sim.nSp; s++) {
            if (!sc.species[s].color) continue;
            ctx.beginPath(); ctx.moveTo(X(D.vol[i0]), Y(0));
            for (i = i0; i <= i1; i += stride) ctx.lineTo(X(D.vol[i]), Y(D.sp[s][i]));
            ctx.lineTo(X(D.vol[i1]), Y(0)); ctx.closePath();
            ctx.globalAlpha = 0.2; ctx.fillStyle = SPC[sc.species[s].color]; ctx.fill(); ctx.globalAlpha = 1;
          }
        }
        ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
        for (i = i0; i <= i1; i += stride) { if (i === i0) ctx.moveTo(X(D.vol[i]), Y(arr[i])); else ctx.lineTo(X(D.vol[i]), Y(arr[i])); }
        ctx.lineTo(X(D.vol[i1]), Y(arr[i1])); ctx.stroke();
        if (pn.k === 'uv' && reveal) {
          var thr = uvMax * 0.012, pen;
          for (s = 0; s < sim.nSp; s++) {
            if (!sc.species[s].color) continue;
            ctx.strokeStyle = SPC[sc.species[s].color]; ctx.lineWidth = 2; ctx.beginPath(); pen = false;
            for (i = i0; i <= i1; i += stride) {
              if (D.sp[s][i] < thr) { pen = false; continue; }
              if (!pen) { ctx.moveTo(X(D.vol[i]), Y(D.sp[s][i])); pen = true; } else ctx.lineTo(X(D.vol[i]), Y(D.sp[s][i]));
            }
            ctx.stroke();
          }
        }
      }
      ctx.restore();
      ctx.textAlign = 'left'; ctx.fillStyle = INK2; ctx.fillText(pn.label, left, pn.y - (pn.k === 'uv' ? 24 : 9));
    });

    /* where each phase of the method began; the widest phases get their name first */
    var marks = sim.phaseMarks, cand = [], placed = [];
    marks.forEach(function (m, mi) {
      var mx = Math.round(X(m.vol)) + 0.5, end = mi + 1 < marks.length ? X(marks[mi + 1].vol) : left + pw;
      if (mx < left - 1) { if (end > left + 30) { mx = left; } else return; }
      if (mx > left) { ctx.strokeStyle = INK2; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(mx, uvP.y - 4); ctx.lineTo(mx, bottom); ctx.stroke(); ctx.setLineDash([]); }
      var names = m.key === 'equil' ? ['Equilibration', 'Equil.'] : m.key === 'sample' ? ['Sample', 'Sample'] : m.key === 'wash' ? ['Column wash', 'Wash'] : ['Elution', 'Elution'];
      var text = ctx.measureText(names[0]).width + 8 <= end - mx ? names[0] : names[1];
      cand.push({ x: mx + 4, w: ctx.measureText(text).width, text: text, room: end - mx });
    });
    cand.sort(function (p1, p2) { return p2.room - p1.room; }).forEach(function (c) {
      if (c.x + c.w > left + pw) return;
      for (var j = 0; j < placed.length; j++) if (c.x < placed[j].x + placed[j].w + 6 && placed[j].x < c.x + c.w + 6) return;
      placed.push(c); ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.fillText(c.text, c.x, uvP.y - 9);
    });

    var ty = uvP.y + uvP.h + 3, tubes = sim.tubes;
    if (tubes.length) {
      var wTube = sim.fracSize / (x1 - x0) * pw, every = Math.max(1, Math.ceil(17 / wTube));
      ctx.textAlign = 'right'; ctx.fillStyle = INK2; ctx.fillText('Tube', left - 6, ty + 9);
      ctx.textAlign = 'center';
      tubes.forEach(function (t) {
        if (t.v1 < x0) return;
        var tx0 = X(t.v0), tx1 = X(t.v1), pooled = app.pool && t.i >= app.pool.from && t.i <= app.pool.to;
        ctx.strokeStyle = AXIS; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(Math.round(tx0) + 0.5, ty); ctx.lineTo(Math.round(tx0) + 0.5, ty + 6); ctx.stroke();
        if (pooled) { ctx.fillStyle = '#e3b341'; ctx.fillRect(tx0, ty + 15, tx1 - tx0, 3); }
        if (t.i % every === 0 || every === 1) { ctx.fillStyle = INK2; var cx = (tx0 + tx1) / 2; if (cx > left + 6 && cx < left + pw - 4) ctx.fillText(String(t.i), cx, ty + 9); }
      });
    }
    if (n < 2) { ctx.textAlign = 'center'; ctx.fillStyle = INK2; ctx.fillText('Start the run to record a trace.', left + pw / 2, uvP.y + uvP.h / 2); }

    var hov = app.hover, idx = -1;
    if (hov !== null && n > 1) {
      var hv = x0 + (hov - left) / pw * (x1 - x0);
      idx = lowerBound(D.vol, hv); if (idx >= n) idx = n - 1;
      if (idx > 0 && Math.abs(D.vol[idx - 1] - hv) < Math.abs(D.vol[idx] - hv)) idx--;
      if (D.vol[idx] < x0 || D.vol[idx] > x1) idx = -1;
    }
    if (idx >= 0) {
      var hx = Math.round(X(D.vol[idx])) + 0.5;
      ctx.strokeStyle = INK2; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(hx, L.panels[0].y); ctx.lineTo(hx, bottom); ctx.stroke();
      L.panels.forEach(function (pn) {
        var r = ranges[pn.k], py = pn.y + pn.h - (series[pn.k][idx] - r[0]) / (r[1] - r[0]) * pn.h;
        ctx.beginPath(); ctx.arc(hx, py, 5, 0, 6.2832); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.beginPath(); ctx.arc(hx, py, 3.5, 0, 6.2832); ctx.fillStyle = INK; ctx.fill();
      });
      showTip(sim, idx, hx, pArr, usesDelta);
    } else tip.hidden = true;
    renderReadout(sim, idx, pArr, usesDelta);

    var sub = 'Simulated. UV absorbance at 280 nm against the volume pumped, with conductivity' + (sc.usesB ? ', buffer mix' : '') + ' and pressure below. Dashed lines mark where each phase of your method began. The instrument software overlays these curves in one plot.';
    if ($('chartSub').textContent !== sub) $('chartSub').textContent = sub;
    var lg = $('chartLegend');
    if (reveal) {
      if (lg.getAttribute('data-for') !== app.run) {
        lg.textContent = '';
        lg.appendChild(el('li', null, [el('i', { 'class': 'line', style: 'border-color:' + INK }), 'UV trace']));
        sc.species.forEach(function (sp) { if (sp.color) lg.appendChild(el('li', null, [el('i', { 'class': 'line', style: 'border-color:' + SPC[sp.color] }), sp.name])); });
        lg.setAttribute('data-for', app.run);
      }
      lg.hidden = false;
    } else lg.hidden = true;
  }
  function syncChartView() {
    var bs = $('viewSeg').children, sm = app.sim && app.sim.phaseMarks.some(function (m) { return m.key === 'sample'; });
    for (var i = 0; i < bs.length; i++) { bs[i].setAttribute('aria-pressed', (app.chartView || 'all') === bs[i].getAttribute('data-v') ? 'true' : 'false'); bs[i].disabled = bs[i].getAttribute('data-v') === 'sample' && !sm; }
  }
  function tubeAt(sim, vol) { for (var i = 0; i < sim.tubes.length; i++) if (vol >= sim.tubes[i].v0 - 1e-9 && vol < sim.tubes[i].v1) return sim.tubes[i].i; return null; }
  function phaseAt(sim, vol) { var lab2 = ''; sim.phaseMarks.forEach(function (m) { if (vol >= m.vol - 1e-9) lab2 = m.label; }); return lab2; }
  function valuesAt(sim, idx, pArr, usesDelta) {
    var D = sim.data, rows = [];
    rows.push(['UV', Math.round(D.uv[idx]) + ' mAU']); rows.push(['Conductivity', D.cond[idx].toFixed(1) + ' mS/cm']);
    if (sim.sc.usesB) rows.push(['Buffer B', D.pb[idx] + '%']);
    rows.push([usesDelta ? 'Delta column pressure' : 'Pre-column pressure', pArr[idx].toFixed(2) + ' MPa']);
    var t = tubeAt(sim, D.vol[idx]); if (t !== null) rows.push(['Tube', String(t)]);
    var ph = phaseAt(sim, D.vol[idx]);
    return { head: D.vol[idx].toFixed(2) + ' mL' + (ph ? ', ' + ph.toLowerCase() : ''), rows: rows };
  }
  function showTip(sim, idx, hx, pArr, usesDelta) {
    var v = valuesAt(sim, idx, pArr, usesDelta);
    tip.textContent = '';
    tip.appendChild(el('div', { 'class': 'th', text: v.head }));
    v.rows.forEach(function (r) { tip.appendChild(el('div', { 'class': 'tr' }, [el('b', { text: r[1] }), el('span', null, [r[0] === 'Tube' ? null : el('i'), r[0]])])); });
    tip.hidden = false;
    var tw = tip.offsetWidth, x = hx + 14;
    if (x + tw > lay.w - 4) x = hx - 14 - tw;
    tip.style.left = Math.max(4, x) + 'px'; tip.style.top = '30px';
  }
  function renderReadout(sim, idx, pArr, usesDelta) {
    var n = sim.data.vol.length, text = '';
    if (n >= 2) { var v = valuesAt(sim, idx >= 0 ? idx : n - 1, pArr, usesDelta); text = (idx >= 0 ? 'At ' : 'Latest, at ') + v.head + ': ' + v.rows.map(function (r) { return r[0] + ' ' + r[1]; }).join(', ') + '.'; }
    if ($('readout').textContent !== text) $('readout').textContent = text;
  }
  function renderTable() {
    var sim = app.sim, box = $('fracTable'), reveal = app.poolChecked, sc = sim.sc;
    box.textContent = '';
    if (!sim.tubes.length) { box.appendChild(p('No fractions collected yet.', 'readout')); return; }
    var head = ['Tube', 'From', 'To', 'Top UV'];
    if (reveal) sc.species.forEach(function (sp) { if (!sp.small) head.push(sp.name.split(' ')[0]); });
    var table = el('table'), tr = el('tr');
    head.forEach(function (h) { tr.appendChild(el('th', { scope: 'col', text: h })); });
    table.appendChild(el('thead', null, [tr]));
    var body = el('tbody');
    sim.tubes.forEach(function (t) {
      var cells = [String(t.i), t.v0.toFixed(2), t.v1.toFixed(2), String(Math.round(t.uvMax))];
      if (reveal) sc.species.forEach(function (sp, s) { if (!sp.small) cells.push(t.m[s].toFixed(2)); });
      var row = el('tr', { 'class': app.pool && t.i >= app.pool.from && t.i <= app.pool.to ? 'pooled' : null });
      cells.forEach(function (c) { row.appendChild(el('td', { text: c })); });
      body.appendChild(row);
    });
    table.appendChild(body); box.appendChild(table);
    box.appendChild(el('p', { 'class': 'readout', style: 'margin-top:6px', text: 'Volumes in mL, counted from the start of the run. UV in mAU.' + (reveal ? ' Protein amounts in mg.' : '') }));
  }
  var logCount = 0;
  function renderLog() {
    var sim = app.sim, ol = $('log'), i; if (!sim) return;
    if (sim.log.length < logCount) { ol.textContent = ''; logCount = 0; }
    for (i = logCount; i < sim.log.length; i++) {
      var e = sim.log[i];
      ol.appendChild(el('li', { 'class': e.kind === 'alarm' ? 'alarm' : null }, [el('span', { text: e.vol.toFixed(2) + ' mL' }), el('span', { text: e.text })]));
    }
    logCount = i;
  }

  /* ------------------------------------------------------------------ stage 5: how it went */

  var ICON = {
    ok: '<circle cx="10" cy="10" r="8" fill="none" stroke="#006c10" stroke-width="2"/><path d="M6 10.2l2.7 2.7L14 7.6" fill="none" stroke="#006c10" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    warn: '<path d="M10 2.5L18.5 17.5H1.5Z" fill="#fbb315" stroke="#16242e" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 8v4.5M10 14.6v.4" stroke="#16242e" stroke-width="1.8" stroke-linecap="round"/>',
    bad: '<circle cx="10" cy="10" r="8" fill="#dc3c3d"/><path d="M6.8 6.8l6.4 6.4M13.2 6.8l-6.4 6.4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
    info: '<circle cx="10" cy="10" r="8" fill="none" stroke="#4b5d68" stroke-width="2"/><path d="M10 9v5M10 6v.4" stroke="#4b5d68" stroke-width="2" stroke-linecap="round"/>'
  };
  var STATUS_WORD = { ok: 'Good', warn: 'Watch out', bad: 'Problem', info: 'Note' };
  function icon(kind) { var s = svgEl('svg', { width: 20, height: 20, viewBox: '0 0 20 20', role: 'img', 'aria-label': STATUS_WORD[kind] }); s.innerHTML = ICON[kind]; return s; }
  function findingList(items, list) {
    var order = { bad: 0, warn: 1, info: 2, ok: 3 };
    list.textContent = '';
    items.slice().sort(function (x, y) { return order[x.status] - order[y.status]; }).forEach(function (it) {
      list.appendChild(el('li', null, [icon(it.status), el('span', { 'class': 'ft', text: it.title }), el('span', { 'class': 'fx', text: it.text })]));
    });
  }
  function fillSelect(sel, tubes, want) {
    sel.textContent = '';
    tubes.forEach(function (t) { sel.appendChild(el('option', { value: t.i, text: String(t.i) })); });
    if (want) sel.value = String(want);
  }
  function renderEval(refill) {
    var sim = app.sim; if (!sim) return;
    var tubes = sim.tubes, has = tubes.length > 0, items = sim.report(), bad = 0, warn = 0;
    items.forEach(function (it) { if (it.status === 'bad') bad++; if (it.status === 'warn') warn++; });
    $('verdict').textContent = bad ? 'This run would not have worked at the bench. Start with the points marked as a problem.'
      : warn ? 'A usable run, with ' + (warn === 1 ? 'one thing' : warn + ' things') + ' to tighten.' : 'A clean run: every check passed.';
    findingList(items, $('findings'));
    $('poolHead').hidden = $('poolPick').hidden = !has;
    $('evalIntro').textContent = !sim.marks.length ? 'No sample went onto the column, so there is nothing to pool.'
      : has ? 'Which tubes would you take to the next step? The tubes are numbered under the UV trace. Choose the first and the last, then check.' : 'Nothing was collected: the outlet valve stayed on waste for the whole run.';
    if (has && (refill || $('poolFrom').options.length !== tubes.length)) {
      fillSelect($('poolFrom'), tubes, app.pool ? app.pool.from : tubes[0].i);
      fillSelect($('poolTo'), tubes, app.pool ? app.pool.to : tubes[tubes.length - 1].i);
    }
    if (app.poolChecked && app.pool && has) {
      var pl = sim.pool(app.pool.from, app.pool.to), t = sim.targetIndex(), tiles = $('tiles'), sc = sim.sc;
      tiles.textContent = '';
      var tile = function (label, value, note) { tiles.appendChild(el('div', { 'class': 'tile' }, [el('span', { 'class': 'tl', text: label }), el('span', { 'class': 'tv', text: value }), el('span', { 'class': 'tn', text: note })])); };
      tile('Target in your pool', pl.mass[t].toFixed(2) + ' mg', pct(pl.yield) + ' of the ' + sim.led.loaded[t].toFixed(1) + ' mg in the sample');
      tile('Purity', pl.protein > 1e-6 ? pct(pl.purity) : 'none', 'target as a share of all protein in the pool');
      tile('Pool volume', pl.vol.toFixed(1) + ' mL', 'tubes ' + pl.from + ' to ' + pl.to + ', ' + pl.conc.toFixed(2) + ' mg/mL target');
      if (sc.column.kind === 'sec') tile('Aggregates', pl.protein > 1e-6 ? pct(pl.mass[1] / pl.protein) : 'none', 'share of the protein in the pool');
      var sp = sim.suggestPool(), note = 'The colours in the chromatogram now show what each peak was made of.';
      if (sp) note = (sp.from !== pl.from || sp.to !== pl.to ? 'For comparison: tubes ' + sp.from + ' to ' + sp.to + ' hold ' + sp.mass[t].toFixed(2) + ' mg of target at ' + pct(sp.purity) + ' purity in ' + sp.vol.toFixed(1) + ' mL. '
        : 'Your pool is the tightest one that keeps at least 90% of the collected target. ') + note;
      $('poolNote').textContent = note;
      $('poolResult').hidden = false;
    } else $('poolResult').hidden = true;
    var next = $('evalNext'); next.textContent = '';
    next.appendChild(btn('Change the method and run again', function () { go('method'); }, { primary: bad + warn > 0 }));
    next.appendChild(btn(app.run === 'sec' ? 'Do the affinity run' : 'Do the size exclusion run', function () { newRun(app.run === 'sec' ? 'affinityPump' : 'sec'); }, { primary: bad + warn === 0 }));
  }

  /* ------------------------------------------------------------------ panel for each stage */

  function renderSteps() {
    var bs = $('steps').children, i, s, un = unlocked();
    for (i = 0; i < bs.length; i++) {
      s = bs[i].getAttribute('data-s');
      if (s === app.stage) bs[i].setAttribute('aria-current', 'step'); else bs[i].removeAttribute('aria-current');
      bs[i].disabled = !un[s];
      bs[i].className = (s === 'setup' && setupDone()) || (s === 'method' && app.saved) || (s === 'run' && app.sim && app.sim.st.methodEnded) ? 'done' : '';
    }
    var rs = $('runSeg').children;
    for (i = 0; i < rs.length; i++) rs[i].setAttribute('aria-pressed', rs[i].getAttribute('data-v') === app.run ? 'true' : 'false');
  }
  function unlocked() { var sd = setupDone(); return { explore: true, setup: true, method: sd, run: sd && !!app.saved, results: !!(app.sim && app.sim.st.methodEnded) }; }

  function renderPanel() {
    var box = $('panel'); box.textContent = '';
    ({ explore: panelExplore, setup: panelSetup, method: panelMethod, run: panelRun, results: panelResults })[app.stage](box);
  }
  function panelExplore(box) {
    var q = app.quiz, tr = app.tour;
    if (tr) {
      var stop = TOUR[tr.i], last = tr.i === TOUR.length - 1;
      box.appendChild(p('Stop ' + (tr.i + 1) + ' of ' + TOUR.length + ' on the way of the liquid', 'kicker'));
      box.appendChild(el('div', { 'class': 'bar-outer' }, [el('i', { style: 'width:' + Math.round((tr.i + 1) / TOUR.length * 100) + '%' })]));
      box.appendChild(el('h2', { text: lab.parts[stop.id] ? lab.parts[stop.id].name : '' }));
      box.appendChild(p(stop.lead));
      box.appendChild(p(info(stop.id), 'why'));
      box.appendChild(el('div', { 'class': 'row' }, [tr.i > 0 ? btn('Back', function () { tourGo(tr.i - 1); }) : null,
        btn(last ? 'Finish the tour' : 'Next', function () { tourGo(tr.i + 1); }, { primary: true, id: 'tourNext' }), link('Leave the tour', function () { tourGo(TOUR.length); })]));
      return;
    }
    if (q) {
      if (q.done) {
        box.appendChild(el('h2', { text: 'Quiz finished' }));
        box.appendChild(el('p', { 'class': 'score', text: q.right + ' of ' + q.order.length }));
        box.appendChild(p(q.right === q.order.length ? 'Every part found at the first tap.' : 'Found at the first tap. The others took a second look.'));
        box.appendChild(el('div', { 'class': 'row' }, [btn('Again, in a new order', startQuiz), btn('Go on to the set-up', function () { app.quiz = null; go('setup'); }, { primary: true })]));
      } else {
        box.appendChild(p('Question ' + (q.i + 1) + ' of ' + q.order.length, 'kicker'));
        box.appendChild(el('h2', { text: 'Tap ' + nameOf(q.order[q.i]) }));
        box.appendChild(p('The names are hidden. Turn and zoom the model until you find it.', 'muted'));
        box.appendChild(el('div', { 'class': 'row' }, [btn('Show me', function () { q.missed = true; q.show = q.order[q.i]; syncHints(); }, { quiet: true }), link('Stop the quiz', function () { app.quiz = null; syncStage(); renderPanel(); })]));
      }
      return;
    }
    box.appendChild(el('h2', { text: 'Find the parts' }));
    if (app.sel && lab.parts[app.sel]) {
      var pr = lab.parts[app.sel];
      box.appendChild(el('h3', { text: pr.name }));
      box.appendChild(p(info(app.sel)));
      box.appendChild(el('div', { 'class': 'row' }, [btn('Zoom to it', function () { setView(pr.view, 800); }, { quiet: true })]));
    } else box.appendChild(p('The instrument is shown ready for the run. Tap any part to see its name and what it does, or take the tour: it follows the liquid from the buffer bottle through the instrument to the fraction collector.'));
    box.appendChild(el('div', { 'class': 'row' }, [btn('Follow the liquid', function () { tourGo(0); }, { primary: !app.toured }), btn('Quiz me on the parts', startQuiz),
      btn('Go on to the set-up', function () { go('setup'); }, { primary: app.toured })]));
  }
  function panelSetup(box) {
    var n = app.tasks.length, i = app.task, t = app.tasks[i];
    if (!t) {
      box.appendChild(el('h2', { text: 'The instrument is ready' }));
      box.appendChild(p('Buffers, column, sample and fraction collector are in place. Next you tell the instrument what to do with them.'));
      box.appendChild(el('div', { 'class': 'row' }, [btn('Write the method', function () { go('method'); }, { primary: true }), link('Do the set-up again', function () { resetSetup(); })]));
      return;
    }
    box.appendChild(p('Step ' + (i + 1) + ' of ' + n, 'kicker'));
    box.appendChild(el('div', { 'class': 'bar-outer' }, [el('i', { style: 'width:' + Math.round(i / n * 100) + '%' })]));
    box.appendChild(el('h2', { text: t.title }));
    box.appendChild(p(t.text));
    if (app.held) box.appendChild(el('p', { 'class': 'held', text: 'In your hand: ' + nameOf(app.held) + '.' }));
    if (t.panel) t.panel(box);
    box.appendChild(p(t.why, 'why'));
    box.appendChild(el('div', { 'class': 'row' }, [
      btn('Show me where', function () { app.showHint = true; setView(t.view, 700); syncHints(); if (!t.hints().length) say('This step is done with the buttons in this panel.'); }, { quiet: true }),
      link('Set it all up for me', function () { app.rig = readyRig(app.run); app.held = null; afterRig(); setView('all', 900); })]));
    var det = el('details'), ul = el('ul', { 'class': 'checklist' });
    det.appendChild(el('summary', { text: 'All ' + n + ' steps' }));
    app.tasks.forEach(function (x, k) { ul.appendChild(el('li', { 'class': k < i ? 'ok' : k === i ? 'now' : null }, [el('span', { 'class': 'm', text: k < i ? '✓' : '' }), el('span', { text: x.title })])); });
    det.appendChild(ul); box.appendChild(det);
  }

  function field(key, label, unit, o) {
    o = o || {};
    var m = app.m, id = 'f_' + key, input = el('input', { type: 'text', inputmode: 'decimal', id: id, value: m[key], autocomplete: 'off', 'aria-describedby': id + '_e', placeholder: o.placeholder || null,
      'aria-invalid': app.mErr[key] ? 'true' : null, oninput: function () { m[key] = input.value; app.checked = null; } });
    return el('div', { 'class': 'field' }, [el('label', { 'for': id, text: label }), el('div', { 'class': 'unit' }, [input, unit ? el('span', { text: unit }) : null]), el('span', { 'class': 'err', id: id + '_e', text: app.mErr[key] || '' })]);
  }
  function check(key, label, onchange) {
    var m = app.m, input = el('input', { type: 'checkbox', id: 'f_' + key, onchange: function () { m[key] = input.checked; app.checked = null; if (onchange) onchange(); } });
    input.checked = !!m[key];
    return el('label', { 'class': 'check' }, [input, el('span', { text: label })]);
  }
  function phaseCard(n, title, what, kids, uni) {
    var c = el('div', { 'class': 'phase' }, [el('div', { 'class': 'ph' }, [el('span', { 'class': 'n', text: String(n) }), el('h3', { text: title })]), p(what, 'what')]);
    kids.forEach(function (k) { if (k) c.appendChild(k); });
    if (uni) c.appendChild(p(uni, 'uni'));
    return c;
  }
  function panelMethod(box) {
    var sc = F.SCENARIOS[app.run], col = sc.column, sec = col.kind === 'sec', m = app.m, n = 1;
    box.appendChild(el('h2', { text: 'Write the method' }));
    box.appendChild(p('A method is a list of phases that the instrument works through one after the other. Volumes are given in column volumes (CV): one CV is the volume of the packed column, so the numbers stay the same when the column is larger.'));
    var sheet = el('details', { 'class': 'sheet', open: true }), dl = el('dl', { 'class': 'facts' });
    sheet.appendChild(el('summary', { text: 'From the column instructions: ' + col.product }));
    var rows = sec ? [['Column volume', 'about 24 mL'], ['Flow', '0.75 mL/min recommended, 1.8 mL/min at most (water, room temperature)'], ['Pressure limits', '5.0 MPa for the column hardware, 3.0 MPa over the packed bed'],
      ['Equilibration', 'at least 2 CV of running buffer'], ['Sample volume', '25 to 500 µL'], ['Elution', 'everything has left the column after 1 CV']]
      : [['Column volume', '1 mL'], ['Flow', '1 mL/min recommended, 4 mL/min at most'], ['Pressure limit', '0.5 MPa for the column hardware'], ['Equilibration', 'at least 5 CV of binding buffer'],
        ['Wash after the sample', '5 to 10 CV of binding buffer, until the UV is flat'], ['Elution', '6 CV of elution buffer'], ['Capacity', 'about 10 mg of tagged protein']];
    rows.forEach(function (r) { dl.appendChild(el('dt', { text: r[0] })); dl.appendChild(el('dd', { text: r[1] })); });
    sheet.appendChild(dl);
    sheet.appendChild(p('On your bench: ' + (sec ? (app.rig.loop ? 'a ' + F.fmtVol(app.rig.loop) : 'no') + ' loop, filled with sample.' : '10 mL of lysate at the sample pump inlet.') + ' The rack holds 90 tubes.', 'small'));
    box.appendChild(sheet);

    var colSel = el('select', { id: 'f_column', onchange: function () { m.column = colSel.value; app.checked = null; } });
    colSel.appendChild(el('option', { value: '', text: 'Choose…' }));
    Object.keys(F.COLUMNS).forEach(function (k) { colSel.appendChild(el('option', { value: k, text: k + ' (' + F.COLUMNS[k] + ' mL)' })); });
    colSel.value = m.column;
    var settings = el('div', { 'class': 'fields' }, [
      el('div', { 'class': 'field' }, [el('label', { 'for': 'f_column', text: 'Column type' }), colSel, el('span', { 'class': 'err', text: app.mErr.column || '' })]),
      field('flow', 'Flow rate', 'mL/min'), field('alarmPre', 'Pre-column pressure alarm', 'MPa'), sec ? field('alarmDelta', 'Delta column pressure alarm', 'MPa') : null]);
    box.appendChild(phaseCard(n++, 'Method settings', 'What all later phases share: which column, how fast, and at what pressure the pumps must stop.', [settings],
      'In UNICORN: Method Settings is the first phase of every method and cannot be left out.'));
    box.appendChild(phaseCard(n++, 'Equilibration', 'Buffer runs through the column until the column is full of it.', [
      el('div', { 'class': 'fields' }, [field('equilCV', 'Volume', 'CV')]), check('zero', 'Set the UV to zero at the end of this phase (auto-zero)')]));
    var tech = el('select', { id: 'f_technique', onchange: function () { m.technique = tech.value; app.checked = null; renderPanel(); var f = $('f_technique'); if (f) f.focus(); } });
    [['', 'Choose…'], ['pump', 'Sample pump, straight onto the column'], ['loop', 'Sample loop']].forEach(function (o) { tech.appendChild(el('option', { value: o[0], text: o[1] })); });
    tech.value = m.technique;
    var sampleKids = [el('div', { 'class': 'fields' }, [el('div', { 'class': 'field' }, [el('label', { 'for': 'f_technique', text: 'Technique' }), tech, el('span', { 'class': 'err', text: app.mErr.technique || '' })])])];
    if (m.technique === 'pump') {
      sampleKids.push(check('untilEmpty', 'Load all of the sample: stop when the air sensor sees air', function () { renderPanel(); }));
      sampleKids.push(el('div', { 'class': 'fields' }, [m.untilEmpty ? null : field('sampleVol', 'Sample volume', 'mL'), field('sampleFlow', 'Sample flow', 'mL/min')]));
    } else if (m.technique === 'loop') sampleKids.push(el('div', { 'class': 'fields' }, [field('emptyLoop', 'Empty the loop with', 'mL of buffer')]));
    box.appendChild(phaseCard(n++, 'Sample application', 'The injection valve turns and the sample goes onto the column, either out of the loop or straight from the sample pump.', sampleKids,
      'In UNICORN: this is the Sample Application phase. With the sample pump it can apply a fixed volume, or all of the sample using an air sensor.'));
    if (!sec) box.appendChild(phaseCard(n++, 'Column wash', 'Binding buffer washes out everything that did not bind.', [el('div', { 'class': 'fields' }, [field('washCV', 'Volume', 'CV')])]));
    var elKids = [el('div', { 'class': 'fields' }, [sec ? null : field('pctB', 'Buffer B', '%'), field('elutionCV', 'Volume', 'CV')]),
      check('fractionate', 'Collect fractions during this phase', function () { renderPanel(); })];
    if (m.fractionate) elKids.push(el('div', { 'class': 'fields' }, [field('fracSize', 'Fraction size', 'mL')]));
    box.appendChild(phaseCard(n++, 'Elution', sec ? 'Buffer carries the sample through the column. The molecules separate by size on the way.' : 'The elution buffer takes the bound protein off the column.', elKids));

    box.appendChild(el('div', { 'class': 'row' }, [btn('Check my method', function () { checkNow(); }), btn('Save the method and go to the run', function () { saveMethod(); }, { primary: true })]));
    if (app.checked) {
      box.appendChild(el('h3', { text: app.checked.some(function (i) { return i.status !== 'ok'; }) ? 'What a careful colleague would say' : 'Nothing to object to' }));
      var ul = el('ul', { 'class': 'findings' }); findingList(app.checked, ul); box.appendChild(ul);
      box.appendChild(p('The check does not stop you. A method with problems can still run, and you will see what happens.', 'small'));
    }
    box.appendChild(p('In UNICORN you write methods in the Method Editor: create a new method, choose your system and a predefined method such as affinity chromatography (AC) or gel filtration (GF), then go through its phases. The Method Outline lists the phases, Phase Properties shows the settings of the one you select.', 'uni'));
  }
  function checkNow() {
    var r = readMethod(); app.mErr = r.errors;
    if (!r.ok) { app.checked = null; renderPanel(); say('Some fields are empty or not usable. They are marked in the form.'); focusFirstError(); return null; }
    app.checked = F.checkMethod(r.method, probe()); renderPanel();
    return r.method;
  }
  function focusFirstError() { var k = Object.keys(app.mErr)[0], f = k && $('f_' + k); if (f) { f.focus(); f.scrollIntoView({ block: 'center' }); } }
  function saveMethod() {
    var r = readMethod(); app.mErr = r.errors;
    if (!r.ok) { app.checked = null; renderPanel(); say('Some fields are empty or not usable. They are marked in the form.'); focusFirstError(); return; }
    app.saved = r.method; app.sim = null; app.pool = null; app.poolChecked = false; $('vState').textContent = ''; $('vState').removeAttribute('data-k');
    lab.setRig(app.rig); paintSetup();
    go('run');
  }

  function panelRun(box) {
    var sim = app.sim, method = app.saved;
    if (!method) { box.appendChild(p('Write a method first.')); return; }
    var rows = outline(method), ph = sim ? sim.progress() : null, cur = ph ? ph.i : (sim && sim.st.methodEnded ? 99 : -1);
    function outlineList() {
      var ol = el('ol', { 'class': 'outline' });
      rows.forEach(function (r, i) { ol.appendChild(el('li', { 'class': i === cur ? 'now' : i < cur ? 'past' : null }, [el('span', { text: r.label }), el('span', { text: r.vol === null ? 'all sample' : r.vol.toFixed(1) + ' mL' }), el('span', { text: r.min === null ? '' : fmtMin(r.min) })])); });
      return ol;
    }
    if (!sim) {
      var total = 0, tmin = 0; rows.forEach(function (r) { total += r.vol || 0; tmin += r.min || 0; });
      box.appendChild(el('h2', { text: 'Start the run' }));
      box.appendChild(p('Your method, phase by phase. It pumps ' + total.toFixed(1) + ' mL and takes about ' + fmtMin(tmin) + ' on the real instrument. Here you can speed it up.'));
      box.appendChild(outlineList());
      box.appendChild(el('dl', { 'class': 'facts' }, [el('dt', { text: 'Column' }), el('dd', { text: method.column }), el('dt', { text: 'Flow' }), el('dd', { text: method.flow + ' mL/min' }),
        el('dt', { text: 'Pressure alarm' }), el('dd', { text: (method.alarmPre ? method.alarmPre + ' MPa pre-column' : 'none before the column') + (F.SCENARIOS[app.run].column.deltaLimit !== null ? ', ' + (method.alarmDelta ? method.alarmDelta + ' MPa delta column' : 'none over the column') : '') })]));
      box.appendChild(el('div', { 'class': 'row' }, [btn('Start the run', startRun, { primary: true, id: 'startBtn' }), link('Back to the method', function () { go('method'); })]));
      box.appendChild(p('In UNICORN: in System Control you open the Method Navigator, select the method and press Run. A Start Protocol asks for the details of this run, and Start on its last page begins it.', 'uni'));
      return;
    }
    var st = sim.st, ended = st.methodEnded, alarm = st.alarm && !st.running && !ended;
    box.appendChild(el('h2', { text: ended ? 'The run has ended' : alarm ? 'Alarm' : st.hold ? 'On hold' : st.running ? 'Running' : 'Paused' }));
    if (alarm) {
      var a = st.alarm, ab = el('div', { 'class': 'alarmbox' });
      ab.appendChild(el('b', { text: a.kind === 'sample' ? 'Air sensor: no sample left at the sample pump inlet' : a.kind === 'air' ? 'A buffer bottle is empty' : (a.kind === 'pre' ? 'Pre-column pressure ' : 'Delta column pressure ') + a.value.toFixed(2) + ' MPa, limit ' + a.limit.toFixed(2) + ' MPa' }));
      ab.appendChild(p(a.kind === 'sample' ? 'The sample pump stopped before air reached the column. You can let the method go on with its next phase.' : a.kind === 'air' ? 'The pumps stopped before they drew air.' : 'The pumps stopped. The alarm did its job: this flow is too high for what is in the column. End the run and lower the flow in the method.'));
      var ar = el('div', { 'class': 'row' });
      if (a.kind === 'sample') ar.appendChild(btn('Go on with the next phase', function () { sim.skipPhase(); render(); }, { primary: true }));
      ar.appendChild(btn('End the run', function () { sim.endMethod(); onStop(); }, { primary: a.kind !== 'sample' }));
      ab.appendChild(ar); box.appendChild(ab);
    }
    if (!ended) {
      box.appendChild(el('div', { 'class': 'bar-outer' }, [el('i', { id: 'phBar', style: 'width:0%' })]));
      box.appendChild(el('p', { 'class': 'kicker', id: 'phText', text: '' }));
    }
    if (ended) {
      box.appendChild(el('div', { 'class': 'row' }, [btn('See how it went', function () { go('results'); }, { primary: true })]));
    } else if (!alarm) {
      var ctl = el('div', { 'class': 'row' });
      if (app.confirmEnd) {
        ctl.appendChild(p('End the run now? An ended run cannot be continued.'));
        ctl.appendChild(btn('End the run', function () { app.confirmEnd = false; sim.endMethod(); onStop(); }, { primary: true }));
        ctl.appendChild(btn('Keep it running', function () { app.confirmEnd = false; renderPanel(); }));
      } else {
        if (st.running && !st.hold) { ctl.appendChild(btn('Hold', function () { sim.setHold(true); render(); })); ctl.appendChild(btn('Pause', function () { sim.pause(); syncRun(); render(); })); }
        else ctl.appendChild(btn('Continue', function () { if (st.hold) sim.setHold(false); if (!st.running) sim.start(); render(); }, { primary: true }));
        ctl.appendChild(btn('End', function () { app.confirmEnd = true; renderPanel(); }, { quiet: true }));
      }
      box.appendChild(ctl);
      var sp = el('div', { 'class': 'seg small', role: 'group', 'aria-label': 'Simulation speed' });
      SPEEDS.forEach(function (s) { sp.appendChild(el('button', { type: 'button', text: s === 1 ? 'Real time' : s + '×', 'aria-pressed': app.speed === s ? 'true' : 'false', onclick: function () { app.speed = s; renderPanel(); } })); });
      box.appendChild(el('div', { 'class': 'row' }, [el('span', { 'class': 'small', text: 'Speed' }), sp]));
      box.appendChild(p(st.hold ? 'Hold: the pumps keep the present flow and the valves stay where they are. The method waits.' : !st.running ? 'Pause: all pumps are stopped. The method waits.' : 'Hold keeps the flow and the valve positions and stops the method clock. Pause stops all pumps. End stops the run for good.', 'small'));
    }
    box.appendChild(outlineList());
    var rd = el('div', { 'class': 'readouts' });
    [['rUv', 'UV'], ['rCond', 'Conductivity'], ['rP', sim.sc.column.deltaLimit !== null ? 'Delta column' : 'Pre-column'], ['rFlow', 'Flow'], sim.sc.usesB ? ['rB', 'Buffer B'] : null, ['rVol', 'Volume'], ['rTime', 'Time']].forEach(function (r) {
      if (r) rd.appendChild(el('div', null, [el('span', { text: r[1] }), el('b', { id: r[0], text: '' })]));
    });
    box.appendChild(rd); textCache = {};
    var look = ph ? ({ equil: ['columnS', 'Watch the column'], sample: [method.sample.technique === 'pump' ? 'samplePump' : 'inj', method.sample.technique === 'pump' ? 'Watch the sample pump' : 'Watch the injection valve'], wash: ['columnS', 'Watch the column'], elution: ['collector', 'Watch the fraction collector'] })[ph.key] : null;
    if (look && !ended) box.appendChild(el('div', { 'class': 'row' }, [btn(look[1], function () { setView(look[0], 800); }, { quiet: true }), btn('Whole bench', function () { setView('all', 800); }, { quiet: true })]));
    tickRun();
  }
  function panelResults(box) {
    box.appendChild(el('h2', { text: 'Results' }));
    box.appendChild(p('The findings and the pooling are below the chromatogram. The model still shows the instrument as the run left it: look at the tubes in the fraction collector.'));
    box.appendChild(el('div', { 'class': 'row' }, [btn('Show the fraction collector', function () { setView('collector', 800); }, { quiet: true }), btn('Whole bench', function () { setView('all', 800); }, { quiet: true })]));
  }

  /* ------------------------------------------------------------------ moving between stages and runs */

  function legend() {
    var lg = $('liqLegend'), sc = F.SCENARIOS[app.run], Q = L3.LIQ, items = [];
    if (app.stage === 'setup') items = [['Air', Q.air], ['Water', Q.water], ['Buffer', Q.buffer], ['20% ethanol', [183, 193, 199]]];
    else items = [['Water', Q.water], ['Buffer', Q.buffer]];
    if (sc.usesB) items.push(['Elution buffer', Q.b]);
    if (app.stage !== 'setup' || app.run === 'sec') sc.species.forEach(function (s) { if (s.color && !(sc.usesB && s.color === 3)) items.push([s.name, Q[s.color]]); });
    lg.textContent = '';
    items.forEach(function (it) { lg.appendChild(el('li', null, [el('i', { style: 'background:rgb(' + it[1].join(',') + ')' }), it[0]])); });
    lg.hidden = false;
  }
  function pickList() {
    var sel = $('pickSel'), ids = [], k;
    for (k in lab.parts) if (!lab.parts[k].hidden && !lab.parts[k].noPick && (app.stage === 'setup' || !lab.parts[k].sub)) ids.push([k, lab.parts[k].name]);
    if (app.stage === 'setup') { ['Syr', 'LoopF', 'LoopE'].forEach(function (q) { ids.push(['port:inj:' + q, 'Injection valve, port ' + q]); }); ids.push(['col:top', 'Column inlet (top)']); ids.push(['col:bottom', 'Column outlet (bottom)']); }
    ids.sort(function (a, b) { return a[1].localeCompare(b[1]); });
    sel.textContent = '';
    ids.forEach(function (x) { sel.appendChild(el('option', { value: x[0], text: x[1] })); });
  }
  function syncStage() {
    document.body.setAttribute('data-stage', app.stage);
    var s = app.stage, quiz = s === 'explore' && app.quiz && !app.quiz.done;
    lab.accept = s === 'setup' ? function (id) { return !(lab.parts[id] && lab.parts[id].noPick); } : function (id) { return !!lab.parts[id] && !lab.parts[id].sub && !lab.parts[id].hidden; };
    var t = s === 'setup' ? app.tasks[app.task] : null;
    lab.labels({ parts: app.names && !quiz, ports: quiz ? 'none' : 'auto', extra: t ? t.labels : [] });
    $('namesBtn').setAttribute('aria-pressed', app.names && !quiz ? 'true' : 'false'); $('namesBtn').disabled = !!quiz;
    $('chartCard').hidden = !(s === 'run' && app.sim) && s !== 'results';
    $('evalCard').hidden = s !== 'results'; $('logCard').hidden = !((s === 'run' && app.sim) || s === 'results');
    $('pickRow').hidden = s !== 'explore' && s !== 'setup';
    $('vState').hidden = !((s === 'run' || s === 'results') && app.sim);
    legend(); pickList(); syncHints();
  }
  function render() { renderSteps(); syncStage(); renderPanel(); if (app.stage === 'results') { renderEval(true); } dirtyChart = true; }
  function showRig() {
    /* explore shows the finished instrument; later stages show the student's own set-up, or the run */
    if (app.stage === 'explore') { var r = readyRig(app.run); lab.setRig(r); var keep = app.rig; app.rig = r; paintSetup(); app.rig = keep; }
    else if ((app.stage === 'run' || app.stage === 'results') && app.sim) { lab.setRig(app.rig); paintSetup(); lastTubes = -1; lastArm = -2; syncRun(); }
    else { lab.setRig(app.rig); paintSetup(); }
  }
  function go(stage) {
    if (!unlocked()[stage]) return;
    if (app.sim && app.sim.st.running && stage !== 'run') app.sim.pause();
    if (stage === 'explore') app.names = true; else if (app.stage === 'explore') app.names = false;
    app.stage = stage; app.held = null; app.busy = null; lab.purgeAt(null); app.sel = null; lab.select(null); toast('');
    if (stage !== 'explore') app.quiz = null;
    app.tour = null;
    app.task = currentTask();
    showRig(); render();
    var t = stage === 'setup' ? app.tasks[app.task] : null;
    setView(t ? t.view : stage === 'results' ? 'collector' : 'all', 800);
    if (stage === 'results') { if ($('fracDetails').open) renderTable(); }
    toStage();
  }
  function resetSetup() { app.rig = freshRig(app.run); app.saved = null; app.sim = null; app.held = null; app.task = currentTask(); go('setup'); }
  function newRun(run, stage) {
    app.run = run; lab.setScenario(run);
    lab.syringeColor(sampleRGB0(run));
    app.rig = freshRig(run); app.tasks = buildTasks(run); app.task = currentTask(); app.m = freshMethod(); app.mErr = {}; app.checked = null; app.saved = null; app.sim = null;
    app.pool = null; app.poolChecked = false; app.quiz = null; app.tour = null; app.sel = null; app.held = null; $('chartLegend').removeAttribute('data-for'); $('vState').textContent = ''; $('vState').removeAttribute('data-k');
    app.stage = stage || 'explore'; showRig(); render(); setView('all', 0); if (lastT) toStage0();
  }
  function toStage0() { if (window.scrollY > 0 && narrow()) window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); }
  function sampleRGB0(run) { var s = new F.Sim(run, 7); return lab.liquid(s.sampleComp, s.sc.species, SP0); }

  /* ------------------------------------------------------------------ wiring and start-up */

  function stubLab() {
    var f = function () {}, o = { ok: false, parts: {}, ports: {}, tubes: { ow: { rgb: [0, 0, 0] }, of: { rgb: [0, 0, 0] }, w1: { rgb: [0, 0, 0] }, w2: { rgb: [0, 0, 0] } }, NT: 90, LIQ: L3.LIQ };
    ['view', 'zoom', 'hint', 'hold', 'select', 'setScenario', 'setRig', 'purgeAt', 'paint', 'setValve', 'setLevel', 'setVial', 'setTubeFill', 'setArm', 'wasteLevel', 'syringeColor', 'paintColumn', 'labels', 'rename', 'resize', 'invalidate', 'setFlowing', 'dripColor'].forEach(function (k) { o[k] = f; });
    o.frame = function () { return false; }; o.liquid = function () { return [128, 196, 203]; };
    return o;
  }
  function bind() {
    $('steps').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !b.disabled) go(b.getAttribute('data-s')); });
    $('runSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var v = b.getAttribute('data-v'); if (v === app.run) return;
      var started = app.rig && (currentTask() > 0 || app.saved);
      if (started && b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); say('Switching the run starts the set-up again. Press once more to switch.'); setTimeout(function () { b.removeAttribute('data-sure'); }, 6000); return; }
      b.removeAttribute('data-sure'); newRun(v);
    });
    var vs = $('viewSel');
    vs.appendChild(el('option', { value: '', text: 'View…' }));
    VIEW_NAMES.forEach(function (v) { vs.appendChild(el('option', { value: v[0], text: v[1] })); });
    vs.addEventListener('change', function () { if (vs.value) lab.view(vs.value, 800); });
    $('namesBtn').addEventListener('click', function () { app.names = !app.names; syncStage(); });
    $('zoomIn').addEventListener('click', function () { lab.zoom(0.8); }); $('zoomOut').addEventListener('click', function () { lab.zoom(1.25); });
    $('pickGo').addEventListener('click', function () { var id = $('pickSel').value; if (id) onPick(id); });
    $('toast').addEventListener('click', function () { toast(''); }); $('toast3d').addEventListener('click', function () { toast(''); });
    $('gl').addEventListener('pointerdown', function () { $('vHint').hidden = true; }, { once: true });
    $('viewSeg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !b.disabled) { app.chartView = b.getAttribute('data-v'); syncChartView(); dirtyChart = true; } });
    $('poolCheck').addEventListener('click', function () {
      var a = Number($('poolFrom').value), b = Number($('poolTo').value);
      app.pool = { from: Math.min(a, b), to: Math.max(a, b) }; app.poolChecked = true; renderEval(true); dirtyChart = true; if ($('fracDetails').open) renderTable();
    });
    $('fracDetails').addEventListener('toggle', function () { if ($('fracDetails').open && app.sim) renderTable(); });
    function hoverAt(e) { var r = cv.getBoundingClientRect(), x = e.clientX - r.left; app.hover = lay && x >= lay.left && x <= lay.left + lay.pw ? x : null; dirtyChart = true; }
    cv.addEventListener('pointermove', hoverAt); cv.addEventListener('pointerdown', hoverAt);
    cv.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { app.hover = null; dirtyChart = true; } });
    cv.addEventListener('keydown', function (e) {
      if (!lay || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Escape')) return;
      e.preventDefault();
      if (e.key === 'Escape') app.hover = null; else app.hover = Math.max(lay.left, Math.min(lay.left + lay.pw, (app.hover === null ? lay.left + lay.pw / 2 : app.hover) + (e.key === 'ArrowLeft' ? -8 : 8)));
      dirtyChart = true;
    });
    window.addEventListener('resize', function () { dirtyChart = true; lab.invalidate(); });
  }
  var lastT = 0, lastLog = 0;
  function frame(now) {
    var dt = Math.min(0.1, (now - lastT) / 1000), sim = app.sim; lastT = now;
    if (app.busy) {
      var u = Math.min(1, (now - app.busy.t0) / app.busy.ms);
      if (app.busy.step) app.busy.step(u);
      lab.invalidate();
      if (u >= 1) { var b = app.busy; app.busy = null; b.end(); }
    }
    if (app.stage === 'run' && sim && sim.st.running) {
      sim.advance(dt * app.speed, 4000);
      syncRun(); tickRun(); dirtyChart = true;
      if (!sim.st.running) onStop();
    }
    if (sim && (app.stage === 'run' || app.stage === 'results')) {
      if (dirtyChart && !$('chartCard').hidden) { drawChart(); dirtyChart = false; }
      if (now - lastLog > 300) { lastLog = now; renderLog(); if ($('fracDetails').open && sim.tubes.length !== tableRows) { tableRows = sim.tubes.length; renderTable(); } }
    }
    lab.resize(); lab.frame(now, dt);
    requestAnimationFrame(frame);
  }
  var tableRows = -1;

  /* A republish of the page reloads it for everyone who has it open: keep the student's place. */
  function snapshot() {
    return { v: 1, run: app.run, stage: app.stage, rig: app.rig, m: app.m, saved: app.saved, speed: app.speed, names: app.names,
      sim: app.sim ? { vol: app.sim.st.vol, ended: app.sim.st.methodEnded, early: !!app.sim.endedEarly } : null, pool: app.pool, poolChecked: app.poolChecked };
  }
  function start(saved) {
    var real = new L3.Lab($('gl'), $('labels3d'));
    lab = real.ok ? real : stubLab();
    if (!real.ok) { $('vFail').hidden = false; $('vHint').hidden = true; }
    lab.onPick = onPick;
    F.SOURCES.forEach(function (s) { $('srcList').appendChild(el('li', null, [el('a', { href: s.url, target: '_blank', rel: 'noopener', text: s.title })])); });
    bind();
    var ok = false;
    if (saved && saved.v === 1 && F.SCENARIOS[saved.run] && saved.rig && saved.m) {
      try {
        newRun(saved.run, 'explore');
        app.rig = saved.rig; app.m = saved.m; app.saved = saved.saved || null; app.names = saved.names !== false;
        app.speed = SPEEDS.indexOf(saved.speed) >= 0 ? saved.speed : 120; app.task = currentTask();
        if (saved.sim && app.saved && setupDone()) {
          app.sim = probe(); app.sim.startMethod(app.saved);
          app.sim.pump(saved.sim.vol);
          if (saved.sim.early && !app.sim.st.methodEnded) app.sim.endMethod(); else if (app.sim.st.running) app.sim.pause();
          app.pool = saved.pool || null; app.poolChecked = !!saved.poolChecked;
        }
        var want = STAGES.indexOf(saved.stage) >= 0 ? saved.stage : 'explore';
        if (!unlocked()[want]) want = 'setup';
        go(want); setView('all', 0); ok = true;
      } catch (e) { ok = false; }
    }
    if (!ok) newRun('affinityPump');
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { dirtyChart = true; lab.invalidate(); });
    requestAnimationFrame(function (t) { lastT = t; frame(t); });
  }

  window.VLab = { app: app, go: go, newRun: newRun, lab: function () { return lab; }, pick: function (id) { onPick(id); }, readyRig: readyRig, afterRig: afterRig, view: function (n, ms) { setView(n, ms); },
    sync: function () { syncRun(); tickRun(); dirtyChart = true; render(); } };   // for the console and the tests
  var hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(snapshot);
  function begin() { if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {}); }
  /* three.js normally comes with the page. If that copy did not load, try a second source before giving up on the 3D view. */
  if (window.THREE) begin();
  else {
    var sc2 = document.createElement('script');
    sc2.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'; sc2.onload = begin; sc2.onerror = begin;
    document.head.appendChild(sc2);
  }
})();
