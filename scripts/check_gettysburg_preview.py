"""Validate the silent viewer preview, including decoded image content per shot."""
from pathlib import Path
import sys
import json
import subprocess

import numpy as np


def check(path):
    info = subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(path)
    ])
    stream, = json.loads(info)['streams']
    assert stream['codec_type'] == 'video' and stream['codec_name'] == 'h264'
    assert (stream['width'], stream['height']) == (1280, 720)
    duration=26 if path.stem=='moments' else 37
    assert stream['avg_frame_rate'] == '24/1' and float(stream['duration']) == duration
    frames = subprocess.check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(path),
        '-vf', 'scale=320:180', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'
    ])
    decoded = np.frombuffer(frames, np.uint8).reshape((24*duration, 180, 320))
    # Omit the caption area when checking for blank frames or frozen scenes.
    image = decoded[:, 8:151, 12:-12].astype(np.int16)
    assert np.all(image.std(axis=(1, 2)) > 9)
    shots = [
        ('Oak Ridge',0,3),('Horse and wagon',3,6),('Through town',6,10),
        ('York Street',10,13),('Residents',13,16),('Leister farm',16,19),
        ('Earthworks',19,22),('Two soldiers',22,25),('Ridge panorama',25,28),
        ('Across the fields',28,33),('Brian farm',33,37)
    ]
    if path.stem == 'moments':
        shots = [(f'Period {i+1}',2*i,2*i+2) for i in range(13)]
    for title, start, _ in shots[1:]:
        delta = np.abs(image[start*24]-image[start*24-1])
        assert (delta>8).sum()>600, f'Missing scene change at {title}'
    for title, start, end in shots:
        shot = image[start*24:end*24]
        # Compare images separated by half a second to catch a frozen clock.
        change = np.abs(shot[12:]-shot[:-12]).max(axis=0)
        moving = int((change > 10).sum())
        assert moving > 100, f'No meaningful change in {title}'
        print(title, moving, 'changed pixels')
    print(f'Verified {duration*24} frames, H.264 1280x720, 24 fps, no audio stream')


if __name__ == '__main__':
    name='moments.mp4' if '--moments' in sys.argv else 'preview.mp4'
    check(Path(__file__).resolve().parents[1]/'artifacts/gettysburg'/name)
