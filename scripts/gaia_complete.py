#!/usr/bin/env python3
"""Complete the existing Gaia DR3 CSV harvest where TAP capped rows at 3M.

Keeps verified-sized original sky tiles as hard links and recursively splits
larger tiles in right ascension until each TAP response fits safely under the
service result cap. Writes a complete parallel catalog to data/gaia_full/.
"""
import concurrent.futures as cf
import os
import re
import threading
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, ".."))
SRC = os.path.join(ROOT, "data", "gaia")
DST = os.path.join(ROOT, "data", "gaia_full")
TAP = "https://gea.esac.esa.int/tap-server/tap"
COLS = "ra,dec,parallax,pmra,pmdec,phot_g_mean_mag,bp_rp"
MAG_BANDS = [(0.0, 8.0), (8.0, 10.0), (10.0, 12.0), (12.0, 13.0),
             (13.0, 14.0), (14.0, 15.0), (15.0, 16.0), (16.0, 17.0),
             (17.0, 18.0), (18.0, 19.0), (19.0, 20.0), (20.0, 21.0),
             (21.0, 22.5)]
DEC_BANDS = [(-90.0, -30.0), (-30.0, 30.0), (30.0, 90.0)]
RA_STEPS = 12
SAFE_ROWS = 2_500_000
WORKERS = int(os.environ.get("GAIA_WORKERS", "6"))
lock = threading.Lock()
stats = {"roots": 0, "linked": 0, "downloaded": 0, "rows": 0, "failed": 0}


def tile_name(g0, g1, r0, r1, d0, d1):
    return f"g{g0:g}-{g1:g}_ra{r0:g}-{r1:g}_dec{d0:g}-{d1:g}.csv"


def request(url, data=None, headers=None, timeout=180):
    req = urllib.request.Request(url, data=data, headers=headers or {}, method="POST" if data else "GET")
    return urllib.request.urlopen(req, timeout=timeout)


def count_rows(g0, g1, r0, r1, d0, d1):
    q = (f"SELECT COUNT(*) AS n FROM gaiadr3.gaia_source WHERE phot_g_mean_mag IS NOT NULL "
         f"AND phot_g_mean_mag >= {g0} AND phot_g_mean_mag < {g1} "
         f"AND ra >= {r0} AND ra < {r1} AND dec >= {d0} AND dec < {d1}")
    params = urllib.parse.urlencode({"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "QUERY": q})
    for attempt in range(6):
        try:
            with request(f"https://gea.esac.esa.int/tap-server/tap/sync?{params}", timeout=300) as r:
                rows = r.read().decode("utf-8").strip().splitlines()
            return int(rows[1].strip())
        except Exception:
            if attempt == 5:
                raise
            time.sleep(3 * (attempt + 1))


def fetch_async(g0, g1, r0, r1, d0, d1, path, expected):
    q = (f"SELECT {COLS} FROM gaiadr3.gaia_source WHERE phot_g_mean_mag IS NOT NULL "
         f"AND phot_g_mean_mag >= {g0} AND phot_g_mean_mag < {g1} "
         f"AND ra >= {r0} AND ra < {r1} AND dec >= {d0} AND dec < {d1}")
    body = urllib.parse.urlencode({"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv",
                                   "METHOD": "ASYNCHRONOUS", "QUERY": q}).encode()
    for attempt in range(6):
        try:
            with request(f"{TAP}/async", body, timeout=180) as r:
                loc = r.headers.get("Location")
                response = r.read().decode("utf-8", "replace") if not loc else ""
            if not loc:
                m = re.search(r"<uws:jobId>(?:<!\[CDATA\[)?([^<\]]+)", response)
                if not m:
                    raise RuntimeError("TAP response did not include a job ID")
                loc = f"{TAP}/async/{m.group(1).strip()}"
            request(loc + "/phase", b"PHASE=RUN", {"Content-Type": "application/x-www-form-urlencoded"}).close()
            start = time.time()
            while time.time() - start < 7200:
                with request(loc + "/phase", timeout=90) as r:
                    phase = r.read().decode().strip()
                if phase == "COMPLETED":
                    tmp = path + ".tmp"
                    with request(loc + "/results/result", timeout=1800) as r, open(tmp, "wb") as f:
                        while True:
                            chunk = r.read(1 << 20)
                            if not chunk:
                                break
                            f.write(chunk)
                    with open(tmp, "rb+") as f:
                        f.seek(0, os.SEEK_END)
                        size = f.tell()
                        f.seek(max(0, size - 1))
                        final_nl = f.read(1) == b"\n"
                        f.seek(0)
                        actual = sum(chunk.count(b"\n") for chunk in iter(lambda: f.read(8 << 20), b"")) - 1
                    if not final_nl:
                        actual += 1
                    if actual != expected:
                        os.unlink(tmp)
                        raise RuntimeError(f"expected {expected:,} rows, got {actual:,}")
                    os.replace(tmp, path)
                    return
                if phase in ("ERROR", "ABORTED"):
                    raise RuntimeError(f"TAP job {phase}")
                time.sleep(15 if time.time() - start < 300 else 45)
            raise TimeoutError("TAP job exceeded two hours")
        except Exception:
            if attempt == 5:
                raise
            time.sleep(10 * (attempt + 1))


def process_tile(g0, g1, r0, r1, d0, d1, root=False):
    n = count_rows(g0, g1, r0, r1, d0, d1)
    name = tile_name(g0, g1, r0, r1, d0, d1)
    path = os.path.join(DST, name)
    if n <= SAFE_ROWS:
        if not os.path.exists(path):
            old = os.path.join(SRC, name)
            if root and os.path.isfile(old):
                os.link(old, path)
                with lock:
                    stats["linked"] += 1
                    stats["rows"] += n
            else:
                fetch_async(g0, g1, r0, r1, d0, d1, path, n)
                with lock:
                    stats["downloaded"] += 1
                    stats["rows"] += n
        return n
    # Split along RA; the half-open ranges cover the parent without overlap.
    mid = (r0 + r1) / 2.0
    left = process_tile(g0, g1, r0, mid, d0, d1)
    right = process_tile(g0, g1, mid, r1, d0, d1)
    return left + right


def run_root(job):
    g0, g1, r0, r1, d0, d1 = job
    try:
        count = process_tile(g0, g1, r0, r1, d0, d1, root=True)
        with lock:
            stats["roots"] += 1
            done = stats["roots"]
        print(f"[{done}/468] G={g0:g}-{g1:g}, RA={r0:g}-{r1:g}, Dec={d0:g}-{d1:g}: {count:,} rows", flush=True)
    except Exception as e:
        with lock:
            stats["roots"] += 1
            stats["failed"] += 1
            done = stats["roots"]
        print(f"[{done}/468] FAILED G={g0:g}-{g1:g}, RA={r0:g}-{r1:g}, Dec={d0:g}-{d1:g}: {e}", flush=True)


def main():
    os.makedirs(DST, exist_ok=True)
    jobs = [(g0, g1, i * 30.0, (i + 1) * 30.0, d0, d1)
            for g0, g1 in MAG_BANDS for i in range(RA_STEPS) for d0, d1 in DEC_BANDS]
    print(f"Completing {len(jobs)} Gaia DR3 tiles with {WORKERS} workers; output {DST}", flush=True)
    with cf.ThreadPoolExecutor(max_workers=WORKERS) as ex:
        list(ex.map(run_root, jobs))
    print("DONE", stats, flush=True)
    if stats["failed"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
