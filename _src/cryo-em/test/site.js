/* Serves the page to the tests as the website does: virtual-lab/cryo-em/ and the files it asks for, straight from the
   repository. With ONE=1 the tests run on the single file for a private artifact, dist/index.html. */
const fs = require('fs'), path = require('path'), repo = path.join(__dirname, '../../..'), one = process.env.ONE;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }, open = { 'access-control-allow-origin': '*' };
const three = fs.readFileSync(path.join(repo, 'virtual-lab/fplc-3d/three.min.js')), font = fs.readFileSync(path.join(repo, 'assets/fonts/outfit-latin.woff2'));
exports.url = 'http://local.test/virtual-lab/cryo-em/';
exports.serve = page => page.route('**/*', r => {
  const u = new URL(r.request().url());
  if (u.host === 'local.test') {
    const file = one && u.pathname === '/virtual-lab/cryo-em/' ? path.join(__dirname, '../dist/index.html') : path.join(repo, u.pathname + (u.pathname.endsWith('/') ? 'index.html' : ''));
    return fs.existsSync(file) ? r.fulfill({ contentType: TYPE[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) }) : r.fulfill({ status: 404, body: '' });
  }
  if (!one) { console.log('the page asks another server: ' + u.href); process.exitCode = 1; return r.abort(); }
  if (u.href.includes('three.min.js')) return r.fulfill({ contentType: TYPE['.js'], headers: open, body: three });
  if (u.host === 'fonts.googleapis.com') return r.fulfill({ contentType: 'text/css', body: '@font-face{font-family:Outfit;font-weight:100 900;src:url(https://f.test/o.woff2)}' });
  return u.host === 'f.test' ? r.fulfill({ contentType: TYPE['.woff2'], headers: open, body: font }) : r.abort();
});
