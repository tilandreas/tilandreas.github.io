/* Nothing may need scrolling or be cut off: every beat, every ice picture and every sources page, at the sizes of
   small and large phones, a phone on its side, a tablet and a desktop.   node test/fit.js   (build first; no 3D needed) */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const three = fs.readFileSync(path.join(root, '../fplc-3d/node_modules/three/build/three.min.js')), font = fs.readFileSync(path.join(root, '../../assets/fonts/outfit-latin.woff2'));
const SIZES = [[320, 480], [360, 560], [375, 553], [390, 664], [430, 800], [640, 320], [740, 340], [844, 390], [720, 700], [1280, 720]], cors = { 'access-control-allow-origin': '*' };
(async () => {
  const b = await chromium.launch(); let bad = 0;
  const todo = SIZES.slice();
  await Promise.all([1, 2, 3].map(async () => { for (let size; (size = todo.shift());) {                 // three at a time
    const [width, height] = size;
    const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce' }); p.on('pageerror', e => { bad++; console.log(e.stack); });
    await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t) { return /webgl/.test(t) ? null : g.apply(this, arguments); }; });
    await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://local')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(root + '/dist/index.html') }); if (u.includes('three.min')) return r.fulfill({ contentType: 'text/javascript', headers: cors, body: three }); if (u.includes('googleapis')) return r.fulfill({ contentType: 'text/css', body: '@font-face{font-family:Outfit;font-weight:100 900;src:url(https://f.test/o.woff2)}' }); if (u.includes('f.test')) return r.fulfill({ contentType: 'font/woff2', headers: cors, body: font }); return r.abort(); });
    await p.goto('http://local.test/'); await p.waitForSelector('body.ready'); await p.evaluate(() => document.fonts.ready);
    const out = await p.evaluate(async () => {
      const wrong = [], $ = id => document.getElementById(id), W = innerWidth, H = innerHeight;
      function look(where, scope) {
        const all = [...scope.querySelectorAll('button, p, figure, figcaption, h1, h2, b, span, svg')].filter(e => e.getClientRects().length);
        for (const e of all) { const r = e.getBoundingClientRect(); if (r.left < -0.5 || r.top < -0.5 || r.right > W + 0.5 || r.bottom > H + 0.5) wrong.push(`${where}: ${e.id || e.tagName} is off the screen (${Math.round(r.left)} ${Math.round(r.top)} ${Math.round(r.right)} ${Math.round(r.bottom)})`); if (e.tagName !== 'svg' && e.scrollWidth > e.clientWidth + 1 && e.clientWidth) wrong.push(`${where}: "${e.textContent.slice(0, 40)}" is cut off`); if (e.tagName === 'BUTTON' && r.height < 44) wrong.push(`${where}: ${e.id} is too low to tap`); }
        for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) wrong.push(`${where}: ${e.tagName} scrolls`);
      }
      for (const b of game.beats) { const i = b.i; game.show(i, true); if (b.dive) await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(f)))); look('beat ' + i, document.body); if (b.dive && !b.pair) { const q = $('pc').getBoundingClientRect(), u = $('ui').getBoundingClientRect(); if ((q.bottom > u.top + 1 && q.right > u.left + 1) || q.top < $('top').getBoundingClientRect().bottom - 1) wrong.push(`beat ${i}: the program is covered`); if (Math.abs(q.height - game.dive.look().side - $('pctop').offsetHeight - $('tools').offsetHeight) > 3) wrong.push(`beat ${i}: the program window has the wrong height`); } const free = $('ui').getBoundingClientRect().top - $('top').getBoundingClientRect().bottom; if (free < (W > H || $('cards').className === 'big' ? 0   /* there the cards are the picture */ : H * 0.2)) wrong.push(`beat ${i}: only ${Math.round(free)} px left for the room`); }
      $('open').click(); $('ice').click(); for (let k = 0; k < 27; k++) { look('ice ' + k, $('book')); if ($('frame').offsetWidth < 130) wrong.push('ice picture is tiny'); $('fwd').click(); } $('leave').click();
      $('open').click(); look('menu', $('menu')); $('shutMenu').click();
      $('open').click(); $('about').click(); for (const t of $('tabs').children) { t.click(); look('sources ' + t.textContent, $('sources')); }
      return wrong;
    });
    bad += out.length; console.log(`${width} x ${height}: ${out.length ? out.slice(0, 8).join('\n   ') : 'fits'}`); await p.close();
  } }));
  await b.close(); process.exit(bad ? 1 : 0);
})();
