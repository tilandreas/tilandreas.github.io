// Checks the cloning station's texts, sources and shape: node test/cloning.test.js
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../../../virtual-lab/lab/index.html'), 'utf8');
const data = JSON.parse(html.match(/<script type="application\/json" id="data">(.*?)<\/script>/s)[1]);
const C = data.cloning, look = data.look;
// the bench machinery and the station's own code: a view or a mark may be drawn by either
const src = ['../src/bench.js', '../src/cloning.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
let n = 0, bad = 0;
function ok(cond, name) { n++; if (!cond) { bad++; console.log('FAIL', name); } }

const TAGS = ['general', 'example', 'unverified', 'lab'];
const seen = new Set();
const paras = [];
(function walk(v, where) {
  if (Array.isArray(v)) return v.forEach((x, i) => walk(x, where + '[' + i + ']'));
  if (!v || typeof v !== 'object') return;
  if (typeof v.t === 'string' && 't' in v && 'src' in v) paras.push([v, where]);
  if (typeof v.why === 'string') paras.push([{ t: v.why, src: v.src }, where + '.why']);
  for (const k of Object.keys(v)) if (k !== 't' && k !== 'why') walk(v[k], where + '.' + k);
})(C.menu.concat([C.opponent, C.run]), 'cloning');

ok(paras.length > 60, 'the station has its texts: ' + paras.length + ' paragraphs');
for (const [p, where] of paras) {
  ok(p.t.trim().length > 20, 'the text says something: ' + where);
  ok(TAGS.includes(p.src) || C.sources[p.src], 'the text is tagged with a source or a reason: ' + where + ' (' + p.src + ')');
  if (C.sources[p.src]) seen.add(p.src);
  const digits = p.t.replace(/[0-9]′/g, '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, '');
  ok(!/\d/.test(digits) || C.sources[p.src] || p.src === 'example' || p.src === 'lab', 'a number carries a document, or says it is the lab\u2019s own or an example: ' + where);
}
for (const key of Object.keys(C.sources)) {
  ok(seen.has(key), 'the source is actually used: ' + key);
  ok(/^10\.\d{4,9}\/\S+$/.test(C.sources[key].doi), 'the source has a DOI: ' + key);
  ok(/\(\d{4}\)/.test(C.sources[key].text), 'the source names its year: ' + key);
}
ok([...seen].length === Object.keys(C.sources).length, 'every source is cited');
for (const tag of new Set(paras.map(([p]) => p.src))) ok(C.sources[tag] || src.includes("src === '" + tag + "'") || tag === 'general', 'the page knows how to mark: ' + tag);
ok(paras.some(([p]) => p.src === 'lab'), "what the lab supplied is marked as the lab's own");

// the shape the code expects
const ids = C.menu.map(m => m.id);
ok(JSON.stringify(ids) === '["design","strategy","prep"]', 'the three jobs, in order');
for (const m of C.menu) { ok(m.name && m.short, m.id + ' has a name and a line'); ok(m.intro.length, m.id + ' has an introduction'); }
const design = C.menu[0];
ok(design.map.length >= 8, 'the construct has its parts: ' + design.map.length);
for (const part of design.map) {
  ok(look[part.colour], 'the part has a colour from the lab palette: ' + part.id);
  ok(part.label && part.name && part.text.length, 'the part is explained: ' + part.id);
  ok(part.w > 0, 'the part has a width on the map: ' + part.id);
}
for (const want of ['promoter', 'start', 'stop', 'rbs', 'tag', 'signal', 'marker', 'gene', 'ori']) ok(design.map.some(p => p.id === want), 'the map covers ' + want);
const VIEWS = ['ends', 'cut', 'anneal', 'ligate', 'done'];
ok(C.menu[1].ways.length === 3, 'three strategies');
for (const way of C.menu[1].ways) {
  ok(way.steps.length >= 5, way.id + ' is worked through step by step');
  for (const s of way.steps) ok(VIEWS.includes(s.view), way.id + ' draws a picture the code knows: ' + s.view);
  ok(src.includes("'" + way.id + "'") || src.includes('way === "' + way.id + '"'), 'the code draws ' + way.id);
}
for (const want of ['restriction', 'golden', 'gibson']) ok(C.menu[1].ways.some(w => w.id === want), 'the strategies cover ' + want);
const prep = C.menu[2];
for (const step of prep.steps) { ok(step.name && step.text.length, 'the step is explained: ' + step.id); ok(src.includes("'" + step.view + "'"), 'the code draws ' + step.view); }
for (const want of ['shock', 'electro', 'select', 'grow', 'harvest', 'ready']) ok(prep.steps.some(s => s.id === want), 'the preparation covers ' + want);

let q = 0;
for (const m of C.menu) {
  ok(m.quiz.length >= 2, m.id + ' asks questions');
  for (const item of m.quiz) {
    q++;
    ok(item.a.length === 3, 'three answers: ' + item.q);
    ok(Number.isInteger(item.right) && item.a[item.right], 'exactly one of them is right: ' + item.q);
    ok(item.why && item.why.length > 40, 'the explanation teaches something: ' + item.q);
    ok(item.q.trim().endsWith('?'), 'the question is a question: ' + item.q);
  }
}
ok(q === 8, 'eight questions in all, as the plan says: ' + q);
for (const key of Object.keys(look)) if (key !== 'note') ok(/^#[0-9a-f]{6}$/.test(look[key]), 'the colour is a colour: ' + key);
const palette = new Set(Object.values(data.palette));
for (const [key, value] of Object.entries(look)) if (key !== 'note') ok(palette.has(value), 'the colour is one of the lab palette: ' + key);
const station = data.stations.find(s => s.id === 'cloning');
ok(station.ready && station.scene === 'cloning' && !station.link, 'the station is open and leads to the bench, not to another page');
console.log(bad ? bad + ' of ' + n + ' checks failed' : 'all ' + n + ' checks passed');
process.exit(bad ? 1 : 0);
