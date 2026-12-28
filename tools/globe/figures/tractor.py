"""A wind-up toy that clears Küüni: painted wood and tin, a brush of straw, one round lamp and a key at the back.
Its bones and sizes are in src/globe/felt/heroes/toyTractor.js. +z is ahead."""
import numpy as np
import parts
import wool
from kit import GLOSS, GLOW, METAL, TURNING
from parts import HALF, fur, only
from shape import TURN, ball, frame, lathe, layers, mix, moved, noise, placed, rgb, rotation, smooth, tube, unit, vec

RED, TEAL, MUSTARD, CREAM = '#c93f2f', '#2c7478', '#e3a534', '#f3e6c9'
WOOD, TYRE, BRASS, STEEL, STRAW = '#c08a52', '#37302f', '#d8a640', '#a9adb3', '#dcb564'
REAR, FRONT, BRUSH = 0.52, 0.3, 0.29


def painted(colour, edges=(), pattern=None, chips=1.0, seed=1):
    """Thick paint on wood. It is lost in small spots, most of them along the `edges`, which are values of v."""
    base = rgb(colour)

    def bare(s):
        near = np.max([0 * s.v, *(np.exp(-((s.v - e) * s.long / 0.013) ** 2) for e in edges)], 0)
        n = 0.62 * noise(s.p, 0.026, seed) + 0.38 * noise(s.p, 0.009, seed + 1)
        return n - (0.74 - 0.52 * near) / max(chips, 0.01)

    def tone(s):
        k = bare(s)
        c = base if pattern is None else pattern(s)
        c = wool.hues(c, s.p, 0.07, size=0.12) * (1 + 0.05 * noise(s.p * [1, 9, 1], 0.05, seed + 4))[..., None]
        c = mix(c, c * 0.62, smooth(-0.05, 0.0, k)[..., None])
        return mix(c, grain(s), smooth(0.0, 0.025, k)[..., None])
    # The paint has a thickness, and a wide brush left lines in it.
    relief = lambda s: 0.0011 * smooth(0.02, -0.02, bare(s)) + 0.0006 * noise(s.p * [1, 7, 1], 0.03, seed + 4) + 0.0012 * noise(s.p, 0.09, seed + 6)
    return tone, relief


def grain(s, colour=WOOD, way=(1, 1, 6)):
    q = s.p * np.array(way)[::-1]
    rings = np.sin(noise(q, 0.2, 3) * 26)
    return rgb(colour) * (0.86 + 0.13 * rings + 0.1 * noise(q, 0.03, 5))[..., None]


wood = lambda colour=WOOD, way=(1, 1, 6): lambda s: grain(s, colour, way)
cut_wood = lambda s: 0.0012 * noise(s.p * [6, 1, 6], 0.05, 3) + 0.002 * noise(s.p, 0.1, 4)
tin = lambda colour: lambda s: wool.hues(rgb(colour), s.p, 0.16, size=0.06)
dents = lambda s: 0.002 * noise(s.p, 0.07, 6)
# From a round piece around y to one along z or x. The seam of the first one is below.
AHEAD = placed((0, 0, 0), rotation(x=HALF) @ rotation(y=np.pi))
ASIDE = placed((0, 0, 0), rotation(z=-HALF))


def at(x, y, z, turn=None):
    return placed((x, y, z), turn)


def make(fig):
    # Tufts on the front would stand out of the room that people leave for the tractor.
    fig.most = 0
    body = only('Body')
    hood(fig, body)
    frame_of(fig, body)
    seat(fig, body)
    guards(fig, body)
    wheels(fig)
    brush(fig)
    key(fig)
    chimney(fig, body)
    screws(fig)


def hood(fig, body):
    """A barrel that is fatter in front, with a face: one lamp and a wide smile."""
    m = at(0.004, 0.79, 0.0) @ AHEAD
    rows = [[0.06, 0.0, 0.0], [0.06, 0.24, 0.225], [0.075, 0.268, 0.252], [0.11, 0.28, 0.265], [0.5, 0.31, 0.29], [0.86, 0.325, 0.305], [1.03, 0.315, 0.295], [1.09, 0.29, 0.27], [1.115, 0.25, 0.23], [1.118, 0.0, 0.0]]
    shape = moved(lathe(rows, lambda p, a, v: p + np.stack([0.006 * np.sin(p[..., 1] * 7), 0 * a, 0.007 * np.sin(p[..., 1] * 5 + 1)], -1), squash=3.4), m)
    keys = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.array(rows), axis=0), axis=1))])
    keys = keys / keys[-1]

    def pattern(s):
        z = s.p[..., 2]
        line = lambda c, w: np.abs(z - c - 0.004 * noise(s.p, 0.1, 9)) < w
        c = np.where((line(0.2, 0.024) | line(0.93, 0.022))[..., None], rgb(CREAM), rgb(RED))
        c = np.where((line(0.245, 0.007) | line(0.888, 0.007))[..., None], rgb(MUSTARD), c)
        # A row of daisies on both sides.
        for i, z0 in enumerate((0.4, 0.57, 0.74)):
            dy, dz = s.p[..., 1] - 0.815 - 0.02 * (i % 2), z - z0
            d, w = np.hypot(dy, dz), np.arctan2(dy, dz)
            side = np.abs(s.p[..., 0]) > 0.2
            c = np.where((side & (d < 0.056 * (0.7 + 0.3 * np.cos(w * 6 + i))))[..., None], rgb(CREAM), c)
            c = np.where((side & (d < 0.018))[..., None], rgb(MUSTARD), c)
        return c
    tone, relief = painted(RED, [keys[2], keys[7], keys[8]], pattern)
    fig.add('Hood', shape, (26, 15), body, tone, relief, flags=GLOSS, density=0.95, counts=[(28, 16), (14, 8), (8, 5)])
    # The face.
    z = 1.118
    ring = moved(lathe([[-0.03, 0.142], [0.0, 0.15], [0.035, 0.15], [0.052, 0.138], [0.05, 0.12], [0.02, 0.112]]), at(0, 0.875, z) @ AHEAD)
    fig.add('LampRing', ring, (22, 6), body, tin(BRASS), dents, flags=METAL, density=0.7, counts=[(22, 6), (12, 3), (8, 2)])
    glass = moved(lathe([[0.012, 0.128], [0.035, 0.118], [0.055, 0.085], [0.064, 0.045], [0.066, 0.0]]), at(0, 0.875, z) @ AHEAD)
    warm = lambda s: mix(rgb('#fff0c4'), rgb('#ffb347'), smooth(0.02, 0.13, np.hypot(s.p[..., 0], s.p[..., 1] - 0.875))[..., None])
    ribs = lambda s: 0.0016 * np.abs(np.sin(s.p[..., 0] * 110))
    fig.add('Lamp', glass, (20, 5), body, warm, ribs, flags=GLOW | GLOSS, density=0.8, counts=[(20, 5), (10, 3), (7, 2)])
    for i, (y, wide, bend) in enumerate(((0.69, 0.185, 0.034), (0.645, 0.165, 0.038), (0.6, 0.125, 0.036))):
        line = [vec(x * wide, y + bend * x * x, z + 0.004) for x in np.linspace(-1, 1, 7)]
        t, r = painted(CREAM, seed=i + 20)
        fig.add(f'Smile{i}', tube(line, [[0, 0.011], [0.12, 0.0165], [0.88, 0.0165], [1, 0.011]], flat=0.9), (8, 8), body, t, r, flags=GLOSS, density=0.6, counts=[(8, 8), (5, 4), (3, 2)])


def plank(fig, name, m, half, bones, colour, seed=1, round_=0.02, low=(14, 6), paint=True, pattern=None, both=False, levels=(0, 1, 2), warp=None, density=0.7):
    """A board with round edges: `half` are its half sizes, and y is its short side."""
    x, y, z = half
    rows = [[-y, 0, 0], [-y, x - round_, z - round_], [-y + round_ * 0.3, x - round_ * 0.3, z - round_ * 0.3], [-y + round_, x, z], [y - round_, x, z], [y - round_ * 0.3, x - round_ * 0.3, z - round_ * 0.3], [y, x - round_, z - round_], [y, 0, 0]]
    steps = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.array(rows), axis=0), axis=1))])
    edges = steps[[2, 5]] / steps[-1]
    t, r = painted(colour, edges, pattern, seed=seed) if paint else (wood(colour), cut_wood)
    return fig.add(name, moved(lathe(rows, warp, squash=9), m), low, bones, t, r, flags=GLOSS if paint else 0, both=both, density=density, levels=levels, counts=[(20, 7), (12, 7), (8, 5)])


def frame_of(fig, body):
    plank(fig, 'Chassis', at(0, 0.42, 0.14), (0.24, 0.05, 1.08), body, TEAL, 3)
    # Axles are round sticks.
    for name, y, z, wide, r in (('AxleRear', REAR, -0.7, 0.5, 0.045), ('AxleFront', FRONT, 0.7, 0.4, 0.04)):
        fig.add(name, tube([[-wide, y, z], [0, y, z], [wide, y, z]], r, round_ends=False), (9, 3), body, wood(WOOD, (6, 1, 1)), cut_wood, density=0.4, counts=[(9, 2), (6, 1), (4, 1)])
    plank(fig, 'Block', at(0, 0.36, 0.7), (0.1, 0.09, 0.09), body, MUSTARD, 5, levels=(0, 1))
    # The arms of the brush go up over its ends.
    for side in (1, -1):
        name = 'LR'[side < 0]
        x = side * 0.19
        t, r = painted(TEAL, seed=6)
        fig.add('Arm' + name, tube([[x, 0.42, 1.0], [x, 0.425, 1.15], [x * 1.05, 0.46, 1.32 + side * 0.03], [x * 1.1, 0.56, 1.4 + side * 0.04]], 0.04, flat=0.8), (9, 9), body, t, r, flags=GLOSS, density=0.6, counts=[(9, 9), (6, 4), (4, 2)])


def seat(fig, body):
    plank(fig, 'Floor', at(0, 0.455, -0.42), (0.31, 0.028, 0.56), body, WOOD, paint=False)
    plank(fig, 'Box', at(0, 0.63, -0.6), (0.2, 0.155, 0.2), body, TEAL, 8)
    # The driver sits on a knitted cushion.
    def soft(u, v):
        p = lathe([[-0.045, 0, 0], [-0.045, 0.15, 0.15], [-0.02, 0.215, 0.2], [0.005, 0.225, 0.21], [0.03, 0.2, 0.19], [0.042, 0.1, 0.1], [0.036, 0, 0]], squash=3.2)(u, v)
        return p + vec(0, 0.822, -0.56)
    squares = lambda s: np.where(((np.floor(s.p[..., 0] / 0.056) + np.floor(s.p[..., 2] / 0.056)) % 2 == 0)[..., None], rgb('#b8283a'), rgb(CREAM))
    fig.add('Cushion', soft, (20, 8), body, wool.yarn(squares), lambda s: wool.knit(s.p[..., 0] / 0.0187, s.p[..., 2] / 0.0155, 0.007), density=0.8, counts=[(20, 8), (10, 4), (7, 3)])

    def back(x, t, lift):
        wide = 0.235 * np.sqrt(np.clip(1 - np.clip((t - 0.5) / 0.52, 0, 1) ** 2.4, 0, 1)) + 0.012
        return np.stack([x * wide, 0.72 + 0.56 * t, -0.815 - 0.09 * t + lift - 0.03 * x * x], -1)

    def heart(s):
        x, y = s.p[..., 0] / 0.085, (s.p[..., 1] - 1.05) / 0.085 + 0.1
        edge = np.abs(s.u / 0.74 * 2 - 1) > 0.9
        c = np.where(((x * x + y * y - 1) ** 3 - x * x * y ** 3 < 0)[..., None], rgb(RED), rgb(MUSTARD))
        return np.where((edge & (s.u < 0.74))[..., None], rgb(CREAM), c)
    t, r = painted(MUSTARD, [0.015, 0.985], heart, chips=1.12, seed=11)
    fig.add('Back', parts.slab(back, 0.045, 0.12), (14, 9), body, t, r, flags=GLOSS, open_cage=0.8, density=0.75, counts=[(14, 9), (8, 5), (6, 3)])
    # The board with the steering wheel.
    plank(fig, 'Dash', at(0, 0.84, 0.02) @ placed((0, 0, 0), rotation(x=HALF)), (0.255, 0.032, 0.39), body, MUSTARD, 13)
    dial = moved(lathe([[0.0, 0.062], [0.012, 0.066], [0.018, 0.058], [0.013, 0.05], [0.013, 0.0]]), at(-0.13, 1.06, -0.012) @ placed((0, 0, 0), rotation(x=-HALF)))
    fig.add('Dial', dial, (14, 4), body, lambda s: np.where((np.hypot(s.p[..., 0] + 0.13, s.p[..., 1] - 1.06) < 0.05)[..., None], rgb('#fff3d6') * np.where(np.abs((s.p[..., 0] + 0.13) - (s.p[..., 1] - 1.06) * 0.6) < 0.005, 0.1, 1.0)[..., None], rgb(BRASS)), density=1.0, levels=(0, 1), counts=[(14, 4), (8, 2), (5, 1)])
    m = at(0, 1.25, -0.16) @ placed((0, 0, 0), rotation(x=HALF - 0.75))
    a = np.linspace(0, TURN, 25)
    ring = np.stack([np.cos(a) * 0.16, np.sin(a) * 0.16, 0 * a], -1)
    t, r = painted(RED, seed=15, chips=1.15)
    fig.add('Steering', moved(tube(ring, 0.0195, up=(0, 0, 1), round_ends=False), m), (8, 22), body, t, r, flags=GLOSS, density=0.6, counts=[(8, 22), (5, 12), (3, 7)])
    for i in range(3):
        b = i * TURN / 3 - HALF
        fig.add(f'Spoke{i}', moved(tube([[0, 0, 0], [np.cos(b) * 0.08, np.sin(b) * 0.08, 0], [np.cos(b) * 0.155, np.sin(b) * 0.155, 0]], 0.0125), m), (6, 2), body, wood(), density=0.3, levels=(0, 1), counts=[(6, 2), (4, 1), (3, 1)])
    fig.add('Column', moved(tube([[0, 0, -0.012], [0, 0, 0.1], [0, 0, 0.23]], 0.021, up=(0, 1, 0)), m), (8, 3), body, wood(), density=0.35, counts=[(8, 2), (5, 1), (3, 1)])


def guards(fig, body):
    """Fat mudguards over the large wheels."""
    def arc(x, t, lift):
        a = mix(0.3, 2.85, t)
        r = REAR + 0.075 - 0.028 * np.abs(x) ** 3 + lift
        return np.stack([0.6 + x * (0.142 + 0.01 * np.sin(t * 4)), REAR + np.sin(a) * r, -0.7 + np.cos(a) * r], -1)
    edge = lambda s: np.where((np.abs(np.abs(s.u / 0.74 * 2 - 1) - 0.78) < 0.055)[..., None] & (s.u < 0.74)[..., None], rgb(CREAM), rgb(MUSTARD))
    t, r = painted(MUSTARD, [0.012, 0.988], edge, seed=17, chips=1.08)
    fig.add('Guard', parts.slab(arc, 0.034, 0.12), (12, 17), body, t, r, flags=GLOSS, both=True, open_cage=0.8, density=0.7, counts=[(12, 17), (8, 9), (6, 5)])
    # The orange lamp turns on a stick.
    stick = tube([[0.6, 1.1, -0.82], [0.6, 1.25, -0.84], [0.6, 1.38, -0.85]], 0.018, round_ends=False)
    fig.add('Stick', stick, (7, 3), body, wood(), cut_wood, density=0.4, counts=[(7, 2), (5, 1), (3, 1)])
    base = lathe([[1.37, 0.0], [1.37, 0.065], [1.38, 0.074], [1.41, 0.074], [1.42, 0.06], [1.42, 0.0]])
    fig.add('LightBase', moved(base, at(0.6, 0, -0.85)), (14, 5), body, tin(BRASS), dents, flags=METAL, density=0.6, counts=[(14, 5), (8, 3), (5, 2)])
    dome = lathe([[1.42, 0.056], [1.46, 0.06], [1.505, 0.05], [1.535, 0.028], [1.545, 0.0]])
    fig.add('Light', moved(dome, at(0.6, 0, -0.85)), (14, 6), body, '#ff9a24', lambda s: 0.0015 * np.abs(np.sin(s.u * TURN * 5)), flags=TURNING | GLOSS, density=0.7, counts=[(14, 6), (8, 3), (5, 2)])
    knob = ball((0.6, 1.555, -0.85), 0.016)
    fig.add('LightKnob', knob, (7, 5), body, tin(BRASS), flags=METAL, density=0.4, levels=(0,), counts=[(7, 5)] * 3)


def wheel(fig, name, bone, r, w, pegs, colour, x, seed):
    """A disc of wood. Blocks stand on its tyre, and a flower is painted on its hub. The outer side is +x."""
    c = fig.joints[bone]
    m = at(x, c[1], c[2]) @ ASIDE
    rim = r * 0.66
    tyre = lathe([[-w * 0.42, rim * 0.9], [-w * 0.5, r * 0.8], [-w * 0.42, r * 0.92], [-w * 0.28, r * 0.955], [w * 0.28, r * 0.955], [w * 0.42, r * 0.92], [w * 0.5, r * 0.8], [w * 0.42, rim * 0.92]])
    rubber = lambda s: wool.hues(rgb(TYRE), s.p, 0.14)
    felt = lambda s: wool.felt(s.p, 0.0016)
    tyres, discs, backs = [], [], []
    for side in (1, -1):
        turn = m if side > 0 else at(-x, c[1], c[2]) @ placed((0, 0, 0), rotation(y=np.pi)) @ ASIDE
        own = bone if bone == 'Rear' else 'LR'[side < 0] + 'Front'
        tyres.append((turn, own))
    fig.add(name + 'Tyre', tyre, (30, 8), None, rubber, felt, copies=tyres, density=0.6, counts=[(30, 7), (16, 5), (10, 3)])
    disc = lathe([[-w * 0.3, 0.0], [-w * 0.3, rim * 0.93], [w * 0.36, rim * 0.95], [w * 0.44, rim * 0.93], [w * 0.46, rim * 0.86], [w * 0.36, rim * 0.78], [w * 0.33, rim * 0.5], [w * 0.4, rim * 0.34], [w * 0.52, rim * 0.28], [w * 0.55, rim * 0.18], [w * 0.55, 0.0]])

    def pattern(s):
        # The pattern lies on the disc in its own axes, before the copies are placed.
        d, a = np.hypot(s.p[..., 0], s.p[..., 2]), np.arctan2(s.p[..., 0], s.p[..., 2])
        out = s.p[..., 1] > 0
        c_ = np.broadcast_to(rgb(colour), s.p.shape)
        petal = out & (d > rim * 0.33) & (d < rim * (0.56 + 0.17 * np.cos(a * 6)))
        c_ = np.where(petal[..., None], rgb(CREAM), c_)
        c_ = np.where((out & (d > rim * 0.8) & (d < rim * 0.96))[..., None], rgb(CREAM), c_)
        return np.where((out & (d < rim * 0.31))[..., None], rgb(MUSTARD if colour != MUSTARD else RED), c_)
    t, relief = painted(colour, [0.42, 0.5, 0.86], pattern, seed=seed, chips=1.06)
    fig.add(name + 'Disc', disc, (24, 10), None, t, relief, copies=tyres, flags=GLOSS, density=0.8, counts=[(26, 10), (14, 6), (9, 4)])
    block = lathe([[-0.02, 0.0, 0.0], [-0.02, w * 0.43, r * 0.075], [0.0, w * 0.44, r * 0.08], [0.016, w * 0.42, r * 0.07], [0.022, w * 0.36, r * 0.052], [0.022, 0.0, 0.0]], squash=5)
    copies = [(at(0, 0, 0) @ turn @ np.linalg.inv(ASIDE) @ placed((0, 0, 0), rotation(x=i * TURN / pegs)) @ at(0, r * 0.962, 0) @ placed((0, 0, 0), rotation(y=0.22 * (1 if i % 2 else -1))), own) for turn, own in tyres for i in range(pegs)]
    fig.add(name + 'Blocks', block, (12, 5), None, rubber, felt, copies=copies, density=0.7, levels=(0, 1), counts=[(8, 4), (6, 3), (4, 1)])


def wheels(fig):
    wheel(fig, 'Rear', 'Rear', REAR, 0.25, 15, TEAL, 0.6, 31)
    wheel(fig, 'Front', 'LFront', FRONT, 0.17, 11, RED, 0.45, 37)


def brush(fig):
    """Bundles of straw around a stick, tied with red wool. It is longer than the tractor is wide."""
    c = fig.joints['Brush']
    m = placed(c, rotation(y=-0.2)) @ ASIDE
    own = only('Brush')
    half, n = 0.655, 9
    rows = []
    for i in range(n):
        y = (i + 0.5) / n * 2 - 1
        w = 1 / n
        rows += [[(y - w * 0.94) * half, BRUSH * 0.78], [(y - w * 0.6) * half, BRUSH * 0.95], [y * half, BRUSH * (0.985 + 0.012 * np.sin(i * 5))], [(y + w * 0.6) * half, BRUSH * 0.95], [(y + w * 0.94) * half, BRUSH * 0.78]]
    rows = [[-half, 0.0], [-half, BRUSH * 0.6]] + rows + [[half, BRUSH * 0.6], [half, 0.0]]
    shape = lathe(rows, lambda p, a, v: p * (1 + 0.035 * np.sin(a * 11 + p[..., 1] * 40) * smooth(0.1, 0.25, np.hypot(p[..., 0], p[..., 2])))[..., None] * [1, 0, 1] + p * [0, 1, 0])
    inverse = np.linalg.inv(m)

    def local(s):
        q = s.p @ inverse[:3, :3].T + inverse[:3, 3]
        return q[..., 1], np.arctan2(q[..., 0], q[..., 2]), np.hypot(q[..., 0], q[..., 2])

    def tone(s):
        y, a, d = local(s)
        strand = noise(np.stack([y * 160, a * 26], -1), 1.0, 4)
        c_ = rgb(STRAW) * (1.0 + 0.3 * strand + 0.14 * noise(np.stack([y * 30, a * 6], -1), 1.0, 7))[..., None]
        c_ = mix(c_ * 0.5, c_, smooth(BRUSH * 0.76, BRUSH * 0.93, d)[..., None])
        # Snow stays in the straw.
        return mix(c_, rgb('#f2f5fb'), (0.75 * smooth(0.25, 0.5, layers(s.p, 0.13, 8, 3)) * smooth(BRUSH * 0.8, BRUSH * 0.95, d))[..., None])

    def straw(s):
        y, a, _ = local(s)
        return 0.006 * noise(np.stack([y * 160, a * 26], -1), 1.0, 4) + 0.006 * noise(np.stack([y * 45, a * 9], -1), 1.0, 5)
    fig.add('Straw', moved(shape, m), (26, 38), own, tone, straw, density=0.6, fibres=fur(26000, 0.045, 0.0016, 0.35, None, 0.4, 0.3), counts=[(26, 38), (14, 20), (9, 10)])
    for i in range(1, n):
        y = (i / n * 2 - 1) * half
        a = np.linspace(0, TURN, 21)
        r = BRUSH * 0.8
        fig.add(f'Tie{i}', moved(tube(np.stack([np.sin(a) * r, 0 * a + y, np.cos(a) * r], -1), 0.0115, up=(0, 1, 0), round_ends=False), m), (5, 18), own, wool.yarn(rgb(RED)), lambda s: 0.002 * np.sin((s.along / 0.014 + s.u) * TURN), density=0.4, levels=(0, 1), counts=[(5, 18), (3, 10), (3, 6)])
    end = lathe([[0.0, 0.0], [0.0, 0.165], [0.008, 0.178], [0.022, 0.178], [0.03, 0.165], [0.03, 0.06], [0.05, 0.045], [0.052, 0.0]])
    t, r = painted(TEAL, [0.45, 0.6], lambda s: np.where((np.abs(np.hypot(s.p[..., 0], s.p[..., 2]) - 0.12) < 0.014)[..., None], rgb(CREAM), rgb(TEAL)), seed=41)
    fig.add('End', end, (20, 7), None, t, r, copies=[(m @ at(0, half, 0), 'Brush'), (m @ at(0, -half, 0) @ placed((0, 0, 0), rotation(x=np.pi)), 'Brush')], flags=GLOSS, density=0.7, counts=[(20, 7), (11, 4), (7, 3)])
    # A bent board above it keeps the snow from the driver.
    f = placed(c, rotation(y=-0.2))

    def cover(x, t_, lift):
        a_ = mix(0.85, 2.75, t_)
        r_ = BRUSH + 0.075 + lift
        return np.stack([x * (half + 0.03), np.sin(a_) * r_, np.cos(a_) * r_], -1)
    waves = lambda s: np.where((np.abs((s.v - 0.5) * 1.3 - 0.13 * np.sin(s.u / 0.74 * TURN * 4)) < 0.055)[..., None] & (s.u < 0.74)[..., None], rgb(CREAM), rgb(RED))
    t, r = painted(RED, [0.012, 0.988], waves, seed=43, chips=1.08)
    fig.add('Cover', moved(parts.slab(cover, 0.03, 0.05), f), (13, 9), only('Body'), t, r, flags=GLOSS, open_cage=0.8, density=0.7, counts=[(14, 9), (8, 5), (5, 3)])


def key(fig):
    """The key that winds it up. It is as large as the head of the driver."""
    own = only('Key')
    c = fig.joints['Key']
    plank(fig, 'Case', at(0, c[1], c[2] + 0.06) @ placed((0, 0, 0), rotation(x=HALF)), (0.15, 0.04, 0.15), only('Body'), RED, 51)
    brass = dict(flags=METAL)
    fig.add('Shaft', tube([c + [0, 0, 0.03], c - [0, 0, 0.05], c - [0, 0, 0.18]], [[0, 0.028], [0.6, 0.028], [0.7, 0.042], [1, 0.04]], up=(0, 1, 0)), (10, 5), own, tin(BRASS), dents, density=0.5, counts=[(10, 4), (6, 2), (4, 1)], **brass)
    for i, side in enumerate((1, -1)):
        a = np.linspace(0, TURN, 25)
        loop = np.stack([side * (0.165 + np.cos(a) * 0.125), np.sin(a) * (0.108 + 0.018 * np.cos(a)), 0 * a - 0.17], -1) + c
        fig.add(f'Loop{i}', tube(loop, 0.031, flat=0.75, up=(0, 0, 1), round_ends=False), (9, 20), own, tin(BRASS), dents, density=0.6, counts=[(9, 20), (6, 11), (4, 7)], **brass)


def chimney(fig, body):
    """A turned post with smoke of wool."""
    rows = [[1.03, 0.0], [1.03, 0.07], [1.05, 0.076], [1.08, 0.07], [1.095, 0.045], [1.14, 0.04], [1.26, 0.045], [1.3, 0.052], [1.32, 0.07], [1.36, 0.076], [1.38, 0.068], [1.385, 0.045], [1.36, 0.0]]
    band = lambda s: np.where((s.p[..., 1] > 1.29)[..., None], rgb(MUSTARD), np.where((np.abs(s.p[..., 1] - 1.2) < 0.018)[..., None], rgb(CREAM), rgb(TEAL)))
    t, r = painted(TEAL, [0.3, 0.75], band, seed=61, chips=1.08)
    fig.add('Chimney', moved(lathe(rows), at(-0.13, 0, 0.76)), (14, 13), body, t, r, flags=GLOSS, density=0.7, counts=[(14, 13), (8, 8), (5, 5)])
    c = fig.joints['Puff']
    curls = lambda s: 0.012 * layers(s.p, 0.05, 6, 3)
    white = lambda s: wool.hues(rgb('#f4f1ea'), s.p, 0.06) * mix(0.72, 1.05, smooth(-0.006, 0.01, s.high))[..., None]
    for i, (x, y, z, size) in enumerate(((0.0, 0.03, 0.0, 0.066), (0.03, 0.115, -0.035, 0.09), (-0.035, 0.2, -0.085, 0.072))):
        fig.add(f'Puff{i}', ball(c + [x, y, z], [size, size * 0.86, size]), (13, 8), only('Puff'), white, curls, fibres=fur(2600, 0.03, 0.0011, 0.6, None, 1.4, 0.1), density=0.7, counts=[(13, 8), (7, 5), (5, 3)])


def screws(fig):
    """Round heads with a slot, and pegs of wood."""
    head = lathe([[0.0, 0.021], [0.006, 0.0205], [0.011, 0.015], [0.013, 0.0]])
    slot = lambda s: -0.003 * (np.abs(s.p[..., 0]) < 0.0028)
    colour = lambda s: tin(STEEL)(s) * np.where(np.abs(s.p[..., 0]) < 0.003, 0.25, 1.0)[..., None]
    r = np.random.default_rng(3)
    copies = []

    def put(p, out, bone='Body', scale=1.0):
        copies.append((frame(p, out) @ placed((0, 0, 0), rotation(x=HALF) @ rotation(y=r.uniform(0, 3)), scale), bone))
    for x in (0.18, -0.18):
        put((x, 1.17, -0.013), (0, 0, -1))
        put((x * 0.62, 1.12 + x * 0.55, -1.084), (0, 0, -1), scale=0.8)
        put((x * 0.62, 1.12 - x * 0.55, -1.084), (0, 0, -1), scale=0.8)
        put((x * 1.33, 0.42, 0.45), (x, 0, 0))
        put((x * 1.33, 0.42, 0.95), (x, 0, 0))
        put((x * 1.12, 0.63, -0.6), (x, 0, 0))
    m = placed(fig.joints['Brush'], rotation(y=-0.2))
    for x in (0.5, -0.5):
        for a in (1.05, 2.5):
            way = m[:3, :3] @ vec(0, np.sin(a), np.cos(a))
            put(m[:3, 3] + m[:3, :3] @ vec(x, 0, 0) + way * (BRUSH + 0.104), way)
    for side in (1, -1):
        for a in (0.55, 2.6):
            way = vec(0, np.sin(a), np.cos(a))
            put(vec(side * 0.6, REAR, -0.7) + way * (REAR + 0.108), way)
    fig.add('Screws', head, (8, 4), None, colour, slot, copies=copies, flags=METAL, density=1.2, fine=0.0012, levels=(0,), counts=[(8, 3)] * 3)
