"""The Kissing Students of the fountain, who skate here: a tall boy with the cap of a student and an umbrella, and a small girl with braids.
Their bones are in src/globe/felt/heroes/students.js. The lids turn, and the mouth is a thread that the page makes wide or small."""
import numpy as np
import parts
import wool
from otter import boots
from parts import HALF, Face, Wrap, along, fur, only
from shape import (TURN, Creases, ball, bar, cut, egg, frame, join, lathe, layers, mix, moved, noise, placed, rgb, rotation, scattered, smooth, tube, unit,
                   vec)

CREAM, TEAL, RED, GREEN = '#f5ead4', '#1f6f7c', '#b8233f', '#2f6a52'
ORANGE, MUSTARD, GOLD = '#e0622c', '#e8ae38', '#e2a72e'
STAR = ['.......#........', '...#...#...#....', '...##..#..##....', '...###.#.###....', '....###.###.....', '.....##.##......', '.######.######..', '...............#', '.######.######..', '.....##.##......', '....###.###.....', '...###.#.###....',
        '...##..#..##....', '...#...#...#....', '.......#........']
LOZENGE = ['#...#...', '...###..', '.###.###', '##.....#', '.###.###', '...###..', '#...#...']


def skate(fig):
    """A blade on two posts below each boot, 8 cm high."""
    m = parts.foot_frame(fig)
    steel = dict(flags=8, both=True)
    colour = lambda s: rgb('#c4ccd6') * (0.9 + 0.1 * np.sin(s.along * 300))[..., None]
    blade = tube([[0, -0.066, -0.125], [0, -0.071, -0.06], [0, -0.071, 0.08], [0, -0.066, 0.17], [0, -0.035, 0.215], [0, -0.012, 0.205]], 0.0115, flat=0.42, up=(1, 0, 0))
    fig.add('Blade', moved(blade, m), (6, 14), only('LFoot'), colour, density=0.5, counts=[(6, 14), (4, 7), (3, 4)], **steel)
    for i, z in enumerate((-0.07, 0.1)):
        post = tube([[0, -0.066, z], [0, -0.035, z], [0, 0.006, z]], [[0, 0.028], [0.5, 0.017], [1, 0.036]], flat=0.45, up=(1, 0, 0), round_ends=False)
        fig.add(f'Post{i}', moved(post, m), (7, 3), only('LFoot'), colour, density=0.4, levels=(0, 1), counts=[(7, 3), (4, 1), (3, 1)], **steel)


def face_of(fig, y0, head, jaw, cheek, nose, colours, eye, hair, lashes=None, freckles=False, gaze='#5a3a20'):
    """A young face. `head` and `jaw` are half sizes, `cheek` is [aside, up, size], `nose` is [length, size]."""
    j = fig.joints
    c = vec(0, y0, 0)
    solid = join(egg((0, y0 + 0.03, -0.005), head), egg((0, y0 - 0.065, 0.02), jaw), 0.06)
    x, up, r = cheek
    for s in (1, -1):
        solid = join(solid, egg((x * s, y0 + up, 0.115), (r * 1.1, r, r * 0.95)), 0.035)
        solid = join(solid, bar((0.045 * s, y0 + 0.095, 0.155), (0.125 * s, y0 + 0.09, 0.12), 0.022, 0.022), 0.035)
    solid = join(solid, egg((0, y0 - 0.135, 0.12), (0.05, 0.035, 0.045)), 0.035)
    long, size = nose
    solid = join(solid, bar((0, y0 + 0.022, 0.165), (0.003, y0 - 0.012, 0.165 + long), size * 0.72, size), 0.018)
    solid = join(solid, bar((0, y0 - 0.1, -0.005), (0, y0 - 0.25, -0.005), 0.075, 0.08), 0.04)
    face = Face(fig, solid, c)
    centres = [j['LLid'], j['RLid']]
    for at in centres:
        solid = cut(solid, egg(at + [0, 0, 0.022], eye * 1.12), 0.022)
    face.refresh(solid)
    skin, blush, shade = (rgb(t) for t in colours)
    tip = vec(0.003, y0 - 0.012, 0.165 + long + size)

    def tone(s):
        q = s.p - [0, y0 + up, 0.15]
        red = np.exp(-((np.abs(q[..., 0]) - x - 0.005) / 0.042) ** 2 - (q[..., 1] / 0.036) ** 2) * (s.p[..., 2] > 0)
        red = np.maximum(red, 0.75 * np.exp(-(np.linalg.norm(s.p - tip, axis=-1) / (size * 1.3)) ** 2))
        round_ = sum(np.exp(-(np.linalg.norm(s.p - at - [0, 0, 0.03], axis=-1) / 0.062) ** 4) for at in centres)
        col = mix(mix(skin, shade, (0.42 * round_)[..., None]), blush, (0.72 * red)[..., None])
        if freckles:
            # [aside, up, size] in mm from the bridge of the nose.
            spots = [(34, -14, 3.6), (46, -20, 4.2), (57, -12, 3.2), (66, -24, 3.8), (28, -26, 3.0), (52, -31, 3.0), (76, -14, 2.8), (-31, -17, 3.8), (-44, -12, 3.2), (-52, -23, 4.2), (-64, -15, 3.4), (-72, -26, 3.0), (-38, -29, 3.0), (7, 4, 3.0), (-6, 10, 2.8)]
            ahead = s.p[..., 2] > 0.1
            dots = sum(smooth(1.15, 0.75, np.hypot(s.p[..., 0] * 1e3 - x_, (s.p[..., 1] - y0) * 1e3 - y_) / r_) for x_, y_, r_ in spots) * ahead
            col = mix(col, rgb('#b0623a'), (0.7 * np.clip(dots, 0, 1))[..., None])
        return wool.hues(col, s.p, 0.06)
    top = j['Head'][1]
    neck = lambda p: {'Head': smooth(top - 0.05, top + 0.03, p[:, 1]), 'Neck': 1 - smooth(top - 0.05, top + 0.03, p[:, 1])}
    fig.add('Head', parts.warped_face(face.surface, 0.4, TURN * 0.999, -1.3, 0.95), (38, 22), neck, tone, lambda s: wool.felt(s.p, 0.0015), fibres=fur(60000, 0.014, 0.0006, 0.98, None, 1.0, 0.06), density=1.7, fine=0.002, closed=False, inside=False, counts=[(38, 22), (18, 10), (10, 6)])
    lid = lambda s: wool.hues(mix(skin, shade, 0.55), s.p, 0.06)
    for side, open_, tilt in ((1, 0.86, 0.04), (-1, 0.8, 0.05)):
        parts.add_eye(fig, face, side, 0.5, 0.15, eye, None, lid, at=j['LR'[side < 0] + 'Lid'], open_=open_, tilt=tilt, low_open=-0.84, hood=0.05, felt=fur(1800, 0.01, 0.0006, 0.97), iris=gaze, lashes=lashes or '#4a2f24', size=1.2, hole=0.6, lid_bone='LR'[side < 0] + 'Lid', far=2.8, white=colours[2])
        x0 = side * 0.23
        line = [(x0, 0.45), (x0 * 1.9, 0.52), (x0 * 3.0, 0.42)] if side > 0 else [(x0, 0.48), (x0 * 1.9, 0.56), (x0 * 3.0, 0.45)]
        parts.brow(fig, face, 'Brow' + 'LR'[side < 0], line, 0.0095 if lashes is None else 0.007, lambda s: wool.hues(rgb(hair) * 0.75, s.p, 0.2), side + 3, count=1500, long=0.022, bone='LR'[side < 0] + 'Brow')
    # The mouth is a thick thread, and a second one is a small round mouth for a surprise.
    y = j['Smile'][1]
    a = np.linspace(-0.4, 0.4, 13)
    # The way to the surface does not depend on the nose, or the mouth would have a wave below it.
    line = np.array([face.surface.along(vec(np.sin(t) * 0.17, y - y0 - 0.006 + 0.034 * (t / 0.4) ** 2 + 0.004 * t, np.cos(t) * 0.17)) for t in a])
    line = line + unit(line - c) * 0.002
    fig.add('Smile', tube(line, [[0, 0.0045], [0.08, 0.0062], [0.5, 0.0056], [0.92, 0.0062], [1, 0.0045]]), (6, 12), only('Smile'), lambda s: wool.hues(rgb('#8f3a34'), s.p, 0.12), lambda s: 0.0007 * np.sin((s.along / 0.009 + s.u) * TURN), density=1.4, fine=0.0014, counts=[(6, 12), (4, 6), (3, 4)])
    at = face.surface.along(vec(0, y - y0 - 0.002, 0.2))
    ring = moved(lathe([[-0.01, 0.024, 0.027], [0.001, 0.024, 0.027], [0.006, 0.019, 0.022], [0.002, 0.013, 0.016], [-0.002, 0, 0]]), frame(at, unit(at - c)) @ placed((0, 0, 0), rotation(x=HALF)))
    fig.add('Oh', ring, (12, 5), only('Oh'), lambda s: mix(rgb('#d06a5e'), rgb('#4a1218'), smooth(0.62, 0.74, s.v)[..., None]), density=1.2, levels=(0, 1), counts=[(12, 5), (7, 3), (4, 2)])
    return face


def body_of(fig, rings, knit, colour, drop=None, **more):
    fig.body = Wrap([r for r in rings if r[0] >= rings[2][0]])
    return fig.add('Top', lathe(rings, drop), (38, 17), parts.torso(fig), colour, knit, **{'counts': [(40, 17), (19, 8), (10, 5)], **more})


def tail(fig, name, wide, colour, relief, fringe_colour):
    """The free end of the scarf. It hangs straight, because the bones move it."""
    first, last = fig.joints['Tail0'], fig.joints['Tail6']
    part = (first[1] - last[1]) / 6

    def bones(p):
        s = np.clip((first[1] - p[:, 1]) / part, 0, 5.9999)
        return {f'Tail{k}': np.clip(1 - np.abs(s - k), 0, 1) for k in range(7)}
    path = [mix(first, last, t) for t in np.linspace(0, 1, 7)]
    parts.scarf_end(fig, name, path, [vec(0, 0, -1)] * 7, wide, 0.024, bones, colour, relief, 0.0, low=(11, 13), fringe_colour=fringe_colour, ripple=0.12, flare=1.1, long=0.045)


def neck_scarf(fig, y, wide, r, colour, relief):
    parts.scarf_ring(fig, 'Scarf', wide, wide * 1.03, y, r, colour, relief, 0.0, tilt=0.015, turns=((0.0, 0.0), (r * 0.95, -0.014)), low=(10, 24))


# The boy.

def him(fig):
    j = fig.joints
    y0 = 1.37
    HAIR = '#8a5230'
    boots(fig, '#7b5238', ORANGE, (0.16, 0.285, 0.2), 0.98)
    skate(fig)
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    folds = Creases([[0.1, 0.4, 0.6, 0.46, 0.05, 0.01], [0.45, 0.52, 1.0, 0.57, 0.05, 0.012], [0.2, 0.8, 0.7, 0.76, 0.05, 0.013], [0.6, 0.88, 1.1, 0.84, 0.05, 0.012], [0.0, 0.24, 0.5, 0.2, 0.05, 0.009]], wide=1.4)
    points = [hip + [0, 0.05, 0], hip - [0, 0.06, 0], knee + [0, 0, 0.006], ankle + [0, 0.1, 0]]
    thigh, middle = (tube(points, r, round_ends=False) for r in ([[0, 0.112], [0.4, 0.1], [0.7, 0.088], [0.93, 0.09], [1, 0.076]], 1e-5))
    cord = lambda s: 0.0026 * np.abs(np.sin(s.u * TURN * 13)) ** 0.7 + wool.felt(s.p, 0.001)
    trousers = lambda s: wool.hues(rgb('#54496e'), s.p, 0.12) * (0.75 + 0.3 * np.abs(np.sin(s.u * TURN * 13)))[..., None]
    fig.add('Trousers', lambda u, v: thigh(u, v) + unit(thigh(u, v) - middle(u, v)) * folds(u, v)[..., None], (14, 12), parts.leg(fig), trousers, cord, both=True, density=0.75, counts=[(14, 12), (7, 6), (5, 3)])
    # He falls often, so there is a patch on one knee.
    def patch(x, t, high):
        a, y = 0.2 + x * 0.62, knee[1] + 0.012 + (t - 0.5) * 0.115
        at = lambda e, yy: vec(0, 0, 0)
        p = np.stack([hip[0] + np.sin(a) * 0.092, y, np.cos(a) * 0.095 + 0.006], -1)
        return p + unit(p - np.stack([0 * a + hip[0], y, 0 * a], -1)) * (high + 0.008)[..., None]
    fig.add('Patch', parts.slab(patch, 0.008, 0.2), (8, 4), parts.leg(fig), lambda s: np.where(((np.floor(s.u * 14) + np.floor(s.v * 7)) % 2 == 0)[..., None], rgb('#c8883a'), rgb('#a85a34')), lambda s: wool.felt(s.p, 0.001), density=0.9, open_cage=0.8, levels=(0, 1), counts=[(8, 4), (5, 2), (3, 1)])
    x = np.linspace(-0.9, 0.9, 20)
    o = 0 * x
    ring = np.concatenate([patch(o - 0.86, (x + 1) / 2, o + 0.01), patch(x, o + 0.93, o + 0.01), patch(o + 0.86, (1 - x) / 2, o + 0.01), patch(-x, o + 0.07, o + 0.01)])
    fig.pieces[-1].extra.append(parts.running(ring, unit(ring - [hip[0], 0, 0] * np.array([1, 0, 1]) - ring * [0, 1, 0]), 0.011, 0.007, 0.0022, CREAM))

    # A thick sweater with stars, too wide and too long.
    rings = [[0.475, 0.2, 0.195, 0.005], [0.455, 0.222, 0.215, 0.005], [0.47, 0.238, 0.23, 0.005], [0.525, 0.236, 0.228, 0.006], [0.545, 0.256, 0.25, 0.008], [0.6, 0.262, 0.255, 0.01], [0.7, 0.25, 0.243, 0.01], [0.82, 0.236, 0.228, 0.006], [0.93, 0.218, 0.208, 0.0], [1.02, 0.188, 0.178, 0.0], [1.09, 0.145, 0.142, 0.0], [1.15, 0.105, 0.108, 0.0]]
    creases = Creases(scattered(6, 8, (0, 1, 0.16, 0.4), (-0.3, 0.3), (0.2, 0.4), (0.03, 0.045), (0.007, 0.013)) + [[0.36, 0.6, 0.22, 0.78, 0.045, 0.012], [0.64, 0.6, 0.78, 0.78, 0.045, 0.012], [0.4, 0.48, 0.6, 0.44, 0.04, 0.01]], wide=2.4)

    def drop(p, a, v):
        q = p + unit(p * [1, 0, 1]) * creases(a / TURN + 0.5, v)[..., None]
        q[..., 1] += (0.013 * np.sin(a + 0.9) + 0.008 * np.sin(a * 3)) * smooth(0.65, 0.48, p[..., 1])
        return q
    n = 64

    def pattern(s):
        c, r = s.stitches(n)
        r = r - 6
        low, star, dots = (r >= 1) & (r < 8), (r >= 14) & (r < 29), (r > 8) & (r < 14)
        on = low & wool.chart(LOZENGE, c, r - 1) | star & wool.chart(STAR, c + 8, r - 14) | dots & ((np.floor(c) % 4 == 0) & (np.floor(r) == 11)) | (np.floor(r) == 31) & (np.floor(c) % 2 == 0)
        return np.where(on[..., None], rgb(CREAM), rgb(TEAL))
    edge = lambda s: smooth(0.1, 0.088, s.along)
    body_of(fig, rings, lambda s: mix(wool.knit(*s.stitches(n), 0.0105), wool.rib(*s.stitches(n), 2, 1, 0.012), edge(s)), wool.yarn(pattern, 0.07, 0.6), drop, density=1.25)
    base = parts.sleeve(fig, 0.11, 0.076, bunch=0.013, end=-0.01, wrist=0.85, creases=[[0.55, 0.42, 0.95, 0.5, 0.04, 0.011], [0.1, 0.3, 0.45, 0.4, 0.05, 0.01], [0.7, 0.2, 1.05, 0.28, 0.05, 0.01]])

    def sleeve(s):
        c, r = s.stitches(24)
        return np.where((((np.floor(r) % 6 == 0) & (np.floor(c) % 4 == 0)) | (np.abs(r - 9.5) < 3.5) & wool.chart(LOZENGE, c, r - 6))[..., None], rgb(CREAM), rgb(TEAL))
    fig.add('Sleeve', base, (14, 15), parts.arm(fig), wool.yarn(sleeve, 0.07, 0.6), lambda s: wool.knit(*s.stitches(24), 0.0095), both=True, counts=[(14, 15), (7, 7), (5, 4)])
    b, c = j['LForearm'], j['LHand']
    way = unit(c - b)
    cuff = moved(lathe([[-0.05, 0.05], [-0.05, 0.062], [-0.035, 0.07], [-0.005, 0.068], [0.012, 0.064], [0.016, 0.054], [0.0, 0.046]]), along(c, way))
    fig.add('Cuff', cuff, (12, 6), only('LForearm'), wool.yarn(rgb(ORANGE), 0.06), lambda s: wool.rib(*s.stitches(24), 1, 1), both=True, density=0.9, counts=[(12, 6), (7, 3), (5, 2)])
    mitten = lambda s: np.where((wool.chart(STAR, s.stitches(22, 0.95)[0] + 3, s.stitches(22, 0.95)[1] - 2) & (s.v > 0.12) & (s.v < 0.8))[..., None], rgb(CREAM), rgb('#c8402c'))
    parts.add_mittens(fig, 0.9, wool.yarn(mitten, 0.06, 0.55), lambda s: wool.knit(*s.stitches(22, 0.95), 0.0055), thumb_colour=wool.yarn(rgb('#c8402c')), density=1.4)

    stripes = lambda f: wool.yarn(lambda s: np.where((f(s) % 1 < 0.42)[..., None], rgb(CREAM), rgb(ORANGE)), 0.06)
    rib = lambda s: wool.rib(s.u * s.around / 0.021, s.along / 0.018, 2, 1, 0.0095)
    neck_scarf(fig, 1.095, 0.152, 0.046, stripes(lambda s: s.v * 11), lambda s: wool.rib(s.v * s.long / 0.021, s.u * s.around / 0.017, 2, 1, 0.009))
    tail(fig, 'Tail', 0.072, stripes(lambda s: s.v * 8 + 0.3), rib, ORANGE)

    face = face_of(fig, y0, (0.187, 0.19, 0.185), (0.155, 0.14, 0.155), (0.092, -0.03, 0.056), (0.06, 0.031), ('#f0c8a4', '#e2705a', '#d08c62'), 0.0385, HAIR, gaze='#6a4424')
    for side in (1, -1):
        m = face.frame(1.52 * side, 0.02, -0.006)
        parts.add_ear(fig, 'Ear' + 'LR'[side < 0], frame(m[:3, 3] - [0, 0.03, 0], unit(vec(0.6 * side, 0.0, 1)), unit(vec(0.4 * side, 1, 0))), 0.045, '#eec09a', '#d9806a')
    boy_hair(fig, face, vec(0, y0, 0), HAIR)
    cap(fig, y0)
    umbrella(fig)


def boy_hair(fig, face, c, colour, **dyed):
    base = rgb(colour)
    relief, tone = parts.yarn_hair(c, (0.75, -0.45, -0.5), 0.014, 3)
    line = lambda a: mix(0.62, -0.02, smooth(0.65, 1.15, a)) - 0.62 * smooth(1.72, 2.3, a)

    def shell(u, v):
        a = (np.asarray(u, float) - 0.5) * TURN * 0.9999
        t = np.asarray(v, float)
        p = face.surface.on(a, mix(line(np.abs(a)), 1.5, t))
        return p + unit(p - c) * (0.03 * np.clip(t / 0.1, 0, 1) ** 0.5)[..., None]
    fig.add('Hair', shell, (30, 9), only('Head'), tone(base), relief, density=1.0, fine=0.0022, fibres=fur(4000, 0.028, 0.0008, 0.95, None, 0.9, 0.2), counts=[(30, 9), (14, 4), (8, 3)], **dyed)
    # A fringe comes out below the peak of the cap and falls to one side.
    for i, (a0, a1, low, r) in enumerate(((0.3, 0.72, 0.43, 0.019), (0.12, 0.5, 0.44, 0.02), (-0.08, 0.27, 0.43, 0.021), (-0.28, 0.04, 0.46, 0.02), (-0.46, -0.6, 0.38, 0.019), (-0.68, -0.92, 0.08, 0.018), (0.62, 0.98, 0.12, 0.018), (-0.88, -1.12, -0.04, 0.017), (0.84, 1.16, -0.02, 0.017))):
        at = [face.on(mix(a0, a1, t ** 1.3), mix(0.62, low, t ** 0.8), 0.018 + 0.022 * np.sin(t * 2.7)) for t in np.linspace(0, 1, 6)]
        # Three thick threads that lie beside each other and end in a point.
        n = 6
        lock = tube(at, [[0, r], [0.4, r * 1.05], [0.75, r * 0.8], [1, r * 0.2]], flat=0.62)
        strands = lambda s: np.sqrt(np.clip(1 - (((s.u * n + s.along * 2) % 1 - 0.5) * 2) ** 2, 0, 1))
        twist = lambda s: 0.5 + 0.5 * np.sin((s.along / 0.011 + (s.u * n) % 1) * TURN)
        fig.add(f'Fringe{i}', lock, (7, 6), only('Head'), lambda s: wool.hues(base, s.p, 0.14) * (mix(0.4, 1.0, strands(s)) + 0.16 * twist(s))[..., None], lambda s: 0.0055 * strands(s) + 0.0012 * twist(s), density=1.0, fine=0.0018, fibres=fur(260, 0.024, 0.0008, 0.93, None, 0.8, 0.2), counts=[(7, 6), (4, 3), (3, 2)], **dyed)


def cap(fig, y0, colour=GOLD, ribbon=('#2f5f9a', '#1f1e26', CREAM), **dyed):
    """The flat cap of a student. Its crown is soft and has moved to one side."""
    m = placed((0.004, y0 + 0.128, -0.018), rotation(x=-0.2, z=0.13))
    gold = lambda s: wool.hues(rgb(colour), s.p, 0.1)
    band = lathe([[0.0, 0.188, 0.186], [-0.01, 0.206, 0.203], [0.0, 0.214, 0.211], [0.03, 0.217, 0.213], [0.058, 0.215, 0.211], [0.064, 0.203, 0.2]])

    def stripes(s):
        t = (s.p - m[:3, 3]) @ m[:3, 1]
        return np.where((np.abs(t - 0.012) < 0.0065)[..., None], rgb(ribbon[0]), np.where((np.abs(t - 0.029) < 0.0065)[..., None], rgb(ribbon[1]), np.where((np.abs(t - 0.046) < 0.0065)[..., None], rgb(ribbon[2]), rgb(colour) * 0.8)))
    worn = {'worn': dyed.get('worn', 'all')}
    fig.add('CapBand', moved(band, m), (26, 6), only('Head'), stripes, lambda s: 0.0016 * np.abs(np.sin(s.along * 520)), density=1.1, counts=[(26, 6), (13, 3), (8, 2)], **worn)
    fold = Creases([[0.15, 0.3, 0.4, 0.42, 0.06, 0.012], [0.6, 0.35, 0.85, 0.28, 0.06, 0.013], [0.9, 0.62, 1.2, 0.55, 0.07, 0.01], [0.4, 0.66, 0.62, 0.6, 0.07, 0.009]], wide=2.6)

    def slump(p, a, v):
        q = p + unit(p * [1, 0.8, 1] + 1e-9) * fold(a / TURN + 0.5, v)[..., None]
        k = smooth(0.05, 0.6, v)
        q = q + vec(-0.022, 0, -0.012) * k[..., None]
        q[..., 1] -= smooth(0.0, -0.3, q[..., 0]) * 0.035 * k
        return q
    crown = lathe([[0.052, 0.205, 0.202], [0.066, 0.225, 0.222], [0.088, 0.268, 0.262], [0.112, 0.29, 0.283], [0.13, 0.287, 0.28], [0.148, 0.24, 0.235], [0.156, 0.14, 0.137], [0.158, 0.0, 0.0]], slump)
    fig.add('CapCrown', moved(crown, m), (30, 12), only('Head'), gold, lambda s: wool.felt(s.p, 0.0018), density=1.0, fibres=fur(11000, 0.018, 0.0008, 0.95, None, 1.0, 0.12), counts=[(30, 12), (15, 5), (9, 3)], **dyed)
    # A cord on the edge of the crown, in which the two halves are sewn together.
    a = np.linspace(-np.pi, np.pi, 41)
    edge = slump(np.stack([np.sin(a) * 0.291, 0 * a + 0.122, np.cos(a) * 0.284], -1), a, 0 * a + 0.5) @ m[:3, :3].T + m[:3, 3]
    parts.cord(fig, 'CapCord', edge, 0.0085, only('Head'), CREAM, low=(5, 40), counts=[(5, 40), (3, 18), (3, 9)], density=0.6, **worn)
    fig.add('CapButton', moved(ball((-0.022, 0.158, -0.012), (0.02, 0.014, 0.02)), m), (8, 5), only('Head'), lambda s: wool.hues(rgb('#1f1e26'), s.p, 0.1), density=0.7, levels=(0, 1), counts=[(8, 5), (5, 3), (3, 2)], **worn)

    def visor(x, t, lift):
        a_ = x * 0.98
        r = mix(0.196, 0.292 - 0.055 * np.abs(x) ** 2.4, t)
        return np.stack([np.sin(a_) * r, 0.004 + lift - 0.052 * t - 0.03 * x * x * t, np.cos(a_) * r * 0.985], -1)
    fig.add('Visor', moved(parts.slab(visor, 0.009, 0.06), m), (18, 5), only('Head'), '#1c1a20', lambda s: 0.0004 * noise(s.p, 0.02), flags=1, open_cage=0.8, density=0.7, counts=[(18, 5), (9, 2), (6, 1)], **worn)


RIBS, WIDE, HIGH, POLE = 8, 0.92, 0.42, 0.98


def umbrella(fig):
    """The umbrella of the sculpture, sewn from eight pieces of felt with a cord over each rib. The hand is at the place of its bone."""
    m = placed(fig.joints['umbrella'])
    bone = only('umbrella')
    turn = lambda k: m @ placed((0, 0, 0), rotation(y=k * TURN / RIBS))

    def at(x, r, lift=0.0):
        a = x * TURN / RIBS
        # The cloth hangs between two ribs, and its edge is an arc.
        sag = np.sin(np.clip(x, 0, 1) * np.pi)
        d = WIDE * r * (1 - 0.075 * sag * r)
        p = np.stack([np.sin(a) * d, POLE - HIGH + 0.17 + HIGH * (1 - r ** 1.9) - 0.035 * sag * np.sin(r * np.pi) + 0.055 * sag * r ** 3, np.cos(a) * d], -1)
        return p + unit(p - [0, POLE - 1.2, 0]) * np.asarray(lift)[..., None]
    gore = lambda u, v: at(np.asarray(u, float), 0.012 + 0.988 * (1 - np.asarray(v, float)))
    inner = vec(0, POLE - 1.2, 0)

    def hearts(s):
        x, r = s.u, 1 - s.v
        wide = r * WIDE * TURN / RIBS
        col = np.zeros(x.shape, bool)
        for x0, r0, size in ((0.5, 0.36, 0.062), (0.3, 0.66, 0.066), (0.71, 0.63, 0.062), (0.5, 0.87, 0.07), (0.17, 0.92, 0.05), (0.84, 0.9, 0.052)):
            a, b = (x - x0) * wide / size, -(r - r0) * 0.98 / size + 0.15
            col |= (a * a + b * b - 1) ** 3 - a * a * b ** 3 < 0
        return col
    stripe = lambda s: (1 - s.v > 0.9) & (1 - s.v < 0.93)
    gold = lambda s: wool.hues(np.where(stripe(s)[..., None], rgb(CREAM), rgb(GOLD)), s.p, 0.1)
    white = lambda s: wool.hues(np.where(hearts(s)[..., None], rgb('#c42a36'), rgb('#f3e6cd')), s.p, 0.08)
    x = np.linspace(0.03, 0.97, 26)
    edge = at(x, 0 * x + 0.995, 0.003 + 0 * x)
    for name, first, colour, thread in (('GoreA', 0, gold, CREAM), ('GoreB', 1, white, '#c42a36')):
        lift = (lambda s: wool.felt(s.p, 0.0018)) if first == 0 else (lambda s: wool.felt(s.p, 0.0014) + 0.0035 * hearts(s))
        piece = fig.add(name, gore, (7, 8), None, colour, lift, copies=[(turn(k), 'umbrella') for k in range(first, RIBS, 2)], closed=False, density=0.72, fibres=fur(9000, 0.022, 0.0009, 0.95, None, 1.0, 0.12), counts=[(7, 8), (4, 4), (2, 2)])
        g = np.linspace(0.05, 0.95, 9)
        p = gore(*np.meshgrid(g, g))
        piece.flip = (np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0)) * (p - inner)).sum() < 0
        piece.extra.append(parts.along_edge(edge, 0.022, 0.024, np.broadcast_to(vec(0, 1, 0.4), edge.shape), 0.0032, thread))
    r = np.linspace(0.02, 1.0, 9)
    fig.add('Rib', tube(at(0 * r, r, 0.004 + 0 * r), 0.0085, round_ends=False), (5, 9), None, lambda s: wool.hues(rgb('#7a4a32'), s.p, 0.12), lambda s: 0.0016 * np.sin((s.along / 0.016 + s.u) * TURN), copies=[(turn(k), 'umbrella') for k in range(RIBS)], density=0.5, counts=[(5, 9), (3, 4), (3, 2)])
    for i, colour in enumerate((RED, TEAL)):
        spot = at(np.array(0.0), np.array(1.0)) - [0, 0.028, 0]
        parts.pompon(fig, f'Tip{i}', (0, 0, 0), 0.033, None, colour, copies=[(turn(k) @ placed(spot), 'umbrella') for k in range(i, RIBS, 2)])
        fig.pieces[-1].counts = [(9, 6), (5, 3), (3, 2)]
    wood = lambda s: wool.hues(rgb('#8a5430'), s.p * [6, 1, 6], 0.16, 4, 0.05)
    fig.add('Pole', moved(tube([[0, -0.17, 0], [0, 0.4, 0], [0, POLE + 0.18, 0]], 0.0135, round_ends=False), m), (7, 4), bone, wood, density=0.35, counts=[(7, 2), (5, 1), (3, 1)])
    crook = tube([[0, -0.16, 0], [0, -0.25, 0.0], [0.028, -0.3, 0], [0.075, -0.3, 0], [0.1, -0.25, 0]], [[0, 0.017], [0.7, 0.021], [1, 0.022]])
    fig.add('Crook', moved(crook, m), (8, 11), bone, wood, density=0.6, counts=[(8, 11), (5, 6), (3, 4)])
    parts.pompon(fig, 'Tuft', m[:3, 3] + [0, POLE + 0.2, 0], 0.042, bone, RED)


# The girl.

def her(fig):
    j = fig.joints
    y0 = 1.065
    HAIR = '#cf7430'
    boots(fig, '#ead9bd', RED, (0.15, 0.25, 0.165), 0.92, trim=RED, lace=RED)
    skate(fig)
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    socks = lambda s: np.where((np.floor(s.along / 0.026) % 2 == 0)[..., None], rgb(GREEN), rgb(CREAM))
    fig.add('Leg', tube([hip + [0, 0.02, 0], knee, ankle + [0, 0.07, 0]], [[0, 0.09], [0.6, 0.08], [1, 0.07]], round_ends=False), (11, 6), parts.leg(fig), wool.yarn(socks), lambda s: wool.knit(*s.stitches(24)), both=True, density=0.75, counts=[(11, 6), (6, 3), (5, 2)])

    # A coat of thick felt that opens like a bell, with fur along its edge.
    rings = [[0.275, 0.27, 0.262, 0.005], [0.248, 0.315, 0.305, 0.006], [0.262, 0.34, 0.33, 0.008], [0.33, 0.322, 0.312, 0.01], [0.42, 0.288, 0.28, 0.01], [0.5, 0.252, 0.245, 0.008], [0.555, 0.232, 0.225, 0.006], [0.62, 0.234, 0.226, 0.004], [0.7, 0.215, 0.206, 0.0], [0.77, 0.182, 0.173, 0.0], [0.82, 0.14, 0.138, 0.0], [0.87, 0.1, 0.104, 0.0]]
    creases = Creases([[0.4, 0.66, 0.26, 0.82, 0.045, 0.01], [0.6, 0.66, 0.74, 0.82, 0.045, 0.01], [0.1, 0.62, 0.3, 0.68, 0.045, 0.009], [0.9, 0.62, 0.7, 0.68, 0.045, 0.009]], wide=2.6)
    n = 8

    def drop(p, a, v):
        k = smooth(0.56, 0.28, p[..., 1])
        wave = (0.55 - np.abs(np.sin(a * n / 2 + 0.5 * np.sin(a * 2) + 0.7)) ** 1.3) * 0.05 * k
        q = p + unit(p * [1, 0, 1] + 1e-9) * (wave + creases(a / TURN + 0.5, v))[..., None]
        q[..., 1] += (0.01 * np.sin(a * 2 + 1) + 0.18 * wave) * k
        return q

    def flower(s):
        """0 is the felt, 1 a petal, 2 the middle of a flower and 3 a leaf."""
        a, y = np.arctan2(s.p[..., 0], s.p[..., 2]), s.p[..., 1] - 0.383
        out = np.zeros(a.shape, int)
        x = (a / TURN * 16 + 0.5) % 1 - 0.5
        i = np.floor(a / TURN * 16 + 0.5)
        dx, dy = x * TURN * 0.31 / 16, y - 0.012 * (i % 2 * 2 - 1)
        d, w = np.hypot(dx, dy), np.arctan2(dy, dx)
        leaf = np.abs(np.abs(x) - 0.42) * 0.12 + np.abs(dy - 0.2 * dx) * 0.55 < 0.0135
        out[leaf] = 3
        out[d < 0.031 * (0.72 + 0.28 * np.cos(w * 5 + i))] = 1
        out[d < 0.0105] = 2
        front = np.abs(a) < 0.12
        out[front] = 0
        return out
    thread = np.array([rgb(RED), rgb('#f7eedd'), rgb('#f0b63c'), rgb('#3f8a5a')])
    red = lambda s: wool.hues(np.where((flower(s) == 1)[..., None] & ((np.floor(np.arctan2(s.p[..., 0], s.p[..., 2]) / TURN * 16 + 0.5) % 2) == 0)[..., None], rgb('#f2a7a0'), thread[flower(s)]), s.p, 0.11)
    felt = lambda s: wool.felt(s.p, 0.0021) + (flower(s) > 0) * (0.0028 + 0.0014 * np.sin(s.p[..., 1] * 900 + s.p[..., 0] * 700))
    hairs = fur(20000, 0.02, 0.0008, 0.955, None, 1.0, 0.12, where=lambda s: 1 - 0.9 * (flower(s) > 0))
    body_of(fig, rings, felt, red, drop, fibres=hairs, density=1.2, counts=[(48, 15), (24, 7), (12, 4)])
    trunk = parts.torso(fig)
    curls = lambda s: 0.01 * layers(s.p, 0.03, 6, 3) + 0.004 * np.abs(noise(s.p, 0.012, 9))
    white = lambda s: wool.hues(rgb('#f7efe0'), s.p, 0.08) * mix(0.7, 1.08, smooth(-0.004, 0.01, s.high))[..., None]
    fleece = lambda k: fur(k, 0.022, 0.0013, 0.55, None, 1.5, 0.1)
    a = np.linspace(-np.pi, np.pi, 73)
    hem = drop(np.stack([np.sin(a) * 0.338, 0 * a + 0.262, np.cos(a) * 0.328 + 0.008], -1), a, 0 * a + 0.1)
    fig.add('Hem', tube(hem, 0.032, round_ends=False, up=(0, 1, 0)), (7, 48), trunk, white, curls, density=0.8, fibres=fleece(12000), counts=[(7, 52), (4, 24), (3, 12)])
    # The front edge with fur, and wooden buttons beside it.
    def front(x, t, lift):
        y = mix(0.285, 0.83, t)
        a_ = 0.02 + x * 0.034 / np.interp(y, [0.28, 0.55, 0.83], [0.33, 0.23, 0.13])
        r = fig.body.at(a_, y, lift + 0.012)
        k = smooth(0.56, 0.28, y)
        wave = (0.55 - np.abs(np.sin(a_ * n / 2 + 0.5 * np.sin(a_ * 2) + 0.7)) ** 1.3) * 0.05 * k
        return r + unit(r * [1, 0, 1]) * wave[..., None]
    fig.add('Front', parts.slab(front, 0.02, 0.4), (7, 12), trunk, white, curls, open_cage=1.2, density=0.8, fibres=fleece(4500), counts=[(7, 12), (5, 5), (3, 3)])
    for i, y in enumerate((0.485, 0.625, 0.71)):
        p, o = fig.body.at(0.27, y, 0.018), fig.body.out(0.27, y)
        parts.add_button(fig, f'Button{i}', frame(p, o), 0.024, trunk, '#a8692f', wood=True, thread=CREAM)
    belt = [fig.body.at(t, 0.556 + 0.005 * np.sin(t * 2), 0.008) for t in np.linspace(-np.pi, np.pi, 25)]
    fig.add('Belt', tube(belt, 0.024, flat=0.45, up=(0, 0.02, 1), round_ends=False), (7, 28), trunk, wool.yarn(lambda s: np.where((((s.v * 44 + np.abs(s.u - 0.5) * 4) % 2) < 1)[..., None], rgb(GREEN), rgb(CREAM))), lambda s: wool.knit(s.v * s.long / 0.017, s.u * s.around / 0.015, 0.006), density=0.8, counts=[(7, 28), (4, 14), (3, 8)])
    base = parts.sleeve(fig, 0.1, 0.078, elbow=1.0, wrist=0.95, bunch=0.009, end=-0.02, creases=[[0.55, 0.42, 0.95, 0.5, 0.05, 0.012], [0.1, 0.3, 0.45, 0.4, 0.055, 0.011], [0.7, 0.2, 1.05, 0.28, 0.055, 0.011], [0.2, 0.6, 0.6, 0.66, 0.05, 0.01]])
    fig.add('Sleeve', base, (14, 12), parts.arm(fig), lambda s: wool.hues(rgb(RED), s.p, 0.11), lambda s: wool.felt(s.p, 0.0021), both=True, fibres=fur(8000, 0.02, 0.0008, 0.95, None, 1.0, 0.12), counts=[(14, 12), (7, 6), (5, 3)])
    b, c = j['LForearm'], j['LHand']
    way = unit(c - b)
    cuff = moved(lathe([[-0.045, 0.06], [-0.047, 0.078], [-0.03, 0.09], [-0.005, 0.089], [0.012, 0.078], [0.012, 0.06]]), along(c - way * 0.018, way))
    fig.add('Cuff', cuff, (12, 5), only('LForearm'), white, curls, both=True, fibres=fleece(3500), density=0.85, counts=[(12, 5), (7, 3), (5, 2)])
    mitten = lambda s: np.where((wool.chart(STAR, s.stitches(22, 0.95)[0] + 3, s.stitches(22, 0.95)[1] - 2) & (s.v > 0.12) & (s.v < 0.8))[..., None], rgb(CREAM), rgb(TEAL))
    parts.add_mittens(fig, 0.9, wool.yarn(mitten, 0.06, 0.55), lambda s: wool.knit(*s.stitches(22, 0.95), 0.0055), thumb_colour=wool.yarn(rgb(TEAL)), density=1.4)
    zig = lambda f, k: wool.yarn(lambda s: np.where(((f(s) + 0.35 * np.abs((s.u * k) % 1 - 0.5)) % 1 < 0.35)[..., None], rgb('#fbf0d0'), rgb(MUSTARD)), 0.06)
    neck_scarf(fig, 0.812, 0.147, 0.044, zig(lambda s: s.v * 12, 4), lambda s: wool.rib(s.v * s.long / 0.021, s.u * s.around / 0.017, 2, 1, 0.009))
    tail(fig, 'Tail', 0.066, zig(lambda s: s.v * 7 + 0.3, 6), lambda s: wool.rib(s.u * s.around / 0.02, s.along / 0.017, 2, 1, 0.009), MUSTARD)

    face = face_of(fig, y0, (0.192, 0.186, 0.186), (0.168, 0.135, 0.158), (0.098, -0.034, 0.062), (0.036, 0.024), ('#f8d6b8', '#ea7a6c', '#dc9a74'), 0.042, HAIR, lashes='#4a2f24', freckles=True, gaze='#3f7a58')
    girl_hair(fig, face, vec(0, y0, 0), HAIR)
    girl_hat(fig, y0)
    heart(fig)


def girl_hair(fig, face, c, colour):
    base = rgb(colour)
    relief, tone = parts.yarn_hair(c, (0.88, -0.44, -0.12), 0.0145, 5)
    line = lambda a: mix(0.78, -0.3, smooth(0.1, 1.2, a) ** 1.2) - 0.25 * smooth(1.6, 2.4, a)

    def shell(u, v):
        a = (np.asarray(u, float) - 0.5) * TURN * 0.9999
        t = np.asarray(v, float)
        p = face.surface.on(a, mix(line(np.abs(a)), 1.5, t))
        part = np.exp(-(p[..., 0] / 0.01) ** 2) * (p[..., 2] > -0.1)
        return p + unit(p - c) * (0.033 * np.clip(t / 0.1, 0, 1) ** 0.5 - 0.012 * part)[..., None]
    fig.add('Hair', shell, (32, 10), only('Head'), tone(base), relief, density=1.15, fine=0.0022, fibres=fur(5000, 0.028, 0.0008, 0.95, None, 0.9, 0.2), counts=[(32, 10), (15, 5), (8, 3)])
    low = c[1] - 0.2
    bones = lambda p: {'Head': mix(0.45, 1.0, smooth(low - 0.12, low + 0.1, p[:, 1])), 'Spine2': mix(0.55, 0.0, smooth(low - 0.12, low + 0.1, p[:, 1]))}
    for side in (1, -1):
        name = 'LR'[side < 0]
        a = face.on(side * 1.42, -0.2, 0.012)
        path = [a, a + vec(side * 0.055, -0.03, 0.012), a + vec(side * 0.09, -0.11, 0.03), a + vec(side * 0.082, -0.21, 0.055), a + vec(side * 0.075, -0.29, 0.07)]
        parts.rope(fig, 'Braid' + name, path, 0.046, bones, base, turns=2.1, size=lambda t: 1.05 - 0.3 * t, density=0.95, fibres=fur(1500, 0.028, 0.0008, 0.93, None, 0.8, 0.2), counts=[(7, 13), (4, 7), (3, 4)])
        end = np.array(path[-1])
        brush = tube([end + [0, 0.012, -0.002], end - [0, 0.03, -0.004], end - [side * 0.004, 0.085, -0.012]], [[0, 0.02], [0.4, 0.036], [0.85, 0.03], [1, 0.012]])
        fig.add('Brush' + name, brush, (9, 4), bones, lambda s: wool.hues(base, s.p, 0.14) * mix(0.45, 1.12, np.clip(s.high / 0.005, 0, 1))[..., None], lambda s: 0.0055 * np.abs(np.sin(s.u * 8 * np.pi)) ** 0.7, fibres=fur(1500, 0.05, 0.0012, 0.9, lambda p: np.broadcast_to(vec(0, -1, 0.1), p.shape), 0.3, 0.2), density=0.9, counts=[(9, 4), (5, 2), (4, 1)])
        # A ribbon, tied to a bow.
        m = frame(end + vec(side * 0.01, 0.012, 0.03), vec(side * 0.5, 0.0, 1))
        silk = lambda s: wool.hues(rgb('#1f8f8a'), s.p, 0.06) * (0.85 + 0.15 * np.sin(s.along * 700))[..., None]
        for i, sx in enumerate((1, -1)):
            loop = tube([[0, 0, 0], [0.028 * sx, 0.026, 0.01], [0.058 * sx, 0.012, 0.006], [0.03 * sx, -0.012, 0.01], [0, 0, 0.004]], [[0, 0.008], [0.5, 0.017], [1, 0.008]], flat=0.35, up=(0, 0, 1))
            fig.add(f'Bow{name}{i}', moved(loop, m), (5, 8), bones, silk, density=0.8, levels=(0, 1), counts=[(5, 8), (3, 4), (3, 3)])
            tip = tube([[0, 0, 0.004], [0.014 * sx, -0.03, 0.01], [0.026 * sx, -0.068, 0.004]], [[0, 0.007], [1, 0.015]], flat=0.3)
            fig.add(f'BowTip{name}{i}', moved(tip, m), (5, 3), bones, silk, density=0.7, levels=(0,), counts=[(5, 3)] * 3)


def girl_hat(fig, y0):
    m = placed((0.0, y0 + 0.108, -0.026), rotation(x=-0.27, z=-0.08))
    fold = Creases([[0.3, 0.42, 0.55, 0.5, 0.05, 0.01], [0.65, 0.5, 0.9, 0.43, 0.05, 0.011], [0.05, 0.6, 0.3, 0.55, 0.05, 0.01]], wide=2.2)

    def slump(p, a, v):
        q = p + unit(p * [1, 0.5, 1] + 1e-9) * fold(a / TURN + 0.5, v)[..., None]
        return q + vec(0.018, 0, -0.035) * smooth(0.4, 1, v)[..., None]
    crown = lathe([[0.03, 0.205, 0.2], [0.07, 0.22, 0.215], [0.13, 0.212, 0.207], [0.185, 0.175, 0.172], [0.225, 0.115, 0.115], [0.245, 0.055, 0.055], [0.25, 0.0, 0.0]], slump)

    def stars(s):
        c_, r = s.stitches(64)
        on = (r > 3) & (r < 18) & wool.chart(STAR, c_, r - 3) | (np.floor(r) == 20) & (np.floor(c_) % 2 == 0)
        return np.where(on[..., None], rgb('#fbf5ea'), rgb(TEAL) * 1.15)
    fig.add('Hat', moved(crown, m), (28, 11), only('Head'), wool.yarn(stars, 0.06, 0.6), lambda s: wool.knit(*s.stitches(64), 0.0095), density=1.05, counts=[(28, 11), (14, 5), (9, 3)])
    brim = lathe([[0.02, 0.19, 0.185], [-0.014, 0.214, 0.208], [-0.004, 0.236, 0.23], [0.032, 0.242, 0.236], [0.07, 0.236, 0.23], [0.08, 0.216, 0.21], [0.07, 0.2, 0.195]], lambda p, a, v: p + np.stack([0 * a, 0.008 * np.sin(a * 2 + 2) + 0.004 * np.sin(a * 5), 0 * a], -1))
    fig.add('Brim', moved(brim, m), (28, 7), only('Head'), wool.yarn(rgb('#f3ead8'), 0.06, 0.55), lambda s: wool.rib(*s.stitches(66), 2, 1, 0.011), density=0.95, counts=[(28, 7), (14, 3), (9, 2)])
    parts.pompon(fig, 'Pompon', (m @ vec(0.02, 0.305, -0.04, 1))[:3], 0.088, only('Head'), '#fbf5ea')


def heart(fig):
    """A cushion that the page lets rise above both after a kiss."""
    at = fig.joints['heart']

    def warp(u, v):
        a, e = (np.asarray(u, float) - 0.5) * TURN, (np.asarray(v, float) - 0.5) * np.pi
        x = np.cos(e) * np.sin(a)
        p = np.stack([x * 0.2, 0.17 * np.sin(e) + 0.14 * np.sqrt(np.abs(x)) - 0.05, np.cos(e) * np.cos(a) * 0.078], -1)
        return p + at
    piece = fig.add('Heart', warp, (24, 12), only('heart'), wool.yarn(rgb('#cc2440')), lambda s: wool.knit((s.p[..., 0] - at[0]) / 0.021, (s.p[..., 1] - at[1]) / 0.017, 0.009), density=0.65, levels=(0, 1), counts=[(24, 12), (12, 7), (6, 4)])
    e = np.linspace(0.02, 0.98, 40)
    seam = np.concatenate([warp(0 * e + 0.75, e), warp(0 * e + 0.25, e[::-1])])
    piece.extra.append(parts.running(seam, unit(seam - at), 0.014, 0.008, 0.004, '#f7e3cf'))
