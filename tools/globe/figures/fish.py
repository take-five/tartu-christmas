"""The fish below the ice of the river: a knitted pike, a perch with stripes, a bream with sewn scales, and a large old catfish with a nightcap.
Each kind is about 1 m long and lies around its own bone with its nose along z. The page bends and copies them, see src/globe/path/Fish.js.
The colours are light, because the ice takes some of the light away."""
import numpy as np
import parts
import wool
from kit import GLOSS
from parts import fur, only
from shape import TURN, ball, frame, keyed, lathe, layers, mix, moved, noise, placed, rgb, rotation, smooth, tube, unit, vec

CREAM, INK = '#fbeed2', '#1a1418'


class Kind:
    """One fish. `rows` are [z, half height, half width, height of the middle] from the tail to the nose."""

    def __init__(self, fig, bone, rows, low):
        self.fig, self.bone, self.at, self.low = fig, bone, fig.joints[bone], low
        self.rows = np.array(rows, float)
        z = self.rows[:, 0]
        self.rows_by_share = np.column_stack([(z - z[0]) / (z[-1] - z[0]), self.rows])

    def shape(self, u, v):
        a = (np.asarray(u, float) - 0.5) * TURN
        z, h, w, y = np.moveaxis(keyed(self.rows_by_share, v), -1, 0)
        return np.stack([np.sin(a) * w, y + np.cos(a) * h, z + 0 * a], -1) + self.at

    def on(self, z, a, lift=0.0):
        """A place on the skin at `z` along the body. The angle 0 is the back, and HALF is the left side."""
        h, w, y = np.moveaxis(keyed(self.rows, z), -1, 0)
        return np.stack([np.sin(a) * (w + lift), y + np.cos(a) * (h + lift), np.asarray(z, float) + 0 * a], -1) + self.at

    def add(self, name, surface, low, colour, relief=None, **more):
        counts = more.pop('counts', None) or [low, *[tuple(max(least, round(n * k)) for n, least in zip(low, (4, 1))) for k in (0.55, 0.3)]]
        return self.fig.add(self.bone + name, surface, low, only(self.bone), colour, relief, counts=counts, **more)

    def body(self, colour, relief, **more):
        piece = self.add('Body', self.shape, self.low, colour, relief, density=1.35, **more)
        # The two halves are sewn together along the back, with large stitches.
        z = np.linspace(self.rows[1, 0], self.rows[-2, 0], 60)
        line = self.on(z, 0 * z, 0.004)
        piece.extra.append(parts.along_edge(line, 0.02, 0.028, np.broadcast_to(vec(0, 1, 0), line.shape), 0.0034, CREAM))
        return piece

    def fin(self, name, z0, z1, high, colour, sweep=0.1, spikes=0, below=False, low=(8, 3)):
        """A fin of felt on the back or on the belly, from `z0` to `z1`. Its rays are seams."""
        s = -1 if below else 1

        def at(x, t, lift):
            z = mix(z0, z1, (x + 1) / 2)
            edge = np.sin(np.clip((1 - x) / 2 * 0.86 + 0.12, 0, 1) * np.pi) ** 0.7
            if spikes:
                edge = edge * (0.8 + 0.2 * np.abs(np.sin((x + 1) / 2 * np.pi * spikes)))
            root = self.on(z, 0 * z + (np.pi if below else 0), -0.02)
            return root + np.stack([lift, s * t * high * edge, -t * sweep * edge], -1)
        rays = lambda q: 0.004 * np.abs(np.sin(q.u / 0.74 * np.pi * (spikes or 7))) ** 3
        return self.add(name, parts.slab(at, 0.016, 0.12), low, lambda q: wool.hues(mix(rgb(colour), rgb(CREAM), (0.55 * smooth(0.75, 0.95, q.v))[..., None]), q.p, 0.1), rays, density=0.9, open_cage=0.8, fibres=fur(1200, 0.02, 0.0011, 0.92))

    def tail(self, spread, long, fork, colour, low=(10, 4)):
        z0, y0 = self.rows[0, 0], self.rows[0, 3]

        def at(x, t, lift):
            return np.stack([lift * (1.2 - 0.6 * t), y0 + x * (0.032 + spread * t ** 0.8), z0 + 0.04 - t * long * (1 - fork * (1 - np.abs(x)) ** 1.2)], -1) + self.at
        rays = lambda q: 0.004 * np.abs(np.sin(q.u / 0.74 * np.pi * 8)) ** 3
        return self.add('Tail', parts.slab(at, 0.02, 0.12), low, lambda q: wool.hues(mix(rgb(colour), rgb(CREAM), (0.6 * smooth(0.72, 0.95, q.v))[..., None]), q.p, 0.1), rays, density=0.9, open_cage=0.8, fibres=fur(1500, 0.02, 0.0011, 0.92))

    def paddles(self, z, a, long, wide, colour, name='Paddle', back=0.75, low=(7, 3)):
        root = self.on(np.array(z), np.array(a), -0.015)
        m = parts.along(root, vec(0.8, -0.25, -back), vec(0.3, 1, 0))
        leaf = parts.slab(lambda x, t, lift: np.stack([x * wide * np.sin(np.clip(0.2 + 0.8 * t, 0, 1) * np.pi) ** 0.6, t * long, lift + 0.03 * np.sin(t * 3)], -1), 0.014, 0.14)
        # Both sides are around the middle of this fish and not of the world.
        for side in (1, -1):
            k = placed(self.at) @ np.diag([side, 1, 1, 1]) @ placed(-self.at) @ m
            self.add(name + 'LR'[side < 0], moved(leaf, k), low, lambda q: wool.hues(mix(rgb(colour), rgb(CREAM), (0.55 * smooth(0.7, 0.95, q.v))[..., None]), q.p, 0.1), lambda q: 0.0035 * np.abs(np.sin(q.u / 0.74 * np.pi * 5)) ** 3, density=0.8, open_cage=0.8)

    def eyes(self, z, a, r, ring=CREAM):
        for side in (1, -1):
            p = self.on(np.array(z), np.array(a * side), 0.0)
            out = unit(p - self.at - [0, keyed(self.rows, np.array(z))[2], z - 0.12 * r / 0.04])
            m = frame(p, out)
            name = 'LR'[side < 0]
            disc = lathe([[-0.02, r * 1.5], [0.006, r * 1.62], [0.014, r * 1.45], [0.016, 0]])
            self.add('Ring' + name, moved(disc, m @ placed((0, 0, 0), rotation(x=np.pi / 2))), (12, 3), lambda q: wool.hues(rgb(ring), q.p, 0.06), lambda q: wool.felt(q.p, 0.001), density=1.1)
            self.add('Eye' + name, moved(ball((0, 0, r * 0.2), (r, r, r * 0.75)), m), (10, 6), INK, flags=GLOSS, density=0.9)

    def smile(self, z, wide, colour, r=0.0075):
        """A thread around the nose."""
        a = np.linspace(-wide, wide, 13)
        line = self.on(z - 0.11 * (np.abs(a) / wide) ** 2, np.pi + a, 0.002)
        self.add('Smile', tube(line, r), (5, 10), lambda q: wool.hues(rgb(colour), q.p, 0.1), density=1.0, levels=(0, 1))


def make(fig):
    fig.most = 0
    pike(fig)
    perch(fig)
    bream(fig)
    catfish(fig)


belly = lambda s, k, low, high, noise_=0.02: smooth(low, high, (s.p[..., 1] - k.at[1]) + noise_ * layers(s.p, 0.05, 4))[..., None]


def pike(fig):
    k = Kind(fig, 'Pike', [[-0.5, 0.035, 0.022, 0.0], [-0.44, 0.042, 0.03, 0.0], [-0.3, 0.078, 0.062, 0.0], [-0.1, 0.1, 0.082, 0.0], [0.12, 0.102, 0.086, 0.0], [0.27, 0.088, 0.082, 0.0], [0.37, 0.062, 0.074, -0.006], [0.46, 0.036, 0.062, -0.014], [0.52, 0.022, 0.042, -0.018], [0.535, 0.0, 0.0, -0.018]], (16, 20))
    n = 40

    def tone(s):
        c, r = s.stitches(n)
        c, r = np.floor(c), np.floor(r)
        # Beans of light yarn in rows.
        bean = ((r + 5 * (np.floor(c / 4) % 2)) % 10 < 5) & (c % 4 < 2) & (s.p[..., 2] - k.at[2] < 0.3)
        back = mix(rgb('#5f9a3c'), rgb('#8fbf4a'), (0.5 + 0.5 * noise(s.p, 0.1, 3))[..., None])
        col = np.where(bean[..., None], rgb('#fbe48a'), back)
        return mix(rgb(CREAM), col, belly(s, k, -0.06, -0.035, 0.0))
    k.body(wool.yarn(tone, 0.06, 0.6), lambda s: wool.knit(*s.stitches(n), 0.0085))
    # The fin on the back of a pike is far behind, above the one on its belly.
    k.fin('Back', -0.4, -0.2, 0.14, '#e8823a', 0.07)
    k.fin('Low', -0.39, -0.22, 0.11, '#e8823a', 0.07, below=True)
    k.tail(0.14, 0.2, 0.42, '#e8823a')
    k.paddles(0.2, 2.2, 0.15, 0.045, '#e8823a')
    k.paddles(-0.05, 2.6, 0.12, 0.04, '#e8823a', 'Second', low=(6, 2))
    k.eyes(0.33, 0.92, 0.021)
    k.smile(0.49, 1.7, '#7a2f2a')


def perch(fig):
    k = Kind(fig, 'Perch', [[-0.45, 0.05, 0.028, 0.0], [-0.36, 0.062, 0.038, 0.0], [-0.2, 0.125, 0.07, 0.005], [0.0, 0.18, 0.094, 0.015], [0.14, 0.18, 0.098, 0.012], [0.28, 0.142, 0.09, 0.0], [0.38, 0.095, 0.072, -0.01], [0.45, 0.048, 0.044, -0.016], [0.47, 0.0, 0.0, -0.016]], (18, 16))
    n = 48

    def tone(s):
        z = s.p[..., 2] - k.at[2]
        wave = z + 0.018 * np.sin(s.p[..., 1] * 40) + 0.01 * noise(s.p, 0.06, 5)
        stripe = (np.abs((wave / 0.115 + 0.2) % 1 - 0.5) < 0.2 + 0.1 * smooth(0.0, 0.15, s.p[..., 1] - k.at[1])) & (z < 0.26) & (z > -0.4)
        col = np.where(stripe[..., None], rgb('#2f6a4c'), rgb('#e8c23c'))
        return mix(rgb(CREAM), col, belly(s, k, -0.12, -0.06))
    k.body(wool.yarn(tone, 0.06, 0.6), lambda s: wool.knit(*s.stitches(n), 0.0085))
    k.fin('Back', -0.06, 0.2, 0.17, '#3f7f6a', 0.09, spikes=7, low=(14, 3))
    k.fin('Second', -0.29, -0.09, 0.12, '#e8523a', 0.07)
    k.fin('Low', -0.27, -0.12, 0.11, '#e8523a', 0.08, below=True)
    k.tail(0.15, 0.19, 0.4, '#e8523a')
    k.paddles(0.17, 2.0, 0.15, 0.048, '#e8523a')
    k.eyes(0.32, 1.0, 0.026)
    k.smile(0.42, 1.8, '#8f3a34')


def scales(s, wide, high):
    """Rows of round leaves that lie over each other. Returns the height, and a number for each leaf."""
    x, y = s.u * s.around / wide, s.along / high
    best, own = np.zeros(x.shape), np.zeros(x.shape)
    for row in (0, 1, 2):
        # A leaf begins behind its row and covers the next one towards the tail.
        r = np.floor(y) + row
        c = np.floor(x + 0.5 * (r % 2)) + 0.5 - 0.5 * (r % 2)
        d = np.hypot((x - c) * 1.0, (r + 0.9 - y) * 0.62)
        leaf = (d < 0.62) * (1.0 - 0.33 * row + 0.25 * smooth(0.3, 0.6, d))
        own = np.where(leaf > best, r * 7.1 + c * 3.7, own)
        best = np.maximum(best, leaf)
    return best, own


def bream(fig):
    k = Kind(fig, 'Bream', [[-0.42, 0.05, 0.026, 0.0], [-0.35, 0.064, 0.034, 0.0], [-0.22, 0.15, 0.056, 0.01], [-0.04, 0.24, 0.078, 0.025], [0.1, 0.255, 0.086, 0.025], [0.24, 0.2, 0.082, 0.008], [0.35, 0.125, 0.068, -0.012], [0.43, 0.058, 0.044, -0.03], [0.455, 0.0, 0.0, -0.034]], (18, 16))

    def tone(s):
        high, own = scales(s, 0.052, 0.04)
        shade = noise(np.stack([own, 0 * own], -1), 1.0, 5)
        col = np.where((shade > 0.25)[..., None], rgb('#f3b84a'), np.where((shade < -0.4)[..., None], rgb('#e88a6a'), rgb('#e9d8b0')))
        body = wool.hues(col, s.p, 0.08) * mix(0.62, 1.08, smooth(0.3, 1.2, high))[..., None]
        face = smooth(0.2, 0.225, s.p[..., 2] - k.at[2] + 0.1 * (s.p[..., 1] - k.at[1]) ** 2)[..., None]
        return mix(body, wool.hues(rgb('#d98a4a'), s.p, 0.1), face)
    k.body(tone, lambda s: 0.009 * scales(s, 0.052, 0.04)[0] * smooth(0.225, 0.19, s.p[..., 2] - k.at[2]) + wool.felt(s.p, 0.001))
    k.fin('Back', -0.2, 0.08, 0.17, '#5a86b8', 0.12, low=(9, 3))
    k.fin('Low', -0.31, -0.02, 0.12, '#5a86b8', 0.09, below=True, low=(9, 3))
    k.tail(0.19, 0.22, 0.5, '#5a86b8')
    k.paddles(0.18, 2.2, 0.15, 0.045, '#5a86b8')
    k.eyes(0.31, 1.05, 0.029)
    k.smile(0.41, 1.7, '#8f3a34')


def catfish(fig):
    k = Kind(fig, 'Catfish', [[-0.62, 0.028, 0.02, 0.0], [-0.55, 0.045, 0.03, 0.0], [-0.35, 0.07, 0.05, 0.0], [-0.1, 0.1, 0.085, 0.0], [0.12, 0.13, 0.13, 0.0], [0.3, 0.128, 0.17, -0.005], [0.43, 0.105, 0.182, -0.014], [0.53, 0.07, 0.152, -0.024], [0.59, 0.034, 0.09, -0.03], [0.605, 0.0, 0.0, -0.03]], (20, 24))

    def tone(s):
        spots = smooth(0.25, 0.5, noise(s.p * [1, 1, 0.8], 0.055, 8))
        back = mix(rgb('#4f7fae'), rgb('#9cc6d8'), spots[..., None])
        return wool.hues(mix(rgb('#f6dcc0'), back, belly(s, k, -0.07, -0.03)), s.p, 0.1)
    down = lambda p: np.broadcast_to(vec(0, 0, -1), p.shape)
    k.body(tone, lambda s: wool.felt(s.p, 0.003), fibres=fur(26000, 0.03, 0.0011, 0.92, down, 0.35, 0.16))
    k.fin('Back', 0.04, 0.13, 0.11, '#e8a03c', 0.06, low=(6, 2))
    k.fin('Low', -0.55, -0.02, 0.085, '#e8a03c', 0.05, below=True, low=(12, 2))
    k.tail(0.1, 0.15, 0.1, '#e8a03c')
    k.paddles(0.24, 1.95, 0.19, 0.06, '#e8a03c', back=0.5)
    k.eyes(0.44, 0.85, 0.021)
    k.smile(0.565, 1.75, '#8f3a34', 0.011)
    # Long whiskers of cord, with a knot at each end.
    for side in (1, -1):
        for i, (z, a, way) in enumerate(((0.54, 1.35, [(0.12, 0.05, 0.1), (0.27, 0.03, 0.06), (0.4, 0.07, -0.1)]), (0.55, 2.2, [(0.05, -0.07, 0.08), (0.09, -0.12, 0.1), (0.14, -0.13, 0.05)]))):
            root = k.on(np.array(z), np.array(a * side), -0.01)
            line = [root, *[root + vec(x * side, y, d) * (1 if side > 0 else 0.92) for x, y, d in way]]
            k.add(f'Whisker{i}' + 'LR'[side < 0], tube(line, [[0, 0.016], [0.6, 0.0105], [1, 0.009]]), (5, 9), lambda q: wool.hues(rgb('#f0b85a'), q.p, 0.1), lambda q: 0.003 * np.abs(np.sin((q.u * 1.5 + q.along / 0.03) * TURN / 2)), density=0.7)
            k.add(f'Knot{i}' + 'LR'[side < 0], ball(line[-1], 0.018), (6, 4), lambda q: wool.hues(rgb('#e8523a'), q.p, 0.1), density=0.6, levels=(0, 1))
    # A patch on the left side, where a hook caught him once.
    def patch(x, t, lift):
        return k.on(mix(-0.02, 0.12, t), 1.05 + x * 0.42, 0.01) + (k.on(mix(-0.02, 0.12, t), 1.05 + x * 0.42, 0.011) - k.on(mix(-0.02, 0.12, t), 1.05 + x * 0.42, 0.01)) / 0.001 * np.asarray(lift)[..., None]
    piece = k.add('Mend', parts.slab(patch, 0.012, 0.15), (7, 4), lambda s: np.where(((np.floor(s.u * 12) + np.floor(s.v * 6)) % 2 == 0)[..., None], rgb('#f2d060'), rgb('#e8703c')), lambda s: wool.felt(s.p, 0.0014), density=1.0, open_cage=0.8)
    x = np.linspace(-0.9, 0.9, 20)
    o = 0 * x
    ring = np.concatenate([patch(o - 0.9, (x + 1) / 2, o + 0.01), patch(x, o + 0.93, o + 0.01), patch(o + 0.9, (1 - x) / 2, o + 0.01), patch(-x, o + 0.07, o + 0.01)])
    piece.extra.append(parts.along_edge(ring, 0.02, 0.026, unit(ring - k.at - [0, 0, 0.05]), 0.0032, CREAM))
    nightcap(k)


def nightcap(k):
    top = k.on(np.array(0.36), np.array(0.0), -0.035)
    m = placed(top, rotation(x=-0.5, z=0.12))
    stripes = lambda s: np.where((np.floor(s.v * 9) % 2 == 0)[..., None], rgb('#e23a3a'), rgb('#fff4e0'))
    line = [[0, 0.0, 0], [0, 0.07, -0.01], [0.015, 0.13, -0.045], [0.05, 0.15, -0.11], [0.1, 0.12, -0.17]]
    k.add('Cap', moved(tube(line, [[0, 0.108], [0.25, 0.1], [0.6, 0.062], [1, 0.02]], round_ends=False), m), (12, 9), wool.yarn(stripes, 0.06, 0.55), lambda s: wool.knit(*s.stitches(34), 0.007), density=1.0)
    t = np.linspace(-np.pi, np.pi, 33)
    k.add('Brim', moved(tube(np.stack([np.sin(t) * 0.108, 0 * t + 0.004, np.cos(t) * 0.108], -1), 0.026, up=(0, 1, 0), round_ends=False), m), (6, 16), wool.yarn(rgb('#fff4e0')), lambda s: wool.rib(s.v * s.long / 0.018, s.u * s.around / 0.016, 1, 1, 0.006), density=0.8)
    parts.pompon(k.fig, 'CatfishPompon', (m @ vec(0.11, 0.105, -0.185, 1))[:3], 0.036, only('Catfish'), '#fffaf0')
    k.fig.pieces[-1].counts = [(9, 6), (6, 4), (4, 2)]
