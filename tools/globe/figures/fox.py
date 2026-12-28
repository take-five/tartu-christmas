"""A fox: a sharp nose, tall ears, a green jacket with a pattern around the shoulders, and a tail that is as large as the rest."""
import numpy as np
import parts
import wool
from hedgehog import paw
from otter import boots
from parts import Wrap, along, fur, only
from shape import (TURN, Creases, ball, bar, egg, join, lathe, layers, mix, moved, noise, rgb, scattered, smooth, tube, unit, vec)

FUR, DARK, WHITE = '#d0642a', '#33211d', '#f4e6d0'
COAT, CREAM, COWL, BELT, TIGHTS = '#3f6f5a', '#f2e6cc', '#e2ab3c', '#6a3f22', '#5a3a44'
YOKE = ['.....#......', '....###.....', '...#####....', '..###.###...', '.###.#.###..', '###.###.###.', '.###.#.###.#', '..###.###...', '...#####....', '....###.....', '.....#.....#', '............', '#..#..#..#..', '............']


def make(fig):
    j = fig.joints
    trunk = parts.torso(fig, front=0.6, back=0.2)
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    fig.add('Leg', tube([hip + [0, 0.03, 0], knee, ankle + [0, 0.05, 0]], [[0, 0.1], [0.5, 0.085], [1, 0.072]], round_ends=False), (11, 5), parts.leg(fig), wool.yarn(rgb(TIGHTS)), lambda s: wool.rib(*s.stitches(24), 1, 1), both=True, density=0.6, counts=[(11, 5), (6, 3), (5, 1)])
    boots(fig, '#7a4a2e', COWL, dye=1.0, slot='hat')
    tail(fig)
    jacket(fig, trunk)
    head(fig)
    cowl(fig)
    parts.add_mug(fig, '#a8353a', CREAM, 1.0)


def tail(fig):
    """Not there on a seat with a back, like that of the otter."""
    path = [[0, 0.36, -0.14], [-0.03, 0.27, -0.3], [-0.09, 0.22, -0.48], [-0.17, 0.3, -0.65], [-0.22, 0.48, -0.73], [-0.21, 0.67, -0.69], [-0.15, 0.8, -0.59]]
    line = tube(path, 1e-5, round_ends=False)

    def brushed(p, a, v, r):
        # Combed wool lies in a few large waves that turn around the tail.
        return p + unit(p - line(0 * v, v)) * (r * (0.1 * np.sin(a * 3 + v * 9) + 0.05 * np.sin(a * 5 - v * 14)))[..., None]
    tone = lambda s: wool.hues(mix(mix(rgb(FUR), rgb('#7a3418'), (0.6 * smooth(0.35, 0.62, s.v))[..., None]), rgb(WHITE), smooth(0.7, 0.76, s.v + 0.05 * layers(s.p, 0.05, 3))[..., None]), s.p, 0.14)

    def way(p):
        t = np.linspace(0, 1, 40)
        at = line(0 * t, t)
        d = unit(np.gradient(at, axis=0))
        return d[np.argmin(np.linalg.norm(p[:, None] - at[None], axis=-1), 1)]
    fig.add('Tail', tube(path, [[0, 0.05], [0.12, 0.075], [0.35, 0.135], [0.6, 0.168], [0.8, 0.135], [0.94, 0.06], [1, 0.01]], warp=brushed), (17, 17), only('Pelvis'), tone, lambda s: 0.007 * layers(np.stack([s.u * s.around, s.along * 0.3], -1), 0.03, 4, 3), fibres=fur(26000, 0.055, 0.0014, 0.8, way, 0.3, 0.22), density=0.85, counts=[(17, 17), (9, 9), (6, 6)], dye='dark', slot='fur', worn='free')


def jacket(fig, trunk):
    body = [[0.24, 0.29, 0.285, 0.0], [0.34, 0.275, 0.27, 0.0], [0.44, 0.226, 0.226, 0.0], [0.5, 0.208, 0.208, 0.0], [0.6, 0.226, 0.228, 0.005], [0.72, 0.232, 0.236, 0.008], [0.84, 0.215, 0.212, 0.0], [0.93, 0.18, 0.178, 0.0], [1.0, 0.145, 0.15, 0.0], [1.05, 0.13, 0.14, 0.0]]
    fig.body = Wrap(body)
    folds = Creases(scattered(6, 7, (0, 1, 0.45, 0.65), (-0.3, 0.3), (0.2, 0.36), (0.03, 0.045), (0.005, 0.01)), wide=2.2)

    def swing(p, a, v):
        k = smooth(0.47, 0.22, p[..., 1])
        # The skirt of the jacket stands out in waves below the belt.
        q = p + unit(p * [1, 0, 1]) * (folds(a / TURN + 0.5, v) + 0.03 * k * np.sin(a * 6 + 0.6 * np.sin(a * 2)))[..., None]
        q[..., 1] += (0.016 * np.sin(a + 0.6) + 0.012 * np.sin(a * 6)) * k
        return q
    rings = [[0.25, 0.27, 0.265], [0.225, 0.292, 0.287], [0.24, 0.308, 0.302], [0.29, 0.302, 0.297]] + [r for r in body if r[0] > 0.3]
    columns = 72

    def light(s):
        c, r = s.stitches(columns)
        high = s.along / (s.around / columns * 0.8)
        top = (s.long - s.along) / (s.around / columns * 0.8)
        yoke = wool.chart(YOKE, c + 6.5, 23.5 - top) & (top > 9.5) & (top < 23.5)
        edge = wool.chart(['#..#..#..#..', '............', '##.##.##.##.', '.##.##.##.##'], c, high - 5) & (high > 5) & (high < 9)
        return yoke | edge
    knit = lambda s: mix(wool.knit(*s.stitches(columns)), wool.rib(*s.stitches(columns), 2, 1), smooth(0.09, 0.075, s.along))
    fig.add('Jacket', lathe(rings, swing), (40, 17), trunk, wool.yarn(lambda s: np.where(light(s)[..., None], rgb(CREAM), rgb(COAT))), knit, dye=lambda s: 1 - light(s).astype(float), density=1.1, open_cage=1.4, counts=[(42, 16), (20, 8), (11, 4)])
    # A belt of leather with a buckle of brass.
    ring = [fig.body.at(a, 0.475 + 0.008 * np.sin(a + 1), 0.012) for a in np.linspace(-np.pi, np.pi, 25)]
    fig.add('Belt', tube(ring, 0.026, flat=0.34, up=(0, 0.02, 1), round_ends=False), (7, 26), trunk, lambda s: wool.hues(rgb(BELT), s.p, 0.14), lambda s: 0.0014 * smooth(0.03, 0.0, np.abs((s.u * 2) % 1 - 0.86)), density=0.8, counts=[(7, 26), (4, 13), (3, 7)])
    m = fig.body.frame(0.04, 0.477, 0.028)
    t = np.linspace(0, TURN, 21)
    fig.add('Buckle', moved(tube(np.stack([np.cos(t) * 0.036, np.sin(t) * 0.036, 0 * t], -1), 0.0085, round_ends=False), m), (5, 16), trunk, '#d8a23a', flags=8, density=0.6, levels=(0, 1), counts=[(5, 16), (3, 8), (3, 4)])

    j = fig.joints
    b, c = j['LForearm'], j['LHand']
    base = parts.sleeve(fig, 0.12, 0.08, bunch=0.013, end=-0.012, creases=[[0.55, 0.42, 0.95, 0.5, 0.04, 0.01], [0.1, 0.3, 0.45, 0.4, 0.05, 0.009], [0.7, 0.2, 1.05, 0.28, 0.05, 0.009]])
    band = lambda s: (np.abs(s.v - 0.8) < 0.012) | ((np.abs(s.v - 0.75) < 0.02) & ((s.stitches(24)[0] % 3) < 1))
    fig.add('Sleeve', base, (15, 15), parts.arm(fig), wool.yarn(lambda s: np.where(band(s)[..., None], rgb(CREAM), rgb(COAT))), lambda s: wool.knit(*s.stitches(24)), dye=lambda s: 1 - band(s).astype(float), both=True, counts=[(15, 15), (8, 7), (6, 4)])
    way = unit(c - b)
    cuff = moved(lathe([[-0.05, 0.055], [-0.05, 0.066], [-0.035, 0.074], [-0.005, 0.072], [0.012, 0.068], [0.016, 0.058], [0.0, 0.05]]), along(c, way))
    fig.add('Cuff', cuff, (12, 6), only('LForearm'), wool.yarn(rgb(COAT)), lambda s: wool.rib(*s.stitches(26), 1, 1), dye=1.0, both=True, density=0.9, counts=[(12, 6), (7, 3), (5, 2)])
    paw(fig, fur(8000, 0.02, 0.0009, 0.93, lambda p: np.broadcast_to(way, p.shape), 0.25, 0.2), '#3f2a24', 0.98)


def head(fig):
    y0 = 1.2
    c = vec(0, y0, 0)
    solid = join(egg((0, y0 + 0.03, -0.01), (0.195, 0.165, 0.175)), egg((0, y0 - 0.045, 0.02), (0.2, 0.12, 0.165)), 0.05)
    solid = join(solid, bar((0, y0 - 0.05, -0.01), (0, 0.98, -0.01), 0.125, 0.13), 0.06)
    # The snout is a cone that goes up at its end.
    solid = join(solid, bar((0, y0 - 0.035, 0.13), (0.004, y0 - 0.02, 0.36), 0.086, 0.028), 0.045)
    solid = join(solid, bar((0, y0 - 0.095, 0.1), (0, y0 - 0.066, 0.25), 0.06, 0.024), 0.02)
    for s in (1, -1):
        # Three points of long fur on each cheek.
        for k, (x, y, z) in enumerate(((0.3, 0.03, -0.12), (0.3, -0.055, -0.11), (0.24, -0.135, -0.06))):
            solid = join(solid, bar((0.12 * s, y0 - 0.045, 0.04), (x * s, y0 + y + (0.01 if s > 0 else 0), z), 0.085, 0.007), 0.02)
        solid = join(solid, bar((0.05 * s, y0 + 0.098, 0.145), (0.13 * s, y0 + 0.105, 0.1), 0.026, 0.026), 0.04)
    orange, white, dark = rgb(FUR), rgb(WHITE), rgb(DARK)

    def tone(s, a, e):
        n = layers(s.p, 0.035, 4)
        x, y, z = np.abs(s.p[..., 0]), s.p[..., 1] - y0, s.p[..., 2]
        # The white goes up on the cheeks, or it is only a thin line from the side.
        high = -0.022 + 0.3 * np.clip(x - 0.05, 0, 0.12) + 0.06 * smooth(0.11, 0.17, x) * smooth(0.13, 0.07, z)
        light = smooth(0.012, -0.012, y - high + 0.012 * n) * smooth(-0.15, -0.1, z)
        around = np.exp(-((np.abs(a) - 0.5) / 0.17) ** 2 - ((e - 0.2) / 0.17) ** 2)
        col = mix(orange, rgb('#8a3a18'), (0.55 * around + 0.3 * smooth(0.7, 1.2, e))[..., None])
        return mix(col, white, light[..., None])
    mouth = [(0, y0 - 0.05, 0.34), (0.02, y0 - 0.068, 0.3), (0.05, y0 - 0.075, 0.23), (0.095, y0 - 0.055, 0.17), (0.13, y0 - 0.025, 0.14)]
    neck = lambda p: {'Head': smooth(1.0, 1.08, p[:, 1]), 'Neck': 1 - smooth(1.0, 1.08, p[:, 1])}
    face = parts.animal_head(fig, solid, c, mouth, dict(az=0.5, el=0.2, r=0.042, open_=0.94, tilt=0.06, low=-0.66, sink=0.0, lazy=-0.1), tone, '#a84a1e', neck=neck, iris='#8a5a1c', groove=(0.007, 0.0165), dye='dark', slot='fur', counts=((44, 26), (20, 12), (11, 6)))
    hairs = lambda s: wool.hues(rgb('#6a2c14'), s.p, 0.2)
    parts.brow(fig, face, 'BrowL', [(0.28, 0.6), (0.48, 0.68), (0.68, 0.6)], 0.006, hairs, 1, count=1000, long=0.024)
    parts.brow(fig, face, 'BrowR', [(-0.28, 0.56), (-0.48, 0.62), (-0.68, 0.53)], 0.006, hairs, 2, count=1000, long=0.024)
    fig.add('Nose', ball((0.004, y0 - 0.006, 0.386), (0.034, 0.027, 0.027)), (12, 8), only('Head'), '#1d1212', lambda s: 0.0004 * noise(s.p, 0.008), flags=1, fine=0.0014, counts=[(12, 8), (8, 5), (5, 3)])
    for side in (1, -1):
        ear(fig, face, side)


def ear(fig, face, side):
    """A tall ear like a rolled leaf, white inside and black at its tip. One is turned to the front and the other to the back, because from the side one was behind the other."""
    root = face.on(0.72 * side, 0.92, -0.02)
    high, wide = 0.27, 0.098
    out = unit(vec(0.42, 0, 1)) if side > 0 else unit(vec(-1, 0, 0.75))
    lean = unit(vec(0.3, 1, 0.2)) if side > 0 else unit(vec(-0.42, 1, -0.42))
    across = unit(np.cross(lean, out))

    def at(x, t, lift):
        w = wide * np.sin(np.clip(mix(0.62, 1, 1 - t), 0, 1) * np.pi / 2) * (1 - t ** 2.2) ** 0.75 + 0.002
        curl = 0.05 * x * x * (1 - 0.5 * t) - 0.03 * (1 - t)
        bend = (0.03 if side > 0 else 0.055) * t ** 2
        p = root + lean * (t * high)[..., None] + across * (x * w)[..., None] + out * (curl + lift - 0.012)[..., None]
        return p + vec(0.6 * side, -0.35 if side < 0 else 0, -0.3) * bend[..., None]
    tone = lambda s: np.where((s.u < 0.74)[..., None], mix(rgb(WHITE), rgb('#d99a78'), smooth(0.3, 0.05, np.abs(s.u / 0.74 - 0.5))[..., None]), rgb(FUR))
    black = lambda s: mix(wool.hues(tone(s), s.p, 0.1), rgb(DARK), smooth(0.62, 0.74, s.v + 0.04 * layers(s.p, 0.03, 2))[..., None])
    fig.add('Ear' + 'LR'[side < 0], parts.slab(at, 0.026, 0.14), (14, 8), only('Head'), black, lambda s: wool.felt(s.p, 0.0016), dye='dark', slot='fur', density=1.0, open_cage=0.8, fibres=fur(5000, 0.026, 0.001, 0.86, lambda p: np.broadcast_to(lean, p.shape), 0.4, 0.15), counts=[(14, 8), (8, 4), (5, 2)])


def cowl(fig):
    """A wide loop of thick wool."""
    knit = lambda s: wool.rib(s.v * s.long / 0.03, s.u * s.around / 0.024, 2, 1, 0.012)
    parts.scarf_ring(fig, 'Cowl', 0.182, 0.19, 0.93, 0.06, wool.yarn(rgb(COWL)), knit, 1.0, tilt=0.03, turns=((0.0, 0.02), (0.055, -0.008)), slot='hat', low=(11, 26))
