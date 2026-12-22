"""Read Reality View frame timing from the selected Android projector."""
import argparse
import subprocess
import statistics

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('-P', '--port', default='5037')
parser.add_argument('-s', '--serial')
args = parser.parse_args()
adb = ['adb', '-P', args.port]
if args.serial:
    adb.extend(['-s', args.serial])


def shell(command):
    return subprocess.check_output([*adb, 'shell', command], text=True).splitlines()


package = 'institute.castalia.astrarium.projector'
pid, = shell('pidof ' + package)
layers = shell('dumpsys SurfaceFlinger --list')
for layer in layers:
    if package not in layer or 'SurfaceView' not in layer or "'" in layer:
        continue
    # The second timestamp is actual presentation. Skip pending fences.
    rows = shell("dumpsys SurfaceFlinger --latency '" + layer + "'")
    times = [int(row.split()[1]) for row in rows if len(row.split()) == 3
             and row.split()[1].isdigit() and 0 < int(row.split()[1]) < 2**63-1]
    if len(times) < 10:
        continue
    gaps = sorted((b-a)/1e6 for a,b in zip(times, times[1:]))
    print(f'Presented {1000/statistics.mean(gaps):.2f} fps across {len(gaps)} intervals, '
          f'p95 {gaps[int(.95*len(gaps))]:.1f} ms, max {gaps[-1]:.1f} ms')
    break
else:
    print('No compositor timestamps available for the Astrarium surface.')
lines = shell(f'logcat -d --pid={int(pid)} -s RealityGL:I AstrariumLula:I |tail -60')
for line in lines:
    if any(mark in line for mark in ('Lula scene', 'Camera cue=', 'FPS draws=', 'Lula waiting')):
        print(line[6:18], line.partition(': ')[2])
