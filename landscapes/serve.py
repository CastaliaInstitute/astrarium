"""Serve only the landscape atlas and its Three.js dependencies on loopback."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parent
with TemporaryDirectory() as folder:
    public = Path(folder)
    (public / 'landscapes').symlink_to(root, target_is_directory=True)
    vendor = public / 'parent-pwa' / 'vendor'
    vendor.mkdir(parents=True)
    for name in ('three.module.js', 'three.core.js', 'THREE-LICENSE.txt'):
        (vendor / name).symlink_to(root.parent / 'parent-pwa' / 'vendor' / name)

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=folder, **kwargs)

    with ThreadingHTTPServer(('127.0.0.1', 8734), Handler) as server:
        print('Open http://127.0.0.1:8734/landscapes/', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
