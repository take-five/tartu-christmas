"""The squirrel that steals glass balls: a round body of russet wool, a pale belly, high tufts on its ears, two large teeth, and a tail of combed wool that is as high as itself.
Its bones are in src/globe/path/scenes/bones.js. Its paws are before its chest, where it holds a ball."""
import numpy as np
import parts
import wool
from parts import HALF, Wrap, along, angles, fur, only
from shape import TURN, Creases, ball, bar, egg, join, lathe, layers, mix, moved, noise, rgb, scattered, smooth, tube, unit, vec

RUSSET, BROWN, CREAM, DARK, GREEN, YELLOW = '#b9552a', '#7a3620', '#f6e8d0', '#3a211a', '#3f7f5c', '#ecc04a'
Y0 = 0.665


def make(fig):
    j = fig.joints
    way = unit(j['LHand'] - j['LForearm'])
    j['LFinger2'], j['LFinger01'], j['LToe0'] = j['LHand'] + way * 0.08, j['LHand'] + vec(-0.01, 0.05, 0), j['LFoot'] + vec(0.03, 0, 0.12)
    body(fig)
    legs(fig)
    arms(fig)
    head(fig)
    tail(fig)
    scarf(fig)


russet = lambda s: wool.hues(rgb(RUSSET), s.p, 0.16)
down = lambda p: np.broadcast_to(vec(0, -1, 0.1), p.shape)


def body(fig):
    rows = [[0.03, 0.0, 0.0, 0.0], [0.03, 0.12, 0.12, 0.01], [0.08, 0.19, 0.185, 0.01], [0.17, 0.218, 0.212, 0.01], [0.28, 0.196, 0.195, 0.012], [0.4, 0.15, 0.15, 0.01], [0.49, 0.118, 0.118, 0.0], [0.55, 0.09, 0.09, 0.0]]
    fig.body = Wrap(rows[1:])

    def tone(s):
        a = np.arctan2(s.p[..., 0], s.p[..., 2])
        light = smooth(0.78, 0.62, np.abs(a) + 0.07 * layers(s.p, 0.03, 5) + 0.9 * smooth(0.12, 0.02, s.p[..., 1]))
        return wool.hues(mix(mix(rgb(RUSSET), rgb(BROWN), (0.5 * smooth(2.0, 3.0, np.abs(a)))[..., None]), rgb(CREAM), light[..., None]), s.p, 0.14)
    fig.add('Body', lathe(rows), (28, 13), only('Body'), tone, lambda s: wool.felt(s.p, 0.003), fibres=fur(26000, 0.034, 0.001, 0.86, down, 0.4, 0.2), density=1.1, counts=[(28, 13), (14, 7), (8, 4)])


def legs(fig):
    j = fig.joints
    at = j['LFoot']
    # Thick thighs lie against the body, and long feet go ahead.
    shares = lambda p: {'Body': smooth(0.1, 0.17, p[:, 1]), 'LFoot': 1 - smooth(0.1, 0.17, p[:, 1])}
    fig.add('Thigh', ball(at + vec(0.075, 0.09, 0.015), (0.082, 0.125, 0.135)), (14, 9), shares, russet, lambda s: wool.felt(s.p, 0.0024), both=True, fibres=fur(9000, 0.03, 0.001, 0.86, down, 0.4, 0.2), density=0.9, counts=[(14, 9), (7, 5), (5, 3)])
    foot = tube([at + vec(0.02, -0.03, -0.06), at + vec(0.025, -0.032, 0.06), at + vec(0.045, -0.034, 0.21)], [[0, 0.04], [0.5, 0.05], [0.85, 0.052], [1, 0.035]], flat=0.78, up=(0, 1, 0))
    toes = lambda s: wool.felt(s.p, 0.0016) - 0.007 * smooth(0.82, 0.9, s.v) * np.exp(-(((s.u * 9) % 1 - 0.5) / 0.14) ** 2)
    fig.add('Foot', foot, (12, 9), only('LFoot'), lambda s: wool.hues(rgb(BROWN), s.p, 0.16), toes, both=True, fibres=fur(3500, 0.018, 0.0009, 0.92, lambda p: np.broadcast_to(vec(0, 0, 1), p.shape)), density=0.8, counts=[(12, 9), (6, 4), (4, 2)])


def arms(fig):
    j = fig.joints
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']

    def shares(p):
        t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        fore = smooth(-0.03, 0.03, (p - b) @ unit(unit(c - b) + unit(b - a)))
        own = smooth(0.0, 0.35, t)
        own = np.maximum(own, fore)
        return {'Body': 1 - own, 'LUpperArm': own * (1 - fore), 'LForearm': own * fore}
    limb = tube([a + vec(-0.03, 0.03, -0.03), mix(a, b, 0.4), b, mix(b, c, 0.55), c], [[0, 0.05], [0.3, 0.056], [0.6, 0.048], [1, 0.036]], round_ends=False)
    fig.add('Arm', limb, (11, 12), shares, russet, lambda s: wool.felt(s.p, 0.0022), both=True, fibres=fur(7000, 0.026, 0.001, 0.88, down, 0.35, 0.18), density=0.9, counts=[(11, 12), (6, 6), (4, 3)])
    m = parts.hand_frame(fig)
    dark = lambda s: wool.hues(rgb(BROWN) * 0.8, s.p, 0.15)
    mine = dict(both=True, fibres=fur(900, 0.014, 0.0008, 0.93), density=0.9)
    fig.add('Palm', moved(ball((0, 0.03, 0), (0.037, 0.045, 0.028)), m), (10, 6), only('LHand'), dark, counts=[(10, 6), (5, 3), (4, 2)], **mine)
    for i, x in enumerate((0.024, 0.0, -0.024)):
        finger = tube([[x, 0.05, 0], [x * 1.3, 0.082, -0.004], [x * 1.4, 0.104, -0.02]], [[0, 0.0145], [0.7, 0.014], [1, 0.008]])
        fig.add(f'Finger{i}', moved(finger, m), (6, 4), only('LHand'), dark, levels=(0, 1), counts=[(6, 4), (4, 2), (3, 2)], **mine)


def head(fig):
    y0, j = Y0, fig.joints
    c = vec(0, y0, 0.01)
    solid = join(egg((0, y0 + 0.03, 0.0), (0.168, 0.15, 0.16)), egg((0, y0 - 0.04, 0.02), (0.176, 0.105, 0.145)), 0.05)
    solid = join(solid, bar((0, y0 - 0.06, 0.0), (0, 0.5, 0.0), 0.095, 0.09), 0.05)
    # A short round muzzle between full cheeks.
    solid = join(solid, bar((0, y0 - 0.028, 0.1), (0.002, y0 - 0.034, 0.176), 0.07, 0.04), 0.04)
    for s in (1, -1):
        solid = join(solid, egg((0.105 * s, y0 - 0.055, 0.085), (0.078, 0.066, 0.075)), 0.035)
        solid = join(solid, egg((0.032 * s, y0 - 0.052, 0.172), (0.036, 0.029, 0.03)), 0.018)
        solid = join(solid, bar((0.06 * s, y0 + 0.108, 0.112), (0.12 * s, y0 + 0.112, 0.075), 0.022, 0.02), 0.04)

    def tone(s, a, e):
        n = layers(s.p, 0.03, 4)
        x, y, z = np.abs(s.p[..., 0]), s.p[..., 1] - y0, s.p[..., 2]
        light = smooth(0.012, -0.012, y + 0.022 - 0.16 * np.clip(x - 0.05, 0, 0.1) + 0.012 * n) * smooth(0.02, 0.06, z)
        around = np.exp(-((x - 0.098) / 0.062) ** 2 - ((y - 0.035) / 0.056) ** 2) * (z > 0)
        blush = np.exp(-((x - 0.125) / 0.034) ** 2 - ((y + 0.045) / 0.028) ** 2) * (z > 0)
        col = mix(rgb(RUSSET), rgb(BROWN), (0.4 * smooth(0.6, 1.3, e) * (1 - around))[..., None])
        col = mix(col, rgb('#f0cda0'), (0.85 * smooth(0.45, 0.7, around))[..., None])
        return mix(mix(col, rgb(CREAM), light[..., None]), rgb('#f09a80'), (0.55 * blush)[..., None])
    mouth = [(0, y0 - 0.075, 0.2), (0.022, y0 - 0.088, 0.19), (0.052, y0 - 0.082, 0.165), (0.08, y0 - 0.06, 0.145)]
    face = parts.animal_head(fig, solid, c, mouth, dict(az=0.62, el=0.21, r=0.044, open_=1.12, tilt=-0.02, low=-0.75, sink=0.0, lazy=-0.05, look=(0.0, 0.05), hole=0.62), tone, '#a34a24', iris='#5a2c14', groove=(0.006, 0.014), counts=((38, 23), (18, 11), (10, 6)))
    for piece in fig.pieces:
        if piece.name in ('LidL', 'LidR'):
            piece.bones = only(piece.name[-1] + 'Lid')
    fig.add('Nose', ball((0.002, y0 - 0.018, 0.214), (0.021, 0.016, 0.014)), (10, 6), only('Head'), '#5a2a26', flags=1, counts=[(10, 6), (6, 4), (4, 2)])
    for s in (1, -1):
        p = vec(0.0125 * s, y0 - 0.083, 0.194)
        fig.add('Tooth' + 'LR'[s < 0], tube([p + [0, 0.01, -0.006], p - [0, 0.018, 0], p - [0, 0.038, 0.002]], [[0, 0.0125], [0.8, 0.0125], [1, 0.009]], flat=0.5), (7, 4), only('Head'), lambda s: wool.hues(rgb('#fffaf0'), s.p, 0.03), flags=1, counts=[(7, 4), (4, 2), (3, 1)])
        ear(fig, face, s)
    for s in (1, -1):
        for k, (dx, dy, dz) in enumerate(((0.13, 0.03, 0.02), (0.14, -0.005, 0.02), (0.125, -0.04, 0.02))):
            root = face.surface.along(vec(0.055 * s, -0.045 - k * 0.012, 0.2))
            t = np.linspace(0, 1, 6)[:, None]
            fig.lock(root + vec(dx * s, dy, dz) * t + vec(0, -0.02, 0) * t ** 2, np.broadcast_to(vec(0, 0.3, 1), (6, 3)), 0.005, rgb('#f6e8d0'), only('Head'), levels=(0,))


def ear(fig, face, side):
    """A pointed ear with a tuft that is longer than the ear itself, as in winter."""
    name = 'LR'[side < 0]
    root = face.on(0.98 * side, 0.92, -0.012)
    lean = unit(vec(0.3 * side, 1, -0.08))
    out = unit(vec(0.35 * side, 0, 1))
    across = unit(np.cross(lean, out))

    def at(x, t, lift):
        w = 0.055 * np.sin(np.clip(mix(0.62, 1, 1 - t), 0, 1) * HALF) * (1 - t ** 2) ** 0.7 + 0.004
        return root + lean * (t * 0.14)[..., None] + across * (x * w)[..., None] + out * (0.026 * x * x * (1 - 0.5 * t) + lift - 0.01)[..., None]
    inner = lambda s: (s.u < 0.74) & (np.abs(s.u / 0.37 - 1) < 0.6) & (s.v < 0.8)
    bone = only(name + 'Ear')
    flow = lambda p: np.broadcast_to(lean, p.shape)
    fig.add('Ear' + name, parts.slab(at, 0.02, 0.16), (12, 7), bone, lambda s: np.where(inner(s)[..., None], wool.hues(rgb('#eeb08e'), s.p, 0.1), wool.hues(rgb(BROWN), s.p, 0.15)), lambda s: wool.felt(s.p, 0.0014), fibres=fur(3200, 0.024, 0.0009, 0.88, flow), density=0.9, open_cage=0.8, counts=[(12, 7), (7, 4), (4, 2)])
    tip = root + lean * 0.125
    bent = vec(0.035 * side, 0, -0.035)
    tuft = tube([tip - lean * 0.03, tip + lean * 0.05, tip + lean * 0.11 + bent * 0.4, tip + lean * 0.17 + bent], [[0, 0.02], [0.35, 0.027], [0.7, 0.017], [1, 0.002]], flat=0.7)
    fig.add('Tuft' + name, tuft, (8, 7), bone, lambda s: wool.hues(rgb(DARK), s.p, 0.22), lambda s: 0.004 * np.abs(np.sin(s.u * TURN * 4 + s.along * 20)), fibres=fur(2600, 0.045, 0.0011, 0.72, flow, 0.5, 0.25), density=0.9, counts=[(8, 7), (5, 4), (3, 3)])


def tail(fig):
    """It goes up behind the back and turns away at the top, so that its line is an S from the side. Both sides are combed away from the middle."""
    j = fig.joints
    path = [[0, 0.1, -0.12], [0, 0.13, -0.25], [0, 0.3, -0.36], [0, 0.52, -0.37], [0, 0.73, -0.32], [0, 0.88, -0.36], [0, 0.92, -0.47], [0, 0.85, -0.53]]
    rows = [[0, 0.055], [0.12, 0.09], [0.3, 0.135], [0.5, 0.162], [0.7, 0.158], [0.86, 0.118], [0.96, 0.05], [1, 0.012]]
    line = tube(path, 1e-5, round_ends=False)
    t = np.linspace(0, 1, 60)
    spine = line(0 * t, t)
    ways = unit(np.gradient(spine, axis=0))
    spots = [j['Tail0'], j['Tail1'], j['Tail2']]
    marks = [t[np.argmin(np.linalg.norm(spine - p, axis=1))] for p in spots]

    def place_of(p):
        k = np.argmin(np.linalg.norm(p[..., None, :] - spine, axis=-1), -1)
        return t[k], ways[k], p - spine[k]

    def bones(p):
        k = place_of(p)[0]
        up1, up2 = smooth(marks[1] - 0.12, marks[1] + 0.12, k), smooth(marks[2] - 0.12, marks[2] + 0.12, k)
        return {'Tail0': 1 - up1, 'Tail1': up1 * (1 - up2), 'Tail2': up1 * up2}

    def brushed(p, a, v, r):
        return p + unit(p - line(0 * v, v)) * (r * (0.07 * np.sin(a * 3 + v * 8) + 0.05 * np.sin(a * 5 - v * 13)))[..., None]

    def way(p):
        _, along_, out = place_of(p)
        return unit(along_ + 0.75 * unit(out * [1, 0.5, 0.5] + 1e-9))

    def tone(s):
        n = layers(s.p, 0.045, 4)
        x = np.abs(s.p[..., 0])
        # The middle is dark and the ends of the long fibres are lighter, in the same red.
        edge = smooth(0.04, 0.14, x + 0.02 * n)
        return wool.hues(mix(rgb(BROWN), rgb('#cc6a34'), (0.25 + 0.75 * edge)[..., None]), s.p, 0.18)
    fig.add('Tail', tube(path, rows, warp=brushed), (17, 18), bones, tone, lambda s: 0.008 * layers(np.stack([s.u * s.around, s.along * 0.3], -1), 0.026, 4, 3), fibres=fur(52000, 0.07, 0.0012, 0.78, way, 0.25, 0.28), density=1.0, counts=[(17, 18), (9, 9), (6, 6)])
    # Loose strands along the outline.
    r = np.random.default_rng(8)
    for i in range(80):
        k = mix(0.18, 0.98, (i + r.uniform()) / 80)
        a = r.uniform(0, 1)
        p = tube(path, rows)(np.array(a), np.array(k))
        w, o = np.stack([np.interp(k, t, ways[:, n]) for n in range(3)]), unit(p - line(np.array(0.0), np.array(k)))
        s = np.linspace(0, 1, 5)[:, None]
        long = 0.1 * r.uniform(0.8, 1.25)
        points = p - o * 0.012 + unit(w + o * 0.9) * s * long + (w * 0.4 - o * 0.25) * s ** 2 * long
        fig.lock(points, np.broadcast_to(unit(np.cross(w, o) + 0.3 * o), (5, 3)), 0.02, rgb('#cc6a34') * r.uniform(0.8, 1.15), bones, levels=(0, 1) if i % 3 == 0 else (0,))


def scarf(fig):
    stripes = lambda f: wool.yarn(lambda s: np.where((f(s) % 1 < 0.5)[..., None], rgb(GREEN), rgb(YELLOW)), 0.07)
    a = np.linspace(np.pi, 3 * np.pi, 25)
    for i, (y, r) in enumerate(((0.485, 0.142), (0.528, 0.128))):
        ring = np.stack([np.sin(a) * r, y + 0.008 * np.sin(a * 2 + i), np.cos(a) * r + 0.008], -1)
        fig.add(f'Scarf{i}', tube(ring, 0.034, flat=0.8, up=(0, 1, 0), round_ends=False), (9, 24), only('Body'), stripes(lambda s: s.v * 9), lambda s: wool.rib(s.v * s.long / 0.02, s.u * s.around / 0.017, 2, 1, 0.007), density=0.9, counts=[(9, 24), (5, 12), (4, 7)])
    path = [fig.body.at(0.62 + 0.05 * i, y, lift) for i, (y, lift) in enumerate(((0.49, 0.03), (0.44, 0.032), (0.37, 0.024), (0.29, 0.022)))]
    parts.scarf_end(fig, 'End', path, [unit(p * [1, 0, 1]) for p in path], 0.044, 0.018, only('Body'), stripes(lambda s: s.v * 3.2), lambda s: wool.rib(s.u * s.around / 0.02, s.along / 0.017, 2, 1, 0.007), 0.0, low=(9, 7), fringe_colour=GREEN, long=0.045)
