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
  let n = 0, quiet = false; fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
  const snap = async name => { if (shots && !quiet) await p.screenshot({ path: path.join(root, 'shots', `${mode}-${String(++n).padStart(2, '0')}-${name}.png`) }); };
  const click = t => p.locator('#panel button, #screen button', { hasText: t }).first().evaluate(e => { if (e.disabled || !e.offsetWidth) throw new Error('not usable: ' + e.textContent); e.click(); });
  const step = s => p.waitForFunction(x => game.state().step === x, s, { timeout: 180000 });
  const still = async () => { if (mode !== 'no3d') await p.waitForFunction(() => !game.room.busy(), null, { timeout: 120000 }); };
  const set = async (id, v) => p.locator('#' + id).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input')); }, v);
  const wide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sideways scroll');
  const small = async () => { const s = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetWidth && b.offsetHeight < 40).map(b => b.textContent)); assert.deepStrictEqual(s, []); };
  await p.goto('http://local.test/'); await p.waitForSelector('body.ready', { timeout: 60000 });
  await p.evaluate(s => { if (game.room.ok) { game.room.speed = s ? 5 : 15; if (!s) { game.room.lighter(); game.room.lighter(); } } }, shots);
  await p.waitForTimeout(800); await snap('room'); await small(); await wide();
  const cool = async () => { await p.waitForFunction(() => game.state().eth < -176, null, { timeout: 60000, polling: 50 }); await click('Hold at'); await snap('ethane'); await click('Use this ethane'); };
  const freezeIt = async (check) => { await step('sample'); await still(); await snap('sample'); await click('Add 3'); if (shots && mode === 'desktop') { await p.waitForTimeout(1500); await snap('pipette'); } await step('freeze'); await click('Blot and plunge');
    if (shots && mode === 'desktop' && !check && n < 12) for (let i = 0; i < 8; i++) { await p.waitForTimeout(250); await snap('plunge'); }
    await step('store'); await still(); await snap('store'); await click(check ? 'Lift it' : 'Low and quick'); await step('look'); };
  // the first grid: opening settings, straight through
  await click('Start'); await step('setup'); await still(); await snap('setup'); await wide(); await click('Use these'); await still(); await cool();
  await step('glow'); await still(); await snap('glow'); await click('Treat'); if (mode === 'desktop' && shots) { await p.waitForTimeout(500); await snap('plasma'); }
  await step('pick'); await still(); await snap('pick'); await click('By the rim'); await freezeIt();
  await wide(); await small(); await snap('result-thick'); await click('Ice too thick'); assert.ok(await p.locator('.told h3', { hasText: 'Right' }).count()); await p.waitForTimeout(900); assert.ok(await p.locator('.told h3').evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'the answer is out of sight'); await snap('told');
  // change one thing: longer blotting and damper air, and the game goes straight to the sample
  await click('Change the settings'); await step('setup'); await set('hum', 95); await set('blot', 3.5); await click('Use these'); await freezeIt();
  await click('Good ice'); assert.ok(await p.locator('.told h3', { hasText: 'worth keeping' }).count()); await snap('result-good');
  quiet = true; await p.evaluate(() => { if (game.room.ok) game.room.speed = 15; });
  // everything wrong at once
  await click('Freeze another'); await click('Start'); await set('hum', 50); await set('blot', 5); await click('Use these'); await click('Hold at'); await click('Use this ethane'); await step('glow'); await click('Skip'); await step('pick'); await still(); await click('In the middle'); await freezeIt(true);
  assert.deepStrictEqual(await p.evaluate(() => Model.freeze(game.state().runs[0]).found.map(f => f.id + ':' + f.step)), ['crystal:ethane', 'crystal:store', 'uneven:glow', 'broken:pick', 'dry:setup']);
  quiet = false; await click('Good ice'); assert.ok(await p.locator('.told h3', { hasText: 'Not quite' }).count()); assert.strictEqual(await p.locator('.cause').count(), 5); await snap('result-bad');
  // the practice round and the album
  await click('Compare with'); for (let i = 0; i < 6; i++) { await click(i % 2 ? 'Good: collect' : 'Bad: move'); if (!i) await snap('drill'); await click('Next image'); }
  await click('Look at all'); assert.strictEqual(await p.locator('.album figure').count(), 11); await wide(); await small();
  await snap('album');
  await click('Back to my grid'); assert.ok(await p.locator('.shots canvas').count() === 4);
  assert.deepStrictEqual(errors, []); await b.close(); console.log(mode + ': played three grids, no errors');
})().catch(e => { console.error(e); process.exit(1); });
