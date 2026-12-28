"""The devil of Devil's Bridge: a round rascal of red wool in green trousers that are held by one strap. He has goat's ears, two horns that are not alike, a tooth that looks out, and a striped scarf.
His bones are in src/globe/places/bones.js. The arms lie along x, and `Ball` is the snowball in his right hand."""
import numpy as np
import parts
import wool
from parts import HALF, Face, Wrap, along, angles, carve, fur, near, only
from shape import TURN, Creases, ball, bar, cut, egg, frame, join, lathe, layers, mix, moved, noise, placed, rgb, rotation, scattered, smooth, tube, unit, vec

RED, DEEP, PINK, COAL, HORN, MOSS, MUSTARD, CREAM = '#cf2f2a', '#8f1c22', '#f08a7c', '#2b2229', '#ecd6a4', '#3d6b4a', '#eeb536', '#f7ecd6'
Y0 = 1.1


def make(fig):
    j = fig.joints
    j['LFinger2'], j['LFinger01'], j['LToe0'], j['LCalf'] = j['LHand'] + vec(0.1, 0, 0), j['LHand'] + vec(0.03, 0, 0.06), j['LFoot'] + vec(0.05, 0, 0.12), j['LFoot'] + vec(0, 0.1, 0)
    body(fig)
    trousers(fig)
    arms(fig)
    scarf(fig)
    head(fig)
    tail(fig)
    snow = lambda s: wool.hues(rgb('#fbfcff'), s.p, 0.05)
    fig.add('Snowball', ball(j['Ball'], 0.058), (12, 8), only('Ball'), snow, lambda s: 0.006 * layers(s.p, 0.035, 5, 3), density=0.8, fibres=fur(1500, 0.016, 0.0009, 0.9), counts=[(12, 8), (7, 5), (5, 3)])


red = lambda s: wool.hues(rgb(RED), s.p, 0.13)
down = lambda p: np.broadcast_to(vec(0, -1, 0.1), p.shape)


def body(fig):
    fig.body = Wrap([[0.1, 0.16, 0.16, 0.0], [0.16, 0.26, 0.255, 0.005], [0.26, 0.325, 0.32, 0.02], [0.38, 0.335, 0.335, 0.03], [0.5, 0.3, 0.3, 0.025], [0.62, 0.25, 0.24, 0.01], [0.72, 0.205, 0.19, 0.0], [0.8, 0.165, 0.158, 0.0], [0.88, 0.13, 0.13, 0.0]])
    rows = [[0.08, 0.0, 0.0, 0.0]] + fig.body.rows.tolist()
    fig.add('Body', lathe(rows), (30, 13), only('Body'), red, lambda s: wool.felt(s.p, 0.003), fibres=fur(20000, 0.03, 0.0011, 0.9, down, 0.3, 0.18), density=0.8, counts=[(30, 13), (15, 7), (9, 4)])


def trousers(fig):
    trunk = only('Body')
    folds = Creases(scattered(4, 9, (0, 1, 0.3, 0.8), (-0.4, 0.4), (0.12, 0.28), (0.04, 0.06), (0.008, 0.014)), wide=2.6)
    cord = lambda s: 0.0032 * np.abs(np.sin(s.u * TURN * 34)) ** 0.7 + wool.felt(s.p, 0.001)
    green = lambda s: wool.hues(rgb(MOSS), s.p, 0.12) * (0.72 + 0.34 * np.abs(np.sin(s.u * TURN * 34)))[..., None]

    def bag(p, a, v):
        q = p + unit(p * [1, 0, 1] + 1e-9) * folds(a / TURN + 0.5, v)[..., None]
        # The waist hangs lower on his left side, where the strap is missing.
        q[..., 1] -= (0.03 * smooth(-0.1, 0.3, q[..., 0]) + 0.014 * np.sin(a * 2)) * smooth(0.3, 0.44, p[..., 1])
        return q
    rows = [[0.09, 0.0, 0.0, 0.0], [0.09, 0.2, 0.2, 0.0], [0.15, 0.292, 0.288, 0.005], [0.25, 0.356, 0.352, 0.02], [0.36, 0.366, 0.366, 0.03], [0.43, 0.352, 0.352, 0.03], [0.475, 0.342, 0.342, 0.027], [0.485, 0.33, 0.33, 0.027], [0.47, 0.32, 0.32, 0.027]]
    fig.add('Trousers', lathe(rows, bag), (34, 12), trunk, green, cord, density=1.0, counts=[(34, 12), (17, 6), (10, 4)])
    band = [bag(np.stack([np.sin(t) * 0.35, 0 * t + 0.462, np.cos(t) * 0.35 + 0.027], -1), t, 0 * t + 0.8) for t in [np.linspace(-np.pi, np.pi, 41)]][0]
    fig.add('Band', tube(band, 0.024, flat=0.5, up=(0, 0.02, 1), round_ends=False), (7, 32), trunk, lambda s: wool.hues(rgb(MOSS) * 0.75, s.p, 0.1), lambda s: 0.0016 * np.abs(np.sin(s.v * 420)), density=0.7, counts=[(7, 32), (4, 16), (3, 9)])
    # Short legs of the trousers, bare shins with red fur, and boots.
    j = fig.joints
    hip, foot = j['LFoot'] + vec(-0.01, 0.17, -0.01), j['LFoot']
    shares = lambda p: {'Body': smooth(0.11, 0.2, p[:, 1]), 'LFoot': 1 - smooth(0.11, 0.2, p[:, 1])}
    fig.add('TrouserLeg', tube([hip, foot + vec(0, 0.09, -0.005)], [[0, 0.13], [0.7, 0.122], [0.92, 0.126], [1, 0.108]], round_ends=False), (14, 5), shares, green, cord, both=True, density=0.7, counts=[(14, 5), (8, 3), (5, 2)])
    parts.add_boots(fig, 0.2, 0.31, 0.16, lambda s: wool.hues(rgb('#4a3038'), s.p, 0.12), lambda s: wool.felt(s.p, 0.0016), sole='#2a1c20', trim=MUSTARD, slouch=0.008, leg_wide=0.09, fibres=fur(6000, 0.02, 0.0009, 0.94), up=0.05, low=(18, 11))
    for piece in fig.pieces[-2:]:
        piece.bones = only('LFoot')
    # The strap goes over his right shoulder, and a large button holds it.
    line = [fig.body.at(a, y, 0.022) for a, y in ((-0.42, 0.46), (-0.45, 0.56), (-0.55, 0.68), (-0.72, 0.76))] + [vec(-0.155, 0.815, 0.0)] + [fig.body.at(a, y, 0.02) for a, y in ((-2.5, 0.74), (-2.75, 0.62), (-2.85, 0.47))]
    fig.add('Strap', tube(line, 0.034, flat=0.28, up=(0, 0, 1), round_ends=False), (8, 18), trunk, wool.yarn(rgb(MOSS) * 0.85), lambda s: wool.rib(s.u * s.around / 0.018, s.along / 0.015, 1, 1, 0.006), density=0.9, counts=[(8, 18), (5, 9), (3, 6)])
    p, o = fig.body.at(-0.42, 0.475, 0.046), fig.body.out(-0.42, 0.475)
    parts.add_button(fig, 'Button', frame(p, o), 0.04, trunk, '#d99a3c', wood=True, thread=CREAM)
    # The other button is there too, but its strap is lost.
    p, o = fig.body.at(0.42, 0.45, 0.045), fig.body.out(0.42, 0.45)
    parts.add_button(fig, 'Lost', frame(p, o), 0.036, trunk, '#4f7fa8', thread=CREAM)
    pocket(fig, bag)


def pocket(fig, bag):
    trunk = only('Body')
    wrap = Wrap([[0.15, 0.292, 0.288, 0.005], [0.25, 0.356, 0.352, 0.02], [0.36, 0.366, 0.366, 0.03], [0.43, 0.352, 0.352, 0.03]])
    at = lambda x, t, lift: wrap.at(0.62 + x * 0.27, mix(0.205, 0.365, t) + 0.018 * x, lift + 0.012)
    checks = lambda s: np.where(((np.floor(s.u * 13) + np.floor(s.v * 6)) % 2 == 0)[..., None], rgb(MUSTARD), rgb('#c8642c'))
    piece = fig.add('Patch', parts.slab(at, 0.014, 0.14), (9, 6), trunk, checks, lambda s: wool.felt(s.p, 0.0016), density=1.0, open_cage=0.8, counts=[(9, 6), (5, 3), (4, 2)])
    x = np.linspace(-0.88, 0.88, 26)
    o = 0 * x
    ring = np.concatenate([at(o - 0.9, (x + 1) / 2, o + 0.01), at(x, o + 0.92, o + 0.01), at(o + 0.9, (1 - x) / 2, o + 0.01), at(-x, o + 0.08, o + 0.01)])
    piece.extra.append(parts.along_edge(ring, 0.024, 0.03, unit(ring * [1, 0, 1]), 0.0034, CREAM))


def arms(fig):
    j = fig.joints
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']

    def shares(p):
        fore, own = smooth(b[0] - 0.06, b[0] + 0.06, p[:, 0]), smooth(a[0] - 0.07, a[0] + 0.05, p[:, 0])
        return {'Body': 1 - own, 'LUpperArm': own * (1 - fore), 'LForearm': own * fore}
    limb = tube([a - [0.11, 0.0, 0], a, b + [0, -0.004, 0], c], [[0, 0.085], [0.25, 0.092], [0.55, 0.08], [0.8, 0.074], [1, 0.062]], round_ends=False)
    fig.add('Arm', limb, (13, 13), shares, red, lambda s: wool.felt(s.p, 0.0028), both=True, fibres=fur(9000, 0.03, 0.0011, 0.9, lambda p: np.broadcast_to(vec(1, -0.25, 0), p.shape), 0.3, 0.18), density=0.85, counts=[(13, 13), (7, 6), (5, 3)])
    cuff = moved(lathe([[-0.085, 0.062], [-0.09, 0.08], [-0.07, 0.092], [-0.03, 0.09], [0.0, 0.084], [0.005, 0.066]]), along(c, vec(1, 0, 0)))
    fig.add('Cuff', cuff, (13, 6), only('LForearm'), wool.yarn(lambda s: np.where((np.floor(s.v * 5) % 2 == 0)[..., None], rgb(MUSTARD), rgb(COAL))), lambda s: wool.rib(*s.stitches(24), 2, 1, 0.009), both=True, density=0.95, counts=[(13, 6), (7, 3), (5, 2)])
    # Paws with three short fingers.
    m = parts.hand_frame(fig)
    dark = lambda s: wool.hues(rgb(DEEP) * 0.8, s.p, 0.12)
    rough = lambda s: wool.felt(s.p, 0.0018)
    mine = dict(both=True, fibres=fur(1800, 0.018, 0.0009, 0.92), density=0.9)
    fig.add('Palm', moved(tube([[0, -0.03, 0], [0, 0.03, 0.004], [0, 0.085, 0.0]], [[0, 0.05], [0.4, 0.068], [0.8, 0.066], [1, 0.05]], flat=0.68), m), (11, 6), only('LHand'), dark, rough, counts=[(11, 6), (6, 3), (5, 2)], **mine)
    for i, (x, long, wide) in enumerate(((0.043, 0.075, 0.0265), (0.0, 0.092, 0.029), (-0.044, 0.07, 0.026))):
        finger = tube([[x * 0.8, 0.05, 0], [x * 1.1, 0.07 + long * 0.5, -0.004], [x * 1.25, 0.07 + long, -0.026]], [[0, wide], [0.7, wide * 1.04], [1, wide * 0.75]])
        fig.add(f'Finger{i}', moved(finger, m), (8, 5), only('LHand'), dark, rough, counts=[(8, 5), (5, 3), (4, 2)], **mine)
    fig.add('Thumb', moved(tube([[0.03, 0.0, -0.004], [0.072, 0.025, -0.012], [0.096, 0.066, -0.022]], [[0, 0.028], [0.6, 0.029], [1, 0.02]]), m), (8, 5), only('LHand'), dark, rough, counts=[(8, 5), (5, 3), (4, 2)], **mine)


def scarf(fig):
    stripes = lambda f: wool.yarn(lambda s: np.where((f(s) % 1 < 0.5)[..., None], rgb(MUSTARD), rgb(COAL)), 0.07)
    ribs = lambda s: wool.rib(s.v * s.long / 0.026, s.u * s.around / 0.021, 2, 1, 0.011)
    for i, (y, r, tilt) in enumerate(((0.785, 0.215, 0.07), (0.85, 0.195, -0.06))):
        a = np.linspace(np.pi, 3 * np.pi, 29)
        ring = np.stack([np.sin(a) * r, y + np.cos(a + i) * tilt * r + 0.008 * np.sin(a * 3), np.cos(a) * r * 0.98 + 0.008], -1)
        base, mid = (tube(ring, k, flat=0.85, up=(0, 1, 0), round_ends=False) for k in (0.056, 1e-5))
        rolled = lambda u, v, base=base, mid=mid: base(u, v) + unit(base(u, v) - mid(u, v)) * (0.007 * np.sin((np.asarray(u) * 2 + np.asarray(v) * 5) * TURN))[..., None]
        fig.add(f'Scarf{i}', rolled, (10, 28), only('Body'), stripes(lambda s: s.v * 9), ribs, density=0.85, counts=[(10, 28), (6, 14), (4, 8)])
    for name, a0, ys, lift in (('EndA', 0.5, [0.79, 0.74, 0.65, 0.54, 0.43], 0.055), ('EndB', 0.86, [0.79, 0.74, 0.67, 0.6, 0.53], 0.045)):
        path = [fig.body.at(a0 + 0.03 * np.sin(i * 1.7), y, lift + (0.02 if i < 2 else 0) + 0.01 * np.sin(i * 1.4)) for i, y in enumerate(ys)]
        parts.scarf_end(fig, name, path, [unit(p * [1, 0, 1]) for p in path], 0.07, 0.026, only('Body'), stripes(lambda s: s.v * 3.2 + 0.2), lambda s: wool.rib(s.u * s.around / 0.026, s.along / 0.021, 2, 1, 0.011), 0.0, low=(11, 9), fringe_colour=MUSTARD, long=0.075)


def head(fig):
    j = fig.joints
    c = vec(0, Y0, 0)
    solid = join(egg((0, Y0 + 0.045, -0.01), (0.262, 0.205, 0.225)), egg((0, Y0 - 0.075, 0.015), (0.29, 0.15, 0.225)), 0.07)
    for s in (1, -1):
        solid = join(solid, egg((0.165 * s, Y0 - 0.065, 0.14), (0.095, 0.078, 0.08)), 0.045)
        solid = join(solid, bar((0.05 * s, Y0 + 0.105, 0.2), (0.18 * s, Y0 + 0.135, 0.135), 0.032, 0.03), 0.04)
    # A chin that points ahead, and a broad nose that is turned up.
    solid = join(solid, egg((0.0, Y0 - 0.185, 0.165), (0.07, 0.048, 0.06)), 0.045)
    solid = join(solid, bar((0, Y0 + 0.03, 0.2), (0.004, Y0 - 0.012, 0.268), 0.034, 0.047), 0.025)
    face = Face(fig, solid, c)
    # The grin is open and higher on his left side.
    mouth = [(-0.158, -0.082, 0.0085), (-0.115, -0.108, 0.018), (-0.055, -0.124, 0.027), (0.01, -0.126, 0.031), (0.075, -0.112, 0.032), (0.135, -0.082, 0.024), (0.182, -0.036, 0.0085)]
    way = [face.surface.along(vec(x, y, 0.2)) for x, y, _ in mouth]
    for (p, q), (k, n) in zip(zip(way[:-1], way[1:]), zip(mouth[:-1], mouth[1:])):
        solid = cut(solid, bar(p, q, k[2], n[2]), 0.012)
    inside = lambda p: np.min([bar(a, b, k[2], n[2])(p) for a, b, k, n in zip(way[:-1], way[1:], mouth[:-1], mouth[1:])], 0)
    eye = 0.066
    centres = [j['LLid'], j['RLid']]
    for at in centres:
        solid = cut(solid, egg(at + [0, 0, 0.03], eye * 1.12), 0.025)
    face.refresh(solid)

    def tone(s):
        q = s.p - [0, Y0 - 0.062, 0]
        cheek = np.exp(-((np.abs(q[..., 0]) - 0.205) / 0.045) ** 2 - (q[..., 1] / 0.04) ** 2) * (s.p[..., 2] > 0)
        nose = np.exp(-(np.linalg.norm(s.p - [0.004, Y0 - 0.008, 0.3], axis=-1) / 0.05) ** 4)
        col = mix(rgb(RED), rgb(PINK), (0.75 * cheek)[..., None])
        col = mix(col, rgb(DEEP), (0.75 * nose)[..., None])
        return mix(wool.hues(col, s.p, 0.11), rgb('#3a0a10'), smooth(0.012, 0.004, inside(s.p))[..., None])
    flow = lambda p: unit((p - c) * [1.2, 0.5, 0] + [0, -0.03, 0] - [0, 0, 0.1])
    fig.add('Head', parts.warped_face(face.surface, 0.4, TURN * 0.999, -1.35, 1.3), (42, 26), only('Head'), tone, lambda s: wool.felt(s.p, 0.0022), fibres=fur(60000, 0.022, 0.0009, 0.94, flow, 0.4, 0.14, where=lambda s: 1 - 0.98 * smooth(0.012, 0.004, inside(s.p))), density=1.6, fine=0.0022, closed=False, inside=False, counts=[(42, 26), (19, 11), (11, 6)])
    lid = lambda s: wool.hues(rgb('#a8231f'), s.p, 0.1)
    for side, open_, tilt in ((1, 0.74, 0.1), (-1, 0.6, 0.12)):
        name = 'LR'[side < 0]
        parts.add_eye(fig, face, side, 0.5, 0.15, eye, None, lid, at=j[name + 'Lid'], open_=open_, tilt=tilt, low_open=-0.72, hood=0.08, felt=fur(1800, 0.012, 0.0008, 0.94), iris='#d9861e', look=(0.0, 0.03), size=1.02, hole=0.52, lid_bone=name + 'Lid', far=2.8, white='#fbf4e4')
    coal = lambda s: wool.hues(rgb(COAL), s.p, 0.2)
    for side, line in ((1, [(0.2, 0.64), (0.46, 0.79), (0.78, 0.76), (0.98, 0.6)]), (-1, [(-0.17, 0.5), (-0.45, 0.61), (-0.78, 0.59), (-0.97, 0.45)])):
        parts.brow(fig, face, 'Brow' + 'LR'[side < 0], line, 0.021, coal, side + 3, lift=0.7, count=2600, long=0.04, bone='LR'[side < 0] + 'Brow', levels=(0, 1, 2))
    # The teeth hang from the upper lip. The large one is on the high side of the grin.
    for i, (k, x, long, wide) in enumerate(((4, 0.095, 0.05, 0.021), (1, -0.085, 0.03, 0.016))):
        p = face.surface.along(vec(x, mouth[k][1] + mouth[k][2] * 1.05, 0.2)) - [0, 0, 0.012]
        tooth = tube([p + [0, 0.018, 0], p - [0, long * 0.5, -0.004], p - [0, long, -0.002]], [[0, wide], [0.5, wide * 0.92], [1, 0.004]], flat=0.7)
        fig.add(f'Tooth{i}', tooth, (8, 5), only('Head'), lambda s: wool.hues(rgb('#fdf6e4'), s.p, 0.04), density=1.0, flags=1, counts=[(8, 5), (5, 3), (3, 2)])
    p = face.surface.along(vec(0.03, mouth[3][1] - 0.012, 0.2)) - [0, 0, 0.006]
    fig.add('Tongue', ball(p, (0.05, 0.016, 0.02), rotation(z=0.12)), (10, 6), only('Head'), lambda s: wool.hues(rgb('#e8736c'), s.p, 0.08), density=0.9, levels=(0, 1), counts=[(10, 6), (6, 3), (4, 2)])
    ears(fig, face)
    horns(fig, face)
    hair(fig, face)


def ears(fig, face):
    """The ears of a goat, long and a little tired. The right one has a hole that a moth made."""
    for side in (1, -1):
        root = face.on(1.36 * side, 0.12, -0.02)
        out = unit(vec(side, 0.2 if side > 0 else -0.06, -0.12))

        def leaf(x, t, lift):
            w = 0.074 * np.sin(np.clip(0.16 + 0.84 * t, 0, 1) * np.pi) ** 0.75
            return np.stack([x * w, t * 0.245, lift * 1.0 + 0.05 * x * x * (1 - t * 0.5) - 0.05 * t * t], -1)
        inner = lambda s: (s.u < 0.74) & (np.abs(s.u / 0.37 - 1) < 0.62) & (s.v > 0.06) & (s.v < 0.86)
        m = along(root, out, vec(0.25 * side, 0.1, 1))
        fig.add('Ear' + 'LR'[side < 0], moved(parts.slab(leaf, 0.026, 0.2), m), (12, 8), only('Head'), lambda s: np.where(inner(s)[..., None], wool.hues(rgb(PINK), s.p, 0.1), wool.hues(rgb(RED), s.p, 0.13)), lambda s: wool.felt(s.p, 0.0018), density=0.9, open_cage=0.8, fibres=fur(4500, 0.024, 0.001, 0.92, lambda p, o=out: np.broadcast_to(o, p.shape), 0.3, 0.16), counts=[(12, 8), (7, 4), (4, 2)])


def horns(fig, face):
    for side, long in ((1, 1.0), (-1, 0.84)):
        root = face.on(0.72 * side, 0.92, -0.03)
        path = [root, root + vec(0.055 * side, 0.09, -0.005) * long, root + vec(0.125 * side, 0.17, -0.01) * long, root + vec(0.145 * side, 0.27, 0.0) * long, root + vec(0.095 * side, 0.355, 0.03) * long]
        rings = lambda s: 0.0055 * np.abs(np.sin(s.along / 0.034 * np.pi + 0.5 * np.sin(s.u * TURN))) ** 0.6
        shade = lambda s: wool.hues(mix(rgb(HORN), rgb('#a8643a'), (smooth(0.55, 1.0, s.v) * 0.85)[..., None]), s.p, 0.1) * mix(0.62, 1.06, np.clip(s.high / 0.005, 0, 1))[..., None]
        fig.add('Horn' + 'LR'[side < 0], tube(path, [[0, 0.062], [0.3, 0.054], [0.7, 0.036], [1, 0.012]]), (12, 13), only('Head'), shade, rings, density=0.9, fibres=fur(1500, 0.014, 0.0008, 0.95), counts=[(12, 13), (7, 6), (5, 4)])


def hair(fig, face):
    """A tuft of black wool that falls over the forehead, and a small beard."""
    coal, r = rgb('#3a2d36'), np.random.default_rng(3)
    strand = lambda s: np.sqrt(np.clip(1 - (((s.u * 6 + s.along * 2) % 1 - 0.5) * 2) ** 2, 0, 1))
    mine = dict(density=0.8, fine=0.002, fibres=fur(500, 0.03, 0.0009, 0.9, None, 0.8, 0.2), counts=[(7, 7), (4, 4), (3, 2)])
    for i, (a0, e0, x, y, z, w) in enumerate(((0.0, 1.0, 0.03, 0.1, 0.12, 0.036), (0.25, 1.05, 0.1, 0.09, 0.08, 0.034), (-0.35, 1.05, -0.08, 0.1, 0.09, 0.034), (0.1, 1.35, 0.02, 0.15, 0.03, 0.038), (-0.9, 1.35, -0.05, 0.13, -0.05, 0.036), (1.2, 1.3, 0.07, 0.12, -0.06, 0.036), (3.0, 1.2, 0.0, 0.09, -0.12, 0.038), (2.6, 0.85, 0.03, 0.03, -0.1, 0.034), (-2.6, 0.85, -0.03, 0.04, -0.1, 0.034))):
        p = face.on(a0, e0, -0.02)
        way = vec(x, y, z)
        end = p + way * 1.05 + vec(0.02 * np.sin(i * 2), -0.035 - 0.02 * (z > 0.08), 0.02)
        fig.add(f'Lock{i}', tube([p, p + way * 0.5 + [0, 0.02, 0], p + way * 0.9 + [0, 0.012, 0], end], [[0, w], [0.4, w * 0.95], [0.75, w * 0.6], [1, 0.005]], flat=0.75), (7, 7), only('Head'), lambda s: wool.hues(coal, s.p, 0.2) * mix(0.5, 1.2, strand(s))[..., None], lambda s: 0.0055 * strand(s), **mine)
    for i, (x, long) in enumerate(((-0.022, 0.085), (0.004, 0.115), (0.03, 0.08))):
        p = face.surface.along(vec(x, -0.178, 0.23)) - [0, 0, 0.014]
        fig.add(f'Beard{i}', tube([p, p + vec(x * 0.3, -long * 0.3, 0.05), p + vec(0.012, -long * 0.62, 0.075)], [[0, 0.02], [0.4, 0.023], [1, 0.004]]), (7, 5), only('Head'), lambda s: wool.hues(coal, s.p, 0.2) * mix(0.5, 1.2, strand(s))[..., None], lambda s: 0.005 * strand(s), **{**mine, 'counts': [(7, 5), (4, 3), (3, 2)]})


def tail(fig):
    j = fig.joints
    spots = [j[f'Tail{k}'] for k in range(4)]
    tip = vec(0.5, 0.63, -0.53)
    path = [vec(0, 0.32, -0.2), *spots, tip]

    def bones(p):
        far = np.stack([np.linalg.norm(p - s, axis=1) for s in spots])
        w = np.exp(-(far / 0.11) ** 2) + 1e-6
        return {f'Tail{k}': w[k] / w.sum(0) for k in range(4)}
    fig.add('Tail', tube(path, [[0, 0.056], [0.3, 0.046], [0.7, 0.036], [1, 0.03]]), (9, 20), bones, red, lambda s: wool.felt(s.p, 0.0024), density=0.8, fibres=fur(6000, 0.026, 0.0011, 0.88, None, 0.8, 0.18), counts=[(9, 20), (6, 10), (4, 6)])
    # A soft point like the ace of spades.
    m = along(tip, vec(0.25, 1, 0.15), vec(0.35, 0, -1))

    def spade(x, t, lift):
        w = 0.105 * np.where(t < 0.3, np.sqrt(np.clip(1 - ((0.3 - t) / 0.3) ** 2, 0, 1)) * 0.98 + 0.02, np.cos(np.clip((t - 0.3) / 0.7, 0, 1) * HALF) ** 0.9 + 0.02)
        low = 0.05 * np.abs(x) ** 1.5 * smooth(0.4, 0.0, t)
        return np.stack([x * w, -0.02 + t * 0.23 - low, lift - 0.022], -1)
    fig.add('Spade', moved(parts.slab(spade, 0.05, 0.5), m), (12, 9), only('Tail3'), lambda s: wool.hues(rgb(COAL), s.p, 0.16), lambda s: wool.felt(s.p, 0.002), density=0.9, open_cage=1.3, fibres=fur(3500, 0.022, 0.001, 0.9), counts=[(12, 9), (7, 4), (5, 3)])
