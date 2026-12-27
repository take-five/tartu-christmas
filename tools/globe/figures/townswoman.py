"""A woman of the town: grey hair in a braid around the head, a cardigan with cables that has lost its form, a striped folk skirt, a shawl and mittens."""
import numpy as np
import parts
import wool
from parts import HALF, Face, Wrap, along, angles, fur, only
from shape import (TURN, Creases, bar, cut, egg, frame, join, lathe, mix, moved, noise, placed, rgb, rotation, scattered, smooth, tube,
                   unit, vec)

SKIN, HAIR, KNIT = '#f7d6b6', '#cfc4b8', '#c25a4a'
CARDIGAN, CREAM, SHAWL, NAVY, RED = '#8f3540', '#efe4cf', '#e6dccb', '#27365c', '#b2322e'
# The star with eight points, for the back of a hand, and small crosses between.
STAR = ['......#......', '.....###.....', '.##..#.#..##.', '.###.#.#.###.', '..###...###..', '...##.#.##...', '###...#...###', '#..#######..#', '###...#...###', '...##.#.##...',
        '..###...###..', '.###.#.#.###.', '.##..#.#..##.', '.....###.....', '......#......', '#.....#.....#', '.............', '#..#..#..#..#', '.............']
# The colours of a skirt from the parish, as stripes with their widths.
STRIPES = [('#96262c', 5), ('#e3b23f', 1), ('#27365c', 3), ('#efe4cf', 1), ('#2f6a4c', 3), ('#e3b23f', 1), ('#a8262e', 2), ('#1f1a20', 2), ('#d8743a', 2), ('#1f1a20', 1)]


def make(fig):
    j = fig.joints
    trunk = parts.torso(fig, long=True, front=0.6, back=0.2)
    parts.add_boots(fig, 0.15, 0.255, 0.2, lambda s: wool.hues(rgb('#6a4634'), s.p, 0.13, size=0.03), lambda s: wool.felt(s.p, 0.0014), slouch=0.01, leg_wide=0.072, fibres=fur(6000, 0.018, 0.0008, 0.95))
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    fig.add('Leg', tube([hip, knee, ankle + [0, 0.1, 0]], [[0, 0.085], [0.5, 0.075], [1, 0.062]], round_ends=False), (8, 4), parts.leg(fig), wool.yarn(rgb(CREAM)), lambda s: wool.rib(*s.stitches(24), 1, 1), both=True, density=0.25, counts=[(8, 4), (5, 2), (4, 1)])
    skirt(fig, trunk)
    cardigan(fig, parts.torso(fig))
    head(fig)
    shawl(fig)
    scarf(fig)
    parts.add_mug(fig, NAVY, CREAM, 0.95)


def skirt(fig, bones):
    """Pleats that open downwards, and a heavy edge that swings a little to one side."""
    n = 21

    def fall(p, a, v):
        k = smooth(0.8, 0.1, v)
        phase = a * n / 2 + 0.5 * np.sin(a * 2 + 0.6) + 0.28 * np.sin(a * 5) * k
        pleat = 1 - 1.9 * np.abs(np.sin(phase)) ** 1.5
        n_ = unit(p * [1, 0, 1] + 1e-9)
        # Some pleats swing more than others.
        size = 0.02 * mix(0.45, 1.3, k) * (1 + 0.35 * np.sin(a * 3 + 1))
        q = p + n_ * (pleat * size)[..., None]
        q[..., 0] += 0.022 * k * np.sin(p[..., 1] * 7)
        q[..., 1] += (0.01 * np.sin(a * 3 + 0.5) + 0.006 * pleat) * smooth(0.3, 0.1, p[..., 1])
        return q
    rings = [[0.155, 0.33, 0.32], [0.132, 0.365, 0.352], [0.127, 0.39, 0.376], [0.142, 0.398, 0.384], [0.19, 0.385, 0.371], [0.27, 0.35, 0.338], [0.36, 0.298, 0.288], [0.46, 0.25, 0.242], [0.56, 0.21, 0.205], [0.62, 0.2, 0.2]]
    colours = np.array([rgb(c) for c, w in STRIPES for _ in range(w)])
    total = len(colours)

    def cloth(s):
        i = np.floor(s.u * total * 7 + 0.12 * noise(s.p, 0.01)).astype(int) % total
        c = colours[i]
        # Bands of ribbon above the edge.
        y = s.along
        k = lambda a, b: ((y > a) & (y < b))[..., None]
        zig = np.abs((s.u * 84) % 1 - 0.5) * 2
        c = np.where(k(0.105, 0.147), rgb('#1f1a24'), c)
        c = np.where(k(0.105, 0.147) & (np.abs((y - 0.126) / 0.021 - (zig * 1.3 - 0.65)) < 0.32)[..., None], rgb('#e3b23f'), c)
        c = np.where(k(0.165, 0.175), rgb(RED), c)
        thread = 0.86 + 0.14 * np.sin(s.along * 900)
        return wool.hues(c, s.p, 0.08) * thread[..., None]
    weave = lambda s: 0.0009 * np.sin(s.along * 900) * np.sin(s.u * TURN * 230) + wool.felt(s.p, 0.0012, 0.02)
    fig.add('Skirt', lathe(rings, fall), (63, 10), bones, cloth, weave, density=0.68, counts=[(84, 8), (42, 4), (16, 3)])


def cardigan(fig, trunk):
    j = fig.joints
    body = [[0.36, 0.29, 0.285, 0.01], [0.42, 0.292, 0.288, 0.012], [0.5, 0.29, 0.285, 0.015], [0.6, 0.272, 0.268, 0.018], [0.7, 0.252, 0.252, 0.02], [0.8, 0.232, 0.232, 0.01], [0.88, 0.205, 0.2, 0.0], [0.94, 0.165, 0.165, -0.005], [1.0, 0.125, 0.13, -0.005]]
    fig.body = Wrap(body)
    folds = Creases(scattered(9, 9, (0, 1, 0.15, 0.45), (-0.35, 0.35), (0.2, 0.4), (0.03, 0.05), (0.006, 0.012)) + [[0.36, 0.55, 0.2, 0.74, 0.04, 0.012], [0.64, 0.55, 0.8, 0.74, 0.04, 0.012], [0.05, 0.6, 0.25, 0.55, 0.04, 0.012], [0.75, 0.52, 0.95, 0.6, 0.04, 0.012]], wide=2.4)
    sag = lambda a: 0.02 * np.cos(a * 2 + 0.4) + 0.012 * np.sin(a + 1)

    def drop(p, a, v):
        q = p + unit(p * [1, 0, 1]) * folds(a / TURN + 0.5, v)[..., None]
        q[..., 1] += sag(a) * smooth(0.62, 0.38, p[..., 1])
        return q
    rings = [[0.365, 0.262, 0.255, 0.01], [0.345, 0.285, 0.278, 0.01], [0.357, 0.3, 0.293, 0.012], [0.41, 0.292, 0.287, 0.012], [0.425, 0.31, 0.306, 0.013], [0.46, 0.315, 0.31, 0.015], [0.53, 0.302, 0.298, 0.016]] + [r for r in body if r[0] > 0.55]
    columns = 84
    # The front opens in the middle, and the cables are the same on both sides of it.
    at = [(42 - 13, 6, 1), (42 + 7, 6, -1), (42 - 25, 6, -1), (42 + 19, 6, 1), (0, 7, 1), (71, 6, 1)]

    def knit(s):
        c, r = s.stitches(columns)
        h = wool.purl(c, r)
        for first, wide, turn in at:
            up, ok = wool.cable((c - first) % columns, r, wide, wide * 1.6, 0.017, turn)
            h = np.where(ok, np.maximum(up, h * 0.6), h)
        # Between the cables the front has moss of small knots.
        return mix(h, wool.rib(c, r, 2, 1), smooth(0.125, 0.11, s.along))
    fig.add('Cardigan', lathe(rings, drop), (36, 16), trunk, wool.yarn(rgb(CARDIGAN)), knit, dye=1.0, density=1.1, counts=[(36, 16), (17, 8), (9, 4)])

    # The band with the buttons goes around the neck.
    lift = lambda a, y: 0.018 + folds(a / TURN + 0.5, np.interp(y, [0.36, 1.0], [0.18, 1.0]))
    def band(x, t, high):
        y = mix(0.345, 0.93, t)
        a = x * 0.115 + 0.02 * np.sin(t * 5)
        return fig.body.at(a, y + sag(a) * smooth(0.62, 0.38, y), high + lift(a, y) + 0.012 * smooth(0.55, 0.4, y))
    fig.add('Placket', parts.slab(band, 0.014, 0.25), (9, 12), trunk, wool.yarn(rgb(CARDIGAN) * 1.2), lambda s: wool.rib(s.v * s.long / 0.018, s.u * s.around / 0.018, 1, 1, 0.006), dye=1.0, open_cage=0.8, density=1.0, counts=[(9, 12), (6, 5), (4, 3)])
    for i, t in enumerate((0.12, 0.3, 0.48, 0.66)):
        g = lambda x, k: band(np.array([x]), np.array([k]), np.array([0.013]))[0]
        p = g(0.0, t)
        n = unit(np.cross(g(0.4, t) - g(-0.4, t), g(0, t + 0.03) - g(0, t - 0.03)))
        parts.add_button(fig, f'Button{i}', frame(p + n * 0.002, n if n[2] > 0 else -n), 0.026, trunk, '#8a5a30', wood=True, thread=CREAM, levels=(0, 1))
    # Pockets, full of something and open.
    for side in (1, -1):
        def pocket(x, t, high, side=side):
            y = mix(0.43, 0.565, t) - 0.01 * side
            a = side * 0.66 + x * 0.25
            belly = 0.022 * np.sin(np.clip(t, 0, 1) * 2.4) * (1 - x * x) + 0.014 * smooth(0.7, 1, t) * (1 - x * x)
            return fig.body.at(a, y - 0.014 * (1 - x * x) * t + sag(a) * 0.5, high + lift(a, y) + 0.004 + belly)
        fig.add('Pocket' + 'LR'[side < 0], parts.slab(pocket, 0.012, 0.12), (13, 6), trunk, wool.yarn(rgb(CARDIGAN) * 1.08), lambda s: mix(wool.knit(s.u * s.around / 0.021, s.along / 0.017), wool.rib(s.u * s.around / 0.021, s.along / 0.017, 1, 1, 0.007), smooth(0.76, 0.8, s.v)), dye=1.0, open_cage=0.8, density=0.9, counts=[(13, 6), (7, 3), (5, 1)])
    # A handkerchief looks out of one of them.
    m = frame(fig.body.at(0.62, 0.565, 0.045), fig.body.out(0.62, 0.56))
    cloth = lathe([[-0.03, 0.03, 0.012], [0.0, 0.034, 0.012], [0.03, 0.03, 0.01], [0.05, 0.008, 0.004], [0.052, 0, 0]], lambda p, a, v: p + np.stack([0.006 * np.sin(a * 4), 0.012 * np.cos(a * 3) * v, 0.006 * np.cos(a * 5)], -1))
    fig.add('Cloth', moved(cloth, m), (9, 4), trunk, CREAM, lambda s: wool.felt(s.p, 0.001), density=0.8, levels=(0,), counts=[(9, 4)] * 3)

    base = parts.sleeve(fig, 0.12, 0.09, elbow=1.0, wrist=0.84, bunch=0.017, end=-0.005, creases=[[0.55, 0.42, 0.95, 0.5, 0.045, 0.013], [0.1, 0.3, 0.45, 0.4, 0.05, 0.012], [0.7, 0.2, 1.05, 0.28, 0.05, 0.012], [0.2, 0.55, 0.6, 0.6, 0.045, 0.012]], drop=0.02)

    def sleeve(s):
        c, r = s.stitches(29)
        h = wool.purl(c, r)
        up, ok = wool.cable((c - 18) % 29, r, 7, 11, 0.015, 1)
        return np.where(ok, np.maximum(up, h * 0.6), h)
    fig.add('Sleeve', base, (16, 17), parts.arm(fig), wool.yarn(rgb(CARDIGAN)), sleeve, dye=1.0, both=True, counts=[(20, 22), (8, 8), (6, 4)])
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']
    # Mittens with the pattern of an island, and long cuffs that the sleeve sits on.
    around = 26

    def pattern(s):
        c_, r = s.stitches(around, 0.95)
        on = wool.chart(STAR, c_ + 6.5, r + 3)
        col = np.where(on[..., None], rgb(NAVY), rgb(CREAM))
        tip = s.v > 0.86
        return np.where((tip & ((np.floor(c_) + np.floor(r)) % 2 == 0))[..., None], rgb(RED), col)
    parts.add_mittens(fig, 1.02, wool.yarn(pattern, 0.05, 0.5), lambda s: wool.knit(*s.stitches(around, 0.95), 0.005), low=(14, 10), thumb_colour=wool.yarn(lambda s: np.where(((np.floor(s.stitches(14)[0]) + np.floor(s.stitches(14)[1])) % 2 == 0)[..., None], rgb(NAVY), rgb(CREAM)), 0.05, 0.5), density=1.6)
    m = parts.hand_frame(fig)
    cuff = lathe([[-0.085, 0.056, 0.05], [-0.09, 0.066, 0.06], [-0.075, 0.07, 0.062], [-0.045, 0.062, 0.054], [-0.02, 0.058, 0.048], [-0.008, 0.054, 0.042]], lambda p, a_, v: p + np.stack([0 * a_, 0.005 * np.sin(a_ * 3), 0 * a_], -1))
    stripes = lambda s: np.where((np.floor(s.along / 0.012) % 3 == 1)[..., None], rgb(RED), np.where((np.floor(s.along / 0.012) % 3 == 2)[..., None], rgb(NAVY), rgb(CREAM)))
    fig.add('MittenCuff', moved(cuff, m), (13, 5), only('LHand'), wool.yarn(stripes, 0.05), lambda s: wool.rib(*s.stitches(26), 1, 1, 0.005), both=True, density=1.2, counts=[(13, 5), (7, 3), (5, 1)])


def shawl(fig):
    """A soft shawl without an opening. It hangs in round folds from shoulder to shoulder, and its upper part lies around the neck in two loose turns."""
    rows = Wrap([[0.5, 0.4, 0.33, 0.0], [0.6, 0.4, 0.315, 0.0], [0.7, 0.4, 0.3, 0.0], [0.78, 0.39, 0.285, 0.0], [0.86, 0.365, 0.258, 0.0], [0.92, 0.325, 0.23, 0.0], [0.97, 0.265, 0.198, 0.0], [1.01, 0.185, 0.165, 0.002], [1.045, 0.12, 0.125, 0.0], [1.09, 0.092, 0.1, 0.0]])

    def at(a, t, lift):
        a = (np.asarray(a, float) + np.pi) % TURN - np.pi
        front, back = np.exp(-(a / 1.05) ** 4), np.exp(-((np.abs(a) - np.pi) / 1.05) ** 4)
        side = np.exp(-((np.abs(a) - HALF - 0.05) / 0.62) ** 2)
        low = 0.8 - 0.17 * np.exp(-((a - 0.12) / 0.62) ** 2) - 0.25 * np.exp(-((np.abs(a) - np.pi) / 0.8) ** 2) + 0.06 * side + 0.012 * np.sin(a * 9 + 1)
        y = mix(low, 1.075, t)
        # The folds of the front hang like chains between the shoulders, and those of the back fall.
        hang = np.sin((y - 0.115 * (a - 0.12) ** 2 + 0.014 * np.sin(a * 3 + 1)) / 0.083 * TURN)
        fall = 1 - 2 * np.abs(np.sin(a * 5.5 + 0.8 * np.sin(a * 2) + t * 0.6)) ** 1.4
        folds = 0.021 * front * (hang + 0.25 * np.sin(a * 6 + y * 30)) * smooth(0, 0.12, t) + 0.022 * (1 - front) * fall * smooth(1.0, 0.25, t) + 0.01 * back * np.sin(t * 14)
        arm = side * (0.032 + 0.038 * smooth(1.0, 0.85, y) + 0.05 * np.exp(-((y - 0.955) / 0.06) ** 2))
        return rows.at(a, y, lift + 0.026 + folds + arm)

    def cloth(u, v):
        v = np.asarray(v, float)
        # The first part is the lower side of the cloth.
        t = np.clip((v - 0.1) / 0.9, 0, 1)
        inside = np.clip(1 - v / 0.1, 0, 1)
        return at((np.asarray(u, float) - 0.5) * TURN, t + inside * 0.12, 0.008 - 0.022 * np.sin(inside * HALF))

    def bones(p):
        side = smooth(0.17, 0.33, np.abs(p[:, 0])) * 0.55 * smooth(1.02, 0.92, p[:, 1])
        neck = smooth(1.0, 1.06, p[:, 1]) * 0.35
        left = p[:, 0] > 0
        low = smooth(0.75, 0.55, p[:, 1]) * 0.6
        rest = 1 - side - neck
        return {'Spine2': rest * (1 - low), 'Spine1': rest * low, 'Neck': neck, 'LUpperArm': side * left, 'RUpperArm': side * ~left}

    def lace(s):
        """Garter stitch, with rows of small holes above the edge, as in Haapsalu."""
        x, y = s.u * s.around / 0.02, s.along / 0.02
        hole = smooth(0.32, 0.12, np.hypot((x / 2) % 1 - 0.5, (y / 2) % 1 - 0.5)) * ((s.v > 0.16) & (s.v < 0.34))
        return wool.purl(x, y, 0.0085) * (1 - hole) - hole * 0.004
    mine = dict(slot='cloth', worn='neck1')
    border = lambda s: mix(rgb(SHAWL), rgb('#8fa0ba'), (((s.v > 0.13) & (s.v < 0.155)) | ((s.v > 0.35) & (s.v < 0.375)))[..., None])
    wash = lambda s: 1 - ((((s.v > 0.13) & (s.v < 0.155)) | ((s.v > 0.35) & (s.v < 0.375)))).astype(float)
    soft = fur(12000, 0.024, 0.0009, 0.9, None, 1.0, 0.1)
    fig.add('Shawl', cloth, (52, 14), bones, wool.yarn(border, 0.05, 0.5), lace, dye=wash, density=0.8, fibres=soft, counts=[(52, 15), (24, 6), (12, 3)], **mine)
    x = np.linspace(-np.pi, np.pi, 53)[:-1]
    ends, out = at(x, 0 * x, 0.006 + 0 * x), unit(at(x, 0 * x, 0 * x) * [1, 0, 1])
    copies = [(along(p + [0, 0.004, 0], vec(0.05 * np.sin(i * 2.3), 1, 0) - n * (0.12 + 0.1 * np.sin(i * 1.3)), n, 1 + 0.12 * np.sin(i * 3.1)), bones) for i, (p, n) in enumerate(zip(ends, out))]
    tassel = tube([[0, 0.004, 0], [0, -0.02, 0.001], [0.003, -0.045, 0], [0.0, -0.075, 0.003]], [[0, 0.004], [0.14, 0.008], [0.25, 0.006], [0.8, 0.0105], [1, 0.008]], round_ends=False)
    fig.add('Fringe', tassel, (5, 3), None, SHAWL, lambda s: 0.0014 * np.abs(np.sin((s.u * 4 + s.v * 0.6) * np.pi)), dye=1.0, copies=copies, density=1.0, levels=(0, 1), counts=[(5, 3), (3, 1), (3, 1)], **mine)
    turn = lambda s: wool.purl(s.v * s.long / 0.02, s.u * s.around / 0.02, 0.0085)
    parts.scarf_ring(fig, 'Turn', 0.158, 0.162, 0.985, 0.052, wool.yarn(rgb(SHAWL), 0.05, 0.5), turn, 1.0, tilt=0.012, turns=((0.0, 0.012), (0.045, -0.012)), low=(10, 26), flat=0.9, **mine)
    # The round silver brooch of the folk dress.
    p = at(np.array([0.1]), np.array([0.5]), np.array([0.012]))[0]
    m = frame(p + [0, 0, 0.006], vec(0.12, 0.12, 1))
    cone = moved(lathe([[-0.01, 0.0], [-0.008, 0.045], [0.004, 0.047], [0.012, 0.036], [0.022, 0.018], [0.03, 0.008], [0.031, 0]]), m @ placed((0, 0, 0), rotation(x=HALF)))
    fig.add('Brooch', cone, (14, 5), only('Spine2'), lambda s: rgb('#c9ccd2') * mix(0.55, 1.1, (0.5 + 0.5 * np.sin(s.u * TURN * 12) * np.sin(s.v * 14)))[..., None], lambda s: 0.0016 * np.sin(s.u * TURN * 12) * np.sin(s.v * 14), flags=8, density=1.0, fine=0.0015, levels=(0, 1), counts=[(14, 5), (8, 2), (5, 1)], worn='neck1')


def scarf(fig):
    """The other choice: a thick scarf over the cardigan."""
    mine = dict(slot='hat', worn='neck2')
    knit = lambda s: wool.rib(s.v * s.long / 0.021, s.u * s.around / 0.017, 2, 1, 0.009)
    parts.scarf_ring(fig, 'Scarf', 0.165, 0.17, 0.945, 0.054, wool.yarn(rgb(KNIT)), knit, 1.0, tilt=0.01, low=(10, 22), **mine)
    ys = [0.96, 0.89, 0.79, 0.68, 0.58]
    path = [fig.body.at(-0.35 + 0.03 * i, y, 0.06 + 0.01 * np.sin(i * 1.3) - (0.02 if i == 0 else 0)) for i, y in enumerate(ys)]
    face = lambda s: wool.rib(s.u * s.around / 0.02, s.along / 0.017, 2, 1, 0.009)
    parts.scarf_end(fig, 'End', path, [fig.body.out(-0.35, y) for y in ys], 0.064, 0.022, parts.torso(fig), wool.yarn(rgb(KNIT)), face, 1.0, low=(10, 8), fringe_colour=KNIT, **mine)


def head(fig):
    y0 = 1.2
    c = vec(0, y0, 0)
    solid = join(egg((0, y0 + 0.035, -0.005), (0.19, 0.19, 0.19)), egg((0, y0 - 0.06, 0.03), (0.178, 0.13, 0.165)), 0.05)
    for s in (1, -1):
        solid = join(solid, egg((0.092 * s, y0 - 0.042, 0.128), (0.076, 0.064, 0.062)), 0.03)
        solid = join(solid, bar((0.04 * s, y0 + 0.085, 0.165), (0.12 * s, y0 + 0.078, 0.13), 0.024, 0.024), 0.03)
    solid = join(solid, egg((0, y0 - 0.122, 0.14), (0.055, 0.038, 0.042)), 0.03)
    # The nose is one round ball of felt, a little to the side.
    solid = join(solid, bar((0, y0 + 0.05, 0.175), (0.004, y0 + 0.002, 0.216), 0.022, 0.034), 0.022)
    solid = join(solid, bar((0, y0 - 0.1, 0.0), (0, y0 - 0.26, -0.005), 0.085, 0.085), 0.04)
    face = Face(fig, solid, c)
    # The lower lip.
    solid = join(solid, bar((-0.026, y0 - 0.095, 0.176), (0.026, y0 - 0.095, 0.176), 0.012), 0.012)
    az, el, r = 0.42, 0.17, 0.038
    for s in (1, -1):
        m = face.frame(az * s, el)
        solid = cut(solid, egg(m[:3, 3] + m[:3, 2] * 0.012, r * 1.15), 0.025)
    face.refresh(solid)
    base, blush = rgb(SKIN), rgb('#d8644f')

    def skin(s):
        a, e = angles(s.p, c)
        q = s.p - [0, y0 - 0.03, 0.15]
        cheek = np.exp(-((np.abs(q[..., 0]) - 0.1) / 0.042) ** 2 - (q[..., 1] / 0.038) ** 2) * (s.p[..., 2] > 0)
        nose = np.exp(-(np.linalg.norm(s.p - [0.004, y0 - 0.005, 0.245], axis=-1) / 0.038) ** 2)
        lip = np.exp(-((q[..., 0]) / 0.03) ** 2 - ((q[..., 1] + 0.068) / 0.012) ** 2) * (s.p[..., 2] > 0)
        round_ = np.exp(-((np.abs(a) - az) / 0.2) ** 2 - ((e - el) / 0.17) ** 2)
        col = mix(base, rgb('#d39a74'), (0.4 * round_)[..., None])
        col = mix(col, blush, np.clip(0.62 * cheek + 0.42 * nose + 0.4 * lip, 0, 0.8)[..., None])
        # Small freckles of darker wool.
        dots = smooth(0.62, 0.75, noise(s.p, 0.012, 5)) * np.exp(-((np.abs(q[..., 0]) - 0.07) / 0.05) ** 2 - ((q[..., 1] - 0.02) / 0.03) ** 2)
        col = mix(col, rgb('#a8643f'), (0.5 * dots)[..., None])
        return wool.hues(col, s.p, 0.06)
    neck = lambda p: {'Head': smooth(0.97, 1.05, p[:, 1]), 'Neck': 1 - smooth(0.97, 1.05, p[:, 1])}
    fig.add('Head', parts.warped_face(face.surface, 0.4, 4.4, -1.35, 0.95), (36, 24), neck, skin, lambda s: wool.felt(s.p, 0.0016), fibres=fur(60000, 0.014, 0.0006, 0.985, None, 1.0, 0.06), density=1.9, fine=0.002, closed=False, inside=False, counts=[(36, 24), (17, 11), (10, 6)])
    # A carved mouth was not visible in the page, so the smile is a thick thread.
    a = np.linspace(-0.52, 0.55, 15)
    line = np.array([face.surface.along(vec(np.sin(t) * 0.17, -0.076 + 0.036 * (t / 0.5) ** 2, np.cos(t) * 0.17)) for t in a])
    line = line + unit(line - c) * 0.002
    fig.add('Smile', tube(line, [[0, 0.0042], [0.08, 0.0062], [0.5, 0.0058], [0.92, 0.0062], [1, 0.0042]]), (6, 14), only('Head'), lambda s: wool.hues(rgb('#8f3a34'), s.p, 0.12), lambda s: 0.0007 * np.sin((s.along / 0.009 + s.u) * TURN), density=1.4, fine=0.0006, counts=[(6, 14), (4, 8), (3, 5)])
    lid = lambda s: wool.hues(rgb('#eebf98'), s.p, 0.06)
    for side, open_, tilt in ((1, 0.8, -0.12), (-1, 0.74, -0.14)):
        parts.add_eye(fig, face, side, az, el, r, None, lid, sink=0.0, open_=open_, tilt=tilt, low_open=-0.36, hood=0.14, felt=fur(1500, 0.01, 0.0006, 0.97), iris='#4a7088', lashes='#4a332a', size=0.92, hole=0.5)
    grey = lambda s: wool.hues(rgb('#a3968a'), s.p, 0.14)
    parts.brow(fig, face, 'BrowL', [(0.2, 0.55), (0.42, 0.62), (0.64, 0.5)], 0.0048, grey, 1, count=700, long=0.02)
    parts.brow(fig, face, 'BrowR', [(-0.2, 0.57), (-0.42, 0.65), (-0.64, 0.54)], 0.0048, grey, 2, count=700, long=0.02)
    hair(fig, face, c, y0)


def hair(fig, face, c, y0):
    """Thick yarn from a parting in the middle to a point behind each ear, and a braid of yarn that goes around the head like a crown."""
    base = rgb(HAIR)
    relief, tone = parts.yarn_hair(c, (0.8, -0.5, -0.42), 0.0135)
    line = lambda a: mix(0.84, -0.5, smooth(0.12, 1.3, np.abs(a)) ** 1.25)

    def cap(u, v):
        a = (np.asarray(u, float) - 0.5) * TURN * 0.9999
        t = np.asarray(v, float)
        low = np.where(np.abs(a) < 1.5, line(a), mix(-0.42, -0.72, smooth(1.5, 2.4, np.abs(a))))
        p = face.surface.on(a, mix(low, 1.5, t))
        # The edge turns in to the skin, and the hair is full over the ears.
        lift = 0.034 * np.clip(t / 0.09, 0, 1) ** 0.5 + 0.016 * np.exp(-((np.abs(a) - 1.35) / 0.5) ** 2) * smooth(0, 0.2, t) * smooth(0.8, 0.3, t)
        part = np.exp(-(p[..., 0] / 0.01) ** 2) * (p[..., 2] > -0.05)
        return p + unit(p - c) * (lift - 0.013 * part)[..., None]
    loose = fur(5000, 0.03, 0.0008, 0.95, None, 0.9, 0.2)
    fig.add('Hair', cap, (32, 11), only('Head'), tone(base), relief, dye=1.0, slot='fur', density=1.15, fine=0.0022, fibres=loose, counts=[(42, 13), (15, 5), (8, 3)])
    a = np.linspace(np.pi, 3 * np.pi, 41)
    m = placed((0, y0 + 0.185, -0.025), rotation(x=-0.16, z=0.05))
    ring = np.stack([np.sin(a) * 0.15, 0.014 * np.cos(a), np.cos(a) * 0.15], -1) @ m[:3, :3].T + m[:3, 3]
    parts.rope(fig, 'Braid', ring, 0.05, only('Head'), base, turns=5, up=(0, 1, 0), dye=1.0, slot='fur', worn='hat1', density=0.75, fibres=fur(1800, 0.03, 0.0008, 0.93, None, 0.8, 0.2), counts=[(9, 58), (4, 20), (3, 12)])
    # Two knitting needles hold the braid.
    for i, (p, q) in enumerate(((vec(-0.2, 1.36, -0.02), vec(0.17, 1.52, -0.13)), (vec(0.19, 1.35, -0.1), vec(-0.16, 1.54, -0.05)))):
        fig.add(f'Needle{i}', tube([p, mix(p, q, 0.5), q - (q - p) * 0.03, q, q + (q - p) * 0.03], [[0, 0.003], [0.05, 0.006], [0.9, 0.006], [0.95, 0.013], [1, 0.011]]), (5, 5), only('Head'), lambda s: mix(rgb('#c99a5a'), rgb(RED), (s.v > 0.93)[..., None]), density=0.4, levels=(0, 1), counts=[(5, 6), (3, 3), (3, 2)], worn='hat1')
    headscarf(fig, face, c, line)


def headscarf(fig, face, c, line):
    """The other choice for the head: a printed cloth, tied at the back."""
    def cloth(u, v):
        a = (np.asarray(u, float) - 0.5) * TURN * 0.9999
        t = np.asarray(v, float)
        front = mix(0.92, -0.32, smooth(0.15, 1.5, np.abs(a)) ** 1.3)
        low = np.where(np.abs(a) < 1.5, front, mix(-0.32, -0.95, smooth(1.5, 2.6, np.abs(a))))
        p = face.surface.on(a, mix(low, 1.5, t))
        fold = 0.007 * np.sin(np.abs(a) * 9 + t * 5) * smooth(0.9, 0.3, t) * smooth(0.5, 1.5, np.abs(a))
        return p + unit(p - c) * (0.026 + 0.032 * np.clip(t / 0.08, 0, 1) ** 0.5 + fold)[..., None]
    tone = rgb(KNIT)

    def flowers(s):
        x, y = s.u * 26, s.v * 9
        dx, dy = x % 1 - 0.5, (y + 0.5 * np.floor(x)) % 1 - 0.5
        d, a = np.hypot(dx, dy), np.arctan2(dy, dx)
        petal = d < 0.27 * (0.75 + 0.25 * np.cos(a * 5))
        c_ = np.where(petal[..., None], rgb(CREAM), wool.hues(tone, s.p, 0.08))
        c_ = np.where((d < 0.09)[..., None], rgb('#e3b23f'), c_)
        return np.where((s.v < 0.05)[..., None], rgb(CREAM), c_)
    cream = lambda s: 1 - np.clip(np.abs(flowers(s) - rgb(CREAM)).sum(-1) < 1e-6, 0, 1).astype(float)
    mine = dict(slot='hat', worn='hat2')
    fig.add('Cloth2', cloth, (26, 10), only('Head'), flowers, lambda s: wool.felt(s.p, 0.0014), dye=cream, density=0.8, counts=[(26, 10), (13, 5), (8, 3)], **mine)
    knot = face.on(np.pi, -0.75, 0.075)
    for i, (sx, long) in enumerate(((1, 0.15), (-1, 0.13))):
        end = tube([knot, knot + [0.04 * sx, -0.02, -0.02], knot + [0.085 * sx, -long * 0.6, -0.035], knot + [0.1 * sx, -long, -0.02]], [[0, 0.014], [0.3, 0.028], [0.8, 0.05], [1, 0.03]], flat=0.22)
        fig.add(f'ClothEnd{i}', end, (7, 5), only('Head'), lambda s: wool.hues(tone, s.p, 0.08), lambda s: wool.felt(s.p, 0.001), dye=1.0, density=0.5, levels=(0, 1), counts=[(7, 5), (4, 2), (3, 1)], **mine)
