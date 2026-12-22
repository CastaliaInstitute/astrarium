"""Read-only Astrolabe display state. Never request pixels or change the page."""
import threading
import time

PAGES = ('Explore','Fly','Drive','Map','Navigation','Science','Radio','Globe')


class Mirrors:
    def __init__(self):
        self.lock = threading.Lock()
        self.rows = {}

    def report(self, port, page, role, state, globe):
        state = state or {}
        gauges = state.get('instruments') or {}
        row = dict(page=PAGES[page] if 0 <= page < len(PAGES) else 'Explore',
                   role=role, scene=state.get('scene'), site=state.get('site'),
                   detail=state.get('detail'), prompt=state.get('prompt'),
                   choices=list((state.get('choices') or {}))[:4],
                   instruments={k: gauges[k] for k in ('speed','altitude','azimuth') if k in gauges},
                   globe={k: globe[k] for k in ('lat','lon','zoom','short') if k in globe})
        for key in ('lat','lon'):
            if key in row['globe']:
                row['globe'][key] = round(row['globe'][key] * 180 / 3.141592653589793, 4)
        with self.lock:
            self.rows[port] = time.monotonic(), row

    def snapshot(self, devices):
        with devices.lock:
            names = {row.get('port'): uid[-4:] for uid,row in devices.rows.items()}
        with self.lock:
            return dict(boards=[dict(row, id=names.get(port,port[-4:]))
                                for port,(seen,row) in sorted(self.rows.items())
                                if time.monotonic()-seen < 5])
