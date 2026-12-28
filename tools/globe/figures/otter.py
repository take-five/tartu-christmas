"""An otter, at home on the ice: a long body, a thick tail, a sweater with cables that is a little short, and a scarf that is a little long."""
import numpy as np
import parts
import wool
from hedgehog import paw
from kit import threads
from parts import Face, Wrap, along, angles, fur, only
from shape import (TURN, Creases, bar, cut, egg, frame, join, lathe, layers, mix, moved, noise, placed, radial, rgb, rotation, scattered, smooth, tube, unit,
                   vec)

BROWN, DARK, CREAM = '#8a5a3a', '#5b3a28', '#ecd8b6'
WOOL, SCARF, BOOT = '#dccdb0', '#c98a2c', '#3a4a5e'


def make(fig):
    j = fig.joints
    trunk = parts.torso(fig)
    down = lambda p: np.broadcast_to(vec(0, -1, 0.1), p.shape)

    # The haunches are bare fur.
    hips = lathe([[0.16, 0.0, 0.0, -0.01], [0.165, 0.12, 0.13, -0.01], [0.2, 0.21, 0.205, -0.01], [0.28, 0.255, 0.25, -0.005], [0.38, 0.262, 0.26, 0.0], [0.48, 0.25, 0.25, 0.0], [0.58, 0.23, 0.23, 0.0]])
    belly = lambda s: mix(wool.hues(rgb(BROWN), s.p, 0.13), wool.hues(rgb(CREAM), s.p, 0.08), smooth(0.35, 0.6, s.p[..., 2] / np.maximum(np.hypot(s.p[..., 0], s.p[..., 2]), 1e-3) + 0.12 * layers(s.p, 0.04, 2))[..., None])
    fig.add('Hips', hips, (26, 9), trunk, belly, lambda s: wool.felt(s.p, 0.003), fibres=fur(16000, 0.03, 0.0011, 0.9, down, 0.25, 0.2), density=0.75, counts=[(26, 9), (13, 5), (8, 3)], dye='dark', slot='fur')
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    limb = tube([hip + [0.02, 0.03, 0], hip + [0.015, -0.05, 0.01], knee, ankle + [0, 0.05, 0]], [[0, 0.12], [0.4, 0.122], [0.8, 0.09], [1, 0.08]], round_ends=False)
    fig.add('Leg', limb, (12, 6), parts.leg(fig), lambda s: wool.hues(rgb(BROWN), s.p, 0.13), lambda s: wool.felt(s.p, 0.002), both=True, fibres=fur(7000, 0.026, 0.0011, 0.9, down, 0.25, 0.2), density=0.6, counts=[(12, 6), (7, 3), (5, 2)], dye='dark', slot='fur')
    boots(fig, dye=1.0, slot='hat')

    # The tail lies on the ground behind and curls up at its end. It is not there on a seat with a back.
    path = [[0, 0.40, -0.12], [0.0, 0.31, -0.26], [0.02, 0.17, -0.42], [0.07, 0.085, -0.60], [0.15, 0.075, -0.76], [0.235, 0.12, -0.87]]
    way = lambda p: np.broadcast_to(vec(0.2, -0.3, -1), p.shape)
    fig.add('Tail', tube(path, [[0, 0.125], [0.3, 0.118], [0.6, 0.088], [0.85, 0.055], [1, 0.03]], flat=0.82, up=(0, 1, 0)), (14, 12), only('Pelvis'), lambda s: wool.hues(mix(rgb(BROWN), rgb(DARK), smooth(0.4, 1.0, s.v)[..., None]), s.p, 0.14), lambda s: wool.felt(s.p, 0.003),
            fibres=fur(15000, 0.032, 0.0012, 0.88, way, 0.25, 0.22), density=0.8, counts=[(14, 12), (8, 6), (5, 4)], dye='dark', slot='fur', worn='free')

    sweater(fig, trunk)
    head(fig)
    scarf(fig, trunk)
    parts.add_mug(fig, '#2f6a78', '#ecd8b6', 1.0)


def boots(fig, colour=BOOT, sock=SCARF, size=(0.165, 0.29, 0.19), slim=1.0, trim='#ecd8b6', lace='#f0e2c6', **dyed):
    """Laced boots of thick felt, for skates. `slim` is the width of the leg and of the sock as a share of the otter's."""
    fold = lambda s: wool.hues(rgb(colour), s.p, 0.1, size=0.03)
    m = parts.add_boots(fig, *size, fold, lambda s: wool.felt(s.p, 0.0014), sole='#8a5a34', trim=trim, slouch=0.007, leg_wide=0.082 * slim, fibres=fur(6000, 0.018, 0.0008, 0.95))
    bones = parts.foot(fig, 0.1, 0.17)
    # The tongue and the laces.
    boot = next(p for p in fig.pieces if p.name == 'Boot')
    lines = []
    surface = boot.surface
    # Points of the boot in front of the ankle: u is near the middle and v goes up.
    for k in range(5):
        v = 0.55 + k * 0.075
        a, b = (surface(np.array([0.5 + d]), np.array([v + e]))[0] for d, e in ((-0.055, 0.0), (0.055, 0.045)))
        c, d_ = (surface(np.array([0.5 + d]), np.array([v + e]))[0] for d, e in ((0.055, 0.0), (-0.055, 0.045)))
        middle = surface(np.array([0.5]), np.array([v + 0.022]))[0]
        out = unit(middle - m[:3, 3] - vec(0, 0.08, 0))
        for i, (p, q) in enumerate(((a, b), (c, d_))):
            o = 0.006 + 0.003 * i
            lines.append(np.array([p + out * 0.002, mix(p, middle, 0.5) + out * o, middle + out * (o + 0.002), mix(middle, q, 0.5) + out * o, q + out * 0.002]))
    boot.extra.append(threads(np.array(lines), 0.0034, lace, sides=6))
    top = surface(np.array([0.5]), np.array([0.93]))[0]
    out = unit((top - m[:3, 3]) * [1, 0, 1])
    f = frame(top + out * 0.008, out)
    for i, sx in enumerate((1, -1)):
        loop = tube(np.array([[0, 0, 0], [0.028 * sx, 0.018, 0.012], [0.052 * sx, -0.004, 0.012], [0.026 * sx, -0.014, 0.012], [0, 0, 0.004]]), 0.0042)
        fig.add(f'Lace{i}', moved(loop, f), (4, 7), bones, lace, both=True, density=0.5, levels=(0,), counts=[(4, 7), (3, 4), (3, 3)])
    roll = lathe([[y + size[2] - 0.19, r * slim] for y, r in ((0.16, 0.07), (0.15, 0.086), (0.165, 0.102), (0.19, 0.106), (0.21, 0.098), (0.215, 0.08))], lambda p, a, v: p + np.stack([0 * a, 0.006 * np.sin(a * 2 + 1), 0 * a], -1))
    fig.add('Roll', moved(roll, m @ placed((0, 0, -0.006))), (14, 5), bones, wool.yarn(rgb(sock)), lambda s: wool.rib(*s.stitches(36), 1, 1), both=True, density=0.7, counts=[(14, 5), (8, 3), (6, 2)], **dyed)
    return m


def sweater(fig, trunk):
    body = [[0.45, 0.25, 0.25, 0.0], [0.5, 0.275, 0.275, 0.005], [0.58, 0.272, 0.275, 0.01], [0.68, 0.25, 0.255, 0.01], [0.8, 0.222, 0.222, 0.0], [0.9, 0.195, 0.19, 0.0], [0.97, 0.16, 0.165, 0.0], [1.05, 0.14, 0.15, 0.0]]
    fig.body = Wrap(body)
    folds = Creases(scattered(4, 8, (0, 1, 0.16, 0.4), (-0.3, 0.3), (0.2, 0.42), (0.035, 0.05), (0.006, 0.012)) + [[0.42, 0.62, 0.3, 0.8, 0.045, 0.012], [0.58, 0.62, 0.7, 0.8, 0.045, 0.012], [0.4, 0.5, 0.6, 0.46, 0.04, 0.009]], wide=2.4)
    sag = lambda a: 0.014 * np.sin(a + 0.9) + 0.008 * np.sin(a * 3)

    def drop(p, a, v):
        q = p + unit(p * [1, 0, 1]) * folds(a / TURN + 0.5, v)[..., None]
        q[..., 1] += sag(a) * smooth(0.62, 0.45, p[..., 1])
        return q
    rings = [[0.44, 0.235, 0.235, 0.0], [0.425, 0.255, 0.255, 0.0], [0.437, 0.268, 0.268, 0.002], [0.485, 0.262, 0.265, 0.005], [0.5, 0.282, 0.285, 0.008], [0.53, 0.29, 0.293, 0.01]] + [r for r in body if r[0] > 0.55]
    columns = 78
    # Cables run up the front, the sides and the back, with purl between them.
    at = [(39 - 3.5, 7, 1), (39 - 14, 5, -1), (39 + 9, 5, 1), (8, 5, 1), (65, 5, -1), (75, 6, 1)]

    def cables(c, r, edge):
        h = wool.purl(c, r)
        for first, wide, turn in at:
            up, ok = wool.cable((c - first) % columns, r, wide, wide * 1.7, 0.017, turn)
            h = np.where(ok, np.maximum(up, h * 0.6), h)
        return mix(h, wool.rib(c, r, 2, 1), edge)
    knit = lambda s: cables(*s.stitches(columns), smooth(0.115, 0.1, s.along))
    fig.add('Sweater', lathe(rings, drop), (34, 16), trunk, wool.yarn(rgb(WOOL), 0.06, 0.6), knit, dye=1.0, density=1.15, open_cage=1.6, counts=[(34, 16), (16, 8), (9, 4)])

    j = fig.joints
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']
    base = parts.sleeve(fig, 0.12, 0.085, bunch=0.014, end=-0.012, creases=[[0.55, 0.42, 0.95, 0.5, 0.04, 0.01], [0.1, 0.3, 0.45, 0.4, 0.05, 0.009], [0.7, 0.2, 1.05, 0.28, 0.05, 0.009]])

    def sleeve(s):
        n = 27
        c_, r = s.stitches(n)
        h = wool.purl(c_, r)
        up, ok = wool.cable((c_ - 17) % n, r, 7, 12, 0.014, 1)
        return np.where(ok, np.maximum(up, h * 0.6), h)
    fig.add('Sleeve', base, (15, 16), parts.arm(fig), wool.yarn(rgb(WOOL), 0.06, 0.6), sleeve, dye=1.0, both=True, counts=[(15, 16), (8, 7), (6, 4)])
    way = unit(c - b)
    cuff = moved(lathe([[-0.05, 0.055], [-0.05, 0.066], [-0.035, 0.074], [-0.005, 0.072], [0.012, 0.068], [0.016, 0.058], [0.0, 0.05]], lambda p, a_, v: p + np.stack([0 * a_, 0.005 * np.sin(a_ + 0.8), 0 * a_], -1)), along(c, way))
    fig.add('Cuff', cuff, (12, 6), only('LForearm'), wool.yarn(rgb(WOOL), 0.06), lambda s: wool.rib(*s.stitches(26), 1, 1), dye=1.0, both=True, density=0.9, counts=[(12, 6), (7, 3), (5, 2)])
    paw(fig, fur(8000, 0.02, 0.0009, 0.93, lambda p: np.broadcast_to(way, p.shape), 0.25, 0.2), '#7a4d32', 1.0, dye='dark', slot='fur')


def head(fig):
    y0 = 1.21
    c = vec(0, y0, 0)
    solid = join(egg((0, y0 + 0.02, -0.005), (0.215, 0.165, 0.2)), egg((0, y0 - 0.055, 0.02), (0.205, 0.13, 0.185)), 0.05)
    solid = join(solid, bar((0, y0 - 0.06, -0.01), (0, 0.98, -0.01), 0.165, 0.165), 0.06)
    # A broad flat snout with two full pads for the whiskers.
    solid = join(solid, egg((0, y0 - 0.02, 0.17), (0.115, 0.07, 0.105)), 0.05)
    for s in (1, -1):
        solid = join(solid, egg((0.058 * s, y0 - 0.048, 0.22), (0.072, 0.054, 0.062)), 0.02)
        solid = join(solid, egg((0.14 * s, y0 - 0.065, 0.1), (0.085, 0.075, 0.09)), 0.05)
        solid = join(solid, bar((0.07 * s, y0 + 0.115, 0.145), (0.15 * s, y0 + 0.1, 0.1), 0.03, 0.03), 0.04)
    chin = egg((0.0, y0 - 0.1, 0.175), (0.066, 0.04, 0.062))
    solid = join(solid, chin, 0.016)
    face = Face(fig, solid, c)
    y = y0
    lines = []
    for s in (1, -1):
        solid, line = parts.carve(face, solid, [(0, y - 0.04, 0.30), (0.012 * s, y - 0.082, 0.28), (0.05 * s, y - 0.098, 0.25), (0.1 * s, y - 0.09, 0.2), (0.155 * s, y - 0.055 + (0.008 if s > 0 else 0), 0.16)], 0.0095, 0.009, 0.45)
        lines.append(line)
    az, el, r = 0.6, 0.27, 0.046
    for s in (1, -1):
        m = face.frame(az * s, el)
        solid = cut(solid, egg(m[:3, 3] + m[:3, 2] * 0.01, r * 1.1), 0.03)
    face.refresh(solid)
    groove = parts.near(lines, 0.0055)
    brown, cream, dark = rgb(BROWN), rgb(CREAM), rgb(DARK)

    def skin(s):
        a, e = angles(s.p, c)
        n = layers(s.p, 0.035, 4)
        col = mix(brown, dark, (0.55 * smooth(0.4, 1.1, e + 0.1 * n))[..., None])
        # The lower half of the face and the throat are light.
        light = smooth(0.05, -0.09, e - 0.02 + 0.07 * n + 0.1 * smooth(0.5, 1.6, np.abs(a))) * smooth(2.0, 1.3, np.abs(a) + 0.1 * n)
        col = mix(col, cream, light[..., None])
        round_ = np.exp(-((np.abs(a) - az) / 0.2) ** 2 - ((e - el) / 0.2) ** 2)
        col = mix(col, dark, (0.5 * round_)[..., None])
        blush = np.exp(-((np.abs(a) - 0.95) / 0.22) ** 2 - ((e + 0.22) / 0.16) ** 2)
        col = mix(col, rgb('#d98d70'), (0.4 * blush)[..., None])
        # Dots where the whiskers grow.
        q = s.p - [0, y - 0.045, 0]
        dots = np.zeros(s.u.shape)
        for dx, dy in ((0.05, 0.012), (0.075, 0.0), (0.055, -0.014), (0.082, -0.022), (0.098, 0.008)):
            dots = np.maximum(dots, smooth(0.0065, 0.004, np.hypot(np.abs(q[..., 0]) - dx, q[..., 1] - dy)) * (s.p[..., 2] > 0.15))
        col = mix(wool.hues(col, s.p, 0.1), dark, (0.8 * dots)[..., None])
        return mix(col, rgb('#38180f'), (0.95 * smooth(0.0155, 0.0095, groove(s.p)))[..., None])
    flow = lambda p: unit((p - c) * [1.2, 0.4, 0] + [0, -0.03, 0] - [0, 0, 0.12])
    fig.add('Head', parts.warped_face(face.surface, 0.35, TURN * 0.999, -1.3, 1.05), (40, 24), lambda p: {'Head': smooth(1.0, 1.09, p[:, 1]), 'Neck': 1 - smooth(1.0, 1.09, p[:, 1])}, skin, lambda s: wool.felt(s.p, 0.0022),
            fibres=fur(62000, 0.021, 0.0009, 0.94, flow, 0.35, 0.14, where=lambda s: 1 - 0.97 * smooth(0.024, 0.018, groove(s.p))), density=1.6, fine=0.0022, closed=False, inside=False, counts=[(40, 24), (18, 11), (11, 6)], dye='dark', slot='fur')
    lid = lambda s: wool.hues(rgb('#744930'), s.p, 0.12)
    for side, open_, tilt in ((1, 1.08, -0.2), (-1, 0.98, -0.24)):
        parts.add_eye(fig, face, side, az, el, r, None, lid, sink=0.02, open_=open_, tilt=tilt, low_open=-0.6, hood=0.16, felt=fur(1800, 0.013, 0.0009, 0.92), iris='#3a1d10', size=0.8, hole=0.5)
    parts.brow(fig, face, 'BrowL', [(0.34, 0.6), (0.56, 0.68), (0.76, 0.58)], 0.009, lambda s: wool.hues(dark * 0.8, s.p, 0.2), 1, count=1200, long=0.025)
    parts.brow(fig, face, 'BrowR', [(-0.36, 0.63), (-0.58, 0.76), (-0.8, 0.68)], 0.009, lambda s: wool.hues(dark * 0.8, s.p, 0.2), 2, count=1200, long=0.025)
    nose = join(egg((0, y + 0.004, 0.272), (0.046, 0.027, 0.03)), egg((0, y - 0.014, 0.276), (0.022, 0.024, 0.022)), 0.014)
    fig.add('Nose', radial(nose, (0, y + 0.0, 0.27), 0.2), (12, 8), only('Head'), '#241414', lambda s: 0.0004 * noise(s.p, 0.008), flags=1, fine=0.0014, counts=[(12, 8), (8, 5), (5, 3)])
    for side in (1, -1):
        m = face.frame(1.36 * side, 0.2, -0.004)
        parts.add_ear(fig, 'Ear' + 'LR'[side < 0], frame(m[:3, 3], unit(vec(0.5 * side, 0.1, 1)), unit(vec(1.5 * side, 1, 0))), 0.054, '#7a4d32', '#cf9a78', dye='dark', slot='fur')
    for side in (1, -1):
        for i, (dx, dy, up) in enumerate(((0.082, 0.014, 0.04), (0.094, -0.002, 0.0), (0.085, -0.02, -0.045))):
            root = face.surface.along(vec(dx * side, y - 0.045 + dy, 0.24) - c)
            tip = root + vec(0.17 * side, up, -0.02 + 0.03 * i)
            fig.add(f'Whisker{side}{i}', tube([root, mix(root, tip, 0.5) + [0, 0.012, 0.02], tip], [[0, 0.0026], [1, 0.0012]]), (3, 3), only('Head'), '#f6ead2', density=0.3, levels=(0,), fine=0.001, counts=[(3, 3)] * 3)
    hat(fig, y0)


def hat(fig, y0):
    """A long hat of thick wool. The end is empty and falls back."""
    m = placed((0.0, y0 + 0.108, -0.03), rotation(x=-0.24, z=-0.07))
    fold = Creases([[0.3, 0.4, 0.55, 0.5, 0.05, 0.016], [0.6, 0.45, 0.85, 0.38, 0.05, 0.017], [0.9, 0.5, 1.2, 0.42, 0.05, 0.018], [0.4, 0.62, 0.65, 0.68, 0.05, 0.016], [0.05, 0.66, 0.3, 0.6, 0.05, 0.018]], wide=2.2)

    def slump(p, a, v):
        q = p + unit(p * [1, 0.5, 1] + 1e-9) * fold(a / TURN + 0.5, v)[..., None]
        k = smooth(0.35, 1.0, v)
        return q + vec(-0.05, -0.02, -0.12) * k[..., None]
    crown = lathe([[0.03, 0.19, 0.185], [0.06, 0.2, 0.195], [0.11, 0.196, 0.19], [0.16, 0.168, 0.165], [0.2, 0.12, 0.12], [0.225, 0.07, 0.07], [0.235, 0.0, 0.0]], slump)
    fig.add('Hat', moved(crown, m), (26, 12), only('Head'), wool.yarn(rgb(SCARF)), lambda s: wool.rib(*s.stitches(54), 2, 1, 0.012), dye=1.0, slot='hat', density=0.9, counts=[(26, 12), (13, 6), (8, 4)])
    brim = lathe([[0.02, 0.175, 0.17], [-0.012, 0.2, 0.196], [-0.004, 0.222, 0.216], [0.03, 0.228, 0.222], [0.066, 0.222, 0.216], [0.076, 0.206, 0.2], [0.066, 0.19, 0.185]], lambda p, a, v: p + np.stack([0 * a, 0.008 * np.sin(a * 2 + 2) + 0.004 * np.sin(a * 5), 0 * a], -1))
    fig.add('Brim', moved(brim, m), (26, 7), only('Head'), wool.yarn(rgb(SCARF) * 1.15), lambda s: wool.rib(*s.stitches(66), 2, 1, 0.01), dye=1.0, slot='hat', density=0.9, counts=[(26, 7), (13, 3), (8, 2)])
    top = (m @ vec(-0.052, 0.235, -0.13, 1))[:3]
    parts.pompon(fig, 'Pompon', top, 0.062, only('Head'), '#efe0c4', '#5b3a28')


def scarf(fig, trunk):
    body = fig.body
    # Broad stripes across the scarf.
    band = lambda f: lambda s: np.where((f(s) % 1 < 0.3)[..., None], rgb('#f0e2c6'), rgb(SCARF))
    ring = band(lambda s: s.v * 9)
    knit = lambda s: wool.rib(s.v * s.long / 0.021, s.u * s.around / 0.017, 2, 1, 0.009) * 0.8
    dye = lambda f: lambda s: (f(s) % 1 >= 0.3).astype(float)
    parts.scarf_ring(fig, 'Scarf', 0.178, 0.186, 0.955, 0.05, wool.yarn(ring), knit, dye(lambda s: s.v * 9), slot='hat')
    stripes = lambda s: s.v * 6.2 + 0.2
    face = lambda s: wool.rib(s.u * s.around / 0.02, s.along / 0.017, 2, 1, 0.009)
    a = 0.42
    ys = [0.97, 0.9, 0.8, 0.68, 0.56, 0.46]
    path = [body.at(a - 0.05 * i, y, 0.05 + 0.012 * np.sin(i * 1.3) - (0.02 if i == 0 else 0)) for i, y in enumerate(ys)]
    parts.scarf_end(fig, 'EndFront', path, [body.out(a, y) for y in ys], 0.066, 0.022, trunk, wool.yarn(band(stripes)), face, dye(stripes), low=(12, 11), slot='hat')
    # The other end flies behind, a little to the left.
    back = [vec(0.1, 0.99, -0.16), vec(0.14, 0.95, -0.235), vec(0.17, 0.85, -0.29), vec(0.2, 0.72, -0.335), vec(0.24, 0.6, -0.40), vec(0.29, 0.53, -0.5)]
    normals = [vec(0.2, 0.6, -1), vec(0.25, 0.35, -1), vec(0.3, 0.15, -1), vec(0.3, 0.2, -1), vec(0.3, 0.6, -0.8), vec(0.25, 0.9, -0.5)]
    parts.scarf_end(fig, 'EndBack', back, normals, 0.066, 0.022, lambda p: {'Spine2': 0.7 + 0 * p[:, 0], 'Spine1': 0.3 + 0 * p[:, 0]}, wool.yarn(band(stripes)), face, dye(stripes), low=(12, 11), slot='hat')
