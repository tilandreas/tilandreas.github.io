"""Shared by walk.py and extra.py: a headless Chrome that gets the built page straight from the repository."""
import os, pathlib

HERE = pathlib.Path(__file__).resolve().parent
SRC = HERE.parent                                   # _src/fplc-3d
REPO = SRC.parents[1]                               # the repository root, which is the root of the site
PAGE = 'http://local.test/virtual-lab/fplc-3d/'
THREE = REPO / 'virtual-lab' / 'fplc-3d' / 'three.min.js'
SHOTS = SRC / 'shots'
TYPES = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'}


def serve(route, request=None, block=()):
    """Answer a request with the file of that path in the repository. Other hosts, and any address containing a word in block, fail.
    Playwright calls a handler with the route and the request, so block has to be given by name."""
    u = route.request.url
    if any(word in u for word in block) or not u.startswith('http://local.test/'):
        return route.abort()
    rel = u[len('http://local.test/'):].split('?')[0].split('#')[0]
    if rel == '' or rel.endswith('/'):
        rel += 'index.html'
    f = (REPO / rel).resolve()
    if REPO in f.parents and f.is_file():
        return route.fulfill(body=f.read_bytes(), content_type=TYPES.get(f.suffix, 'application/octet-stream'))
    route.fulfill(status=404, body=b'not found')


def chrome(pw):
    """Chrome from the CHROME variable or the usual Linux path, otherwise the Chromium that Playwright installed."""
    exe = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
    return pw.chromium.launch(executable_path=exe, headless=True, args=['--no-sandbox']) if exe else pw.chromium.launch(headless=True)
