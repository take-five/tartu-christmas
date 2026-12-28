"""The gingerbread man who runs away: one flat piece of dough with a baked edge, lines of icing, buttons of candy, a knitted scarf and a bite that somebody took from his head.
Its bones are in src/globe/path/scenes/bones.js."""
import numpy as np
import parts
import wool
from kit import GLOSS
from parts import only
from shape import TURN, ball, keyed, layers, mix, noise, rgb, smooth, spline, tube, unit, vec

THICK, SOFT = 0.088, 3.0
DOUGH, BAKED, PALE, ICING, RED = '#c07a3a', '#7c3f18', '#e2ad68', '#fff6e6', '#c22f36'
HEAD = np.array([0, 0.605])
# The left half as bars [from, to, first radius, second radius].
TRUNK = [((0, 0.27), (0, 0.44), 0.108, 0.088), ((0, 0.44), (0, 0.605), 0.07, 0.06)]
LIMBS = [((0.06, 0.425), (0.225, 0.47), 0.056, 0.06), ((0.055, 0.25), (0.108, 0.075), 0.064, 0.068)]
# The three teeth marks of the bite, as [x, y, radius].
BITE = [(0.088, 0.757, 0.04), (0.132, 0.722, 0.037), (0.166, 0.677, 0.036)]


def blend(a, b, soft):
    h = np.clip(0.5 + 0.5 * (b - a) / soft, 0, 1)
    return mix(b, a, h) - soft * h * (1 - h)


def bar(p, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float)
    t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * (b - a), axis=-1) - mix(ra, rb, t)


def whole(p):
    """The distance to the outline before the bite, which is less than 0 in the dough."""
    p = np.asarray(p, float)
    side = np.stack([np.abs(p[..., 0]), p[..., 1]], -1)
    d = np.linalg.norm((p - HEAD) / [1.12, 1], axis=-1) - 0.142
    for one in TRUNK:
        d = blend(d, bar(p, *one), 0.03)
    for one in LIMBS:
        d = blend(d, bar(side, *one), 0.035)
    # Dough is not cut exactly.
    return d + 0.003 * noise(p, 0.09, 4)


def bitten(p):
    return np.max([r - np.linalg.norm(p - [x, y], axis=-1) for x, y, r in BITE], 0)


def outline(p):
    return np.maximum(whole(p), bitten(p))


def traced(step=0.0015):
    """The outline as places, from the top of the head to his left side and around him."""
    e = 1e-4
    slope = lambda p: np.array([outline(p + [e, 0]) - outline(p - [e, 0]), outline(p + [0, e]) - outline(p - [0, e])]) / (2 * e)
    p = np.array([0.0, 0.8])
    line = []
    for i in range(6000):
        for _ in range(4):
            g = slope(p)
            p = p - g * outline(p) / max(g @ g, 0.2)
        if i > 50 and np.linalg.norm(p - line[0]) < step:
            return np.array(line)
        line.append(p)
        g = unit(slope(p))
        p = p + np.array([g[1], -g[0]]) * step
    raise RuntimeError('The outline does not close')


def walked(points, step=0.004):
    points = np.array(points, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
    t = np.arange(0, s[-1], step)
    return np.stack([np.interp(t, s, points[:, k]) for k in range(2)], -1)


def dough():
    """Pairs of a place on the outline and one on the sticks inside him, as functions of u. The way along the sticks goes around each limb, and the two ways are matched so that no line between them is longer than it must be."""
    line = traced()[::3]
    top, chest, hip = (0, 0.605), (0, 0.425), (0, 0.25)
    arm, leg = LIMBS[0][1], LIMBS[1][1]
    other = lambda p: (-p[0], p[1])
    sticks = walked([top, chest, arm, chest, hip, leg, hip, other(leg), hip, chest, other(arm), chest, top])
    cost = np.linalg.norm(line[:, None] - sticks[None], axis=-1)
    n, m = cost.shape
    total = np.full((n + 1, m + 1), np.inf)
    total[0, 0] = 0
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            total[i, j] = cost[i - 1, j - 1] + min(total[i - 1, j - 1], total[i - 1, j], total[i, j - 1])
    pairs, i, j = [], n, m
    while i and j:
        pairs.append((i - 1, j - 1))
        i, j = min(((i - 1, j - 1), (i - 1, j), (i, j - 1)), key=lambda q: total[q])
    pairs = np.array(pairs[::-1])
    edge, place = line[pairs[:, 0]], pairs[:, 1].astype(float)
    # The place on the sticks changes softly, and it stays on them. Beside them the two halves of him would not meet.
    soft = np.exp(-(np.arange(-14, 15) / 6) ** 2)
    place = np.convolve(np.r_[np.zeros(14) + place[0], place, np.zeros(14) + place[-1]], soft / soft.sum(), 'valid')
    inner = np.stack([np.interp(place, np.arange(m), sticks[:, k]) for k in range(2)], -1)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(edge, axis=0), axis=1) + 0.4 * np.linalg.norm(np.diff(inner, axis=0), axis=1) + 1e-7)])
    at = lambda rows: lambda t: np.stack([np.interp(t, s / s[-1], rows[:, k]) for k in range(2)], -1)
    edge[-1], inner[-1] = edge[0], inner[0]
    return at(edge), at(inner)


def height(xy):
    """Half of the thickness at a place, for the things on the dough."""
    xy = np.asarray(xy, float)
    side = np.stack([np.abs(xy[..., 0]), xy[..., 1]], -1)
    wide = np.where(np.linalg.norm(xy - HEAD, axis=-1) < 0.13, 0.142, np.where(side[..., 0] > 0.11, 0.058, np.where(xy[..., 1] < 0.2, 0.066, 0.1)))
    r = np.clip(1 + outline(xy) / wide, 0, 0.98)
    return THICK / 2 * (1 - r ** SOFT) ** (1 / SOFT)


def make(fig):
    j = fig.joints
    edge, inner = dough()

    def body(u, v):
        a = np.asarray(v, float) * np.pi
        r = np.maximum(np.abs(np.sin(a)) ** (2 / SOFT), 0.0006)
        z = THICK / 2 * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** (2 / SOFT)
        p = mix(inner(u), edge(u), r[..., None])
        return np.stack([p[..., 0], p[..., 1], z], -1)

    def shares(p):
        x, y = np.abs(p[:, 0]), p[:, 1]
        side = np.where(p[:, 0] >= 0, 'L', 'R')
        arm = smooth(0.062, 0.125, x) * smooth(0.325, 0.37, y - 0.1 * x) * smooth(0.535, 0.505, y - 0.1 * x)
        fore = arm * smooth(0.125, 0.185, x)
        leg = smooth(0.265, 0.185, y) * smooth(0.0, 0.03, x)
        calf = leg * smooth(0.165, 0.105, y)
        head = smooth(0.475, 0.53, y) * (1 - arm)
        rest = (1 - arm) * (1 - leg) * (1 - head)
        chest = rest * smooth(0.27, 0.36, y)
        out = {'Head': head, 'Chest': chest, 'Body': rest - chest}
        for s in 'LR':
            mine = side == s
            out |= {s + 'UpperArm': (arm - fore) * mine, s + 'Forearm': fore * mine, s + 'Thigh': (leg - calf) * (1 - head) * mine, s + 'Calf': calf * mine}
        return out

    def baked(s):
        q = s.p[..., :2]
        n = layers(s.p, 0.05, 3)
        far = np.clip(-outline(q), 0, 1)
        dark = smooth(0.034, 0.002, far + 0.008 * n) * (0.62 + 0.38 * smooth(-0.02, 0.03, s.p[..., 2]))
        col = mix(rgb(DOUGH), rgb(PALE), (0.45 * smooth(-0.2, 0.9, layers(s.p, 0.09, 8)))[..., None])
        col = mix(col, rgb(BAKED), dark[..., None])
        # The inside of the dough is light and soft.
        crumb = smooth(0.012, 0.002, -bitten(q)) * smooth(0.004, -0.012, whole(q))
        col = mix(col, rgb('#eeb873') * (1 + 0.25 * noise(s.p, 0.006, 5))[..., None], crumb[..., None])
        spots = smooth(0.62, 0.8, noise(s.p, 0.011, 9))
        return wool.hues(col * (1 - 0.42 * spots)[..., None], s.p, 0.1, 6, 0.02)

    def crust(s):
        crumb = smooth(0.01, 0.0, -bitten(s.p[..., :2]))
        cracks = np.exp(-(noise(s.p, 0.05, 12) / 0.035) ** 2) * smooth(0.0, 0.4, noise(s.p, 0.12, 13))
        return 0.0016 * layers(s.p, 0.02, 2) - 0.0022 * smooth(0.6, 0.8, noise(s.p, 0.011, 9)) - 0.0018 * cracks + crumb * 0.003 * noise(s.p, 0.007, 3)
    fig.add('Dough', body, (132, 10), shares, baked, crust, density=1.5, fine=0.0017, inside=False, counts=[(132, 10), (66, 6), (38, 4)])

    on = lambda x, y, up=0.0: vec(x, y, height([x, y]) + up)
    cream = lambda s: wool.hues(rgb(ICING), s.p, 0.03)

    def icing(name, line, r=0.0088, bones=shares, low=(6, 16), count=60, up=0.001, levels=(0, 1, 2), back=False, **more):
        """A line of icing on the dough. It is a little uneven, and thicker at both ends."""
        flat = spline(np.array(line, float), np.linspace(0, 1, count))
        z = height(flat) + up
        points = np.column_stack([flat, -z if back else z])
        size = lambda t: r * (1 + 0.14 * np.sin(t * 23 + len(name)) + 0.22 * np.exp(-(t / 0.05) ** 2) + 0.3 * np.exp(-((1 - t) / 0.05) ** 2))
        fig.add(name, tube(points, size, flat=0.8), low, bones, more.pop('colour', cream), flags=GLOSS, density=0.8, fine=0.0013, levels=levels, counts=[low, (4, max(4, low[1] * 5 // 8)), (3, max(3, low[1] * 3 // 8))], **more)

    # Waves of icing around the hands and the feet, on both sides of him.
    def wave(a, b, wide, seed=0):
        a, b = np.array(a), np.array(b)
        way = unit(b - a)
        across = np.array([-way[1], way[0]])
        return lambda s: [a + across * s * wide * k + way * (0.016 * (1 if i % 2 else -1)) for i, k in enumerate(np.linspace(-1, 1, 7))]
    for back in (False, True):
        tag = 'Back' if back else ''
        for s, side in ((1, 'L'), (-1, 'R')):
            flip = lambda rows: [(x * s, y) for x, y in rows]
            icing(f'Cuff{side}{tag}', flip(wave((0.222, 0.468), (0.26, 0.48), 0.052)(1)), low=(6, 18), back=back)
            icing(f'Sock{side}{tag}', flip(wave((0.1, 0.1), (0.112, 0.06), 0.058)(1)), low=(6, 18), back=back)

    face(fig, on, icing)
    for i, (y, colour) in enumerate(((0.39, '#c9252d'), (0.325, '#2f8f4a'), (0.262, '#e8b02c'))):
        at = on(0.002 * (-1) ** i, y, 0.002)
        sugar = lambda s, c=colour: mix(rgb(c), rgb('#ffffff'), (0.5 * smooth(0.55, 0.85, noise(s.p, 0.004, 6)))[..., None])
        fig.add(f'Button{i}', ball(at, (0.0235, 0.0235, 0.019)), (10, 7), only('Chest' if y > 0.3 else 'Body'), sugar, flags=GLOSS, density=1.3, fine=0.0012, counts=[(10, 7), (7, 4), (5, 3)])
    scarf(fig)


def face(fig, on, icing):
    x, y = 0.056, 0.628
    for s, side in ((1, 'L'), (-1, 'R')):
        at = on(x * s, y)
        fig.add('White' + side, ball(at, (0.031, 0.036, 0.011)), (12, 6), only('Eyes'), rgb('#fffaf0'), flags=GLOSS, density=1.2, fine=0.0012, counts=[(12, 6), (8, 4), (6, 3)])

        def pupil(p, c=at):
            d = np.linalg.norm((p.p - c)[..., :2] - [0.005, 0.009], axis=-1)
            return np.where((d < 0.0052)[..., None], rgb('#ffffff'), rgb('#2a120a'))
        fig.add('Pupil' + side, ball(at + vec(-0.004 * s, -0.002, 0.009), (0.0165, 0.0195, 0.0095)), (10, 6), only('Eyes'), pupil, flags=GLOSS, density=1.6, fine=0.001, counts=[(10, 6), (6, 4), (5, 3)])
        icing('Brow' + side, [(s * 0.03, y + 0.052), (s * 0.055, y + 0.062), (s * 0.083, y + 0.052)] if s > 0 else [(-0.032, y + 0.06), (-0.058, y + 0.074), (-0.086, y + 0.066)], r=0.0066, bones=only(side + 'Brow'), low=(5, 6), levels=(0, 1))
        cheek = on(0.1 * s, y - 0.055)
        fig.add('Cheek' + side, ball(cheek, (0.0215, 0.0185, 0.0055)), (9, 4), only('Head'), lambda s: wool.hues(rgb('#ef8f8a'), s.p, 0.05), flags=GLOSS, density=0.8, counts=[(9, 4), (6, 3), (5, 2)])
    smile = [(-0.072, y - 0.056), (-0.05, y - 0.08), (0, y - 0.092), (0.05, y - 0.08), (0.074, y - 0.052)]
    icing('Smile', smile, r=0.0085, bones=only('Smile'), low=(6, 14))
    at = on(0, y - 0.08, 0.003)
    ring = [at + vec(np.sin(a) * 0.024, np.cos(a) * 0.028, 0) for a in np.linspace(0, TURN, 25)]
    fig.add('OhRing', tube(ring, 0.008, round_ends=False), (6, 14), only('Oh'), rgb(ICING), flags=GLOSS, density=0.7, counts=[(6, 14), (4, 9), (3, 6)])
    fig.add('OhHole', ball(at, (0.021, 0.025, 0.006)), (10, 4), only('Oh'), '#4a1a10', density=0.7, counts=[(10, 4), (8, 3), (5, 2)])


def scarf(fig):
    stripes = lambda f: wool.yarn(lambda s: np.where((f(s) % 1 < 0.5)[..., None], rgb(RED), rgb('#f5ead6')), 0.07)
    a = np.linspace(np.pi, 3 * np.pi, 33)
    for i, (y, w, d) in enumerate(((0.468, 0.088, 0.052), (0.49, 0.079, 0.047))):
        k = (np.abs(np.sin(a)) ** 2.6 + np.abs(np.cos(a)) ** 2.6) ** (-1 / 2.6)
        ring = np.stack([np.sin(a) * w * k, y + 0.004 * np.sin(a * 3 + i), np.cos(a) * d * k], -1)
        fig.add(f'Scarf{i}', tube(ring, 0.0165, flat=0.75, up=(0, 1, 0), round_ends=False), (8, 24), lambda p: {'Head': 0 * p[:, 0] + 0.35, 'Chest': 0 * p[:, 0] + 0.65}, stripes(lambda s: s.v * 8), lambda s: wool.rib(s.v * s.long / 0.013, s.u * s.around / 0.011, 2, 1, 0.0045), density=1.0, fine=0.0016, counts=[(8, 24), (5, 14), (4, 9)])
    # The long end is behind him, and it flies when he runs.
    path = [vec(-0.035, 0.483, -0.058), vec(-0.05, 0.44, -0.08), vec(-0.056, 0.35, -0.084), vec(-0.05, 0.25, -0.082)]

    def shares(p):
        far = smooth(0.42, 0.33, p[:, 1])
        root = smooth(0.505, 0.46, p[:, 1])
        return {'Chest': 1 - root, 'Scarf0': root * (1 - far), 'Scarf1': root * far}
    parts.scarf_end(fig, 'End', path, [vec(0, 0, -1)] * 4, 0.036, 0.015, shares, stripes(lambda s: s.v * 4.2), lambda s: wool.rib(s.u * s.around / 0.014, s.along / 0.012, 2, 1, 0.0045), 0.0, low=(10, 9), fringe_colour=RED, long=0.035)
