"""An owl who is a professor: glasses, a waistcoat of tweed with a watch, a bow tie, wings that hang like a gown, and the hat of a doctor."""
import numpy as np
import parts
import wool
from parts import Wrap, along, fur, only
from shape import (TURN, Creases, bar, cut, egg, frame, join, lathe, layers, mix, moved, noise, placed, radial, rgb, rotation, scattered, smooth, tube, unit, vec)

BROWN, DARK, PALE, CREAM = '#8a6a4a', '#4a3526', '#d9c09a', '#f0e2c6'
TWEED, SILK, HAT, GOLD, BEAK = '#7a5a48', '#a8353a', '#26242e', '#d8a23a', '#d98a2c'


def scales(s, columns, high=0.75):
    """Rows of round feathers that lie over each other. Returns their relief, the way down each feather and a number for each one."""
    x, y = s.u * columns, s.along / (s.around / columns * high)
    best, part, own = np.full(x.shape, -1.0), np.zeros(x.shape), np.zeros(x.shape)
    # A feather hangs down from its row and covers the one below.
    for k in (0, 1, 2):
        row = np.floor(y) + k
        dy = row - y
        cx = np.floor(x - 0.5 * (row % 2)) + 0.5 + 0.5 * (row % 2)
        dx = x - cx
        inside = (np.abs(dx) < 0.56 * np.sqrt(np.clip(1 - np.clip(dy / 1.75, 0, 1) ** 2.4, 0, 1))) & (dy < 1.75) & (dy >= -0.3)
        h = 0.35 + 0.6 * np.clip(dy / 1.75, 0, 1) - 0.5 * dx * dx + 0.09 * np.exp(-(dx / 0.05) ** 2) + 0.03 * np.sin((dy * 2.2 + np.abs(dx) * 3) * TURN)
        best, part, own = np.where(inside, h, best), np.where(inside, dy / 1.75, part), np.where(inside, noise(np.stack([cx % columns * 3.7, row * 5.3], -1), 1.0, 5), own)
    return np.clip(best, 0, None), part, own


def feathers(columns, base, tip, spots=None, thick=0.011):
    relief = lambda s: scales(s, columns)[0] * thick

    def tone(s):
        h, t, own = scales(s, columns)
        c = mix(rgb(base), rgb(tip), smooth(0.55, 0.95, t)[..., None]) * (1 + 0.22 * own)[..., None]
        if spots:
            c = mix(c, rgb(spots), (smooth(0.16, 0.1, np.abs(t - 0.62)) * smooth(0.0, 0.4, own))[..., None])
        return wool.hues(c, s.p, 0.08) * mix(0.55, 1.05, smooth(0.0, 0.3, h))[..., None]
    return tone, relief


def make(fig):
    j = fig.joints
    trunk = parts.torso(fig)
    body = [[0.17, 0.0, 0.0, 0.0], [0.175, 0.17, 0.17, 0.0], [0.2, 0.285, 0.28, 0.01], [0.28, 0.37, 0.365, 0.03], [0.4, 0.4, 0.41, 0.045], [0.54, 0.385, 0.395, 0.04], [0.68, 0.345, 0.345, 0.02], [0.8, 0.3, 0.29, 0.0], [0.9, 0.25, 0.24, 0.0], [1.0, 0.21, 0.21, 0.0]]
    fig.body = Wrap(body[1:])
    down = lambda p: np.broadcast_to(vec(0, -1, 0.05), p.shape)
    tone, relief = feathers(26, PALE, BROWN, None, 0.012)
    fig.add('Body', lathe(body), (30, 14), trunk, tone, relief, fibres=fur(9000, 0.03, 0.001, 0.93, down, 0.3, 0.2), density=0.85, counts=[(30, 14), (15, 7), (9, 4)], dye='dark', slot='fur')
    # A short tail of three long feathers.
    for i, (a, long) in enumerate(((0.0, 0.3), (0.42, 0.26), (-0.42, 0.26))):
        def blade(x, t, lift, a=a, long=long):
            w = 0.075 * np.sqrt(np.clip(1 - (1 - t) ** 3, 0, 1)) * (0.8 + 0.2 * t)
            y = 0.36 - (1 - t) * long
            z = -0.33 - 0.17 * (1 - t) - lift + 0.03 * x * x
            q = np.stack([x * w, y, z], -1)
            return q @ rotation(y=a).T
        fig.add(f'Tail{i}', parts.slab(blade, 0.018, 0.12), (10, 5), only('Pelvis'), lambda s: wool.hues(mix(rgb(DARK), rgb(BROWN), smooth(0.1, 0.8, s.v)[..., None]), s.p, 0.1), lambda s: 0.0016 * np.sin((s.v * 26 + np.abs(s.u - 0.37) * 14) * TURN) + 0.004 * np.exp(-((s.u - 0.37) / 0.02) ** 2), density=0.7, open_cage=0.8, counts=[(10, 5), (6, 2), (5, 1)], dye='dark', slot='fur', worn='free')
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    fig.add('Leg', tube([hip + [0, 0.0, 0], knee, ankle + [0, 0.05, 0]], [[0, 0.13], [0.5, 0.11], [1, 0.085]], round_ends=False), (11, 5), parts.leg(fig), lambda s: wool.hues(rgb(PALE), s.p, 0.13), lambda s: wool.felt(s.p, 0.003), both=True, fibres=fur(7000, 0.034, 0.0012, 0.85, down, 0.3, 0.2), density=0.5, counts=[(11, 5), (6, 3), (5, 1)], dye='dark', slot='fur')
    # Galoshes over felt spats.
    parts.add_boots(fig, 0.18, 0.3, 0.17, lambda s: wool.hues(np.where((s.v < 0.5)[..., None], rgb('#2c2a30'), rgb('#c9b48f')), s.p, 0.1), lambda s: wool.felt(s.p, 0.0012), sole='#1c1a1e', trim='#e8d9b8', slouch=0.006, leg_wide=0.092, fibres=fur(5000, 0.016, 0.0008, 0.95))
    waistcoat(fig, trunk)
    wings(fig)
    head(fig)
    parts.add_mug(fig, '#33563f', CREAM, 1.05)


def waistcoat(fig, trunk):
    body = fig.body
    folds = Creases(scattered(12, 9, (0, 1, 0.1, 0.7), (-0.4, 0.4), (0.2, 0.4), (0.03, 0.05), (0.005, 0.011)), wide=2.4)

    def at(x, t, lift):
        a = np.pi + x * (np.pi + 0.06)
        y = mix(0.235, 0.93, t)
        front = np.exp(-(((np.abs(x) - 1) / 0.2) ** 2))
        # Two points below, and an open neck above.
        y = y - 0.075 * np.exp(-((np.abs(x) - 0.93) / 0.05) ** 2) * smooth(0.25, 0, t) - 0.1 * front * smooth(0.55, 1, t)
        arm = np.exp(-((np.abs(np.abs(x) - 0.47) / 0.12) ** 2)) * smooth(0.6, 0.95, t)
        return body.at(a, y - 0.05 * arm, 0.016 + lift + 0.012 * (x > 0) * front + np.maximum(folds(a / TURN + 0.5, t), -0.006))

    def tweed(s):
        x, y = s.u * 150, s.v * 62
        bone = np.abs(((x + y * np.where(np.floor(x / 10) % 2 == 0, 1, -1)) / 3) % 1 - 0.5) * 2
        c = mix(rgb(TWEED) * 0.62, rgb(TWEED) * 1.35, smooth(0.35, 0.65, bone)[..., None])
        # Coloured threads make large squares.
        line = (np.abs((s.u * 9) % 1 - 0.5) < 0.011) | (np.abs((s.v * 6) % 1 - 0.5) < 0.01)
        flecks = noise(s.p, 0.006, 8) > 0.72
        c = np.where(line[..., None], rgb('#e0a34a'), np.where(flecks[..., None], rgb('#c8d0b0'), c))
        return np.where((s.u > 0.75)[..., None], rgb('#4a3a5a'), wool.hues(c, s.p, 0.06))
    cloth = lambda s: 0.0011 * np.sin(s.u * 300) * np.sin(s.v * 390) + wool.felt(s.p, 0.0012)
    piece = fig.add('Waistcoat', parts.slab(at, 0.022, 0.03), (50, 16), trunk, tweed, cloth, dye=lambda s: (s.u <= 0.75).astype(float), density=1.05, open_cage=0.8, counts=[(50, 16), (24, 7), (13, 4)])
    t = np.linspace(0.02, 0.98, 60)
    line = at(0 * t + 0.965, t, 0 * t + 0.024)
    piece.extra.append(parts.running(line, unit(line * [1, 0, 1]), 0.013, 0.011, 0.0022, CREAM))
    for i, t in enumerate((0.13, 0.3, 0.47, 0.64)):
        p = at(np.array([0.985]), np.array([t]), np.array([0.026]))[0]
        parts.add_button(fig, f'Button{i}', frame(p + [0, 0, 0.002], vec(0.05, 0.1 - 0.35 * (t < 0.2), 1)), 0.023, trunk, '#caa25a', thread='#4a3526')
    # The chain of a watch from a button to a pocket.
    p, q = at(np.array([0.985]), np.array([0.47]), np.array([0.03]))[0], at(np.array([-0.8]), np.array([0.36]), np.array([0.03]))[0]
    way = [mix(p, q, k) - vec(0, 0.07, -0.035) * np.sin(k * np.pi) for k in np.linspace(0, 1, 7)]
    fig.add('Chain', tube(way, 0.0075), (5, 14), trunk, GOLD, lambda s: 0.004 * np.abs(np.sin(s.along / 0.012 * np.pi)), flags=8, density=0.8, fine=0.0012, levels=(0, 1), counts=[(5, 14), (3, 7), (3, 4)])
    for side in (1, -1):
        def pocket(x, t, lift, side=side):
            return body.at(side * 0.66 + x * 0.17, mix(0.445, 0.485, t) + 0.02 * x * side, lift + 0.05)
        fig.add('Welt' + 'LR'[side < 0], parts.slab(pocket, 0.01, 0.1), (8, 2), trunk, lambda s: wool.hues(rgb(TWEED) * 1.2, s.p, 0.1), dye=1.0, density=0.8, open_cage=0.8, levels=(0, 1), counts=[(8, 2), (4, 1), (4, 1)])
    # The bow tie sits high, because an owl has no neck.
    m = frame(vec(0, 0.875, 0.285), vec(0, 0.25, 1))
    dots = lambda s: np.where((np.hypot((s.u * 9) % 1 - 0.5, (s.v * 5 + 0.5 * np.floor(s.u * 9)) % 1 - 0.5) < 0.2)[..., None], rgb(CREAM), wool.hues(rgb(SILK), s.p, 0.08))
    mine = dict(slot='hat', density=0.9)
    dyed = lambda s: 1 - (np.hypot((s.u * 9) % 1 - 0.5, (s.v * 5 + 0.5 * np.floor(s.u * 9)) % 1 - 0.5) < 0.2).astype(float)
    for side in (1, -1):
        wing = tube([[0.01 * side, 0, 0], [0.05 * side, 0.004, 0.012], [0.105 * side, 0.012, 0.008], [0.135 * side, 0.01, 0]], [[0, 0.02], [0.3, 0.036], [0.8, 0.066], [1, 0.05]], flat=0.42, up=(0, 0, 1))
        fig.add('Bow' + 'LR'[side < 0], moved(wing, m), (10, 7), only('Spine2'), dots, lambda s: 0.004 * np.sin(s.u * TURN * 4) * smooth(0.7, 0.1, s.v), dye=dyed, counts=[(10, 7), (6, 4), (4, 2)], **mine)
    fig.add('Knot', moved(tube([[0, 0.03, 0.012], [0, 0, 0.02], [0, -0.03, 0.012]], 0.026, flat=0.7), m), (9, 5), only('Spine2'), lambda s: wool.hues(rgb(SILK), s.p, 0.08), dye=1.0, counts=[(9, 5), (5, 3), (4, 2)], **mine)


def wings(fig):
    """The arm is short and round. Two rows of long feathers hang from it, and three feathers are the hand."""
    j = fig.joints
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']
    way = unit(c - b)
    arm = parts.arm(fig)
    tone, relief = feathers(9, BROWN, DARK, PALE, 0.011)
    line = [vec(a[0] - 0.12, a[1] - 0.0, 0), a + [0, 0.01, 0], mix(a, b, 0.5), b, mix(b, c, 0.6), c + way * 0.03]
    # The feathers point to the hand, so the way along the arm is turned around.
    fig.add('Wing', tube(line[::-1], [[0, 0.06], [0.2, 0.082], [0.5, 0.105], [0.8, 0.122], [1, 0.1]], round_ends=False), (14, 11), arm, tone, relief, both=True, fibres=fur(3000, 0.026, 0.001, 0.93, lambda p: np.broadcast_to(way, p.shape), 0.3, 0.2), density=0.95, counts=[(14, 11), (8, 6), (6, 3)], dye='dark', slot='fur')
    for row, (n, long, back, dark) in enumerate(((7, 0.27, 0.05, DARK), (6, 0.18, 0.0, BROWN))):
        copies = []
        for i in range(n):
            t = mix(0.24, 0.97, i / (n - 1))
            at = mix(a, b, t / 0.55) if t < 0.55 else mix(b, c, (t - 0.55) / 0.45)
            at = at + vec(0.0, -0.03, -back)
            fall = unit(vec(0.25 + 0.25 * t, -1, -0.16 - 0.08 * row) + 0.1 * vec(np.sin(i * 2.1), 0, np.cos(i * 1.7)))
            copies.append((along(at, -fall, vec(0.55, 0.1, 1), long * (1 - 0.25 * (1 - t))), arm))
        blade = parts.slab(lambda x, t, lift: np.stack([x * 0.2 * np.sqrt(np.clip(1 - (1 - t) ** 2.6, 0, 1)), t - 1, lift + 0.12 * x * x * (1 - t) - 0.1 * (1 - t) ** 2], -1), 0.05, 0.14)
        both = copies + [(np.diag([-1, 1, 1, 1]) @ m @ np.diag([-1, 1, 1, 1]), parts.swap(arm)) for m, _ in copies]
        fig.add(f'Feather{row}', blade, (8, 4), None, lambda s, dark=dark: wool.hues(mix(rgb(PALE), rgb(dark), smooth(0.12, 0.2, np.abs((s.v * 3.2) % 1 - 0.5))[..., None]), s.p * 0.2, 0.1), lambda s: 0.012 * np.exp(-((s.u - 0.37) / 0.03) ** 2) + 0.005 * np.sin((s.v * 18 + np.abs(s.u - 0.37) * 9) * TURN), copies=both, density=1.4, fine=0.012, dye='dark', slot='fur', counts=[(8, 4), (5, 2), (4, 1)], open_cage=0.8)
    m = parts.hand_frame(fig)
    for i, (x, long, tilt) in enumerate(((0.032, 0.125, 0.2), (0.0, 0.16, 0.0), (-0.032, 0.14, -0.18))):
        finger = tube([[x * 0.5, -0.03, 0.004 * i], [x, 0.04, 0.008], [x + tilt * 0.05, long * 0.7, 0.0], [x + tilt * 0.09, long, -0.02]], [[0, 0.03], [0.4, 0.034], [0.8, 0.028], [1, 0.012]], flat=0.5)
        fig.add(f'Finger{i}', moved(finger, m), (9, 6), only('LHand'), lambda s: wool.hues(mix(rgb(BROWN), rgb(DARK), smooth(0.3, 0.9, s.v)[..., None]), s.p, 0.1), lambda s: 0.0014 * np.sin((s.v * 16 + np.abs(s.u - 0.5) * 8) * TURN), both=True, fibres=fur(1500, 0.02, 0.0009, 0.93, lambda p: np.broadcast_to(way, p.shape), 0.3, 0.2), density=0.9, counts=[(9, 6), (6, 3), (4, 2)], dye='dark', slot='fur')
    thumb = tube([[0.03, 0.0, 0.0], [0.064, 0.024, -0.004], [0.086, 0.066, -0.014]], [[0, 0.03], [0.6, 0.026], [1, 0.016]], flat=0.7)
    fig.add('Thumb', moved(thumb, m), (8, 5), only('LHand'), lambda s: wool.hues(rgb(BROWN), s.p, 0.1), lambda s: wool.felt(s.p, 0.001), both=True, density=0.8, counts=[(8, 5), (5, 3), (4, 2)], dye='dark', slot='fur')


def head(fig):
    y0 = 1.13
    c = vec(0, y0, 0)
    solid = join(egg((0, y0 + 0.01, -0.02), (0.29, 0.225, 0.235)), egg((0, y0 - 0.09, 0.0), (0.275, 0.14, 0.23)), 0.07)
    az, el, r = 0.42, 0.12, 0.08
    for s in (1, -1):
        # A shallow bowl around each eye, with a raised edge.
        solid = join(solid, egg((0.115 * s, y0 + 0.005, 0.155), (0.135, 0.145, 0.07), rotation(y=0.35 * s)), 0.03)
        solid = cut(solid, egg((0.112 * s, y0 + 0.012, 0.275), (0.108, 0.112, 0.062), rotation(y=0.3 * s)), 0.02)
        # The edge above is highest near the middle. The other way round the owl was angry.
        solid = join(solid, bar((0.045 * s, y0 + 0.165, 0.165), (0.2 * s, y0 + 0.125, 0.085), 0.034, 0.03), 0.03)
    brown, pale, dark, cream = rgb(BROWN), rgb(PALE), rgb(DARK), rgb(CREAM)
    spot_of = lambda p: np.hypot(np.abs(p[..., 0]) - 0.112, (p[..., 1] - y0 - 0.012) * 0.96)

    def tone(s, a, e):
        d, n = spot_of(s.p), layers(s.p, 0.03, 4)
        front = s.p[..., 2] > 0.08
        rays = 0.5 + 0.5 * np.sin(np.arctan2(s.p[..., 1] - y0 - 0.012, np.abs(s.p[..., 0]) - 0.112) * 26 + 2 * n)
        spots = smooth(0.25, 0.5, noise(s.p * [1, 0.6, 1], 0.035, 7))
        col = mix(brown, pale, (0.75 * spots * (1 - front * smooth(0.15, 0.12, d)))[..., None])
        disc = smooth(0.128, 0.118, d + 0.006 * n) * front
        col = mix(col, mix(cream, rgb('#c99a62'), (0.5 * rays * smooth(0.05, 0.11, d))[..., None]), disc[..., None])
        edge = np.exp(-((d - 0.128 + 0.004 * n) / 0.011) ** 2) * front
        return mix(col, dark, (0.85 * edge)[..., None])

    def flow(p):
        d = p - [0, y0 + 0.012, 0]
        side = np.where(p[:, :1] < 0, -1, 1)
        near = spot_of(p)[:, None] < 0.13
        ray = d - side * [0.112, 0, 0]
        return unit(np.where(near & (p[:, 2:] > 0.05), ray * [1, 1, 0], [[0, -1, -0.1]] + 0 * d))
    mouth = [(0.0, y0 - 0.2, 0.2), (0.004, y0 - 0.202, 0.2), (0.008, y0 - 0.204, 0.2)]
    face = parts.animal_head(fig, solid, c, mouth, dict(az=az, el=el, r=r, open_=1.0, tilt=-0.1, low=-0.98, sink=0.14, lazy=-0.14, hole=0.46, look=(0.0, 0.2)), tone, '#b09068', iris='#e0962a', fuzz=(60000, 0.026), flow=flow, dye='dark', slot='fur', counts=((42, 24), (19, 11), (11, 6)))
    beak = join(bar((0, y0 + 0.02, 0.215), (0, y0 - 0.055, 0.285), 0.034, 0.024), bar((0, y0 - 0.055, 0.285), (0, y0 - 0.1, 0.272), 0.022, 0.006), 0.01)
    fig.add('Beak', radial(beak, (0, y0 - 0.03, 0.25), 0.3), (12, 9), only('Head'), lambda s: wool.hues(rgb(BEAK) * mix(1, 0.6, smooth(-0.05, -0.1, s.p[..., 1] - y0))[..., None], s.p, 0.08), lambda s: 0.0006 * noise(s.p, 0.01), flags=1, density=1.0, counts=[(12, 9), (8, 5), (5, 3)])
    white = lambda s: wool.hues(rgb('#f6ecd8'), s.p, 0.12)
    parts.brow(fig, face, 'BrowL', [(0.16, 0.68), (0.4, 0.74), (0.7, 0.55)], 0.015, white, 1, count=2200, long=0.042)
    parts.brow(fig, face, 'BrowR', [(-0.16, 0.62), (-0.4, 0.66), (-0.7, 0.47)], 0.015, white, 2, count=2200, long=0.042)
    tufts(fig, face)
    glasses(fig, y0)
    hat(fig, y0)


def tufts(fig, face):
    for side in (1, -1):
        root = face.on(0.62 * side, 0.78, -0.03)
        for i, (x, up, out, r) in enumerate(((0.17, 0.2, -0.02, 0.05), (0.12, 0.15, 0.02, 0.042), (0.2, 0.13, -0.05, 0.042))):
            tip = root + vec(x * side, up * (1 if side > 0 else 0.9), out)
            line = [root - vec(0.04 * side, 0.02, 0), root + vec(0.01 * side, 0.03, 0), mix(root, tip, 0.55) + vec(-0.012 * side, 0.03, 0), tip]
            fig.add(f'Tuft{side}{i}', tube(line, [[0, r * 0.8], [0.35, r], [0.75, r * 0.6], [1, 0.004]], flat=0.62), (9, 6), only('Head'), lambda s: wool.hues(mix(rgb(BROWN), rgb(DARK), smooth(0.35, 0.8, s.v)[..., None]), s.p, 0.14), lambda s: 0.004 * layers(np.stack([s.u * s.around, s.along * 0.3], -1), 0.02, 4, 3), fibres=fur(1800, 0.034, 0.0011, 0.88, lambda p, w=unit(tip - root): np.broadcast_to(w, p.shape), 0.25, 0.2), density=0.9, dye='dark', slot='fur', counts=[(9, 6), (5, 3), (4, 2)])


def glasses(fig, y0):
    """Two rings of brass wire. They sit low on the beak, and the owl looks over them."""
    brass = dict(flags=8, density=0.7, fine=0.0014)
    ends = []
    for side in (1, -1):
        m = frame(vec(0.094 * side, y0 - 0.082, 0.3), unit(vec(0.24 * side, 0.06, 1)))
        t = np.linspace(0, TURN, 33)
        fig.add('Rim' + 'LR'[side < 0], moved(tube(np.stack([np.cos(t) * 0.071, np.sin(t) * 0.062, 0 * t], -1), 0.0068, round_ends=False), m), (6, 28), only('Head'), GOLD, counts=[(6, 28), (4, 14), (3, 9)], **brass)
        ends.append(((m @ vec(-0.069 * side, 0.015, 0, 1))[:3], (m @ vec(0.07 * side, 0.015, 0, 1))[:3]))
    fig.add('Bridge', tube([ends[0][0], (ends[0][0] + ends[1][0]) / 2 + vec(0, 0.018, 0.008), ends[1][0]], 0.0062), (5, 6), only('Head'), GOLD, counts=[(5, 6), (3, 3), (3, 2)], **brass)
    for side, (_, end) in zip((1, -1), ends):
        fig.add('Arm' + 'LR'[side < 0], tube([end, end + vec(0.075 * side, 0.02, -0.075), vec(0.292 * side, y0 + 0.02, 0.04)], 0.0055), (4, 5), only('Head'), GOLD, levels=(0, 1), counts=[(4, 5), (3, 2), (3, 2)], **brass)


def hat(fig, y0):
    """The flat hat of a doctor. The board is not straight, and somebody sewed on the tassel twice."""
    mine = dict(worn='hat1')
    m = placed((0.0, y0 + 0.175, -0.03), rotation(x=-0.06, z=-0.07))
    velvet = lambda s: wool.hues(rgb(HAT), s.p, 0.14)
    cap = lathe([[0.0, 0.155, 0.15], [-0.012, 0.172, 0.166], [0.0, 0.182, 0.176], [0.06, 0.176, 0.17], [0.085, 0.15, 0.145]])
    fig.add('Cap', moved(cap, m), (22, 6), only('Head'), lambda s: np.where((s.p[..., 1] - y0 < 0.195)[..., None], rgb(SILK) * 0.8, velvet(s)), lambda s: wool.felt(s.p, 0.0012), density=0.8, fibres=fur(4000, 0.014, 0.0008, 0.95), counts=[(22, 6), (11, 3), (7, 2)], **mine)

    def board(p, a, v):
        # The corners of a soft board hang.
        far = np.hypot(p[..., 0], p[..., 2])
        q = p.copy()
        q[..., 1] -= 0.02 * smooth(0.2, 0.33, far) * (1 + 0.6 * np.sin(a + 0.8)) - 0.006 * np.sin(a * 3)
        return q
    top = lathe([[0.082, 0.0], [0.082, 0.19], [0.084, 0.226], [0.093, 0.234], [0.103, 0.226], [0.107, 0.19], [0.108, 0.0]], board, squash=9)
    fig.add('Board', moved(top, m @ placed((0, 0, 0), rotation(y=np.pi / 4 + 0.12))), (28, 8), only('Head'), velvet, lambda s: wool.felt(s.p, 0.0012), density=0.9, fibres=fur(8000, 0.014, 0.0008, 0.95), counts=[(32, 8), (16, 4), (8, 3)], **mine)
    knot = (m @ vec(0, 0.112, 0, 1))[:3]
    fig.add('Stud', moved(lathe([[0.1, 0.024], [0.116, 0.022], [0.124, 0.012], [0.126, 0]]), m), (8, 3), only('Head'), GOLD, dye=1.0, slot='cloth', density=0.6, levels=(0, 1), counts=[(8, 3), (5, 2), (4, 1)], **mine)
    over = (m @ vec(0.235, 0.096, 0.11, 1))[:3]
    down = over + vec(0.035, -0.1, 0.01)
    parts.cord(fig, 'Cord', [knot, mix(knot, over, 0.5) + [0, 0.012, 0], over + [0, 0.006, 0], over + [0.022, -0.03, 0.004], down], 0.0075, only('Head'), GOLD, low=(5, 12), counts=[(5, 12), (4, 6), (3, 4)], dye=1.0, slot='cloth', **mine)
    tassel = tube([down + [0, 0.012, 0], down - [0, 0.012, 0], down - [0, 0.05, -0.004], down - [0, 0.12, 0]], [[0, 0.014], [0.12, 0.021], [0.24, 0.015], [0.7, 0.027], [1, 0.024]], round_ends=False)
    fig.add('Tassel', tassel, (9, 7), only('Head'), lambda s: wool.hues(rgb(GOLD), s.p, 0.1), lambda s: 0.0035 * np.abs(np.sin(s.u * TURN * 9)) * smooth(0.25, 0.35, s.v), density=1.0, dye=1.0, slot='cloth', counts=[(9, 7), (6, 4), (4, 2)], **mine)
