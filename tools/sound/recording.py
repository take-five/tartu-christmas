"""Cuts a whole recording and writes it for the page. macOS is needed, because `afconvert` writes the AAC files."""
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np

RATE = 48000
# Quiet time at both ends. A decoder can shift the sound by some milliseconds.
EDGE = 0.3
QUIET = 10 ** (-50 / 20)


def trimmed(x):
    loud = np.flatnonzero(np.abs(x) > QUIET)
    edge = int(EDGE * RATE)
    x = x[max(0, loud[0] - edge) : loud[-1] + edge].copy()
    ramp = np.linspace(0, 1, edge // 2)
    x[: len(ramp)] *= ramp
    x[-len(ramp) :] *= ramp[::-1]
    return x


def encode(x, bits, output):
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'piece.wav'
        with wave.open(str(path), 'wb') as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(RATE)
            f.writeframes((x * 32767).astype('<i2').tobytes())
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aach', '-b', str(bits), '-q', '127', str(path), str(output)], check=True)
