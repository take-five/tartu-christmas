"""Builds public/sound.bin: python -I build.py <folder with the recordings> <output file>

The recordings and their licences are in sources.md. macOS is needed, because `afconvert` writes the AAC files.
The file starts with the length of a JSON list as uint32. The list has the place of each sound after it.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import numpy as np
import soundfile
from scipy.signal import resample_poly

from murmur import murmur
from synth import RATE, band, doors, kannel, pink

# A decoder can shift the sound by some milliseconds. A loop has this much of itself on both sides, and stays correct.
SPARE = 0.15
# Quiet time before each short sound, for the same reason.
LEAD = 0.05

source, output = Path(sys.argv[1]), Path(sys.argv[2])


def read(name):
    x, rate = soundfile.read(source / name, always_2d=True)
    return resample_poly(x.mean(1), RATE, rate)


def closed(x, seconds, fade=0.4):
    """Cuts a loop. Its length is the one where the end is most similar to the start, and the two are blended."""
    f = int(fade * RATE)
    near = np.arange(int((seconds - 0.25) * RATE), int((seconds + 0.25) * RATE))
    head = x[:f] / np.linalg.norm(x[:f])
    likeness = [np.dot(head, x[n : n + f]) / np.linalg.norm(x[n : n + f]) for n in near]
    n = near[int(np.argmax(likeness))]
    r = max(0, max(likeness))
    t = np.linspace(0, 1, f)
    # Equal loudness in the blend, for parts that are alike by `r`.
    mix = 1 / np.sqrt(t**2 + (1 - t) ** 2 + 2 * r * t * (1 - t))
    loop = x[:n].copy()
    loop[:f] = (x[:f] * t + x[n : n + f] * (1 - t)) * mix
    print(f'  loop of {n / RATE:.2f} s, likeness {r:.2f}')
    return loop


def level(x, decibels):
    return x * (10 ** (decibels / 20) / np.sqrt(np.mean(x**2)))


def tame(x, crest=6):
    """Single splashes are louder than the rest by 25 dB. They become rounder, at most `crest` times the usual loudness."""
    limit = crest * np.sqrt(np.mean(x**2))
    return limit * np.tanh(x / limit)


def strikes(x, starts, length, before=0.008):
    """Single sounds of a recording at the same loudness."""
    out = []
    for s in starts:
        a = int((s - before) * RATE)
        y = x[a : a + int(length * RATE)].copy()
        fade = int(0.12 * RATE)
        y[:80] *= np.linspace(0, 1, 80)
        y[-fade:] *= np.linspace(1, 0, fade) ** 2
        out.append(y)
    return out


def onsets(x, count, gap=0.45):
    size = RATE // 100
    e = np.sqrt(np.convolve(x**2, np.ones(size) / size, 'same'))
    limit, i, found = 4 * np.median(e), 0, []
    while i < len(e) and len(found) < count:
        if e[i] > limit:
            found.append((i / RATE, e[i : i + int(0.3 * RATE)].max()))
            i += int(gap * RATE)
        else:
            i += 1
    return found


def steps(x, count, length):
    """The steps that are nearest to the usual loudness."""
    found = onsets(x, 200)[1:-1]
    usual = np.median([e for _, e in found])
    best = sorted(sorted(found, key=lambda f: abs(np.log(f[1] / usual)))[:count])
    return strikes(x, [s for s, _ in best], length)


def snow(count, length):
    out = []
    for path in sorted((source / 'snow').rglob('*gravel_and_ice_*.flac')):
        x = band(read(path.relative_to(source)), 60)
        start = np.argmax(abs(x) > 0.1 * abs(x).max()) / RATE
        crest = abs(x).max() / np.sqrt(np.mean(x**2))
        # Hard knocks come from stones below the snow.
        out.append((crest, np.concatenate([np.zeros(RATE // 10), x, np.zeros(RATE // 2)]), start + 0.1))
    return [strikes(x, [s], length)[0] for _, x, s in sorted(out, key=lambda o: o[0])[:count]]


def even(parts, decibels, peak=0.85):
    """The same loudness for all parts, but no peak above the limit."""
    out = []
    for x in parts:
        n = min(len(x), int(0.2 * RATE))
        y = x * (10 ** (decibels / 20) / np.sqrt(np.mean(x[:n] ** 2)))
        out.append(y * min(1, peak / abs(y).max()))
    return out


def loop(name, x, bits):
    spare = int(SPARE * RATE)
    return dict(name=name, loop=[SPARE, SPARE + len(x) / RATE], bits=bits, x=np.concatenate([x[-spare:], x, x[:spare]]))


def row(name, parts, bits, **more):
    """Short sounds in one file, one every `every` seconds."""
    length = max(len(p) for p in parts) / RATE
    every = round(length + 2 * LEAD, 3)
    x = np.zeros(int(len(parts) * every * RATE) + RATE // 10)
    for k, p in enumerate(parts):
        at = int((k * every + LEAD) * RATE)
        x[at : at + len(p)] = p
    return dict(name=name, row=dict(count=len(parts), every=every, lead=LEAD, length=length), bits=bits, x=x, **more)


NOTES = list(range(43, 84, 4))

voices, tracks = murmur(source / 'fleurs', 22, 26, 7)
fewer, few_tracks = murmur(source / 'fleurs', 17, 18, 11)
sounds = [
    loop('murmur', level(voices, -20), 40000),
    loop('murmur2', level(fewer, -20), 40000),
    row('snow', even(snow(8, 0.42), -20), 48000),
    row('paving', even(steps(band(read('1318.wav'), 110, 6000), 7, 0.26), -24), 48000),
    row('wood', even(steps(band(read('1845.wav'), 60), 7, 0.36), -22), 48000),
    loop('engine', level(closed(band(read('1145.wav'), 35, 5000)[4 * RATE :], 6), -20), 48000),
    loop('water', level(closed(tame(band(read('1444.wav'), 260)[104 * RATE : 117 * RATE]), 12), -24), 40000),
    loop('noise', level(pink(7 * RATE), -20), 40000),
    row('bell', even([band(strikes(read('3446.wav'), [0.09], 7.2)[0], 90)], -14, 0.8), 40000),
    row('doors', even([doors(False), doors(True)], -18), 40000),
    row('kannel', even([kannel(n, 2.7) for n in NOTES], -17), 40000, notes=NOTES),
]


def dominance(tracks):
    """How much louder than all others together the loudest voice is, in dB, in 95 % of all moments."""
    size = RATE // 4
    n = tracks.shape[1] // size
    power = np.mean(tracks[:, : n * size].reshape(len(tracks), n, size) ** 2, axis=2) + 1e-12
    top = power.max(axis=0)
    return 10 * np.log10(np.quantile(top / (power.sum(axis=0) - top), 0.95))


print(f'loudest voice against all others: {dominance(tracks):.1f} dB and {dominance(few_tracks):.1f} dB')
index, data = [], b''
with tempfile.TemporaryDirectory() as folder:
    for sound in sounds:
        x, bits = sound.pop('x'), sound.pop('bits')
        wav, aac = Path(folder) / 'x.wav', Path(folder) / 'x.m4a'
        soundfile.write(wav, x, RATE, subtype='FLOAT')
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', str(bits), '-q', '127', '-s', '0', wav, aac], check=True)
        packed = aac.read_bytes()
        index.append({**sound, 'at': len(data), 'size': len(packed)})
        data += packed
        rms = 20 * np.log10(np.sqrt(np.mean(x**2)))
        print(f"{sound['name']:8} {len(x) / RATE:5.1f} s {len(packed) / 1000:6.1f} kB  rms {rms:5.1f} dB  peak {abs(x).max():.2f}")
head = json.dumps(index).encode()
output.write_bytes(np.uint32(len(head)).tobytes() + head + data)
print(f'{output}: {output.stat().st_size / 1000:.0f} kB')
