"""Serve the Ritz-Carlton Grand Cayman viewer on loopback.

Serves artifacts/ritz-carlton-grand-cayman with the repo's Three.js vendor
files mounted at /vendor. Run `python3 scripts/serve_ritz_grounds.py` and
open http://127.0.0.1:8735/.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

root = Path(__file__).resolve().parents[1]
site = root / 'artifacts/ritz-carlton-grand-cayman'
vendor = root / 'parent-pwa/vendor'


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=site, **kwargs)

    def translate_path(self, path):
        if path.startswith('/vendor/'):
            return str(vendor / path[len('/vendor/'):])
        return super().translate_path(path)


with ThreadingHTTPServer(('127.0.0.1', 8735), Handler) as server:
    print('Open http://127.0.0.1:8735/', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
