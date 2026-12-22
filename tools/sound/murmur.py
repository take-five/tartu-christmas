"""Many Estonian sentences at the same time, so that no sentence can be understood."""
import csv
from fractions import Fraction
from pathlib import Path

import numpy as np
import soundfile
from scipy.signal import resample_poly

from synth import RATE, band, random, room

LEVEL = 0.05


def clips(folder):
    """Paths of the clips by voice, FEMALE and MALE."""
    found = {'FEMALE': [], 'MALE': []}
    for part in ('dev', 'train'):
        with open(folder / f'{part}.tsv', encoding='utf-8') as file:
            for row in csv.reader(file, delimiter='\t', quoting=csv.QUOTE_NONE):
                path = folder / part / row[1]
                if path.exists():
                    found[row[-1]].append(path)
    return found


def speech(path, pace):
    """One sentence without its silent ends, at a common loudness. The pace also changes the pitch."""
    x, rate = soundfile.read(path, always_2d=True)
    share = Fraction(RATE / rate / pace).limit_denominator(160)
    x = band(resample_poly(x.mean(1), share.numerator, share.denominator), 140, 5000)
    size = RATE // 50
    frames = np.sqrt(np.mean(x[: len(x) // size * size].reshape(-1, size) ** 2, axis=1))
    loud = frames > 0.15 * np.quantile(frames, 0.95)
    first, last = np.flatnonzero(loud)[[0, -1]]
    x = x[first * size : (last + 1) * size] * (LEVEL / np.sqrt(np.mean(frames[loud] ** 2)))
    edge = RATE // 40
    x[:edge] *= np.linspace(0, 1, edge)
    x[-edge:] *= np.linspace(1, 0, edge)
    return x


def murmur(folder, seconds, voices, seed):
    """Returns the loop and each voice of it. Everything wraps around, so the end fits the start."""
    choose = np.random.default_rng(seed)
    found = clips(folder)
    size = int(seconds * RATE)
    tracks = []
    for k in range(voices):
        group = found['MALE' if k % 2 else 'FEMALE']
        track, at = np.zeros(size), choose.integers(size)
        pace, gain = choose.uniform(0.92, 1.1), 10 ** (choose.uniform(-5, 0) / 20)
        end = at + size
        while at < end - 2 * RATE:
            x = speech(group[choose.integers(len(group))], pace)[: end - at - RATE // 4]
            edge = min(len(x), RATE // 20)
            x[-edge:] *= np.linspace(1, 0, edge)
            np.add.at(track, np.arange(at, at + len(x)) % size, x * gain)
            at += len(x) + int(choose.uniform(0.3, 1.6) * RATE)
        tracks.append(track)
    dry = np.sum(tracks, axis=0)
    echo = np.fft.irfft(np.fft.rfft(dry) * np.fft.rfft(room(0.8, 2500), size), size)
    return dry + 0.8 * echo, np.array(tracks)
