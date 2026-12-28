"""The mice of the concert on a windowsill: one mouse in a knitted waistcoat, four hats, four instruments and a shelf.
The instruments, the hats and the shelf have bones of their own, so each mouse shows only what it needs, see src/globe/path/toys/Mice.js. The shelf has half its size here.
Its bones are in src/globe/path/scenes/bones.js."""
import numpy as np
import parts
import wool
from kit import GLOSS, GLOW, METAL
from parts import HALF, Wrap, fur, only
from shape import TURN, ball, bar, egg, join, lathe, layers, mix, moved, noise, placed, rgb, rotation, smooth, spline, tube, unit, vec

FUR, PALE, PINK, RED, GOLD, CREAM = '#a39a94', '#efe6dc', '#eb9f98', '#b3262f', '#e8b23c', '#f5ead6'
VEST, FELT = '#c9c2b6', '#cfc7ba'
Y0 = 0.68


def make(fig):
    fig.most = 15500
    j = fig.joints
    way = unit(j['LHand'] - j['LForearm'])
    j['LFinger2'], j['LFinger01'], j['LToe0'] = j['LHand'] + way * 0.08, j['LHand'] + vec(-0.01, 0.05, 0), j['LFoot'] + vec(0.03, 0, 0.12)
    body(fig)
    arms(fig)
    head(fig)
    hats(fig)
    violin(fig)
    bass(fig)
    trumpet(fig)
    drum(fig)
    shelf(fig)


fluff = lambda s: wool.hues(rgb(FUR), s.p, 0.12)
skin = lambda s: wool.hues(rgb(PINK), s.p, 0.08)
down = lambda p: np.broadcast_to(vec(0, -1, 0.1), p.shape)


def body(fig):
    j = fig.joints
    rows = [[0.03, 0.0, 0.0, 0.0], [0.03, 0.11, 0.11, 0.01], [0.08, 0.18, 0.175, 0.01], [0.17, 0.212, 0.208, 0.012], [0.28, 0.192, 0.192, 0.014], [0.4, 0.145, 0.145, 0.01], [0.49, 0.112, 0.112, 0.0], [0.55, 0.09, 0.09, 0.0]]
    fig.body = Wrap(rows[1:])

    def tone(s):
        a = np.arctan2(s.p[..., 0], s.p[..., 2])
        light = smooth(0.8, 0.6, np.abs(a) + 0.07 * layers(s.p, 0.03, 5))
        return wool.hues(mix(rgb(FUR), rgb(PALE), light[..., None]), s.p, 0.1)
    fig.add('Body', lathe(rows), (24, 11), only('Body'), tone, lambda s: wool.felt(s.p, 0.003), dye='dark', slot='fur', fibres=fur(16000, 0.03, 0.001, 0.86, down, 0.4, 0.2), density=0.8, counts=[(24, 11), (13, 7), (8, 4)])

    # A waistcoat that is open below, with two buttons.
    def gap(a, y):
        return 0.1 + 0.5 * smooth(0.27, 0.16, y) + 0.36 * smooth(0.37, 0.46, y)

    def cloth(x, t, lift):
        y = mix(0.165, 0.475, t)
        g = gap(0, y)
        a = x * (np.pi - g) + np.pi
        return fig.body.at(a, y, 0.014 + lift + 0.004 * np.sin(a * 5 + y * 20))
    edge = lambda s: np.maximum(smooth(0.06, 0.04, np.minimum(s.v, 1 - s.v)), smooth(0.95, 0.965, np.abs(1 - 2 * s.u / 0.74)) * (s.u < 0.74))
    knit = lambda s: mix(wool.knit(s.u / 0.74 * 58, s.along / 0.0125, 0.006), wool.rib(s.u / 0.74 * 58, s.along / 0.0125, 1, 1, 0.006), edge(s))
    colour = wool.yarn(lambda s: np.where((np.abs(((s.v * 7) % 1) - 0.5) < 0.13)[..., None] & (edge(s) < 0.5)[..., None], rgb('#e6dfd0'), rgb(VEST)), 0.06)
    dyed = lambda s: np.where((np.abs(((s.v * 7) % 1) - 0.5) < 0.13) & (edge(s) < 0.5), 0.0, 1.0)
    fig.add('Vest', parts.slab(cloth, 0.017, 0.04), (30, 8), only('Body'), colour, knit, dye=dyed, slot='coat', open_cage=0.8, density=1.05, counts=[(30, 8), (16, 5), (9, 3)])
    for i, y in enumerate((0.3, 0.36)):
        p, out = fig.body.at(0.115, y, 0.028), unit(fig.body.at(0.115, y) * [1, 0, 1])
        parts.add_button(fig, f'Button{i}', parts.along(p, vec(0, 1, 0), out), 0.0165, only('Body'), GOLD)

    foot = tube([j['LFoot'] + vec(0.0, -0.034, -0.05), j['LFoot'] + vec(0.01, -0.034, 0.06), j['LFoot'] + vec(0.03, -0.036, 0.19)], [[0, 0.035], [0.5, 0.045], [0.85, 0.047], [1, 0.03]], flat=0.7, up=(0, 1, 0))
    toes = lambda s: wool.felt(s.p, 0.0014) - 0.007 * smooth(0.8, 0.88, s.v) * np.exp(-(((s.u * 9) % 1 - 0.5) / 0.14) ** 2)
    fig.add('Foot', foot, (11, 8), only('LFoot'), skin, toes, both=True, density=0.7, counts=[(11, 8), (6, 4), (4, 2)])
    fig.add('Thigh', ball(j['LFoot'] + vec(0.055, 0.075, 0.02), (0.075, 0.1, 0.115)), (12, 8), only('Body'), fluff, lambda s: wool.felt(s.p, 0.0024), dye=1.0, slot='fur', both=True, fibres=fur(5000, 0.026, 0.001, 0.86, down, 0.4, 0.2), density=0.6, counts=[(12, 8), (7, 5), (4, 3)])

    # A thin tail that goes along the ground and turns up at its end.
    path = [[0, 0.1, -0.15], [0, 0.07, -0.26], [0.02, 0.05, -0.4], [0.06, 0.09, -0.53], [0.08, 0.2, -0.6], [0.05, 0.32, -0.58], [0.02, 0.4, -0.52]]
    line = tube(path, 1e-5, round_ends=False)
    t = np.linspace(0, 1, 60)
    spine = line(0 * t, t)
    marks = [t[np.argmin(np.linalg.norm(spine - j[f'Tail{k}'], axis=1))] for k in range(3)]

    def shares(p):
        k = t[np.argmin(np.linalg.norm(p[..., None, :] - spine, axis=-1), -1)]
        one, two = (smooth(m - 0.1, m + 0.1, k) for m in marks[1:])
        return {'Tail0': 1 - one, 'Tail1': one * (1 - two), 'Tail2': one * two}
    fig.add('Tail', tube(path, [[0, 0.027], [0.3, 0.02], [1, 0.007]]), (8, 22), shares, skin, lambda s: 0.0018 * np.abs(np.sin(s.along * 190)), density=0.6, counts=[(8, 22), (5, 11), (3, 6)])


def arms(fig):
    j = fig.joints
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']

    def shares(p):
        t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        fore = smooth(-0.03, 0.03, (p - b) @ unit(unit(c - b) + unit(b - a)))
        own = np.maximum(smooth(0.0, 0.35, t), fore)
        return {'Body': 1 - own, 'LUpperArm': own * (1 - fore), 'LForearm': own * fore}
    limb = tube([a + vec(-0.03, 0.03, -0.03), mix(a, b, 0.4), b, mix(b, c, 0.55), c], [[0, 0.045], [0.3, 0.05], [0.6, 0.041], [1, 0.03]], round_ends=False)
    fig.add('Arm', limb, (10, 11), shares, fluff, lambda s: wool.felt(s.p, 0.0022), dye=1.0, slot='fur', both=True, fibres=fur(5000, 0.024, 0.001, 0.88, down, 0.35, 0.18), density=0.75, counts=[(10, 11), (6, 6), (4, 3)])
    m = parts.hand_frame(fig)
    fig.add('Palm', moved(ball((0, 0.03, 0), (0.033, 0.041, 0.025)), m), (9, 6), only('LHand'), skin, both=True, density=0.7, counts=[(9, 6), (5, 3), (4, 2)])
    for i, x in enumerate((0.021, 0.0, -0.021)):
        finger = tube([[x, 0.05, 0], [x * 1.3, 0.078, -0.004], [x * 1.4, 0.098, -0.02]], [[0, 0.013], [0.7, 0.0125], [1, 0.007]])
        fig.add(f'Finger{i}', moved(finger, m), (6, 4), only('LHand'), skin, levels=(0, 1), counts=[(6, 4), (4, 2), (3, 2)], both=True, density=0.6)


def head(fig):
    y0 = Y0
    c = vec(0, y0, 0.01)
    solid = join(egg((0, y0 + 0.02, -0.005), (0.158, 0.146, 0.155)), egg((0, y0 - 0.05, 0.02), (0.168, 0.098, 0.14)), 0.05)
    solid = join(solid, bar((0, y0 - 0.06, 0.0), (0, 0.5, 0.0), 0.09, 0.085), 0.05)
    # A long nose that goes up a little.
    solid = join(solid, bar((0, y0 - 0.035, 0.1), (0.0, y0 - 0.012, 0.248), 0.086, 0.026), 0.05)
    for s in (1, -1):
        solid = join(solid, egg((0.098 * s, y0 - 0.06, 0.08), (0.07, 0.058, 0.07)), 0.035)
        solid = join(solid, egg((0.024 * s, y0 - 0.04, 0.215), (0.03, 0.026, 0.032)), 0.018)

    def tone(s, a, e):
        n = layers(s.p, 0.03, 4)
        x, y, z = np.abs(s.p[..., 0]), s.p[..., 1] - y0, s.p[..., 2]
        light = smooth(0.012, -0.012, y + 0.03 - 0.12 * np.clip(x - 0.05, 0, 0.1) + 0.012 * n) * smooth(0.02, 0.06, z)
        blush = np.exp(-((x - 0.115) / 0.034) ** 2 - ((y + 0.05) / 0.028) ** 2) * (z > 0)
        return mix(mix(rgb(FUR), rgb(PALE), light[..., None]), rgb('#f39a90'), (0.6 * blush)[..., None])
    mouth = [(0, y0 - 0.066, 0.23), (0.018, y0 - 0.08, 0.21), (0.042, y0 - 0.082, 0.175), (0.066, y0 - 0.066, 0.145)]
    eyes = dict(az=0.6, el=0.23, r=0.041, open_=1.12, tilt=-0.02, low=-0.75, sink=0.0, lazy=-0.05, look=(0.0, 0.05), hole=0.62)
    face = parts.animal_head(fig, solid, c, mouth, eyes, tone, '#857b76', iris='#4a2416', groove=(0.0055, 0.013), counts=((34, 21), (17, 11), (10, 6)), fuzz=(38000, 0.02), dye='dark', slot='fur')
    for piece in fig.pieces:
        if piece.name in ('LidL', 'LidR'):
            piece.bones = only(piece.name[-1] + 'Lid')
        if 'Lid' in piece.name:
            piece.dye, piece.slot, piece.is_dyed = 1.0, 'fur', True
            piece.tag = 8 * 2
    fig.add('Nose', ball((0.0, y0 + 0.0, 0.28), (0.024, 0.02, 0.018)), (10, 6), only('Head'), '#d8606a', flags=GLOSS, counts=[(10, 6), (6, 4), (4, 2)])
    for s in (1, -1):
        p = vec(0.0105 * s, y0 - 0.072, 0.216)
        fig.add('Tooth' + 'LR'[s < 0], tube([p + [0, 0.01, -0.006], p - [0, 0.014, 0], p - [0, 0.03, 0.002]], [[0, 0.0105], [0.8, 0.0105], [1, 0.008]], flat=0.5), (6, 3), only('Head'), lambda s: wool.hues(rgb('#fffaf0'), s.p, 0.03), flags=GLOSS, density=0.8, levels=(0, 1), counts=[(6, 3), (4, 2), (3, 1)])
        ear(fig, face, s)
        for dx, dy, dz in ((0.14, 0.045, 0.0), (0.155, 0.005, 0.0), (0.135, -0.035, 0.0)):
            root = face.surface.along(vec(0.045 * s, -0.03, 0.2))
            t = np.linspace(0, 1, 6)[:, None]
            fig.lock(root + vec(dx * s, dy, dz) * t + vec(0, -0.02, 0) * t ** 2, np.broadcast_to(vec(0, 0.3, 1), (6, 3)), 0.0045, rgb('#5a504c'), only('Head'), levels=(0,))


def ear(fig, face, side):
    """A round ear that is almost as large as the head."""
    name, r = 'LR'[side < 0], 0.118
    root = face.on(1.12 * side, 0.72, -0.02)
    lean, out = unit(vec(0.62 * side, 1, -0.1)), unit(vec(0.32 * side, 0, 1))
    across = unit(np.cross(lean, out))
    out = np.cross(across, lean)

    def at(x, t, lift):
        w = r * np.sqrt(np.clip(1 - (2 * t - 1) ** 2, 0, 1)) + 0.003
        far = np.clip((x * w / r) ** 2 + (2 * t - 1) ** 2, 0, 1)
        return root + lean * (t * 2 * r)[..., None] + across * (x * w)[..., None] + out * (0.034 * far + lift - 0.02)[..., None]
    inner = lambda s: (s.u < 0.74) & ((np.abs(1 - 2 * s.u / 0.74) * np.sqrt(np.clip(1 - (2 * s.v - 1) ** 2, 0, 1))) ** 2 + (2 * s.v - 1) ** 2 < 0.66)
    fig.add('Ear' + name, parts.slab(at, 0.018, 0.12), (15, 9), only(name + 'Ear'), lambda s: np.where(inner(s)[..., None], wool.hues(rgb('#f2aba2'), s.p, 0.08), wool.hues(rgb(FUR), s.p, 0.13)), lambda s: wool.felt(s.p, 0.0014), dye=lambda s: np.where(inner(s), 0.0, 1.0), slot='fur', fibres=fur(2600, 0.018, 0.0009, 0.9, lambda p: np.broadcast_to(lean, p.shape)), density=0.75, open_cage=0.8, counts=[(15, 9), (9, 5), (6, 3)])


def hats(fig):
    """Each one has its own bone, which is at the top of the head when a mouse wears it. In the file they stand apart, or they would have shadows of each other."""
    felt = lambda s: wool.hues(rgb(FELT), s.p, 0.07)
    mine = dict(dye=1.0, slot='hat')
    lean = placed(fig.joints['Beret'] + vec(-0.03, 0.015, 0.01), rotation(x=-0.12, z=0.2))
    fig.add('Beret', moved(lathe([[-0.012, 0.075], [0.0, 0.098], [0.014, 0.128], [0.034, 0.138], [0.056, 0.116], [0.07, 0.06], [0.073, 0.0]], lambda p, a, v: p + np.stack([0.03 * v, 0 * v, -0.02 * v], -1)), lean), (16, 7), only('Beret'), felt, lambda s: wool.felt(s.p, 0.0024), density=0.75, counts=[(16, 7), (9, 5), (6, 3)], **mine)
    fig.add('Stalk', moved(tube([[0.03, 0.068, -0.02], [0.033, 0.1, -0.02], [0.045, 0.115, -0.02]], 0.0085), lean), (5, 4), only('Beret'), felt, density=0.6, levels=(0, 1), counts=[(5, 4), (4, 2), (3, 1)], **mine)

    lean = placed(fig.joints['Bowler'] + vec(0, 0.015, 0), rotation(x=-0.08, z=-0.1))
    fig.add('Bowler', moved(lathe([[0.004, 0.0], [0.004, 0.092], [-0.006, 0.142], [0.004, 0.15], [0.016, 0.143], [0.012, 0.1], [0.05, 0.097], [0.094, 0.086], [0.12, 0.052], [0.127, 0.0]]), lean), (18, 11), only('Bowler'), felt, lambda s: wool.felt(s.p, 0.0014), density=0.7, counts=[(18, 11), (10, 7), (7, 5)], **mine)
    fig.add('Band', moved(lathe([[0.012, 0.097], [0.015, 0.105], [0.042, 0.104], [0.045, 0.095]]), lean), (18, 3), only('Bowler'), lambda s: wool.hues(rgb('#3a2a2a'), s.p, 0.06), density=0.6, counts=[(18, 3), (10, 2), (7, 1)])

    lean = placed(fig.joints['Bobble'] + vec(0, 0.003, -0.005), rotation(x=-0.16, z=0.08))
    fold = lambda s: smooth(0.32, 0.29, s.v)
    fig.add('Bobble', moved(lathe([[-0.03, 0.09], [-0.03, 0.118], [0.0, 0.127], [0.03, 0.12], [0.036, 0.104], [0.08, 0.098], [0.125, 0.07], [0.15, 0.03], [0.155, 0.0]], lambda p, a, v: p + np.stack([0 * v, 0 * v, -0.03 * v ** 2], -1)), lean), (18, 9), only('Bobble'), wool.yarn(lambda s: np.where(((s.v * 8 % 1 < 0.4) & (fold(s) < 0.5))[..., None], rgb('#e6dfd0'), rgb(FELT)), 0.07), lambda s: wool.rib(s.u * 44, s.along / 0.013, 2, 1, 0.007), density=0.85, counts=[(18, 9), (10, 6), (6, 4)], dye=lambda s: np.where((s.v * 8 % 1 < 0.4) & (fold(s) < 0.5), 0.0, 1.0), slot='hat')
    parts.pompon(fig, 'Pompon', (lean @ vec(0, 0.17, -0.035, 1))[:3], 0.045, only('Bobble'), '#fff4e2')

    # A ribbon with two loops.
    at = fig.joints['Ribbon']
    for s in (1, -1):
        loop = tube([at, at + vec(0.05 * s, 0.04, 0.0), at + vec(0.115 * s, 0.05, 0.0), at + vec(0.12 * s, 0.0, 0.004), at + vec(0.06 * s, -0.012, 0.004), at], [[0, 0.018], [0.4, 0.033], [0.6, 0.033], [1, 0.018]], flat=0.28, up=(0, 0.3, 1))
        fig.add('Loop' + 'LR'[s < 0], loop, (7, 12), only('Ribbon'), felt, lambda s: 0.0016 * np.abs(np.sin(s.v * 60)), density=0.6, counts=[(7, 12), (5, 7), (3, 5)], **mine)
    fig.add('Knot', ball(at + vec(0, 0.004, 0.008), (0.026, 0.024, 0.02)), (8, 5), only('Ribbon'), felt, density=0.6, counts=[(8, 5), (5, 3), (4, 2)], **mine)


# The instruments. Each one is built around the origin of its bone and then moved to its place in the file.

def outline(rows):
    """Half widths [along, width] of a body that is the same on both sides, as a function of the turn around `middle`."""
    rows = np.array(rows, float)
    t = np.linspace(0, 1, 400)
    half = spline(rows, t)
    ring = np.concatenate([half * [1, 1], (half * [1, -1])[::-1]])
    middle = (rows[0, 0] + rows[-1, 0]) / 2
    turn = np.unwrap(np.arctan2(ring[:, 1], ring[:, 0] - middle))
    far = np.hypot(ring[:, 1], ring[:, 0] - middle)
    order = np.argsort(turn)
    turn, far = turn[order], far[order]
    return middle, lambda a: np.interp(a, np.r_[turn - TURN, turn, turn + TURN], np.r_[far, far, far])


def fiddle(fig, name, at, rows, deep, neck, wood, strings=(0, 1), low=((30, 10), (18, 6), (12, 4))):
    """A violin or a double bass. y goes along the neck from the lower end, and z is ahead of the strings. `neck` is the height of the nut and of the scroll."""
    middle, far = outline(rows)
    bone = only(name)
    end, nut, scroll = rows[-1][0], *neck
    wide = max(w for _, w in rows)
    at = np.asarray(at, float)

    def shell(u, v):
        a, e = np.asarray(u, float) * TURN, np.asarray(v, float) * np.pi
        k = np.abs(np.sin(e)) ** 0.5
        r = far(a) * k
        arch = 0.16 * deep * (1 - k ** 2)
        z = np.sign(-np.cos(e)) * (deep / 2 * np.abs(np.cos(e)) ** 0.35 + arch)
        return np.stack([r * np.sin(a), middle + r * np.cos(a), z], -1) + at

    def varnish(s):
        p = s.p - at
        a = np.arctan2(p[..., 0], p[..., 1] - middle)
        rim = np.hypot(p[..., 0], p[..., 1] - middle) / far(a)
        line = np.exp(-((rim - 0.9) / 0.02) ** 2)
        grain = 0.12 * np.sin(p[..., 0] / wide * 40 + 2 * noise(p, wide * 0.6, 2))
        # The two holes are an S on each side of the strings.
        t = (p[..., 1] - middle) / (0.32 * (end - rows[0][0]))
        hole = np.exp(-((np.abs(p[..., 0]) - wide * (0.42 + 0.13 * np.sin(t * 3))) / (wide * 0.045)) ** 2) * (np.abs(t) < 0.62) * (p[..., 2] > 0)
        col = rgb(wood) * (1 + grain)[..., None] * mix(1.12, 0.6, smooth(0.6, 1.0, rim))[..., None]
        return mix(col, rgb('#2a120a'), np.clip(0.75 * line + hole, 0, 1)[..., None])
    fig.add(name + 'Body', shell, low[0], bone, varnish, flags=GLOSS, density=0.9, fine=0.0018, counts=list(low), inside=False)
    dark = lambda s: wool.hues(rgb('#33201a'), s.p, 0.06)
    top, r = deep / 2 * 1.12, wide * 0.1
    board = tube([at + vec(0, middle * 1.05, top + r * 1.1), at + vec(0, end, top + r * 0.8), at + vec(0, nut, deep * 0.32)], [[0, r * 1.5], [1, r * 1.0]], flat=0.35, up=(0, 0, 1))
    fig.add(name + 'Board', board, (7, 4), bone, dark, flags=GLOSS, density=0.6, counts=[(7, 4), (5, 2), (4, 1)])
    grip = tube([at + vec(0, end - wide * 0.1, 0), at + vec(0, mix(end, nut, 0.5), 0.004), at + vec(0, nut, 0.0)], [[0, r * 1.5], [0.3, r * 1.0], [1, r * 0.95]])
    brown = lambda s: wool.hues(rgb(wood) * 0.8, s.p, 0.08)
    fig.add(name + 'Neck', grip, (7, 4), bone, brown, flags=GLOSS, density=0.6, counts=[(7, 4), (5, 2), (4, 1)])
    big = scroll - nut
    curl = [vec(0, nut - big * 0.05, 0), vec(0, nut + big * 0.45, -big * 0.05), vec(0, scroll, big * 0.06), vec(0, scroll - big * 0.12, big * 0.36), vec(0, scroll - big * 0.42, big * 0.25), vec(0, scroll - big * 0.32, big * 0.08)]
    fig.add(name + 'Scroll', tube([at + p for p in curl], [[0, r * 1.1], [0.5, r * 1.0], [1, r * 0.7]]), (7, 12), bone, brown, flags=GLOSS, density=0.6, counts=[(7, 12), (5, 7), (4, 4)])
    for i, (s, k) in enumerate(((1, 0.2), (1, 0.5), (-1, 0.3), (-1, 0.6))):
        p = at + vec(0, nut + big * k, -big * 0.03)
        fig.add(f'{name}Peg{i}', tube([p, p + vec(s * r * 2.1, 0, 0), p + vec(s * r * 3.0, 0, 0)], [[0, r * 0.3], [0.65, r * 0.3], [0.72, r * 0.62], [1, r * 0.5]]), (5, 4), bone, dark, flags=GLOSS, density=0.5, levels=(0,), counts=[(5, 4), (4, 2), (3, 1)])
    bridge = middle - wide * 0.05
    fig.add(name + 'Bridge', tube([at + vec(-r * 1.9, bridge, top - 0.004), at + vec(0, bridge, top + r * 1.5), at + vec(r * 1.9, bridge, top - 0.004)], r * 0.42, up=(0, 1, 0)), (5, 6), bone, '#e8c48a', density=0.6, levels=(0, 1), counts=[(5, 6), (4, 4), (3, 2)])
    tail = rows[0][0] + wide * 0.22
    fig.add(name + 'Tail', tube([at + vec(0, tail - wide * 0.15, top * 0.9), at + vec(0, tail + (bridge - tail) * 0.55, top + r * 0.9)], [[0, r * 0.8], [1, r * 1.5]], flat=0.4, up=(0, 0, 1)), (6, 3), bone, dark, flags=GLOSS, density=0.6, levels=(0, 1), counts=[(6, 3), (4, 2), (3, 1)])
    for i, x in enumerate((-1, -0.33, 0.33, 1)):
        way = [at + vec(x * r, tail + (bridge - tail) * 0.5, top + r * 1.1), at + vec(x * r * 1.1, bridge, top + r * 1.75), at + vec(x * r * 0.6, nut, deep * 0.32 + r * 0.5)]
        t = np.linspace(0, 1, 13)
        points = np.stack([np.interp(t, [0, 0.25, 1], [p[k] for p in way]) for k in range(3)], -1)
        fig.add(f'{name}String{i}', tube(points, max(0.0016, r * 0.075), round_ends=False), (3, 4), bone, '#f0dcb0', density=0.35, fine=0.004, levels=strings, counts=[(3, 4), (3, 2), (3, 1)])


def violin(fig):
    rows = [[0.0, 0.0], [0.004, 0.045], [0.04, 0.077], [0.085, 0.066], [0.118, 0.048], [0.15, 0.052], [0.19, 0.062], [0.224, 0.042], [0.236, 0.0]]
    fiddle(fig, 'Violin', fig.joints['Violin'], rows, 0.042, (0.355, 0.43), '#d8762c', strings=(0,))
    # The bow lies along y from the hand to its tip, and the hair is on the side of -z.
    at = fig.joints['Bow']
    stick = tube([at + vec(0, -0.03, 0), at + vec(0, 0.2, -0.004), at + vec(0, 0.43, 0.004), at + vec(0, 0.452, -0.022)], [[0, 0.0085], [0.9, 0.006], [1, 0.008]])
    fig.add('BowStick', stick, (5, 9), only('Bow'), lambda s: wool.hues(rgb('#6e3218'), s.p, 0.1), flags=GLOSS, density=0.6, counts=[(5, 9), (4, 5), (3, 3)])
    hair = tube([at + vec(0, 0.0, -0.026), at + vec(0, 0.225, -0.026), at + vec(0, 0.45, -0.024)], 0.0085, flat=0.3, round_ends=False)
    fig.add('BowHair', hair, (5, 2), only('Bow'), '#fbf4e4', density=0.4, counts=[(5, 2), (4, 1), (3, 1)])
    fig.add('Frog', ball(at + vec(0, 0.005, -0.014), (0.0095, 0.024, 0.015)), (6, 4), only('Bow'), '#2a1a16', flags=GLOSS, density=0.6, levels=(0, 1), counts=[(6, 4), (4, 2), (3, 2)])


def bass(fig):
    rows = [[0.0, 0.0], [0.008, 0.09], [0.075, 0.172], [0.175, 0.176], [0.27, 0.118], [0.34, 0.112], [0.42, 0.135], [0.5, 0.115], [0.575, 0.05], [0.598, 0.0]]
    at = fig.joints['Bass']
    fiddle(fig, 'Bass', at, rows, 0.13, (0.98, 1.13), '#b0552a')
    fig.add('Spike', tube([at + vec(0, 0.03, 0), at + vec(0, -0.06, 0)], [[0, 0.012], [1, 0.009]]), (5, 2), only('Bass'), '#c9c4c0', flags=METAL, density=0.6, levels=(0, 1), counts=[(5, 2), (4, 1), (3, 1)])


def trumpet(fig):
    at = fig.joints['Trumpet']
    bone = only('Trumpet')
    gold = lambda s: wool.hues(rgb('#f0bc48'), s.p, 0.05)
    mine = dict(flags=METAL, density=0.7)
    pipe = tube([at + p for p in (vec(0, 0, 0.02), vec(0, 0, 0.15), vec(0, 0, 0.25), vec(0, -0.018, 0.29), vec(0, -0.055, 0.29), vec(0, -0.073, 0.25), vec(0, -0.073, 0.1), vec(0, -0.055, 0.065), vec(0, -0.02, 0.075), vec(0, -0.006, 0.12))], 0.0098, up=(1, 0, 0), round_ends=False)
    fig.add('Pipe', pipe, (6, 26), bone, gold, counts=[(6, 26), (4, 14), (3, 9)], **mine)
    turn = placed(at, rotation(x=HALF))
    fig.add('Bell', moved(lathe([[0.1, 0.0098], [0.27, 0.0115], [0.34, 0.019], [0.39, 0.036], [0.42, 0.066], [0.43, 0.084], [0.427, 0.082], [0.405, 0.045], [0.36, 0.017], [0.35, 0.0]]), turn @ placed((0, 0, 0))), (16, 9), bone, gold, counts=[(16, 9), (10, 6), (7, 4)], **mine)
    fig.add('Mouth', moved(lathe([[-0.002, 0.0], [-0.004, 0.012], [0.0, 0.018], [0.012, 0.015], [0.03, 0.0075], [0.04, 0.007]]), turn), (8, 4), bone, gold, levels=(0, 1), counts=[(8, 4), (5, 3), (4, 2)], **mine)
    for i, z in enumerate((0.145, 0.178, 0.211)):
        fig.add(f'Valve{i}', moved(lathe([[-0.095, 0.0], [-0.093, 0.0125], [0.012, 0.0125], [0.014, 0.005], [0.034, 0.005], [0.036, 0.011], [0.041, 0.011], [0.042, 0.0]]), placed(at + vec(0, 0, z))), (8, 7), bone, gold, levels=(0, 1), counts=[(8, 7), (5, 5), (4, 3)], **mine)


def drum(fig):
    at = fig.joints['Drum']
    bone, r, high = only('Drum'), 0.152, 0.17
    zig = lambda s: np.abs(((s.u * 7) % 1) * 2 - 1) - np.clip((s.p[..., 1] - at[1] + high) / high, 0, 1) * 1.0
    shell = lambda s: np.where((np.abs(zig(s)) < 0.09)[..., None], rgb(CREAM), wool.hues(rgb(RED), s.p, 0.06))
    fig.add('Shell', moved(lathe([[-high, r - 0.004], [-high * 0.5, r], [0, r - 0.004]]), placed(at)), (20, 2), bone, shell, lambda s: 0.004 * smooth(0.12, 0.05, np.abs(zig(s))), flags=GLOSS, density=0.8, counts=[(20, 2), (12, 1), (8, 1)])
    for i, y in enumerate((-high, -0.004)):
        ring = [at + vec(np.sin(a) * (r + 0.006), y, np.cos(a) * (r + 0.006)) for a in np.linspace(0, TURN, 25)]
        fig.add(f'Hoop{i}', tube(ring, 0.0125, round_ends=False), (6, 20), bone, lambda s: wool.hues(rgb(GOLD), s.p, 0.06), flags=GLOSS, density=0.6, counts=[(6, 20), (4, 12), (3, 8)])
    fig.add('Skin', moved(lathe([[-0.002, r], [0.0, r * 0.8], [0.001, 0.0]]), placed(at)), (14, 2), bone, lambda s: wool.hues(rgb('#d9c8a8'), s.p, 0.06), density=0.7, counts=[(14, 2), (9, 1), (7, 1)])
    fig.add('Under', moved(lathe([[-high + 0.004, r], [-high + 0.003, 0.0]]), placed(at)), (10, 1), bone, '#8a6a4a', density=0.4, levels=(0, 1), counts=[(10, 1), (7, 1), (5, 1)])
    # A stick lies along y from the hand.
    at = fig.joints['LStick']
    fig.add('Stick', tube([at + vec(0, -0.05, 0), at + vec(0, 0.17, 0)], 0.0075), (5, 2), only('LStick'), '#d8a464', both=True, density=0.5, counts=[(5, 2), (4, 1), (3, 1)])
    fig.add('Tip', ball(at + vec(0, 0.175, 0), 0.0175), (7, 5), only('LStick'), lambda s: wool.hues(rgb(CREAM), s.p, 0.06), both=True, density=0.5, counts=[(7, 5), (5, 3), (4, 2)])


def shelf(fig):
    """A wooden shelf below a window with a carved edge and snow on it. The mice stand on its upper side, which is at the height of the bone."""
    at = fig.joints['Shelf']
    bone, wide, deep = only('Shelf'), 0.95, 0.2
    grain = lambda s: wool.hues(rgb('#8a5230') * (1 + 0.14 * np.sin(s.p[..., 2] * 150 + 4 * noise(s.p * [0.2, 1, 1], 0.05, 3)))[..., None], s.p, 0.1)

    def board(x, t, lift):
        return at + np.stack([x * wide, -0.02 + lift * 1.6, mix(-deep, deep, t)], -1)
    fig.add('Board', parts.slab(board, 0.026, 0.02), (12, 5), bone, grain, density=0.5, counts=[(12, 5), (8, 3), (6, 3)], open_cage=0.8)
    # Round teeth along the front.
    hang = lambda x: 0.055 + 0.028 * np.abs(np.sin((x + 1) * 5.5 * np.pi)) ** 0.7

    def front(x, t, lift):
        return at + np.stack([x * wide * 1.005, -0.006 - t * hang(x), deep + 0.004 + lift], -1)

    def painted(s):
        x = (s.p[..., 0] - at[0]) / wide
        k = ((x + 1) * 5.5) % 1 - 0.5
        y = (s.p[..., 1] - at[1]) + 0.046
        heart = (np.abs(k * 0.17) - 0.006) ** 2 + (y - 0.35 * np.abs(k * 0.17)) ** 2 < 0.011 ** 2
        return np.where(heart[..., None], rgb(RED), wool.hues(rgb('#cdbd9c'), s.p, 0.05))
    fig.add('Front', parts.slab(front, 0.014, 0.01), (68, 3), bone, painted, density=0.6, counts=[(68, 3), (40, 2), (24, 2)], open_cage=0.8)
    for s in (1, -1):
        leg = [at + vec(0.66 * s, -0.035, deep * 0.7), at + vec(0.66 * s, -0.1, deep * 0.25), at + vec(0.66 * s, -0.17, -deep * 0.7), at + vec(0.66 * s, -0.235, -deep * 0.92)]
        fig.add('Bracket' + 'LR'[s < 0], tube(leg, [[0, 0.02], [0.5, 0.026], [1, 0.018]]), (7, 7), bone, grain, density=0.4, counts=[(7, 7), (5, 4), (4, 3)])
    # Snow at both ends and along the back, where nobody stands.
    for s in (1, -1):
        heap = lambda p: 0.004 * layers(p.p, 0.05, 7)
        fig.add('Snow' + 'LR'[s < 0], ball(at + vec(0.885 * s, 0.0, 0.01), (0.1, 0.05, deep * 1.04)), (12, 6), bone, rgb('#b9c3d8'), heap, density=0.35, counts=[(12, 6), (8, 4), (6, 3)])
    backdrop(fig, at, bone, wide, deep)


def backdrop(fig, at, bone, wide, deep):
    """A painted night sky behind the mice with bulbs along its edge. A dark wall behind them hid the mice from 20 m."""
    top = lambda x: 0.45 + 0.27 * np.sqrt(np.clip(1 - np.abs(x) ** 2.4, 0, 1))
    back = -deep + 0.012

    def sky(x, t, lift):
        return at + np.stack([x * wide * 0.97, t * top(x) - 0.004, back + lift + 0 * x], -1)

    def night(s):
        q = s.p - at
        x = q[..., 0] / (wide * 0.97)
        rim = np.minimum(top(np.clip(x, -1, 1)) - q[..., 1], (1 - np.abs(x)) * wide)
        blue = mix(rgb('#3f8a9c'), rgb('#1c3f66'), smooth(0.05, 0.62, q[..., 1])[..., None])
        # Small stars of gold paint.
        cell = q[..., :2] / 0.115
        k = np.floor(cell)
        place = lambda n: 0.25 + 0.5 * ((np.sin(k @ [12.9898, 78.233] + n) * 43758.5) % 1)
        far = np.abs(cell - k - np.stack([place(0), place(5)], -1))
        star = np.sqrt(far[..., 0]) + np.sqrt(far[..., 1]) < 0.34 + 0.12 * place(2)
        blue = np.where(star[..., None], rgb('#f2c860'), blue)
        return mix(wool.hues(blue, s.p, 0.07), rgb('#d9a040'), smooth(0.032, 0.026, rim)[..., None])
    fig.add('Sky', parts.slab(sky, 0.022, 0.015), (24, 4), bone, night, density=0.62, counts=[(24, 4), (16, 3), (12, 2)], open_cage=0.8)
    xs = np.linspace(-1, 1, 15) * 0.955
    for i, x in enumerate(xs):
        p = at + vec(x * wide * 0.97, float(top(np.array(x))) - 0.012, back + 0.026)
        fig.add(f'Bulb{i}', ball(p, (0.017, 0.019, 0.015)), (7, 5), bone, '#ffcb70', flags=GLOW | GLOSS, density=0.4, counts=[(7, 5), (5, 3), (4, 2)])
