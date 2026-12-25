const assert = require('assert'), M = require('../src/model.js'), P = M.PROTOCOL;
assert.ok(P.temp === 4 && P.volume === 3 && P.glow === 30);      // as published
assert.ok(P.blot >= 2 && P.blot <= 4);                           // the published range at 4 degrees
assert.ok(P.eth > -183 && P.eth <= -175);                        // liquid, and just above the melting point
const t = M.thickness(P.blot, P.hum).t;
assert.ok(t > 2 * M.PROTEIN && t < 5 * M.PROTEIN);               // the protocol has to end in good ice
const w = M.thickness(3, 90); assert.ok(Math.abs(w.after - w.t - 10) < 1e-9);
console.log('model: all tests passed');
