// Checks the expression station's texts, sources and shape: node test/expression.test.js
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../../../virtual-lab/lab/index.html'), 'utf8');
const data = JSON.parse(html.match(/<script type="application\/json" id="data">(.*?)<\/script>/s)[1]);
const E = data.expression, look = data.look;
// the bench machinery and the station's own code: a view or a mark may be drawn by either
const src = ['../src/bench.js', '../src/expression.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
let n = 0, bad = 0;
function ok(cond, name) { n++; if (!cond) { bad++; console.log('FAIL', name); } }

const TAGS = ['general', 'example', 'unverified', 'lab'];
const seen = new Set();
const paras = [];
(function walk(v, where) {
  if (Array.isArray(v)) return v.forEach((x, i) => walk(x, where + '[' + i + ']'));
  if (!v || typeof v !== 'object') return;
  if (typeof v.t === 'string' && 'src' in v) paras.push([v, where]);
  if (typeof v.why === 'string') paras.push([{ t: v.why, src: v.src }, where + '.why']);
  for (const k of Object.keys(v)) if (k !== 't' && k !== 'why') walk(v[k], where + '.' + k);
})(E.menu.concat([E.opponent, E.run]), 'expression');

ok(paras.length > 60, 'the station has its texts: ' + paras.length + ' paragraphs');
for (const [p, where] of paras) {
  ok(p.t.trim().length > 20, 'the text says something: ' + where);
  ok(TAGS.includes(p.src) || E.sources[p.src], 'the text is tagged with a source or a reason: ' + where + ' (' + p.src + ')');
  if (E.sources[p.src]) seen.add(p.src);
  const digits = p.t.replace(/[0-9]′/g, '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, '');
  ok(!/\d/.test(digits) || E.sources[p.src] || p.src === 'example' || p.src === 'lab', 'a number carries a document, or says it is the lab\u2019s own or an example: ' + where);
}
for (const key of Object.keys(E.sources)) {
  const s = E.sources[key];
  ok(seen.has(key), 'the source is actually used: ' + key);
  ok(/^10\.\d{4,9}\/\S+$/.test(s.doi || '') || (s.where && !s.doi), 'the source has a DOI, or says where it comes from instead: ' + key);
  ok(/\(\d{4}\)/.test(s.text), 'the source names its year: ' + key);
}
ok([...seen].length === Object.keys(E.sources).length, 'every source is cited');
for (const tag of new Set(paras.map(([p]) => p.src))) ok(E.sources[tag] || src.includes("src === '" + tag + "'") || tag === 'general', 'the page knows how to mark: ' + tag);
// the lab's own protocol document is the only source here without a DOI, and it has to be named as theirs
const lab = E.sources.protocols;
ok(lab && !lab.doi && /Sørensen lab/.test(lab.text) && /lab's own/.test(lab.where), "the lab's protocol document is cited as the lab's own, not as a paper");
ok(paras.filter(([p]) => p.src === 'protocols').length >= 15, 'the protocol document carries the numbers: ' + paras.filter(([p]) => p.src === 'protocols').length + ' paragraphs');

// the shape the code expects
const ids = E.menu.map(m => m.id);
ok(JSON.stringify(ids) === '["host","grow","fix"]', 'the three jobs, in order');
for (const m of E.menu) { ok(m.name && m.short, m.id + ' has a name and a line'); ok(m.intro.length, m.id + ' has an introduction'); }

// 1. the hosts
const hosts = E.menu[0];
const VIEWS = ['cell', 'switch', 'course', 'fate'];
ok(hosts.ways.length === 3, 'three hosts');
for (const way of hosts.ways) {
  ok(way.name && way.line, way.id + ' has a name and a line');
  ok(way.steps.length >= 5, way.id + ' is worked through step by step: ' + way.steps.length);
  for (const s of way.steps) ok(VIEWS.includes(s.view), way.id + ' draws a picture the code knows: ' + s.view);
  for (const v of VIEWS) ok(way.steps.some(s => s.view === v), way.id + ' covers ' + v);
  ok(src.includes("'" + way.id + "'"), 'the code draws ' + way.id);
  ok(way.steps.some(s => s.src === 'protocols'), way.id + " says what the lab's own route is");
}
for (const want of ['ecoli', 'yeast', 'hek']) ok(hosts.ways.some(w => w.id === want), 'the hosts cover ' + want);

// 2. the run
const grow = E.menu[1];
const RUN = ['transform', 'starter', 'expand', 'induce', 'harvest', 'lyse', 'check'];
ok(grow.steps.length === RUN.length, 'every step of the run is there: ' + grow.steps.length);
for (const step of grow.steps) {
  ok(step.name && step.text.length, 'the step is explained: ' + step.id);
  ok(src.includes("'" + step.view + "'") || src.includes(step.view + ':'), 'the code draws ' + step.view);
}
for (const want of RUN) ok(grow.steps.some(s => s.id === want), 'the run covers ' + want);
ok(grow.steps.find(s => s.id === 'induce').text.some(p => /before/.test(p.t)), 'the run insists on the sample from before induction');

// 3. what goes wrong
const fix = E.menu[2];
ok(fix.cases.length >= 8, 'enough goes wrong: ' + fix.cases.length + ' cases');
for (const item of fix.cases) {
  ok(item.label && item.name && item.host, 'the case is named and belongs to a host: ' + item.id);
  ok(['gel', 'curve', 'cells'].includes(item.view), 'the case draws a picture the code knows: ' + item.id);
  if (item.view === 'gel') ok(/^[-BS]{4}$/.test(item.gel), 'the gel has four readable lanes: ' + item.id);
  if (item.view === 'curve') ok(['stall', 'dropoff'].includes(item.curve), 'the curve is one the code draws: ' + item.id);
  if (item.view === 'cells') ok(['efficiency', 'retained'].includes(item.cells), 'the dish is one the code draws: ' + item.id);
  ok(item.text.length >= 2, 'the case says what to change: ' + item.id);
}
for (const want of ['E. coli', 'Yeast', 'HEK293']) ok(fix.cases.some(c => c.host === want), 'something goes wrong in ' + want);
ok(fix.intro.some(p => /one variable/.test(p.t)), 'it says to change one thing at a time');

let q = 0;
for (const m of E.menu) {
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

// the station, and the lab around it
const station = data.stations.find(s => s.id === 'expression');
ok(station.ready && station.scene === 'expression' && !station.link, 'the station is open and leads to the bench, not to another page');
ok(!/still being built/.test(JSON.stringify(station)), 'and no longer says it is being built');
const page = fs.readFileSync(path.join(__dirname, '../../../virtual-lab.html'), 'utf8');
const block = page.match(/<article class="bench">(?:(?!<\/article>)[\s\S])*?href="virtual-lab\/lab\/"[\s\S]*?<\/article>/);
ok(block && /[Ee]xpression/.test(block[0]), 'the Virtual lab page names it among the stations that are open');
console.log(bad ? bad + ' of ' + n + ' checks failed' : 'all ' + n + ' checks passed');
process.exit(bad ? 1 : 0);
