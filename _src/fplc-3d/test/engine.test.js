/* Checks on the simulation engine. Run with: node test/engine.test.js */
const F = require('../src/engine.js');
let failed = 0, passed = 0;
function ok(cond, name, detail) { if (cond) passed++; else { failed++; console.log('FAIL  ' + name + (detail ? '  -> ' + detail : '')); } }
function near(x, target, tol, name) { ok(Math.abs(x - target) <= tol, name, x + ' vs ' + target + ' ± ' + tol); }
function apex(sim, s, from) { const D = sim.data, a = D.sp[s]; let mx = 0, im = 0; for (let i = 0; i < a.length; i++) if (D.vol[i] >= from && a[i] > mx) { mx = a[i]; im = i; } return { v: D.vol[im], h: mx }; }
function sum(a) { let t = 0; for (const x of a) t += x; return t; }

/* 1. a chain of cells conserves mass */
{
  const c = new F.Chain(10, 2, 1), out = new Float64Array(1); let got = 0;
  c.fill([1]);
  for (let i = 0; i < 2000; i++) { c.push(0.005, [0], out); got += out[0] * 0.005; }
  near(got + c.mass(0), 2, 1e-9, 'chain conserves mass');
  near(c.mass(0) / 2, 0, 1e-3, 'loop empty after five loop volumes');
  const d = new F.Chain(10, 2, 1); d.fill([1]);
  for (let i = 0; i < 400; i++) d.push(0.005, [0], out);
  near(d.mass(0) / 2, 0.125, 0.01, 'one loop volume leaves about an eighth of the sample behind');
}

/* 2. affinity: a careful run */
{
  const sim = F.runExample('affinity'), led = sim.led, t = sim.targetIndex(), m0 = sim.marks[0];
  ok(m0 && m0.equilibrated && m0.zeroed, 'affinity: equilibrated and zeroed at injection');
  near(led.loaded[t], 3, 1e-9, 'affinity: 3 mg target loaded');
  near(led.waste[t] + led.frac[t] + sim.targetInColumn() + sim.loopMass(t), 3, 0.01, 'affinity: target mass balance');
  near(led.waste[1] + led.frac[1] + sim.col.mobile(F.SP0 + 1) + sim.loopMass(1), 16, 0.05, 'affinity: host protein mass balance');
  ok(led.flowThrough / led.entered[t] < 0.03, 'affinity: at least 97% of the target binds at 1 mL/min');
  ok(led.frac[t] > 2.85, 'affinity: target recovered in fractions', led.frac[t]);
  const ft = apex(sim, 1, m0.vol), el = apex(sim, 0, sim.flags.elutionStart);
  ok(ft.h > 1200 && ft.h < 1700, 'affinity: flow-through peak height', ft.h);
  ok(el.v - sim.flags.elutionStart > 0.8 && el.v - sim.flags.elutionStart < 2.5, 'affinity: elution peak 0.8-2.5 mL after the switch to B', el.v - sim.flags.elutionStart);
  ok(Math.max(...sim.data.pPre) <= 0.5, 'affinity: pressure stays within the column limit');
  ok(sim.report().every(i => i.status === 'ok'), 'affinity: report is all ok', JSON.stringify(sim.report().filter(i => i.status !== 'ok')));
  const sp = sim.suggestPool();
  ok(sp && sp.vol <= 3 && sp.yield > 0.85 && sp.purity > 0.99, 'affinity: suggested pool is compact and pure', JSON.stringify(sp && { f: sp.from, t: sp.to, v: sp.vol, y: sp.yield, p: sp.purity }));
  near(sim.st.cond, 23, 0.6, 'affinity: conductivity ends near the elution buffer level');
}

/* 3. affinity: mistakes have consequences */
function aff(o) {
  const sim = new F.Sim('affinity');
  if (o.alarm !== false) sim.setAlarm('pre', 0.5);
  sim.setColv('column'); sim.setFlow(1); sim.start();
  if (!o.noEquil) { sim.pump(6); sim.setInletA('buffer'); sim.pump(9); sim.autoZero(); }
  sim.fillLoop(); if (o.bypass) sim.setColv('bypass');
  sim.setFlow(o.loadFlow || 1); sim.start(); sim.setInj('inject'); sim.pump(o.flush || 6); sim.setInj('load');
  sim.setFlow(1); sim.start(); sim.pump(o.wash === undefined ? 5 : o.wash);
  if (!o.toWaste) sim.setOut('frac');
  sim.setPctB(100); sim.pump(8); sim.pause();
  return sim;
}
function has(sim, status, re) { return sim.report().some(i => i.status === status && re.test(i.title)); }
{
  let s = aff({ loadFlow: 4, alarm: false });
  ok(s.flags.hardware && has(s, 'bad', /hardware limit/), 'affinity: 4 mL/min loading without an alarm exceeds the hardware limit');
  ok(has(s, 'bad', /No fitting pressure alarm/), 'affinity: missing alarm is reported');
  ok(s.led.flowThrough / s.led.entered[0] > 0.2 && has(s, 'warn', /of the target bound/), 'affinity: fast loading loses target');
  s = new F.Sim('affinity'); s.setAlarm('pre', 0.5); s.setColv('column'); s.setFlow(1); s.start(); s.pump(6); s.setInletA('buffer'); s.pump(9);
  s.fillLoop(); s.setFlow(4); s.setInj('inject'); s.pump(3);
  ok(!s.st.running && s.st.alarm && s.st.alarm.kind === 'pre' && !s.flags.hardware, 'affinity: alarm stops the pump when lysate is loaded at 4 mL/min');
  s = aff({ bypass: true });
  ok(has(s, 'bad', /bypassed the column/) && s.led.frac[0] < 0.01, 'affinity: injecting in By-pass loses the sample');
  s = aff({ toWaste: true });
  ok(has(s, 'bad', /went to waste/) && s.suggestPool() === null, 'affinity: eluting to waste is reported');
  s = aff({ wash: 0, flush: 2.5 });
  ok(has(s, 'warn', /before the wash was complete/) && s.led.frac[1] > 1, 'affinity: eluting without a wash contaminates the eluate');
  s = aff({ flush: 2 });
  ok(has(s, 'warn', /still in the loop/), 'affinity: flushing one loop volume leaves sample behind');
  s = aff({ noEquil: true, alarm: true });
  ok(has(s, 'bad', /storage solution/) && has(s, 'warn', /met the storage ethanol/), 'affinity: skipping wash and equilibration is reported');
  s = new F.Sim('affinity'); ok(s.fillLoop().ok === true && s.loopMass(0) > 2.9, 'affinity: loop fills in Load');
  s = new F.Sim('affinity'); s.setInj('inject'); ok(s.fillLoop().ok === false, 'affinity: loop cannot be filled in Inject');
  s = new F.Sim('affinity'); ok(s.start().ok && s.setFlow(0).ok && !s.st.running, 'zero flow stops the pump');
}

/* 4. size exclusion: a careful run */
{
  const sim = F.runExample('sec'), m0 = sim.marks[0], led = sim.led;
  ok(m0.equilibrated && m0.zeroed, 'sec: equilibrated and zeroed at injection');
  const tg = apex(sim, 0, m0.vol), ag = apex(sim, 1, m0.vol), co = apex(sim, 2, m0.vol), sm = apex(sim, 3, m0.vol);
  near(ag.v - m0.vol, 8.4, 0.2, 'sec: aggregates near the void volume');
  near(tg.v - m0.vol, 12.6, 0.2, 'sec: target elution volume');
  near(co.v - m0.vol, 14.3, 0.2, 'sec: smaller protein elution volume');
  near(sm.v - m0.vol, 21.6, 0.3, 'sec: small molecules near the total volume');
  for (let s = 0; s < 4; s++) near(led.frac[s] + led.waste[s], led.loaded[s], 0.01 * led.loaded[s] + 1e-3, 'sec: species ' + s + ' fully eluted and accounted for');
  ok(Math.max(...sim.data.pDel) <= 3.0 + 1e-9 && sim.flags.trips.length === 0, 'sec: washing out ethanol at 0.75 mL/min stays under the bed limit');
  ok(sim.report().every(i => i.status === 'ok'), 'sec: report is all ok', JSON.stringify(sim.report().filter(i => i.status !== 'ok')));
  const sp = sim.suggestPool();
  ok(sp && sp.purity > 0.97 && sp.yield > 0.9 && sp.vol <= 2, 'sec: suggested pool is the target peak', JSON.stringify(sp && { f: sp.from, t: sp.to, v: sp.vol, y: sp.yield, p: sp.purity }));
}

/* 5. size exclusion: mistakes */
function sec(loop, flow) {
  const sim = new F.Sim('sec'); sim.setAlarm('pre', 5); sim.setAlarm('delta', 3);
  sim.setColv('column'); sim.setFlow(0.75); sim.start(); sim.pump(48); sim.setInletA('buffer'); sim.pump(48); sim.autoZero();
  sim.setLoop(loop); sim.fillLoop(); sim.setFlow(flow); sim.setOut('frac'); sim.setInj('inject'); sim.pump(25); sim.pause();
  return sim;
}
function width(sim, s, from) { const D = sim.data, a = D.sp[s]; let mx = 0, im = 0; for (let i = 0; i < a.length; i++) if (D.vol[i] >= from && a[i] > mx) { mx = a[i]; im = i; } let l = im, r = im; while (l > 0 && a[l] > mx / 2) l--; while (r < a.length - 1 && a[r] > mx / 2) r++; return D.vol[r] - D.vol[l]; }
{
  const a = sec(0.5, 0.75), b = sec(2, 0.75), c = sec(0.5, 1.5), d = sec(0.1, 0.75);
  ok(width(b, 0, b.marks[0].vol) > 2.5 * width(a, 0, a.marks[0].vol), 'sec: a 2 mL sample gives much broader peaks');
  ok(has(b, 'warn', /Sample volume too large/), 'sec: oversized sample is reported');
  ok(b.suggestPool().purity < a.suggestPool().purity - 0.01 || b.suggestPool().yield < 0.9, 'sec: a 2 mL sample costs purity or yield');
  ok(width(c, 0, c.marks[0].vol) > width(a, 0, a.marks[0].vol), 'sec: faster flow broadens the peak');
  ok(width(d, 0, d.marks[0].vol) < width(a, 0, a.marks[0].vol), 'sec: a smaller sample sharpens the peak');
  let s = new F.Sim('sec'); s.setAlarm('pre', 5); s.setAlarm('delta', 3); s.setColv('column'); s.setFlow(1.0); s.start(); s.pump(5);
  ok(!s.st.running && s.st.alarm.kind === 'delta' && !s.flags.bed, 'sec: 1.0 mL/min into 20% ethanol trips the delta column alarm');
  s = new F.Sim('sec'); s.setColv('column'); s.setFlow(1.0); s.start(); s.pump(5);
  ok(s.flags.bed && has(s, 'bad', /bed compressed/), 'sec: without an alarm the bed is compressed');
  s = new F.Sim('sec'); s.setAlarm('pre', 5); s.setAlarm('delta', 3); s.setColv('column'); s.setFlow(0.9); s.start(); s.pump(5);
  ok(s.st.running, 'sec: 0.9 mL/min into 20% ethanol is allowed');
  s = new F.Sim('sec'); ok(s.setLoop(2).ok && s.fillLoop().ok && s.setLoop(0.5).ok === false, 'sec: loop cannot be swapped while it holds sample');
}

/* 6. a run rebuilt from its action list is identical */
for (const id of ['affinity', 'sec']) {
  const a = F.runExample(id), b = F.replay(id, a.actions, 11);
  let d = 0; for (let i = 0; i < a.data.uv.length; i++) d = Math.max(d, Math.abs(a.data.uv[i] - b.data.uv[i]));
  ok(a.st.n === b.st.n && a.data.uv.length === b.data.uv.length && d === 0, id + ': replay reproduces the run exactly', 'diff ' + d);
}
/* 7. advancing in small or large time slices gives the same result */
{
  const mk = () => { const s = new F.Sim('affinity'); s.setAlarm('pre', 0.5); s.setColv('column'); s.start(); return s; };
  const a = mk(), b = mk();
  a.advance(300); for (let i = 0; i < 3000; i++) b.advance(0.1);
  near(a.st.vol, b.st.vol, 0.006, 'advance: same volume in one slice or many');
  near(a.col.outlet(F.ETH), b.col.outlet(F.ETH), 1e-6, 'advance: same column state in one slice or many');
}
console.log(failed ? `\n${failed} failed, ${passed} passed` : `all ${passed} checks passed`);
process.exit(failed ? 1 : 0);
