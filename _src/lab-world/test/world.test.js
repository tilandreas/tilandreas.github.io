// Checks the rooms, the art and the texts in the built page: node test/world.test.js
const fs = require('fs'), path = require('path');
const { build, DIRS } = require('../src/world.js');
const site = path.join(__dirname, '../../../virtual-lab/lab');
const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
const data = JSON.parse(html.match(/<script type="application\/json" id="data">(.*?)<\/script>/s)[1]);
let n = 0, bad = 0;
function ok(cond, name) { n++; if (!cond) { bad++; console.log('FAIL', name); } }
const f = build(data), [sx, sy] = f.start;

ok(!html.startsWith('---'), 'the page has no front matter, so Jekyll copies it as it is');
ok(Object.keys(data.palette).length <= 62, 'every colour has a character of its own');
for (const w of ['goggles', 'ponytail']) for (const c of ['plain', 'coat']) for (const d of Object.keys(DIRS)) for (const k of [0, 1, 2]) ok(data.sprites[`student-${w}-${c}-${d}-${k}`], `picture of ${w}, ${c}, ${d}, ${k}`);
for (const d of Object.keys(DIRS)) ok(data.sprites[`guide-${d}-0`] && data.sprites[`guide-${d}-1`], 'the guide can look ' + d);
for (const [k, rows] of Object.entries(data.sprites)) ok(rows.length > 0 && rows.every(r => r.length === rows[0].length), 'sprite is complete: ' + k);
ok(data.floor.rows.every(r => r.length === f.w), 'the floor is a rectangle');

// rooms fill their hole in the floor, and nothing else
const covered = new Set();
for (const r of data.rooms) {
  ok(data.sprites[r.floor], r.id + ' has a floor');
  r.rows.forEach((row, j) => [...row].forEach((ch, i) => {
    const key = (r.at[0] + i) + ',' + (r.at[1] + j);
    ok(data.floor.rows[r.at[1] + j][r.at[0] + i] === '.' && !covered.has(key), r.id + ' fits at ' + key); covered.add(key);
  }));
  for (const l of Object.keys(r.objects)) ok(r.rows.join('').includes(l), r.id + ' uses its object ' + l);
}
ok(covered.size === data.floor.rows.join('').split('.').length - 1, 'every square inside the walls belongs to a room');

// the 3D view has a model for everything that stands in the rooms
const { models } = require('../src/models.js').LabModels;
for (const o of f.objects) ok(models[o.kind.sprite] || o.kind.tile || o.kind.role === 'guide', 'a 3D model of ' + o.kind.sprite);

// walking
const at = (x, y) => (a, b) => a === x && b === y;
ok(f.walkable(sx, sy), 'the start is free');
for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
  const c = f.cell(x, y);
  if (c.ch === '+') ok(Object.values(DIRS).filter(d => f.walkable(x + d[0], y + d[1])).length >= 2, 'the door at ' + x + ',' + y + ' leads somewhere on both sides');
}
// short walks: from the start and from every station at most twenty steps to the corridor
const out = (x, y) => f.path(x, y, (a, b) => f.cell(a, b).room === 'corridor').length;
ok(out(sx, sy) <= 20, 'the corridor is near the start');
for (const o of f.objects) {
  ok(data.sprites[o.kind.sprite], o.id + ' has a picture');
  ok(o.cells.length === o.w * o.h || o.kind.tile, o.id + ' is a rectangle');
  if (!o.kind.tile && o.kind.role !== 'guide' && data.sprites[o.kind.sprite]) ok(data.sprites[o.kind.sprite][0].length === o.w * 16, o.id + ' is as wide as its squares');
  if (o.kind.station) { let [x, y] = [sx, sy]; for (const d of f.pathTo(x, y, o) || []) { x += DIRS[d][0]; y += DIRS[d][1]; } ok(out(x, y) <= 20, 'the corridor is near ' + o.id); }
  if (f.talks(o)) { ok(f.pathTo(sx, sy, o), 'you can walk up to ' + o.id); ok(o.kind.name, o.id + ' has a name'); }
}
// the coat door is the only way in
const coat = f.cell(...f.coatDoor); coat.solid = true;
for (const o of f.objects.filter(o => o.kind.station)) ok(!f.pathTo(sx, sy, o), o.id + ' is behind the coat door');
ok(f.pathTo(sx, sy, f.objects.find(o => o.kind.role === 'coat')), 'the coat is on this side of it'); coat.solid = false;

// stations and texts
ok(data.stations.length === 5, 'five stations');
for (const s of data.stations) {
  ok(f.objects.filter(o => o.kind.station === s.id).length === 1, 'one bench for ' + s.id);
  ok(s.name && s.short && s.text.length, s.id + ' has its texts');
  ok(s.ready === !!(s.link || s.scene), s.id + ' leads somewhere only when it is open');
  if (s.scene) ok(data[s.scene], s.id + ' has the data for its scene');
  if (s.link) ok(fs.existsSync(path.join(site, s.link.href, 'index.html')), s.id + ' links to a page that exists');
}
ok(f.objects.filter(o => o.kind.station).length === 5, 'no bench without a station');
const texts = Object.values(data.talks).concat(data.stations.flatMap(s => [s.short, ...s.text]).concat(data.rooms.flatMap(r => Object.values(r.objects).flatMap(o => o.text || []))));
for (const t of texts) ok(!/\d/.test(t.replace(/\b3D\b/g, '')), 'a number needs a source or a mark, and these texts have neither: ' + t);
for (const m of html.matchAll(/(?:href|src)="(\.\.\/[^"#]*)"/g)) { const t = path.join(site, m[1].split('?')[0]); ok(fs.existsSync(t.endsWith('/') ? t + 'index.html' : t), 'link leads to a file: ' + m[1]); }
ok(!/(?:src|<link[^>]*href)\s*=\s*["']https?:/i.test(html), 'the page loads nothing from another host');
for (const m of html.matchAll(/https?:\/\/([^"'\s)]+)/g)) ok(m[1].startsWith('doi.org/') || m[1].startsWith('www.w3.org/'), 'the only outside addresses are the sources it cites: ' + m[1]);

console.log(bad ? bad + ' of ' + n + ' checks failed' : 'all ' + n + ' checks passed'); process.exit(bad ? 1 : 0);
