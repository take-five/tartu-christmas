"""The sledges of the globe: a wooden one with painted boards, a tin tray, a tin disc, a knitted ring, the large one of the bear with a bale of straw, more boards for behind the bale in half their size, and a metre of cord.
The sizes are those of src/kassitoome/sleds.js and src/globe/path/scenes/sledge.js, because the seats of the children and of the bear belong to them. A sledge looks to +z. The places are in src/globe/felt/things/rest.js."""
import numpy as np
import parts
import wool
from bell import carved, grain, spun
from booth import board
from kit import GLOSS
from parts import fur, only
from shape import TURN, lathe, layers, mix, moved, noise, placed, rgb, rotation, smooth, tube, vec

ASH, WALNUT, STRAW, RED, GOLD, CREAM = '#c39a62', '#7d5030', '#d8ab52', '#b8262f', '#e2a83c', '#ead9b4'
# The base of what gets its colour in the page.
PAINT = '#e0d6c4'


def make(fig):
    fig.most = 0
    wood(fig)
    tray(fig)
    disc(fig)
    ring(fig)
    large(fig)
    boards(fig)
    p = fig.joints['Cord']
    tone, relief = spun('#d9c49a', 40, 3, 1.0, 0.0035)
    fig.add('Rope', tube([p, p + vec(0, 0, 0.5), p + vec(0, 0, 1)], 0.0105, up=(0, 1, 0), round_ends=False), (5, 2), only('Cord'), tone, relief, density=0.7, fine=0.003, counts=[(5, 2), (4, 1), (3, 1)])


def painted(s, x, z, wide, ink=CREAM):
    """Where a board has a painted twig with leaves and berries. x goes across it and z along it."""
    leaf = np.abs(np.abs(x) - 0.3 * wide) < 0.2 * wide * np.clip(np.cos(z / (0.95 * wide) * np.pi), 0, 1) ** 0.6
    stem = np.abs(x - 0.06 * wide * np.sin(z / wide * 2)) < 0.05 * wide
    return leaf | stem


def runner(fig, name, line, r, bone, counts, sides, density=0.6):
    """A bent runner of wood with a strip of steel below it."""
    line = np.array(line, float)
    steel = lambda s: smooth(0.12, 0.06, np.abs(s.u - 0.5))
    fig.add(name, tube(line, r, flat=1.15, up=(0, 1, 0.01)), counts[0], None, lambda s: mix(grain(ASH, 2)(s), rgb('#7d858e'), steel(s)[..., None]), carved(2, 0.002), copies=[(placed(at), bone) for at in sides], density=density, counts=counts)


def wood(fig):
    p = fig.joints['Wood']
    mine = only('Wood')
    sides = [p + vec(x, 0, 0) for x in (-0.17, 0.17)]
    runner(fig, 'Runner', [[0, 0.02, -0.47], [0, 0.02, -0.1], [0, 0.022, 0.24], [0, 0.075, 0.4], [0, 0.18, 0.485], [0, 0.275, 0.45], [0, 0.285, 0.39]], 0.0185, 'Wood', [(7, 14), (5, 9), (3, 6)], sides)
    legs = [(placed(at + vec(0, 0, z)), 'Wood') for at in sides for z in (-0.33, 0.0, 0.27)]
    fig.add('Legs', lathe([[0.02, 0.016], [0.05, 0.021], [0.09, 0.015], [0.13, 0.024], [0.17, 0.015], [0.21, 0.021], [0.24, 0.018]]), (7, 6), None, grain(WALNUT), carved(1, 0.001), copies=legs, density=0.6, counts=[(7, 6), (4, 2), (3, 1)])
    bars = [(placed(p + vec(0, 0.232, z)), 'Wood') for z in (-0.33, 0.0, 0.27)]
    fig.add('Bars', tube([[-0.205, 0, 0], [0, 0, 0], [0.205, 0, 0]], 0.0175, up=(0, 1, 0)), (6, 3), None, grain(WALNUT, 0), None, copies=bars, density=0.6, counts=[(6, 3), (4, 1), (3, 1)])

    def slat(x, t, lift):
        w = 0.0355 * (1 - 0.35 * smooth(0.06, 0.0, np.minimum(t, 1 - t)))
        return np.stack([x * w, 0.246 + lift + 0.004 * np.cos(t * 9), mix(0.4, -0.46, t)], -1)

    def colours(s):
        x, z = s.p[..., 0], ((s.p[..., 2] + 0.03) / 0.071 % 1 - 0.5) * 0.071
        on = painted(s, x, z, 0.0355) & (np.abs(s.p[..., 2] + 0.03) < 0.36) & (s.u < 0.6)
        ends = np.abs(s.p[..., 2] + 0.03) > 0.385
        return np.where((on | ends)[..., None], rgb('#f0dfb2'), wool.hues(rgb(PAINT) * (1 + 0.06 * noise(s.p * [1, 1, 0.1], 0.008, 4))[..., None], s.p, 0.05))
    keep = lambda s: np.where(np.abs(colours(s)[..., 2] - rgb('#f0dfb2')[2]) < 1e-6, 0.0, 1.0)
    lay = [(placed(p + vec(-0.152 + i * 0.076, 0.002 * (i % 2), 0.0), rotation(y=0.006 * (i % 3 - 1))), 'Wood') for i in range(5)]
    fig.add('Slat', board(slat, 0.019, 0.05), (6, 5), None, colours, carved(2, 0.0012), dye=keep, slot='coat', copies=lay, density=1.1, counts=[(6, 4), (4, 1), (4, 1)])
    # A cord goes through the horns of the sledge.
    tone, relief = spun(RED, 9, 4, 1.0, 0.003)
    fig.add('Loop', tube([p + vec(-0.17, 0.27, 0.44), p + vec(-0.09, 0.19, 0.5), p + vec(0, 0.15, 0.5), p + vec(0.09, 0.19, 0.5), p + vec(0.17, 0.27, 0.44)], 0.011, up=(0, 0, 1)), (5, 10), mine, tone, relief, density=0.7, levels=(0, 1), counts=[(5, 10), (3, 5), (3, 3)])


def tray(fig):
    """A tin tray with a painted star. Its front goes up."""
    p = fig.joints['Tray']
    rise = lambda q, a, v: q + np.stack([0 * v, np.maximum(0, q[..., 2] - 0.25) * 0.55, 0 * v], -1) + p
    rows = [[0.004, 0.0, 0.0], [0.006, 0.15, 0.4], [0.03, 0.19, 0.47], [0.14, 0.235, 0.54], [0.158, 0.25, 0.555], [0.168, 0.247, 0.55], [0.16, 0.228, 0.53], [0.06, 0.18, 0.455], [0.036, 0.14, 0.38], [0.036, 0.0, 0.0]]
    base = lathe(rows, rise, squash=3.2)

    def look(s):
        x, z = s.p[..., 0] - p[0], s.p[..., 2] - p[2]
        d, t = np.hypot(x, z), np.arctan2(x, z)
        inside = s.v > 0.5
        flake = inside & (d < 0.13 * (0.35 + 0.65 * np.abs(np.cos(t * 4)) ** 2.5))
        dots = inside & (np.abs(np.hypot(x / 0.15, z / 0.36) - 0.92) < 0.05) & (np.abs((s.u * 36) % 1 - 0.5) < 0.3)
        rim = np.abs(s.v - 0.49) < 0.03
        return flake | dots | rim
    tin = lambda s: np.where(look(s)[..., None], rgb(CREAM), wool.hues(rgb(PAINT), s.p, 0.05))
    fig.add('Tin', base, (22, 9), only('Tray'), tin, lambda s: 0.0014 * noise(s.p, 0.05, 3) + 0.001 * look(s), dye=lambda s: np.where(look(s), 0.0, 1.0), slot='coat', flags=GLOSS, density=0.85, counts=[(22, 9), (14, 6), (10, 5)])
    for s in (1, -1):
        a = p + vec(0.243 * s, 0.165, 0)
        tone, relief = spun(RED, 8, 4, 1.0, 0.003)
        fig.add('Grip' + 'LR'[s < 0], tube([a + vec(0, -0.012, -0.11), a + vec(0.018 * s, 0.03, -0.06), a + vec(0.02 * s, 0.04, 0), a + vec(0.018 * s, 0.03, 0.06), a + vec(0, -0.012, 0.11)], 0.013, up=(1, 0, 0)), (6, 9), only('Tray'), tone, relief, density=0.7, levels=(0, 1), counts=[(6, 9), (4, 4), (3, 3)])


def disc(fig):
    p = fig.joints['Disc']
    rows = [[0.0, 0.0], [0.002, 0.2], [0.035, 0.31], [0.085, 0.352], [0.098, 0.36], [0.103, 0.352], [0.095, 0.338], [0.052, 0.295], [0.024, 0.2], [0.02, 0.0]]

    def look(s):
        x, z = s.p[..., 0] - p[0], s.p[..., 2] - p[2]
        d, t = np.hypot(x, z), np.arctan2(x, z)
        inside = s.v > 0.52
        side = np.abs((t / TURN * 6 + 0.5) % 1 - 0.5) * d * TURN / 6
        spine = (d < 0.24) & (side < 0.009)
        twig = (side < 0.055) & (np.minimum(np.abs(d - side - 0.1), np.abs(d - side - 0.165)) < 0.009)
        return inside & (spine | twig | (d < 0.022)) | (np.abs(s.v - 0.5) < 0.03)
    tin = lambda s: np.where(look(s)[..., None], rgb(CREAM), wool.hues(rgb(PAINT), s.p, 0.05))
    fig.add('Dish', moved(lathe(rows), placed(p)), (24, 9), only('Disc'), tin, lambda s: 0.0016 * noise(s.p, 0.05, 3) + 0.001 * look(s), dye=lambda s: np.where(look(s), 0.0, 1.0), slot='coat', flags=GLOSS, density=0.85, counts=[(24, 9), (15, 6), (10, 5)])
    for s in (1, -1):
        a = p + vec(0.335 * s, 0.1, 0.02)
        tone, relief = spun(RED, 7, 4, 1.0, 0.003)
        fig.add('Hold' + 'LR'[s < 0], tube([a + vec(0, -0.01, -0.1), a + vec(-0.01 * s, 0.03, -0.05), a + vec(-0.012 * s, 0.036, 0), a + vec(-0.01 * s, 0.03, 0.05), a + vec(0, -0.01, 0.1)], 0.013, up=(1, 0, 0)), (6, 9), only('Disc'), tone, relief, density=0.7, levels=(0, 1), counts=[(6, 9), (4, 4), (3, 3)])


def ring(fig):
    """A thick ring of knitting with stripes, as from a very large sock."""
    p = fig.joints['Tube']
    mine = only('Tube')
    line = [p + vec(np.sin(a) * 0.31, 0.128, np.cos(a) * 0.31) for a in np.linspace(-0.05, TURN + 0.05, 33)]
    band = lambda s: np.abs((s.v * 8) % 1 - 0.5) < 0.14
    cells = lambda s: (s.u * 36, s.v * 96)
    puffs = lambda t: 0.125 * (1 + 0.035 * np.cos(t * TURN * 16))
    colour = wool.yarn(lambda s: np.where(band(s)[..., None], rgb(CREAM), rgb(PAINT)), 0.08)
    fig.add('Sock', tube(line, puffs, flat=0.98, up=(0, 1, 0), round_ends=False), (11, 28), mine, colour, lambda s: wool.knit(*cells(s), 0.0085), dye=lambda s: np.where(band(s), 0.0, 1.0), slot='coat', density=0.75, fibres=fur(9000, 0.02, 0.0009, 0.85), counts=[(11, 28), (8, 16), (5, 11)])
    fig.add('Floor', moved(lathe([[0.05, 0.27], [0.065, 0.16], [0.06, 0.0]]), placed(p)), (16, 2), mine, wool.yarn(rgb('#54433a'), 0.1), lambda s: wool.knit(s.u * 70, s.v * 22, 0.006), density=0.5, counts=[(16, 2), (10, 1), (8, 1)])
    for s in (1, -1):
        a = p + vec(0.36 * s, 0.235, 0.02)
        tone, relief = spun(GOLD, 7, 4, 1.0, 0.003)
        fig.add('Handle' + 'LR'[s < 0], tube([a + vec(0.01 * s, -0.012, -0.1), a + vec(0, 0.032, -0.05), a + vec(0, 0.04, 0), a + vec(0, 0.032, 0.05), a + vec(0.01 * s, -0.012, 0.1)], 0.014, up=(1, 0, 0)), (6, 9), mine, tone, relief, density=0.7, levels=(0, 1), counts=[(6, 9), (4, 4), (3, 3)])


def deck(fig, name, root, bone, k, count, first, seed=0):
    """Boards across the runners. `k` is the size of the model."""
    def plank(x, t, lift):
        return np.stack([x * 0.068, 0.198 + lift, mix(-0.395, 0.395, t)], -1) * k
    shift = lambda i: ((np.sin((i + seed) * 78.233) * 43758.5) % 1) - 0.5
    lay = [(placed(root + k * vec(0.016 * shift(i), 0.004 * shift(i + 9), first - i * 0.16), rotation(y=np.pi / 2 + 0.03 * shift(i + 5))), bone) for i in range(count)]
    fig.add(name, board(plank, 0.034 * k, 0.09), (5, 3), None, grain('#b5824c', 2), carved(2, 0.003 * k), copies=lay, density=0.9 / k * 0.8, counts=[(5, 1), (4, 1), (4, 1)])


def large(fig):
    p = fig.joints['Large']
    mine = only('Large')
    sides = [p + vec(x, 0, 0) for x in (-0.32, 0.32)]
    runner(fig, 'LongRunner', [[0, 0.03, -0.76], [0, 0.03, -0.1], [0, 0.03, 0.5], [0, 0.1, 0.74], [0, 0.27, 0.86], [0, 0.42, 0.8], [0, 0.435, 0.7], [0, 0.37, 0.675]], 0.033, 'Large', [(8, 18), (6, 11), (4, 7)], sides)
    legs = [(placed(at + vec(0, 0, z)), 'Large') for at in sides for z in (-0.6, -0.15, 0.32)]
    fig.add('Stands', lathe([[0.03, 0.036], [0.08, 0.04], [0.11, 0.028], [0.14, 0.042], [0.19, 0.038]]), (8, 4), None, grain(WALNUT), carved(1, 0.002), copies=legs, density=0.6, counts=[(8, 4), (5, 2), (4, 1)])
    deck(fig, 'Deck', p, 'Large', 1.0, 9, 0.6)
    fig.add('Cross', tube([p + vec(-0.35, 0.4, 0.8), p + vec(0, 0.41, 0.8), p + vec(0.35, 0.4, 0.8)], 0.026, up=(0, 1, 0)), (7, 4), mine, lambda s: np.where((np.abs((s.v * 9) % 1 - 0.5) < 0.22)[..., None], rgb(CREAM), rgb(RED)), None, flags=GLOSS, density=0.6, counts=[(7, 4), (5, 2), (4, 1)])

    # A bale of straw, tied with two red bands. Its points have equal distances, because the straws grow from them.
    c = p + vec(0, 0.405, -0.22)
    soft = lambda q, n: np.sign(q) * np.abs(q) ** n
    turns = np.linspace(0, TURN, 2001)
    lengths = np.r_[0, np.cumsum(np.hypot(np.diff(soft(np.cos(turns), 0.24)) * 0.185, np.diff(soft(np.sin(turns), 0.24)) * 0.29))]
    leans = np.linspace(-np.pi / 2, np.pi / 2, 2001)
    ways = np.r_[0, np.cumsum(np.hypot(np.diff(soft(np.sin(leans), 0.42)) * 0.37, np.diff(np.abs(np.cos(leans)) ** 0.2) * 0.24))]

    def bale(u, v):
        a, e = np.interp(np.asarray(u, float) * lengths[-1], lengths, turns), np.interp(np.asarray(v, float) * ways[-1], ways, leans)
        x = soft(np.sin(e), 0.42)
        r = np.abs(np.cos(e)) ** 0.2
        tie = 1 - 0.055 * (np.exp(-((np.abs(x) - 0.5) / 0.09) ** 2))
        return c + np.stack([x * 0.37, soft(np.cos(a), 0.24) * r * 0.185 * tie, soft(np.sin(a), 0.24) * r * 0.29 * tie], -1)

    def straws(s):
        q = s.p * [0.09, 1, 1]
        return 0.012 * layers(q, 0.013, 5, 2) + 0.008 * noise(s.p, 0.06, 4)
    tone = lambda s: wool.hues(rgb(STRAW), s.p * [0.1, 1, 1], 0.34, size=0.012) * mix(0.62, 1.12, smooth(-0.012, 0.014, s.high))[..., None]
    fig.add('Bale', bale, (20, 11), mine, tone, straws, density=0.95, open_cage=1.5, fibres=fur(5000, 0.075, 0.0024, 0.5, lambda q: np.broadcast_to(vec(1, 0, 0), q.shape), 0.25, 0.35), counts=[(20, 11), (13, 8), (8, 5)])
    for i, x in enumerate((-0.19, 0.19)):
        ring_ = [c + vec(x, b, a) for b, a in ((0.186, 0), (0.183, 0.2), (0.14, 0.287), (0, 0.293), (-0.14, 0.287), (-0.183, 0.2), (-0.186, 0), (-0.183, -0.2), (-0.14, -0.287), (0, -0.293), (0.14, -0.287), (0.183, -0.2), (0.186, 0))]
        fig.add(f'Band{i}', tube(ring_, 0.026, flat=0.4, up=(0.01, 1, 0), round_ends=False), (5, 24), mine, wool.yarn(rgb(RED), 0.08), lambda s: wool.rib(s.u * 10, s.v * 130, 2, 1, 0.004), density=0.7, counts=[(5, 24), (4, 12), (3, 12)])
    # A knitted blanket on it is the seat of the bear.
    rows = ['.........', '....o....', '...ooo...', '..oo.oo..', '...ooo...', '....o....', '.........', 'o.o.o.o.o']

    def blanket(x, t, lift):
        z = mix(0.34, -0.34, t)
        over = np.maximum(0, np.abs(z) - 0.27)
        return c + np.stack([x * 0.155, 0.186 - 1.5 * over + lift, np.sign(z) * np.minimum(np.abs(z), 0.27 + 0.3 * over) + 0 * x], -1)
    cells = lambda s: (np.where(s.u < 0.6, s.u / 0.6, (1 - s.u) / 0.4) * 36, s.v * 72)
    fig.add('Blanket', parts.slab(blanket, 0.022, 0.05, 0.6), (8, 10), mine, wool.yarn(lambda s: np.where(wool.chart(rows, *cells(s))[..., None] > 0, rgb(CREAM), rgb('#2f6f78')), 0.08), lambda s: wool.knit(*cells(s), 0.007), density=0.95, open_cage=1.4, counts=[(8, 10), (6, 6), (5, 4)])


def boards(fig):
    """The place for the children behind the bale. It begins where the large sledge ends."""
    p, k = fig.joints['Boards'], 0.5
    long = 2.35
    line = [[0, 0.03 * k, 0.03], [0, 0.03 * k, -long * k / 2], [0, 0.03 * k, -(long - 0.05) * k], [0, 0.06 * k, -(long + 0.03) * k]]
    runner(fig, 'BackRunner', line, 0.033 * k, 'Boards', [(8, 4), (6, 2), (4, 1)], [p + vec(x * k, 0, 0) for x in (-0.32, 0.32)], 0.9)
    legs = [(placed(p + k * vec(x, 0, -z)), 'Boards') for x in (-0.32, 0.32) for z in (0.3, 0.8, 1.3, 1.8, 2.25)]
    fig.add('BackStands', moved(lathe([[0.03, 0.036], [0.08, 0.04], [0.11, 0.028], [0.14, 0.042], [0.19, 0.038]]), np.diag([k, k, k, 1.0])), (7, 4), None, grain(WALNUT), None, copies=legs, density=0.9, counts=[(7, 3), (4, 1), (3, 1)])
    deck(fig, 'BackDeck', p, 'Boards', k, 14, -0.09, 20)
