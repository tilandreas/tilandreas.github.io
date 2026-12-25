const assert = require('assert'), M = require('../src/model.js');
const good = { hum: 95, blot: 3.5, eth: -180, glow: 'now', pick: 'rim', warm: false };
const ids = s => M.freeze(Object.assign({}, good, s)).found.map(f => f.id + ':' + f.step).join(' ');
assert.ok(M.freeze(good).good);
assert.strictEqual(ids({ eth: -150 }), 'crystal:ethane');
assert.strictEqual(ids({ warm: true }), 'crystal:store');
assert.strictEqual(ids({ eth: -150, warm: true }), 'crystal:ethane crystal:store');
assert.strictEqual(ids({ glow: 'none' }), 'uneven:glow');
assert.strictEqual(ids({ glow: 'old' }), 'uneven:glow');
assert.strictEqual(ids({ pick: 'middle' }), 'broken:pick');
assert.strictEqual(ids({ blot: 1 }), 'thick:setup');
assert.strictEqual(ids({ blot: 5.5 }), 'thin:setup');
assert.strictEqual(ids({ blot: 4, hum: 50 }), 'dry:setup');
// evaporation as published: 100 angstrom a second at 90 % humidity
assert.ok(Math.abs(M.thickness(3, 90).lost - 10) < 1e-9);
// longer blotting and drier air never give thicker ice
for (let h = 40; h <= 95; h += 5) for (let b = 1; b <= 8; b += 0.5) {
  assert.ok(M.thickness(b, h).t <= M.thickness(b - 0.5, h).t);
  if (h > 40) assert.ok(M.thickness(b, h).t >= M.thickness(b, h - 5).t);
}
// the settings the game opens with must not already be right, and there is more than one good answer
assert.ok(!M.freeze(Object.assign({}, good, { hum: 60, blot: 1 })).good);
assert.ok(M.freeze(Object.assign({}, good, { hum: 75, blot: 2 })).good);
M.freeze(good); console.log('model: all tests passed');
