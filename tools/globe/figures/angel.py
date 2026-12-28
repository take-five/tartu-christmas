"""The angel of Angel's Bridge: a girl of felt with curls of wool, a white dress like a bell, wings of felt feathers, and a knitted star that gives light.
Her bones are in src/globe/places/bones.js. Her ring is held by a wire, as in a school play."""
import numpy as np
import parts
import wool
from kit import GLOW, METAL
from parts import HALF, Wrap, along, fur, only
from shape import TURN, Creases, frame, lathe, mix, moved, noise, placed, rgb, rotation, scattered, smooth, tube, unit, vec
from students import face_of

WHITE, SKY, GOLD, CREAM, HONEY, ROSE = '#f8f1e2', '#6fa3cf', '#e9b03a', '#f3dfb8', '#d99a3c', '#d8606c'
Y0 = 1.065


def make(fig):
    j = fig.joints
    way = unit(vec(-0.12, 0.12, 1))
    j['LFinger2'], j['LFinger01'], j['LToe0'] = j['LHand'] + way * 0.1, j['LHand'] + vec(0, 0.06, 0.02), j['LFoot'] * [1.15, 1, 0] + vec(0, 0, 0.12)
    legs(fig)
    dress(fig)
    sleeves(fig)
    face = face_of(fig, Y0, (0.192, 0.186, 0.186), (0.176, 0.135, 0.162), (0.1, -0.036, 0.066), (0.03, 0.023), ('#fadcc0', '#ee7f74', '#f0b596'), 0.043, HONEY, lashes='#5a3420', gaze='#3f78b0')
    curls(fig, face)
    ring(fig)
    wings(fig)
    star(fig)


def hang(p):
    """The dress hangs from the shoulders, and its lower part swings."""
    low = smooth(0.52, 0.24, p[:, 1])
    return {'Body': 1 - low, 'Hem': low}


def legs(fig):
    j = fig.joints
    knee, ankle = j['LCalf'], j['LFoot']
    stripes = lambda s: np.where((np.floor(s.along / 0.028) % 2 == 0)[..., None], rgb(SKY), rgb(WHITE))
    fig.add('Leg', tube([knee + [0, 0.06, 0], knee, ankle + [0, 0.06, 0]], [[0, 0.066], [1, 0.056]], round_ends=False), (11, 5), only('LCalf'), wool.yarn(stripes), lambda s: wool.knit(*s.stitches(20)), both=True, density=0.7, counts=[(11, 5), (6, 2), (5, 1)])
    parts.add_boots(fig, 0.135, 0.225, 0.15, lambda s: wool.hues(rgb(GOLD), s.p, 0.1), lambda s: wool.felt(s.p, 0.0014), sole='#8a5a34', trim=CREAM, slouch=0.007, leg_wide=0.066, fibres=fur(5000, 0.018, 0.0008, 0.95), up=0.03, low=(16, 10))
    parts.pompon(fig, 'BootBall', ankle + [0.0, 0.03, 0.145], 0.026, only('LFoot'), WHITE, both=True)
    fig.pieces[-1].counts = [(8, 5), (5, 3), (3, 2)]


def dress(fig):
    rings = [[0.21, 0.3, 0.29, 0.0], [0.17, 0.355, 0.345, 0.0], [0.18, 0.385, 0.375, 0.0], [0.26, 0.355, 0.345, 0.0], [0.36, 0.3, 0.29, 0.002], [0.48, 0.235, 0.225, 0.004], [0.56, 0.2, 0.19, 0.004], [0.62, 0.198, 0.188, 0.003], [0.7, 0.195, 0.182, 0.0], [0.77, 0.172, 0.16, 0.0], [0.82, 0.135, 0.13, 0.0], [0.87, 0.095, 0.098, 0.0]]
    n = 9
    creases = Creases([[0.42, 0.66, 0.3, 0.8, 0.04, 0.008], [0.58, 0.66, 0.7, 0.8, 0.04, 0.008]] + scattered(3, 7, (0, 1, 0.55, 0.66), (1.2, 1.9), (0.08, 0.14), (0.02, 0.03), (0.006, 0.01)), wide=2.4)
    fig.body = Wrap(rings[2:])

    def wave(a, y):
        return (0.5 - np.abs(np.sin(a * n / 2 + 0.6 * np.sin(a * 2) + 0.4)) ** 1.3) * 0.062 * smooth(0.6, 0.22, y)

    def drop(p, a, v):
        w = wave(a, p[..., 1])
        q = p + unit(p * [1, 0, 1] + 1e-9) * (w + creases(a / TURN + 0.5, v))[..., None]
        q[..., 1] += (0.012 * np.sin(a * 2 + 1) + 0.22 * w) * smooth(0.5, 0.2, p[..., 1])
        return q

    def sewn(s):
        """0 is the felt, 1 gold thread and 2 blue thread."""
        a, y = np.arctan2(s.p[..., 0], s.p[..., 2]), s.p[..., 1]
        w = 0.22 * wave(a, y)
        out = np.zeros(a.shape, int)
        # Small stars, each row between those of the row below.
        for y0, count, size, shift in ((0.41, 9, 0.02, 0.0), (0.5, 7, 0.016, 0.5), (0.7, 7, 0.014, 0.25)):
            x = (a / TURN * count + shift) % 1 - 0.5
            dx, dy = x * TURN * np.hypot(s.p[..., 0], s.p[..., 2]) / count, y - y0 - w
            d, t = np.hypot(dx, dy), np.arctan2(dx, dy)
            out[d < size * (0.62 + 0.38 * np.cos(t * 5))] = 1
        # Large stars in a border.
        count = 14
        x = (a / TURN * count + 0.5) % 1 - 0.5
        dx, dy = x * TURN * 0.36 / count, y - 0.275 - w
        d, t = np.hypot(dx, dy), np.arctan2(dx, dy)
        out[d < 0.048 * (0.66 + 0.34 * np.cos(t * 5))] = 1
        out[d < 0.012] = 2
        out[np.hypot((0.5 - np.abs(x)) * TURN * 0.36 / count, dy) < 0.011] = 2
        out[(np.abs(dy - 0.068 - 0.006 * np.cos(x * TURN)) < 0.0055) | (np.abs(dy + 0.058) < 0.0045)] = 2
        return out
    thread = np.array([rgb(WHITE), rgb(GOLD), rgb(SKY)])
    white = lambda s: wool.hues(thread[sewn(s)], s.p, 0.06)
    felt = lambda s: wool.felt(s.p, 0.0022) + (sewn(s) > 0) * (0.0028 + 0.0014 * np.sin(s.p[..., 1] * 900 + s.p[..., 0] * 700))
    fig.add('Dress', lathe(rings, drop), (46, 15), hang, white, felt, fibres=fur(20000, 0.02, 0.0008, 0.955, None, 1.0, 0.08, where=lambda s: 1 - 0.9 * (sewn(s) > 0)), density=1.25, counts=[(46, 15), (22, 7), (12, 4)])
    # A gold cord with loops along the edge.
    a = np.linspace(-np.pi, np.pi, 145)
    edge = drop(np.stack([np.sin(a) * 0.387, 0 * a + 0.176, np.cos(a) * 0.377], -1), a, 0 * a + 0.1)
    edge[..., 1] += 0.01 * np.abs(np.sin(a * 22))
    parts.cord(fig, 'Edge', edge, 0.0135, hang, GOLD, up=(0, 1, 0), low=(6, 50), counts=[(6, 44), (3, 18), (3, 9)], density=0.6)
    # A blue underskirt with small folds looks out below.
    under = lathe([[0.3, 0.27], [0.2, 0.32], [0.128, 0.355], [0.118, 0.35], [0.13, 0.33], [0.22, 0.28]], lambda p, a, v: p + unit(p * [1, 0, 1] + 1e-9) * (0.012 * np.sin(a * 30) * smooth(0.24, 0.13, p[..., 1]) + wave(a, 0.2) * 0.8)[..., None] + np.stack([0 * a, 0.012 * np.sin(a * 2 + 1), 0 * a], -1))
    fig.add('Under', under, (40, 5), hang, lambda s: wool.hues(rgb(SKY), s.p, 0.1), lambda s: wool.felt(s.p, 0.0016), density=0.55, inside=False, fibres=fur(5000, 0.016, 0.0008, 0.95), counts=[(40, 5), (15, 2), (9, 1)])

    # A small cape with round leaves along its edge.
    def cape(p, a, v):
        leaf = np.abs(np.sin(a * 5.5))
        k = smooth(0.35, 1.0, np.clip(1 - np.abs(v - 0.62) / 0.62, 0, 1))
        q = p + unit(p * [1, 0, 1] + 1e-9) * (0.014 * leaf * k)[..., None]
        q[..., 1] -= 0.034 * leaf ** 0.6 * k
        return q
    collar = lathe([[0.905, 0.1, 0.1], [0.89, 0.125, 0.122], [0.84, 0.178, 0.165], [0.775, 0.236, 0.21], [0.765, 0.235, 0.209], [0.778, 0.218, 0.195], [0.84, 0.16, 0.15]], cape)
    border = lambda s: smooth(0.52, 0.55, s.v) * smooth(0.72, 0.69, s.v)
    fig.add('Cape', collar, (44, 8), only('Body'), lambda s: wool.hues(mix(rgb(SKY), rgb(CREAM), border(s)[..., None]), s.p, 0.1), lambda s: wool.felt(s.p, 0.0018) + 0.002 * border(s) * np.abs(np.sin(s.u * 460)), density=1.15, fibres=fur(9000, 0.018, 0.0008, 0.955), counts=[(44, 8), (22, 5), (11, 3)])
    ruff = tube([[np.sin(t) * 0.106, 0.905 + 0.004 * np.sin(t * 9), np.cos(t) * 0.106] for t in np.linspace(-np.pi, np.pi, 49)], 0.026, round_ends=False, up=(0, 1, 0))
    fleece = lambda s: 0.009 * noise(s.p, 0.022, 6) + 0.004 * np.abs(noise(s.p, 0.012, 9))
    fig.add('Ruff', ruff, (8, 26), only('Body'), lambda s: wool.hues(rgb('#fffaf0'), s.p, 0.07), fleece, density=0.8, fibres=fur(7000, 0.022, 0.0012, 0.6, None, 1.5, 0.1), counts=[(8, 24), (4, 9), (3, 6)])
    # A belt of gold cord with two tassels.
    belt = [fig.body.at(t, 0.555 + 0.006 * np.sin(t * 2), 0.01) for t in np.linspace(-np.pi, np.pi, 33)]
    parts.cord(fig, 'Belt', belt, 0.016, only('Body'), GOLD, up=(0, 1, 0), low=(6, 30), counts=[(6, 30), (4, 14), (3, 8)])
    for i, (x, long) in enumerate(((0.1, 0.15), (0.16, 0.19))):
        top = fig.body.at(x + 0.1, 0.55, 0.02)
        end = fig.body.at(x + 0.16, 0.55 - long, 0.045)
        parts.cord(fig, f'Cord{i}', [top, mix(top, end, 0.5) + [0, 0, 0.012], end], 0.0085, hang, GOLD, low=(5, 6), levels=(0, 1), counts=[(5, 6), (3, 3), (3, 2)])
        fig.add(f'Tassel{i}', tube([end + [0, 0.008, 0], end - [0, 0.02, 0], end - [0, 0.065, 0]], [[0, 0.012], [0.3, 0.019], [1, 0.024]], round_ends=False), (7, 4), hang, lambda s: wool.hues(rgb(GOLD), s.p, 0.12), lambda s: 0.003 * np.abs(np.sin(s.u * TURN * 5)), density=0.8, levels=(0, 1), counts=[(7, 4), (4, 2), (3, 1)])


def sleeves(fig):
    j = fig.joints
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']
    first, second = unit(b - a), unit(c - b)
    end = c - second * 0.02
    path = [a + vec(-0.09, 0.02, 0), a, mix(a, b, 0.55), b + vec(0.004, -0.012, -0.012), mix(b, end, 0.55) - vec(0, 0.008, 0), end]
    rows = [[0, 0.07], [0.2, 0.082], [0.45, 0.074], [0.62, 0.074], [0.85, 0.088], [1, 0.102]]
    fold = Creases([[0.55, 0.42, 0.95, 0.5, 0.05, 0.011], [0.1, 0.32, 0.45, 0.42, 0.055, 0.01], [0.7, 0.2, 1.05, 0.28, 0.055, 0.01], [0.2, 0.62, 0.6, 0.7, 0.05, 0.011], [0.6, 0.78, 1.0, 0.72, 0.05, 0.01]], wide=1.4)
    base, middle = tube(path, rows, round_ends=False), tube(path, 1e-5, round_ends=False)

    def cloth(u, v):
        out = unit(base(u, v) - middle(u, v))
        u, v = np.asarray(u, float), np.asarray(v, float)
        return base(u, v) + out * (fold(u, v) + 0.011 * np.sin(u * TURN * 5) * smooth(0.6, 1, v))[..., None]

    def arm(p):
        bend = smooth(-0.05, 0.05, (p - b) @ unit(first + second))
        body = smooth(0.03, -0.06, (p - a) @ first)
        return {'LUpperArm': (1 - bend) * (1 - body), 'LForearm': bend * (1 - body), 'Body': body}
    band = lambda s: smooth(0.86, 0.88, s.v)
    fig.add('Sleeve', cloth, (16, 13), arm, lambda s: wool.hues(mix(rgb(WHITE), rgb(SKY), band(s)[..., None]), s.p, 0.06), lambda s: wool.felt(s.p, 0.002) + 0.0015 * band(s), both=True, fibres=fur(8000, 0.02, 0.0008, 0.955), density=1.0, counts=[(16, 13), (8, 6), (5, 3)])
    x = np.linspace(0, 1, 49)
    hem = cloth(x, 0 * x + 0.995)
    parts.cord(fig, 'SleeveEdge', hem, 0.0095, only('LForearm'), GOLD, up=tuple(second), both=True, low=(5, 20), counts=[(4, 18), (3, 6), (3, 4)], density=0.6)
    # The inside of the wide sleeve.
    inner = tube([end - second * 0.09, end - second * 0.004], [[0, 0.02], [1, 0.097]], round_ends=False)
    fig.add('Lining', inner, (12, 2), only('LForearm'), lambda s: wool.hues(rgb(SKY) * 0.6, s.p, 0.08), both=True, inside=True, density=0.3, levels=(0, 1), counts=[(12, 2), (7, 1), (5, 1)])
    wrist = tube([end - second * 0.08, c + second * 0.012], [[0, 0.043], [1, 0.045]], round_ends=False)
    fig.add('Wrist', wrist, (9, 2), only('LForearm'), wool.yarn(rgb(ROSE)), lambda s: wool.rib(*s.stitches(18), 1, 1, 0.007), both=True, density=0.6, counts=[(9, 2), (5, 1), (4, 1)])
    flower = lambda s: np.where((np.hypot((s.u * 6) % 1 - 0.5, (s.v * 5) % 1 - 0.5) < 0.2)[..., None], rgb(WHITE), rgb(ROSE))
    parts.add_mittens(fig, 0.86, wool.yarn(flower, 0.06, 0.55), lambda s: wool.knit(*s.stitches(22, 0.95), 0.0055), thumb_colour=wool.yarn(rgb(ROSE)), density=1.3)


def curls(fig, face):
    """Rows of curls around the head. Each one is a thick thread that was rolled up like a snail."""
    base, c = rgb(HONEY), vec(0, Y0, 0)
    relief, tone = parts.yarn_hair(c, (0.8, -0.5, -0.3), 0.0145, 5)
    line = lambda a: mix(0.72, -0.35, smooth(0.45, 1.35, a) ** 1.1)

    def shell(u, v):
        a = (np.asarray(u, float) - 0.5) * TURN * 0.9999
        t = np.asarray(v, float)
        p = face.surface.on(a, mix(line(np.abs(a)), 1.5, t))
        return p + unit(p - c) * (0.026 * np.clip(t / 0.1, 0, 1) ** 0.5)[..., None]
    fig.add('Hair', shell, (24, 8), only('Head'), tone(base * 0.8), relief, density=0.6, counts=[(20, 6), (10, 4), (7, 2)])
    t = np.linspace(0, 1, 30)
    turn = t * TURN * 1.65
    size = mix(0.046, 0.012, t)
    snail = tube(np.stack([np.sin(turn) * size, np.cos(turn) * size, 0.004 + 0.03 * t ** 1.3], -1), [[0, 0.006], [0.12, 0.0165], [0.8, 0.0175], [1, 0.012]], up=(0, 0, 1))
    strand = lambda s: np.abs(np.sin((s.u * 3 + s.along / 0.05) * TURN / 2)) ** 0.7
    r = np.random.default_rng(12)
    copies = []
    rows = ((0.0, 5, 1.05), (0.1, 8, 1.15), (0.36, 11, 1.1), (0.64, 9, 1.05), (0.95, 6, 1.05), (1.35, 2, 1.0))
    for i, (up, count, big) in enumerate(rows):
        for k in range(count):
            if i == 0:
                # Two rows hang beside the cheeks and at the nape.
                az = (1.42, -1.42, 2.05, -2.05, np.pi)[k]
                el = -0.42
            else:
                az = (k + 0.5 * (i % 2)) / count * TURN + r.normal() * 0.05
                away = np.abs((az + np.pi) % TURN - np.pi)
                el = max(up, line(away) + 0.12) + r.normal() * 0.03
                if up < 0.2 and away < 0.95:
                    continue
            m = face.frame(az, min(el, 1.45), 0.024) @ placed((0, 0, 0), rotation(z=r.uniform(0, TURN)), big * r.uniform(0.9, 1.12))
            copies.append((m, 'Head'))
    # A fringe of small curls that leaves the brows free.
    for az, el, big in ((-0.52, 0.66, 0.78), (-0.2, 0.74, 0.86), (0.14, 0.72, 0.8), (0.47, 0.67, 0.84), (0.86, 0.42, 0.8), (-0.88, 0.4, 0.84), (1.18, 0.02, 0.85), (-1.18, 0.0, 0.85)):
        copies.append((face.frame(az, el, 0.024) @ placed((0, 0, 0), rotation(z=r.uniform(0, TURN)), big), 'Head'))
    fig.add('Curl', snail, (6, 15), None, lambda s: wool.hues(base, s.p * 0.5, 0.18) * mix(0.42, 1.12, strand(s))[..., None], lambda s: 0.0042 * strand(s), copies=copies, density=1.5, fine=0.0016, fibres=fur(260, 0.02, 0.0008, 0.9, None, 0.8, 0.2), counts=[(5, 13), (3, 6), (3, 2)])


def ring(fig):
    at = vec(0.012, Y0 + 0.385, -0.035)
    m = placed(at, rotation(x=-0.16, z=0.1))
    t = np.linspace(0, TURN, 61)
    circle = lambda r, up=0.0: np.stack([np.sin(t) * r, 0 * t + up, np.cos(t) * r], -1)
    base = tube(circle(0.175), 0.024, up=(0, 1, 0), round_ends=False)
    wound = lambda s: 0.0055 * np.abs(np.sin((s.v * 34 + s.u) * np.pi)) ** 0.7
    fig.add('Ring', moved(base, m), (8, 32), only('Head'), lambda s: wool.hues(rgb('#ffd876'), s.p, 0.06) * mix(0.7, 1.1, np.clip(s.high / 0.005, 0, 1))[..., None], wound, flags=GLOW, density=0.9, fibres=fur(5000, 0.02, 0.0008, 0.85), counts=[(8, 32), (5, 18), (4, 10)])
    start = vec(0.0, Y0 + 0.12, -0.2)
    back = (m @ vec(0, 0, -0.175, 1))[:3]
    fig.add('Wire', tube([start, start + [0, 0.1, -0.055], back - [0, 0.09, 0.03], back], 0.0055), (5, 8), only('Head'), '#b9a36a', lambda s: 0.0014 * np.sin(s.along * 420), flags=METAL, density=0.5, levels=(0, 1), counts=[(5, 8), (3, 4), (3, 2)])


def wings(fig):
    """An arm of soft wool, and four rows of feathers below it. Every feather is a leaf of felt with a seam."""
    root, tip = fig.joints['LWing'], fig.joints['LTip']
    arc = np.array([root - [0.03, 0.03, 0], root + [0.09, 0.13, -0.03], tip + [-0.06, 0.05, 0], tip + [0.15, 0.02, 0.02], tip + [0.31, -0.13, 0.07]])
    line = tube(arc, 1e-5)
    on = lambda t: line(np.array([0.0]), np.array([t]))[0]

    def bones(p):
        k = smooth(-0.09, 0.09, p[:, 0] - tip[0] - 0.35 * (p[:, 1] - tip[1]) * (p[:, 1] < tip[1]) * 0.3)
        return {'LTip': k, 'LWing': 1 - k}
    fluff = lambda s: 0.008 * noise(s.p, 0.04, 6)
    fig.add('WingArm', tube(arc, [[0, 0.036], [0.25, 0.064], [0.55, 0.06], [1, 0.026]], flat=0.8), (9, 16), bones, lambda s: wool.hues(rgb('#fffdf6'), s.p, 0.04), fluff, both=True, density=0.8, fibres=fur(9000, 0.034, 0.0011, 0.9, lambda p: np.broadcast_to(vec(0.35, -1, 0), p.shape), 0.4, 0.05), counts=[(9, 16), (6, 8), (4, 4)])

    def feather(x, t, lift):
        w = 0.5 * np.sin(np.clip(t * 0.93 + 0.07, 0, 1) * np.pi) ** 0.55 * mix(0.62, 1.0, t)
        return np.stack([x * w * 0.36, -t, lift + 0.16 * np.sin(t * 1.9) - 0.09 * x * x * w], -1)
    blade = parts.slab(feather, 0.045, 0.16)
    # [number of feathers, length at the root and at the end, width, how far to the front, tip colour]
    rows = ((8, 0.42, 0.8, 1.3, -0.028, SKY), (8, 0.32, 0.56, 1.3, -0.008, CREAM), (8, 0.21, 0.36, 1.3, 0.016, SKY), (8, 0.12, 0.19, 1.35, 0.042, CREAM))
    for i, (count, near, far, wide, front, colour) in enumerate(rows):
        copies = []
        for k in range(count):
            t = mix(0.13, 0.99, (k + 0.25 * (i % 2)) / (count - 1 + 0.25 * (i % 2)))
            turn = mix(-0.1, 1.25, t ** 1.4) - 0.06 * i + 0.05 * np.sin(k * 2.3 + i)
            down = vec(np.sin(turn), -np.cos(turn), -0.05)
            long = mix(near, far, np.sin(min(1.0, t * 1.12) * HALF) ** 1.2) * (1 + 0.05 * np.sin(k * 3.1 + i))
            m = along(on(t) + vec(0, 0.012, front + 0.004 * (k % 2)), -down, vec(-0.12, 0, 1), long)
            m[:3, 0] *= wide * (1 + 0.32 * (far / long - 1) * 0.5) * (0.3 / long) ** 0.45
            copies.append((m, bones))
        flip = np.diag([-1.0, 1, 1, 1])
        both = copies + [(flip @ m @ flip, parts.swap(bones)) for m, _ in copies]

        def tone(s, colour=colour):
            end = smooth(0.62, 0.86, s.v + 0.05 * np.cos(s.u * 40))
            seam = np.exp(-((s.u - 0.37) / 0.02) ** 2)
            return wool.hues(mix(mix(rgb('#fffaf0'), rgb(colour), (0.75 * end)[..., None]), rgb(CREAM) * 0.7, (0.6 * seam)[..., None]), s.p * 0.4, 0.07)
        barbs = lambda s: 0.012 * np.exp(-((s.u - 0.37) / 0.03) ** 2) + 0.0028 * np.sin((s.v * 22 + np.abs(s.u - 0.37) * 8) * TURN)
        fig.add(f'Feather{i}', blade, (8, 5), None, tone, barbs, copies=both, density=0.42, fine=0.009, open_cage=1.6, counts=[(7, 4), (4, 2), (4, 1)])


def star(fig):
    at = fig.joints['Star'] + vec(0, 0.03, 0.0)
    m = placed(at, rotation(x=-0.12, z=0.1))

    def puffed(u, v):
        a, e = np.asarray(u, float) * TURN, (np.asarray(v, float) - 0.5) * np.pi
        k = np.abs(((a / TURN * 5 + 0.5) % 1) - 0.5) * 2
        r = mix(0.182, 0.086, smooth(0, 1, k) * 0.5 + 0.5 * k)
        c = np.cos(e) ** 0.8
        return np.stack([np.sin(a) * r * c, np.cos(a) * r * c, np.sin(e) * 0.062 * (1 - 0.25 * k * 0)], -1)
    knit = lambda s: wool.knit(s.p[..., 0] / 0.02, s.p[..., 1] / 0.016, 0.0075)
    fig.add('Star', moved(puffed, m), (30, 10), only('Star'), lambda s: wool.hues(rgb('#ffd05a'), s.p, 0.07) * mix(0.62, 1.12, np.clip(s.high / 0.007, 0, 1))[..., None], knit, flags=GLOW, density=1.3, fibres=fur(4000, 0.018, 0.0008, 0.9), counts=[(30, 10), (20, 6), (10, 4)])
