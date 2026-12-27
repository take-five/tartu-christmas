"""The relief of wool: stitches, ribs, cables, felt and threads. `s` counts stitches around and `t` counts rows. The results are in metres."""
import numpy as np
from shape import TURN, layers, mix, noise, smooth

YARN = 0.0085


def legs(s, t, thick=0.27):
    """The height of a knitted face, from 0 to 1. Each stitch is a V of two legs of twisted yarn."""
    best = np.zeros(np.broadcast(s, t).shape)
    x0, y0 = s - np.floor(s) - 0.5, t - np.floor(t)
    for row in (-1, 0, 1):
        y = y0 - row
        for side in (-1, 1):
            # A leg is a slim egg that leans out from the root of the V.
            dx, dy = side * x0 - 0.25, y - 0.5
            along, across = dy * 0.94 + dx * 0.55, dx * 0.94 - dy * 0.36
            d = (across / thick) ** 2 + (along / 0.86) ** 2
            h = np.sqrt(np.clip(1 - d, 0, 1)) * (0.86 + 0.14 * dy)
            ply = 0.09 * np.sin((along * 2.4 + across * 2.2) * TURN) * smooth(0.1, 0.5, h)
            best = np.maximum(best, h + ply)
    return best


def knit(s, t, high=YARN):
    return legs(s, t) * high


def rib(s, t, over=2, under=1, high=YARN * 1.7):
    """Ribbing: `over` columns of stitches and then a valley."""
    n = over + under
    k = s % n
    up = smooth(-0.35, 0.35, k) * smooth(over + 0.35, over - 0.35, k) + smooth(n - 0.35, n + 0.35, k)
    return legs(s, t) * high * mix(0.4, 0.8, up) + up * high * 0.8


def cable(s, t, wide=6, long=9, high=0.012, turn=1):
    """A cable of two strands, `wide` stitches across from s = 0. Returns the height and where the cable is."""
    x = (s / wide - 0.5) * 2
    best = np.zeros(np.broadcast(s, t).shape)
    phase = t / long * np.pi * turn
    for k in (0, np.pi):
        c, deep = 0.5 * np.sin(phase + k), np.cos(phase + k)
        w = 0.56
        d = (x - c) / w
        body = np.sqrt(np.clip(1 - d * d, 0, 1))
        h = body * high * (0.72 + 0.28 * deep) + legs(d * wide * 0.27 + 0.5 + 10, t + 0.25 * d) * YARN * 0.8 * (body > 0.12)
        best = np.maximum(best, h)
    return best, np.abs(x) < 1.12


def purl(s, t, high=YARN):
    """The back of knitting: short waves across, as a calm ground between cables."""
    a = np.abs(np.sin((t + 0.18 * np.sin(s * TURN)) * np.pi))
    return (0.25 + 0.55 * a ** 1.4) * high * 0.75


def felt(p, high=0.0022, size=0.012, seed=3):
    """Uneven felt. The single fibres are strands, see kit.Figure.fibres."""
    return layers(p, size * 4, seed, 3) * high * 1.6 + noise(p, size, seed + 9) * high * 0.5


def chart(rows, s, t):
    """Whether a stitch has the second colour. `rows` are lines of text from the top, and any sign but a dot or a space counts."""
    grid = np.array([[c not in '. ' for c in row] for row in rows[::-1]])
    # The border between two colours is the outline of the stitches.
    y = np.floor(t - 0.42 * np.abs(s - np.floor(s) - 0.5) * 2 + 0.2).astype(int)
    return grid[y % grid.shape[0], np.floor(s).astype(int) % grid.shape[1]]


def hues(base, p, spread=0.09, seed=5, size=0.05):
    """Wool is never of one even colour."""
    n = layers(p, size, seed, 4)[..., None]
    return base * (1 + spread * n * 1.8)


def yarn(colour, spread=0.1, deep=0.72, high=None):
    """The colour of knitting: darker between the threads. `colour` is a colour or a function of the spot."""
    def f(s):
        base = colour(s) if callable(colour) else np.asarray(colour, float)
        top = high or max(1e-6, float(np.percentile(s.high, 96)))
        k = np.clip(s.high / top, 0, 1.15)[..., None]
        return hues(base, s.p, spread) * mix(1 - deep, 1.12, k)
    return f
