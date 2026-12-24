/* The way of the liquid in every valve position, and the texts that go with the parts. Run: node test/flow.test.js */
const assert = require('assert');
const { CHANNELS, VALVES, VIEWS } = require('../src/scene.js').Lab3D;
const { TUBES, START, trace, around } = require('../src/flow.js').Flow;
const { PARTS, POSITIONS, TOUR } = require('../src/parts.js').Words;
let n = 0;
const test = (name, f) => { try { f(); n++; } catch (e) { console.log('FAIL', name, '\n ', e.message); process.exitCode = 1; } };
const way = o => trace(Object.assign({}, START, o), CHANNELS);
const HEAD = ['bottle:buffer', 'inletv', 'pumpA', 'pmon', 'mixer', 'inj'], SAMPLE = ['vial:sample', 'airsensor', 'spump', 'inj'];
const TAIL = ['colv', 'column', 'colv', 'uv', 'cond', 'restrictor', 'outv', 'waste'];

test('Manual load: buffer through the column to waste', () => { const w = way({}); assert.deepStrictEqual(w.parts, [...HEAD, ...TAIL]); assert.strictEqual(w.pump, 'pumpA'); });
test('Inject: through the loop, and the sample goes on to the column', () => { const w = way({ inj: 'inject' }); assert.deepStrictEqual(w.parts, [...HEAD, 'loop', 'inj', ...TAIL]); assert.strictEqual(w.tubes.mx, 'buffer'); assert.strictEqual(w.tubes.c1a, 'sample'); });
test('Direct inject: from the sample pump to the column', () => { const w = way({ inj: 'direct' }); assert.deepStrictEqual(w.parts, [...SAMPLE, ...TAIL]); assert.strictEqual(w.pump, 'spump'); });
test('System pump waste: past the column', () => { const w = way({ inj: 'syswaste' }); assert.deepStrictEqual(w.parts, [...HEAD, 'waste']); assert(w.tubes.w1); });
test('Sample pump waste: through W2', () => { const w = way({ inj: 'samplewaste' }); assert.deepStrictEqual(w.parts, [...SAMPLE, 'waste']); assert(w.tubes.w2); });
test('Sample pump load: through the loop to W1', () => { const w = way({ inj: 'sampleload' }); assert.deepStrictEqual(w.parts, [...SAMPLE, 'loop', 'inj', 'waste']); assert(w.tubes.w1); });
test('By-pass leaves the column out', () => { const w = way({ colv: 'bypass' }); assert(!w.parts.includes('column')); assert(w.parts.includes('uv')); });
test('Frac ends in the collector', () => assert.strictEqual(way({ outv: 'frac' }).parts.pop(), 'collector'));
test('A2 brings water', () => { const w = way({ inletv: 'a2' }); assert.strictEqual(w.parts[0], 'bottle:water'); assert.strictEqual(w.tubes.pm, 'water'); });
test('every mix of positions ends in the waste or the collector', () => {
  for (const [i] of POSITIONS.inj) for (const [c] of POSITIONS.colv) for (const [o] of POSITIONS.outv) for (const [a] of POSITIONS.inletv)
    assert(['waste', 'collector'].includes(way({ inj: i, colv: c, outv: o, inletv: a }).parts.pop()), [i, c, o, a].join());
});
test('every valve can be turned, and every position and port exists', () => {
  assert.deepStrictEqual(Object.keys(POSITIONS).sort(), Object.keys(VALVES).sort());
  for (const v in POSITIONS) { assert(POSITIONS[v].some(x => x[0] === START[v])); for (const [k, name, text] of POSITIONS[v]) assert(CHANNELS[v][k] && name && text, v + k); }
  for (const t in TUBES) for (const [part, port] of [TUBES[t].from, TUBES[t].to]) { assert(PARTS[part], part); if (VALVES[part]) assert(VALVES[part].ports[port] !== undefined, t); }
});
test('every part has a name, a text and a view', () => { for (const k in PARTS) assert(PARTS[k].name && PARTS[k].text && VIEWS[PARTS[k].view], k); });
test('neighbours', () => {
  assert.deepStrictEqual(around('mixer'), { before: ['pmon'], after: ['inj'], tubes: ['pm', 'mx'] });
  assert.deepStrictEqual(around('airsensor'), { before: ['vial:sample'], after: ['spump'], tubes: ['spIn'] });
  assert.deepStrictEqual(around('inj').after, ['colv', 'waste']);
});
test('the tour follows the liquid', () => {
  const w = way({ outv: 'frac' });
  assert.deepStrictEqual(TOUR.map(s => s.id), w.parts.filter((x, i) => w.parts.indexOf(x) === i));
  assert.deepStrictEqual(TOUR.flatMap(s => s.seg || []), Object.keys(w.tubes));
});
if (!process.exitCode) console.log('flow: all ' + n + ' tests passed');
