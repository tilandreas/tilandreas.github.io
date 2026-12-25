const assert = require('assert'), M = require('../src/model.js'), P = M.PROTOCOL;
assert.deepStrictEqual([P.temp, P.hum, P.blot, P.glow, P.volume], [4, 95, 6, 90, 3]);   // as published for apoferritin on a GP2
assert.ok(P.conc >= 8.26 && P.conc <= 8.75);
assert.ok(P.eth > -183 && P.eth <= -175);                        // liquid, and just above the melting point
const t = M.thickness(P.blot, P.hum).t;
assert.ok(t > 2 * M.PROTEIN && t < 5 * M.PROTEIN);               // the protocol has to end in good ice
const w = M.thickness(3, 90); assert.ok(Math.abs(w.after - w.t - 10) < 1e-9);
console.log('model: all tests passed');
