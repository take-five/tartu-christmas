"""Builds the recordings of the street scenes: python -I pieces.py <folder with the recordings> <repository>

Writes public/music/<name>.mp4 and src/scenes/music/pieces.json. The recordings and their licences are in sources.md.
decode.mjs makes the .s16 files. macOS is needed, because `afconvert` writes the AAC files.
pieces.json has the length in seconds, the loudness in steps of 0.2 s as digits from 0 to 9, and the times of the notes.
The hands of the people move with these numbers, so the browser does not have to measure the music.
`slides` has the positions of the slide for each note, from 1 to 7, for the two trombones of the brass quartet.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import numpy as np
from scipy.signal import resample_poly

from recording import RATE, encode, trimmed

STEP = 0.2
# `gap` is the shortest time between two notes that a hand shows, and `trombones` the number of players with a slide.
PIECES = {
    'roseBrass': {'file': 'rose-brass.s16', 'bits': 32000, 'gap': 0.5, 'trombones': 2},
    'bourree': {'file': 'garner7.s16', 'bits': 24000, 'gap': 0.13},
}
# The usual position of the slide for each note of a tenor trombone from E2 to F4, as numbers of MIDI. It starts at E2 (40).
LOWEST = 40
POSITIONS = [7, 6, 5, 4, 3, 2, 1, 7, 6, 5, 4, 3, 2, 1, 5, 4, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1]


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


def tones(x, voices=4):
    """The notes that sound together, from the lowest one. The strongest note and its overtones go away before the next one is looked for."""
    size = 2**17
    power = np.abs(np.fft.rfft(x * np.hanning(len(x)), size))
    pitches = 440 * 2 ** ((np.arange(LOWEST, 80) - 69) / 12)
    near = lambda f: slice(int(f * 2 ** (-0.4 / 12) * size / RATE), int(f * 2 ** (0.4 / 12) * size / RATE) + 2)
    least = 0.06 * power.max()
    found = set()
    for _ in range(voices):
        strength = [sum(power[near(f * k)].max() * 0.84 ** (k - 1) for k in range(1, 9)) * (power[near(f)].max() > least) for f in pitches]
        best = int(np.argmax(strength))
        found.add(LOWEST + best)
        for k in range(1, 12):
            power[near(pitches[best] * k)] *= 0.05 if k == 1 else 0.25
    return sorted(found)


def slides(x, times, count):
    """One row of positions for each trombone, the higher one first. They play the lowest notes. The slides rest where the music is almost silent."""
    rows = [[1] * count]
    loud = np.percentile(np.abs(x), 95)
    for start, end in zip(times, [*times[1:], len(x) / RATE]):
        part = x[int((start + 0.08) * RATE) : int(min(end, start + 0.8) * RATE)]
        if np.percentile(np.abs(part), 95) < loud / 10:
            rows.append(rows[-1])
            continue
        low = [t for t in tones(part) if t - LOWEST < len(POSITIONS)][:count]
        now = [POSITIONS[t - LOWEST] for t in reversed(low)]
        rows.append(rows[-1][: count - len(now)] + now)
    return [''.join(map(str, row)) for row in zip(*rows[1:])]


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
    if 'trombones' in piece:
        index[name]['slides'] = slides(x, index[name]['notes'], piece['trombones'])
    rms = 20 * np.log10(np.sqrt(np.mean(x**2)))
    print(f"{name}: {len(x) / RATE:.1f} s, {output.stat().st_size / 1e6:.2f} MB, {rms:.1f} dB, {len(index[name]['notes'])} notes")
(root / 'src/scenes/music/pieces.json').write_text(json.dumps(index, separators=(',', ':')) + '\n')
