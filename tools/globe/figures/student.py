"""A student: a flat cap in the colour of the corporation, a duffel coat with toggles, a hood, a very long scarf and a bag with books."""
import numpy as np
import parts
import wool
from parts import Wrap, along, fur, only
from shape import TURN, Creases, frame, lathe, mix, moved, noise, placed, rgb, rotation, scattered, smooth, tube, unit, vec
from students import boy_hair, cap

SKIN, HAIR, COAT, LINING, SCARF, CREAM, WOOD = '#f2c9a4', '#7a4a2c', '#b58a52', '#8a3540', '#27507c', '#f3e9d6', '#6a3f22'
CAP = '#a82c3c'


def make(fig):
    j = fig.joints
    trunk = parts.torso(fig, front=0.6, back=0.2)
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    creases = Creases([[0.1, 0.35, 0.6, 0.42, 0.06, 0.009], [0.45, 0.6, 1.0, 0.66, 0.06, 0.01], [0.2, 0.8, 0.7, 0.76, 0.05, 0.011]], wide=1.6)
    fig.add('Trousers', tube([hip + [0, 0.03, 0], knee, ankle + [0, 0.03, 0]], [[0, 0.105], [0.5, 0.095], [0.9, 0.092], [1, 0.088]], round_ends=False, warp=lambda p, a, v, r: p + unit(p - [hip[0] + 0.01, 0, 0] * np.array([1, 0, 1]) - p * [0, 1, 0]) * creases(a / TURN, v)[..., None]),
            (12, 6), parts.leg(fig), lambda s: wool.hues(rgb('#39435c'), s.p, 0.12), lambda s: 0.0016 * np.abs(np.sin(s.u * TURN * 26)) ** 0.6 + wool.felt(s.p, 0.001), both=True, density=0.6, counts=[(12, 6), (7, 3), (5, 1)])
    parts.add_boots(fig, 0.17, 0.29, 0.16, lambda s: wool.hues(rgb('#6a4030'), s.p, 0.13, size=0.03), lambda s: wool.felt(s.p, 0.0014), slouch=0.008, leg_wide=0.082, trim=CREAM, fibres=fur(6000, 0.018, 0.0008, 0.95))
    coat(fig, trunk)
    y0 = 1.21
    face = parts.doll_head(fig, y0, (0.19, 0.18, 0.18), SKIN, '#e0604e', nose=0.028, neck=0.1, hair=HAIR, arc=TURN * 0.999, high=1.05, brows=(0.42, 0.07, 0.07))
    for side in (1, -1):
        parts.add_ear(fig, 'Ear' + 'LR'[side < 0], frame(face.on(1.5 * side, -0.05, 0.0), unit(vec(0.55 * side, 0, 1)), unit(vec(0.5 * side, 1, 0))), 0.044, SKIN, '#d98a70')
    boy_hair(fig, face, vec(0, y0, 0), HAIR, dye=1.0, slot='fur')
    cap(fig, y0, CAP, ('#2f5f9a', '#1f1e26', CREAM), dye=1.0, slot='hat', worn='hat1')
    beanie(fig, y0)
    scarf(fig, trunk)
    bag(fig)
    parts.add_mug(fig, '#c98a2c', CREAM, 1.0)


def coat(fig, trunk):
    body = [[0.2, 0.32, 0.31, 0.0], [0.3, 0.3, 0.29, 0.0], [0.42, 0.277, 0.268, 0.0], [0.55, 0.255, 0.248, 0.0], [0.7, 0.238, 0.235, 0.0], [0.84, 0.218, 0.208, 0.0], [0.93, 0.182, 0.178, 0.0], [1.0, 0.145, 0.15, 0.0], [1.06, 0.13, 0.14, 0.0]]
    fig.body = Wrap(body)
    folds = Creases([[0.38, 0.55, 0.22, 0.75, 0.045, 0.011], [0.62, 0.55, 0.78, 0.75, 0.045, 0.011]] + scattered(15, 7, (0, 1, 0.3, 0.6), (-0.3, 0.3), (0.2, 0.36), (0.035, 0.05), (0.006, 0.011)), wide=2.6)

    def drop(p, a, v):
        k = smooth(0.55, 0.2, p[..., 1])
        q = p + unit(p * [1, 0, 1]) * (folds(a / TURN + 0.5, v) + 0.02 * k * np.sin(a * 5 + 0.7 * np.sin(a * 2) + 0.4))[..., None]
        q[..., 1] += (0.014 * np.sin(a + 2) + 0.01 * np.sin(a * 5)) * k
        return q
    rings = [[0.215, 0.3, 0.29], [0.19, 0.322, 0.312], [0.198, 0.336, 0.326], [0.24, 0.328, 0.318]] + [r for r in body if r[0] > 0.28]
    cloth = lambda s: wool.hues(rgb(COAT), s.p, 0.1)
    felt = lambda s: wool.felt(s.p, 0.002)
    fig.add('Coat', lathe(rings, drop), (44, 15), trunk, cloth, felt, dye=1.0, density=1.0, fibres=fur(16000, 0.02, 0.0009, 0.95, None, 1.0, 0.1), counts=[(48, 15), (22, 7), (12, 4)])

    def edge(x, t, lift):
        y = mix(0.2, 0.95, t)
        a = 0.09 + x * 0.17
        return drop(fig.body.at(a, y, lift + 0.012), a, 0 * a + mix(0.15, 1, t))
    piece = fig.add('Front', parts.slab(edge, 0.016, 0.16), (8, 12), trunk, cloth, felt, dye=1.0, density=0.95, open_cage=0.8, counts=[(8, 12), (5, 5), (4, 3)])
    t = np.linspace(0.02, 0.98, 60)
    line = edge(0 * t + 0.82, t, 0 * t + 0.017)
    piece.extra.append(parts.running(line, unit(line * [1, 0, 1]), 0.012, 0.01, 0.0021, CREAM))
    # Toggles of wood with loops of cord.
    for i, t in enumerate((0.24, 0.45, 0.66)):
        p, a0 = edge(np.array([0.3]), np.array([t]), np.array([0.02]))[0], 0.14
        out = fig.body.out(a0, p[1])
        toggle = tube([p + out * 0.012 + vec(-0.045, -0.006, 0), p + out * 0.018, p + out * 0.012 + vec(0.045, 0.006, 0)], [[0, 0.011], [0.5, 0.0165], [1, 0.011]])
        fig.add(f'Toggle{i}', toggle, (7, 6), trunk, lambda s: wool.hues(rgb(WOOD), s.p * [1, 6, 6], 0.25, 4, 0.03), density=0.9, levels=(0, 1), counts=[(7, 6), (5, 3), (3, 2)])
        for side in (1, -1):
            root = fig.body.at(a0 + 0.42 * side, p[1] + 0.004, 0.018)
            loop = [root + [0, 0.012, 0], mix(root, p, 0.6) + out * 0.014 + [0, 0.013, 0], p + out * 0.02 + vec(0.012 * side, 0.004, 0), mix(root, p, 0.6) + out * 0.014 - [0, 0.013, 0], root - [0, 0.012, 0]]
            parts.cord(fig, f'Loop{i}{"LR"[side < 0]}', loop, 0.0055, trunk, CREAM, low=(4, 10), counts=[(4, 10), (3, 4), (3, 3)], levels=(0, 1), density=0.7)
            patch = lambda x, t_, lift, side=side, y=p[1]: fig.body.at(a0 + side * (0.44 + 0.09 * x), y + 0.004 + (t_ - 0.5) * 0.05, lift + 0.008)
            fig.add(f'Patch{i}{"LR"[side < 0]}', parts.slab(patch, 0.006, 0.2), (6, 2), trunk, lambda s: wool.hues(rgb(WOOD) * 0.8, s.p, 0.1), density=0.7, open_cage=0.8, levels=(0,), counts=[(6, 2)] * 3)
    for side in (1, -1):
        def pocket(x, t, lift, side=side):
            y = mix(0.29, 0.42, t)
            a = side * 0.86 + x * 0.24
            return drop(fig.body.at(a, y - 0.008 * (1 - x * x) * t, lift + 0.012 + 0.014 * smooth(0.2, 1, t) * (1 - x * x)), a, 0 * a + 0.25)
        piece = fig.add('Pocket' + 'LR'[side < 0], parts.slab(pocket, 0.011, 0.1), (12, 5), trunk, lambda s: wool.hues(rgb(COAT) * 0.92, s.p, 0.1), felt, dye=1.0, density=0.9, open_cage=0.8, levels=(0, 1), counts=[(12, 5), (6, 2), (5, 1)])
        x = np.linspace(-0.9, 0.9, 30)
        ring = np.concatenate([pocket(0 * x - 0.86, (x[::-1] + 1) / 2, 0.006), pocket(x, 0 * x + 0.1, 0.006), pocket(0 * x + 0.86, (x + 1) / 2, 0.006)])
        piece.extra.append(parts.running(ring, unit(ring * [1, 0, 1]), 0.011, 0.009, 0.002, CREAM))

    # The hood lies on the back like a bowl, with the red lining to see.
    def hood(x, t, lift):
        a = np.pi + x * 1.75
        out = 0.05 + 0.12 * np.sin(t * 2.2) * np.cos((a - np.pi) * 0.5) ** 2
        y = mix(0.86, 1.045, t ** 0.8) - 0.13 * (1 - np.abs(x) ** 2) * (1 - t) - 0.03 * np.sin(x * 5)
        base = fig.body.at(a, 0.93 + 0.05 * t, out + lift)
        return np.stack([base[..., 0], y, base[..., 2]], -1)
    fig.add('Hood', parts.slab(hood, 0.024, 0.1), (24, 8), only('Spine2'), lambda s: wool.hues(np.where((s.u < 0.75)[..., None], rgb(COAT), rgb(LINING)), s.p, 0.1), felt, dye=lambda s: (s.u < 0.75).astype(float), density=0.8, open_cage=0.8, fibres=fur(5000, 0.02, 0.0009, 0.95, None, 1.0, 0.1), counts=[(24, 8), (12, 4), (8, 2)])

    j = fig.joints
    b, c = j['LForearm'], j['LHand']
    base = parts.sleeve(fig, 0.12, 0.086, elbow=1.0, wrist=0.98, bunch=0.01, end=-0.02, creases=[[0.55, 0.42, 0.95, 0.5, 0.05, 0.012], [0.1, 0.3, 0.45, 0.4, 0.055, 0.011], [0.7, 0.2, 1.05, 0.28, 0.055, 0.011]])
    fig.add('Sleeve', base, (15, 13), parts.arm(fig), cloth, felt, dye=1.0, both=True, fibres=fur(8000, 0.02, 0.0009, 0.95, None, 1.0, 0.1), counts=[(15, 13), (8, 6), (6, 3)])
    way = unit(c - b)
    cuff = moved(lathe([[-0.055, 0.076], [-0.057, 0.088], [-0.04, 0.094], [-0.012, 0.092], [0.0, 0.084], [-0.004, 0.066]]), along(c - way * 0.012, way))
    fig.add('Cuff', cuff, (13, 5), only('LForearm'), lambda s: wool.hues(rgb(COAT) * 0.86, s.p, 0.1), felt, dye=1.0, both=True, density=0.85, counts=[(13, 5), (7, 3), (5, 2)])
    stripes = lambda s: np.where((np.floor(s.stitches(22)[1] / 3) % 3 == 0)[..., None], rgb(CREAM), rgb(SCARF))
    parts.add_mittens(fig, 0.94, wool.yarn(stripes, 0.06, 0.5), lambda s: wool.knit(*s.stitches(22), 0.006), low=(13, 8), thumb_colour=wool.yarn(rgb(SCARF)), density=1.1, flat=0.72)


def scarf(fig, trunk):
    body = fig.body
    band = lambda f: lambda s: np.where((f(s) % 1 < 0.35)[..., None], rgb(CREAM), rgb(SCARF))
    dye = lambda f: lambda s: (f(s) % 1 >= 0.35).astype(float)
    knit = lambda s: wool.rib(s.v * s.long / 0.021, s.u * s.around / 0.017, 2, 1, 0.009)
    ring, stripes = lambda s: s.v * 9, lambda s: s.v * 7 + 0.2
    mine = dict(slot='cloth')
    parts.scarf_ring(fig, 'Scarf', 0.166, 0.175, 0.955, 0.052, wool.yarn(band(ring)), knit, dye(ring), low=(10, 24), **mine)
    face = lambda s: wool.rib(s.u * s.around / 0.02, s.along / 0.017, 2, 1, 0.009)
    ys = [0.97, 0.89, 0.77, 0.63, 0.49, 0.37]
    path = [body.at(-0.42 + 0.02 * i, y, 0.05 + 0.012 * np.sin(i * 1.3) - (0.02 if i == 0 else 0) + 0.012 * (i > 2)) for i, y in enumerate(ys)]
    parts.scarf_end(fig, 'EndFront', path, [body.out(-0.42, y) for y in ys], 0.068, 0.022, trunk, wool.yarn(band(stripes)), face, dye(stripes), low=(12, 11), **mine)


def bag(fig):
    """An old bag of leather for books. Its strap goes over the right shoulder."""
    body = fig.body
    bones = lambda p: {'Spine1': 0.5 + 0 * p[:, 0], 'Spine': 0.5 + 0 * p[:, 0]}
    leather = lambda s: wool.hues(rgb('#8a5230'), s.p, 0.22, 6, 0.04)
    m = placed(body.at(2.0, 0.47, 0.085), rotation(y=2.0, z=0.06))
    box = lathe([[-0.12, 0.0, 0.0], [-0.12, 0.13, 0.045], [-0.1, 0.145, 0.055], [0.06, 0.145, 0.055], [0.085, 0.135, 0.05], [0.09, 0.0, 0.0]], squash=5)
    fig.add('Bag', moved(box, m), (20, 7), bones, leather, lambda s: 0.0012 * noise(s.p, 0.006), density=0.8, counts=[(20, 7), (10, 4), (6, 2)])

    def flap(x, t, lift):
        k = 1 - t
        z = np.where(k < 0.25, mix(-0.03, 0.06, np.clip(k / 0.25, 0, 1)), 0.062)
        y = np.where(k < 0.25, 0.092 + 0.012 * np.sin(np.clip(k / 0.25, 0, 1) * np.pi), 0.092 - (k - 0.25) * 0.19)
        return np.stack([x * 0.15 * (1 - 0.14 * np.abs(x) ** 4 * smooth(0.6, 1, k)), y - lift * (k < 0.25) * -1, z + lift * (k >= 0.25)], -1)
    piece = fig.add('Flap', moved(parts.slab(flap, 0.01, 0.06), m), (14, 7), bones, lambda s: leather(s) * 1.12, lambda s: 0.0012 * noise(s.p, 0.006), density=0.9, open_cage=0.8, counts=[(14, 7), (7, 3), (5, 2)])
    x = np.linspace(-0.9, 0.9, 40)
    line = flap(x, 0 * x + 0.05, 0 * x + 0.011) @ m[:3, :3].T + m[:3, 3]
    piece.extra.append(parts.running(line, np.broadcast_to(m[:3, 2], line.shape), 0.011, 0.009, 0.0021, CREAM))
    # Two books and a roll of paper look out.
    for i, (dx, colour, high) in enumerate(((-0.06, '#2f6a5a', 0.075), (0.03, '#a8353a', 0.055))):
        book = lathe([[0.0, 0.055, 0.02], [high, 0.055, 0.02], [high + 0.002, 0.05, 0.016], [high + 0.002, 0, 0]], squash=9)
        fig.add(f'Book{i}', moved(book, m @ placed((dx, 0.085, -0.012), rotation(z=0.12 - 0.2 * i))), (8, 3), bones, lambda s, c=colour: np.where((s.v > 0.75)[..., None], rgb(CREAM), wool.hues(rgb(c), s.p, 0.08)), density=0.8, levels=(0, 1), counts=[(8, 3), (6, 2), (4, 1)])
    strap = [m[:3, 3] + m[:3, :3] @ vec(-0.13, 0.05, 0), body.at(1.05, 0.62, 0.03), body.at(0.4, 0.76, 0.045), body.at(-0.25, 0.88, 0.045), vec(-0.15, 0.985, 0.08), vec(-0.17, 1.0, -0.03), body.at(-2.4, 0.86, 0.045), body.at(3.0, 0.66, 0.04), m[:3, 3] + m[:3, :3] @ vec(0.13, 0.05, 0)]
    fig.add('Strap', tube(strap, 0.021, flat=0.28, up=(0.3, 0, 1), round_ends=False), (6, 24), parts.torso(fig), leather, lambda s: 0.0006 * noise(s.p, 0.008), density=0.7, counts=[(6, 24), (4, 12), (3, 7)])


def beanie(fig, y0):
    """The other choice, most of all for children."""
    mine = dict(slot='hat', worn='hat2')
    m = placed((0.0, y0 + 0.085, -0.02), rotation(x=-0.2, z=0.05))
    star = ['......#.....', '...#..#..#..', '....#.#.#...', '.....###....', '..#######...', '.....###....', '....#.#.#...', '...#..#..#..', '......#.....']
    light = lambda s: wool.chart(star, s.stitches(60)[0], s.stitches(60)[1] - 2) & (s.stitches(60)[1] > 2) & (s.stitches(60)[1] < 11)
    crown = lathe([[0.03, 0.2, 0.196], [0.07, 0.207, 0.202], [0.13, 0.198, 0.192], [0.185, 0.155, 0.15], [0.22, 0.09, 0.09], [0.23, 0.0, 0.0]], lambda p, a, v: p + vec(0.015, -0.01, -0.035) * smooth(0.4, 1, v)[..., None])
    fig.add('Beanie', moved(crown, m), (24, 9), only('Head'), wool.yarn(lambda s: np.where(light(s)[..., None], rgb(CREAM), rgb(CAP))), lambda s: wool.knit(*s.stitches(60), 0.009), dye=lambda s: 1 - light(s).astype(float), density=0.8, counts=[(24, 9), (12, 5), (8, 3)], **mine)
    brim = lathe([[0.02, 0.18, 0.176], [-0.014, 0.202, 0.198], [-0.004, 0.222, 0.217], [0.03, 0.228, 0.222], [0.064, 0.222, 0.216], [0.072, 0.204, 0.199]])
    fig.add('BeanieBrim', moved(brim, m), (24, 6), only('Head'), wool.yarn(rgb(CREAM)), lambda s: wool.rib(*s.stitches(63), 2, 1, 0.01), density=0.8, counts=[(24, 6), (12, 3), (8, 2)], **mine)
    parts.pompon(fig, 'BeaniePompon', (m @ vec(0.015, 0.265, -0.035, 1))[:3], 0.066, only('Head'), CREAM, slot='hat', worn='hat2')
