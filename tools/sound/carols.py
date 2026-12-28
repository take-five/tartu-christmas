"""Builds the songs for the speakers of the market: python -I carols.py <folder with the recordings> <repository>

Writes public/music/<name>.mp4. The recordings and their licences are in sources.md.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import numpy as np
import soundfile
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

from recording import RATE, encode, trimmed

BITS = 32000
# `end` is the second after the last chord of a verse, because both recordings become loud later, and `fade` the seconds of a soft end.
CAROLS = {
    'silentNightViolin': {'file': 'Cicha_noc_-_instrumental.wav', 'end': 139.05, 'fade': 1.5},
    'silentNightGuitars': {'file': '20101212214500.SilentNight.mp3', 'end': 91.85, 'fade': 1.2},
}
# A small speaker has no deep tones and few very high ones.
SPEAKER = [butter(2, 190, 'highpass', fs=RATE, output='sos'), butter(2, 6500, 'lowpass', fs=RATE, output='sos')]


def steady(x, share=0.45, seconds=0.5):
    """Makes quiet parts louder, because they would be lost between the voices of a market. The gain changes slowly, so the tones stay as they are."""
    size = int(seconds * RATE)
    window = np.hanning(size)
    power = fftconvolve(x**2, window / window.sum(), 'same')
    loud = np.sqrt(np.maximum(power, np.percentile(power, 95) / 1000))
    return x * loud**-share


source, root = Path(sys.argv[1]), Path(sys.argv[2])
for name, carol in CAROLS.items():
    x, rate = soundfile.read(source / carol['file'], always_2d=True)
    x = trimmed(resample_poly(x.mean(1), RATE, rate)[: int(carol['end'] * RATE)])
    for part in SPEAKER:
        x = sosfilt(part, x)
    x = steady(x)
    # The fade comes after the even loudness, which would make it loud again.
    last = int(carol['fade'] * RATE)
    x[-last:] *= np.cos(np.linspace(0, np.pi / 2, last)) ** 2
    x *= min(10 ** (-18 / 20) / np.sqrt(np.mean(x**2)), 0.89 / np.abs(x).max())
    output = root / 'public/music' / f'{name}.mp4'
    encode(x, BITS, output)
    print(f'{name}: {len(x) / RATE:.1f} s, {output.stat().st_size / 1e3:.0f} kB, {20 * np.log10(np.sqrt(np.mean(x**2))):.1f} dB, peak {np.abs(x).max():.2f}')
