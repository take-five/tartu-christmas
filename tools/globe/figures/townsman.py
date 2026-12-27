"""A townsman: a coat down to the ankles that is wide like a bell, a collar of fur, a large moustache and a läkiläki whose flaps stand out."""
import numpy as np
import parts
import wool
from parts import Wrap, along, fur, only
from shape import Creases, ball, frame, lathe, layers, mix, moved, placed, rgb, rotation, scattered, smooth, spline, tube, unit, vec, TURN

SKIN, HAIR, COAT, LINE, FLEECE, HAT, CREAM = '#eebf9a', '#8a5a36', '#465c80', '#d8954a', '#cdb594', '#7a4630', '#f0e4cc'


def make(fig):
    j = fig.joints
    trunk = parts.torso(fig, long=True, front=0.6, back=0.3)
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    fig.add('Trousers', tube([hip, knee, ankle + [0, 0.02, 0]], [[0, 0.1], [0.5, 0.09], [1, 0.088]], round_ends=False), (11, 5), parts.leg(fig), lambda s: wool.hues(rgb('#4a4038'), s.p, 0.12), lambda s: wool.felt(s.p, 0.0016), both=True, density=0.5, counts=[(11, 5), (6, 3), (5, 1)])
    parts.add_boots(fig, 0.18, 0.31, 0.15, lambda s: wool.hues(rgb('#3a2c28'), s.p, 0.14, size=0.03), lambda s: wool.felt(s.p, 0.0014), slouch=0.008, leg_wide=0.082, trim='#c9a878', fibres=fur(6000, 0.018, 0.0008, 0.95))
    coat(fig, trunk)
    y0 = 1.21
    face = parts.doll_head(fig, y0, (0.178, 0.19, 0.176), SKIN, '#d8543f', nose=0.044, neck=0.1, hair=HAIR, pink='#dd8a72', eyes=(0.4, 0.17, 0.025), mouth=(0.24, -0.12, 0.016), brows=(0.5, 0.06, 0.1), arc=TURN * 0.999, high=1.05)
    for side in (1, -1):
        parts.add_ear(fig, 'Ear' + 'LR'[side < 0], frame(face.on(1.5 * side, -0.05, 0.0), unit(vec(0.55 * side, 0, 1)), unit(vec(0.5 * side, 1, 0))), 0.046, SKIN, '#d98a70')
        hairs = lambda s: wool.hues(rgb(HAIR), s.p, 0.2)
        parts.brow(fig, face, 'Bush' + 'LR'[side < 0], [(0.22 * side, 0.5), (0.44 * side, 0.52), (0.68 * side, 0.36)], 0.01, hairs, 3 + side, count=1500, long=0.034)
    moustache(fig, face)
    back_hair(fig, face)
    ear_hat(fig, y0)
    top_hat(fig, y0)
    collar(fig)
    parts.add_mug(fig, '#7a4a5c', CREAM, 1.05)


def moustache(fig, face):
    """A roll of carded wool that hides the upper lip. Its ends hang and turn up."""
    y0 = face.centre[1]
    r = np.random.default_rng(5)
    brown = rgb(HAIR)
    mine = dict(dye=1.0, slot='fur')
    for side in (1, -1):
        up = 0.014 if side > 0 else 0
        path = np.array([[0.002, y0 - 0.046, 0.186], [0.045 * side, y0 - 0.055, 0.2], [0.095 * side, y0 - 0.083, 0.182], [0.14 * side, y0 - 0.1, 0.15], [0.182 * side, y0 - 0.075 + up, 0.128], [0.196 * side, y0 - 0.036 + up, 0.122]])
        way = lambda p, side=side: unit(np.stack([np.full(len(p), side), -0.4 + 0 * p[:, 0], -0.4 + 0 * p[:, 0]], -1))
        tone = lambda s: wool.hues(brown, s.p, 0.13)
        fig.add('Moustache' + 'LR'[side < 0], tube(path, [[0, 0.022], [0.25, 0.038], [0.55, 0.031], [0.85, 0.014], [1, 0.004]], flat=0.8), (9, 10), only('Head'), tone, lambda s: 0.004 * layers(np.stack([s.u * s.around, s.along * 0.3], -1), 0.03, 8, 3), density=1.3, fine=0.0018, fibres=fur(5000, 0.042, 0.001, 0.92, way, 0.25, 0.2), counts=[(9, 10), (6, 5), (4, 3)], **mine)
        for i in range(10):
            k = np.linspace(0.02 + 0.055 * i, 0.44 + 0.055 * i, 5)
            p = spline(path, np.minimum(k, 1))
            n = unit(p - [0, y0 - 0.08, 0.04])
            lift = np.interp(k, [0, 0.25, 0.55, 0.85, 1], [0.022, 0.038, 0.031, 0.016, 0.006])
            around = (i % 4 - 1.2) * 0.55
            q = n * np.cos(around) + vec(0, 1, 0) * np.sin(around)
            fig.lock(p + q * (lift * 0.95 + 0.004)[:, None], unit(q), 0.045, brown * r.uniform(0.8, 1.15), only('Head'), slot='fur')


def back_hair(fig, face):
    def at(x, t, lift):
        a = np.pi + x * 1.5
        p = face.surface.on(a, mix(-0.5 + 0.08 * np.sin(x * 13), 0.95, t))
        return p + unit(p - face.centre) * (lift + 0.008 + 0.02 * np.sin(np.clip(t * 1.1, 0, 1) * np.pi))[..., None]
    fig.add('Hair', parts.slab(at, 0.018, 0.08), (20, 7), only('Head'), lambda s: wool.hues(rgb(HAIR), s.p, 0.13), lambda s: 0.005 * layers(np.stack([s.u * s.around, s.along * 0.35], -1), 0.03, 4, 3), density=0.7, dye=1.0, slot='fur', fibres=fur(9000, 0.04, 0.0011, 0.93, lambda p: np.broadcast_to(vec(0, -1, 0), p.shape), 0.3, 0.2), counts=[(20, 7), (10, 3), (6, 2)])


def coat(fig, trunk):
    body = [[0.1, 0.345, 0.34, 0.0], [0.22, 0.322, 0.315, 0.0], [0.36, 0.292, 0.285, 0.0], [0.5, 0.262, 0.256, 0.0], [0.64, 0.238, 0.238, 0.004], [0.76, 0.224, 0.222, 0.004], [0.86, 0.206, 0.2, 0.0], [0.94, 0.175, 0.172, 0.0], [1.0, 0.145, 0.15, 0.0], [1.06, 0.13, 0.14, 0.0]]
    fig.body = Wrap(body)
    folds = Creases(scattered(31, 8, (0, 1, 0.4, 0.68), (-0.35, 0.35), (0.2, 0.36), (0.035, 0.05), (0.006, 0.011)), wide=2.6)

    def drop(p, a, v):
        k = smooth(0.62, 0.12, p[..., 1])
        q = p + unit(p * [1, 0, 1]) * (folds(a / TURN + 0.5, v) + 0.028 * k * np.sin(a * 6 + 0.8 * np.sin(a * 2) + 0.4))[..., None]
        q[..., 1] += (0.012 * np.sin(a + 1) + 0.008 * np.sin(a * 6)) * k
        return q
    rings = [[0.115, 0.325, 0.32], [0.088, 0.348, 0.343], [0.096, 0.362, 0.357], [0.14, 0.354, 0.349]] + [r for r in body if r[0] > 0.2]

    def checks(a, y):
        """Two threads each way, as in a heavy blanket."""
        x, t = a / TURN * 18, y / 0.105
        line = lambda k: (np.abs(k % 1 - 0.42) < 0.03) | (np.abs(k % 1 - 0.58) < 0.03)
        return line(x), line(t)

    def cloth(s):
        a = np.arctan2(s.p[..., 0], s.p[..., 2])
        x, t = checks(a, s.p[..., 1])
        twill = 1 + 0.09 * np.sin((s.p[..., 1] * 95 + a * 34) * TURN / 2)
        c = mix(rgb(COAT) * twill[..., None], rgb(LINE), (0.42 * x + 0.42 * t)[..., None])
        return wool.hues(c, s.p, 0.08)
    dyed = lambda s: 1 - 0.5 * np.clip(np.sum(checks(np.arctan2(s.p[..., 0], s.p[..., 2]), s.p[..., 1]), 0), 0, 1)
    felt = lambda s: wool.felt(s.p, 0.0018)
    soft = fur(14000, 0.018, 0.0009, 0.95, None, 1.0, 0.08)
    fig.add('Coat', lathe(rings, drop), (46, 18), trunk, cloth, felt, dye=dyed, density=1.05, fibres=soft, counts=[(48, 18), (22, 8), (12, 4)])

    def edge(x, t, lift):
        y = mix(0.098, 0.95, t)
        a = -0.1 + x * 0.24
        return drop(fig.body.at(a, y, lift + 0.012), a, 0 * a + mix(0.1, 1, t))
    plain = lambda s: wool.hues(rgb(COAT) * 0.86, s.p, 0.1)
    piece = fig.add('Front', parts.slab(edge, 0.017, 0.12), (8, 15), trunk, cloth, felt, dye=dyed, density=1.0, open_cage=0.8, counts=[(8, 15), (5, 6), (4, 3)])
    t = np.linspace(0.02, 0.98, 80)
    line = edge(0 * t - 0.86, t, 0 * t + 0.018)
    piece.extra.append(parts.running(line, unit(line * [1, 0, 1]), 0.012, 0.01, 0.0022, CREAM))
    for i, t in enumerate((0.34, 0.5, 0.66, 0.82)):
        for k, x in enumerate((-0.52, 0.52)):
            p = edge(np.array([x]), np.array([t]), np.array([0.02]))[0]
            parts.add_button(fig, f'Button{i}{k}', frame(p, fig.body.out(np.arctan2(p[0], p[2]), p[1])), 0.021, trunk, '#d8a23a', thread='#4a2c1c')
    for side in (1, -1):
        def flap(x, t, lift, side=side):
            a = side * 0.95 + x * 0.27
            return drop(fig.body.at(a, mix(0.43, 0.49, t) + 0.012 * x * side, lift + 0.012 + 0.012 * (1 - t)), a, 0 * a + 0.42)
        piece = fig.add('Pocket' + 'LR'[side < 0], parts.slab(flap, 0.012, 0.1), (12, 3), trunk, plain, felt, dye=1.0, density=0.9, open_cage=0.8, levels=(0, 1), counts=[(12, 3), (6, 1), (5, 1)])
        x = np.linspace(-0.9, 0.9, 30)
        ring = flap(x, 0 * x + 0.16, 0 * x + 0.013)
        piece.extra.append(parts.running(ring, unit(ring * [1, 0, 1]), 0.011, 0.009, 0.002, CREAM))

    # A half belt with two buttons keeps the folds at the back together.
    def belt(x, t, lift):
        a = np.pi + x * 0.62
        return fig.body.at(a, mix(0.55, 0.605, t) - 0.008 * np.cos(x * 1.5), lift + 0.014)
    fig.add('HalfBelt', parts.slab(belt, 0.013, 0.1), (12, 3), trunk, plain, felt, dye=1.0, density=0.85, open_cage=0.8, levels=(0, 1), counts=[(12, 3), (6, 1), (5, 1)])
    for side in (1, -1):
        p = belt(np.array([0.78 * side]), np.array([0.5]), np.array([0.016]))[0]
        parts.add_button(fig, 'Back' + 'LR'[side < 0], frame(p, unit(p * [1, 0, 1])), 0.018, trunk, '#d8a23a', thread='#4a2c1c')

    j = fig.joints
    b, c = j['LForearm'], j['LHand']
    base = parts.sleeve(fig, 0.12, 0.084, elbow=1.0, wrist=1.02, bunch=0.01, end=-0.02, creases=[[0.55, 0.42, 0.95, 0.5, 0.05, 0.012], [0.1, 0.3, 0.45, 0.4, 0.055, 0.011], [0.7, 0.2, 1.05, 0.28, 0.055, 0.011]])
    fig.add('Sleeve', base, (15, 13), parts.arm(fig), lambda s: wool.hues(rgb(COAT) * (1 + 0.09 * np.sin((s.v * 60 + s.u * 26) * TURN / 2))[..., None], s.p, 0.09), felt, dye=1.0, both=True, fibres=fur(7000, 0.018, 0.0009, 0.95, None, 1.0, 0.08), counts=[(15, 13), (8, 6), (6, 3)])
    way = unit(c - b)
    cuff = moved(lathe([[-0.06, 0.078], [-0.064, 0.092], [-0.04, 0.105], [-0.008, 0.102], [0.006, 0.088], [-0.004, 0.066]]), along(c - way * 0.01, way))
    fig.add('Cuff', cuff, (13, 5), only('LForearm'), lambda s: wool.hues(rgb(FLEECE), s.p, 0.14), lambda s: 0.006 * layers(s.p, 0.025, 6, 3), both=True, density=0.8, fibres=fur(5000, 0.028, 0.0012, 0.75, None, 1.2, 0.16), dye=1.0, slot='cloth', counts=[(13, 5), (7, 3), (5, 2)])
    parts.add_mittens(fig, 0.98, wool.yarn(rgb('#b8842f')), lambda s: wool.knit(*s.stitches(22), 0.006), low=(13, 8), thumb_colour=wool.yarn(rgb('#b8842f')), density=1.0, flat=0.72)


def collar(fig):
    """A shawl of long fur that is wide on the shoulders and closed by one large button."""
    a = np.linspace(0.12, TURN + 0.02, 33)
    ring = np.stack([np.sin(a) * mix(0.158, 0.17, np.abs(np.sin(a))), 0.965 - 0.055 * np.cos(a) + 0.006 * np.sin(a * 3), np.cos(a) * 0.165 + 0.008], -1)
    out = lambda p: unit(p * [1, 0, 1] - vec(0, 0.12, 0))
    fig.add('Collar', tube(ring, [[0, 0.05], [0.25, 0.07], [0.5, 0.066], [0.75, 0.07], [1, 0.052]], flat=0.8, up=(0, 1, 0)), (9, 24), only('Spine2'), lambda s: wool.hues(rgb(FLEECE), s.p, 0.16), lambda s: 0.009 * layers(s.p, 0.035, 6, 3), fibres=fur(20000, 0.042, 0.0012, 0.75, out, 0.6, 0.2), density=0.85, dye=1.0, slot='cloth', counts=[(9, 24), (5, 12), (4, 7)])


def ear_hat(fig, y0):
    """The läkiläki: a crown of thick felt, a high front of fur, and two flaps that do not hang any more."""
    mine = dict(worn='hat1')
    m = placed((0.0, y0 + 0.075, -0.012), rotation(x=-0.1, z=-0.04))
    furry = lambda n, flow: dict(dye=1.0, slot='cloth', fibres=fur(n, 0.036, 0.0012, 0.76, flow, 0.6, 0.2))
    pelt, lumps = lambda s: wool.hues(rgb(FLEECE), s.p, 0.16), lambda s: 0.007 * layers(s.p, 0.03, 6, 3)
    dent = lambda p, a, v: p - vec(0, 0.022, 0) * (np.exp(-(p[..., :1] / 0.045) ** 2) * smooth(0.7, 0.95, v)[..., None])
    crown = lathe([[0.03, 0.188, 0.186], [0.08, 0.198, 0.194], [0.15, 0.194, 0.19], [0.2, 0.165, 0.162], [0.222, 0.1, 0.1], [0.226, 0.0, 0.0]], dent)

    def stitched(s):
        seam = np.minimum(np.abs((s.u * 4) % 1 - 0.5) * s.around / 4, 1)
        return mix(wool.hues(rgb(HAT), s.p, 0.13), rgb(CREAM), ((np.abs(seam - 0.012) < 0.0018) & (np.sin(s.along * 420) > -0.2)).astype(float)[..., None])
    fig.add('Crown', moved(crown, m), (24, 9), only('Head'), stitched, lambda s: wool.felt(s.p, 0.0018) - 0.004 * np.exp(-(np.abs((s.u * 4) % 1 - 0.5) * s.around / 4 / 0.004) ** 2), density=0.85, dye=1.0, slot='hat', fibres=fur(5000, 0.014, 0.0008, 0.95), counts=[(24, 9), (12, 4), (8, 3)], **mine)
    # The band is low at the back.
    a = np.linspace(0, TURN, 33)
    ring = np.stack([np.sin(a) * 0.196, 0.024 + 0.014 * np.cos(a), np.cos(a) * 0.194], -1)
    fig.add('Band', moved(tube(ring, 0.038, flat=0.7, up=(0, 1, 0), round_ends=False), m), (7, 24), only('Head'), pelt, lumps, density=0.8, counts=[(7, 24), (4, 12), (3, 7)], **mine, **furry(9000, lambda p: unit((p - [0, y0, 0]) * [1, 0, 1] + [0, 0.1, 0])))

    def shield(x, t, lift):
        a = x * 0.72
        high = 0.13 * (1 - 0.32 * np.abs(x) ** 3)
        r = 0.205 + 0.018 * np.sin(t * 2.4) + lift
        return np.stack([np.sin(a) * r, 0.022 + t * high, np.cos(a) * r], -1)
    fig.add('Shield', moved(parts.slab(shield, 0.03, 0.14), m), (16, 7), only('Head'), pelt, lumps, density=0.9, open_cage=0.9, counts=[(16, 7), (8, 3), (5, 2)], **mine, **furry(8000, lambda p: np.broadcast_to(vec(0, 1, 0.25), p.shape)))
    for side in (1, -1):
        rise = 0.02 if side > 0 else -0.05

        def flap(x, t, lift, side=side, rise=rise):
            # From the band to the side. The end is round and bends down.
            k = 1 - t
            wide = 0.085 * np.sqrt(np.clip(1 - (k ** 5), 0, 1)) * (1 + 0.15 * np.sin(k * 3))
            px = 0.185 + 0.205 * k
            py = 0.035 + rise * k + 0.05 * np.sin(k * 2.3) - 0.05 * k ** 3 + lift
            return np.stack([side * px, py - 0.03 * x * x, side * x * wide - 0.01 - 0.03 * k], -1)
        name = 'Flap' + 'LR'[side < 0]
        away = lambda p, side=side: np.broadcast_to(vec(side, -0.1, 0), p.shape)
        fig.add(name, moved(parts.slab(flap, 0.034, 0.16), m), (14, 9), only('Head'), pelt, lumps, density=0.95, open_cage=0.9, counts=[(14, 9), (7, 4), (5, 2)], **mine, **furry(8000, away))
        end = (m @ np.append(flap(np.array([0.0]), np.array([0.03]), np.array([0.0]))[0], 1))[:3]
        parts.cord(fig, name + 'Cord', [end, end + vec(0.02 * side, -0.03, 0), end + vec(0.012 * side, -0.085, 0.006), end + vec(0.022 * side, -0.13, 0)], 0.0055, only('Head'), CREAM, low=(4, 7), counts=[(4, 7), (3, 3), (3, 2)], levels=(0, 1), density=0.7, **mine)


def top_hat(fig, y0):
    """The other choice: a tall hat of soft felt that lost its shape."""
    mine = dict(worn='hat2', slot='hat', dye=1.0)
    m = placed((0.0, y0 + 0.1, -0.012), rotation(x=-0.08, z=0.09))

    def tired(p, a, v):
        k = smooth(0.06, 0.3, p[..., 1])
        q = p + np.stack([0.045 * k ** 2, -0.02 * k * np.sin(a + 0.5), -0.02 * k], -1)
        # The middle of the hat sinks into one deep fold.
        return q - unit(p * [1, 0, 1] + 1e-9) * (0.016 * np.exp(-((p[..., 1] - 0.17 - 0.02 * np.sin(a)) / 0.022) ** 2))[..., None]
    crown = lathe([[0.0, 0.178, 0.176], [0.06, 0.18, 0.178], [0.17, 0.17, 0.168], [0.27, 0.186, 0.184], [0.3, 0.18, 0.178], [0.306, 0.15, 0.15], [0.3, 0.0, 0.0]], tired)
    felt = lambda s: wool.felt(s.p, 0.002)
    tone = lambda s: wool.hues(rgb(HAT), s.p, 0.14)
    fig.add('TallHat', moved(crown, m), (24, 11), only('Head'), tone, felt, density=0.8, fibres=fur(7000, 0.016, 0.0008, 0.95), counts=[(24, 11), (12, 5), (8, 3)], **mine)
    wave = lambda p, a, v: p + vec(0, 1, 0) * (smooth(0.19, 0.29, np.hypot(p[..., 0], p[..., 2])) * (0.03 * np.sin(a) ** 2 - 0.012 + 0.008 * np.sin(a * 3 + 1)))[..., None]
    brim = lathe([[0.0, 0.17, 0.168], [-0.006, 0.22, 0.22], [-0.004, 0.272, 0.27], [0.006, 0.282, 0.28], [0.014, 0.27, 0.268], [0.016, 0.2, 0.198], [0.02, 0.174, 0.172]], wave)
    fig.add('Brim', moved(brim, m), (28, 6), only('Head'), tone, felt, density=0.75, fibres=fur(5000, 0.016, 0.0008, 0.95), counts=[(28, 6), (14, 3), (8, 2)], **mine)
    band = lathe([[0.018, 0.18, 0.178], [0.02, 0.189, 0.187], [0.06, 0.19, 0.188], [0.063, 0.181, 0.179]])
    fig.add('Ribbon', moved(band, m), (24, 4), only('Head'), lambda s: wool.hues(rgb('#a8353a'), s.p, 0.08), lambda s: 0.0008 * np.sin(s.u * 900), density=0.7, worn='hat2', counts=[(24, 4), (12, 2), (8, 1)])
    # A sprig of holly.
    for i, (x, y, r) in enumerate(((-0.03, 0.045, 0.014), (-0.05, 0.036, 0.013), (-0.04, 0.062, 0.012))):
        fig.add(f'Berry{i}', moved(ball((x, y, 0.2), (r, r, r)), m), (7, 5), only('Head'), '#c8282c', flags=1, density=0.7, levels=(0, 1), worn='hat2', counts=[(7, 5), (5, 3), (3, 2)])
    for i, turn in enumerate((0.5, 1.7, -0.6)):
        leaf = lambda x, t, lift, turn=turn: np.stack([-0.04 + np.cos(turn) * t * 0.085 - np.sin(turn) * x * 0.022 * np.sin(np.clip(t, 0.02, 0.98) * np.pi) ** 0.7, 0.046 + np.sin(turn) * t * 0.085 + np.cos(turn) * x * 0.022 * np.sin(np.clip(t, 0.02, 0.98) * np.pi) ** 0.7, 0.194 + 0.02 * np.sin(t * 3) + lift], -1)
        fig.add(f'Leaf{i}', moved(parts.slab(leaf, 0.006, 0.1), m), (7, 4), only('Head'), lambda s: wool.hues(rgb('#3f7a4a'), s.p, 0.14), lambda s: wool.felt(s.p, 0.001), density=0.8, open_cage=0.8, levels=(0, 1), worn='hat2', counts=[(7, 4), (4, 2), (4, 1)])
