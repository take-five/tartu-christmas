"""The hedgehog who bakes: a barrel of a body, a long nose, sleeves rolled up, an apron and a baker's hat that has lost its form."""
import numpy as np
import parts
import wool
from kit import threads
from parts import HALF, Face, Wrap, along, only
from shape import (TURN, Creases, ball, bar, cut, egg, frame, join, lathe, layers, mix, moved, noise, placed, rgb, rotation, scattered, smooth, tube,
                   unit, vec)

FACE, FUR, DARK, LIGHT = '#f0d6b2', '#6d4a35', '#3c271d', '#e3c59c'
SWEATER, CREAM, LINEN, RED, HEART, KNIT = '#3d6f78', '#efe3cd', '#d8c8a8', '#b2342f', '#c4262e', '#c9803a'
# The front of the sweater from the bottom: dots, a zigzag, trees with a star between them, and dots again. Twelve stitches wide.
PATTERN = ['#...#...#...', '............', '.....#......', '....###.....', '.....#.....#', '....###...#.', '...#####.#.#', '....###...#.', '..#######..#', '...#####....', '.#########..', '.....#......', '............',
           '#.....#.....', '##...###...#', '.##.##.##.##', '..###...###.', '...#.....#..', '............', '#...#...#...']


def make(fig):
    j = fig.joints
    y0 = 1.13
    trunk = parts.torso(fig)

    # The body under a sweater that sags over its lower edge.
    body = Wrap([[0.2, 0.3, 0.3, 0.02], [0.27, 0.335, 0.335, 0.035], [0.33, 0.385, 0.395, 0.05], [0.42, 0.405, 0.43, 0.06], [0.52, 0.4, 0.43, 0.055], [0.62, 0.37, 0.385, 0.035], [0.72, 0.325, 0.325, 0.01],
                 [0.8, 0.285, 0.28, -0.005], [0.87, 0.235, 0.235, -0.01], [0.93, 0.18, 0.185, 0.0], [1.0, 0.15, 0.16, 0.01]])
    folds = Creases(scattered(3, 9, (0, 1, 0.12, 0.42), (-0.25, 0.25), (0.2, 0.42), (0.035, 0.055), (0.006, 0.012)) + scattered(8, 8, (0, 1, 0.6, 0.85), (0.6, 2.2), (0.15, 0.3), (0.03, 0.05), (0.005, 0.01)), wide=2.6)
    sag = lambda a: 0.012 * np.sin(a * 2 + 0.7) + 0.008 * np.sin(a * 3 + 2)
    rings = [[0.262, 0.30, 0.30, 0.03], [0.25, 0.325, 0.325, 0.03], [0.262, 0.34, 0.34, 0.032], [0.3, 0.345, 0.35, 0.038], [0.318, 0.36, 0.37, 0.045]] + [r for r in body.rows.tolist() if r[0] > 0.32]

    def drop(p, a, v):
        n = unit(p * [1, 0, 1])
        q = p + n * folds(a / TURN + 0.5, v)[..., None]
        q[..., 1] += sag(a) * smooth(0.45, 0.25, p[..., 1])
        return q
    columns = 72

    def sweater(s):
        c, r = s.stitches(columns)
        edge = smooth(0.13, 0.115, s.along)
        return mix(wool.knit(c, r), wool.rib(c, r, 2, 1), edge)

    def is_light(s):
        c, r = s.stitches(columns)
        return wool.chart(PATTERN, c + 6.5, r - 5) & (r > 5) & (r < 5 + len(PATTERN))
    # One plain dark shape was all that one saw of a hedgehog without an apron.
    wools = lambda s: np.where(is_light(s)[..., None], rgb(CREAM), rgb(SWEATER))
    fig.add('Sweater', lathe(rings, drop), (38, 17), trunk, wool.yarn(wools), sweater, dye=lambda s: 1 - is_light(s).astype(float), counts=[(38, 17), (18, 9), (10, 5)])

    # Short trousers of thick felt.
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    creases = Creases([[0.1, 0.35, 0.6, 0.42, 0.06, 0.01], [0.45, 0.55, 1.0, 0.6, 0.06, 0.011], [0.2, 0.72, 0.7, 0.68, 0.05, 0.01]], wide=1.6)
    limb = tube([hip + [0, 0.04, 0], hip - [0, 0.06, 0], knee, ankle + [0, 0.07, 0]], [[0, 0.125], [0.5, 0.122], [0.85, 0.115], [0.95, 0.118], [1, 0.09]], round_ends=False,
                warp=lambda p, a, v, r: p + unit(p - [hip[0] + 0.01, 0, 0] * np.array([1, 0, 1]) - p * [0, 1, 0]) * creases(a / TURN, v)[..., None])
    fig.add('Trousers', limb, (14, 8), parts.leg(fig), lambda s: wool.hues(rgb('#4a3a38'), s.p, 0.12), lambda s: 0.0022 * np.abs(np.sin(s.u * TURN * 26)) ** 0.6 + wool.felt(s.p, 0.001), both=True, density=0.7, counts=[(14, 8), (8, 4), (5, 2)])
    parts.add_boots(fig, 0.185, 0.3, 0.2, lambda s: wool.hues(rgb('#7d5a41'), s.p, 0.14, size=0.03), lambda s: wool.felt(s.p, 0.0016), slouch=0.012, leg_wide=0.092, fibres=dict(count=9000, long=0.022, thick=0.0009, lie=0.92))
    m = parts.foot_frame(fig)
    roll = lathe([[0.168, 0.075], [0.16, 0.098], [0.172, 0.112], [0.195, 0.114], [0.215, 0.105], [0.218, 0.09], [0.205, 0.08]], lambda p, a, v: p * [1, 1, 1] + np.stack([0 * a, 0.007 * np.sin(a * 2 + 1), 0 * a], -1))
    fig.add('Roll', moved(roll, m @ placed((0, 0, -0.006))), (16, 6), parts.foot(fig, 0.1, 0.16), wool.yarn(rgb(CREAM)), lambda s: wool.rib(*s.stitches(48), 1, 1), both=True, density=0.7, counts=[(16, 6), (9, 3), (6, 2)])

    # Sleeves, rolled up above the wrist, and the fur of the arm below them.
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']
    end = mix(b, c, 0.42)
    fold = Creases([[0.55, 0.42, 0.95, 0.5, 0.04, 0.012], [0.6, 0.55, 1.0, 0.52, 0.04, 0.011], [0.1, 0.3, 0.45, 0.42, 0.05, 0.01], [0.3, 0.12, 0.7, 0.2, 0.05, 0.012], [0.7, 0.66, 1.15, 0.6, 0.04, 0.012], [0.05, 0.75, 0.5, 0.7, 0.04, 0.011]], wide=1.6)
    points = [vec(a[0] - 0.12, a[1] + 0.0, 0), a + vec(-0.01, 0.005, 0), mix(a, b, 0.5), b + vec(0.004, -0.006, 0), end]
    base, middle = (tube(points, r, round_ends=False) for r in ([[0, 0.085], [0.2, 0.112], [0.45, 0.112], [0.7, 0.1], [0.92, 0.098], [1, 0.094]], 1e-5))

    def upper(u, v):
        p, q = base(u, v), middle(u, v)
        return p + unit(p - q) * fold(u, v)[..., None]
    arm = parts.arm(fig)
    fig.add('Sleeve', upper, (16, 10), arm, wool.yarn(rgb(SWEATER)), lambda s: wool.knit(*s.stitches(26)), dye=1.0, both=True, counts=[(16, 10), (9, 5), (6, 3)])
    way = unit(c - b)
    cuff = moved(lathe([[-0.05, 0.088], [-0.052, 0.108], [-0.035, 0.121], [-0.01, 0.123], [0.012, 0.12], [0.024, 0.108], [0.018, 0.086], [-0.01, 0.07]], lambda p, a_, v: p + np.stack([0 * a_, 0.008 * np.sin(a_ + 0.8) + 0.004 * np.sin(3 * a_), 0 * a_], -1)), along(end, way))
    fig.add('Cuff', cuff, (16, 7), only('LForearm'), wool.yarn(rgb(SWEATER) * 1.2), lambda s: wool.rib(*s.stitches(36), 2, 1, 0.009), dye=1.0, both=True, counts=[(16, 7), (9, 3), (6, 2)])
    fur = dict(count=9000, long=0.02, thick=0.0008, lie=0.94, flow=lambda p: np.broadcast_to(way, p.shape), curl=0.25, tint=0.22)
    fig.add('Forearm', tube([end - way * 0.05, mix(end, c, 0.5), c + way * 0.02], [[0, 0.07], [0.6, 0.06], [1, 0.052]], round_ends=False), (11, 4), parts.arm(fig), lambda s: wool.hues(rgb(FACE) * 0.92, s.p, 0.12), lambda s: wool.felt(s.p, 0.002), both=True, fibres=fur, density=0.8, counts=[(11, 4), (7, 2), (5, 1)])
    paw(fig, fur)

    apron(fig, body, trunk, folds)
    head(fig, y0)
    kerchief(fig, body)
    parts.add_mug(fig, RED, CREAM, 1.05)


def paw(fig, fur, colour=FACE, size=1.0, **more):
    """A hand of felt with three thick fingers that are held together."""
    m = parts.hand_frame(fig)
    k = size
    solid = egg(vec(0, 0.045, 0) * k, vec(0.062, 0.07, 0.042) * k)
    for x, y, r in ((-0.036, 0.098, 0.024), (0.0, 0.112, 0.026), (0.036, 0.1, 0.024)):
        solid = join(solid, bar(vec(x * 0.8, 0.05, 0.004) * k, vec(x, y, -0.014) * k, 0.027 * k, r * k), 0.008 * k)
    solid = join(solid, bar(vec(0, -0.04, 0) * k, vec(0, 0.01, 0) * k, 0.047 * k), 0.02 * k)
    from shape import radial
    shape = radial(solid, vec(0, 0.045, 0) * k, 0.4)
    fig.add('Paw', moved(shape, m), (16, 10), only('LHand'), lambda s: wool.hues(rgb(colour), s.p, 0.12), lambda s: wool.felt(s.p, 0.0014), both=True, fibres={**fur, 'count': 6000, 'long': 0.018}, density=1.2, counts=[(16, 10), (9, 5), (6, 3)], **more)
    thumb = tube(np.array([[0.03, 0.0, 0.0], [0.062, 0.022, -0.004], [0.084, 0.056, -0.014]]) * k, [[0, 0.03 * k], [0.6, 0.027 * k], [1, 0.022 * k]])
    fig.add('Thumb', moved(thumb, m), (8, 5), only('LHand'), lambda s: wool.hues(rgb(colour), s.p, 0.12), lambda s: wool.felt(s.p, 0.0014), both=True, fibres={**fur, 'count': 1800, 'long': 0.018}, density=1.1, counts=[(8, 5), (5, 3), (4, 2)], **more)


def apron(fig, body, bones, folds):
    low, waist, top = 0.175, 0.62, 0.86
    pleats = lambda a, y: 0.017 * (1 - 1.7 * np.abs(np.sin(a * 6.5 + 0.8 * np.sin(a * 3) + 2)) ** 1.3) * smooth(waist + 0.01, waist - 0.07, y) * mix(0.75, 1.1, smooth(waist, low, y)) + 0.014 * np.sin(a * 4 + 0.8) * smooth(waist - 0.1, low, y) + 0.02 * smooth(0.46, 0.3, y) + 0.014 * smooth(waist, waist - 0.1, y)
    fall = pleats
    # The pocket lies flat.
    pleats = lambda a, y: mix(fall(a, y), 0.03, np.exp(-((a + 0.42) / 0.36) ** 4 - ((y - 0.4) / 0.13) ** 4))

    def at(x, t, lift):
        y = mix(low, top, t)
        bib = mix(0.62, 0.5, smooth(waist, top, y))
        half = mix(mix(1.72, 1.32, smooth(low, waist, y)), bib, smooth(waist - 0.02, waist + 0.13, y) ** 0.6)
        a = x * half
        # The lower corners are round and the edge hangs a little uneven.
        y = y + (0.05 * np.abs(x) ** 6 + 0.01 * np.sin(a * 2.3 + 1)) * smooth(0.25, 0.0, t) - 0.02 * x * x * smooth(0.85, 1, t)
        u = a / TURN + 0.5
        pull = 0.008 * np.exp(-((y - waist) / 0.025) ** 2)
        return body.at(a, y, lift + 0.021 + pleats(a, y) - pull + np.maximum(0, 0.8 * folds(u, np.clip((y - 0.22) / 0.78, 0, 1))))
    cloth = parts.slab(at, 0.02, 0.035)

    # Knitted hearts that somebody sewed on: [angle, height, size].
    patches = [[0.0, 0.745, 0.05]] + [[a, 0.39 + 0.012 * np.sin(a * 5), 0.047] for a in (-1.5, -1.02, 0.12, 0.6, 1.06, 1.52)]
    across = lambda y: np.interp(y, [0.2, 0.42, 0.62, 0.86], [0.34, 0.43, 0.38, 0.25])
    stitch = lambda s: (np.arctan2(s.p[..., 0], s.p[..., 2]) * across(s.p[..., 1]) / 0.0125, s.p[..., 1] / 0.0105)

    def hearts(p):
        a, y = np.arctan2(p[..., 0], p[..., 2]), p[..., 1]
        inside = np.zeros(a.shape, bool)
        for a0, y0, r in patches:
            u, v = (a - a0) * across(y) / r / 0.92, (y - y0) / r / 0.92 + 0.12
            inside |= (u * u + v * v - 1) ** 3 - u * u * v ** 3 < 0
        return inside

    def weave(s):
        f = s.p * 420
        return 0.0006 * (np.sin(f[..., 0]) * np.sin(f[..., 1])) + wool.felt(s.p, 0.0008, 0.02)

    def colour(s):
        c = wool.hues(rgb(LINEN), s.p, 0.06)
        # Flour, and a stripe of red thread along the lower edge.
        y = s.p[..., 1]
        stripe = (np.abs((s.v * 1.0 - 0.062) * 0.7) < 0.0045) | (np.abs((s.v - 0.088) * 0.7) < 0.002)
        cross = (np.abs((s.v - 0.118) * 0.7) < 0.011) & (np.abs(((s.u / 0.74) * 46) % 1 - 0.5) + np.abs((s.v - 0.118) * 0.7) / 0.026 < 0.42)
        c = np.where((stripe | cross)[..., None], rgb(RED), c)
        red = rgb(HEART) * mix(0.55, 1.12, np.clip(wool.legs(*stitch(s)), 0, 1))[..., None]
        return np.where(hearts(s.p)[..., None], red, c)
    cloth_of = lambda s: weave(s) + np.where(hearts(s.p), 0.0035 + 0.9 * wool.knit(*stitch(s), 0.006), 0)
    piece = fig.add('Apron', cloth, (44, 13), bones, colour, cloth_of, density=1.0, open_cage=0.8, counts=[(60, 11), (28, 5), (13, 3)], worn='work')
    x = np.linspace(-0.955, 0.955, 120)
    line = at(x, 0 * x + 0.016, 0.02)
    piece.extra.append(parts.along_edge(line, 0.013, 0.016, body.out(x * 1.6, 0 * x + 0.2), colour=RED))
    # Thick cream thread over the edge of each heart.
    lie = lambda a, y, lift: body.at(a, y, 0.041 + lift + pleats(a, y) - 0.008 * np.exp(-((y - waist) / 0.025) ** 2) + np.maximum(0, 0.8 * folds(a / TURN + 0.5, np.clip((y - 0.22) / 0.78, 0, 1))))
    for a0, y0, r in patches:
        t = (np.arange(18) + 0.5) / 18 * TURN
        shape = np.stack([16 * np.sin(t) ** 3, 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)], -1) / 15.5
        lines = np.stack([lie(a0 + shape[:, 0] * k * r / across(y0), y0 + shape[:, 1] * k * r, 0.007) for k in (0.76, 0.93, 1.1)], 1)
        piece.extra.append(threads(lines, 0.0021, CREAM))

    string = lambda y, lift: [body.at(a, y + 0.006 * np.sin(a * 2), mix(lift, 0.012, smooth(0.75, 1.35, abs(a)))) for a in np.linspace(-np.pi, np.pi, 25)]
    fig.add('Band', tube(string(waist, 0.03), 0.021, flat=0.5, up=(0, 0.2, 1), round_ends=False, warp=None), (7, 30), bones, LINEN, lambda s: 0.0012 * np.sin(s.along * 900), density=0.7, counts=[(7, 30), (4, 14), (3, 8)], worn='work')
    # The bow of the band on the back.
    m = body.frame(np.pi, waist, 0.045)
    for i, (sx, long, dip) in enumerate(((1, 0.12, 0.02), (-1, 0.105, 0.035))):
        loop = tube(np.array([[0, 0, 0], [0.05 * sx, 0.045, 0.012], [long * sx, 0.02 - dip, 0.02], [0.055 * sx, -0.035 - dip, 0.02], [0, 0, 0.006]]), 0.016, flat=0.4, up=(0, 0, 1))
        fig.add(f'Loop{i}', moved(loop, m), (6, 10), bones, LINEN, lambda s: 0.0012 * np.sin(s.along * 900), density=0.5, levels=(0, 1), counts=[(6, 10), (4, 6), (3, 3)], worn='work')
        end = tube(np.array([[0, 0, 0.004], [0.03 * sx, -0.07, 0.014], [0.055 * sx, -0.15, 0.008], [0.06 * sx, -0.22 - dip, 0.02]]), 0.016, flat=0.4)
        fig.add(f'End{i}', moved(end, m), (6, 7), bones, LINEN, lambda s: 0.0012 * np.sin(s.along * 900), density=0.5, levels=(0, 1), counts=[(6, 7), (4, 4), (3, 3)], worn='work')
    # Straps from the bib over the shoulders.
    for side in (1, -1):
        path = [body.at(side * 0.47, 0.835, 0.03), body.at(side * 0.5, 0.88, 0.03), vec(side * 0.15, 0.965, 0.09), vec(side * 0.165, 0.985, -0.02), vec(side * 0.13, 0.93, -0.16), body.at(side * 0.12 + np.pi, 0.8, 0.02), body.at(np.pi - side * 0.18, waist, 0.03)]
        fig.add('Strap' + 'LR'[side < 0], tube(path, 0.02, flat=0.4, up=(0, 0, 1)), (6, 14), bones, LINEN, lambda s: 0.0012 * np.sin(s.along * 900), density=0.6, levels=(0, 1), counts=[(6, 14), (4, 8), (3, 3)], worn='work')
        parts.add_button(fig, 'Button' + 'LR'[side < 0], body.frame(side * 0.44, 0.83, 0.045), 0.019, only('Spine2'), '#7a4a2a', wood=True, levels=(0,), worn='work')

    # A pocket that hangs open, with a wooden spoon and a whisk of twigs.
    def pocket(x, t, lift):
        y = mix(0.33, 0.475, t)
        a = -0.42 + x * (0.27 + 0.02 * t) * (1 - 0.12 * np.maximum(0, 0.3 - t) / 0.3 * np.abs(x) ** 2)
        gape = 0.028 * smooth(0.45, 1, t) * (1 - x * x)
        return body.at(a, y - 0.012 * (1 - x * x) * t + 0.02 * np.abs(x) ** 5 * smooth(0.4, 0, t), lift + 0.034 + gape + pleats(a, y))
    fig.add('Pocket', parts.slab(pocket, 0.008, 0.08), (16, 5), bones, lambda s: wool.hues(rgb('#c9b48f'), s.p, 0.08), weave, open_cage=0.8, density=1.0, levels=(0, 1), counts=[(16, 5), (8, 2), (6, 1)], worn='work')
    x = np.linspace(-0.97, 0.97, 50)
    n = body.out(-0.42 + x * 0.27, 0 * x + 0.4)
    for t, k in ((0.86, 1),):
        fig.pieces[-1].extra.append(parts.running(pocket(x, 0 * x + t, 0.004), n, 0.009, 0.008, colour=RED))
    for i, (a, lean, long, tip) in enumerate(((-0.5, 0.18, 0.30, (0.034, 0.05, 0.012)), (-0.33, -0.12, 0.26, (0.012, 0.02, 0.012)))):
        foot_ = body.at(a, 0.37, 0.05)
        head_ = foot_ + vec(np.sin(lean) * long, np.cos(lean) * long, 0.035)
        head_ = body.at(np.arctan2(head_[0], head_[2] - 0.05), head_[1], 0.075)
        way = unit(head_ - foot_)
        spoon = tube([foot_, mix(foot_, head_, 0.5), head_ - way * 0.03, head_, head_ + way * tip[1]], [[0, 0.009], [0.72, 0.009], [0.86, tip[0]], [0.96, tip[0] * 0.8], [1, 0.004]], flat=lambda t: mix(1, tip[2] / tip[0], smooth(0.7, 0.85, t)), up=body.out(a, 0.5))
        fig.add(f'Spoon{i}', spoon, (7, 9), bones, lambda s: wool.hues(rgb('#a9713f'), s.p * [6, 1, 6], 0.2, 4, 0.05), density=0.9, levels=(0, 1), counts=[(7, 9), (4, 5), (3, 2)], worn='work')


def head(fig, y0):
    c = vec(0, y0 + 0.04, 0)
    solid = join(egg(c, (0.262, 0.245, 0.25)), egg((0, y0 - 0.06, 0.05), (0.235, 0.17, 0.2)), 0.05)
    # Cheeks hang a little. The snout goes up at its end.
    for s in (1, -1):
        solid = join(solid, egg((0.125 * s, y0 - 0.075, 0.145), (0.105, 0.09, 0.1)), 0.05)
        solid = join(solid, bar((0.05 * s, y0 + 0.115, 0.21), (0.15 * s, y0 + 0.105, 0.165), 0.032, 0.035), 0.04)
    solid = join(solid, bar((0, y0 - 0.02, 0.16), (0.004, y0 + 0.02, 0.45), 0.108, 0.04), 0.06)
    solid = join(solid, egg((0, y0 + 0.03, 0.46), (0.042, 0.038, 0.035)), 0.02)
    # The lower jaw is short, so the snout hangs over it.
    solid = join(solid, bar((0, y0 - 0.115, 0.13), (0, y0 - 0.078, 0.30), 0.08, 0.038), 0.03)
    face = Face(fig, solid, c)
    # The mouth is a groove that goes up at the corners.
    mouth = [(0.0, y0 - 0.05, 0.35), (0.032, y0 - 0.058, 0.32), (0.075, y0 - 0.056, 0.25), (0.125, y0 - 0.02, 0.215)]
    grooves = [q for s in (1, -1) for q in ([(x * s * (1.0 if s > 0 else 0.93), y + (0.008 if s > 0 and x > 0.1 else 0), z) for x, y, z in mouth],)]
    lines = []
    for line in grooves:
        pts = np.array([face.surface.along(np.array(p) - c) for p in line])
        lines.append(pts)
        for a, b in zip(pts[:-1], pts[1:]):
            solid = cut(solid, bar(a, b, 0.0115), 0.01)
    for s in (1, -1):
        m = face.frame(0.44 * s, 0.23)
        solid = cut(solid, egg(m[:3, 3] + m[:3, 2] * 0.012, 0.052), 0.03)
    face.refresh(solid)

    fur, dark, blush = rgb(FACE), rgb(DARK), rgb('#d98a70')
    edge = lambda az: mix(1.02, -0.62, smooth(0.55, 1.3, np.abs(az)))
    line_points = np.concatenate([mix(np.repeat(l[:-1], 8, 0), np.repeat(l[1:], 8, 0), np.tile(np.linspace(0, 1, 8), len(l) - 1)[:, None]) for l in lines])

    near = lambda p: np.min(np.linalg.norm(p[..., None, :] - line_points[::3], axis=-1), -1)

    def skin(s):
        d = s.p - c
        az, el = np.arctan2(d[..., 0], d[..., 2]), np.arctan2(d[..., 1], np.hypot(d[..., 0], d[..., 2]))
        col = wool.hues(fur, s.p, 0.1)
        n = layers(s.p, 0.03, 4)
        # Darker fur over the nose and between the eyes, light cheeks.
        ridge = np.exp(-(d[..., 0] / 0.05) ** 2) * smooth(0.12, 0.3, d[..., 2]) * smooth(-0.03, 0.05, s.p[..., 1] - y0 - 0.02)
        col = mix(col, rgb('#a87950'), (0.6 * ridge * (0.8 + 0.4 * n))[..., None])
        cheek = np.exp(-(np.linalg.norm((s.p - [0, y0 - 0.055, 0.21]) * [1, 1, 0.6] - np.sign(d[..., :1]) * [0.15, 0, 0], axis=-1) / 0.055) ** 2)
        col = mix(col, blush, (0.62 * cheek)[..., None])
        around = np.exp(-((np.abs(az) - 0.44) / 0.24) ** 2 - ((el - 0.23) / 0.24) ** 2)
        col = mix(col, rgb('#b88a60'), (0.55 * around)[..., None])
        back = smooth(edge(az) - 0.1, edge(az) + 0.05, el + 0.05 * n)
        col = mix(col, rgb(FUR), back[..., None])
        far = near(s.p)
        return mix(col, rgb('#3a1810'), (0.95 * smooth(0.0165, 0.009, far))[..., None])

    def flow(p):
        d = p - c
        return unit(d * [1.2, 0.6, 0] + [0, 0.02, 0] - [0, 0, 0.12])
    fig.add('Head', parts.warped_face(face.surface, 0.4, 4.1, -1.35, 1.05), (36, 24), only('Head'), skin, lambda s: wool.felt(s.p, 0.0024), fibres=dict(count=60000, long=0.02, thick=0.00085, lie=0.95, where=lambda s: 1 - 0.97 * smooth(0.017, 0.012, near(s.p)), flow=flow, curl=0.5, tint=0.12), density=1.75, fine=0.0022, closed=False, inside=False, counts=[(36, 24), (17, 11), (10, 6)])

    felt = dict(count=2200, long=0.016, thick=0.001, lie=0.9, tint=0.14)
    lid = lambda s: wool.hues(rgb('#d2a679'), s.p, 0.12)
    for side, open_, tilt in ((1, 0.98, 0.10), (-1, 0.86, 0.12)):
        parts.add_eye(fig, face, side, 0.44, 0.23, 0.05, None, lid, sink=0.1, open_=open_, tilt=tilt, low_open=-0.72, hood=0.16, felt=felt, look=(0.0, 0.02), iris='#5a3216')
    parts.brow(fig, face, 'BrowL', [(0.2, 0.56), (0.42, 0.66), (0.66, 0.56)], 0.0125, lambda s: wool.hues(rgb('#5d3f2d'), s.p, 0.2), 1)
    parts.brow(fig, face, 'BrowR', [(-0.2, 0.6), (-0.42, 0.74), (-0.66, 0.66)], 0.0125, lambda s: wool.hues(rgb('#5d3f2d'), s.p, 0.2), 2)
    nose = ball((0.004, y0 + 0.044, 0.49), (0.05, 0.041, 0.038), rotation(x=-0.25))
    fig.add('Nose', nose, (12, 8), only('Head'), '#1b1112', lambda s: 0.0004 * noise(s.p, 0.01), flags=1, density=1.0, fine=0.0014, counts=[(12, 8), (8, 5), (5, 3)])
    # Round ears stand out of the spines.
    for side in (1, -1):
        m = face.frame(0.98 * side, 0.6, 0.0)
        z = unit(vec(0.35 * side, 0.12, 1))
        m = frame(m[:3, 3], z, unit(vec(0.8 * side, 1, 0)))
        ear = lathe([[-0.02, 0.0], [-0.02, 0.062], [-0.004, 0.078], [0.014, 0.08], [0.02, 0.068], [0.008, 0.052], [-0.004, 0.025], [-0.004, 0]])
        inner = rgb('#d79a7e')
        fig.add('Ear' + 'LR'[side < 0], moved(ear, m @ placed((0, 0.055, 0.02), rotation(x=HALF))), (14, 7), only('Head'), lambda s: mix(wool.hues(rgb('#8a6043'), s.p, 0.12), inner, smooth(0.6, 0.7, s.v)[..., None]), lambda s: wool.felt(s.p, 0.0016), fibres=dict(count=2500, long=0.018, thick=0.001, lie=0.8), density=1.0, counts=[(14, 7), (7, 4), (5, 2)])
    spines(fig, face, edge, c)
    hat(fig, y0)


def spines(fig, face, edge, c):
    """Long quills of rolled felt in layers, from the forehead down to the shoulder blades."""
    r = np.random.default_rng(11)
    # The mantle: a thick cap of fur below the quills that ends between the shoulders.
    def mantle(u, v):
        a = (np.asarray(u) - 0.5) * 2 * 2.25 + np.pi
        a = np.where(a > np.pi, a - TURN, a)
        el = mix(-1.12, 1.1, np.asarray(v))
        p = face.surface.on(a, el)
        lift = 0.028 * np.sin(np.clip(np.asarray(v), 0, 1) * np.pi) ** 0.3 * np.sin(np.clip(np.asarray(u), 0, 1) * np.pi) ** 0.3
        n = unit(p - c)
        back = smooth(0.0, -0.9, el) * smooth(1.4, 2.6, np.abs(a))
        return p + n * lift[..., None] + vec(0, -0.10, -0.10) * back[..., None]
    needles = dict(count=9000, long=0.07, thick=0.0024, lie=0.45, flow=lambda p: unit((p - c) * [1, 0.2, 1] + [0, -0.12, -0.12]), curl=0.2, tint=0.5, seed=5)
    neck = lambda p: {'Head': 1 - 0.55 * smooth(1.02, 0.9, p[:, 1]), 'Neck': 0.3 * smooth(1.02, 0.9, p[:, 1]), 'Spine2': 0.25 * smooth(1.02, 0.9, p[:, 1])}
    fig.add('Mantle', mantle, (22, 14), neck, lambda s: wool.hues(rgb('#4f3526'), s.p, 0.2), closed=False, fibres=needles, density=0.5, inside=None, dye='dark', slot='fur', counts=[(18, 11), (10, 7), (6, 4)])
    piece = fig.pieces[-1]
    g = np.linspace(0, 1, 9)
    p = piece.surface(*np.meshgrid(g, g))
    piece.flip = (np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0)) * (p - c)).sum() < 0

    ears = [face.on(0.98 * side, 0.6) + vec(0.03 * side, 0.05, 0.03) for side in (1, -1)]
    kinds = [[], [], []]
    n = 620
    golden = np.pi * (3 - np.sqrt(5))
    for i in range(n):
        y = 1 - 2 * (i + 0.5) / n
        a = i * golden % TURN - np.pi
        el = np.arcsin(y)
        if el < edge(a) + 0.03 or el > mix(0.86, 1.05, smooth(1.4, 2.6, abs(a))) or el < -0.85:
            continue
        a, el = a + r.normal() * 0.03, el + r.normal() * 0.03
        u = ((a + TURN) % TURN - np.pi) / 4.5 + 0.5
        if not 0.0 < u < 1.0:
            p, out = face.on(a, el), unit(face.on(a, el) - c)
        else:
            p = mantle(u, (el + 1.12) / 2.22) * 1.0
            out = unit(p - c)
        if min(np.linalg.norm((p + out * 0.05 - e) * [1, 1, 0.8]) for e in ears) < 0.095:
            continue
        rim = smooth(0.45, 0.0, el - edge(a))
        way = unit(out + vec(0, 0.22 * smooth(-0.2, 0.8, el) - 0.3 * smooth(0.1, -0.8, el), -0.42 + 0.1 * rim) + r.normal(size=3) * 0.12)
        size = r.uniform(0.85, 1.2) * mix(1.0, 0.66, rim) * mix(1, 0.85, smooth(0.6, 1, el))
        m = turned(p - out * 0.01, way, r.uniform(0, TURN), size)
        kinds[r.integers(3)].append((m, 'Head' if p[1] > 1.0 else 'Neck'))
    tones = [('#5b3d2c', '#e6c79c', '#3f2a20'), ('#6a4833', '#f0dcb8', '#463024'), ('#7a5439', '#d3a974', '#402a20')]
    for k, copies in enumerate(kinds):
        root, band, tip = (rgb(t) for t in tones[k])
        bend = (0.012, -0.008, 0.016)[k]
        quill = tube([[0, 0, 0], [0, 0.045, bend * 0.2], [0, 0.085, bend * 0.8], [0, 0.125, bend * 1.9]], [[0, 0.0105], [0.3, 0.0112], [0.7, 0.0072], [1, 0.0012]], round_ends=False)
        fig.add(f'Quill{k}', quill, (5, 3), None, lambda s, root=root, band=band, tip=tip: wool.hues(mix(mix(root, band, smooth(0.2, 0.62, s.v)[..., None]), tip, smooth(0.72, 0.86, s.v)[..., None]), s.p, 0.12, 4, 0.01), lambda s: wool.felt(s.p, 0.0008, 0.005), copies=copies, density=0.9, fine=0.002, dye='dark', slot='fur', counts=[(4, 2), (3, 1), (3, 1)], thins=True)


def turned(at, way, roll, size=1.0):
    y = unit(way)
    x = unit(np.cross(y, vec(0.3, 0.1, 1)))
    z = np.cross(x, y)
    x, z = x * np.cos(roll) + z * np.sin(roll), z * np.cos(roll) - x * np.sin(roll)
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x * size, y * size, z * size, at
    return m


def hat(fig, y0):
    """A soft crown that falls to the right of the figure, over a high band."""
    m = placed((-0.012, y0 + 0.225, -0.05), rotation(x=-0.16, z=0.1))
    line = lambda s: wool.hues(rgb('#e4d9c4'), s.p, 0.05, size=0.08)
    band = lathe([[0.0, 0.165], [-0.012, 0.188], [0.0, 0.2], [0.05, 0.203], [0.088, 0.2], [0.095, 0.185]], lambda p, a, v: p + unit(p * [1, 0, 1]) * (0.004 * np.sin(a * 5 + 1))[..., None])
    fig.add('HatBand', moved(band, m), (24, 6), only('Head'), line, lambda s: 0.0016 * np.abs(np.sin(s.along * 230)) + wool.felt(s.p, 0.001), density=0.85, counts=[(24, 6), (12, 3), (8, 2)], worn='hat1')
    fold = Creases([[0.2, 0.42, 0.42, 0.58, 0.05, 0.022], [0.55, 0.5, 0.8, 0.44, 0.05, 0.024], [0.85, 0.6, 1.1, 0.5, 0.055, 0.02], [0.35, 0.72, 0.65, 0.66, 0.06, 0.022], [0.1, 0.75, 0.3, 0.68, 0.05, 0.018], [0.68, 0.72, 0.95, 0.78, 0.05, 0.02]], wide=2.2)

    def slump(p, a, v):
        n = unit(p * [1, 0.6, 1] + 1e-9)
        pleat = np.abs(np.sin(a * 8.5 + 0.7 * np.sin(a * 2) + 0.4)) ** 0.7 - 0.5
        q = p + n * (pleat * 0.024 * smooth(0.0, 0.16, v) * smooth(0.95, 0.35, v) + fold(a / TURN + 0.5, v))[..., None]
        k = smooth(0.1, 0.75, v)
        lean = vec(-0.10, 0, -0.035)
        q = q + lean * k[..., None]
        # The far side hangs over the band.
        q[..., 1] -= smooth(0.05, -0.32, q[..., 0]) * 0.095 * k + 0.02 * np.sin(a * 3 + 1) * k
        return q
    crown = lathe([[0.075, 0.185], [0.095, 0.21], [0.12, 0.268], [0.17, 0.3], [0.225, 0.292], [0.262, 0.235], [0.275, 0.14], [0.268, 0.05], [0.262, 0.0]], slump)
    fig.add('Crown', moved(crown, m), (42, 14), only('Head'), line, lambda s: wool.felt(s.p, 0.0014, 0.015), density=0.85, counts=[(42, 14), (18, 7), (11, 4)], worn='hat1')
    beanie(fig, m)


def beanie(fig, m):
    """What hedgehogs wear when they do not bake: a knitted hat between the ears."""
    mine = dict(slot='hat', worn='hat2', dye=1.0)
    slump = lambda p, a, v: p + vec(0.03, -0.01, -0.05) * smooth(0.4, 1, v)[..., None]
    crown = lathe([[0.03, 0.185, 0.18], [0.07, 0.2, 0.195], [0.13, 0.19, 0.185], [0.18, 0.15, 0.145], [0.21, 0.09, 0.09], [0.22, 0.0, 0.0]], slump)
    fig.add('Beanie', moved(crown, m), (24, 9), only('Head'), wool.yarn(rgb(KNIT)), lambda s: wool.knit(*s.stitches(56), 0.0095), density=0.8, counts=[(24, 9), (12, 5), (8, 3)], **mine)
    brim = lathe([[0.02, 0.17, 0.165], [-0.012, 0.192, 0.188], [-0.004, 0.214, 0.208], [0.03, 0.22, 0.214], [0.066, 0.214, 0.208], [0.074, 0.196, 0.19]], lambda p, a, v: p + np.stack([0 * a, 0.007 * np.sin(a * 2 + 1), 0 * a], -1))
    fig.add('BeanieBrim', moved(brim, m), (24, 6), only('Head'), wool.yarn(rgb(KNIT) * 1.15), lambda s: wool.rib(*s.stitches(60), 2, 1, 0.01), density=0.8, counts=[(24, 6), (12, 3), (8, 2)], **mine)
    parts.pompon(fig, 'BeaniePompon', (m @ vec(0.03, 0.25, -0.05, 1))[:3], 0.068, only('Head'), CREAM, slot='hat', worn='hat2')


def kerchief(fig, body):
    """A red cloth, tied in front below the chin."""
    neck = lambda p: {'Spine2': 0.7 + 0 * p[:, 0], 'Neck': 0.3 + 0 * p[:, 0]}
    ring = [vec(np.sin(a) * 0.186, 0.925 + 0.02 * np.cos(a * 2) - 0.03 * np.cos(a), np.cos(a) * 0.196 + 0.012) for a in np.linspace(np.pi, 3 * np.pi, 21)]
    wrap = Creases(scattered(5, 14, (0, 1, 0, 1), (1.2, 1.9), (0.15, 0.3), (0.02, 0.035), (0.004, 0.009)), wide=0.35)
    base, mid = tube(ring, 0.04, flat=0.8, round_ends=False), tube(ring, 1e-5, flat=0.8, round_ends=False)

    def rolled(u, v):
        p, q = base(u, v), mid(u, v)
        return p + unit(p - q) * (0.008 * np.sin((np.asarray(u) * 3 + np.asarray(v) * 7) * TURN))[..., None]
    dots = lambda s: np.where((np.hypot((s.u * 6) % 1 - 0.5, (s.v * 34 + 0.5 * np.floor(s.u * 6)) % 1 - 0.5) < 0.2)[..., None], rgb(CREAM), wool.hues(rgb(RED), s.p, 0.1))
    fig.add('Kerchief', rolled, (9, 26), neck, dots, lambda s: wool.felt(s.p, 0.001), density=0.8, counts=[(9, 26), (6, 12), (4, 7)], worn='neck1')
    m = placed((0.012, 0.892, 0.236), rotation(x=-0.25, z=0.2))
    fig.add('Knot', moved(ball((0, 0, 0), (0.036, 0.03, 0.03)), m), (9, 6), neck, dots, lambda s: 0.003 * np.sin(s.u * TURN * 5), density=0.8, levels=(0, 1), counts=[(9, 6), (6, 3), (4, 2)], worn='neck1')
    for i, (sx, long, turn_) in enumerate(((1, 0.12, 0.5), (-1, 0.105, -0.75))):
        def tip(x, t, lift, sx=sx, long=long, turn_=turn_):
            w = mix(0.018, 0.052, t ** 0.8)
            p = np.stack([x * w, -t * long * (1 - 0.22 * np.abs(x)), 0.012 + 0.014 * np.sin(x * 2.6 + t * 2) * t + lift + 0.02 * t], -1)
            return p @ rotation(z=turn_).T
        fig.add(f'Tip{i}', moved(parts.slab(tip, 0.007, 0.12), m), (12, 5), only('Spine2'), dots, lambda s: wool.felt(s.p, 0.001), density=0.7, levels=(0, 1), open_cage=0.8, counts=[(12, 5), (6, 2), (4, 1)], worn='neck1')
    # The other choice is a thick scarf.
    mine = dict(slot='hat', worn='neck2')
    knit = lambda s: wool.rib(s.v * s.long / 0.022, s.u * s.around / 0.018, 2, 1, 0.009)
    parts.scarf_ring(fig, 'Scarf', 0.195, 0.205, 0.925, 0.055, wool.yarn(rgb(KNIT)), knit, 1.0, low=(9, 20), **mine)
    ys = [0.92, 0.85, 0.76, 0.66, 0.57]
    path = [body.at(0.36 - 0.02 * i, y, 0.055 + 0.01 * np.sin(i * 1.3) - (0.02 if i == 0 else 0)) for i, y in enumerate(ys)]
    parts.scarf_end(fig, 'ScarfEnd', path, [body.out(0.36, y) for y in ys], 0.068, 0.022, parts.torso(fig), wool.yarn(rgb(KNIT)), lambda s: wool.rib(s.u * s.around / 0.021, s.along / 0.018, 2, 1, 0.009), 1.0, low=(10, 7), fringe_colour=KNIT, **mine)
