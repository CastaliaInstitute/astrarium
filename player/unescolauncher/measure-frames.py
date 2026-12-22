"""Read Android presentation timestamps for a running UNESCO flight. No device changes."""
import os
import argparse
import csv
import re
import shlex
import subprocess
import time

def shell(serial, command):
    return subprocess.check_output(['adb', '-P', os.environ.get('ANDROID_ADB_SERVER_PORT','5038'), '-s', serial, 'shell', command], text=True, timeout=8)

def layers(serial):
    names = shell(serial, 'dumpsys SurfaceFlinger --list')
    activity = r'institute\.castalia\.astrarium\.unesco/institute\.castalia\.astrarium\.unesco\.SimulatorActivity'
    result = {}
    for label, pattern in [('native', r'SurfaceView\[' + activity + r'\]\(BLAST\)#\d+'),
                           ('overlay', activity + r'#\d+')]:
        matches = re.findall(r'^(?:RequestedLayerState\{)?(' + pattern + r')(?= |\}|$)', names, re.M)
        if not matches:
            # Android 11 on HY320 labels surfaces without BLAST wrappers.
            prefix = 'SurfaceView - ' if label == 'native' else ''
            matches = re.findall('^' + prefix + activity + r'#\d+$', names, re.M)
        if len(matches) != 1:
            raise SystemExit(f'Expected one active {label} layer, found {matches}')
        result[label] = matches[0]
    return result

def timestamps(serial, name):
    output = shell(serial, 'dumpsys SurfaceFlinger --latency ' + shlex.quote(name))
    for line in output.splitlines()[1:]:
        fields = line.split()
        if len(fields) == 3 and 0 < int(fields[1]) < 2**63-1:
            yield int(fields[1])

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('serial')
    parser.add_argument('csv')
    parser.add_argument('--seconds', type=int, default=30)
    parser.add_argument('--report-every', type=int, default=0, metavar='SECONDS',
                        help='Print native presentation rate and longest pause per complete window')
    args = parser.parse_args()
    targets = layers(args.serial)
    frames = {key:set() for key in targets}
    # Use a shared device clock interval so stalls at either boundary count.
    def now():
        return int(float(shell(args.serial, 'cat /proc/uptime').split()[0])*1e9)
    start = now()
    window = args.report_every * 1_000_000_000
    boundary = start
    deadline = time.monotonic()+args.seconds
    while True:
        remaining = deadline-time.monotonic()
        time.sleep(max(0,min(0.8,remaining)))
        for label, name in targets.items():
            frames[label].update(timestamps(args.serial,name))
        if window > 0:
            # SurfaceFlinger reports presentation fences slightly after the
            # device clock passes the boundary. Wait for a later native frame.
            latest = max(frames['native'], default=start)
            while boundary + window <= latest:
                end_window = boundary + window
                presented = sorted(t for t in frames['native'] if boundary < t <= end_window)
                edges = [boundary, *presented, end_window]
                pause = max(b-a for a,b in zip(edges,edges[1:])) / 1e6
                print(f'{(end_window-start)/1e9:.0f}s  {len(presented)/args.report_every:.1f} FPS'
                      f'  longest gap in window {pause:.1f} ms', flush=True)
                boundary = end_window
        if remaining <= 0:
            break
    end = now()
    if layers(args.serial) != targets:
        raise SystemExit('Layers changed during capture. Repeat after the activity stabilizes.')
    with open(args.csv,'w',newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['layer','present_ns','elapsed_ms','interval_ms'])
        for label, name in targets.items():
            frames[label].update(timestamps(args.serial,name))
            values = sorted(t for t in frames[label] if start <= t <= end)
            gaps = []
            for i,t in enumerate(values):
                if i:
                    gaps.append((t-values[i-1])/1e6)
                writer.writerow([label,t,(t-start)/1e6,gaps[-1] if i else ''])
            if not gaps and label=='overlay':
                print(f'overlay: {len(values)} updates, no interval to measure')
                continue
            if not gaps:
                raise SystemExit(f'Insufficient presentation data for {label}')
            gaps.sort()
            print(f'{label}: {len(values)} frames, {len(values)*1e9/(end-start):.2f} FPS, '
                  f'p95 {gaps[int(.95*len(gaps))]:.1f} ms, max {max(gaps):.1f} ms')
            if label == 'native':
                pauses = [(round((b-start)/1e9, 2), round((b-a)/1e6))
                          for a,b in zip(values, values[1:]) if b-a >= 100_000_000]
                print(f'{len(pauses)} native gaps of at least 100 ms. '
                      f'First ten (end seconds, duration ms) {pauses[:10]}')

if __name__ == '__main__':
    main()
