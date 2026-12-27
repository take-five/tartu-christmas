"""The snowman of the square: three balls of white wool that children rolled, with coal, twigs, a carrot, a scarf and a hat that is too long for him.
His bones are in src/globe/felt/heroes/Snowman.js. `Eyes` becomes flat when he blinks, and the arms lie along x."""
import numpy as np
import parts
import wool
from kit import threads
from parts import HALF, Face, along, fur, only
from shape import (TURN, Creases, ball, bar, cut, egg, frame, join, lathe, layers, mix, moved, noise, placed, radial, rgb, rotation, smooth, spline, tube,
                   unit, vec)

SNOW, COLD, TWIG, RED, CREAM, GREEN = '#fbfcff', '#d6e0f4', '#6b4a35', '#b8283a', '#f5ead4', '#24705f'
STAR = ['.......#........', '...#...#...#....', '...##..#..##....', '...###.#.###....', '....###.###.....', '.....##.##......', '.######.######..', '...............#', '.######.######..', '.....##.##......', '....###.###.....', '...###.#.###....',
        '...##..#..##....', '...#...#...#....', '.......#........']


def make(fig):
    snow = lambda s: wool.hues(mix(rgb(COLD), rgb(SNOW), smooth(-0.011, 0.006, s.high)[..., None]), s.p, 0.05)
    hairs = lambda n: fur(n, 0.03, 0.0009, 0.94, None, 1.2, 0.05)
    # A ball that was rolled has a band that goes around it again and again, and lumps that stick to it.
    def rolled(at, turn, seed, deep=0.008):
        tilt = rotation(x=turn[0], z=turn[1])

        def relief(s):
            q = (s.p - at) @ tilt
            r = np.linalg.norm(q, axis=-1)
            way = q[..., 1] / r + 0.1 * np.arctan2(q[..., 0], q[..., 2]) / np.pi + 0.05 * noise(s.p, 0.12, seed)
            band = np.abs((way * 3.1) % 1 - 0.5) * 2
            return deep * (smooth(0.0, 0.3, band) - 0.75) + 0.012 * layers(s.p, 0.09, seed + 2, 3) + 0.005 * smooth(0.25, 0.7, noise(s.p, 0.028, seed + 5))
        return relief

    def lumps(at, size, seed, warp=None):
        base = ball((0, 0, 0), size)

        def f(u, v):
            p = base(u, v)
            by = 1 + 0.05 * noise(p, 0.3, seed) + 0.022 * noise(p, 0.14, seed + 1)
            p = p * by[..., None]
            return (warp(p) if warp else p) + np.asarray(at, float)
        return f
    # The lower ball has become wide, and snow lies around its foot.
    def heavy(p):
        k = smooth(-0.1, -0.42, p[..., 1])
        q = p * np.stack([1 + 0.16 * k, 1 + 0 * k, 1 + 0.16 * k], -1)
        q[..., 1] = np.maximum(q[..., 1], -0.4 + 0.012 * noise(p, 0.1, 4))
        return q
    base_at, torso_at = vec(0, 0.42, 0), vec(0.035, 1.03, -0.01)
    fig.add('Base', lumps(base_at, (0.545, 0.46, 0.52), 1, heavy), (34, 20), only('Base'), snow, rolled(base_at, (0.5, 0.35), 1, 0.009), density=0.62, fibres=hairs(26000), counts=[(36, 20), (18, 10), (11, 6)])
    torso = lumps(torso_at, (0.4, 0.345, 0.375), 8)
    fig.add('Torso', torso, (32, 18), only('Torso'), snow, rolled(torso_at, (-0.6, 0.5), 9), density=0.75, fibres=hairs(18000), counts=[(32, 18), (16, 9), (10, 6)])
    solid_torso = lambda p: np.linalg.norm((p - torso_at) / [0.4, 0.345, 0.375], axis=-1) - 1
    # Snow that was pressed into the gaps between the balls.
    r = np.random.default_rng(5)
    for name, bone, y, wide, count in (('Pack', 'Base', 0.775, 0.3, 15),):
        a = np.arange(count) / count * TURN
        for i in range(2):
            copies = [(placed((np.sin(t) * wide * 1.03 + 0.015, y + r.normal() * 0.012, np.cos(t) * wide * 0.98), rotation(y=t, x=r.normal() * 0.4), r.uniform(0.8, 1.25)), bone) for t in a[i::2] + r.normal(size=len(a[i::2])) * 0.08]
            fig.add(f'{name}{i}', lumps((0, 0, 0), (0.09, 0.05, 0.055), 20 + i), (9, 6), None, snow, lambda s: 0.006 * layers(s.p, 0.04, 3, 3), copies=copies, density=0.7, fibres=hairs(900), counts=[(9, 6), (6, 3), (4, 2)])

    face = head(fig, snow, hairs)
    on_torso = lambda az, el, lift=0.0: (lambda p: p + unit(p - torso_at) * np.asarray(lift, float)[..., None])(torso(np.asarray(az, float) / TURN + 0.5, np.asarray(el, float) / np.pi + 0.5))
    for i, (az, el, size) in enumerate(((0.03, 0.4, 0.044), (-0.03, 0.05, 0.05), (0.03, -0.3, 0.046))):
        coal(fig, f'Coal{i}', on_torso(az, el, 0.012), unit(on_torso(az, el) - torso_at), size, 'Torso', i)
    mend(fig, on_torso, torso_at)
    scarf(fig, on_torso, torso_at)
    for side in (1, -1):
        arm(fig, side)
    hat(fig, face)


def coal(fig, name, at, out, r, bone, seed):
    """A lump with flat sides that shine."""
    rng = np.random.default_rng(seed + 40)
    ways = unit(rng.normal(size=(17, 3)))
    far = rng.uniform(0.74, 0.95, 17)

    def f(u, v):
        a, e = (np.asarray(u, float) - 0.5) * TURN, (np.asarray(v, float) - 0.5) * np.pi
        d = np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1)
        # The nearest of some planes is the surface.
        cut_ = np.min(np.where(d @ ways.T > 0.05, far / np.maximum(d @ ways.T, 0.05), 9), -1)
        return d * np.minimum(cut_, 1.0)[..., None] * r * [1.05, 1, 0.72]
    fig.add(name, moved(f, frame(at, out)), (12, 8), only(bone), lambda s: wool.hues(rgb('#23212a'), s.p, 0.2, size=0.02), lambda s: 0.0006 * noise(s.p, 0.006), flags=1, density=1.0, fine=0.0014, counts=[(13, 9), (8, 5), (5, 3)])


def head(fig, snow, hairs):
    y0 = 1.565
    c = vec(-0.02, y0, 0.02)
    solid = join(egg(c + [0, 0.025, -0.01], (0.285, 0.252, 0.265)), egg(c + [0, -0.075, 0.02], (0.285, 0.185, 0.255)), 0.08)
    for s in (1, -1):
        solid = join(solid, egg(c + [0.15 * s, -0.055, 0.185], (0.095, 0.08, 0.075)), 0.06)
        solid = join(solid, bar(c + [0.05 * s, 0.13, 0.225], c + [0.17 * s, 0.125 + 0.012 * s, 0.19], 0.03, 0.028), 0.05)
    solid = join(solid, egg(c + [0, -0.18, 0.18], (0.09, 0.05, 0.06)), 0.06)
    face = Face(fig, solid, c)
    eyes = [(0.36, 0.115, 0.047), (-0.37, 0.095, 0.042)]
    for az, el, r in eyes:
        solid = cut(solid, egg(face.on(az, el, 0.012), r * 1.15), 0.035)
    # A groove for the mouth, in which the coal sits.
    mouth = [face.on(t * 0.56, -0.36 + 0.26 * t * t + 0.05 * t) for t in np.linspace(-1, 1, 9)]
    for p, q in zip(mouth[:-1], mouth[1:]):
        solid = cut(solid, bar(p, q, 0.013), 0.02)
    face.refresh(solid)

    def tone(s):
        base = snow(s)
        q = s.p - c - [0, -0.045, 0]
        cheek = np.exp(-((np.abs(q[..., 0]) - 0.165) / 0.05) ** 2 - (q[..., 1] / 0.044) ** 2) * (q[..., 2] > 0)
        return mix(base, rgb('#ee8f8f'), (0.72 * cheek)[..., None])
    relief = lambda s: 0.009 * layers(s.p, 0.09, 12, 3) + 0.004 * smooth(0.25, 0.7, noise(s.p, 0.025, 14))
    fig.add('Head', parts.warped_face(face.surface, 0.3, TURN * 0.999, -1.5, 1.5), (38, 22), only('Head'), tone, relief, fibres=hairs(26000), density=1.1, closed=False, inside=False, counts=[(38, 22), (18, 10), (11, 6)])
    for i, (az, el, r) in enumerate(eyes):
        p = face.on(az, el, 0.014)
        coal(fig, f'Eye{i}', p, unit(face.out(az, el) + [0, 0, 0.8]), r, 'Eyes', i + 7)
    for i, t in enumerate(np.linspace(-1, 1, 7)):
        t = t + 0.03 * np.sin(i * 5)
        az, el = t * 0.56, -0.36 + 0.26 * t * t + 0.05 * t
        coal(fig, f'Tooth{i}', face.on(az, el, 0.008), face.out(az, el), 0.0205 + 0.003 * np.sin(i * 3), 'Head', i + 20)
    bark = lambda s: wool.hues(rgb(TWIG), s.p, 0.2, size=0.02)
    for side, up in ((1, 0.46), (-1, 0.41)):
        line = [face.on(side * (0.36 + t), up + dy + 0.02, 0.012) for t, dy in ((-0.17, 0.045), (0.0, 0.055), (0.17, -0.045))]
        fig.add('Brow' + 'LR'[side < 0], tube(line, [[0, 0.008], [0.4, 0.0145], [1, 0.007]]), (6, 6), only('Head'), bark, lambda s: 0.0022 * np.sin(s.u * TURN * 3 + s.along * 90), density=1.0, counts=[(6, 6), (4, 3), (3, 2)])
    # The carrot is not straight, and its end was bitten by the cold.
    f = lambda az, el, out: face.on(az, el, 0.0) + unit(face.out(0.05, 0.03)) * out
    path = [f(0.0, -0.05, -0.03), f(0.02, -0.03, 0.055), f(0.06, 0.02, 0.13), f(0.13, 0.04, 0.2), f(0.2, 0.0, 0.265)]
    rings = lambda s: -0.0035 * (np.abs(np.sin(s.along * 95 + 1.2 * np.sin(s.u * TURN + s.v * 9))) > 0.965) + 0.002 * noise(s.p, 0.03, 4)
    carrot = lambda s: wool.hues(mix(rgb('#ef7a22'), rgb('#c9541a'), (np.abs(np.sin(s.along * 95 + 1.2 * np.sin(s.u * TURN + s.v * 9))) > 0.95)[..., None]), s.p, 0.14)
    fig.add('Carrot', tube(path, [[0, 0.055], [0.25, 0.051], [0.6, 0.034], [0.9, 0.016], [1, 0.007]]), (12, 11), only('Head'), carrot, rings, fibres=fur(4000, 0.018, 0.0008, 0.95, None, 1.0, 0.1), density=1.2, counts=[(12, 11), (7, 5), (5, 3)])
    return face


def mend(fig, on, centre):
    """A knitted patch with large stitches, because even a snowman of this town was mended once."""
    at = lambda x, t, lift: on(-0.72 + x * 0.21, -0.32 + (t - 0.5) * 0.42 + 0.02 * x, lift + 0.012)
    tone = lambda s: np.where(((np.floor(s.u * s.around / 0.045) + np.floor(s.v * s.long / 0.045)) % 2 == 0)[..., None], rgb('#2f6f8a'), rgb('#e8b64a'))
    piece = fig.add('Mend', parts.slab(at, 0.012, 0.15), (9, 6), only('Torso'), wool.yarn(tone), lambda s: wool.knit(s.u * s.around / 0.018, s.along / 0.0145, 0.007), density=0.95, levels=(0, 1), counts=[(9, 6), (5, 3), (4, 2)])
    x = np.linspace(-0.9, 0.9, 30)
    o = 0 * x
    ring = np.concatenate([at(o - 0.95, (x + 1) / 2, o + 0.007), at(x, o + 0.96, o + 0.007), at(o + 0.95, (1 - x) / 2, o + 0.007), at(-x, o + 0.04, o + 0.007)])
    n = unit(ring - centre)
    piece.extra.append(parts.along_edge(ring, 0.022, 0.026, n, 0.0034, RED))


def scarf(fig, on, centre):
    stripes = lambda f: wool.yarn(lambda s: np.where((f(s) % 1 < 0.45)[..., None], rgb(CREAM), rgb(RED)), 0.07)
    ribs = lambda s: wool.rib(s.v * s.long / 0.026, s.u * s.around / 0.021, 2, 1, 0.011)
    for i, (y, r, tilt, turn) in enumerate(((1.302, 0.262, 0.1, 0.0), (1.372, 0.232, -0.09, 0.4))):
        a = np.linspace(np.pi, 3 * np.pi, 29)
        ring = np.stack([np.sin(a) * r, y + np.cos(a + turn) * tilt * r + 0.008 * np.sin(a * 3), np.cos(a) * r * 0.97 + 0.012], -1)
        base, mid = (tube(ring, k, flat=0.82, up=(0, 1, 0), round_ends=False) for k in (0.064, 1e-5))
        rolled = lambda u, v, base=base, mid=mid: base(u, v) + unit(base(u, v) - mid(u, v)) * (0.0075 * np.sin((np.asarray(u) * 2 + np.asarray(v) * 5) * TURN) + 0.006 * np.sin((np.asarray(u) * 3 - np.asarray(v) * 8) * TURN))[..., None]
        fig.add(f'Scarf{i}', rolled, (10, 30), only('Torso'), stripes(lambda s: s.v * 12), ribs, density=0.85, counts=[(10, 30), (6, 14), (4, 8)])
    for name, az, long, lift in (('EndA', 0.78, 0.62, 0.05), ('EndB', 0.4, 0.42, 0.03)):
        els = [0.98, 0.8, 0.55, 0.3, 0.05, -0.2] if long > 0.5 else [0.98, 0.8, 0.6, 0.4, 0.2, 0.05]
        path = [on(az + 0.04 * np.sin(i * 1.7), el, lift + 0.012 * np.sin(i * 1.4) + (0.02 if i < 2 else 0)) for i, el in enumerate(els)]
        parts.scarf_end(fig, name, path, [unit(p - centre) for p in path], 0.084, 0.026, only('Torso'), stripes(lambda s: s.v * (6 if long > 0.5 else 4) + 0.1), lambda s: wool.rib(s.u * s.around / 0.026, s.along / 0.021, 2, 1, 0.011), 0.0, low=(12, 10), fringe_colour=RED, long=0.09)


def arm(fig, side):
    """A branch with a knee, knots and three fingers. On his left hand hangs a mitten that somebody lost."""
    s = side
    name = 'LR'[s < 0]
    p0, p1 = fig.joints[name + 'Upper'], fig.joints[name + 'Fore']
    at = lambda o, x, y, z=0.0: o + vec(s * x, y, z)
    bark = lambda q: wool.hues(mix(rgb('#3d2a20'), rgb('#8a6448'), smooth(-0.003, 0.004, q.high)[..., None]), q.p, 0.2, size=0.02)
    rough = lambda q: 0.004 * np.sin(q.u * TURN * 3 + q.along * 55 + 2 * noise(q.p, 0.05, 3)) + 0.003 * layers(q.p, 0.03, 5, 3)
    mine = dict(density=0.75, fibres=fur(1500, 0.02, 0.0009, 0.9, None, 0.8, 0.2))
    upper, fore = only(name + 'Upper'), only(name + 'Fore')
    fig.add('Upper' + name, tube([at(p0, -0.14, -0.03), at(p0, 0.02, 0.005), at(p0, 0.13, 0.02, 0.01), at(p0, 0.27, -0.016), at(p0, 0.4, 0)], [[0, 0.04], [0.3, 0.034], [0.5, 0.037], [0.55, 0.031], [1, 0.03]]), (9, 12), upper, bark, rough, counts=[(9, 12), (5, 6), (4, 3)], **mine)
    fig.add('Twig' + name, tube([at(p0, 0.17, 0.01), at(p0, 0.22, 0.075, 0.015), at(p0, 0.235, 0.15, 0.04), at(p0, 0.27, 0.19, 0.045)], [[0, 0.02], [0.5, 0.0145], [1, 0.006]]), (6, 6), upper, bark, rough, counts=[(6, 6), (4, 3), (3, 2)], **mine)
    fig.add('Fore' + name, tube([at(p1, -0.02, 0), at(p1, 0.08, 0.014), at(p1, 0.17, 0.004, 0.01), at(p1, 0.31, 0)], [[0, 0.031], [0.35, 0.026], [0.5, 0.0285], [1, 0.024]]), (8, 9), fore, bark, rough, counts=[(8, 9), (5, 4), (4, 2)], **mine)
    if s > 0:
        # The mitten of a child on a branch, a little empty.
        knit = lambda q: np.where((wool.chart(STAR, q.stitches(24, 0.95)[0] + 4, q.stitches(24, 0.95)[1] - 2) & (q.v > 0.15) & (q.v < 0.8))[..., None], rgb(CREAM), rgb('#c8402c'))
        m = along(at(p1, 0.36, 0.0), vec(1, 0.12, 0.05), (0, 0.2, 1))
        hand = tube([[0, -0.1, 0], [0, -0.03, 0.0], [0.004, 0.05, 0.006], [0.0, 0.11, 0.0], [-0.006, 0.155, -0.018]], [[0, 0.062], [0.22, 0.058], [0.5, 0.074], [0.75, 0.069], [0.9, 0.046], [1, 0.0]], up=(0, 0, 1), flat=0.72, round_ends=False)
        fig.add('Mitten', moved(hand, m), (13, 9), fore, wool.yarn(knit, 0.06, 0.55), lambda q: wool.knit(*q.stitches(24, 0.95), 0.0065), density=1.1, counts=[(13, 9), (7, 4), (5, 3)])
        fig.add('Thumb', moved(tube([[0.03, -0.01, 0], [0.07, 0.03, 0], [0.095, 0.075, -0.004]], [[0, 0.03], [0.6, 0.031], [1, 0.022]], flat=0.85), m), (8, 5), fore, wool.yarn(rgb('#c8402c')), lambda q: wool.knit(*q.stitches(12), 0.0065), counts=[(8, 5), (5, 3), (4, 2)])
        cuff = lathe([[-0.14, 0.056], [-0.145, 0.068], [-0.12, 0.074], [-0.08, 0.07], [-0.072, 0.06]])
        fig.add('MittenCuff', moved(cuff, m), (12, 5), fore, wool.yarn(rgb(CREAM)), lambda q: wool.rib(*q.stitches(26), 1, 1), counts=[(12, 5), (7, 2), (5, 1)])
        return
    for i, (y, z, long) in enumerate(((0.1, 0.035, 0.14), (0.0, -0.025, 0.18), (-0.085, 0.05, 0.13))):
        fig.add(f'Finger{i}', tube([at(p1, 0.28, 0), at(p1, 0.32 + long * 0.4, y * 0.65, z * 0.5), at(p1, 0.32 + long * 0.75, y * 0.8, z), at(p1, 0.32 + long, y * 1.1, z)], [[0, 0.019], [0.45, 0.0165], [0.6, 0.018], [1, 0.007]]), (6, 7), fore, bark, rough, counts=[(6, 7), (4, 4), (3, 2)], **mine)


def hat(fig, face):
    """A long stocking hat. It is one piece with its brim, because he lifts it."""
    hat_ = only('Hat')
    m = placed((-0.02, 1.7, -0.012), rotation(x=-0.17, z=0.09))
    crown = [[0.0, -0.02, 0.0], [0.005, 0.07, -0.01], [0.03, 0.17, -0.025], [0.09, 0.255, -0.035], [0.185, 0.29, -0.03], [0.28, 0.235, -0.01], [0.325, 0.13, 0.015], [0.335, 0.045, 0.03]]
    size = [[0, 0.245], [0.14, 0.258], [0.3, 0.215], [0.45, 0.16], [0.6, 0.118], [0.75, 0.086], [0.9, 0.056], [1, 0.03]]
    base, mid = (tube(crown, r, up=(0, 0, 1), round_ends=False) for r in (size, 1e-5))
    fold = Creases([[0.1, 0.36, 0.5, 0.42, 0.04, 0.022], [0.5, 0.45, 0.95, 0.4, 0.04, 0.024], [0.85, 0.52, 1.25, 0.5, 0.036, 0.02], [0.2, 0.58, 0.6, 0.62, 0.034, 0.018], [0.6, 0.68, 1.05, 0.64, 0.03, 0.014], [0.35, 0.16, 0.42, 0.3, 0.045, 0.012]], wide=1.4)
    shape = lambda u, v: base(u, v) + unit(base(u, v) - mid(u, v)) * fold(u, v)[..., None]

    def pattern(s):
        c, r = s.stitches(64)
        r = r - 4
        on = (r % 26 < 15) & wool.chart(STAR, c, r % 26) & (s.v < 0.62) | (np.abs(r % 26 - 20.5) < 1.6) & ((np.floor(c) + np.floor(r)) % 2 == 0)
        return np.where(on[..., None], rgb(CREAM), rgb(GREEN))
    fig.add('Hat', moved(shape, m), (28, 26), hat_, wool.yarn(pattern, 0.07, 0.6), lambda s: wool.knit(*s.stitches(64), 0.011), density=0.9, counts=[(28, 25), (14, 12), (8, 6)])
    brim = lathe([[0.03, 0.238, 0.23], [-0.015, 0.262, 0.256], [-0.004, 0.292, 0.285], [0.04, 0.3, 0.292], [0.086, 0.292, 0.285], [0.098, 0.268, 0.262], [0.085, 0.25, 0.244]], lambda p, a, v: p + np.stack([0 * a, 0.011 * np.sin(a * 2 + 1.4) + 0.005 * np.sin(a * 5), 0 * a], -1))
    fig.add('Brim', moved(brim, m), (28, 7), hat_, wool.yarn(rgb(RED), 0.07, 0.6), lambda s: wool.rib(*s.stitches(72), 2, 1, 0.013), density=0.85, counts=[(28, 7), (14, 3), (9, 2)])
    # The hollow of the hat is dark when he lifts it.
    inside = lathe([[0.045, 0.0], [0.043, 0.1], [0.035, 0.2], [0.02, 0.25]])
    fig.add('Lining', moved(inside, m), (12, 3), hat_, '#2a2422', density=0.12, inside=True, counts=[(12, 2), (8, 1), (6, 1)])
    parts.pompon(fig, 'Pompon', (m @ vec(0.337, -0.03, 0.036, 1))[:3], 0.086, hat_, '#fbf5ea')
    # Holly on the brim.
    k = m @ frame(vec(0.13, 0.05, 0.272), vec(0.43, 0.12, 1))
    for i, (turn, long) in enumerate(((0.5, 0.115), (2.5, 0.1), (-1.15, 0.085))):
        def leaf(x, t, lift, long=long):
            w = 0.034 * np.sin(np.clip(t, 0.02, 0.98) * np.pi) ** 0.7 * (1 + 0.3 * np.abs(np.sin(t * np.pi * 3)) ** 2)
            return np.stack([t * long, x * w, 0.012 + lift + 0.012 * np.sin(t * 3) + 0.01 * np.abs(x)], -1)
        fig.add(f'Leaf{i}', moved(parts.slab(leaf, 0.006, 0.1), k @ placed((0, 0, 0), rotation(z=turn))), (8, 6), hat_, lambda s: wool.hues(rgb('#3f8a4a'), s.p, 0.16), lambda s: wool.felt(s.p, 0.001), open_cage=0.8, density=1.0, levels=(0, 1), counts=[(8, 6), (4, 3), (3, 2)])
    for i, (x, y) in enumerate(((0.0, 0.012), (0.026, -0.012), (-0.018, -0.018))):
        fig.add(f'Berry{i}', moved(ball((x, y, 0.03), 0.0185), k), (8, 6), hat_, '#c81f2c', flags=1, density=0.7, levels=(0, 1), counts=[(8, 6), (5, 3), (4, 2)])
