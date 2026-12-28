"""The horse of the toy carriage: a stuffed animal of caramel felt with thick legs, socks of combed wool, a mane of yarn, a knitted blanket and a collar with bells.
Its bones are those of the horse of the city, see src/globe/felt/heroes/carriage/bones.js, so the legs go through the same joints. The reins and the shafts belong to this figure too."""
import numpy as np
import parts
import wool
from kit import GLOSS, METAL
from parts import HALF, along_edge, fur, only
from shape import TURN, ball, bar, cut, egg, frame, join, keyed, lathe, layers, mix, moved, noise, placed, radial, rgb, rotation, smooth, spline, tube, unit, vec
from tractor import grain, painted, tin

CARAMEL, GOLD, BROWN, CREAM, RED, TEAL, MUSTARD = '#c47f45', '#e0a866', '#6e4128', '#f6ead3', '#b52f33', '#2c7478', '#e3a534'
LEATHER, BRASS = '#5a3020', '#f2c24c'
# The body from the breast to the tail: [z, height of the middle, half width, half height].
TRUNK = [[0.33, 1.2, 0.0, 0.0], [0.315, 1.2, 0.12, 0.12], [0.25, 1.195, 0.215, 0.22], [0.1, 1.19, 0.295, 0.305], [-0.15, 1.175, 0.33, 0.345], [-0.5, 1.15, 0.34, 0.36], [-0.85, 1.155, 0.345, 0.355], [-1.2, 1.19, 0.345, 0.34], [-1.45, 1.205, 0.29, 0.29], [-1.6, 1.21, 0.185, 0.19], [-1.655, 1.21, 0.08, 0.085], [-1.665, 1.21, 0.0, 0.0]]
ROWS = np.array(TRUNK[::-1])


def on(z, a, lift=0.0):
    """A place on the body. The angle 0 is the back, and HALF is the left side."""
    c, w, h = np.moveaxis(keyed(ROWS, z), -1, 0)
    return np.stack([np.sin(a) * (w + lift), c + np.cos(a) * (h + lift), np.asarray(z, float) + 0 * a], -1)


def back_bones(p):
    k = smooth(-0.95, -0.2, p[:, 2])
    return {'Pelvis': 1 - k, 'Chest': k}


def chain(points, names, wide):
    """Shares along a line of joints: each bone goes from its joint to the next one, with a soft change of the half width `wide`."""
    at = np.array(points, float)

    def f(p):
        out, rest = {}, np.ones(len(p))
        for i in range(len(names) - 1, 0, -1):
            way = unit(unit(at[i] - at[i - 1]) + unit(at[i + 1] - at[i]))
            k = smooth(-wide, wide, (p - at[i]) @ way) * rest
            out[names[i]] = k
            rest = rest - k
        return {names[0]: rest, **out}
    return f


def make(fig):
    trunk(fig)
    neck_and_head(fig)
    legs(fig)
    mane(fig)
    tail(fig)
    blanket(fig)
    harness(fig)
    reins(fig)
    shafts(fig)


def hide(p):
    """Caramel with pale apples on the hips, darker below."""
    n = noise(p, 0.17, 12) + 0.35 * noise(p, 0.06, 13)
    apples = smooth(0.3, 0.52, n) * smooth(0.95, 1.2, p[..., 1])
    c = mix(rgb(CARAMEL), rgb(GOLD), (0.75 * apples)[..., None])
    return wool.hues(c, p, 0.13)


felt = lambda s: wool.felt(s.p, 0.0028)


def trunk(fig):
    z = np.array([r[0] for r in TRUNK])
    steps = np.concatenate([[0], np.cumsum(np.hypot(np.diff(z), np.diff([r[2] for r in TRUNK])))])
    keys = np.column_stack([steps / steps[-1], z])

    def shape(u, v):
        return on(keyed(keys, v)[..., 0], (np.asarray(u, float) - 0.5) * TURN)
    flow = lambda p: np.broadcast_to(vec(0, -0.5, -1), p.shape)
    piece = fig.add('Body', shape, (26, 17), back_bones, lambda s: hide(s.p), felt, fibres=fur(30000, 0.02, 0.001, 0.94, flow), density=0.62, counts=[(26, 17), (14, 9), (9, 5)])
    # The two halves are sewn together.
    line = np.linspace(0.29, -1.6, 80)
    for a in (0.0, np.pi):
        points = on(line, 0 * line + a, 0.003)
        piece.extra.append(along_edge(points, 0.03, 0.04, np.broadcast_to(vec(0, np.cos(a), 0), points.shape), 0.003, CREAM))


def neck_and_head(fig):
    j = fig.joints
    path = [[0, 1.12, -0.12], [0, 1.36, 0.1], [0, 1.6, 0.285], [0, 1.83, 0.44], [0, 1.9, 0.49]]
    bones = chain([j['Chest'], j['Neck1'], j['Neck2'], j['Head'], j['Head'] + [0, 0.2, 0.1]], ['Chest', 'Neck1', 'Neck2', 'Head'], 0.11)
    fig.neck, fig.path = bones, path
    shape = tube(path, [[0, 0.27], [0.35, 0.235], [0.7, 0.172], [1, 0.15]], flat=1.22, up=(0, 0.75, -0.66), round_ends=False)
    fig.throat = shape
    down = lambda p: np.broadcast_to(vec(0, -1, -0.3), p.shape)
    fig.add('Neck', shape, (20, 9), bones, lambda s: hide(s.p), felt, fibres=fur(12000, 0.02, 0.001, 0.94, down), density=0.75, counts=[(20, 9), (11, 5), (7, 3)])

    c = vec(0, 1.8, 0.6)
    solid = egg((0, 1.875, 0.55), (0.165, 0.175, 0.19))
    # The nose is long, and its end is wide and soft.
    solid = join(solid, bar((0, 1.79, 0.66), (0, 1.63, 0.87), 0.125, 0.112), 0.09)
    solid = join(solid, egg((0.004, 1.605, 0.905), (0.142, 0.118, 0.13)), 0.05)
    for s in (1, -1):
        solid = join(solid, egg((0.085 * s, 1.745, 0.6), (0.085, 0.11, 0.115)), 0.05)
        solid = join(solid, bar((0.075 * s, 1.935, 0.67), (0.135 * s, 1.93, 0.6), 0.03, 0.028), 0.05)
        solid = cut(solid, egg((0.062 * s, 1.665, 1.02), (0.02, 0.03, 0.028)), 0.018)

    def tone(s, a, e):
        x, y, z = np.abs(s.p[..., 0]), s.p[..., 1], s.p[..., 2]
        n = layers(s.p, 0.035, 4)
        base = hide(s.p)
        # A white blaze, a pale soft nose, and pink cheeks.
        # The front of the face goes down along this line.
        t = (z - 0.62) * 0.77 - (y - 1.8) * 0.64
        front = (y - 1.8) * 0.77 + (z - 0.62) * 0.64
        blaze = smooth(0.012, -0.012, x - 0.035 - 0.018 * np.sin(t * 9 + 2) + 0.012 * n) * smooth(0.03, 0.09, front)
        nose = smooth(0.2, 0.27, t + 0.03 * n)
        cheek = np.exp(-((y - 1.735) / 0.045) ** 2 - ((z - 0.665) / 0.05) ** 2) * smooth(0.08, 0.13, x)
        col = mix(base, rgb('#e98e6e'), (0.6 * cheek)[..., None])
        col = mix(col, rgb('#eccfae'), nose[..., None])
        col = mix(col, rgb(CREAM), blaze[..., None])
        hole = np.minimum(np.linalg.norm((s.p - vec(0.062, 1.665, 1.018)) / [0.02, 0.028, 0.03], axis=-1), np.linalg.norm((s.p - vec(-0.062, 1.665, 1.018)) / [0.02, 0.028, 0.03], axis=-1))
        return mix(col, rgb('#5a2f22'), (0.9 * smooth(1.15, 0.8, hole))[..., None])
    mouth = [(0, 1.56, 1.02), (0.045, 1.54, 1.0), (0.095, 1.545, 0.95), (0.132, 1.575, 0.88), (0.142, 1.61, 0.84)]
    flow = lambda p: np.broadcast_to(vec(0, -0.6, 0.6), p.shape)
    face = parts.animal_head(fig, solid, c, mouth, dict(az=1.02, el=0.36, r=0.05, open_=0.62, tilt=-0.12, low=-0.7, sink=0.12, look=(0.06, 0.02), hole=0.44), tone, CARAMEL, low=-1.4, high=1.4, fuzz=(30000, 0.018), iris='#7a4320', groove=(0.008, 0.017), counts=((36, 24), (18, 12), (11, 7)), flow=flow)
    fig.face = face
    lashes(fig, face)
    for s in (1, -1):
        ear(fig, s)


def lashes(fig, face):
    for s in (1, -1):
        m = face.frame(1.02 * s, 0.36)
        for i, x in enumerate((-0.6, -0.1, 0.4)):
            root = m[:3, 3] + vec(0.05 * np.sin(x) + 0.012 * s, 0.016, 0.022 + 0.02 * np.cos(x))
            t = np.linspace(0, 1, 5)[:, None]
            fig.lock(root + vec(0.026 * s, 0.004 + 0.006 * i, 0.03) * t + vec(0, 0.016, 0) * t ** 2, np.broadcast_to(vec(0, 0.7, 0.7), (5, 3)), 0.009, rgb('#2a150e'), only('Head'), levels=(0,))


def ear(fig, side):
    """A leaf of felt with a fold. Its bone is at its root."""
    name = 'LR'[side < 0]
    root = vec(0.085 * side, 1.985, 0.505)
    up = unit(vec(0.3 * side, 1, 0.05))
    out = unit(vec(0.45 * side, -0.05, 1))
    across = unit(np.cross(up, out))

    def at(x, t, lift):
        w = 0.074 * np.sin(np.clip(0.22 + 0.78 * t, 0, 1) * np.pi) ** 0.8 + 0.003
        return root + up * (t * 0.195)[..., None] + across * (x * w)[..., None] + out * (0.05 * x * x * (1 - 0.6 * t) + 0.02 * np.sin(t * 2.6) + lift)[..., None]
    inner = lambda s: (s.u < 0.74) & (np.abs(s.u / 0.37 - 1) < 0.62) & (s.v < 0.86)
    flow = lambda p: np.broadcast_to(up, p.shape)
    fig.add('Ear' + name, parts.slab(at, 0.026, 0.16), (12, 8), only(name + 'Ear'), lambda s: np.where(inner(s)[..., None], wool.hues(rgb('#efb796'), s.p, 0.1), hide(s.p)), lambda s: wool.felt(s.p, 0.0016), fibres=fur(3000, 0.019, 0.0009, 0.92, flow), density=0.8, open_cage=0.8, counts=[(12, 8), (7, 5), (5, 3)])


def legs(fig):
    j = fig.joints
    down = lambda p: np.broadcast_to(vec(0, -1, 0), p.shape)
    dark = lambda s: mix(rgb(BROWN), hide(s.p), smooth(0.42, 0.72, s.p[..., 1] + 0.04 * layers(s.p, 0.06, 5))[..., None])
    fore = [j[n] for n in ('LBlade', 'LArm', 'LForearm', 'LCannon', 'LHoof')]
    hind = [j[n] for n in ('LThigh', 'LShank', 'LShin', 'LHeel')]
    for name, joints, names, path, rows in (
        ('Fore', fore, ['LBlade', 'LArm', 'LForearm', 'LCannon', 'LHoof'], [[0.17, 1.27, -0.03], [0.2, 1.08, 0.085], [0.212, 0.88, 0.0], [0.225, 0.51, -0.015], [0.225, 0.2, -0.045], [0.225, 0.08, -0.01]], [[0, 0.13], [0.17, 0.17], [0.34, 0.145], [0.62, 0.108], [0.72, 0.105], [0.85, 0.09], [1, 0.092]]),
        ('Hind', hind, ['LThigh', 'LShank', 'LShin', 'LHeel'], [[0.17, 1.28, -1.19], [0.205, 1.03, -1.16], [0.212, 0.85, -1.32], [0.212, 0.66, -1.5], [0.214, 0.42, -1.555], [0.212, 0.2, -1.575], [0.212, 0.08, -1.54]], [[0, 0.17], [0.2, 0.195], [0.38, 0.155], [0.56, 0.114], [0.72, 0.098], [0.85, 0.09], [1, 0.092]])):
        bones = chain([*joints, joints[-1] + vec(0, -0.17, 0.05)], names, 0.075)
        limb = tube(path, rows, up=(1, 0, 0), flat=0.86, round_ends=False)
        piece = fig.add(name, limb, (15, 16), bones, dark, felt, both=True, fibres=fur(9000, 0.02, 0.001, 0.94, down), density=0.62, counts=[(15, 16), (9, 9), (6, 6)])
        # The outer side has the seam of a stuffed animal.
        v = np.linspace(0.3, 0.8, 40)
        seam, rim = limb(0 * v, v), limb(0 * v, v) - tube(path, 1e-5, up=(1, 0, 0), round_ends=False)(0 * v, v)
        piece.extra.append(along_edge(seam + unit(rim) * 0.003, 0.024, 0.036, unit(rim), 0.0028, CREAM))
        c = joints[-1]
        foot(fig, name, c, names[-2], names[-1], 0.045 if name == 'Fore' else 0.05)


def foot(fig, name, c, above, hoof, ahead):
    """A hoof of dark felt below a bell of long white wool."""
    x, z = c[0], c[2]
    share = lambda p: {above: smooth(0.17, 0.27, p[:, 1]), hoof: 1 - smooth(0.17, 0.27, p[:, 1])}
    rows = [[0.0, 0.0, 0.0], [0.0, 0.105, 0.115], [0.012, 0.118, 0.13], [0.06, 0.112, 0.124], [0.12, 0.09, 0.1], [0.13, 0.0, 0.0]]
    band = lambda s: np.where((s.p[..., 1] < 0.022)[..., None], rgb('#2c1c16'), wool.hues(rgb('#4c2f22'), s.p, 0.14))
    fig.add(name + 'Hoof', moved(lathe(rows), placed((x, 0, z + ahead))), (16, 5), only(hoof), band, lambda s: wool.felt(s.p, 0.0018), both=True, density=0.55, counts=[(16, 5), (9, 3), (6, 3)])
    # The wool hangs in points, longer behind.
    def hang(p, a, v):
        low = smooth(0.35, 0.0, v)
        out = 0.012 * np.sin(a * 7 + v * 3) * low
        return p + np.stack([np.sin(a) * out, -0.018 * np.sin(a * 5 + 1) * low - 0.02 * low * (1 - np.cos(a)) / 2, np.cos(a) * out - 0.02 * low * (1 - np.cos(a)) / 2], -1)
    bell = lathe([[0.055, 0.128, 0.142, 0.03], [0.062, 0.142, 0.158, 0.026], [0.12, 0.136, 0.146, 0.018], [0.2, 0.118, 0.12, 0.004], [0.28, 0.104, 0.106, 0], [0.33, 0.088, 0.09, 0]], hang)
    locks = lambda s: 0.009 * layers(np.stack([s.u * s.around, s.along * 0.22], -1), 0.04, 4, 3)
    white = lambda s: wool.hues(rgb(CREAM), s.p, 0.08) * mix(0.8, 1.06, smooth(-0.006, 0.006, s.high))[..., None]
    flow = lambda p: unit((p - vec(x, 0, z)) * [1, 0, 1]) * 0.45 + vec(0, -1, 0)
    fig.add(name + 'Sock', moved(bell, placed((x, 0, z))), (18, 7), share, white, locks, both=True, closed=True, fibres=fur(9000, 0.05, 0.0011, 0.72, flow, 0.3, 0.12), density=0.8, counts=[(18, 7), (10, 4), (7, 3)])


def strands(count, turns, deep=0.009):
    """The relief of a bundle of yarn that is twisted a little."""
    def f(s):
        k = s.u * count + s.v * turns
        x = (k - np.floor(k) - 0.5) * 2
        ply = np.abs(np.sin((s.along / 0.022 + x * 0.45) * np.pi)) ** 0.8
        return deep * np.sqrt(np.clip(1 - x * x, 0, 1)) * (0.74 + 0.26 * ply)
    return f


def yarn_tone(colour, deep=0.009):
    return lambda s: wool.hues(rgb(colour), s.p, 0.1) * mix(0.5, 1.08, np.clip(s.high / deep, 0, 1))[..., None]


def mane(fig):
    """Thick bundles of yarn fall to the left and some to the right, and three lie on the forehead."""
    r = np.random.default_rng(4)
    crest = lambda k: spline(np.array(fig.path), np.array(k))
    n = 13
    for i in range(n):
        k = mix(0.3, 0.985, i / (n - 1))
        c = crest(k)
        way = unit(crest(min(1, k + 0.02)) - crest(k - 0.02))
        back = unit(vec(0, 0.75, -0.66) - way * way.dot(vec(0, 0.75, -0.66)))
        size = keyed([[0, 0.27], [0.35, 0.235], [0.7, 0.172], [1, 0.15]], np.array(k))[0]
        side = -1 if i % 4 == 2 else 1
        long = mix(0.36, 0.27, i / n) * r.uniform(0.9, 1.12) * (0.7 if side < 0 else 1)
        top = c + back * (size * 1.22 + 0.012)
        edge = c + back * size * 0.75 + vec(side * (size * 0.86 + 0.02), 0, 0)
        points = [top - vec(side * 0.05, 0.02, 0), top + vec(side * 0.02, 0.028, 0), edge + vec(0, 0.02, 0), edge + vec(side * 0.03, -long * 0.55, 0.02 * r.uniform(-1, 1)), edge + vec(side * r.uniform(0.0, 0.03), -long, 0.035 * r.uniform(-1, 1))]
        share = {b: w[0] for b, w in fig.neck(c[None]).items()}
        bones = lambda p, share=share: {b: np.full(len(p), w) for b, w in share.items()}
        lock = tube(points, [[0, 0.03], [0.25, 0.043], [0.6, 0.047], [0.88, 0.036], [1, 0.012]], flat=0.62, up=(side * 0.2, 1, 0.1))
        fig.add(f'Mane{i}', lock, (8, 8), bones, yarn_tone(CREAM if i % 3 else '#f0d9b0'), strands(7, 1.4 * side), density=0.62, counts=[(8, 8), (5, 5), (4, 3)])
    for i, (x, end) in enumerate(((-0.02, (-0.075, 1.94, 0.735)), (0.03, (0.05, 1.905, 0.765)), (0.005, (-0.01, 1.875, 0.79)))):
        points = [[x, 2.03, 0.47], [x * 1.5, 2.075, 0.54], [mix(x, end[0], 0.5), 2.03, 0.665], [end[0], end[1] + 0.05, end[2] - 0.012], list(end)]
        fig.add(f'Forelock{i}', tube(points, [[0, 0.028], [0.35, 0.04], [0.75, 0.034], [1, 0.01]], flat=0.62, up=(0, 0.6, 0.8)), (8, 8), only('Head'), yarn_tone(CREAM if i else '#f0d9b0'), strands(7, 1.2), density=0.7, counts=[(8, 8), (5, 5), (4, 3)])


def tail(fig):
    j = fig.joints
    bones = chain([j['Pelvis'] + [0, 0, -0.6], j['Tail1'], j['Tail2'], j['Tail3'], j['Tail3'] + [0, -0.4, 0]], ['Pelvis', 'Tail1', 'Tail2', 'Tail3'], 0.1)
    for i, (dx, dz, long, r) in enumerate(((0.0, 0.0, 0.0, 0.085), (0.055, 0.035, 0.07, 0.06), (-0.055, 0.03, 0.03, 0.06))):
        path = [[dx * 0.2, 1.4, -1.56], [dx * 0.5, 1.405, -1.665 + dz * 0.3], [dx, 1.2, -1.735 + dz], [dx * 1.5, 0.87, -1.75 + dz], [dx * 1.3, 0.6, -1.735 + dz], [dx * 0.8, 0.44 + long, -1.71 + dz]]
        fig.add(f'Tail{i}', tube(path, [[0, 0.035], [0.18, r * 0.62], [0.45, r], [0.75, r * 1.05], [0.93, r * 0.6], [1, 0.014]], flat=0.85, up=(1, 0, 0)), (11, 13), bones, yarn_tone(CREAM if i != 1 else '#f0d9b0'), strands(10, 2.0 + i), density=0.7, counts=[(11, 13), (6, 7), (4, 4)])
    # A red bow holds it together.
    ring = np.linspace(0, TURN, 17)
    own = only('Tail1')
    c = vec(0, 1.3, -1.7)
    fig.add('TailTie', tube(np.stack([np.sin(ring) * 0.066, 0 * ring, np.cos(ring) * 0.06], -1) + c, 0.018, up=(0, 1, 0), round_ends=False), (7, 14), own, wool.yarn(rgb(RED)), lambda s: 0.003 * np.abs(np.sin((s.along / 0.02 + s.u) * TURN)), density=0.7, levels=(0, 1), counts=[(7, 14), (4, 8), (3, 6)])
    for s in (1, -1):
        loop = [c + p for p in (vec(0, 0, -0.07), vec(0.07 * s, 0.055, -0.09), vec(0.15 * s, 0.035, -0.085), vec(0.13 * s, -0.035, -0.085), vec(0.05 * s, -0.012, -0.085), vec(0, 0, -0.07))]
        fig.add('Bow' + 'LR'[s < 0], tube(loop, 0.02, flat=1.5, up=(0, 0, 1)), (7, 10), own, wool.yarn(rgb(RED)), lambda s: wool.knit(s.v * s.long / 0.014, s.u * s.around / 0.012, 0.004), density=0.8, levels=(0, 1), counts=[(7, 10), (4, 7), (3, 5)])


def star(x, y):
    """The eight-pointed star of Estonian mittens, around 0. Each petal is a slanting block between an axis and a diagonal."""
    a, b = np.abs(x), np.abs(y)
    low, high = np.minimum(a, b), np.maximum(a, b)
    return (low > 0) & (low <= 3) & (high > low) & (high - low <= 3)


Z0, Z1, WIDE = -1.47, -0.47, 1.72


def blanket(fig):
    """Knitted, with a row of stars on each side. It lies on the back and hangs over the ribs."""
    # Stitches for a metre along the horse and rows around it.
    n, rows, round_ = 58, 66, 1.12

    def at(x, t, lift):
        a = x * WIDE
        z = mix(Z0, Z1, t)
        hang = 0.018 * smooth(0.75, 1.0, np.abs(x)) * np.sin(z * 17 + np.sign(x))
        return on(z, a, 0.016 + lift + hang + 0.008 * smooth(0.6, 0.0, np.abs(x)))

    def pattern(s):
        outside = s.u < 0.74
        x = s.u / 0.74 * 2 - 1
        up = np.floor((1 - np.abs(x)) * round_ * WIDE / 1.92 * rows - 0.35 * np.abs(s.v * n - np.floor(s.v * n) - 0.5))
        col = np.floor(s.v * n)
        motif = col % 14 - 7
        c = np.broadcast_to(rgb(RED), s.p.shape)
        band = lambda a, b: ((up >= a) & (up < b))[..., None]
        c = np.where(band(0, 3), rgb(TEAL), c)
        c = np.where(band(3, 5), rgb(CREAM), c)
        c = np.where(band(7, 22) & star(motif, up - 14)[..., None], rgb(CREAM), c)
        c = np.where(band(12, 17) & (np.abs(np.abs(motif) - 7) + np.abs(up - 14) <= 1)[..., None], rgb(MUSTARD), c)
        c = np.where(band(24, 26), rgb(CREAM), c)
        c = np.where(band(26, 31), np.where(((col + up) % 4 < 2)[..., None], rgb(TEAL), rgb(MUSTARD)), c)
        c = np.where(band(31, 33), rgb(CREAM), c)
        edge = np.minimum(s.v, 1 - s.v) * n < 3
        c = np.where(edge[..., None], rgb(TEAL), c)
        return np.where(outside[..., None], c, rgb(RED))
    stitch = lambda s: wool.knit(s.v * n, s.u / 0.74 * 2 * round_ * WIDE / 1.92 * rows, 0.0075)
    cloth = parts.slab(at, 0.02, 0.04)
    # Its columns go around the horse, so v is along the back.
    piece = fig.add('Blanket', cloth, (24, 15), back_bones, wool.yarn(pattern, 0.06, 0.6), stitch, density=1.0, open_cage=0.8, counts=[(24, 15), (13, 8), (9, 4)])
    for side in (1, -1):
        for i, z in enumerate((Z0 + 0.02, Z1 - 0.02)):
            p = on(np.array(z), np.array(side * (WIDE + 0.1)), 0.035)
            fig.add(f'Pompon{i}' + 'LR'[side < 0], ball(p, 0.05), (10, 6), back_bones, lambda s: wool.hues(rgb(MUSTARD), s.p, 0.14), lambda s: 0.005 * layers(s.p, 0.018, 7, 3), fibres=dict(count=2600, long=0.02, thick=0.0022, lie=0.0, flow=None, curl=1, tint=0.2, seed=3, lift=0.006), density=0.6, counts=[(10, 6), (6, 4), (4, 3)])


leather = lambda s: wool.hues(rgb(LEATHER), s.p, 0.16)


def strap(fig, name, points, out, wide, bones, colour=RED, low=(8, 12), counts=None, thick=0.012, **more):
    """A flat band along points, with stitches along both edges. `out` are the directions away from the horse."""
    points, out = np.asarray(points, float), np.asarray(out, float)
    t = np.linspace(0, 1, len(points))
    take = lambda rows, v: np.stack([np.interp(v, t, rows[:, k]) for k in range(3)], -1)
    way = unit(np.gradient(points, axis=0))
    side = unit(np.cross(way, out))
    at = lambda x, v, lift: take(points, v) + take(side, v) * (x * wide / 2)[..., None] + take(unit(np.cross(side, way)), v) * lift[..., None]
    piece = fig.add(name, parts.slab(at, thick, 0.2), low, bones, lambda s: wool.hues(rgb(colour), s.p, 0.13), lambda s: wool.felt(s.p, 0.0012), density=0.7, open_cage=0.6, counts=counts or [(6, low[1]), (4, max(3, low[1] // 2)), (3, max(2, low[1] // 4))], **more)
    up = unit(np.cross(side, way))
    for s in (1, -1):
        piece.extra.append(parts.running(points + side * s * wide * 0.36 + up * thick, up, 0.012, 0.01, 0.0018, CREAM))
    return piece


def harness(fig):
    chest = only('Chest')
    # The collar is a thick ring of quilted felt before the shoulders.
    a = np.linspace(0, TURN, 33)
    ring = np.stack([np.sin(a) * (0.265 + 0.03 * np.cos(a) ** 2 * (np.cos(a) < 0)), 1.27 + 0.37 * np.cos(a), 0.165 - 0.135 * np.cos(a) + 0.03 * np.sin(a) ** 2], -1)
    knots = lambda s: -0.008 * np.exp(-(((s.v * 22) % 1 - 0.5) / 0.09) ** 2)
    stripe = lambda s: np.where((np.floor(s.v * 22 + 0.5) % 2 == 0)[..., None], wool.hues(rgb(RED), s.p, 0.12), wool.hues(rgb('#8f2028'), s.p, 0.12))
    fig.add('Collar', tube(ring, 0.062, up=(0, 0, 1), round_ends=False), (12, 34), chest, stripe, lambda s: wool.felt(s.p, 0.002) + knots(s), density=0.75, counts=[(12, 32), (7, 17), (5, 10)])
    # Round bells below, and one on each side.
    bells = []
    for b in np.array([-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35]) + np.pi:
        p = np.array([np.interp(b, a, ring[:, k]) for k in range(3)])
        bells.append((placed(p + unit(vec(np.sin(b) * 0.4, -0.3, 1)) * 0.075, rotation(z=0.3 * np.sin(b * 5))), 'Chest'))
    bell = lathe([[-0.037, 0.0], [-0.034, 0.014], [-0.02, 0.031], [-0.002, 0.036], [0.003, 0.039], [0.008, 0.036], [0.024, 0.027], [0.036, 0.01], [0.046, 0.008], [0.05, 0.0]])
    slot = lambda s: np.where((np.abs(s.p[..., 0]) < 0.0045)[..., None] & (s.p[..., 1] < -0.004)[..., None], 0.12, 1.0)
    fig.add('Bells', bell, (12, 8), None, lambda s: tin(BRASS)(s) * slot(s), copies=bells, flags=METAL, density=1.0, counts=[(12, 8), (7, 5), (5, 3)])
    # A belt with a small saddle, which carries the shafts.
    z = -0.4
    a = np.linspace(-np.pi, np.pi, 41)
    belt = on(0 * a + z, a, 0.012)
    out = unit(on(0 * a + z, a, 0.05) - belt)
    strap(fig, 'Girth', belt, out, 0.07, back_bones, LEATHER, low=(6, 30))
    a = np.linspace(-0.62, 0.62, 13)
    pad = on(0 * a + z, a, 0.03)
    strap(fig, 'Saddle', pad, unit(on(0 * a + z, a, 0.08) - pad), 0.15, back_bones, RED, low=(6, 10), thick=0.03)
    # From the collar to the shafts.
    z = np.linspace(0.08, -1.0, 15)
    for s in (1, -1):
        k = s * (HALF + 0.42 - 0.08 * smooth(-0.4, 0.1, z))
        line = on(z, k, 0.03)
        strap(fig, 'Trace' + 'LR'[s < 0], line, unit(on(z, k, 0.06) - line), 0.04, back_bones, LEATHER, low=(5, 9), levels=(0, 1))
        c = vec(0.385 * s, 1.0, -0.4)
        b = np.linspace(0, TURN, 13)
        fig.add('Tug' + 'LR'[s < 0], tube(np.stack([0 * b + 0.0, np.cos(b) * 0.05, np.sin(b) * 0.05], -1) + c, 0.013, up=(1, 0, 0), round_ends=False), (6, 12), back_bones, tin(BRASS), density=0.5, flags=METAL, levels=(0, 1), counts=[(6, 12), (4, 7), (3, 5)])
    bridle(fig)


def bridle(fig):
    head, face = only('Head'), fig.face
    a = np.linspace(-np.pi, np.pi, 25)
    # The noseband lies in a plane across the nose.
    middle, way = vec(0, 1.69, 0.79), unit(vec(0, -0.62, 0.78))
    x_, y_ = vec(1, 0, 0), np.cross(way, vec(1, 0, 0))
    out = np.sin(a)[:, None] * x_ + np.cos(a)[:, None] * y_
    band = radial(face.solid, middle).along(out)
    strap(fig, 'Noseband', band + out * 0.008, out, 0.034, head, RED, low=(5, 20), levels=(0, 1, 2))
    for s in (1, -1):
        ends = [face.surface.along(vec(*p) - face.centre) for p in ((0.13 * s, 1.965, 0.5), (0.2 * s, 1.86, 0.5), (0.2 * s, 1.75, 0.62), (0.18 * s, 1.68, 0.74), (0.16 * s, 1.625, 0.835))]
        t = np.linspace(0, 1, 13)
        line = np.array([face.surface.along(p - face.centre) for p in spline(np.array(ends), t)])
        o = unit((line - vec(0, 1.76, 0.66)) * [1, 0.25, 0.25])
        strap(fig, 'Cheek' + 'LR'[s < 0], line + o * 0.007, o, 0.028, head, RED, low=(5, 11), levels=(0, 1))
        p = line[-1] + o[-1] * 0.012
        b = np.linspace(0, TURN, 15)
        fig.add('Bit' + 'LR'[s < 0], tube(p + np.stack([0 * b, np.cos(b) * 0.034, np.sin(b) * 0.034], -1), 0.009, up=(1, 0, 0), round_ends=False), (6, 13), head, tin(BRASS), density=0.6, flags=METAL, levels=(0, 1), counts=[(6, 13), (4, 8), (3, 5)])
        if s > 0:
            fig.bit = p
        parts.add_button(fig, 'Rosette' + 'LR'[s < 0], frame(line[1] + o[1] * 0.012, o[1]), 0.03, head, MUSTARD)
    # A plume between the ears, as on a horse of a circus.
    base = vec(0, 2.05, 0.475)
    fig.add('Plume', ball(base + [0, 0.055, 0], 0.072), (12, 8), head, lambda s: wool.hues(rgb(RED), s.p, 0.16), lambda s: 0.007 * layers(s.p, 0.025, 7, 3), fibres=dict(count=5200, long=0.03, thick=0.0024, lie=0.0, flow=None, curl=1, tint=0.2, seed=7, lift=0.009), density=0.8, counts=[(12, 8), (7, 5), (5, 3)])


def reins(fig):
    """Two straight cords: from the bit to a ring on the collar, over the saddle, and to the hands."""
    hands = fig.joints['Hands']
    for s in (1, -1):
        bit = fig.bit * [s, 1, 1] + vec(0.012 * s, 0, -0.03)
        ring, saddle = vec(0.272 * s, 1.5, 0.12), vec(0.17 * s, 1.6, -0.4)
        end = hands + vec(0.044 * s, 0, 0)
        for i, (p, q, first, last) in enumerate(((bit, ring, 'Head', 'Chest'), (ring, saddle, 'Chest', 'Chest'), (saddle, end, 'Chest', 'Hands'))):
            def shares(x, p=p, q=q, first=first, last=last):
                t = np.clip((x - p) @ (q - p) / ((q - p) @ (q - p)), 0, 1)
                return {first: 1 - t, last: t} if first != last else {first: 1 + 0 * t}
            fig.add(f'Rein{i}' + 'LR'[s < 0], tube([p, mix(p, q, 0.5), q], 0.0095, up=(0, 1, 0.01), round_ends=False), (5, 6), shares, leather, lambda s: 0.0015 * np.abs(np.sin((s.along / 0.02 + s.u) * TURN)), density=0.4, levels=(0, 1), counts=[(5, 7), (3, 4), (3, 2)])
        for i, p in enumerate((ring, saddle)):
            fig.add(f'Ring{i}' + 'LR'[s < 0], ball(p, 0.026), (8, 5), only('Chest'), tin(BRASS), flags=METAL, density=0.5, levels=(0, 1), counts=[(8, 5), (5, 3), (3, 2)])


def shafts(fig):
    """Two bent poles with red and cream stripes. They end in the brass rings of the belt."""
    c, own = fig.joints['Shafts'], only('Shafts')
    reach = 2.59

    def tone(s):
        z = s.p[..., 2]
        t, _ = painted(CREAM, pattern=lambda q: np.where((((z * 5 + s.u) % 1) < 0.5)[..., None] & (z > c[2] + 1.0)[..., None], rgb(CREAM), rgb(RED)), seed=71, chips=1.05)
        return t(s)
    relief = painted(CREAM, seed=71)[1]
    pole = tube([c + p for p in (vec(0.43, 0, 0), vec(0.452, 0.0, 0.5), vec(0.43, 0.035, 1.2), vec(0.4, 0.01, reach - 0.4), vec(0.385, 0, reach + 0.06))], [[0, 0.042], [0.5, 0.036], [1, 0.03]])
    fig.add('Shaft', pole, (9, 14), own, tone, relief, both=True, flags=GLOSS, density=0.6, counts=[(9, 14), (6, 7), (4, 4)])
    knob = ball(c + vec(0.383, 0, reach + 0.08), 0.042)
    fig.add('ShaftKnob', knob, (10, 6), own, *painted(MUSTARD, seed=72), both=True, flags=GLOSS, density=0.6, counts=[(10, 6), (6, 4), (4, 3)])
    fig.add('Cross', tube([c + vec(-0.44, 0.0, 0.2), c + vec(0, 0.0, 0.2), c + vec(0.44, 0.0, 0.2)], 0.032), (8, 4), own, lambda s: grain(s, way=(6, 1, 1)), lambda s: 0.0012 * noise(s.p, 0.05, 3), density=0.5, counts=[(8, 4), (5, 2), (4, 1)])
