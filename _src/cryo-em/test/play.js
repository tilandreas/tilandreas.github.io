/* Plays the game in a headless Chromium.   node test/play.js [phone|desktop|calm|no3d] [shots]   (build first)
   The whole tour takes about two minutes without a graphics chip: FROM=60 starts at beat 60, TO=60 stops there. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), assert = require('assert');
const mode = process.argv[2] || 'desktop', shots = process.argv.includes('shots'), root = path.join(__dirname, '..');
const three = fs.readFileSync(path.join(root, '../fplc-3d/node_modules/three/build/three.min.js'));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const size = mode === 'phone' ? { width: 390, height: 664 } : { width: 1280, height: 780 };
  const p = await b.newPage({ viewport: size, hasTouch: mode === 'phone', reducedMotion: mode === 'calm' || mode === 'no3d' ? 'reduce' : 'no-preference' });
  const errors = []; p.on('pageerror', e => errors.push(e.stack)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|WebGL/.test(m.text())) errors.push(m.text()); });
  const font = fs.readFileSync(path.join(root, '../../assets/fonts/outfit-latin.woff2'));
  await p.route('**/*', r => { const u = r.request().url();
    if (u.startsWith('http://local.test')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(root, 'dist/index.html')) });
    if (u.includes('three.min.js')) return r.fulfill({ contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: three });
    if (u.includes('googleapis')) return r.fulfill({ contentType: 'text/css', body: '@font-face{font-family:Outfit;font-weight:100 900;src:url(https://f.test/o.woff2)}' });
    if (u.includes('f.test')) return r.fulfill({ contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: font });
    return r.abort(); });
  if (mode === 'no3d') await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t) { return /webgl/.test(t) ? null : g.apply(this, arguments); }; });
  let n = 0; fs.mkdirSync(path.join(root, 'shots', process.env.DIR || ''), { recursive: true });
  const snap = async name => { if (shots) await p.screenshot({ path: path.join(root, 'shots', process.env.DIR || '', `${mode}-${String(++n).padStart(2, '0')}-${name}.png`) }); };
  const still = async () => { if (mode !== 'no3d') await p.waitForFunction(() => game.room.paused || !game.room.busy(), null, { timeout: 60000 }); await p.waitForFunction(() => !game.dive.busy(), null, { timeout: 15000 }).catch(async () => { throw new Error('the zoom never came to rest: ' + await p.evaluate(() => JSON.stringify(game.dive.look())) + errors.join('\n')); }); };
  await p.goto('http://local.test/'); await p.waitForSelector('body.ready', { timeout: 60000 });
  await p.evaluate(s => { if (game.room.ok) { game.room.speed = s ? 5 : 15; game.dive.speed = s ? 2 : 6; if (!s) { game.room.lighter(0.25); } } }, shots);
  await p.waitForTimeout(800); 
  const total = await p.evaluate(() => game.beats.length), press = s => p.locator(s).evaluate(e => { if (!e.offsetWidth) throw new Error('hidden: ' + e.id); e.click(); });
  const t0 = Date.now(); if (process.env.FROM) await p.evaluate(n => game.show(n, true), +process.env.FROM);
  for (let i = +(process.env.FROM || 0); i < Math.min(total, +(process.env.TO || total)); i++) {
    if (process.env.LOG) console.log(i, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    await p.waitForFunction(i => game.state().at === i && !document.getElementById('next').hidden, i, { timeout: 45000 }).catch(async () => { throw new Error('stuck before beat ' + i + ', at ' + await p.evaluate(() => game.state().at) + errors.join()); });
    await still(); if (shots) await p.waitForTimeout(350); await snap(await p.evaluate(i => 'beat-' + game.beats[i].step, i));
    if (mode !== 'no3d') { const g = await p.evaluate(i => [game.beats[i].gear, game.room.gearDone()], i); assert.strictEqual(g[1], g[0], 'clipping and loading out of step at beat ' + i); }
    const want = await p.evaluate(i => ['grid', 'square', 'hole', 'image'].indexOf(game.beats[i].dive), i); assert.strictEqual(await p.evaluate(() => game.dive.depth()), want, 'wrong picture at beat ' + i);
    if (want >= 0) assert.strictEqual(await p.evaluate(() => document.getElementById('mouse').style.visibility !== 'hidden'), await p.evaluate(i => !!(game.beats[i].tool || game.beats[i].click || game.beats[i].marks), i), 'pointer at beat ' + i);
    if (mode !== 'no3d') assert.strictEqual(await p.evaluate(() => game.room.builder.shows()), await p.evaluate(i => (game.beats[i].build || { show: '' }).show, i), 'wrong model at beat ' + i);
    if (mode !== 'no3d') { const m = await p.evaluate(i => [game.beats[i].map && game.beats[i].map.level >= 0 ? game.beats[i].map.level : -1, game.room.map.level()], i); assert.strictEqual(m[1], m[0], 'wrong map at beat ' + i); }
    if (mode !== 'no3d' && await p.evaluate(i => { const b = game.beats[i]; return (b.map || b.build) && !b.pair; }, i)) {      // is there really something to see?
      const spread = await p.evaluate(() => new Promise(done => { let n = 0; requestAnimationFrame(function f() { if (++n < 4) return requestAnimationFrame(f); const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 60; c.height = 60; const g = document.getElementById('gl'); x.drawImage(g, g.width * 0.1, g.height * 0.15, g.width * 0.8, g.height * 0.45, 0, 0, 60, 60); const d = x.getImageData(0, 0, 60, 60).data; let lo = 255, hi = 0; for (let k = 0; k < d.length; k += 4) { lo = Math.min(lo, d[k]); hi = Math.max(hi, d[k]); } done(hi - lo); }); }));
      assert.ok(spread > 50, 'the map cannot be seen at beat ' + i + ': ' + spread);
    }
    // nothing to choose: one way on, one way back
    assert.strictEqual(await p.locator('#nav .btn:visible').count(), 2); assert.strictEqual(await p.locator('input').count(), 0);
    if (i === 8) { await press('#back'); assert.strictEqual(await p.evaluate(() => game.state().at), 7); await press('#next'); await p.waitForFunction(() => game.state().at === 8 && !document.getElementById('next').hidden, null, { timeout: 45000 }); }
    const tool = await p.evaluate(i => game.beats[i].tool, i); if (tool) { assert.strictEqual(await p.locator('.tool.use').textContent(), tool); const b = await p.locator('.tool.use').boundingBox(); assert.ok(b.y + b.height <= (await p.locator('#ui').boundingBox()).y + 1, tool + ' is behind the bubble'); if (i % 2) { await p.locator('.tool.use').click({ timeout: 15000 }); continue; } }
    const act = await p.evaluate(i => game.beats[i].act && game.beats[i].step, i); await press('#next');
    if (shots && (act === 6 || act >= 8 && act <= 13 || act > 25)) for (let k = 0; k < 3; k++) { await p.waitForTimeout(350); await snap('moving'); }
  }
  if (process.env.TO) { assert.deepStrictEqual(errors, []); await b.close(); return console.log(mode + ': beats up to ' + process.env.TO + ', no errors'); }
  await p.waitForSelector('#book:not([hidden])'); await snap('book'); const seen = new Set();
  for (let k = 0; k < 31; k++) { seen.add(await p.locator('#what').textContent()); await press('#more'); await press('#fwd'); }
  assert.strictEqual(seen.size, 31); await press('#leave'); assert.strictEqual(await p.evaluate(() => game.state().at), 0);
  // skipping, with real taps: from the first bubble, and from the menu to any scene
  const tap = async s => mode === 'phone' ? p.locator(s).tap({ timeout: 20000 }) : p.locator(s).click({ timeout: 20000 }), name = () => p.locator('#name').textContent();
  const scene = async n => { await tap('#scenes button:nth-child(' + n + ')'); await still(); };
  await tap('#back'); await snap('menu'); assert.strictEqual(await p.locator('#scenes button').count(), 7); await scene(2); assert.strictEqual(await name(), 'Clip');
  await tap('#next'); await tap('#next'); await tap('#open'); await scene(3); assert.strictEqual(await name(), 'Glacios');   // also in the middle of a movement
  await tap('#next'); await still(); await tap('#next'); await still(); assert.strictEqual(await p.evaluate(() => game.dive.depth()), 0); await tap('#open'); await scene(1); assert.strictEqual(await name(), 'Hello');
  await tap('#open'); await scene(4); assert.strictEqual(await name(), 'Settings'); assert.strictEqual(await p.locator('#title').textContent(), 'EPU, simplified'); await tap('#open'); await scene(5); assert.strictEqual(await name(), 'Import'); await tap('#open'); await scene(6); assert.strictEqual(await name(), 'Idea'); await tap('#open'); await scene(7); assert.strictEqual(await name(), 'Start'); await tap('#open'); await scene(1);
  await tap('#open'); await tap('#shutMenu'); assert.strictEqual(await name(), 'Hello');
  assert.deepStrictEqual(errors, []); await b.close(); console.log(mode + ': went through all seven scenes, no errors');
})().catch(e => { console.error(e); process.exit(1); });
