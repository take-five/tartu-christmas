"""Sounds that are calculated: noise and the doors of a bus."""
import numpy as np
from scipy.signal import butter, sosfilt

RATE = 32000
random = np.random.default_rng(1905)


def band(x, low=None, high=None, order=2):
    if low:
        x = sosfilt(butter(order, low, 'highpass', fs=RATE, output='sos'), x)
    if high:
        x = sosfilt(butter(order, high, 'lowpass', fs=RATE, output='sos'), x)
    return x


def pink(size):
    """Noise with a period of `size` samples, so that it can be a loop."""
    spectrum = np.fft.rfft(random.standard_normal(size))
    hertz = np.fft.rfftfreq(size, 1 / RATE)
    spectrum *= np.where(hertz > 25, 1 / np.sqrt(np.maximum(hertz, 25)), 0)
    x = np.fft.irfft(spectrum, size)
    return x / np.sqrt(np.mean(x**2))


def bump(size, at, rise, fall):
    t = np.arange(size) / RATE - at
    return np.where(t < 0, np.exp(np.minimum(0, t) / rise), np.exp(-np.maximum(0, t) / fall))


def doors(closing, seconds=1.7):
    """Compressed air, two leaves that slide, and a dull knock where they stop."""
    size = int(seconds * RATE)
    t = np.arange(size) / RATE
    noise = random.standard_normal(size)
    air = band(noise, 1800, 7000) * bump(size, 0.05, 0.008, 0.16 if closing else 0.26)
    slide = band(random.standard_normal(size), 250, 900) * np.clip(np.minimum((t - 0.12) / 0.15, (1.3 - t) / 0.1), 0, 1) * (0.8 + 0.2 * np.sin(2 * np.pi * 11 * t))
    knock_at = 1.28
    knock = (np.sin(2 * np.pi * 74 * t) + 0.5 * np.sin(2 * np.pi * 131 * t) + 0.7 * band(random.standard_normal(size), 200, 1500)) * bump(size, knock_at, 0.002, 0.05)
    x = 0.55 * air + 0.1 * slide + (0.7 if closing else 0.35) * knock
    tail = int(0.1 * RATE)
    x[-tail:] *= np.linspace(1, 0, tail)
    x[:64] *= np.linspace(0, 1, 64)
    return x
