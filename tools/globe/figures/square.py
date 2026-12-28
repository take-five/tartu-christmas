"""Things that stand on the square and in the park: a glass ball as high as a person that lies in the snow, a bench in half its size with a knitted blanket, and a mug and a teapot for hot drinks in three times and twice their size.
The places in the file are in src/globe/felt/things/rest.js. src/globe/felt/things/place.js puts copies of them into the town."""
import numpy as np
import parts
import wool
from bell import brass, carved, grain, hammered
from booth import board
from gifts import crust, snow
from kit import GLOSS, METAL
from parts import HALF, fur, only
from shape import TURN, ball, lathe, mix, moved, noise, placed, rgb, rotation, smooth, tube, vec

GLASS, CLOTH, CREAM, GOLD, RED = '#e0ae52', '#e0d6c4', '#efe0bd', '#e8b040', '#b8262f'
IRON = '#2c4a44'


def make(fig):
    fig.most = 0
    glass_ball(fig)
    bench(fig)
    mug(fig)
    teapot(fig)


def eight(x, y, r):
    """The star with eight points from Estonian mittens. x and y go from its middle."""
    a, b = np.abs(x) / r, np.abs(y) / r
    a, b = np.maximum(a, b), np.minimum(a, b)
    # One leaf is a slanted box between the axis and the diagonal.
    return (a - b < 0.5) & (b < 0.5) & (b > 0.04) & (a - b > 0.05)


def glass_ball(fig):
    p = fig.joints['Ball']
    mine = only('Ball')
    c = p + vec(0, 0.62, 0)
    m = placed(c, rotation(x=0.5, z=-0.35))
    back = np.linalg.inv(m)

    def local(s):
        q = s.p @ back[:3, :3].T + back[:3, 3]
        return q, np.arcsin(np.clip(q[..., 1] / np.maximum(1e-6, np.linalg.norm(q, axis=-1)), -1, 1)), np.arctan2(q[..., 0], q[..., 2]) / TURN

    def drawn(s):
        """What is painted on the glass: 1 for white frost, 2 for gold and 3 for the dark ground of the stars."""
        q, e, a = local(s)
        out = np.zeros(e.shape)
        band = np.abs(e) < 0.25
        out[band] = 3
        n = 10
        x = ((a * n) % 1 - 0.5) * TURN / n * np.cos(e)
        out[band & eight(x, e, 0.2)] = 1
        between = ((a * n + 0.5) % 1 - 0.5) * TURN / n * np.cos(e)
        out[band & (np.abs(between) + np.abs(e) < 0.055)] = 2
        for edge in (0.25, -0.25):
            out[np.abs(e - edge) < 0.022] = 2
        # Arches like lace above and below the band, and a small star in each one.
        for side in (1, -1):
            h = e * side - 0.3
            k = (a * 20) % 1 - 0.5
            arch = 0.17 * np.sqrt(np.clip(1 - (2 * k) ** 2, 0, 1))
            out[(np.abs(h - arch) < 0.012) & (h > -0.005)] = 1
            out[(np.abs(h - arch - 0.045) < 0.009) & (h > 0) & (np.abs((a * 200) % 1 - 0.5) < 0.3)] = 1
            out[np.hypot(k * TURN / 20 * np.cos(e), h - 0.065) < 0.022] = 2
        # Snow crystals fall over the upper half.
        for i, (at, high, r) in enumerate(((0.05, 0.75, 0.1), (0.3, 0.85, 0.08), (0.55, 0.72, 0.11), (0.8, 0.82, 0.085), (0.18, -0.78, 0.09), (0.43, -0.8, 0.1), (0.68, -0.75, 0.1), (0.93, -0.8, 0.09))):
            x = ((a - at + 0.5) % 1 - 0.5) * TURN * np.cos(e)
            y = e - high
            d, t = np.hypot(x, y), np.arctan2(x, y) / TURN * 6
            side = np.abs((t + 0.5) % 1 - 0.5) * d * TURN / 6
            out[(d < r) & ((side < 0.007) | (side < 0.04) & (np.abs(d - side - r * 0.55) < 0.008))] = 1
        return out

    def tone(s):
        k = drawn(s)
        base = wool.hues(rgb(GLASS), s.p * 0.3, 0.04)
        for n, colour in ((1, '#f4ead2'), (2, '#eab54a'), (3, GLASS)):
            base = np.where((k == n)[..., None], rgb(colour) * (0.62 if n == 3 else 1), base)
        return base
    raised = lambda s: 0.006 * np.isin(drawn(s), (1, 2)) + 0.0012 * noise(s.p, 0.2, 4)
    fig.add('Glass', moved(ball((0, 0, 0), 1.0), m), (34, 22), mine, tone, raised, dye=lambda s: np.where(np.isin(drawn(s), (1, 2)), 0.0, 1.0), slot='coat', flags=GLOSS, density=0.8, fine=0.0045, counts=[(34, 22), (22, 14), (14, 9)])
    # The cap has a wavy edge.
    skirt = lambda q, a, v: q + np.stack([0 * v, 0.02 * np.cos(a * 12) * smooth(0.2, 0.0, v), 0 * v], -1)
    fig.add('Cap', moved(lathe([[0.94, 0.27], [0.985, 0.255], [1.0, 0.225], [1.12, 0.212], [1.145, 0.2], [1.155, 0.13], [1.19, 0.075], [1.2, 0.0]], skirt), m), (24, 8), mine, brass, lambda s: 0.008 * np.abs(np.cos((s.u - 0.5) * TURN * 6)) * smooth(0.25, 0.4, s.v) * smooth(0.75, 0.6, s.v) + hammered(s), flags=METAL, density=0.6, counts=[(24, 8), (14, 5), (8, 3)])
    hoop = [[np.sin(a) * 0.13, 1.29 - np.cos(a) * 0.13, 0] for a in np.linspace(0, TURN, 17)]
    fig.add('Hoop', moved(tube(hoop, 0.026, up=(0, 0, 1), round_ends=False), m), (7, 16), mine, brass, None, flags=METAL, density=0.5, counts=[(7, 16), (5, 10), (3, 7)])
    # A ribbon goes through the hoop, with a bow.
    knot = (m @ vec(0, 1.2, 0.17, 1))[:3]
    yarn = wool.yarn(rgb('#c49a4a'), 0.08)
    knit = lambda s: wool.rib(s.u * s.around / 0.018, s.along / 0.016, 3, 1, 0.007)
    for s in (1, -1):
        loop = [knot, knot + vec(0.12 * s, 0.09, 0.03), knot + vec(0.28 * s, 0.1, 0.0), knot + vec(0.32 * s, 0.0, 0.01), knot + vec(0.22 * s, -0.06, 0.05), knot]
        fig.add('Loop' + 'LR'[s < 0], tube(loop, [[0, 0.035], [0.45, 0.09], [0.6, 0.085], [1, 0.035]], flat=0.25, up=(0, 0.5, 1)), (8, 13), mine, yarn, knit, density=0.7, open_cage=1.2, counts=[(8, 13), (5, 7), (4, 5)])
        end = [knot, knot + vec(0.1 * s, -0.13, 0.1), knot + vec(0.2 * s, -0.3, 0.17), knot + vec(0.25 * s, -0.46, 0.2)]
        fig.add('End' + 'LR'[s < 0], tube(end, [[0, 0.03], [0.4, 0.06], [1, 0.075]], flat=0.25, up=(0, 0.6, 1)), (7, 8), mine, yarn, knit, density=0.7, open_cage=1.2, counts=[(7, 8), (5, 4), (4, 3)])
    fig.add('Knot', ball(knot + vec(0, 0, 0.03), (0.06, 0.065, 0.05)), (9, 6), mine, yarn, knit, density=0.7, counts=[(9, 6), (6, 4), (4, 3)])

    # Snow has stayed on its top.
    def lying(u, v):
        a, v = np.asarray(u, float) * TURN, np.asarray(v, float)
        far = 0.5 + 0.13 * np.sin(a * 3 + 1) + 0.07 * np.sin(a * 7) + 0.04 * np.sin(a * 11 + 2)
        t = far * np.minimum(1, v / 0.9)
        thick = 0.985 + 0.085 * np.sqrt(np.clip(1 - (v / 0.9) ** 4, 0, 1)) - 0.02 * smooth(0.9, 1.0, v)
        return c + np.stack([np.sin(t) * np.sin(a) * thick, np.cos(t) * thick, np.sin(t) * np.cos(a) * thick - 0.0], -1)
    fig.add('Snow', lying, (24, 7), mine, snow, lambda s: 1.3 * crust(s), density=0.45, open_cage=1.5, counts=[(24, 7), (14, 4), (9, 3)])


def bench(fig):
    """Its seat and back are where those of src/city/bench.js are, because figures sit on them."""
    p, k = fig.joints['Bench'], 0.5
    mine = only('Bench')
    q = lambda *at: p + k * vec(*at)
    size = np.diag([k, k, k, 1.0])
    paint = lambda s: wool.hues(rgb(IRON), s.p, 0.14, size=0.03)
    ends = [(placed(q(x, 0, 0)), 'Bench') for x in (-0.78, 0.78)]
    own = dict(copies=ends, flags=METAL, density=0.8)
    # Cast iron that curls at the feet and at the arms.
    curls = {
        'Front': [[0, 0.03, 0.36], [0, 0.012, 0.31], [0, 0.03, 0.27], [0, 0.2, 0.2], [0, 0.42, 0.235], [0, 0.6, 0.27], [0, 0.69, 0.23], [0, 0.71, 0.1], [0, 0.68, -0.1], [0, 0.66, -0.27]],
        'Curl': [[0, 0.63, 0.26], [0, 0.585, 0.3], [0, 0.6, 0.345], [0, 0.65, 0.345], [0, 0.665, 0.3]],
        'Back': [[0, 0.03, -0.42], [0, 0.012, -0.37], [0, 0.04, -0.32], [0, 0.24, -0.23], [0, 0.44, -0.225], [0, 0.7, -0.305], [0, 0.93, -0.375], [0, 0.99, -0.42], [0, 0.97, -0.46]],
        'Under': [[0, 0.425, -0.235], [0, 0.4, -0.05], [0, 0.42, 0.24]],
    }
    for name, line in curls.items():
        fig.add('Iron' + name, moved(tube(line, 0.026 if name != 'Curl' else 0.019, flat=1.0, up=(1, 0, 0)), size), (7, 14), None, paint, hammered, counts=[(7, 3 if name == 'Under' else 16), (4, 2 if name == 'Under' else 8), (3, 1 if name == 'Under' else 5)], levels=(0, 1) if name == 'Curl' else (0, 1, 2), **own)
    heart = tube([[0, 0.2, 0.0], [0, 0.28, 0.07], [0, 0.33, 0.1], [0, 0.375, 0.06], [0, 0.33, 0.0], [0, 0.375, -0.06], [0, 0.33, -0.1], [0, 0.28, -0.07], [0, 0.2, 0.0]], 0.014, up=(1, 0, 0))
    fig.add('Heart', moved(heart, size), (5, 18), None, lambda s: wool.hues(rgb(GOLD), s.p, 0.08), None, levels=(0,), counts=[(5, 18), (4, 9), (3, 6)], **own)

    def plank(w):
        def at(x, t, lift):
            return np.stack([mix(-0.95, 0.95, t), 0.0 * x + lift, x * w], -1) * k
        return board(at, 0.036 * k, 0.12)
    tone = grain('#b0723e', 0)
    seat = [(placed(q(0, 0.443, -0.15 + i * 0.118), rotation(y=0.004 * (i % 3 - 1))), 'Bench') for i in range(4)]
    lean = lambda y: -0.235 - 0.215 * (y - 0.46)
    rest = [(placed(q(0, y, lean(y) + 0.02), rotation(x=HALF - 0.21)), 'Bench') for y in (0.61, 0.735)]
    fig.add('Plank', plank(0.052), (6, 3), None, tone, carved(0, 0.002), copies=seat + rest, density=1.15, counts=[(6, 2), (4, 1), (4, 1)])

    # The upper board of the back is carved: a wave with a heart in its middle.
    def crest(x, t, lift):
        high = 0.1 + 0.05 * np.exp(-(x / 0.25) ** 2) + 0.03 * np.abs(np.cos(x * 5 * np.pi)) ** 0.7 * (np.abs(x) > 0.22)
        y = mix(0.81, 0.81 + high, t)
        return np.stack([x * 0.95, y, lean(y) + lift], -1) * k + p

    def cut(s):
        x, y = (s.p[..., 0] - p[0]) / k, (s.p[..., 1] - p[1]) / k - 0.875
        h = (x / 0.05) ** 2 + (y / 0.05 - 0.75 * np.sqrt(np.abs(x) / 0.05)) ** 2 < 1
        dots = np.hypot((np.abs(x) - 0.2) % 0.19 - 0.095, y + 0.005) < 0.018
        return h, dots & (np.abs(x) > 0.2) & (np.abs(x) < 0.92)

    def crest_tone(s):
        h, dots = cut(s)
        return np.where(h[..., None], rgb(RED), np.where(dots[..., None], rgb(CREAM), tone(s)))
    fig.add('Crest', parts.slab(crest, 0.036 * k, 0.02, 0.5), (44, 2), mine, crest_tone, carved(0, 0.002), density=1.1, counts=[(44, 2), (24, 1), (12, 1)])

    # A knitted blanket hangs over the back and the seat, at one end.
    rows = ['...........', '.....o.....', '..o.ooo.o..', '...o.o.o...', '.oo.o.o.oo.', 'oooo...oooo', '.oo.o.o.oo.', '...o.o.o...', '..o.ooo.o..', '.....o.....', '...........', 'ooooooooooo', '...........']
    way = np.array([[0.62, -0.34], [0.8, -0.375], [0.955, -0.385], [0.955, -0.33], [0.8, -0.275], [0.6, -0.225], [0.5, -0.18], [0.487, -0.05], [0.487, 0.12], [0.475, 0.25], [0.4, 0.285], [0.27, 0.275]])
    far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=1))]

    def blanket(x, t, lift):
        s = t * far[-1]
        y, z = np.interp(s, far, way[:, 0]), np.interp(s, far, way[:, 1])
        dy, dz = np.gradient(way[:, 0], far), np.gradient(way[:, 1], far)
        ny, nz = np.interp(s, far, dz), -np.interp(s, far, dy)
        wave = 0.008 * np.sin(x * 7 + t * 5) + 0.004
        return np.stack([0.52 + x * (0.21 + 0.012 * np.sin(t * 9)), y + ny * (lift + wave), z + nz * (lift + wave)], -1) * k + p
    cells = lambda s: (np.where(s.u < 0.6, s.u / 0.6, (1 - s.u) / 0.4) * 33, s.v * 104)
    on = lambda s: wool.chart(rows, *cells(s)) > 0
    fig.add('Throw', parts.slab(blanket, 0.022, 0.05, 0.6), (9, 24), mine, wool.yarn(lambda s: np.where(on(s)[..., None], rgb(CREAM), rgb(CLOTH)), 0.08), lambda s: wool.knit(*cells(s), 0.0045), dye=lambda s: np.where(on(s), 0.0, 1.0), slot='cloth', density=1.5, fibres=fur(4000, 0.014, 0.0008, 0.85), open_cage=1.2, counts=[(9, 24), (6, 12), (5, 9)])

    # Snow lies on the rest of the seat and on the back.
    def lying(x0, x1, z0, z1, y, high, seed):
        def f(u, v):
            a, t = np.asarray(u, float) * TURN, np.asarray(v, float)
            r = np.minimum(1, t / 0.85)
            edge = (np.abs(np.sin(a)) ** 5 + np.abs(np.cos(a)) ** 5) ** (-1 / 5) * (1 + 0.03 * np.sin(a * 9 + seed))
            x, z = np.sin(a) * edge * r, np.cos(a) * edge * r
            up = high * np.sqrt(np.clip(1 - r ** 6, 0, 1)) * (0.85 + 0.25 * noise(np.stack([x * 1.0, 0 * x + seed, z * 0.4], -1), 0.5, seed))
            return np.stack([(x0 + x1) / 2 + x * (x1 - x0) / 2, y + up - 0.02 * smooth(0.85, 1, t), (z0 + z1) / 2 + z * (z1 - z0) / 2], -1) * k + p
        return f
    fig.add('SeatSnow', lying(-0.93, 0.27, -0.2, 0.25, 0.462, 0.075, 3), (24, 6), mine, snow, crust, density=0.7, open_cage=1.3, counts=[(24, 6), (14, 4), (10, 3)])
    fig.add('BackSnow', lying(-0.93, 0.28, -0.365, -0.305, 0.915, 0.06, 5), (20, 4), mine, snow, crust, density=0.5, open_cage=1.3, counts=[(20, 4), (12, 3), (8, 2)])


def mug(fig):
    """A thick mug in a knitted sleeve, with cream and marshmallows on the chocolate. Its height is 0.14 m in the page."""
    p, k = fig.joints['Mug'], 3.0
    mine = only('Mug')
    m = placed(p) @ np.diag([k, k, k, 1.0])
    glaze = lambda s: wool.hues(rgb('#efe3cb'), s.p, 0.04) * (1 - 0.25 * smooth(0.02, 0.0, np.abs(s.p[..., 1] - p[1] - 0.134 * k)))[..., None]
    fig.add('Beaker', moved(lathe([[0.0, 0.0], [0.0, 0.036], [0.008, 0.045], [0.06, 0.05], [0.125, 0.051], [0.134, 0.0525], [0.138, 0.049], [0.134, 0.045], [0.11, 0.043], [0.1, 0.042]]), m), (18, 9), mine, glaze, None, flags=GLOSS, density=0.4, counts=[(16, 8), (9, 4), (6, 3)])
    fig.add('Ear', moved(tube([[0.047, 0.108, 0], [0.08, 0.108, 0], [0.09, 0.07, 0], [0.075, 0.035, 0], [0.047, 0.032, 0]], 0.0095, up=(0, 0, 1)), m), (7, 10), mine, glaze, None, flags=GLOSS, density=0.35, counts=[(6, 8), (4, 4), (3, 3)])
    rows = ['......', '..o...', '.ooo..', '..o...', '......', 'o..o..']
    cells = lambda s: (s.u * 48, s.v * 18)
    on = lambda s: wool.chart(rows, *cells(s)) > 0
    fig.add('Sleeve', moved(lathe([[0.02, 0.049], [0.021, 0.054], [0.03, 0.0565], [0.065, 0.0555], [0.1, 0.0575], [0.108, 0.055], [0.109, 0.05]]), m), (18, 6), mine, wool.yarn(lambda s: np.where(on(s)[..., None], rgb(CREAM), rgb(CLOTH)), 0.08), lambda s: wool.knit(*cells(s), 0.008), dye=lambda s: np.where(on(s), 0.0, 1.0), slot='cloth', density=0.6, counts=[(16, 5), (9, 3), (6, 1)])
    fig.add('Chocolate', moved(lathe([[0.119, 0.046], [0.1205, 0.03], [0.121, 0.0]]), m), (14, 2), mine, '#4a2414', None, flags=GLOSS, density=0.3, counts=[(12, 1), (8, 1), (6, 1)])

    def cream(u, v):
        a, v = np.asarray(u, float) * TURN, np.asarray(v, float)
        r = 0.031 * (1 - v) ** 0.7 * (1 + 0.16 * np.cos(a * 6 + v * 9))
        return np.stack([np.sin(a) * r - 0.007, 0.117 + 0.05 * v, np.cos(a) * r - 0.006], -1)
    fig.add('Cream', moved(cream, m), (18, 7), mine, lambda s: wool.hues(rgb('#e6dcc8'), s.p, 0.04), None, density=0.4, counts=[(18, 6), (8, 3), (5, 2)])
    lumps = [((0.024, 0.128, 0.022), (0.5, 0.2, 0)), ((0.03, 0.127, -0.012), (0.2, 0.9, 0.4))]
    fig.add('Marshmallow', moved(lathe([[-0.011, 0.0], [-0.011, 0.0095], [-0.007, 0.0125], [0.007, 0.0125], [0.011, 0.0095], [0.011, 0.0]]), np.diag([k, k, k, 1.0])), (9, 5), None, lambda s: wool.hues(rgb('#e9cfc6'), s.p, 0.05), None, copies=[(placed(p + k * vec(*at), rotation(*turn)), 'Mug') for at, turn in lumps], density=0.3, levels=(0, 1), counts=[(9, 5), (6, 3), (4, 2)])
    cane = [[-0.018, 0.1, 0.028], [-0.026, 0.16, 0.034], [-0.031, 0.19, 0.037], [-0.045, 0.206, 0.04], [-0.06, 0.196, 0.042], [-0.061, 0.182, 0.042]]
    stripes = lambda s: np.where((((s.v * 9 + s.u) % 1) < 0.5)[..., None], rgb('#f3e9da'), rgb('#c8202c'))
    fig.add('Cane', moved(tube(cane, 0.0062, up=(0, 0, 1)), m), (6, 12), mine, stripes, None, flags=GLOSS, density=0.4, counts=[(6, 11), (4, 6), (3, 4)])


def teapot(fig):
    """An enamel pot in a knitted cosy. Its height is about 0.36 m in the page."""
    p, k = fig.joints['Teapot'], 2.0
    mine = only('Teapot')
    m = placed(p) @ np.diag([k, k, k, 1.0])
    enamel = lambda s: np.where((np.hypot(((s.u * 14) % 1 - 0.5), ((s.v * 7) % 1 - 0.5)) < 0.16)[..., None], rgb(CREAM), wool.hues(rgb('#2f6480'), s.p, 0.06))
    fig.add('Pot', moved(lathe([[0.0, 0.0], [0.0, 0.1], [0.02, 0.135], [0.09, 0.158], [0.17, 0.135], [0.23, 0.085], [0.24, 0.08], [0.245, 0.088], [0.255, 0.088], [0.27, 0.06], [0.285, 0.022], [0.29, 0.0]]), m), (20, 11), mine, enamel, None, flags=GLOSS, density=0.4, counts=[(20, 11), (12, 7), (8, 4)])
    fig.add('Lid', moved(ball((0, 0.305, 0), 0.022), m), (9, 6), mine, brass, None, flags=METAL, density=0.3, counts=[(9, 6), (6, 4), (4, 2)])
    fig.add('Spout', moved(tube([[0.12, 0.06, 0], [0.19, 0.09, 0], [0.215, 0.16, 0], [0.245, 0.215, 0]], [[0, 0.042], [0.5, 0.026], [1, 0.02]], up=(0, 0, 1), round_ends=False), m), (9, 9), mine, enamel, None, flags=GLOSS, density=0.3, counts=[(9, 8), (6, 4), (4, 3)])
    fig.add('Grip', moved(tube([[-0.09, 0.225, 0], [-0.17, 0.25, 0], [-0.225, 0.18, 0], [-0.205, 0.09, 0], [-0.14, 0.055, 0]], 0.014, up=(0, 0, 1)), m), (7, 12), mine, grain('#8a5a34', 1), None, density=0.35, counts=[(7, 11), (5, 6), (3, 4)])
    rib = lambda s: wool.rib(s.u * 72, s.v * 20, 2, 1, 0.008)
    fig.add('Cosy', moved(lathe([[0.03, 0.146], [0.035, 0.157], [0.06, 0.166], [0.1, 0.17], [0.15, 0.156], [0.18, 0.142], [0.188, 0.128]]), m), (22, 6), mine, wool.yarn(lambda s: np.where((np.abs((s.v * 5) % 1 - 0.5) < 0.2)[..., None], rgb(CREAM), rgb('#b8303a')), 0.08), rib, density=0.45, counts=[(22, 6), (12, 4), (8, 2)])
