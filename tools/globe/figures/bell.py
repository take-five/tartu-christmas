"""The bells of the town: a cast bell on its wooden yoke, its clapper, a metre of twisted rope, the tassel, a knitted bow, and one half of the frame for the great bell in half its size.
The page puts the frame together from two halves and moves the rest, see src/globe/felt/things/bells.js. The places are in src/globe/felt/things/rest.js."""
import numpy as np
import parts
import wool
from gifts import crust, snow
from kit import GLOSS, GLOW, METAL
from parts import HALF, along, fur, only
from shape import TURN, ball, lathe, layers, mix, moved, noise, placed, rgb, rotation, smooth, tube, unit, vec

K = 0.5
SMALL = np.diag([K, K, K, 1.0])
# The sizes of the frame in metres of the town, as in src/globe/festive/bellFrame.js: half its width, the height of the beam, and how far the legs stand apart.
WIDE, HIGH, APART = 2.35, 4.75, 1.15
OAK, PINE, IRON, GOLD, RED, CREAM = '#8a5a34', '#93663a', '#3d4048', '#eeb23e', '#b8262f', '#d9c9a8'
THREAD = '#c8323a'


def make(fig):
    fig.most = 0
    bell(fig)
    clapper(fig)
    strand(fig)
    tassel(fig)
    bow(fig)
    frame(fig)


def grain(base, way=1):
    """Wood with lines along the axis `way`."""
    def f(s):
        q = s.p * np.where(np.arange(3) == way, 0.12, 1.0)
        rings = np.sin(noise(q, 0.05, 3) * 22)
        return wool.hues(rgb(base) * (0.9 + 0.13 * rings + 0.16 * noise(q, 0.014, 8))[..., None], s.p, 0.08)
    return f


def carved(way=1, high=0.004):
    def f(s):
        q = s.p * np.where(np.arange(3) == way, 0.15, 1.0)
        return high * noise(s.p, 0.06, 5) + 0.45 * high * noise(q, 0.012, 9)
    return f


iron = lambda s: wool.hues(rgb(IRON), s.p, 0.2, size=0.03)
brass = lambda s: wool.hues(rgb(GOLD), s.p, 0.07)
hammered = lambda s: 0.0016 * noise(s.p, 0.03, 4)


def bell(fig):
    """The form is that of a real bell with a wide lip. Bands, stars and small firs are cast on it."""
    at = placed(fig.joints['Bell'])
    p = fig.joints['Bell']
    mine = only('Bell')
    rows = [[-0.13, 0.0], [-0.13, 0.12], [-0.15, 0.235], [-0.2, 0.3], [-0.29, 0.335], [-0.5, 0.36], [-0.7, 0.395], [-0.88, 0.46], [-1.0, 0.54], [-1.08, 0.61], [-1.13, 0.65], [-1.165, 0.662], [-1.185, 0.645], [-1.175, 0.605], [-1.08, 0.54], [-0.95, 0.455], [-0.7, 0.35], [-0.35, 0.29], [-0.24, 0.2], [-0.22, 0.0]]
    # The place along the profile where the outside ends.
    OUT = 0.555

    def pattern(s):
        """Heights of what is cast on the outside, from 0 to 1."""
        h, a = s.p[..., 1] - p[1], s.u - 0.5
        ring = lambda m, w: np.sqrt(np.clip(1 - ((h - m) / w) ** 2, 0, 1))
        bands = sum(ring(m, w) for m, w in ((-0.31, 0.011), (-0.35, 0.016), (-0.545, 0.011), (-0.885, 0.013), (-0.93, 0.022), (-1.075, 0.012)))
        # Eight-pointed stars between the two upper bands.
        x = (((a * 10) % 1) - 0.5) * 0.225
        d, t = np.hypot(x, h + 0.448), np.arctan2(x, h + 0.448)
        star = smooth(0.004, -0.006, d - 0.07 * (0.45 + 0.55 * np.abs(np.cos(t * 4)) ** 1.5))
        # A row of firs stands on the lower band.
        x = (((a * 14 + 0.5) % 1) - 0.5) * 0.19
        k = (h + 0.86) / 0.25
        tier = (k * 3) % 1
        fir = (k > 0) & (k < 1) & (np.abs(x) < 0.078 * (1.02 - k) * (1.2 - 0.55 * tier))
        beads = np.sqrt(np.clip(1 - ((((((a * 60) % 1) - 0.5) * 0.06) ** 2 + (h + 1.022) ** 2) / 0.018 ** 2), 0, 1))
        return np.clip(bands + 0.8 * star + 0.75 * fir + beads, 0, 1.2) * smooth(OUT + 0.01, OUT - 0.01, s.v)

    def tone(s):
        up = pattern(s)
        old = 0.5 + 0.5 * layers(s.p, 0.16, 6, 4)
        base = mix(rgb('#b9742a'), rgb('#d0903a'), np.clip(old, 0, 1)[..., None])
        base = mix(base, rgb('#7d6238'), (0.5 * smooth(0.35, 0.0, up) * smooth(0.45, 0.85, old))[..., None])
        base = mix(base, rgb('#ffd46a'), (0.9 * np.clip(up, 0, 1))[..., None])
        return mix(base, rgb('#4a2a16'), (0.85 * smooth(0.6, 0.72, s.v))[..., None])
    fig.add('Shell', moved(lathe(rows), at), (34, 22), mine, tone, lambda s: 0.014 * pattern(s) + 0.002 * noise(s.p, 0.05, 4), flags=METAL, density=0.85, fine=0.0035, counts=[(34, 22), (20, 13), (12, 8)])

    # The yoke is one thick piece of oak that is higher in its middle, with straps of iron.
    top = lambda x: 0.1 + 0.13 * smooth(0.55, 0.08, np.abs(x)) - 0.015 * np.cos(x * 11)
    yoke = lambda x, t, lift: np.stack([x * 0.85, mix(-0.1, top(x * 0.85), t), lift - 0.115], -1) + p
    fig.add('Yoke', parts.slab(yoke, 0.23, 0.04, 0.5), (18, 5), mine, grain(OAK, 0), carved(0), density=0.7, open_cage=1.2, counts=[(18, 5), (12, 3), (8, 2)])
    for i, x in enumerate((-0.62, -0.2, 0.2, 0.62)):
        t = float(top(x)) + 0.012
        ring = [p + vec(x, a, b) for a, b in ((-0.112, 0.0), (-0.112, 0.12), (0.0, 0.13), (t, 0.12), (t, 0.0), (t, -0.12), (0.0, -0.13), (-0.112, -0.12), (-0.112, 0.0))]
        fig.add(f'Strap{i}', tube(ring, 0.034, flat=0.35, up=(0.01, 0, 1), round_ends=False), (5, 14), mine, iron, hammered, flags=METAL, density=0.5, counts=[(5, 14), (4, 8), (3, 8)])
    bolts = [(placed(p + vec(x, y, s * 0.142), rotation(x=s * HALF)), 'Bell') for x in (-0.62, -0.2, 0.2, 0.62) for y in (-0.05, 0.05) for s in (1, -1)]
    fig.add('Bolt', lathe([[-0.012, 0.0215], [0.004, 0.0215], [0.015, 0.012], [0.017, 0]]), (7, 3), None, brass, copies=bolts, flags=METAL, density=0.5, levels=(0,), counts=[(7, 3), (5, 2), (4, 1)])
    # Two loops hold the bell on the yoke.
    for i, a in enumerate((0.3, 0.3 + HALF)):
        way = vec(np.cos(a), 0, np.sin(a))
        fig.add(f'Crown{i}', tube([p + way * 0.15 + [0, -0.16, 0], p + way * 0.17 + [0, -0.1, 0], p + way * 0.08 + [0, -0.05, 0], p - way * 0.08 + [0, -0.05, 0], p - way * 0.17 + [0, -0.1, 0], p - way * 0.15 + [0, -0.16, 0]], 0.034, up=(0.3, 0.2, 1)), (7, 10), mine, brass, flags=METAL, density=0.4, levels=(0, 1), counts=[(7, 10), (4, 6), (3, 4)])


def clapper(fig):
    p = fig.joints['Clapper']
    mine = only('Clapper')
    fig.add('Rod', tube([p, p - vec(0, 0.5, 0), p - vec(0, 0.95, 0)], [[0, 0.024], [0.6, 0.028], [1, 0.045]]), (7, 5), mine, iron, hammered, flags=METAL, density=0.5, counts=[(7, 5), (5, 2), (4, 1)])
    fig.add('Ball', moved(lathe([[-0.17, 0.0], [-0.16, 0.05], [-0.12, 0.1], [-0.04, 0.125], [0.04, 0.118], [0.1, 0.075], [0.14, 0.045]]), placed(p - vec(0, 1.04, 0))), (12, 8), mine, iron, hammered, flags=METAL, density=0.7, counts=[(12, 8), (8, 5), (6, 3)])
    fig.add('Ribbon', tube([p + vec(np.sin(a) * 0.052, -0.9, np.cos(a) * 0.052) for a in np.linspace(0, TURN, 13)], 0.022, up=(0, 1, 0), round_ends=False), (6, 12), mine, wool.yarn(rgb(RED), 0.08), lambda s: wool.knit(s.v * 24, s.u * 9, 0.005), density=0.8, counts=[(6, 12), (4, 8), (3, 5)])


def spun(colour, turns, plies=9, long=1.0, high=0.007):
    """Yarn of single threads that wind around it."""
    def relief(s):
        k = ((s.u * plies + s.v * long * turns) % 1 - 0.5) * 2
        return high * np.sqrt(np.clip(1 - k ** 2, 0, 1)) + 0.2 * high * np.sin((s.v * long * 90 + s.u * plies * 2) * TURN)

    def tone(s):
        return wool.hues(rgb(colour), s.p, 0.1) * mix(0.42, 1.12, np.clip(s.high / high, 0, 1))[..., None]
    return tone, relief


def strand(fig):
    """One metre of the rope. It has whole turns, so the metres fit together."""
    p = fig.joints['Strand']
    t = np.linspace(0, 1, 90)
    for k, colour in enumerate((THREAD, CREAM)):
        a = t * 2 * TURN + k * np.pi
        line = p + np.stack([np.cos(a) * 0.036, -t, np.sin(a) * 0.036], -1)
        tone, relief = spun(colour, 26)
        fig.add('Ply' + 'AB'[k], tube(line, 0.0455, round_ends=False), (8, 26), only('Strand'), tone, relief, density=1.0, fibres=fur(3500, 0.03, 0.0012, 0.75), counts=[(8, 26), (5, 13), (4, 8)])


def tassel(fig):
    p = fig.joints['Tassel']
    mine = only('Tassel')
    pattern = lambda s: np.where((np.abs(s.p[..., 1] - p[1] - 0.09 * (np.abs(((s.u * 9) % 1) - 0.5) - 0.25)) < 0.02)[..., None], rgb('#f0dcae'), rgb(RED))
    fig.add('Bead', moved(lathe([[0.15, 0.0], [0.15, 0.05], [0.12, 0.085], [0.07, 0.135], [0.0, 0.155], [-0.07, 0.135], [-0.11, 0.09], [-0.12, 0.0]]), placed(p)), (16, 9), mine, lambda s: wool.hues(pattern(s), s.p, 0.06), None, flags=GLOSS, density=0.9, counts=[(16, 9), (10, 6), (7, 4)])
    for i, y in enumerate((-0.125, -0.16)):
        ring = [p + vec(np.sin(a) * 0.108, y, np.cos(a) * 0.108) for a in np.linspace(0, TURN, 17)]
        tone, relief = spun(GOLD, 22, 6, 1.0, 0.004)
        fig.add(f'Wound{i}', tube(ring, 0.026, up=(0, 1, 0), round_ends=False), (6, 16), mine, tone, relief, density=0.8, levels=(0, 1), counts=[(6, 16), (4, 10), (3, 6)])
    count = 26
    wave = lambda s: s.u * count + 0.25 * np.sin(s.v * 5)

    def threads(s):
        k = (wave(s) % 1 - 0.5) * 2
        return 0.016 * np.sqrt(np.clip(1 - k ** 2, 0, 1)) + 0.0025 * np.sin((s.v * 26 + s.u * count * 2) * TURN)

    def tone(s):
        one = np.floor(wave(s) % count).astype(int) % 3 == 0
        return wool.hues(np.where(one[..., None], rgb(CREAM), rgb(THREAD)), s.p, 0.1) * mix(0.35, 1.12, np.clip(s.high / 0.016, 0, 1))[..., None]
    skirt = lathe([[-0.14, 0.09], [-0.2, 0.118], [-0.3, 0.135], [-0.42, 0.152], [-0.52, 0.168], [-0.53, 0.15], [-0.5, 0.0]], lambda q, a, v: q + np.stack([0 * v, 0.02 * np.sin(a * 5) * smooth(0.5, 0.8, v), 0 * v], -1))
    fig.add('Skirt', moved(skirt, placed(p)), (20, 9), mine, tone, threads, density=1.0, fibres=fur(9000, 0.07, 0.0022, 0.8, lambda q: np.broadcast_to(vec(0, -1, 0), q.shape), 0.3, 0.2), counts=[(20, 9), (12, 5), (7, 3)])


def bow(fig):
    """A knitted bow of about one metre with long ends. The knot is at its bone, and it looks to +z."""
    p = fig.joints['Bow']
    mine = only('Bow')
    yarn = wool.yarn(rgb('#c02a34'), 0.09)
    knit = lambda s: wool.rib(s.u * s.around / 0.02, s.along / 0.018, 3, 1, 0.009)
    for s in (1, -1):
        loop = [p, p + vec(0.17 * s, 0.13, 0.05), p + vec(0.38 * s, 0.17, 0.03), p + vec(0.47 * s, 0.03, 0.02), p + vec(0.36 * s, -0.09, 0.05), p + vec(0.16 * s, -0.05, 0.07), p]
        fig.add('Loop' + 'LR'[s < 0], tube(loop, [[0, 0.05], [0.3, 0.12], [0.5, 0.135], [0.7, 0.12], [1, 0.05]], flat=0.22, up=(0, 0.4, 1)), (9, 16), mine, yarn, knit, density=0.8, open_cage=1.3, counts=[(9, 16), (6, 9), (4, 6)])
        end = [p, p + vec(0.09 * s, -0.17, 0.05), p + vec(0.15 * s, -0.4, 0.02), p + vec(0.25 * s, -0.6, 0.05), p + vec(0.26 * s, -0.74, 0.03)]
        fig.add('End' + 'LR'[s < 0], tube(end, [[0, 0.045], [0.4, 0.085], [1, 0.105]], flat=0.24, up=(0, 0, 1)), (8, 9), mine, yarn, knit, density=0.8, open_cage=1.3, counts=[(8, 9), (5, 5), (4, 3)])
        for k in range(5):
            foot = end[-1] + vec((k - 2) * 0.04, 0.01, 0)
            fig.lock(np.stack([foot, foot - vec(0, 0.05, 0), foot - vec(-0.006 * k, 0.1, 0)]), np.tile(vec(0, 0, 1), (3, 1)), 0.05, rgb(CREAM), mine)
    fig.add('Knot', ball(p + vec(0, 0.0, 0.06), (0.085, 0.095, 0.07)), (10, 7), mine, yarn, knit, density=0.8, counts=[(10, 7), (6, 4), (5, 3)])


def frame(fig):
    """The half of the frame on the side of +x. The other half is the same one, turned by half a circle."""
    root = fig.joints['Side']
    mine = only('Side')
    q = lambda *at: root + K * vec(*at)

    def log(name, a, b, r, counts, density=0.62):
        """A log that lies along y in its own space, so that the lines of the wood go along it."""
        a, b, r = q(*a), q(*b), r * K
        long = np.linalg.norm(b - a)
        shape = lathe([[-0.003, 0.0], [0.0, r * 0.86], [0.012, r], [long * 0.5, r * 0.96], [long - 0.012, r], [long, r * 0.86], [long + 0.003, 0.0]])
        fig.add(name, shape, counts[0], None, grain(PINE), carved(1, 0.005), copies=[(along(a, b - a), 'Side')], counts=counts, density=density)

    # The beam is hewn with an axe and has bands of paint near its end.
    r = 0.17
    ends = lathe([[0, r], [0.5, r * 0.98], [1.4, r * 1.03], [2.1, r], [2.62, r], [2.68, r * 0.72], [2.75, r * 0.72], [2.82, r * 1.05], [2.95, r * 1.02], [2.99, r * 0.7], [3.0, 0.0]], squash=5.0)

    def painted(s):
        k = s.p[..., 1] / K
        zig = np.abs(((s.u * 8) % 1) * 2 - 1) * 0.11
        band = (k > 2.28) & (k < 2.6)
        base = np.where(band[..., None], np.where((np.abs(k - 2.385 - zig) < 0.034)[..., None], rgb('#f0dcae'), rgb(RED)), grain(PINE)(s))
        base = np.where(((np.abs(k - 2.28) < 0.02) | (np.abs(k - 2.6) < 0.02))[..., None], rgb(GOLD), base)
        return np.where((k > 2.8)[..., None], rgb(RED) * 0.95, base)
    fig.add('Beam', moved(ends, SMALL), (12, 12), None, painted, carved(1, 0.006), copies=[(along(q(-0.02, HIGH, 0), vec(1, 0, 0)), 'Side')], density=0.8, counts=[(12, 12), (8, 9), (6, 5)])

    # The two legs lean to each other. Somebody has knitted warm stockings for them.
    for i, d in enumerate((1, -1)):
        a, b = vec(WIDE, -0.2, d * APART), vec(WIDE, HIGH + 0.02, d * 0.1)
        log(f'Leg{i}', a, b, 0.125, [(11, 9), (8, 6), (5, 3)])
        stocking(fig, f'Stocking{i}', q(*mix(a, b, 0.195)), q(*mix(a, b, 0.35)), 0.147 * K, i)
        log(f'Brace{i}', (WIDE - 0.02, HIGH - 1.5, d * 0.45), (WIDE - 1.12, HIGH - 0.06, d * 0.05), 0.075, [(8, 5), (6, 3), (4, 1)])
    log('LowBar', (WIDE, 1.72, -0.92), (WIDE, 1.72, 0.92), 0.08, [(9, 6), (6, 3), (4, 2)])
    log('HighBar', (WIDE, 2.98, -0.62), (WIDE, 2.98, 0.62), 0.07, [(8, 5), (6, 3), (4, 1)])
    # Ropes hold the bars on the legs.
    ties = [(placed(q(WIDE, y, z)), 'Side') for y, z in ((1.72, 0.745), (1.72, -0.745), (2.98, 0.478), (2.98, -0.478))]
    tone, relief = spun('#a07f4c', 14, 5, 1.0, 0.004)
    for i in range(2):
        lean = 1 if i else -1
        ring = [vec(np.sin(a) * 0.142, (i - 0.5) * 0.09 + 0.07 * np.cos(a) * lean, np.cos(a) * 0.142) * K for a in np.linspace(0, TURN, 17)]
        fig.add(f'Tie{i}', tube(ring, 0.034 * K, up=(0, 1, 0), round_ends=False), (6, 14), None, tone, relief, copies=ties, density=0.9, levels=(0, 1), counts=[(6, 14), (4, 8), (3, 6)])

    # The arm for the rope, with a wheel over which it runs.
    log('Arm', (1.62, HIGH - 0.1, -0.05), (1.62, HIGH - 0.24, 0.74), 0.075, [(8, 5), (6, 3), (4, 1)])
    wheel = lathe([[-0.05, 0.0], [-0.05, 0.13], [-0.035, 0.15], [0.0, 0.115], [0.035, 0.15], [0.05, 0.13], [0.05, 0.0]])
    fig.add('Wheel', moved(wheel, SMALL), (14, 6), None, brass, None, copies=[(placed(q(1.62, HIGH - 0.44, 0.5), rotation(z=HALF)), 'Side')], flags=METAL, density=0.6, counts=[(14, 6), (9, 5), (6, 3)])
    fork = tube([[-0.07, -0.03, 0], [-0.08, 0.12, 0], [0, 0.2, 0], [0.08, 0.12, 0], [0.07, -0.03, 0]], 0.022)
    fig.add('Fork', moved(fork, SMALL), (5, 8), None, iron, None, copies=[(placed(q(1.62, HIGH - 0.44, 0.5)), 'Side')], flags=METAL, density=0.5, levels=(0, 1), counts=[(5, 8), (4, 5), (3, 3)])

    crates(fig, q)
    lanterns(fig, q)
    star(fig, q)

    # Thick snow along the beam, over the garland of fir that the page adds.
    line = np.stack([np.linspace(-0.12, 2.9, 15), HIGH + 0.36 + 0.02 * np.sin(np.arange(15) * 1.9), 0.02 * np.cos(np.arange(15) * 1.3)], -1)
    heap = tube([q(*at) for at in line], lambda t: K * (0.25 + 0.045 * np.sin(t * 31 + 1) + 0.03 * np.sin(t * 13)), flat=0.55, up=(0, 1, 0))
    fig.add('BeamSnow', heap, (10, 18), mine, snow, lambda s: 1.5 * crust(s), density=0.45, open_cage=1.5, counts=[(10, 18), (7, 11), (5, 6)])


def stocking(fig, name, a, b, r, seed):
    rows = ['..............', '...o......o...', '..ooo....ooo..', '.oo.oo..oo.oo.', '..ooo....ooo..', '...o......o...', '..............', 'o.o.o.o.o.o.o.', '.o.o.o.o.o.o.o']
    long, count = np.linalg.norm(b - a), 42

    def saggy(p, t, v):
        k = 1 + 0.035 * np.sin(v * 38 + np.sin(t + seed) * 1.2)
        return p * np.stack([k, 0 * k + 1, k], -1)
    shape = lathe([[-0.004, r * 0.86], [0.0, r * 1.12], [long * 0.09, r * 1.2], [long * 0.13, r * 1.06], [long * 0.5, r * 1.1], [long * 0.87, r * 1.05], [long * 0.91, r * 1.2], [long, r * 1.12], [long + 0.004, r * 0.86]], saggy)
    edge = lambda s: np.maximum(smooth(0.15, 0.13, s.v), smooth(0.85, 0.87, s.v))
    cells = lambda s: (s.u * count, s.along / 0.0125)
    colour = lambda s: np.where((edge(s) > 0.5)[..., None], rgb('#2f6a58'), np.where(wool.chart(rows, *cells(s))[..., None] > 0, rgb('#ead9b4'), rgb('#33697e' if seed else RED)))
    relief = lambda s: mix(wool.knit(*cells(s), 0.0062), wool.rib(*cells(s), 2, 1, 0.0075), edge(s))
    fig.add(name, shape, (13, 9), None, wool.yarn(colour, 0.08), relief, copies=[(along(a, b - a), 'Side')], density=1.15, fibres=fur(5000, 0.02, 0.0009, 0.85), counts=[(13, 9), (9, 6), (6, 3)])


def crates(fig, q):
    """Two wooden boxes full of snow hold the legs. The snow is a little darker, because the lanterns hang right above it."""
    dim = lambda s: snow(s) * 0.72
    row = lambda s: (s.p[..., 1] / K + 0.02) / 0.165

    def tone(s):
        own = 0.8 + 0.36 * ((np.sin(np.floor(row(s)) * 12.9898 + 4) * 43758.5) % 1)
        return grain('#a87443', 0)(s) * own[..., None]

    def gaps(s):
        return -0.009 * smooth(0.86, 0.96, np.abs((row(s) % 1) - 0.5) * 2) + 0.0022 * noise(s.p * [0.15, 1, 1], 0.012, 5)
    wall = lambda x, t, lift: np.stack([x * 0.41, mix(-0.14, 0.48, t), 0.36 + lift], -1) * K
    spots = [vec(WIDE, 0, d * APART) for d in (1, -1)]
    fig.add('CrateWall', parts.slab(wall, 0.05, 0.04, 0.6), (5, 3), None, tone, gaps, copies=[(placed(q(*at), rotation(y=i * HALF)), 'Side') for at in spots for i in range(4)], density=0.75, open_cage=0.9, counts=[(5, 2), (4, 1), (4, 1)])
    post = lathe([[-0.14, 0.0], [-0.14, 0.055], [0.52, 0.055], [0.56, 0.035], [0.57, 0.0]], squash=6.0)
    corners = [(placed(q(*(at + vec(0.4 * a, 0, 0.4 * b)))), 'Side') for at in spots for a in (1, -1) for b in (1, -1)]
    fig.add('CratePost', moved(post, SMALL), (8, 5), None, grain('#7f5130'), carved(1, 0.003), copies=corners, density=0.6, counts=[(8, 4), (4, 2), (4, 1)])
    fig.add('CrateSnow', moved(ball((0, 0.44, 0), (0.42, 0.16, 0.42)), SMALL), (12, 6), None, dim, lambda s: 1.6 * crust(s), copies=[(placed(q(*at)), 'Side') for at in spots], density=0.5, counts=[(12, 6), (8, 4), (6, 3)])
    # Snow of the ground lies against the boxes.
    drift = lathe([[0.2, 0.3], [0.16, 0.5], [0.06, 0.66], [-0.03, 0.8], [-0.2, 0.86]], lambda p, a, v: p * np.stack([1 + 0.06 * np.sin(a * 3 + 1), 1 + 0.35 * np.sin(a * 2 + 0.6), 1 + 0.06 * np.cos(a * 2)], -1), squash=3.2)
    fig.add('Drift', moved(drift, SMALL), (18, 5), None, dim, lambda s: 1.5 * crust(s), copies=[(placed(q(*at)), 'Side') for at in spots], density=0.35, counts=[(18, 5), (12, 3), (8, 2)])


def lanterns(fig, q):
    """A lantern of brass and paper hangs from each end of the lower bar."""
    spots = [placed(q(WIDE - 0.13, 1.6, d * 0.5)) for d in (1, -1)]
    mine = [(m, 'Side') for m in spots]
    hook = tube([[0.13, 0.12, 0], [0.05, 0.2, 0], [0.0, 0.13, 0], [0, 0.0, 0]], 0.016)
    fig.add('LampHook', moved(hook, SMALL), (5, 7), None, iron, None, copies=mine, flags=METAL, density=0.4, levels=(0, 1), counts=[(5, 7), (4, 4), (3, 3)])
    fig.add('LampCap', moved(lathe([[-0.13, 0.13], [-0.1, 0.155], [-0.08, 0.15], [-0.02, 0.06], [0.0, 0.05], [0.02, 0.03], [0.025, 0.0]]), SMALL), (12, 6), None, brass, hammered, copies=mine, flags=METAL, density=0.6, counts=[(12, 6), (8, 4), (6, 3)])

    def paper(s):
        k, h = ((s.u * 6) % 1) - 0.5, (s.p[..., 1] / K + 0.28) / 0.13
        star = np.hypot(k * 1.6, h) < 0.62 * (0.6 + 0.4 * np.cos(np.arctan2(k * 1.6, h) * 5))
        return mix(rgb('#ffb347'), rgb('#ffe7a0'), (star * 1.0)[..., None])
    fig.add('LampPaper', moved(lathe([[-0.42, 0.105], [-0.28, 0.128], [-0.125, 0.115]]), SMALL), (12, 3), None, paper, None, copies=mine, flags=GLOW, density=0.9, counts=[(12, 3), (8, 2), (6, 1)])
    fig.add('LampFoot', moved(lathe([[-0.47, 0.0], [-0.47, 0.09], [-0.44, 0.145], [-0.415, 0.135], [-0.41, 0.09]]), SMALL), (12, 4), None, brass, hammered, copies=mine, flags=METAL, density=0.5, counts=[(12, 4), (8, 3), (6, 2)])
    bars = [(m @ placed((0, 0, 0), rotation(y=(i + 0.5) * TURN / 6)), 'Side') for m in spots for i in range(6)]
    fig.add('LampBar', moved(tube([[0, -0.43, 0.115], [0, -0.28, 0.138], [0, -0.12, 0.125]], 0.011, up=(1, 0, 0)), SMALL), (4, 3), None, brass, None, copies=bars, flags=METAL, density=0.4, levels=(0,), counts=[(4, 3), (3, 1), (3, 1)])


def star(fig, q):
    """A puffy star of felt above the leg, with a seam along its edge."""
    r = 0.4 * K

    def puffed(u, v):
        a, e = np.asarray(u, float) * TURN, (np.asarray(v, float) - 0.5) * np.pi
        k = np.abs(((a / TURN * 5 + 0.5) % 1) - 0.5) * 2
        far = r * mix(1.0, 0.47, smooth(0, 1, k) * 0.5 + 0.5 * k)
        c = np.cos(e) ** 0.8
        return np.stack([np.sin(a) * far * c, np.cos(a) * far * c, np.sin(e) * r * 0.32], -1)
    seam = lambda s, w: np.exp(-((s.v - 0.5) / w) ** 2)
    gold = lambda s: wool.hues(rgb('#f2b43c'), s.p, 0.1) * (1 - 0.3 * seam(s, 0.02))[..., None]
    fig.add('Star', puffed, (30, 8), None, gold, lambda s: wool.felt(s.p, 0.004) - 0.006 * seam(s, 0.015), copies=[(placed(q(WIDE, HIGH + 0.8, 0), rotation(z=0.1)), 'Side')], density=0.8, fibres=fur(9000, 0.02, 0.001, 0.8), counts=[(30, 8), (20, 5), (10, 4)])
