"""Builds public/hooves.bin: python -I hooves.py <folder with the recordings> <output file>

The recordings and their licences are in sources.md. The page loads the file when the carriage comes near.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import numpy as np
import soundfile
from scipy.signal import resample_poly

from pack import even, row, strikes, write
from synth import RATE, band

source, output = Path(sys.argv[1]), Path(sys.argv[2])
# Seconds of the steps that stand apart from the others and have little noise before them, on the side where the horse is nearer.
# On the soft path only the low thud of a hoof is used, because the page adds the sound of the snow.
STONE = {'file': 'fs182504.mp3', 'sides': [(0, [7.51, 7.77, 8.03, 8.83, 9.85, 10.11]), (1, [10.38, 11.9])], 'band': (120, None), 'length': 0.24}
SOFT = {'file': '1854.flac', 'sides': [(1, [0.11, 3.57, 6.37, 6.69, 9.56, 10.63, 18.71])], 'band': (45, 1400), 'length': 0.24}


def steps(recording):
    x, rate = soundfile.read(source / recording['file'], always_2d=True)
    out = []
    for side, seconds in recording['sides']:
        y = band(resample_poly(x[:, side], RATE, rate), *recording['band'])
        for at in seconds:
            near = abs(y[int((at - 0.03) * RATE) : int((at + 0.12) * RATE)])
            start = at - 0.03 + np.argmax(near > 0.15 * near.max()) / RATE
            out += strikes(y, [start], recording['length'])
    return out


write([row('stone', even(steps(STONE), -24), 48000), row('soft', even(steps(SOFT), -20), 40000)], output)
