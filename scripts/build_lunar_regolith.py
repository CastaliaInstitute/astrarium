"""Bake a seamless, synthetic lunar soil material. R/G = slopes, B = reflectance.

Run with Python, NumPy and Pillow. This is local shading, separate from the
LRO imagery, regional elevation, and the height field used by the wheels.
"""
from pathlib import Path
import numpy as np
from PIL import Image

N = 1024
rng = np.random.default_rng(19690720)
freq = np.hypot(np.fft.fftfreq(N)[:, None], np.fft.rfftfreq(N))


def octave(wavelength):
    # Periodic band-limited random field, sampled without a duplicate border.
    field = np.fft.rfft2(rng.standard_normal((N, N)))
    q = wavelength * freq
    h = np.fft.irfft2(field * q**2 * np.exp(-q**2))
    return h / h.std()


height = np.zeros((N, N))
light = np.full_like(height, .55)
for period in (3, 7, 14, 29, 63, 120, 290):
    h = octave(period)
    height += h * period * .009
    light += .023 * h

# Overlapping small impact bowls, fractured rims and irregular basalt chips.
for count, rmin, rmax, stone in [(95, 9, 54, False), (1400, 2, 12, False),
                                 (640, 3, 11, True), (9500, .75, 3.5, True)]:
    for _ in range(count):
        cx, cy = rng.integers(N, size=2)
        r = rmin * (rmax/rmin)**(rng.random()**2)
        width = int(r*1.75)+2
        span = np.arange(-width, width+1)
        idx = np.ix_((span+cy)%N, (span+cx)%N)
        y, x = span[:, None]/r, span/r
        angle = np.arctan2(y, x) + rng.random()*6.28
        d = np.hypot(x, y*rng.uniform(.86, 1.23))
        d *= 1 + .06*np.cos(3*angle) + .04*np.sin(5*angle)
        if stone:
            profile = np.clip(1-d**2, 0, 1)**.67
            height[idx] += r*rng.uniform(.24, .76)*profile
            light[idx] += rng.uniform(-.29, .14)*profile - .22*np.exp(-((d-1)/.25)**2)
        else:
            bowl = np.clip(1-d*d, 0, 1)**1.55
            rim = np.exp(-((d-1)/.23)**2)
            height[idx] += r*rng.uniform(.4, 1.15)*(.107*rim-.24*bowl)
            light[idx] += .045*rim-.065*bowl

def slope(axis):
    return (np.roll(height, -1, axis)-np.roll(height, 1, axis))*.5


# Concavities receive less reflected light.
curvature = sum(np.roll(height, i, a)-height for a in (0, 1) for i in (-2, 2))
light -= np.clip(curvature*.063, -.04, .22)
data = np.stack([.5 + slope(1)*.4, .5 + slope(0)*.4, light], axis=-1)
out = Path(__file__).resolve().parents[1] / 'parent-pwa/lunar/soil.png'
Image.fromarray(np.uint8(np.clip(data*255+.5, 0, 255))).save(out)
