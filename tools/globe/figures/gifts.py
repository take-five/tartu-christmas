"""Presents in two piles and a small fir of wool. The page puts copies of them on the square and on Toome hill, see src/globe/felt/things.
The papers are light in the picture, because each copy multiplies them with a colour of its own."""
import numpy as np
import parts
import wool
from parts import HALF, along, fur, only
from shape import TURN, ball, lathe, layers, mix, moved, noise, placed, rgb, rotation, smooth, tube, unit, vec

SNOW, SHADE, CREAM = '#f4f6fb', '#cfd8ea', '#fff1d2'
RED, GOLD, GREEN, BLUE, KRAFT = '#c5283a', '#e2a83c', '#2f7a56', '#3f6fae', '#b98a58'
# Lamps hang in the firs, and full white would be too bright beside them.
DIM = 0.6
# The base of a paper that gets its colour in the page.
PAPER = '#ece4da'


def snow(s, blue=0.25):
    return mix(rgb(SNOW), rgb(SHADE), (blue * smooth(0.2, -0.4, s.n[..., 1]))[..., None]) * (1 + 0.03 * noise(s.p, 0.02, 4))[..., None]


crust = lambda s: 0.006 * layers(s.p, 0.06, 5) + 0.0012 * noise(s.p, 0.008, 3)


def make(fig):
    fig.most = 0
    gifts(fig)
    parcels(fig)
    fir(fig)


# Presents.

def flat_place(s, m):
    """Two numbers along the face of a box on which a point lies, and its place and direction in the box."""
    back = np.linalg.inv(m)
    q = s.p @ back[:3, :3].T + back[:3, 3]
    n = s.n @ back[:3, :3].T
    side = np.abs(n[..., 0]) > np.abs(n[..., 2])
    top = np.abs(n[..., 1]) > 0.72
    a = np.where(top, q[..., 0], np.where(side, q[..., 2], q[..., 0]))
    b = np.where(top, q[..., 2], q[..., 1])
    return a, b, q, side, top


def cell(a, b, size, shift=0.5):
    """The place in a grid of cells whose rows are shifted."""
    row = np.floor(b / size)
    x = a / size + shift * (row % 2)
    return (x - np.floor(x) - 0.5) * size, (b / size - row - 0.5) * size, np.floor(x) + 3 * row


def stars(a, b):
    x, y, _ = cell(a, b, 0.105)
    d, t = np.hypot(x, y), np.arctan2(x, y)
    return d < 0.036 * (0.62 + 0.38 * np.cos(t * 5))


def dots(a, b):
    x, y, _ = cell(a, b, 0.075)
    return np.hypot(x, y) < 0.0175


def stripes(a, b):
    return ((a + b) / 0.07) % 1 < 0.4


def checks(a, b):
    return ((a / 0.09) % 1 < 0.5) ^ ((b / 0.09) % 1 < 0.5)


def firs(a, b):
    x, y, _ = cell(a, b, 0.12)
    y = y + 0.036
    tier = (y / 0.024) % 1
    return (y > 0) & (y < 0.072) & (np.abs(x) < 0.034 * (1 - y / 0.085) * (1.15 - 0.55 * tier)) | (np.abs(x) < 0.005) & (y > -0.012) & (y <= 0)


def present(fig, name, bone, at, size, turn, pattern, ink, ribbon, slot=None, paper=PAPER, tilt=(0, 0), bow=0.13, white=0.0, seed=1, wide=0.035, levels=(0, 1, 2)):
    """A box in paper with a ribbon around it and a bow. `size` are its width, height and depth, `at` is the middle of its foot, and `white` is the height of its snow."""
    w, h, d = size[0] / 2, size[1], size[2] / 2
    m = placed(at, rotation(x=tilt[0], y=turn, z=tilt[1]))
    b = only(bone)
    rows = [[0.0, 0.0, 0.0], [0.0, w * 0.96, d * 0.96], [0.014, w, d], [h * 0.5, w * 1.012, d * 1.012], [h - 0.014, w, d], [h, w * 0.965, d * 0.965], [h + 0.004, 0.0, 0.0]]
    soft = lambda p, a, v: p + 0.006 * np.stack([noise(p, 0.21, seed), noise(p, 0.23, seed + 1), noise(p, 0.2, seed + 2)], -1)

    def band(s):
        a, c, q, side, top = flat_place(s, m)
        near = np.where(top, np.minimum(np.abs(q[..., 0]), np.abs(q[..., 2])), np.where(side, np.abs(q[..., 2]), np.abs(q[..., 0])))
        return smooth(wide + 0.002, wide - 0.002, near + 0.004 * noise(s.p, 0.08, seed + 7)), a, c, q, side

    def tone(s):
        tape, a, c, *_ = band(s)
        base = mix(rgb(paper), rgb(ink), pattern(a, c).astype(float)[..., None])
        edge = 1 + 0.10 * np.cos(np.clip(tape, 0, 1) * np.pi)
        return mix(wool.hues(base, s.p, 0.05), rgb(ribbon) * edge[..., None], tape[..., None])

    def dye(s):
        tape, a, c, *_ = band(s)
        return (1 - tape) * (1 - pattern(a, c))

    def folds(s):
        tape, a, c, q, side = band(s)
        # The paper is folded over at two ends like an envelope, and it has soft dents everywhere.
        up = q[..., 1] / h
        flap = np.abs(q[..., 2]) / d * 0.52 + 0.5
        fold = side * (smooth(flap + 0.02, flap - 0.02, up) * 0.004)
        crease = 0.0035 * np.maximum(0, 1 - np.abs(noise(s.p, 0.13, seed + 5)) * 7) + 0.004 * noise(s.p, 0.09, seed + 6)
        return (fold + crease) * (1 - 0.6 * tape) + 0.007 * tape + 0.0006 * tape * np.sin(a * 900)
    fig.add(name, moved(lathe(rows, soft, squash=9), m), (16, 9), b, tone, folds, dye=dye if slot else 0.0, slot=slot or 'coat', levels=levels, density=1.0, counts=[(16, 9), (8, 5), (8, 3)])
    if bow:
        ribbon_bow(fig, name, b, m @ placed((0, h + 0.012 + 0.9 * white, 0), rotation(y=0.5)), bow, ribbon, levels[:-1] if len(levels) > 1 else levels)
    if white:
        cushion(fig, name + 'Snow', b, m @ placed((0, h - 0.004, 0)), w, d, white, seed, levels)


def ribbon_bow(fig, name, bones, m, r, colour, levels=(0, 1)):
    """Two loops, a knot and two tails of a stiff cloth ribbon."""
    tone = lambda s: wool.hues(rgb(colour), s.p, 0.1) * (1 - 0.35 * smooth(0.5, 0.0, s.v * (1 - s.v) * 4))[..., None]
    weave = lambda s: 0.0011 * np.sin(s.u * TURN * 9) + 0.0035 * np.sin(s.v * 17 + 2 * s.u) * smooth(0.0, 0.2, s.v * (1 - s.v))
    for k, (side, big) in enumerate(((1, 1.0), (-1, 0.92))):
        way = [[0, 0.0, 0], [0.45 * r * side, 0.42 * r, 0.02], [1.0 * r * side, 0.62 * r * big, 0.03], [1.18 * r * side, 0.3 * r, 0.02], [0.75 * r * side, 0.05 * r, 0.0], [0, 0.03, 0]]
        fig.add(f'{name}Loop{k}', moved(tube(way, [[0, r * 0.2], [0.5, r * 0.42], [1, r * 0.2]], flat=0.13, up=(0, 1, 0), round_ends=False), m), (6, 11), bones, tone, weave, levels=levels, density=0.8, counts=[(6, 11), (4, 6), (4, 4)])
        end = [[0, 0.01, 0], [0.42 * r * side, 0.03, 0.4 * r], [0.7 * r * side, 0.012, 0.85 * r], [0.95 * r * side, 0.02, 1.3 * r]]
        fig.add(f'{name}Tail{k}', moved(tube(end, [[0, r * 0.14], [1, r * 0.3]], flat=0.12, up=(0, 1, 0)), m), (4, 5), bones, tone, weave, levels=levels[:1], density=0.7, counts=[(4, 5), (4, 3), (4, 2)])
    fig.add(name + 'Knot', moved(ball((0, 0.018, 0.005), (r * 0.27, r * 0.24, r * 0.25)), m), (8, 5), bones, tone, lambda s: 0.004 * np.sin(s.u * TURN * 5), levels=levels, density=0.7, counts=[(8, 5), (6, 3), (4, 2)])


def cushion(fig, name, bones, m, w, d, high, seed, levels=(0, 1, 2), squash=4.5):
    """Snow that lies on a flat top and hangs over the edge in soft lobes."""
    rows = [[-0.012, w * 0.7, d * 0.7], [-0.02, w * 1.0, d * 1.0], [0.0, w * 1.09, d * 1.09], [high * 0.55, w * 1.03, d * 1.03], [high * 0.9, w * 0.78, d * 0.78], [high, w * 0.4, d * 0.4], [high * 1.02, 0.0, 0.0]]

    def drift(p, a, v):
        lobe = np.sin(a * 3 + seed) * 0.5 + np.sin(a * 5 + seed * 2.1) * 0.35 + 0.3 * np.sin(a * 11 + seed)
        edge = smooth(0.62, 0.2, v)
        q = p * np.stack([1 + 0.045 * lobe * edge, 1 + 0 * a, 1 + 0.045 * lobe * edge], -1)
        q[..., 1] -= (0.03 + 0.045 * np.maximum(0, lobe)) * edge * smooth(0.0, 0.12, v)
        q[..., 1] += high * 0.28 * layers(p * [1, 0, 1], 0.24, seed + 3) * (1 - edge)
        return q
    fig.add(name, moved(lathe(rows, drift, squash=squash), m), (16, 7), bones, snow, crust, levels=levels, density=0.75, counts=[(16, 7), (9, 4), (8, 2)])


def sack(fig, name, bone, at, r, colour, slot, turn, seed=4):
    """A present in a cloth whose corners are tied above it."""
    b = only(bone)
    m = placed(at, rotation(y=turn))
    rows = [[0.0, 0.0], [0.0, r * 0.75], [r * 0.12, r * 0.97], [r * 0.6, r * 1.04], [r * 1.05, r * 0.82], [r * 1.32, r * 0.4], [r * 1.42, r * 0.17], [r * 1.5, r * 0.15]]
    pull = lambda p, a, v: p * (1 + 0.05 * np.sin(a * 4 + 1) * smooth(0.45, 0.9, v) + 0.02 * np.sin(a * 2))[..., None] * [1, 1, 1]
    folds = lambda s: 0.016 * smooth(0.4, 0.95, s.v) * np.abs(np.sin((s.u * 9 + 0.25 * np.sin(s.v * 5)) * np.pi)) + 0.004 * noise(s.p, 0.07, seed) + 0.0009 * np.sin(s.u * 420) * np.sin(s.v * 260)

    def pattern(s):
        return dots(s.u * s.around, s.v * s.long)
    tone = lambda s: wool.hues(mix(rgb(PAPER), rgb(CREAM), pattern(s).astype(float)[..., None]), s.p, 0.08)
    fig.add(name, moved(lathe(rows, pull), m), (16, 9), b, tone, folds, dye=lambda s: 1 - pattern(s), slot=slot, density=0.95, counts=[(16, 9), (9, 5), (6, 4)])
    # The four corners of the cloth stand up like leaves.
    for k in range(4):
        a = k * HALF + 0.4

        def leaf(x, t, lift):
            wide = 0.62 * r * np.sin(np.clip(0.12 + 0.88 * (1 - t), 0, 1) * HALF * 1.15) * (1 - 0.5 * smooth(0.25, 0.0, t))
            out = t * r * (0.62 + 0.1 * (k % 2))
            p = np.stack([x * wide, r * 1.4 + 0.75 * r * np.sin(t * 1.9) - 0.12 * r * t, r * 0.06 + out + lift], -1)
            p[..., 2] += 0.12 * r * x * x
            return p @ rotation(y=a).T
        fig.add(f'{name}Leaf{k}', moved(parts.slab(leaf, 0.012, 0.12), m), (6, 4), b, tone, lambda s: 0.004 * np.sin(s.u * 25) + 0.003 * noise(s.p, 0.05, k), dye=1.0, slot=slot, levels=(0, 1), density=0.7, counts=[(6, 4), (4, 2), (3, 2)])
    fig.add(name + 'Tie', moved(lathe([[r * 1.36, r * 0.14], [r * 1.38, r * 0.235], [r * 1.46, r * 0.235], [r * 1.48, r * 0.14]]), m), (9, 3), b, colour, lambda s: 0.004 * np.sin(s.u * TURN * 7), levels=(0, 1), density=0.7)


def hat_box(fig, name, bone, at, r, h, slot, turn, seed=6):
    b, m = only(bone), placed(at, rotation(y=turn))
    line = lambda s: stripes(s.u * s.around * 0.5, 0 * s.v)
    rows = [[0.0, 0.0], [0.0, r * 0.98], [0.012, r], [h * 0.72, r], [h * 0.722, r * 1.05], [h * 0.98, r * 1.055], [h, r * 1.02], [h + 0.004, 0.0]]

    def tone(s):
        lid = s.p[..., 1] - at[1] > h * 0.71
        return wool.hues(np.where((lid | line(s))[..., None], rgb(PAPER), rgb(CREAM)), s.p, 0.05)
    fig.add(name, moved(lathe(rows, lambda p, a, v: p + 0.004 * np.stack([noise(p, 0.2, seed), 0 * a, noise(p, 0.2, seed + 1)], -1)), m), (18, 9), b, tone, lambda s: 0.003 * noise(s.p, 0.06, seed), dye=lambda s: ((s.p[..., 1] - at[1] > h * 0.71) | line(s)).astype(float), slot=slot, density=0.9, counts=[(18, 9), (10, 6), (7, 4)])
    ribbon_bow(fig, name, b, m @ placed((0, h + 0.012, 0)), 0.12, GOLD)


def cracker(fig, name, bone, at, turn, slot):
    """A long roll of paper that is twisted at both ends."""
    b = only(bone)
    m = placed(at, rotation(y=turn) @ rotation(z=-HALF))
    rows = [[-0.4, 0.0], [-0.4, 0.085], [-0.33, 0.07], [-0.265, 0.03], [-0.22, 0.075], [-0.17, 0.095], [0.0, 0.1], [0.17, 0.095], [0.22, 0.075], [0.265, 0.03], [0.33, 0.07], [0.4, 0.085], [0.4, 0.0]]
    y = lambda s: (s.v - 0.5) * s.long
    ring = lambda s: (np.abs(np.abs(y(s)) - 0.12) < 0.018)
    twist = lambda s: 0.012 * np.abs(np.sin((s.u * 6 + 8 * s.v) * np.pi)) * smooth(0.17, 0.25, np.abs(y(s))) + 0.003 * noise(s.p, 0.05, 3)
    fig.add(name, moved(lathe(rows), m), (12, 14), b, lambda s: wool.hues(np.where((ring(s) | (np.abs(y(s)) > 0.36))[..., None], rgb(GOLD), rgb(PAPER)), s.p, 0.06), twist, dye=lambda s: 1 - (ring(s) | (np.abs(y(s)) > 0.36)), slot=slot, density=1.0, counts=[(12, 14), (7, 9), (5, 7)])


def gifts(fig):
    x, _, z = fig.joints['Gifts']
    put = lambda dx, y, dz: vec(x + dx, y, z + dz)
    present(fig, 'Big', 'Gifts', put(-0.12, -0.03, -0.16), (0.62, 0.46, 0.5), 0.3, stars, CREAM, GOLD, 'coat', tilt=(0.02, -0.03), bow=0, white=0.05, seed=2, wide=0.045)
    present(fig, 'Top', 'Gifts', put(-0.1, 0.44, -0.17), (0.36, 0.29, 0.34), -0.35, stripes, CREAM, RED, 'hat', tilt=(0.0, 0.035), bow=0.15, white=0.04, seed=5)
    sack(fig, 'Sack', 'Gifts', put(-0.36, -0.03, 0.33), 0.2, GOLD, 'fur', 0.7)
    hat_box(fig, 'Hat', 'Gifts', put(0.36, -0.03, 0.12), 0.21, 0.27, 'cloth', 1.2)
    present(fig, 'Small', 'Gifts', put(0.04, -0.03, 0.4), (0.27, 0.2, 0.24), -0.5, dots, RED, GREEN, None, paper=KRAFT, tilt=(0.05, 0.0), bow=0.11, white=0.03, seed=9, wide=0.022)


def parcels(fig):
    x, _, z = fig.joints['Parcels']
    put = lambda dx, y, dz: vec(x + dx, y, z + dz)
    present(fig, 'Tall', 'Parcels', put(0.2, -0.03, -0.18), (0.38, 0.68, 0.36), -0.25, firs, CREAM, RED, 'coat', tilt=(0.0, 0.04), bow=0.17, white=0.045, seed=3)
    present(fig, 'Wide', 'Parcels', put(-0.27, -0.03, -0.04), (0.56, 0.26, 0.48), 0.2, checks, CREAM, GOLD, 'hat', bow=0, white=0, seed=6, wide=0.04)
    present(fig, 'Flat', 'Parcels', put(-0.27, 0.225, -0.06), (0.44, 0.15, 0.36), -0.2, dots, CREAM, GREEN, 'fur', tilt=(0.02, 0.02), bow=0.14, white=0.05, seed=8)
    present(fig, 'Cube', 'Parcels', put(0.3, -0.03, 0.32), (0.25, 0.24, 0.25), 0.6, stars, BLUE, RED, None, paper=KRAFT, tilt=(-0.05, 0.03), bow=0.1, white=0.03, seed=11, wide=0.02)
    cracker(fig, 'Roll', 'Parcels', put(-0.16, 0.07, 0.42), 0.15, 'cloth')


# The fir.

def fir(fig, high=2.0, count=74):
    """A fir of wool: each bough is a thick brush of green yarn that bends down below its snow."""
    b = only('Fir')
    wide = high * 0.33
    way = [[0, 0, 0], [0, 0.35, 0.03], [0, 0.7, 0.0], [0, 1.0, 0.045]]
    base = tube(way, [[0, 0.05], [0.18, 0.15], [0.55, 0.175], [0.85, 0.115], [1, 0.03]], flat=0.5, up=(0, 0, 1))
    greens = [rgb(c) for c in ('#2f6b45', '#4a8a55', '#24573a')]

    def white(s):
        """Where the snow lies: on the upper side, and not on the tip of the needles."""
        return smooth(0.42, 0.72, s.n[..., 2] + 0.55 * layers(s.p, 0.17, 21)) * smooth(0.06, 0.2, s.v) * smooth(0.93, 0.74, s.v + 0.16 * noise(s.p, 0.08, 5))

    def tone(s):
        k = 0.5 + 0.5 * noise(s.p, 0.03, 8)
        green = mix(mix(greens[2], greens[0], k[..., None]), greens[1], smooth(0.5, 1.0, s.v)[..., None])
        return mix(green, DIM * snow(s, 0.0), white(s)[..., None])
    relief = lambda s: 0.03 * white(s) * (1 + 0.5 * noise(s.p, 0.07, 2)) + 0.012 * (1 - white(s)) * np.abs(np.sin((s.v * 15 + np.abs(s.u - 0.5) * 6) * np.pi))
    needles = fur(11000, 0.1, 0.0045, 0.45, lambda p: np.stack([np.sign(p[:, 0]) * 0.8, 0 * p[:, 0] + 1.0, 0 * p[:, 0]], -1), 0.1, 0.3, where=lambda s: (1.001 - white(s)) ** 3)
    r = np.random.default_rng(5)
    copies, leaves = [], []
    for k in range(count):
        t = 1 - np.sqrt(1 - (k + 0.5) / (count + 0.6))
        a = k * 2.39996
        long = (wide * (1 - t) + 0.1) * r.uniform(0.9, 1.1)
        # The tips of the lowest ones stay over the snow. On it they looked like grass.
        dive = 0.42 - 0.3 * smooth(0.22, 0.0, t) - 1.25 * t ** 1.5 + r.uniform(-0.08, 0.08)
        out = vec(np.sin(a), 0, np.cos(a))
        go = unit(out * np.cos(dive) - vec(0, np.sin(dive), 0))
        up = unit(np.cross(np.cross(go, vec(0, 1, 0)), go))
        foot = vec(0, high * (0.1 + 0.86 * t), 0)
        m = along(foot, go, up, long)
        # A short bough is wider for its length, or the top would be thin.
        m[:3, 0] *= 1.15 + 0.5 * t
        m[:3, 2] *= 1.15 + 0.5 * t
        copies.append((m, 'Fir'))
        leaves.append((m, t))
    top = along(vec(0, high * 0.87, 0), vec(0.03, 1, 0), vec(0, 0, 1), high * 0.14)
    copies.insert(0, (top, 'Fir'))
    fig.add('Bough', base, (8, 5), None, tone, relief, copies=copies, fibres=needles, density=1.9, fine=0.004, open_cage=2.2, levels=(0, 1), thins=True, counts=[(8, 5), (6, 3), (4, 2)])
    # Fringes of needles stand out of the tip of each bough, or it would look like a leaf. A long bough has more of them, because a few large ones look like blades of grass.
    for m, t in leaves:
        size = np.linalg.norm(m[:3, 1])
        fringes = 5 if t < 0.2 else 3
        short = mix(1.0, 0.72, smooth(0.45, 0.75, size))
        for side in np.linspace(-1, 1, fringes):
            reach = 0.82 + (0.3 - 0.06 * abs(side)) * short
            line = np.array([[0.04 * side, 0.42, 0.03], [0.2 * side, 0.82 - 0.1 * abs(side), 0.0], [0.42 * side, reach, -0.03]]) @ m[:3, :3].T + m[:3, 3]
            fig.lock(line, np.repeat(m[:3, 2][None] / np.linalg.norm(m[:3, 2]), 3, 0), 0.9 / fringes * short * size, greens[1] * r.uniform(0.55, 0.95), b)
    dark = lambda s: mix(rgb('#17402a'), greens[2], (0.5 + 0.5 * noise(s.p, 0.04, 2))[..., None])
    fig.add('Core', lathe([[0.1, 0.0], [0.12, wide * 0.5], [high * 0.5, wide * 0.32], [high * 0.88, 0.03], [high * 0.9, 0.0]]), (8, 4), b, dark, lambda s: 0.02 * noise(s.p, 0.05, 3), levels=(0, 1), density=0.3, counts=[(8, 3), (6, 2), (4, 2)])
    # From far away the whole tree is one form with seven tiers.
    tiers = 6
    rows = [[0.1, 0.0]]
    for i in range(tiers):
        y0, y1 = (high * (0.07 + 0.93 * (1 - (1 - (i + d) / tiers) ** 1.15)) for d in (0, 1))
        big = wide * (1 - i / tiers) ** 0.95 + 0.05
        rows += [[y0, big, big], [y0 + (y1 - y0) * 0.8, big * 0.5 * (1 - i / tiers * 0.4), big * 0.5 * (1 - i / tiers * 0.4)]]
    rows = [[r_[0], r_[1], r_[1]] for r_ in rows] + [[high * 1.0, 0.0, 0.0]]
    keys = lambda y: ((1 - (1 - np.clip((y / high - 0.07) / 0.93, 0, 1)) ** (1 / 1.15)) * tiers) % 1

    def ragged(p, a, v):
        tier = np.round(p[..., 1] * 7)
        q = p * np.stack([1 + 0.14 * np.sin(a * 7 + tier), 1 + 0 * a, 1 + 0.14 * np.sin(a * 7 + tier)], -1)
        return q

    def far_tone(s):
        lies = smooth(0.0, 0.35, s.n[..., 1] + 0.4 * noise(s.p, 0.14, 3)) * smooth(0.02, 0.2, keys(s.p[..., 1]))
        return mix(mix(greens[2], greens[0], (0.5 + 0.5 * noise(s.p, 0.05, 2))[..., None]), DIM * snow(s, 0.0), (0.85 * lies)[..., None])
    fig.add('Whole', lathe(rows, ragged), (14, 13), b, far_tone, lambda s: 0.02 * noise(s.p, 0.05, 3), levels=(2,), density=0.35, counts=[(14, 13), (14, 13), (14, 13)])
