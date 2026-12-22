"""Sounds that are calculated: a plucked kannel, noise, and the doors of a bus."""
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


def room(seconds, high):
    """The echo of house fronts: noise that fades, without the direct sound."""
    size = int(seconds * RATE)
    t = np.arange(size) / RATE
    echo = band(random.standard_normal(size) * 10 ** (-3 * t / seconds), 200, high)
    echo[: int(0.012 * RATE)] = 0
    return echo / np.sqrt(np.sum(echo**2))


def string(hertz, seconds, bright):
    """Karplus-Strong: a burst of noise goes around a delay line and loses its high partials first."""
    size = int(seconds * RATE)
    # The averaging filter adds half a sample, and an all-pass filter adds the rest of the period.
    period = RATE / hertz - 0.5
    whole = int(period - 0.2)
    rest = period - whole
    c = (1 - rest) / (1 + rest)
    burst = band(random.uniform(-1, 1, whole), None, bright)
    # A finger in the first quarter of the string.
    burst = burst - np.roll(burst, max(1, whole // 4))
    loss = 10 ** (-3 / (hertz * (4.2 - 1.6 * np.clip((hertz - 100) / 700, 0, 1))))
    line = list(burst - burst.mean())
    out = np.empty(size)
    before = last_in = last_out = 0.0
    at = 0
    for i in range(size):
        y = line[at]
        mean = 0.5 * (y + before) * loss
        before = y
        passed = c * mean + last_in - c * last_out
        last_in, last_out = mean, passed
        line[at] = passed
        at = at + 1 if at + 1 < whole else 0
        out[i] = y
    return out


def kannel(midi, seconds):
    hertz = 440 * 2 ** ((midi - 69) / 12)
    bright = 2200 + 2.5 * hertz
    x = string(hertz * 0.9994, seconds, bright) + 0.7 * string(hertz * 1.0007, seconds, bright)
    # The hollow body.
    x = x + 0.5 * band(x, 180, 420) + 0.25 * band(x, 700, 1100)
    x /= np.sqrt(np.mean(x[: RATE // 2] ** 2))
    echo = np.convolve(x, room(0.9, 3500))[: len(x)]
    x = band(x + 0.32 * echo, 70)
    x[: 32] *= np.linspace(0, 1, 32)
    tail = int(0.5 * RATE)
    x[-tail:] *= np.cos(np.linspace(0, np.pi / 2, tail)) ** 2
    return x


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
