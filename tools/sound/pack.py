"""Cuts single sounds and writes them as one file for the page.

The file starts with the length of a JSON list as uint32. The list has the place of each sound after it.
macOS is needed, because `afconvert` writes the AAC files.
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile

from synth import RATE

# A decoder can shift the sound by some milliseconds. A loop has this much of itself on both sides, and stays correct.
SPARE = 0.15
# Quiet time before each short sound, for the same reason.
LEAD = 0.05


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


def write(sounds, output):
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
