// Checks the model behind the lab editor: node test/editor.test.js
const fs = require('fs'), path = require('path');
const M = require('../editor/model.js'), F = require('../src/world.js');
const html = fs.readFileSync(path.join(__dirname, '../../../virtual-lab/lab/index.html'), 'utf8');
const data = JSON.parse(html.match(/<script type="application\/json" id="data">(.*?)<\/script>/s)[1]);
let n = 0, bad = 0;
function ok(cond, name) { n++; if (!cond) { bad++; console.log('FAIL', name); } }
const shape = d => F.build(d).objects.map(o => [o.x, o.y, o.w, o.h, o.kind.sprite, o.kind.name, o.kind.text]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
const want = s => s.items.map(o => [o.x, o.y, Math.max(...o.cells.map(c => c[0])) + 1, Math.max(...o.cells.map(c => c[1])) + 1, s.defs[o.def].kind.sprite, s.defs[o.def].kind.name, s.defs[o.def].kind.text]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);

let s = M.open(data);
ok(M.same(M.close(data, s), data), 'opening and closing without a change gives the same lab');
ok(M.changes(data, M.close(data, s)) === null, 'and no changes to copy');
ok(M.problems(data).length === 0, 'the lab as it is has no problems: ' + M.problems(data));
ok(M.numbers(data).length === 0, 'and no number without a source');

// what is moved stays one thing of its own, also right beside another of its kind
const shelf = s.items.filter(o => s.defs[o.def].kind.sprite === 'cold-shelf');
ok(shelf.length === 2 && M.blocked(data, s, shelf[1], shelf[0].x + 1, shelf[0].y) !== '', 'two things cannot share a square');
ok(M.blocked(data, s, shelf[1], shelf[0].x + 2, shelf[0].y) === '', 'side by side is fine'); shelf[1].x = shelf[0].x + 2;
ok(M.same(shape(M.close(data, s)), want(s)), 'two shelves side by side stay two shelves');
ok(M.blocked(data, s, shelf[0], 0, 0) && M.blocked(data, s, shelf[0], 5, 12) && M.blocked(data, s, shelf[0], ...data.floor.start), 'not in a wall, the corridor or on the start');

// many random moves: everything survives the way to room files and back
let seed = 7; const rnd = k => (seed = (seed * 48271) % 2147483647) % k;
for (let t = 0; t < 400; t++) {
  const o = s.items[rnd(s.items.length)]; if (s.defs[o.def].kind.tile) continue;
  const x = rnd(31), y = rnd(29); if (!M.blocked(data, s, o, x, y)) { o.x = x; o.y = y; }
  if (t % 8 === 0) { const d = M.close(data, s); ok(M.same(shape(d), want(s)), 'move ' + t + ' survives'); ok(M.same(shape(M.close(data, M.open(d))), shape(d)), 'and opens again as it was'); }
}

// problems are found
s = M.open(data); const wall = s.items.filter(o => s.defs[o.def].kind.sprite.startsWith('desk'));
s.defs.push({ room: null, letter: null, kind: { sprite: 'plant' } });
s.items.push({ def: s.defs.length - 1, x: 15, y: 16, cells: [[0, 0]] }, { def: s.defs.length - 1, x: 15, y: 15, cells: [[0, 0]] });
ok(M.problems(M.close(data, s)).some(t => /door|cannot walk/.test(t)), 'a blocked door is reported');
s = M.open(data); const coat = s.items.find(o => s.defs[o.def].kind.role === 'coat'); coat.x = 3; coat.y = 6;
ok(M.problems(M.close(data, s)).some(t => /lab coat/.test(t)), 'a coat behind the door is reported');
s = M.open(data); s.talks.coatOn = 'Wait 10 minutes.'; ok(M.numbers(M.close(data, s)).length === 1, 'a number is reported');
ok(M.pages(' a\nb \n\n\n c ').join('|') === 'a b|c', 'an empty line starts a new page');
console.log(bad ? bad + ' of ' + n + ' checks failed' : 'all ' + n + ' checks passed'); process.exit(bad ? 1 : 0);
