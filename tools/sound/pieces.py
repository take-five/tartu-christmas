"""Builds the recordings of the street scenes: python -I pieces.py <folder with the recordings> <repository>

Writes public/music/<name>.mp4 and src/scenes/music/pieces.json. The recordings and their licences are in sources.md.
decode.mjs makes the .s16 files. macOS is needed, because `afconvert` writes the AAC files.
pieces.json has the length in seconds, the loudness in steps of 0.2 s as digits from 0 to 9, and the times of the notes.
The hands and the mouths of the people move with these numbers, so the browser does not have to measure the music.
"""
import json
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np
from scipy.signal import resample_poly

RATE = 48000
STEP = 0.2
# Quiet time at both ends. A decoder can shift the sound by some milliseconds.
EDGE = 0.3
QUIET = 10 ** (-50 / 20)
# `gap` is the shortest time between two notes that a hand shows.
PIECES = {
    'rose': {'file': 'rose.s16', 'bits': 32000, 'gap': 0.55},
    'bourree': {'file': 'garner7.s16', 'bits': 24000, 'gap': 0.13},
}


def trimmed(x):
    loud = np.flatnonzero(np.abs(x) > QUIET)
    edge = int(EDGE * RATE)
    x = x[max(0, loud[0] - edge) : loud[-1] + edge].copy()
    ramp = np.linspace(0, 1, edge // 2)
    x[: len(ramp)] *= ramp
    x[-len(ramp) :] *= ramp[::-1]
    return x


def notes(x, gap):
    """Times where many tones become louder at once."""
    y = resample_poly(x, 1, 3)
    size, hop = 1024, 160
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(y, (size // 2, size // 2)), size)[::hop]
    power = np.log1p(200 * np.abs(np.fft.rfft(frames * np.hanning(size), axis=1)))
    ahead = 4
    rise = np.maximum(0, power[ahead:] - power[:-ahead]).sum(1)
    seconds = (np.arange(len(rise)) + ahead / 2) * hop / 16000
    reach = int(gap * 16000 / hop / 2)
    around = np.convolve(rise, np.ones(81) / 81, 'same')
    found = []
    for i in range(1, len(rise) - 1):
        near = rise[max(0, i - reach) : i + reach + 1]
        if rise[i] == near.max() and rise[i] > 1.25 * around[i] and (not found or seconds[i] - found[-1] >= gap):
            found.append(float(seconds[i]))
    return [round(t, 2) for t in found]


def loudness(x):
    n = int(STEP * RATE)
    rms = np.array([np.sqrt(np.mean(x[i : i + n] ** 2)) for i in range(0, len(x), n)])
    top = np.percentile(rms, 95)
    return ''.join(str(int(min(9, round(9 * v / top)))) for v in rms)


def encode(x, bits, output):
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'piece.wav'
        with wave.open(str(path), 'wb') as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(RATE)
            f.writeframes((x * 32767).astype('<i2').tobytes())
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aach', '-b', str(bits), '-q', '127', str(path), str(output)], check=True)


source, root = Path(sys.argv[1]), Path(sys.argv[2])
(root / 'public/music').mkdir(exist_ok=True)
(root / 'src/scenes/music').mkdir(exist_ok=True)
index = {}
for name, piece in PIECES.items():
    x = trimmed(np.fromfile(source / piece['file'], '<i2').reshape(-1, 2).mean(1) / 32768)
    # The pieces get one loudness, and the scenes set how loud each one is in the city.
    x *= min(10 ** (-18 / 20) / np.sqrt(np.mean(x**2)), 0.89 / np.abs(x).max())
    output = root / 'public/music' / f'{name}.mp4'
    encode(x, piece['bits'], output)
    index[name] = {'seconds': round(len(x) / RATE, 2), 'step': STEP, 'loud': loudness(x), 'notes': notes(x, piece['gap'])}
    rms = 20 * np.log10(np.sqrt(np.mean(x**2)))
    print(f"{name}: {len(x) / RATE:.1f} s, {output.stat().st_size / 1e6:.2f} MB, {rms:.1f} dB, {len(index[name]['notes'])} notes")
(root / 'src/scenes/music/pieces.json').write_text(json.dumps(index, separators=(',', ':')) + '\n')
