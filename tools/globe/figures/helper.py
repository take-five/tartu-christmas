"""A päkapikk, one of the small helpers of Santa Claus: a heavy hat that hides the eyes almost, a round nose and a beard down to the belt."""
import numpy as np
import parts
import wool
from parts import HALF, Face, Wrap, along, angles, fur, only
from shape import (TURN, Creases, ball, bar, cut, egg, frame, join, lathe, layers, mix, moved, noise, placed, radial, rgb, rotation, scattered, smooth, tube,
                   spline, unit, vec)

SKIN, BEARD, COAT, TRIM, BOOT, GOLD = '#e6ad86', '#e8dfd0', '#55703c', '#e9dcc2', '#8a4a30', '#d8a23a'
HAT, FLEECE = '#a82c30', '#c9b08a'


def make(fig):
    j = fig.joints
    trunk = parts.torso(fig)
    parts.add_boots(fig, 0.165, 0.27, 0.15, lambda s: wool.hues(rgb(BOOT), s.p, 0.13, size=0.03), lambda s: wool.felt(s.p, 0.0015), slouch=0.009, up=0.075, leg_wide=0.078, sole='#5b3a26', trim=TRIM, fibres=fur(7000, 0.02, 0.0009, 0.93))
    m = parts.foot_frame(fig)
    # A bell on each toe.
    tip = (m @ vec(0, 0.142, 0.158, 1))[:3]
    fig.add('ToeBell', ball(tip, 0.017), (8, 5), only('LFoot'), lambda s: mix(rgb(GOLD), rgb('#3a2410'), smooth(0.12, 0.06, np.abs(s.v - 0.42))[..., None] * (np.abs(s.u - 0.5) < 0.2)[..., None]), flags=8, both=True, density=0.7, levels=(0, 1), counts=[(8, 5), (5, 3), (3, 2)])
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    stripes = lambda s: np.where((np.floor(s.along / 0.026) % 2 == 0)[..., None], rgb('#a82c30'), rgb(TRIM))
    fig.add('Leg', tube([hip + [0, 0.02, 0], knee, ankle + [0, 0.06, 0]], [[0, 0.095], [0.6, 0.085], [1, 0.072]], round_ends=False), (11, 5), parts.leg(fig), wool.yarn(stripes), lambda s: wool.knit(*s.stitches(26)), both=True, density=0.7, counts=[(11, 5), (6, 3), (5, 1)])
    coat(fig, trunk)
    face = head(fig)
    beard(fig, face)
    back_hair(fig, face)
    hat(fig)
    parts.add_mug(fig, '#3f7050', TRIM, 0.78)


def coat(fig, trunk):
    j = fig.joints
    body = [[0.13, 0.31, 0.3, 0.005], [0.2, 0.312, 0.302, 0.01], [0.28, 0.3, 0.295, 0.02], [0.34, 0.285, 0.285, 0.025], [0.4, 0.282, 0.282, 0.022], [0.47, 0.268, 0.265, 0.01], [0.53, 0.235, 0.228, 0.0], [0.58, 0.19, 0.19, 0.0], [0.64, 0.15, 0.16, 0.0]]
    fig.body = Wrap(body)
    belt = 0.345
    folds = Creases([[0.4, 0.62, 0.24, 0.8, 0.05, 0.013], [0.6, 0.62, 0.76, 0.8, 0.05, 0.013], [0.1, 0.6, 0.28, 0.7, 0.05, 0.012], [0.9, 0.6, 0.72, 0.7, 0.05, 0.012]] + scattered(2, 5, (0, 1, 0.55, 0.62), (-0.2, 0.2), (0.2, 0.3), (0.03, 0.04), (0.008, 0.012)), wide=3.0)

    def drop(p, a, v):
        k = smooth(belt, 0.12, p[..., 1])
        # The skirt of the coat opens in deep folds below the belt.
        wave = (0.6 - np.abs(np.sin(a * 5.5 + 0.7 * np.sin(a * 2) + 0.4)) ** 1.2) * 0.034 * k
        q = p + unit(p * [1, 0, 1]) * (wave + folds(a / TURN + 0.5, v))[..., None]
        q[..., 1] += (0.012 * np.sin(a * 2 + 1) + 0.12 * wave) * k
        return q
    rings = [[0.15, 0.27, 0.262, 0.005], [0.13, 0.3, 0.29, 0.005], [0.135, 0.322, 0.31, 0.006], [0.2, 0.318, 0.308, 0.01], [0.28, 0.3, 0.294, 0.02], [0.33, 0.276, 0.274, 0.024], [0.345, 0.268, 0.266, 0.025], [0.36, 0.276, 0.276, 0.025], [0.4, 0.292, 0.294, 0.024], [0.46, 0.276, 0.274, 0.012]] + [r for r in body if r[0] > 0.5]
    red = lambda s: wool.hues(rgb(COAT), s.p, 0.13)
    cloth = lambda s: wool.felt(s.p, 0.0022)
    hairs = fur(16000, 0.02, 0.0009, 0.95, None, 1.0, 0.12)
    fig.add('Coat', lathe(rings, drop), (44, 14), trunk, red, cloth, dye=1.0, density=0.95, fibres=hairs, counts=[(66, 12), (30, 6), (12, 4)])
    # The edge of the coat is a roll of curly wool.
    line = []
    for a in np.linspace(-np.pi, np.pi, 67):
        p = drop(fig.body.at(np.array([a]), np.array([0.135]), 0.014), np.array([a]), np.array([0.06]))[0]
        line.append(p)
    curls = lambda s: 0.009 * layers(s.p, 0.03, 6, 3) + 0.004 * np.abs(noise(s.p, 0.012, 9))
    white = lambda s: wool.hues(rgb(FLEECE), s.p, 0.12) * mix(0.7, 1.1, smooth(-0.004, 0.01, s.high))[..., None]
    fleece = lambda n: fur(n, 0.02, 0.0014, 0.55, None, 1.5, 0.12)
    fig.add('Hem', tube(line, 0.027, round_ends=False, up=(0, 1, 0)), (7, 44), trunk, white, curls, density=0.85, fibres=fleece(9000), counts=[(7, 60), (4, 24), (3, 12)])
    # A broad belt with a buckle.
    ring = [fig.body.at(a, belt + 0.008 * np.sin(a + 0.5), -0.006) for a in np.linspace(-np.pi, np.pi, 25)]
    fig.add('Belt', tube(ring, 0.031, flat=0.34, up=(0, 0.02, 1), round_ends=False), (7, 28), trunk, lambda s: wool.hues(rgb('#4a2d1c'), s.p, 0.15), lambda s: wool.felt(s.p, 0.001) + 0.0015 * smooth(0.03, 0.0, np.abs((s.u * 2) % 1 - 0.86)), density=0.8, counts=[(7, 28), (4, 14), (3, 8)])
    m = fig.body.frame(0.03, belt + 0.008, 0.014)
    square = np.array([[-0.042, -0.036, 0], [0.042, -0.036, 0], [0.044, 0.036, 0], [-0.042, 0.038, 0]])
    loop = np.concatenate([np.linspace(square[i], square[(i + 1) % 4], 6)[:-1] for i in range(4)] + [square[:1]])
    fig.add('Buckle', moved(tube(loop, 0.0085, round_ends=False), m), (5, 20), trunk, GOLD, lambda s: 0.0006 * noise(s.p, 0.006), flags=8, density=0.6, levels=(0, 1), counts=[(5, 20), (3, 8), (3, 4)])
    # Pockets with stitches of thick thread.
    for side in (1, -1):
        def pocket(x, t, high, side=side):
            y = mix(0.185, 0.295, t) + 0.006 * side
            a = side * 0.74 + x * 0.21
            return drop(fig.body.at(a, y - 0.01 * (1 - x * x) * t, high + 0.012 + 0.016 * np.sin(np.clip(t, 0, 1) * 2.3) * (1 - x * x)), a, 0 * a + 0.2)
        fig.add('Pocket' + 'LR'[side < 0], parts.slab(pocket, 0.01, 0.12), (12, 5), trunk, lambda s: wool.hues(rgb('#4a6334'), s.p, 0.12), cloth, dye=1.0, open_cage=0.8, density=0.9, levels=(0, 1), counts=[(12, 5), (6, 2), (5, 1)])
        x = np.linspace(-0.9, 0.9, 40)
        ring_ = np.concatenate([pocket(0 * x - 0.86, (x[::-1] + 1) / 2, 0.005), pocket(x, 0 * x + 0.1, 0.005), pocket(0 * x + 0.86, (x + 1) / 2, 0.005)])
        fig.pieces[-1].extra.append(parts.running(ring_, unit(ring_ * [1, 0, 1]), 0.011, 0.008, 0.0022, TRIM))

    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']
    base = parts.sleeve(fig, 0.12, 0.09, elbow=1.0, wrist=0.95, bunch=0.012, end=-0.02, creases=[[0.55, 0.42, 0.95, 0.5, 0.055, 0.014], [0.1, 0.3, 0.45, 0.4, 0.06, 0.013], [0.7, 0.2, 1.05, 0.28, 0.06, 0.013], [0.2, 0.6, 0.6, 0.66, 0.05, 0.012]])
    fig.add('Sleeve', base, (15, 13), parts.arm(fig), red, cloth, dye=1.0, both=True, fibres=fur(8000, 0.02, 0.0009, 0.95, None, 1.0, 0.12), counts=[(15, 13), (8, 6), (6, 3)])
    way = unit(c - b)
    cuff = moved(lathe([[-0.045, 0.07], [-0.047, 0.088], [-0.03, 0.1], [-0.005, 0.099], [0.012, 0.088], [0.012, 0.07]]), along(c - way * 0.02, way))
    fig.add('Cuff', cuff, (13, 5), only('LForearm'), white, curls, both=True, fibres=fleece(3500), density=0.85, counts=[(13, 5), (7, 3), (5, 2)])
    zig = lambda s: np.where((np.abs(((s.stitches(22)[0]) % 6 - 3)) > (s.stitches(22)[1] % 6) * 0.5 + 0.4)[..., None] & ((s.stitches(22)[1] % 12) < 6)[..., None], rgb(TRIM), rgb(HAT))
    parts.add_mittens(fig, 0.98, wool.yarn(zig, 0.06, 0.5), lambda s: wool.knit(*s.stitches(22), 0.006), low=(13, 8), thumb_colour=wool.yarn(rgb(HAT)), density=1.2, flat=0.72)


def head(fig):
    y0 = 0.79
    c = vec(0, y0, 0)
    solid = join(egg((0, y0 + 0.02, -0.005), (0.215, 0.19, 0.2)), egg((0, y0 - 0.045, 0.03), (0.21, 0.135, 0.175)), 0.05)
    for s in (1, -1):
        solid = join(solid, egg((0.105 * s, y0 - 0.02, 0.15), (0.08, 0.062, 0.062)), 0.03)
        solid = join(solid, bar((0.05 * s, y0 + 0.108, 0.175), (0.15 * s, y0 + 0.078, 0.145), 0.024, 0.028), 0.03)
    face = Face(fig, solid, c)
    az, el, r = 0.44, 0.17, 0.041
    for s in (1, -1):
        m = face.frame(az * s, el)
        solid = cut(solid, egg(m[:3, 3] + m[:3, 2] * 0.01, r * 1.15), 0.025)
    face.refresh(solid)
    base = rgb(SKIN)

    def skin(s):
        a, e = angles(s.p, c)
        q = s.p - [0, y0 - 0.012, 0.15]
        cheek = np.exp(-((np.abs(q[..., 0]) - 0.115) / 0.05) ** 2 - (q[..., 1] / 0.042) ** 2) * (s.p[..., 2] > 0)
        round_ = np.exp(-((np.abs(a) - az) / 0.2) ** 2 - ((e - el) / 0.17) ** 2)
        col = mix(base, rgb('#cf9070'), (0.35 * round_)[..., None])
        return wool.hues(mix(col, rgb('#d3573f'), (0.7 * cheek)[..., None]), s.p, 0.07)
    fig.add('Head', parts.warped_face(face.surface, 0.4, TURN * 0.999, -1.2, 0.8), (34, 17), only('Head'), skin, lambda s: wool.felt(s.p, 0.0018), fibres=fur(36000, 0.017, 0.0008, 0.96, None, 1.0, 0.1), density=1.5, fine=0.002, closed=False, inside=False, counts=[(34, 17), (15, 8), (9, 5)])
    lid = lambda s: wool.hues(rgb('#e0a680'), s.p, 0.08)
    for side, open_, tilt in ((1, 0.92, -0.24), (-1, 1.0, -0.22)):
        parts.add_eye(fig, face, side, az, el, r, None, lid, sink=0.0, open_=open_, tilt=tilt, low_open=-0.42, hood=0.2, felt=fur(1500, 0.012, 0.0008, 0.94), iris='#3d5a35', size=0.92, hole=0.5)
    grey = lambda s: wool.hues(rgb('#e9dfcf'), s.p, 0.12)
    parts.brow(fig, face, 'BrowL', [(0.15, 0.49), (0.42, 0.52), (0.74, 0.3)], 0.014, grey, 1, count=2400, long=0.036, lift=0.6)
    parts.brow(fig, face, 'BrowR', [(-0.15, 0.53), (-0.42, 0.58), (-0.74, 0.38)], 0.014, grey, 2, count=2400, long=0.036, lift=0.6)
    nose = join(egg((0.006, y0 - 0.002, 0.247), (0.06, 0.054, 0.056)), egg((0, y0 + 0.03, 0.2), (0.032, 0.04, 0.036)), 0.02)
    fig.add('Nose', radial(nose, (0.004, y0 + 0.004, 0.235), 0.25), (14, 9), only('Head'), lambda s: wool.hues(mix(rgb('#dd8a68'), rgb('#cf4f3a'), smooth(0.2, 0.3, s.p[..., 2])[..., None]), s.p, 0.08), lambda s: wool.felt(s.p, 0.0016), fibres=fur(4500, 0.015, 0.0008, 0.95, None, 1.0, 0.1), density=1.4, fine=0.002, counts=[(14, 9), (8, 5), (5, 3)])
    for side in (1, -1):
        m = face.frame(1.45 * side, 0.05, -0.01)
        parts.add_ear(fig, 'Ear' + 'LR'[side < 0], frame(m[:3, 3] - [0, 0.03, 0], unit(vec(0.5 * side, 0.0, 1)), unit(vec(0.75 * side, 1, 0))), 0.05, SKIN, '#d3745a')
    return face


def beard(fig, face):
    """A full cushion of carded wool, with many thin wavy locks that hang over it in rows, and a moustache on top."""
    c = face.centre
    y0 = c[1]
    white = rgb(BEARD)
    mine = dict(dye=1.0, slot='fur')
    bones = lambda p: {'Head': mix(0.45, 1.0, smooth(0.45, 0.68, p[:, 1])), 'Spine2': mix(0.55, 0.0, smooth(0.45, 0.68, p[:, 1]))}
    down = lambda n, long, lie=0.95: fur(n, long, 0.0011, lie, lambda p: np.broadcast_to(vec(0, -1, 0.05), p.shape), 0.3, 0.2)
    # Soft waves of wool and no grooves, because grooves look like wood.
    soft = lambda s: 0.006 * layers(np.stack([s.u * s.around * 1.0, s.along * 0.35], -1), 0.035, 6, 3) + 0.0012 * np.sin(s.u * s.around * 900 + 3 * noise(s.p, 0.03, 2))
    tone = lambda s: wool.hues(white, s.p, 0.09) * mix(0.72, 1.06, smooth(-0.004, 0.005, s.high))[..., None]
    depth = lambda a: 0.34 * np.cos(np.clip(a / 1.62, -1, 1) * HALF) ** 0.6

    def cushion(x, t, lift):
        a = x * 1.5
        top = face.surface.on(a, -0.12 + 0.12 * np.abs(x) ** 2)
        y = top[..., 1] - (1 - t) * (0.05 + depth(a))
        # It lies on the chin, then on the chest and the belly.
        k = 1 - t
        out = 0.052 * np.sin(np.clip(k * 1.1, 0, 1) * np.pi) ** 0.7
        head_ = np.stack([np.sin(a) * 0.205, y, np.cos(a) * 0.2 + 0.02], -1)
        chest = fig.body.at(a * 0.62, np.clip(y, 0.1, 0.62), 0.02)
        s = smooth(0.72, 0.56, y)[..., None]
        p = mix(head_, np.stack([chest[..., 0], y, chest[..., 2]], -1), s)
        return p + unit(p * [1, 0, 1]) * (out + lift)[..., None]
    fig.add('Beard', parts.slab(cushion, 0.03, 0.12), (30, 11), bones, tone, soft, open_cage=1.0, density=0.85, fibres=down(26000, 0.045), counts=[(30, 11), (14, 6), (8, 4)], **mine)

    r = np.random.default_rng(21)
    # The rows start at the lower edge, so the upper locks lie on top.
    for row, (t, count, spread) in enumerate(((0.2, 13, 0.78), (0.4, 15, 0.86), (0.58, 16, 0.93), (0.76, 17, 0.97), (0.93, 17, 0.99))):
        for i in range(count):
            x = np.clip(((i + 0.5) / count * 2 - 1) * spread + r.normal() * 0.02, -1, 1)
            long = r.uniform(0.3, 0.42) if row else r.uniform(0.24, 0.42)
            swing, turn = r.uniform(0.012, 0.022) * (1 if (i + row) % 2 else -1), r.uniform(0, 1)
            pts, out = [], []
            for k in np.linspace(0, 1, 5):
                at = t + 0.06 - k * long
                q = cushion(np.array([x]), np.array([max(at, 0.0)]), np.array([0.016 + 0.004 * row]))[0]
                q[1] += min(at, 0) * 0.33
                n = unit(q * [1, 0, 1])
                side = np.cross(vec(0, 1, 0), n)
                # A lock starts in the wool, stands out in its middle and curls at its end.
                pts.append(q + n * (0.021 * np.sin(k * np.pi * 0.8) - 0.012 * (k == 0)) + side * swing * np.sin((k * 1.3 + turn) * TURN) * k)
                out.append(unit(n + [0, 0.25, 0]))
            fig.lock(pts, out, r.uniform(0.05, 0.07), white * r.uniform(0.82, 1.06), bones, slot='fur')
    # The moustache: two thick waves from below the nose, with locks along them.
    for side in (1, -1):
        up = 0.012 if side > 0 else 0
        path = np.array([[0.004, y0 - 0.052, 0.25], [0.05 * side, y0 - 0.062, 0.262], [0.105 * side, y0 - 0.09, 0.236], [0.155 * side, y0 - 0.1, 0.196], [0.2 * side, y0 - 0.07 + up, 0.168], [0.212 * side, y0 - 0.035 + up, 0.16]])
        way = lambda p, side=side: unit(np.stack([np.full(len(p), side), -0.35 + 0 * p[:, 0], -0.4 + 0 * p[:, 0]], -1))
        fig.add('Moustache' + 'LR'[side < 0], tube(path, [[0, 0.02], [0.25, 0.037], [0.55, 0.031], [0.85, 0.014], [1, 0.004]], flat=0.8), (9, 10), only('Head'), tone, lambda s: 0.004 * layers(np.stack([s.u * s.around, s.along * 0.3], -1), 0.03, 8, 3), density=1.3, fine=0.0018, fibres=fur(5000, 0.045, 0.001, 0.92, way, 0.25, 0.2), counts=[(9, 10), (6, 5), (4, 3)], **mine)
        for i in range(11):
            s0 = 0.02 + 0.05 * i
            k = np.linspace(s0, s0 + 0.42, 5)
            p = spline(path, np.minimum(k, 1))
            n = unit(p - [0, y0 - 0.1, 0.06])
            lift = np.interp(k, [0, 0.25, 0.55, 0.85, 1], [0.02, 0.037, 0.031, 0.016, 0.006])
            around = (i % 4 - 1.2) * 0.55
            q = n * np.cos(around) + vec(0, 1, 0) * np.sin(around)
            fig.lock(p + q * (lift * 0.95 + 0.004)[:, None], unit(q), 0.05, white * r.uniform(0.85, 1.06), only('Head'), slot='fur')


def back_hair(fig, face):
    """The hair from ear to ear around the back, and the collar of curly wool below it."""
    tone = lambda s: wool.hues(rgb(BEARD), s.p, 0.1) * mix(0.72, 1.06, smooth(-0.004, 0.005, s.high))[..., None]
    comb = lambda s: 0.006 * layers(np.stack([s.u * s.around, s.along * 0.35], -1), 0.035, 4, 3)

    def at(x, t, lift):
        a = np.pi + x * 1.55
        p = face.surface.on(a, mix(-0.62 + 0.1 * np.sin(x * 14), 0.5, t))
        return p + unit(p - face.centre) * (lift + 0.012 + 0.03 * np.sin(np.clip(t * 1.1, 0, 1) * np.pi))[..., None]
    fig.add('Hair', parts.slab(at, 0.02, 0.08), (20, 6), only('Head'), tone, comb, density=0.6, dye=1.0, slot='fur', fibres=fur(9000, 0.045, 0.0011, 0.93, lambda p: np.broadcast_to(vec(0, -1, 0), p.shape), 0.3, 0.2), counts=[(20, 6), (10, 3), (6, 2)])
    a = np.linspace(np.pi, 3 * np.pi, 33)
    ring = np.stack([np.sin(a) * 0.165, 0.6 + 0.012 * np.sin(a * 2) - 0.02 * np.cos(a), np.cos(a) * 0.17 - 0.005], -1)
    white = lambda s: wool.hues(rgb(FLEECE), s.p, 0.12) * mix(0.7, 1.1, smooth(-0.004, 0.01, s.high))[..., None]
    fig.add('Collar', tube(ring, 0.042, flat=0.9, up=(0, 1, 0), round_ends=False), (8, 24), only('Spine2'), white, lambda s: 0.009 * layers(s.p, 0.03, 6, 3) + 0.004 * np.abs(noise(s.p, 0.012, 9)), fibres=fur(6000, 0.02, 0.0014, 0.55, None, 1.5, 0.12), density=0.7, counts=[(8, 24), (5, 11), (3, 7)])


def hat(fig):
    """Thick felt that is too tall to stand: it breaks twice and the end hangs down on the left."""
    y0 = 0.79
    path = [[0, y0 + 0.128, -0.03], [0.0, y0 + 0.2, -0.045], [-0.012, y0 + 0.31, -0.075], [0.0, y0 + 0.42, -0.085], [0.05, y0 + 0.515, -0.1], [0.13, y0 + 0.535, -0.1], [0.195, y0 + 0.47, -0.08], [0.222, y0 + 0.37, -0.055]]
    rows = [[0, 0.212], [0.12, 0.228], [0.26, 0.2], [0.4, 0.15], [0.52, 0.112], [0.64, 0.085], [0.76, 0.062], [0.88, 0.042], [1, 0.022]]
    folds = Creases([[0.1, 0.24, 0.5, 0.28, 0.035, 0.026], [0.45, 0.31, 0.9, 0.27, 0.035, 0.028], [0.85, 0.36, 1.25, 0.33, 0.033, 0.024], [0.2, 0.42, 0.6, 0.45, 0.03, 0.022], [0.6, 0.47, 1.05, 0.43, 0.03, 0.022], [0.0, 0.53, 0.4, 0.55, 0.026, 0.016], [0.5, 0.6, 0.95, 0.57, 0.026, 0.015], [0.1, 0.67, 0.6, 0.69, 0.024, 0.013], [0.3, 0.12, 0.42, 0.24, 0.035, 0.014], [0.7, 0.1, 0.62, 0.22, 0.035, 0.014], [0.95, 0.14, 1.05, 0.26, 0.035, 0.014]], wide=1.3)
    base, mid = tube(path, rows, up=(0, 0, 1), round_ends=False), tube(path, 1e-5, up=(0, 0, 1), round_ends=False)

    def felt(u, v):
        p = base(u, v)
        return p + unit(p - mid(u, v)) * folds(u, v)[..., None]
    red = lambda s: wool.hues(rgb(HAT), s.p, 0.14)
    fig.add('Hat', felt, (24, 26), only('Head'), red, dye=1.0, slot='hat', relief=lambda s: wool.felt(s.p, 0.0024), fibres=fur(20000, 0.022, 0.0009, 0.95, None, 1.0, 0.12), density=0.95, counts=[(24, 26), (12, 12), (7, 6)])
    # The band is knitted and turned up, with a pattern.
    m = placed((0, y0 + 0.1, -0.022), rotation(x=-0.26, z=0.04))
    band = lathe([[0.03, 0.212, 0.205], [-0.004, 0.226, 0.22], [0.0, 0.25, 0.243], [0.035, 0.257, 0.25], [0.078, 0.252, 0.246], [0.09, 0.238, 0.232], [0.082, 0.222, 0.216]], lambda p, a, v: p + np.stack([0 * a, 0.009 * np.sin(a * 2 + 1.4) + 0.004 * np.sin(a * 5), 0 * a], -1))
    chart = ['.....#.....#', '#...###...##', '.#.#####.#.#', '..#######..#', '.#.#####.#.#', '#...###...##', '.....#.....#']

    def pattern(s):
        c, r = s.stitches(72)
        on = wool.chart(chart, c, r - 5) & (r > 5) & (r < 12)
        return np.where(on[..., None], rgb('#3f7050'), rgb(TRIM))
    fig.add('Band', moved(band, m), (28, 7), only('Head'), wool.yarn(pattern, 0.06, 0.6), lambda s: wool.knit(*s.stitches(72)), density=1.05, counts=[(28, 7), (14, 3), (8, 2)])
    end = np.array(path[-1])
    parts.pompon(fig, 'Pompon', end + [0.008, -0.045, 0.008], 0.056, only('Head'), '#f0e6d4')
