/* Plays the game in a headless Chromium.   node test/play.js [phone|desktop|calm|no3d] [shots]   (build first) */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), assert = require('assert');
const mode = process.argv[2] || 'desktop', shots = process.argv.includes('shots'), root = path.join(__dirname, '..');
const three = fs.readFileSync(path.join(root, '../fplc-3d/node_modules/three/build/three.min.js'));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const size = mode === 'phone' ? { width: 390, height: 780 } : { width: 1280, height: 780 };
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
  const click = async t => p.locator(await p.locator('#monitor').isVisible() ? '#screen button' : '#panel button', { hasText: t }).first().evaluate(e => e.click());
  const step = s => p.waitForFunction(x => game.state().step === x, s, { timeout: 30000 }).catch(async e => { throw new Error('never reached ' + s + ', still at ' + await p.evaluate(() => game.state().step) + ' ' + errors.join()); });
  const still = async () => { if (mode !== 'no3d') await p.waitForFunction(() => !game.room.busy(), null, { timeout: 60000 }); };
  const wide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll');
  const small = async () => { const s = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetWidth && b.offsetHeight < 40).map(b => b.textContent)); assert.deepStrictEqual(s, []); };
  await p.goto('http://local.test/'); await p.waitForSelector('body.ready', { timeout: 60000 });
  await p.evaluate(s => { if (game.room.ok) { game.room.speed = s ? 5 : 15; if (!s) { game.room.lighter(); game.room.lighter(); } } }, shots);
  await p.waitForTimeout(800); await snap('room'); await small(); await wide();
  const cool = async () => { await p.waitForFunction(() => game.state().eth < -176, null, { timeout: 60000, polling: 50 }); await click('Hold at'); await snap('ethane'); await click('Use this ethane'); };
  const freezeIt = async (check) => { await step('sample'); await still(); await snap('sample'); await click('Add 3'); if (shots && mode === 'desktop') { await p.waitForTimeout(1500); await snap('pipette'); } await step('freeze'); await click('Blot and plunge');
    if (shots && mode === 'desktop' && !check && n < 12) for (let i = 0; i < 8; i++) { await p.waitForTimeout(250); await snap('plunge'); }
    await step('store'); await still(); await snap('store'); await click(check ? 'Lift it' : 'Low and quick'); await step('look'); };
  const ids = ['start', 'setup', 'ethane', 'glow', 'pick', 'sample', 'freeze', 'store', 'look'];
  for (let i = 0; i < ids.length; i++) {
    await step(ids[i]); await still(); await wide(); await small();
    // nothing to choose: one way on, one way back, no sliders, and one gold label in the room
    assert.strictEqual(await p.locator('#foot .main').count(), 1); assert.strictEqual(await p.locator('#foot button').count(), i ? 2 : 1); assert.strictEqual(await p.locator('input').count(), 0);
    if (mode !== 'no3d') assert.strictEqual(await p.locator('.hot').count(), 1);
    if (ids[i] !== 'look') { const b = await p.locator('#text .badge').allTextContents(); assert.ok(b.includes('Good') && b.includes('Bad'), ids[i] + ' needs a good and a bad example'); }
    if (ids[i] === 'ethane') await p.waitForFunction(() => /Ready/.test(document.getElementById('text').textContent), null, { timeout: 20000 });
    await snap(ids[i]);
    if (ids[i] === 'glow') { await click('Back'); await step('ethane'); await click('Next'); await step('glow'); }
    if (ids[i] === 'sample') { await p.locator('.zoom').first().evaluate(e => e.click()); await snap('large'); await click('Back'); assert.ok(await p.locator('#monitor').isHidden()); }
    await p.locator('#foot .main').evaluate(e => e.click());
    if (shots && ids[i] === 'freeze') for (let k = 0; k < 4; k++) { await p.waitForTimeout(500); await snap('plunge'); }
  }
  assert.strictEqual(await p.locator('.shots canvas').count(), 4); await wide(); await small(); await snap('result');
  await click('Compare good'); assert.strictEqual(await p.locator('.album figure').count(), 11); await wide(); await small(); await click('Another example'); await snap('album');
  await click('Back to my grid'); await click('Start again'); await step('start');
  assert.deepStrictEqual(errors, []); await b.close(); console.log(mode + ': went through the whole protocol, no errors');
})().catch(e => { console.error(e); process.exit(1); });
