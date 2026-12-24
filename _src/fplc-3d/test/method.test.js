/* Checks for what the 3D trainer adds to the model: sample pump, methods, hold, rack. Run: node test/method.test.js */
const F = require('../src/engine.js');
let n = 0, bad = 0;
function ok(cond, name, extra) { n++; if (!cond) { bad++; console.log('FAIL ' + name + (extra !== undefined ? '  -> ' + extra : '')); } }
function near(a, b, tol, name) { ok(Math.abs(a - b) <= tol, name, a + ' vs ' + b); }
function mk(id, setup, opts) { const s = new F.Sim(id, 7, Object.assign({ prepared: true, rack: 90 }, opts || {})); if (setup) setup(s); return s; }
function go(s, m, chunk) { s.startMethod(m); let g = 0; while (s.st.running && g++ < 100000) s.advance(chunk || 60, 100000); return s; }
function has(items, status, re) { return items.some(i => i.status === status && re.test(i.title)); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
const AFF = { column: 'StrepTrap XT 1 mL', cv: 1, flow: 1, alarmPre: 0.5, alarmDelta: null, equil: { cv: 5, zero: true },
  sample: { technique: 'pump', volume: 10, flow: 1, untilEmpty: false, emptyLoop: 0 }, wash: { cv: 6 }, elution: { pctB: 100, cv: 6, fractionate: true, fracSize: 0.5 } };
const SEC = { column: 'Superdex 200 Increase 10/300 GL', cv: 24, flow: 0.75, alarmPre: 5, alarmDelta: 3, equil: { cv: 2, zero: true },
  sample: { technique: 'loop', volume: 0, flow: 0, emptyLoop: 1.5 }, wash: null, elution: { pctB: 0, cv: 1.2, fractionate: true, fracSize: 0.5 } };
const place = s => s.placeSample(), fill = s => s.fillLoop();
let s, r, m, t;

/* 1. a careful affinity method with the sample pump */
s = go(mk('affinityPump', place), AFF); r = s.report(); t = s.targetIndex();
ok(s.st.methodEnded && !s.st.alarm, 'affinity method runs to its end');
near(s.st.vol, 27, 0.02, 'affinity method pumps 5 + 10 + 6 + 6 mL');
ok(s.phaseMarks.map(p => p.key).join() === 'equil,sample,wash,elution', 'four phases in order');
ok(r.every(i => i.status !== 'bad' && i.status !== 'warn'), 'careful affinity method: no warning', r.filter(i => i.status !== 'ok').map(i => i.title).join(' | '));
ok(F.checkMethod(AFF, mk('affinityPump', place)).every(i => i.status === 'ok'), 'careful affinity method passes the pre-flight check');
ok(s.led.frac[t] / s.led.loaded[t] > 0.93, 'more than 93% of the target ends in fraction tubes', s.led.frac[t] / s.led.loaded[t]);
near(s.sampleLine.mass(F.SP0 + t) / s.led.loaded[t], 0.03, 0.005, '3% of the sample stays in the 0.3 mL sample tubing');
ok(has(r, 'info', /still in the sample pump tubing/), 'the tubing remainder is reported');
ok(s.tubes.length === 12, '6 mL elution in 0.5 mL fractions gives 12 tubes', s.tubes.length);
{ /* mass balance for every species */
  for (let k = 0; k < s.nSp; k++) {
    const inside = s.col.inColumn ? s.col.inColumn(k) : 0;
    const total = s.led.frac[k] + s.led.waste[k] + s.sampleLine.mass(F.SP0 + k) + s.vessel * s.sc.species[k].feed;
    ok(total <= s.led.loaded[k] * 1.0001, 'no mass created, species ' + k, total + ' of ' + s.led.loaded[k]);
    ok(total >= s.led.loaded[k] * 0.93, 'at most 7% of species ' + k + ' still inside the system', total / s.led.loaded[k]);
  }
}
/* the same result whatever the frame length */
{ const a = go(mk('affinityPump', place), AFF, 0.7), b = go(mk('affinityPump', place), AFF, 53);
  ok(a.st.n === b.st.n && Math.abs(a.led.frac[0] - b.led.frac[0]) < 1e-12, 'method result does not depend on frame length'); }

/* 2. "inject all sample" with the air sensor */
m = clone(AFF); m.sample.untilEmpty = true; m.sample.volume = 0;
s = go(mk('affinityPump', place), m);
ok(s.st.methodEnded && !s.st.alarm && s.vessel < 0.005, 'until-empty sample application empties the tube and goes on');
near(s.st.vol, 27, 0.02, 'until-empty run has the same total volume');

/* 3. mistakes in the affinity method */
m = clone(AFF); m.sample.volume = 15; s = go(mk('affinityPump', place), m);
ok(s.st.alarm && s.st.alarm.kind === 'sample' && !s.st.methodEnded, 'asking for 15 mL from a 10 mL tube stops on the air sensor');
ok(has(F.checkMethod(m, s), 'bad', /more sample than the tube holds/), 'pre-flight names the too large sample volume');
s.skipPhase(); { let g = 0; while (s.st.running && g++ < 1000) s.advance(60, 100000); }
ok(s.st.methodEnded && has(s.report(), 'warn', /ran empty/), 'after the alarm the method can go on with the next phase');

m = clone(AFF); m.elution.fractionate = false; s = go(mk('affinityPump', place), m); r = s.report();
ok(has(r, 'bad', /of the eluted target went to waste/) && s.tubes.length === 0, 'fractionation off: the eluate goes to waste');
ok(r.find(i => /went to waste/.test(i.title)).text.indexOf('Elution phase') > 0, 'the advice names the method phase');

m = clone(AFF); m.equil.cv = 1; m.equil.zero = false; s = go(mk('affinityPump', place), m); r = s.report();
ok(has(r, 'bad', /before the column was equilibrated/) && has(r, 'warn', /UV not zeroed/), 'one column volume of equilibration is reported as too short');

m = clone(AFF); m.wash.cv = 1; s = go(mk('affinityPump', place), m);
ok(has(s.report(), 'warn', /Elution started before the wash was complete/), 'a 1 CV wash leaves other proteins in the eluate');

m = clone(AFF); m.elution.cv = 1; s = go(mk('affinityPump', place), m);
ok(has(s.report(), 'warn', /still on the column/), 'a 1 CV elution leaves target on the column');

m = clone(AFF); m.flow = 4; m.sample.flow = 4; m.alarmPre = null; s = go(mk('affinityPump', place), m); r = s.report();
ok(has(r, 'bad', /No fitting pressure alarm/), 'no alarm in the method is reported');
ok(has(r, 'warn', /of the target bound/), 'loading at 4 mL/min loses target', r.map(i => i.title).join(' | '));

m = clone(AFF); m.sample.flow = 4; s = go(mk('affinityPump', place), m);
ok(s.st.alarm && s.st.alarm.kind === 'pre', 'lysate at 4 mL/min trips the 0.5 MPa alarm', JSON.stringify(s.st.alarm));

m = clone(AFF); m.sample.technique = 'loop'; m.sample.emptyLoop = 6; s = go(mk('affinityPump', place), m); r = s.report();
ok(has(r, 'info', /No sample applied/) && has(F.checkMethod(m, s), 'bad', /technique does not match/), 'loop injection with the sample at the pump applies nothing');

m = clone(AFF); m.column = 'Superdex 200 Increase 10/300 GL'; m.cv = 24;
ok(has(F.checkMethod(m, mk('affinityPump', place)), 'bad', /written for another column/), 'wrong column type is caught before the run');

/* 4. hold, pause and end */
s = mk('affinityPump', place); s.startMethod(AFF); s.pump(2);
s.setHold(true); s.pump(3); ok(s.progress().key === 'equil' && Math.abs(s.progress().done - 2) < 0.01, 'hold keeps the pump running but stops the method clock', s.progress().done);
s.setHold(false); s.pump(3.5); ok(s.progress().key === 'sample', 'after Continue the method goes on', s.progress().key);
s.pause(); ok(!s.st.running && s.progress(), 'pause stops the pumps and keeps the method');
s.start(); s.pump(1); s.endMethod(); r = s.report();
ok(s.st.methodEnded && !s.st.running && r[0].title === 'Run ended before the method was finished', 'End stops the run for good and the report says so');

/* 5. a careful size exclusion method with the loop */
s = go(mk('sec', fill), SEC); r = s.report(); t = s.targetIndex();
ok(s.st.methodEnded && r.every(i => i.status === 'ok'), 'careful size exclusion method: all ok', r.filter(i => i.status !== 'ok').map(i => i.title).join(' | '));
near(s.st.vol, 78.3, 0.05, 'size exclusion method pumps 48 + 1.5 + 28.8 mL');
ok(F.checkMethod(SEC, mk('sec', fill)).every(i => i.status === 'ok'), 'careful size exclusion method passes the pre-flight check');
{ const p = s.suggestPool(); ok(p && p.yield > 0.9 && p.purity > 0.95, 'the suggested pool holds the target', JSON.stringify(p)); }

/* 6. mistakes in the size exclusion method */
m = clone(SEC); m.elution.fracSize = 0.1; s = go(mk('sec', fill), m);
ok(s.flags.rackFull !== null && s.tubes.length === 90 && has(s.report(), 'bad', /ran out of tubes/), '0.1 mL fractions need more tubes than the rack holds');
ok(has(F.checkMethod(m, s), 'bad', /More fractions than the rack/), 'pre-flight counts the tubes');

m = clone(SEC); m.sample.emptyLoop = 0.5; s = go(mk('sec', fill), m);
ok(has(s.report(), 'warn', /still in the loop/), 'one loop volume does not empty the loop');

m = clone(SEC); m.elution.cv = 0.4; s = go(mk('sec', fill), m);
ok(has(s.report(), 'info', /Target still in the column/) && has(F.checkMethod(m, s), 'bad', /shorter than one column volume/), 'a 0.4 CV elution ends before the target elutes');

m = clone(SEC); m.flow = 1.5; m.alarmDelta = null; s = go(mk('sec', fill), m); r = s.report();
ok(has(r, 'bad', /No fitting pressure alarm/), 'missing delta column alarm is reported');

m = clone(SEC); m.flow = 2.2; s = go(mk('sec', fill), m);
ok(s.st.alarm && !s.st.methodEnded, '2.2 mL/min on the size exclusion column trips an alarm', JSON.stringify(s.st.alarm));

m = clone(SEC); m.sample.technique = 'pump'; m.sample.volume = 0.5; m.sample.flow = 0.5; s = go(mk('sec', fill), m);
ok(s.st.alarm && s.st.alarm.kind === 'sample', 'sample pump without a sample tube stops on the air sensor');

s = go(mk('sec', x => { x.setLoop(2); x.fillLoop(); }), Object.assign(clone(SEC), { sample: { technique: 'loop', emptyLoop: 6 } }));
ok(has(s.report(), 'warn', /Sample volume too large/), 'a 2 mL loop on the size exclusion column is reported');

/* 7. a column that was not prepared still starts in ethanol */
s = new F.Sim('sec', 7); ok(s.columnState().ethMax > 0.9, 'without preparation the column holds 20% ethanol');
s = mk('sec'); ok(s.columnState().ethMax === 0 && s.mixer.c[F.BUF] === 1, 'a prepared system holds water in the column and buffer in the mixer');

console.log(bad ? bad + ' of ' + n + ' checks FAILED' : 'all ' + n + ' checks passed');
process.exit(bad ? 1 : 0);
