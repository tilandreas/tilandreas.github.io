/* A quick look at the 3D room: one small picture per place to stand.   node test/spots.js [spot ...]   (build first) */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const three = fs.readFileSync(path.join(root, '../fplc-3d/node_modules/three/build/three.min.js'));
const POSES = { room: [], freezer: [{ closed: 1, held: 1 }], ethane: [], glow: [], dish: [], side: [{ closed: 1, held: 1, drop: 1 }], grid: [{ closed: 1, held: 1, drop: 1 }], splash: [{ closed: 1, held: 1, pool: 1 }], pool: [{ closed: 1, held: 1, pool: 1 }], scope: [], station: [{}], clipper: [{}], cooled: [{ gear: 2 }, 'station'], clip: [{ gear: 2 }], clipped: [{ gear: 4 }, 'clip'], cassette: [{ gear: 5 }], cab: [{ gear: 6 }], docked: [{ gear: 8 }, 'scope'], inside: [{ gear: 8 }], beam: [{ gear: 9 }, 'inside'], pipette: [{ closed: 1, held: 1, drop: 1, pipette: 1 }, 'side'], pipette2: [{ closed: 1, held: 1, drop: 1, pipette: 1 }, 'freezer'], pipette3: [{ closed: 1, held: 1, drop: 1, pipette: 1 }, 'grid'] };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--ignore-gpu-blocklist'] }), want = process.argv.slice(2); fs.mkdirSync(root + '/shots', { recursive: true });
  const p = await b.newPage({ viewport: { width: 1000, height: 520 }, reducedMotion: 'reduce' }); p.on('pageerror', e => console.log(e.stack));
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http://local')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(root + '/dist/index.html') }); if (u.includes('three.min')) return r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: three }); return r.abort(); });
  await p.goto('http://local.test/'); await p.waitForSelector('body.ready');
  for (const s of want.length ? want : Object.keys(POSES)) {
    // draw a few frames, stop, and copy the canvas in the same frame it was drawn
    const url = await p.evaluate(([s, o]) => new Promise(done => {
      const r = game.room; r.paused = false; r.pose(o[0] || {}); r.set(o[1] || s); r.hot([]); if (s === 'dish') r.hover(); let n = 0;
      requestAnimationFrame(function f() { if (++n < 3) return requestAnimationFrame(f); const u = document.getElementById('gl').toDataURL('image/png'); r.paused = true; done(u); });
    }), [s, POSES[s]]);
    fs.writeFileSync(`${root}/shots/spot-${s}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
})();
