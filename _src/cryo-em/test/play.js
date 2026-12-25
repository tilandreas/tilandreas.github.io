/* Plays the game in a headless Chromium.   node test/play.js [phone|desktop|calm|no3d] [shots]   (build first) */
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
  let n = 0; fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
  const snap = async name => { if (shots) await p.screenshot({ path: path.join(root, 'shots', `${mode}-${String(++n).padStart(2, '0')}-${name}.png`) }); };
  const still = async () => { if (mode !== 'no3d') await p.waitForFunction(() => game.room.paused || !game.room.busy(), null, { timeout: 60000 }); await p.waitForFunction(() => !game.dive.busy(), null, { timeout: 15000 }).catch(async () => { throw new Error('the zoom never came to rest: ' + await p.evaluate(() => JSON.stringify(game.dive.look())) + errors.join('\n')); }); };
  await p.goto('http://local.test/'); await p.waitForSelector('body.ready', { timeout: 60000 });
  await p.evaluate(s => { if (game.room.ok) { game.room.speed = s ? 5 : 15; game.dive.speed = s ? 2 : 6; if (!s) { game.room.lighter(0.25); } } }, shots);
  await p.waitForTimeout(800); 
  const total = await p.evaluate(() => game.beats.length), press = s => p.locator(s).evaluate(e => { if (!e.offsetWidth) throw new Error('hidden: ' + e.id); e.click(); });
  const t0 = Date.now(); if (process.env.FROM) await p.evaluate(n => game.show(n, true), +process.env.FROM);
  for (let i = +(process.env.FROM || 0); i < total; i++) {
    if (process.env.LOG) console.log(i, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    await p.waitForFunction(i => game.state().at === i && !document.getElementById('next').hidden, i, { timeout: 45000 }).catch(async () => { throw new Error('stuck before beat ' + i + ', at ' + await p.evaluate(() => game.state().at) + errors.join()); });
    await still(); if (shots) await p.waitForTimeout(350); await snap(await p.evaluate(i => 'beat-' + game.beats[i].step, i));
    const want = await p.evaluate(i => ['grid', 'square', 'hole', 'image'].indexOf(game.beats[i].dive), i); assert.strictEqual(await p.evaluate(() => game.dive.depth()), want, 'wrong picture at beat ' + i);
    // nothing to choose: one way on, one way back
    assert.strictEqual(await p.locator('#nav .btn:visible').count(), i ? 2 : 1); assert.strictEqual(await p.locator('input').count(), 0);
    if (i === 8) { await press('#back'); assert.strictEqual(await p.evaluate(() => game.state().at), 7); await press('#next'); await p.waitForFunction(() => game.state().at === 8 && !document.getElementById('next').hidden, null, { timeout: 45000 }); }
    const act = await p.evaluate(i => game.beats[i].act && game.beats[i].step, i); await press('#next');
    if (shots && (act === 6 || act === 10)) for (let k = 0; k < 4; k++) { await p.waitForTimeout(400); await snap('plunge'); }
  }
  await p.waitForSelector('#book:not([hidden])'); await snap('book'); const seen = new Set();
  for (let k = 0; k < 12; k++) { seen.add(await p.locator('#what').textContent()); await press('#more'); await press('#fwd'); }
  assert.strictEqual(seen.size, 12); await press('#leave'); assert.strictEqual(await p.evaluate(() => game.state().at), 0);
  await press('#name'); await press('#ch2'); assert.strictEqual(await p.locator('#name').textContent(), 'Load');
  assert.deepStrictEqual(errors, []); await b.close(); console.log(mode + ': went through both chapters, no errors');
})().catch(e => { console.error(e); process.exit(1); });
