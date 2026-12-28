"""The shy ghost of a monk: a habit of pale felt with deep folds and a knitted edge, a cape with a pointed hood, wide sleeves, and a pale face that looks out of the hood.
Below the edge there is only light: soft tongues of white felt. Its bones are in src/globe/path/scenes/bones.js, and it holds a cup in both hands."""
import numpy as np
import parts
import wool
from kit import GLOW
from parts import HALF, Wrap, along, fur, only
from shape import TURN, Creases, ball, lathe, layers, mix, moved, noise, placed, rgb, rotation, scattered, smooth, tube, unit, vec

# All cloth has a weak light of its own, because it is a ghost.
HABIT, SHADE, PALE, BLUE, CORD, MUG, TEA = '#a08e93', '#6c5a68', '#f2f6fa', '#a9cdee', '#efdcae', '#c8343e', '#7a3a18'
Y0 = 1.27


def make(fig):
    j = fig.joints
    way = unit(j['LHand'] - j['LForearm'])
    j['LFinger2'], j['LFinger01'] = j['LHand'] + way * 0.08, j['LHand'] + vec(0, 0.06, 0.01)
    habit(fig)
    tongues(fig)
    sleeves(fig)
    face(fig)
    cape(fig)
    hood(fig)
    cup(fig)


def hang(p):
    low = smooth(0.62, 0.3, p[:, 1])
    return {'Body': 1 - low, 'Hem': low}


cloth = lambda s: wool.felt(s.p, 0.0024) + 0.0012 * noise(s.p, 0.012, 3)
short = fur(9000, 0.016, 0.0009, 0.93, lambda p: np.broadcast_to(vec(0, -1, 0), p.shape), 0.5, 0.16)
FOLDS = 9


def wave(a, y):
    """Deep folds that begin below the cord and are larger at the lower edge."""
    x = a * FOLDS / 2 + 0.55 * np.sin(a * 2 + 0.7) + 0.3 * np.sin(a * 3)
    return (0.5 - np.abs(np.sin(x)) ** 1.25) * 0.085 * smooth(0.62, 0.2, y)


def habit(fig):
    rows = [[0.2, 0.27, 0.26], [0.16, 0.335, 0.325], [0.175, 0.36, 0.35], [0.3, 0.325, 0.315], [0.45, 0.275, 0.262], [0.58, 0.232, 0.215], [0.62, 0.226, 0.21], [0.68, 0.238, 0.222], [0.8, 0.235, 0.215], [0.93, 0.205, 0.185], [1.04, 0.15, 0.14], [1.1, 0.1, 0.1]]
    folds = Creases(scattered(5, 9, (0, 1, 0.52, 0.8), (1.0, 2.0), (0.1, 0.2), (0.024, 0.036), (0.007, 0.012)), wide=2.3)
    fig.body = Wrap(rows[2:])

    def drop(p, a, v):
        w = wave(a, p[..., 1])
        q = p + unit(p * [1, 0, 1] + 1e-9) * (w + folds(a / TURN + 0.5, v))[..., None]
        q[..., 1] += (0.02 * np.sin(a + 0.8) + 0.25 * w) * smooth(0.5, 0.18, p[..., 1])
        return q
    fig.drop = drop

    def tone(s):
        a, y = np.arctan2(s.p[..., 0], s.p[..., 2]), s.p[..., 1]
        deep = smooth(0.0, -0.03, wave(a, y))
        col = mix(rgb(HABIT), rgb(SHADE), (0.6 * deep)[..., None])
        # The light of the ghost comes through the thin cloth near the edge.
        thin = smooth(0.42, 0.2, y + 0.03 * layers(s.p, 0.08, 6)) * 0.55
        return wool.hues(mix(col, rgb('#dcd8e6'), thin[..., None]), s.p, 0.12)
    fig.add('Habit', lathe([[r[0], r[1], r[2], 0.0] for r in rows], drop), (46, 15), hang, tone, cloth, fibres={**short, 'count': 22000}, density=1.15, open_cage=1.5, flags=GLOW, counts=[(46, 15), (24, 8), (13, 4)])
    # The knitted edge is of the same light wool as a sock, with a line of small crosses.
    a = np.linspace(-np.pi, np.pi, 91)
    edge = drop(np.stack([np.sin(a) * 0.352, 0 * a + 0.185, np.cos(a) * 0.342], -1), a, 0 * a)
    marks = lambda s: np.where(((np.floor(s.v * 120) % 4 == 1) & (np.abs(((s.u * 4) % 1) - 0.5) < 0.3))[..., None], rgb('#7fb0dc'), rgb(PALE))
    fig.add('Edge', tube(edge, 0.036, flat=0.6, up=(0, 1, 0), round_ends=False), (7, 60), only('Hem'), wool.yarn(marks, 0.05), lambda s: wool.rib(s.v * s.long / 0.021, s.u * s.around / 0.018, 1, 1, 0.0045), flags=GLOW, density=0.9, counts=[(7, 60), (4, 30), (3, 14)])
    # A cord with three knots.
    ring = [fig.body.at(t, 0.615 + 0.012 * np.sin(t + 1), 0.022) for t in np.linspace(-np.pi, np.pi, 25)]
    light = lambda s: wool.hues(rgb(CORD), s.p, 0.1)
    twist = lambda s: 0.006 * np.abs(np.sin((s.u * 1.5 + s.along / 0.1) * TURN)) ** 0.7
    fig.add('Cord', tube(ring, 0.02, up=(0, 1, 0), round_ends=False), (7, 30), only('Body'), light, twist, density=0.9, counts=[(7, 30), (4, 14), (3, 8)])
    end = [fig.body.at(0.34 + 0.03 * i, y, 0.035 + lift) for i, (y, lift) in enumerate(((0.62, 0.0), (0.54, 0.0), (0.44, 0.012), (0.34, 0.03)))]
    fig.add('CordEnd', tube(end, 0.016), (6, 12), hang, light, twist, density=0.8, counts=[(6, 12), (4, 6), (3, 3)])
    for i, t in enumerate((0.45, 0.7, 0.97)):
        p = tube(end, 1e-5)(np.array(0.0), np.array(t))
        fig.add(f'Knot{i}', ball(p, (0.027, 0.022, 0.027)), (8, 5), hang, light, lambda s: 0.004 * np.abs(np.sin(s.u * 20 + s.v * 9)), density=0.7, levels=(0, 1), counts=[(8, 5), (5, 3), (3, 2)])


def tongues(fig):
    """What is left of a ghost below its habit."""
    r = np.random.default_rng(6)
    for i, (count, radius, long, lift) in enumerate(((9, 0.265, 0.17, 0.0), (7, 0.17, 0.25, 0.02))):
        copies = []
        for k in range(count):
            a = (k + 0.5 * i) / count * TURN + r.uniform(-0.1, 0.1)
            out = vec(np.sin(a), 0, np.cos(a))
            m = along(out * radius + vec(0, 0.23 + lift, 0), unit(vec(0, -1, 0) + out * 0.16), out, long * r.uniform(0.8, 1.2))
            copies.append((m, only('Hem')))

        def leaf(x, t, high):
            w = 0.8 * (1 - t ** 3.5) ** 0.6 + 0.01
            return np.stack([x * w + 0.06 * np.sin(t * 5) * t, t, high + 0.12 * np.sin(t * 3.4) - 0.22 * x * x * w], -1)
        fig.add(f'Tongue{i}', parts.slab(leaf, 0.07, 0.2), (7, 6), None, lambda s: wool.hues(mix(rgb(PALE), rgb(BLUE), smooth(0.35, 1.0, s.v)[..., None]), s.p * 0.4, 0.05), copies=copies, flags=GLOW, density=0.5, fine=0.01, open_cage=1.4, counts=[(8, 6), (5, 3), (4, 2)])


def sleeves(fig):
    j = fig.joints
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']

    def shares(p):
        t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        fore = smooth(-0.045, 0.045, (p - b) @ unit(unit(c - b) + unit(b - a)))
        own = np.maximum(smooth(0.0, 0.4, t), fore)
        return {'Body': 1 - own, 'LUpperArm': own * (1 - fore), 'LForearm': own * fore}
    way = unit(c - b)
    path = [a + vec(-0.05, 0.05, -0.02), mix(a, b, 0.45) + vec(0.015, 0, 0), b, mix(b, c, 0.5), c + way * 0.0]
    folds = Creases([[0.55, 0.45, 0.95, 0.5, 0.05, 0.012], [0.1, 0.36, 0.45, 0.44, 0.05, 0.011], [0.62, 0.7, 0.98, 0.62, 0.05, 0.01]], wide=1.6)
    base = tube(path, [[0, 0.075], [0.3, 0.088], [0.6, 0.086], [0.85, 0.108], [0.97, 0.122], [1.0, 0.115]], round_ends=False)
    middle = tube(path, 1e-5, round_ends=False)

    def sleeve(u, v):
        p = base(u, v)
        q = p + unit(p - middle(u, v)) * folds(u, v)[..., None]
        # The wide opening hangs down.
        q[..., 1] -= 0.075 * smooth(0.72, 1.0, np.asarray(v)) * smooth(0.02, -0.06, (p - middle(u, v))[..., 1])
        return q
    dark = lambda s: wool.hues(rgb(HABIT), s.p, 0.12)
    fig.add('Sleeve', sleeve, (17, 14), shares, dark, cloth, both=True, fibres={**short, 'count': 8000}, density=0.95, open_cage=1.2, flags=GLOW, counts=[(17, 14), (9, 7), (6, 4)])
    fig.add('SleeveEdge', tube([sleeve(np.array(k), np.array(0.985)) for k in np.linspace(0, 1, 25)], 0.0135, round_ends=False), (6, 20), only('LForearm'), lambda s: wool.hues(rgb(HABIT) * 0.9, s.p, 0.1), cloth, both=True, flags=GLOW, density=0.8, counts=[(6, 20), (4, 10), (3, 6)])
    m = parts.hand_frame(fig)
    white = lambda s: wool.hues(rgb(PALE), s.p, 0.04)
    mine = dict(both=True, fibres=fur(1600, 0.013, 0.0008, 0.95), density=0.9)
    fig.add('Wrist', moved(tube([[0, -0.09, 0], [0, 0, 0]], [[0, 0.036], [1, 0.034]], round_ends=False), m), (8, 3), only('LForearm'), white, levels=(0, 1), counts=[(8, 3), (5, 1), (4, 1)], **mine)
    fig.add('Palm', moved(tube([[0, -0.02, 0], [0, 0.03, 0.0], [0, 0.085, -0.012], [0, 0.115, -0.03]], [[0, 0.03], [0.4, 0.047], [0.8, 0.04], [1, 0.022]], flat=0.66), m), (11, 7), only('LHand'), white, counts=[(11, 7), (6, 3), (4, 2)], **mine)
    fig.add('Thumb', moved(tube([[0.025, 0.0, 0], [0.05, 0.025, -0.01], [0.058, 0.055, -0.022]], [[0, 0.018], [0.6, 0.019], [1, 0.012]]), m), (7, 5), only('LHand'), white, counts=[(7, 5), (4, 3), (3, 2)], **mine)


def face(fig):
    head = parts.doll_head(fig, Y0, (0.186, 0.178, 0.168), '#eef3f8', '#f2a49c', nose=0.026, cheeks=(0.1, 0.075), eyes=(0.42, 0.05, 0.031), mouth=(0.22, -0.075, 0.018), brows=(0.44, 0.075, 0.03), thread='#9a4a4c', pink='#f6c4bc', hair='#b9c4cf', neck=0.08, high=1.5, arc=TURN * 0.999)
    # The eyebrows of an old man are too long and stand up.
    snow = lambda s: wool.hues(rgb('#dfe7ee'), s.p, 0.08)
    fig.pieces[:] = [p for p in fig.pieces if p.name not in ('BrowL', 'BrowR')]
    next(p for p in fig.pieces if p.name == 'Head').flags = GLOW
    for s in (1, -1):
        parts.brow(fig, head, 'Brow' + 'LR'[s < 0], [(0.16 * s, 0.4), (0.4 * s, 0.52 + 0.03 * s), (0.68 * s, 0.4)], 0.013, snow, 5 + s, count=1800, long=0.034, levels=(0, 1, 2))


def cape(fig):
    rows = [[0.8, 0.27, 0.25], [0.755, 0.33, 0.305], [0.765, 0.345, 0.32], [0.83, 0.325, 0.3], [0.93, 0.275, 0.25], [1.03, 0.2, 0.185], [1.1, 0.145, 0.145], [1.14, 0.12, 0.125]]
    ripple = lambda a, y: 0.02 * np.sin(a * 7 + 0.8 * np.sin(a * 2)) * smooth(1.0, 0.76, y)

    def drop(p, a, v):
        q = p + unit(p * [1, 0, 1] + 1e-9) * ripple(a, p[..., 1])[..., None]
        # It is shorter ahead, where the arms come out.
        q[..., 1] += (0.075 * smooth(0.2, 0.95, np.cos(a)) + 0.012 * np.sin(a * 2 + 1)) * smooth(1.0, 0.78, p[..., 1])
        return q
    shares = lambda p: {'Body': 1 - 0.35 * smooth(0.98, 1.1, p[:, 1]), 'Neck': 0.35 * smooth(0.98, 1.1, p[:, 1])}
    felt = lambda s: wool.hues(rgb(HABIT) * 0.92, s.p, 0.13)
    piece = fig.add('Cape', lathe([[*r, 0.0] for r in rows], drop), (36, 11), shares, felt, cloth, fibres={**short, 'count': 14000}, density=1.05, open_cage=1.4, flags=GLOW, counts=[(36, 11), (18, 6), (10, 3)])
    a = np.linspace(-np.pi, np.pi, 80)
    line = drop(np.stack([np.sin(a) * 0.347, 0 * a + 0.785, np.cos(a) * 0.322], -1), a, 0 * a)
    piece.extra.append(parts.along_edge(line, 0.026, 0.034, unit(line * [1, 0, 1]), 0.0036, CORD))


def hood(fig):
    """A hood with a thick rolled edge. Its point hangs down on the back."""
    # The axis of the rings goes from the back to the face.
    m = placed((0, Y0 + 0.012, 0), rotation(x=HALF - 0.08))
    rows = [[0.085, 0.165], [0.112, 0.19], [0.125, 0.214], [0.11, 0.228], [0.05, 0.236], [-0.04, 0.236], [-0.12, 0.212], [-0.19, 0.15], [-0.235, 0.07], [-0.25, 0.0]]

    def soft(p, a, v):
        k = smooth(0.35, 1.0, v)
        return p + unit(p * [1, 0, 1] + 1e-9) * (0.012 * np.sin(a * 5 + v * 6) * k)[..., None]
    felt = lambda s: wool.hues(rgb(HABIT), s.p, 0.13)
    shares = lambda p: {'Head': smooth(1.06, 1.16, p[:, 1]), 'Neck': 1 - smooth(1.06, 1.16, p[:, 1])}
    fig.add('Hood', moved(lathe(rows, soft), m), (30, 14), shares, felt, cloth, fibres={**short, 'count': 14000}, density=1.15, open_cage=1.2, flags=GLOW, counts=[(30, 14), (16, 7), (9, 4)])
    t = np.linspace(-np.pi, np.pi, 33)
    rim = (np.stack([np.sin(t) * 0.196, 0 * t + 0.108, np.cos(t) * 0.196, 0 * t + 1], -1) @ m.T)[:, :3]
    fig.add('HoodRim', tube(rim, 0.026, flat=0.85, round_ends=False), (8, 30), shares, lambda s: wool.hues(rgb(HABIT) * 0.85, s.p, 0.12), lambda s: 0.004 * np.sin(s.v * TURN * 40 + s.u * 6), fibres={**short, 'count': 4000}, density=0.9, flags=GLOW, counts=[(8, 30), (5, 14), (3, 8)])
    point = [[0, Y0 + 0.12, -0.17], [0.01, Y0 + 0.13, -0.27], [0.03, Y0 + 0.04, -0.36], [0.045, Y0 - 0.1, -0.38], [0.04, Y0 - 0.2, -0.35]]
    fig.add('Point', tube(point, [[0, 0.13], [0.25, 0.1], [0.6, 0.055], [1, 0.02]]), (13, 10), only('Head'), felt, lambda s: cloth(s) + 0.004 * np.sin(s.along * 90 + s.u * 6), fibres={**short, 'count': 4000}, density=0.9, flags=GLOW, counts=[(13, 10), (7, 5), (5, 3)])
    parts.pompon(fig, 'Tassel', vec(0.04, Y0 - 0.235, -0.345), 0.036, only('Head'), CORD)
    fig.pieces[-1].counts = [(9, 6), (6, 4), (4, 2)]


def cup(fig):
    at = fig.joints['Cup']
    bone = only('Cup')
    rows = [[-0.07, 0.0], [-0.07, 0.056], [-0.06, 0.066], [0.0, 0.07], [0.066, 0.071], [0.076, 0.066], [0.068, 0.06], [0.05, 0.058], [0.048, 0.0]]

    def tone(s):
        y = s.p[..., 1] - at[1]
        dots = (np.hypot(((s.u * 9) % 1 - 0.5) * 0.05, y - 0.005) < 0.014)
        col = np.where(dots[..., None], rgb('#fff4e0'), rgb(MUG))
        return np.where((s.v > 0.8)[..., None], rgb(TEA), col)
    fig.add('Mug', moved(lathe(rows), placed(at)), (16, 10), bone, tone, flags=1, density=0.9, counts=[(16, 10), (10, 7), (6, 4)])
    fig.add('Saucer', moved(lathe([[-0.088, 0.0], [-0.086, 0.07], [-0.07, 0.108], [-0.062, 0.106], [-0.074, 0.06], [-0.074, 0.0]]), placed(at)), (16, 5), bone, lambda s: wool.hues(rgb('#fff4e0'), s.p, 0.03), flags=1, density=0.7, counts=[(16, 5), (9, 3), (6, 2)])
