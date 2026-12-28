"""The toy carriage behind the horse of pony.py: a round tub of painted wood, thick wheels with flowers, knitted cushions, a folded hood of quilted felt, two lanterns and a key at the back.
The seats, the wheels and the lanterns are in the places of the carriage of the city, see src/carriage/model/coach.js. +z is ahead here and to the back there."""
import numpy as np
import parts
import tractor
import wool
from kit import GLOSS, GLOW, METAL
from parts import HALF, fur, only
from pony import star
from shape import TURN, ball, frame, keyed, lathe, layers, mix, moved, noise, placed, rgb, rotation, smooth, spline, tube, unit, vec
from tractor import ASIDE, cut_wood, dents, grain, painted, tin, wood

RED, TEAL, MUSTARD, CREAM, WOOD, TYRE, BRASS = '#c93f2f', '#2c7478', '#e3a534', '#f3e6c9', '#c08a52', '#37302f', '#d8a640'
FELT, GREEN = '#a32c3a', '#2f5a3c'
AXLE, HALF_TRACK, FRONT, REAR = 0.975, 0.71, 0.43, 0.56
# The upper and the lower edge of the tub, from the feet to the back, as [z, y].
TOP = np.array([[0.2, 0.72], [0.02, 0.75], [-0.18, 0.87], [-0.38, 1.05], [-0.62, 1.2], [-0.86, 1.34], [-1.1, 1.53]])
LOW = np.array([[0.22, 0.6], [0.05, 0.53], [-0.22, 0.51], [-0.5, 0.53], [-0.78, 0.63], [-1.02, 0.82], [-1.17, 1.05]])


def plank(*args, **options):
    """A board of the tractor. The corners are at 45 degrees, so the number of columns is a multiple of 8. Without a column there the coarse mesh cut the corners of these large boards, and the bake left black bars."""
    piece = tractor.plank(*args, **options)
    piece.counts, piece.open_cage = [(16, 7), (8, 7), (8, 5)], 2


def make(fig):
    # Tufts of fibres are only good on the wool, and the garland has locks.
    fig.most = 0
    body = only('Body')
    tub(fig, body)
    seats(fig, body)
    hood(fig, body)
    driver_box(fig, body)
    below(fig, body)
    wheels(fig)
    lanterns(fig, body)
    garland(fig, body)
    key(fig)
    rug(fig)


def tub(fig, body):
    x0 = 0.635

    def side(x, t, lift):
        k = (x + 1) / 2
        low, top = spline(LOW, 1 - k), spline(TOP, 1 - k)
        z, y = np.moveaxis(mix(low, top, t[..., None]), -1, 0)
        # It is round like a cup.
        return np.stack([x0 + 0.055 * np.sin(np.clip(t, 0, 1) * np.pi) ** 0.8 + lift, y, z], -1)

    def flowers(s):
        z, y = s.p[..., 2], s.p[..., 1]
        x = np.abs(s.u / 0.74 * 2 - 1)
        out = s.u < 0.74
        c = np.broadcast_to(rgb(TEAL), s.p.shape)
        line = (np.abs(s.v - 0.88) < 0.022) | (np.abs(s.v - 0.1) < 0.018)
        c = np.where((line & out)[..., None], rgb(CREAM), c)
        # One large flower with leaves and two small ones, as on painted sledges.
        for z0, y0, r in ((-0.55, 0.86, 0.12), (-0.24, 0.68, 0.062), (-0.86, 1.03, 0.062)):
            d, a = np.hypot(z - z0, y - y0), np.arctan2(y - y0, z - z0)
            for turn in (0.7, 2.4, 3.9, 5.5):
                q = np.stack([np.cos(turn), np.sin(turn)])
                along_, across = (z - z0) * q[0] + (y - y0) * q[1], (y - y0) * q[0] - (z - z0) * q[1]
                leaf = np.abs(across) < r * 0.3 * np.sin(np.clip((along_ / r - 0.7) / 1.0, 0, 1) * np.pi)
                c = np.where((leaf & out)[..., None], rgb('#8fb36a'), c)
            c = np.where((out & (d < r * (0.78 + 0.22 * np.cos(a * 5 + z0 * 9))))[..., None], rgb(CREAM if r < 0.1 else RED), c)
            c = np.where((out & (d < r * (0.45 + 0.12 * np.cos(a * 5 + 1 + z0 * 9))))[..., None], rgb('#f09a72' if r > 0.1 else MUSTARD), c)
            c = np.where((out & (d < r * 0.2))[..., None], rgb(MUSTARD), c)
        return np.where(out[..., None], c, rgb(MUSTARD))
    t, r = painted(TEAL, [0.02, 0.98], flowers, seed=5, chips=1.02)
    fig.add('Side', parts.slab(side, 0.055, 0.05), (20, 7), body, t, r, both=True, flags=GLOSS, open_cage=0.8, density=0.8, counts=[(20, 7), (12, 3), (8, 2)])
    # A round rail on the upper edge ends in a curl.
    rail = [[x0 + 0.01, y + 0.012, z] for z, y in TOP]
    rail = [[x0 + 0.01, 0.8, 0.3], [x0 + 0.01, 0.715, 0.3], [x0 + 0.01, 0.7, 0.24]] + rail[1:]
    t, r = painted(MUSTARD, seed=9)
    fig.add('Rail', tube(rail, [[0, 0.03], [0.1, 0.034], [1, 0.036]], up=(1, 0, 0)), (9, 20), body, t, r, both=True, flags=GLOSS, density=0.5, counts=[(8, 18), (5, 9), (3, 6)])

    def floor(x, t, lift):
        z, y = np.moveaxis(spline(LOW, t), -1, 0)
        e = 1e-2
        d = unit(spline(LOW, np.minimum(1, t + e)) - spline(LOW, np.maximum(0, t - e)))
        return np.stack([-x * 0.65, y - lift * d[..., 0] * -1 - 0.012, z - lift * d[..., 1]], -1)
    boards = lambda s: np.where(((s.u / 0.74 * 5) % 1 < 0.05)[..., None], 0.45, 1.0) * grain(s)
    fig.add('Floor', parts.slab(floor, 0.045, 0.05), (8, 12), body, boards, cut_wood, density=0.45, open_cage=0.8, counts=[(6, 12), (5, 7), (4, 4)])
    back = lambda x, t, lift: np.stack([-x * 0.65, mix(1.0, 1.55, t), mix(-1.15, -1.115, t) - 0.03 * np.sin(t * np.pi) - lift], -1)
    heart = lambda s: np.where((heart_at(s.p[..., 0] / 0.17, (s.p[..., 1] - 1.28) / 0.17))[..., None], rgb(RED), rgb(TEAL))
    t, r = painted(TEAL, [0.02, 0.98], heart, seed=6)
    fig.add('Back', parts.slab(back, 0.05, 0.06), (10, 6), body, t, r, flags=GLOSS, density=0.5, open_cage=0.8, counts=[(10, 5), (6, 3), (5, 2)])
    plank(fig, 'Bench', placed((0, 0.78, -0.66)), (0.6, 0.18, 0.27), body, TEAL, 8, density=0.4)


def heart_at(x, y):
    y = y + 0.1
    return (x * x + y * y - 1) ** 3 - x * x * y ** 3 < 0


def pillow(size, squash=3.4):
    """A stuffed square around its middle: y is its short side."""
    x, y, z = size
    rows = [[-y, 0, 0], [-y * 0.95, x * 0.6, z * 0.6], [-y * 0.7, x * 0.9, z * 0.88], [-y * 0.2, x, z], [y * 0.2, x, z], [y * 0.7, x * 0.92, z * 0.9], [y * 0.97, x * 0.6, z * 0.6], [y, 0, 0]]
    return lathe(rows, squash=squash)


def seats(fig, body):
    squares = lambda s: np.where(((np.floor(s.p[..., 0] / 0.1) + np.floor(s.p[..., 2] / 0.1)) % 2 == 0)[..., None], rgb(FELT), rgb(CREAM))
    knitted = lambda s: wool.knit(s.p[..., 0] / 0.02, s.p[..., 2] / 0.0165, 0.0075)
    fig.add('Cushion', moved(pillow((0.615, 0.07, 0.3), 5), placed((0, 1.0, -0.62))), (26, 8), body, wool.yarn(squares), knitted, density=0.85, counts=[(24, 8), (16, 4), (8, 3)])
    # Three thick pillows lean against the back, each with a button.
    lean = rotation(x=HALF - 0.22)
    for i, x in enumerate((-0.41, 0.0, 0.41)):
        m = placed((x, 1.27, -0.975), lean)
        dent = lambda s, c=m[:3, 3] + lean @ vec(0, 0.085, 0): wool.rib(s.p[..., 0] / 0.02, s.p[..., 1] / 0.0165, 3, 1, 0.006)
        soft = pillow((0.205, 0.085, 0.24), 3.2)
        fig.add(f'Pillow{i}', moved(lambda u, v, soft=soft: soft(u, v) - vec(0, 1, 0) * (0.035 * np.exp(-((np.linalg.norm(soft(u, v)[..., [0, 2]], axis=-1) / 0.05) ** 2)) * (soft(u, v)[..., 1] > 0))[..., None], m), (18, 9), body, wool.yarn(rgb(MUSTARD if i != 1 else '#d9873a')), dent, density=0.7, counts=[(16, 9), (8, 5), (8, 3)])
        parts.add_button(fig, f'Button{i}', m @ placed((0, 0.054, 0), rotation(x=-HALF)), 0.032, body, RED)


def hood(fig, body):
    """The folded hood: three fat rolls of quilted felt behind the back."""
    for i, (z, y, r, wide) in enumerate(((-1.17, 1.6, 0.082, 0.67), (-1.27, 1.52, 0.088, 0.69), (-1.35, 1.41, 0.08, 0.68))):
        line = [[-wide - 0.01, y - 0.3, z + 0.2], [-wide, y - 0.05, z + 0.05], [-wide * 0.82, y + 0.03, z], [0, y + 0.04, z - 0.01], [wide * 0.82, y + 0.03, z], [wide, y - 0.05, z + 0.05], [wide + 0.01, y - 0.3, z + 0.2]]
        seams = lambda s, i=i: 0.009 * np.abs(np.sin((s.v * 11 + 0.5 * i) * np.pi)) ** 0.5
        colour = FELT if i != 1 else CREAM
        fig.add(f'Hood{i}', tube(line, [[0, r * 0.4], [0.16, r * 0.9], [0.5, r], [0.84, r * 0.9], [1, r * 0.4]], up=(0, 1, 0)), (11, 22), body, lambda s, c=colour: wool.hues(rgb(c), s.p, 0.14) * mix(0.62, 1.03, smooth(0.0, 0.006, s.high))[..., None], lambda s, f=seams: f(s) + wool.felt(s.p, 0.002), density=0.72, counts=[(11, 22), (6, 11), (4, 6)])


def driver_box(fig, body):
    plank(fig, 'Deck', placed((0, 0.965, 0.8)), (0.54, 0.035, 0.74), body, WOOD, paint=False, density=0.5)

    def diamonds(s):
        x, y, z = s.p[..., 0], s.p[..., 1] - 1.15, s.p[..., 2] - 0.96
        q = np.where(np.abs(x) > 0.49, z, x)
        k = (np.abs((q / 0.2 + 0.5) % 1 - 0.5) * 0.2 + np.abs(y) * 0.8)
        c = np.where((k < 0.062)[..., None], rgb(CREAM), rgb(RED))
        return np.where((k < 0.03)[..., None], rgb(MUSTARD), c)
    plank(fig, 'Box', placed((0, 1.14, 0.96)), (0.505, 0.155, 0.25), body, RED, 12, pattern=diamonds, density=0.7)
    stripes = lambda s: np.where((np.floor(s.p[..., 0] / 0.09) % 2 == 0)[..., None], rgb(TEAL), rgb(CREAM))
    fig.add('BoxCushion', moved(pillow((0.53, 0.066, 0.29), 5), placed((0, 1.35, 0.96))), (24, 8), body, wool.yarn(stripes), lambda s: wool.knit(s.p[..., 0] / 0.02, s.p[..., 2] / 0.0165, 0.0075), density=0.75, counts=[(24, 8), (16, 4), (8, 3)])
    # A low rail of turned wood behind the driver.
    t, r = painted(MUSTARD, seed=14)
    fig.add('Rest', tube([[-0.5, 1.33, 0.68], [-0.5, 1.5, 0.65], [-0.4, 1.56, 0.64], [0, 1.575, 0.635], [0.4, 1.56, 0.64], [0.5, 1.5, 0.65], [0.5, 1.33, 0.68]], 0.03, up=(0, 0, 1)), (9, 18), body, t, r, flags=GLOSS, density=0.5, counts=[(9, 18), (6, 9), (4, 6)])
    posts = [(placed((x, 1.44, 0.655)), 'Body') for x in (-0.25, 0.0, 0.25)]
    fig.add('Posts', lathe([[-0.1, 0.02], [-0.06, 0.017], [-0.02, 0.03], [0.02, 0.03], [0.06, 0.017], [0.11, 0.02]]), (8, 6), None, wood(way=(6, 1, 6)), cut_wood, copies=posts, density=0.6, levels=(0, 1), counts=[(8, 6), (5, 4), (3, 2)])

    # The board before the feet rolls over at its upper edge.
    def dash(x, t, lift):
        line = np.array([[1.17, 1.0], [1.4, 1.03], [1.55, 1.12], [1.605, 1.28], [1.62, 1.44], [1.66, 1.53], [1.73, 1.54]])
        z, y = np.moveaxis(spline(line, t), -1, 0)
        e = 1e-2
        d = unit(spline(line, np.minimum(1, t + e)) - spline(line, np.maximum(0, t - e)))
        wide = 0.55 - 0.05 * smooth(0.6, 1.0, t)
        return np.stack([x * wide, y - lift * d[..., 0], z + lift * d[..., 1]], -1)

    def front(s):
        x, y = s.p[..., 0], s.p[..., 1]
        out = s.u < 0.74
        c = np.where((heart_at(x / 0.105, (y - 1.31) / 0.105) & out)[..., None], rgb(RED), rgb(MUSTARD))
        for x0 in (-0.33, 0.33):
            d, a = np.hypot(x - x0, y - 1.3), np.arctan2(y - 1.3, x - x0)
            c = np.where((out & (d < 0.085 * (0.75 + 0.25 * np.cos(a * 6))))[..., None], rgb(CREAM), c)
            c = np.where((out & (d < 0.026))[..., None], rgb(RED), c)
        return np.where((np.abs(np.abs(s.u / 0.74 * 2 - 1) - 0.92) < 0.03)[..., None] & out[..., None], rgb(TEAL), c)
    t, r = painted(MUSTARD, [0.015, 0.985], front, seed=16, chips=1.06)
    fig.add('Dash', parts.slab(dash, 0.045, 0.06), (12, 13), body, t, r, flags=GLOSS, open_cage=1.8, density=0.7, counts=[(12, 13), (7, 7), (5, 4)])


def below(fig, body):
    # A thick beam joins both axles.
    t, r = painted(RED, seed=21)
    fig.add('Beam', tube([[0, 0.56, -AXLE], [0, 0.44, -0.4], [0, 0.45, 0.2], [0, 0.66, 0.7], [0, 0.72, AXLE]], 0.062, flat=0.8, round_ends=False), (9, 12), body, t, r, flags=GLOSS, density=0.4, counts=[(8, 10), (5, 6), (4, 3)])
    fig.add('RearAxle', tube([[-HALF_TRACK, REAR, -AXLE], [0, REAR, -AXLE], [HALF_TRACK, REAR, -AXLE]], 0.045, round_ends=False), (9, 2), body, wood(way=(6, 1, 1)), cut_wood, density=0.35, counts=[(8, 2), (5, 1), (4, 1)])
    # Springs of brass wire.
    a = np.linspace(0, 4 * TURN, 97)
    coil = lambda x, y0, y1, z: np.stack([x + np.cos(a) * 0.062, np.linspace(y0, y1, 97), z + np.sin(a) * 0.062], -1)
    fig.add('Spring', tube(coil(0.47, REAR + 0.03, 0.94, -AXLE), 0.016, up=(0, 1, 0)), (6, 44), body, tin(BRASS), both=True, flags=METAL, density=0.45, levels=(0, 1), counts=[(5, 32), (3, 14), (3, 9)])
    # Curved arms carry the box of the driver.
    t, r = painted(TEAL, seed=22)
    fig.add('Arm', tube([[0.45, 0.68, 0.14], [0.46, 0.7, 0.3], [0.46, 0.84, 0.4], [0.46, 0.95, 0.54]], 0.05, flat=0.8, up=(1, 0, 0)), (9, 9), body, t, r, both=True, flags=GLOSS, density=0.4, counts=[(8, 8), (5, 4), (4, 3)])
    own = only('Axle')
    fig.add('FrontAxle', tube([[-HALF_TRACK, FRONT, AXLE], [0, FRONT, AXLE], [HALF_TRACK, FRONT, AXLE]], 0.045, round_ends=False), (9, 2), own, wood(way=(6, 1, 1)), cut_wood, density=0.35, counts=[(8, 2), (5, 1), (4, 1)])
    fig.add('FrontSpring', tube(coil(0.36, FRONT + 0.03, 0.78, AXLE), 0.016, up=(0, 1, 0)), (6, 44), own, tin(BRASS), both=True, flags=METAL, density=0.45, levels=(0, 1), counts=[(5, 32), (3, 14), (3, 9)])
    fig.add('Block', moved(lathe([[0.76, 0], [0.76, 0.42], [0.785, 0.44], [0.84, 0.44], [0.865, 0.42], [0.865, 0.2], [0.93, 0.2], [0.93, 0.0]]), placed((0, 0, AXLE))), (18, 7), own, *painted(RED, [0.4, 0.55], seed=23), flags=GLOSS, density=0.4, counts=[(18, 7), (10, 4), (7, 3)])
    # The hinge of the shafts.
    fig.add('Hinge', tube([[-0.47, 0.62, AXLE + 0.06], [0, 0.62, AXLE + 0.06], [0.47, 0.62, AXLE + 0.06]], 0.034), (8, 4), own, wood(way=(6, 1, 1)), cut_wood, density=0.4, counts=[(8, 4), (5, 2), (4, 1)])
    fig.add('Fork', tube([[0.3, 0.76, AXLE - 0.02], [0.3, 0.7, AXLE + 0.05], [0.3, 0.62, AXLE + 0.06]], 0.032), (8, 4), own, wood(), cut_wood, both=True, density=0.35, levels=(0, 1), counts=[(7, 4), (4, 2), (4, 1)])

    # Steps before the rear wheels.
    plank(fig, 'Step', placed((0.755, 0.34, -0.11)), (0.09, 0.022, 0.15), body, MUSTARD, 24, both=True, density=0.5, levels=(0, 1))
    fig.add('StepArm', tube([[0.62, 0.56, -0.11], [0.7, 0.5, -0.11], [0.745, 0.35, -0.11]], 0.02), (7, 5), body, tin(BRASS), both=True, flags=METAL, density=0.35, levels=(0, 1), counts=[(6, 5), (3, 3), (3, 1)])

    # Fat mudguards over the rear wheels.
    def arc(x, t, lift):
        b = mix(0.5, 2.8, t)
        r_ = REAR + 0.085 - 0.03 * np.abs(x) ** 3 + lift
        return np.stack([0.745 + x * 0.11, REAR + np.sin(b) * r_, -AXLE + np.cos(b) * r_], -1)
    edge = lambda s: np.where((np.abs(np.abs(s.u / 0.74 * 2 - 1) - 0.72) < 0.07)[..., None] & (s.u < 0.74)[..., None], rgb(CREAM), rgb(RED))
    t, r = painted(RED, [0.012, 0.988], edge, seed=17, chips=1.06)
    fig.add('Guard', parts.slab(arc, 0.034, 0.12), (10, 16), body, t, r, flags=GLOSS, both=True, open_cage=0.8, density=0.6, counts=[(9, 15), (6, 7), (4, 4)])


def wheel(fig, name, r, spokes, seed):
    """A thick wheel. The outer side is +x of the left one."""
    c = fig.joints['L' + name]
    own = only('L' + name)
    w = 0.062
    m = placed(c) @ ASIDE
    rim = lathe([[-w, r * 0.965], [-w, r - 0.085], [-w * 0.7, r - 0.1], [w * 0.7, r - 0.1], [w, r - 0.085], [w, r * 0.965]])
    fig.add(name + 'Rim', moved(rim, m), (32, 6), own, *painted(RED, [0.1, 0.9], lambda s: np.where((np.abs(np.hypot(s.p[..., 1] - c[1], s.p[..., 2] - c[2]) - (r - 0.05)) < 0.011)[..., None], rgb(CREAM), rgb(RED)), seed=seed), both=True, flags=GLOSS, density=0.6, counts=[(30, 5), (16, 3), (10, 2)])
    tyre = lathe([[-w * 0.95, r * 0.95], [-w * 1.12, r * 0.972], [-w * 0.8, r], [w * 0.8, r], [w * 1.12, r * 0.972], [w * 0.95, r * 0.95]])
    pegs = lambda s: 0.006 * smooth(0.12, 0.2, np.abs((s.u * round(r * 50)) % 1 - 0.5))
    fig.add(name + 'Tyre', moved(tyre, m), (32, 5), own, lambda s: wool.hues(rgb(TYRE), s.p, 0.15), lambda s: wool.felt(s.p, 0.0016) + pegs(s), both=True, density=0.5, counts=[(30, 5), (16, 3), (10, 2)])
    # Turned spokes, thick in the middle.
    length = r - 0.09
    spoke = lathe([[0.07, 0.024], [length * 0.3, 0.02], [length * 0.42, 0.034], [length * 0.62, 0.036], [length * 0.78, 0.021], [length, 0.026]])
    tone = lambda s: painted(MUSTARD, [], lambda q: np.where((np.abs(q.v - 0.55) < 0.05)[..., None], rgb(TEAL), rgb(MUSTARD)), seed=seed + 1)[0](s)
    copies = [(placed([c[0] * side, c[1], c[2]], rotation(x=i * TURN / spokes)), 'LR'[side < 0] + name) for side in (1, -1) for i in range(spokes)]
    fig.add(name + 'Spokes', spoke, (7, 6), None, tone, cut_wood, copies=copies, flags=GLOSS, density=0.8, counts=[(6, 5), (3, 3), (3, 1)])
    hub = lathe([[-0.085, 0.0], [-0.085, 0.06], [-0.05, 0.085], [0.045, 0.092], [0.07, 0.085], [0.082, 0.06], [0.1, 0.045], [0.118, 0.03], [0.124, 0.0]])

    def flower(s):
        d, a = np.hypot(s.p[..., 1] - c[1], s.p[..., 2] - c[2]), np.arctan2(s.p[..., 1] - c[1], s.p[..., 2] - c[2])
        col = np.where((d < 0.083 * (0.72 + 0.28 * np.cos(a * 6)))[..., None], rgb(CREAM), rgb(TEAL))
        return np.where((d < 0.046)[..., None], rgb(MUSTARD), col)
    fig.add(name + 'Hub', moved(hub, m), (16, 9), own, *painted(TEAL, [0.45], flower, seed=seed + 2), both=True, flags=GLOSS, density=1.0, counts=[(14, 9), (8, 4), (5, 2)])


def wheels(fig):
    wheel(fig, 'Front', FRONT, 8, 31)
    wheel(fig, 'Rear', REAR, 10, 37)


def lanterns(fig, body):
    """Round lamps of glass between brass, on bent arms."""
    x, y, z = 0.8, 1.36, 0.77
    at = placed((x, y, z))
    glass = lathe([[-0.085, 0.0], [-0.085, 0.05], [-0.05, 0.066], [0.02, 0.07], [0.07, 0.055], [0.085, 0.04], [0.085, 0.0]])
    warm = lambda s: mix(rgb('#ffe9b0'), rgb('#ffab3f'), smooth(0.02, 0.09, np.abs(s.p[..., 1] - y + 0.01))[..., None])
    fig.add('Flame', moved(glass, at), (14, 7), body, warm, both=True, flags=GLOW | GLOSS, density=0.6, counts=[(14, 7), (8, 4), (5, 3)])
    cap = lathe([[0.066, 0.06], [0.07, 0.085], [0.085, 0.086], [0.12, 0.05], [0.14, 0.022], [0.165, 0.026], [0.185, 0.018], [0.195, 0.0]])
    base = lathe([[-0.135, 0.0], [-0.135, 0.03], [-0.11, 0.045], [-0.09, 0.078], [-0.074, 0.08], [-0.07, 0.055]])
    brass = dict(both=True, flags=METAL, density=0.6)
    fig.add('LampCap', moved(cap, at), (14, 7), body, tin(BRASS), dents, counts=[(12, 7), (7, 4), (4, 3)], **brass)
    fig.add('LampBase', moved(base, at), (14, 5), body, tin(BRASS), dents, counts=[(12, 5), (7, 3), (4, 1)], **brass)
    # Four wires hold the glass.
    for i in range(4):
        a = i * TURN / 4 + 0.6
        line = [[x + np.sin(a) * r, y + h, z + np.cos(a) * r] for h, r in ((-0.08, 0.066), (-0.02, 0.079), (0.04, 0.076), (0.075, 0.064))]
        fig.add(f'Wire{i}', tube(line, 0.006), (5, 4), body, tin(BRASS), levels=(0,), counts=[(5, 4)] * 3, **{**brass, 'density': 0.4})
    fig.add('LampArm', tube([[0.5, 1.12, z], [0.66, 1.08, z], [0.78, 1.12, z], [x, 1.23, z]], 0.02, up=(0, 0, 1)), (7, 8), body, tin(BRASS), dents, counts=[(7, 8), (4, 4), (3, 2)], **brass)


def garland(fig, body):
    """Fir and small lamps along the hood, with a red bow at each end."""
    points = np.array([[-0.71, 1.3, -1.14], [-0.68, 1.53, -1.24], [-0.45, 1.6, -1.33], [0, 1.52, -1.42], [0.45, 1.6, -1.33], [0.68, 1.53, -1.24], [0.71, 1.3, -1.14]])
    line = tube(points, [[0, 0.03], [0.1, 0.05], [0.9, 0.05], [1, 0.03]])
    needles = lambda s: mix(rgb('#1f4d33'), rgb(GREEN), (0.5 + 0.5 * noise(s.p, 0.02, 4))[..., None])
    fig.add('Garland', line, (8, 26), body, needles, lambda s: 0.012 * layers(s.p, 0.03, 5, 3), fibres=dict(count=9000, long=0.045, thick=0.0022, lie=0.2, flow=None, curl=1, tint=0.3, seed=5, lift=0.01), density=0.6, counts=[(8, 26), (5, 13), (4, 7)])
    r = np.random.default_rng(6)
    t = np.linspace(0, 1, 61)
    way = spline(points, t)
    for i in range(60):
        p = way[i]
        out = unit(vec(r.normal() * 0.6, r.uniform(-0.2, 1), r.uniform(-1, 0.3)))
        along_ = unit(way[i + 1] - way[i]) * r.choice([1, -1])
        s = np.linspace(0, 1, 3)[:, None]
        q = p + out * 0.03 + (out * 0.55 + along_ * 0.7) * s * 0.085
        fig.lock(q, np.tile(unit(np.cross(along_, out)), (3, 1)), 0.05, rgb(GREEN) * r.uniform(0.75, 1.2), body)
    lights = [(placed(spline(points, k) + vec(0, 0.045, -0.035)), 'Body') for k in np.linspace(0.06, 0.94, 11)]
    fig.add('Bulbs', ball((0, 0, 0), 0.021), (7, 5), None, '#ffcf73', copies=lights, flags=GLOW | GLOSS, density=0.6, counts=[(7, 5), (4, 3), (3, 2)])
    balls = [(placed(spline(points, k) + vec(0, -0.035, -0.055)), 'Body') for k in np.linspace(0.14, 0.86, 7)]
    fig.add('Berries', ball((0, 0, 0), 0.032), (8, 6), None, RED, copies=balls, flags=GLOSS, density=0.6, levels=(0, 1), counts=[(8, 6), (5, 3), (3, 2)])


def key(fig):
    """The key that winds it up."""
    own, c = only('Key'), fig.joints['Key']
    brass = dict(flags=METAL)
    fig.add('KeyPlate', moved(lathe([[0.0, 0.0], [0.0, 0.075], [0.015, 0.085], [0.03, 0.07], [0.03, 0.0]]), placed(c + [0, 0, 0.13], rotation(x=-HALF - 0.45))), (14, 5), only('Body'), tin(BRASS), dents, density=0.5, counts=[(14, 5), (8, 3), (5, 2)], **brass)
    fig.add('KeyShaft', tube([c + [0, 0, 0.16], c, c - [0, 0, 0.13]], [[0, 0.026], [0.6, 0.026], [0.7, 0.04], [1, 0.036]], up=(0, 1, 0)), (9, 5), own, tin(BRASS), dents, density=0.5, counts=[(9, 4), (6, 2), (4, 1)], **brass)
    for i, side in enumerate((1, -1)):
        a = np.linspace(0, TURN, 25)
        loop = np.stack([side * (0.135 + np.cos(a) * 0.1), np.sin(a) * (0.088 + 0.015 * np.cos(a)), 0 * a - 0.13], -1) + c
        fig.add(f'KeyLoop{i}', tube(loop, 0.027, flat=0.75, up=(0, 0, 1), round_ends=False), (8, 18), own, tin(BRASS), dents, density=0.5, counts=[(8, 18), (5, 10), (3, 7)], **brass)


def rug(fig):
    """The knitted blanket over the knees. The page shows it only with passengers."""
    c = fig.joints['Rug']
    line = np.array([[0.7, -0.3], [0.735, 0.0], [0.7, 0.2], [0.4, 0.28], [0.1, 0.3]])

    def at(x, t, lift):
        y, z = np.moveaxis(spline(line, t), -1, 0)
        side = x * 0.6
        knee = np.cos((np.abs(np.abs(side) - 0.34) - 0.1) * 14) * 0.024
        return c + np.stack([side, y + knee - np.maximum(0, np.abs(side) - 0.52) * 1.2 + lift, z + knee * 0.8 + lift * smooth(0.3, 0.6, t)], -1)
    n, rows = 62, 50

    def pattern(s):
        col, row = np.floor(s.u / 0.74 * n), np.floor(s.v * rows)
        motif, up = col % 14 - 7, row % 16 - 8
        c_ = np.where(star(motif, up)[..., None], rgb(CREAM), np.where(((np.floor(col / 14) + np.floor(row / 16)) % 2 == 0)[..., None], rgb(TEAL), rgb(FELT)))
        return np.where((np.minimum(row, rows - 1 - row) < 2)[..., None], rgb(MUSTARD), c_)
    cloth = parts.slab(at, 0.024, 0.04)
    fig.add('MovingRug', cloth, (18, 10), only('Rug'), wool.yarn(pattern, 0.06, 0.6), lambda s: wool.knit(s.u / 0.74 * n, s.v * rows, 0.0075), density=0.6, open_cage=0.8, counts=[(18, 10), (12, 5), (8, 3)])
