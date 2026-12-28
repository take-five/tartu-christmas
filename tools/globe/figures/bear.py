"""A bear, the largest of all: a body like a sack of flour, a quilted waistcoat that does not close any more, a long scarf and a very small hat."""
import numpy as np
import parts
import wool
from hedgehog import paw
from parts import Wrap, fur, only
from shape import egg, frame, join, lathe, layers, mix, moved, noise, placed, radial, rgb, rotation, smooth, tube, unit, vec

FUR, DARK, LIGHT = '#9a6238', '#4a2c1c', '#d9b183'
VEST, LINING, SCARF, HAT, CREAM = '#d8a23c', '#a8353a', '#a8353a', '#3f7a86', '#f3e9d6'


def make(fig):
    j = fig.joints
    trunk = parts.torso(fig)
    down = lambda p: np.broadcast_to(vec(0, -1, 0.1), p.shape)
    body = [[0.17, 0.0, 0.0, 0.0], [0.175, 0.2, 0.2, 0.0], [0.21, 0.33, 0.32, 0.015], [0.3, 0.392, 0.39, 0.035], [0.42, 0.402, 0.42, 0.05], [0.54, 0.38, 0.4, 0.045], [0.66, 0.34, 0.34, 0.02], [0.78, 0.295, 0.275, 0.0], [0.88, 0.24, 0.22, 0.0], [0.97, 0.18, 0.18, 0.0]]
    fig.body = Wrap(body[1:])
    tummy = lambda s: mix(wool.hues(rgb(FUR), s.p, 0.13), wool.hues(rgb(LIGHT), s.p, 0.1), smooth(0.7, 0.86, s.p[..., 2] / np.maximum(np.hypot(s.p[..., 0], s.p[..., 2]), 1e-3) + 0.1 * layers(s.p, 0.05, 2))[..., None])
    fig.add('Body', lathe(body), (30, 14), trunk, tummy, lambda s: wool.felt(s.p, 0.004), fibres=fur(30000, 0.04, 0.0013, 0.86, down, 0.3, 0.2), density=0.7, counts=[(30, 14), (15, 7), (9, 4)], dye='dark', slot='fur')
    hip, knee, ankle = j['LThigh'], j['LCalf'], j['LFoot']
    fig.add('Leg', tube([hip + [0.02, 0.0, 0], knee, ankle + [0, 0.05, 0]], [[0, 0.15], [0.5, 0.135], [1, 0.115]], round_ends=False), (12, 5), parts.leg(fig), lambda s: wool.hues(rgb(FUR), s.p, 0.13), lambda s: wool.felt(s.p, 0.003), both=True, fibres=fur(8000, 0.034, 0.0012, 0.88, down, 0.3, 0.2), density=0.55, counts=[(12, 5), (7, 3), (5, 2)], dye='dark', slot='fur')
    # Boots of grey felt, as in the country.
    parts.add_boots(fig, 0.215, 0.33, 0.2, lambda s: wool.hues(rgb('#77706c'), s.p, 0.14, size=0.04), lambda s: wool.felt(s.p, 0.002), sole='#2f2a2a', slouch=0.013, leg_wide=0.112, trim=None, fibres=fur(9000, 0.022, 0.0009, 0.93))
    arms(fig)
    vest(fig, trunk)
    head(fig)
    scarf(fig)
    parts.add_mug(fig, '#3f6f8a', CREAM, 1.2)


def arms(fig):
    j = fig.joints
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']
    way = unit(c - b)
    comb = lambda p: np.broadcast_to(way, p.shape)
    line = [vec(a[0] - 0.1, a[1] - 0.02, 0), a, mix(a, b, 0.5), b, mix(b, c, 0.55), c + way * 0.02]
    fig.add('Arm', tube(line, [[0, 0.11], [0.2, 0.128], [0.5, 0.122], [0.78, 0.106], [1, 0.082]], round_ends=False), (15, 12), parts.arm(fig), lambda s: wool.hues(mix(rgb(FUR), rgb(DARK), smooth(0.75, 1.05, s.v)[..., None]), s.p, 0.14), lambda s: wool.felt(s.p, 0.003), both=True, fibres=fur(16000, 0.036, 0.0012, 0.87, comb, 0.3, 0.2), density=0.8, counts=[(15, 12), (8, 6), (6, 3)], dye='dark', slot='fur')
    paw(fig, fur(8000, 0.022, 0.001, 0.92, comb, 0.3, 0.2), '#5b3824', 1.32, dye='dark', slot='fur')


def vest(fig, trunk):
    """Thick quilting with buttons on one side and loops on the other. The belly keeps them apart."""
    body = fig.body
    rows = 6

    def at(x, t, lift):
        y = mix(0.235, 0.905, t)
        # The two halves meet at the top button only.
        gap = mix(0.62, 0.16, smooth(0.35, 0.92, t)) + 0.1 * smooth(0.2, 0.0, t)
        a = np.pi + x * (np.pi - gap)
        side = np.exp(-((np.abs(np.abs(x) - 0.47) / 0.12) ** 2)) * smooth(0.62, 0.95, t)
        puff = 0.028 * np.abs(np.sin(t * rows * np.pi)) ** 0.55 + 0.006 * np.sin(a * 7 + 3 * t)
        k = np.where(np.asarray(lift) > 0.012, 1.0, 0.25)
        return body.at(a, y + 0.012 * np.sin(a * 2 + 1) * (1 - t) - 0.03 * side, 0.012 + lift + puff * k + 0.02 * side)

    def cloth(s):
        lines = smooth(0.12, 0.0, np.abs(np.sin(s.v * rows * np.pi)))
        c = np.where((s.u > 0.75)[..., None], rgb(LINING), rgb(VEST))
        return wool.hues(c * (1 - 0.35 * lines)[..., None], s.p, 0.07)
    creases = lambda s: 0.004 * layers(np.stack([s.u * 60, s.v * 9], -1), 1.6, 3) * np.abs(np.sin(s.v * rows * np.pi)) + wool.felt(s.p, 0.0006)
    outer = lambda s: (s.u <= 0.75).astype(float)
    piece = fig.add('Vest', parts.slab(at, 0.034, 0.03), (52, 20), trunk, cloth, creases, dye=outer, density=0.95, open_cage=0.8, counts=[(52, 20), (24, 9), (13, 4)])
    for side in (-1, 1):
        t = np.linspace(0.02, 0.98, 60)
        line = at(0 * t + side * 0.965, t, 0 * t + 0.036)
        piece.extra.append(parts.along_edge(line, 0.02, 0.022, body.out(np.pi + side * (np.pi - 0.4) + 0 * t, mix(0.235, 0.9, t)), 0.0022, CREAM))
    for i, t in enumerate((0.3, 0.54, 0.78)):
        p = at(np.array([-0.93]), np.array([t]), np.array([0.05]))[0]
        a = np.arctan2(p[0], p[2])
        parts.add_button(fig, f'Button{i}', frame(p, body.out(a, p[1])), 0.027, trunk, '#6a3f22', wood=True, thread=CREAM)
    # A pocket with a jar of honey.
    def pocket(x, t, lift):
        y = mix(0.36, 0.5, t)
        a = 0.98 + x * 0.2
        return body.at(a, y - 0.01 * (1 - x * x) * t, lift + 0.078 + 0.03 * smooth(0.2, 1, t) * (1 - x * x))
    fig.add('Pocket', parts.slab(pocket, 0.012, 0.1), (12, 5), trunk, lambda s: wool.hues(rgb(LINING), s.p, 0.08), lambda s: wool.felt(s.p, 0.001), density=0.9, open_cage=0.8, levels=(0, 1), counts=[(12, 5), (6, 2), (5, 1)])
    m = frame(body.at(0.98, 0.505, 0.098), vec(0.8, 0, 0.6))
    fig.add('Honey', moved(lathe([[-0.06, 0.0], [-0.06, 0.05], [0.0, 0.054], [0.04, 0.05], [0.052, 0.04]]), m), (12, 5), trunk, '#d98a1c', flags=1, density=0.7, levels=(0, 1), counts=[(12, 5), (7, 2), (5, 1)])
    lid = lathe([[0.044, 0.052], [0.05, 0.062], [0.066, 0.058], [0.082, 0.04], [0.088, 0.0]], lambda p, a, v: p + np.stack([0 * a, 0.006 * np.sin(a * 6) * smooth(0.5, 0, v), 0 * a], -1))
    fig.add('Lid', moved(lid, m), (14, 5), trunk, lambda s: np.where((((np.floor(s.p[..., 0] / 0.013) + np.floor(s.p[..., 2] / 0.013)) % 2) == 0)[..., None], rgb('#a8353a'), rgb(CREAM)), density=0.8, levels=(0, 1), counts=[(14, 5), (7, 2), (5, 1)])


def head(fig):
    y0 = 1.13
    c = vec(0, y0, 0)
    solid = join(egg((0, y0 + 0.03, -0.01), (0.262, 0.232, 0.235)), egg((0, y0 - 0.07, 0.02), (0.262, 0.165, 0.22)), 0.06)
    solid = join(solid, egg((0, y0 - 0.06, 0.2), (0.122, 0.092, 0.13)), 0.045)
    for s in (1, -1):
        solid = join(solid, egg((0.055 * s, y0 - 0.075, 0.29), (0.062, 0.052, 0.05)), 0.03)
        solid = join(solid, egg((0.175 * s, y0 - 0.07, 0.09), (0.1, 0.09, 0.11)), 0.05)
        solid = join(solid, egg((0.09 * s, y0 + 0.1, 0.17), (0.075, 0.035, 0.05), rotation(z=0.25 * s)), 0.04)
    solid = join(solid, egg((0, y0 - 0.125, 0.225), (0.068, 0.04, 0.07)), 0.018)
    brown, light, dark = rgb(FUR), rgb(LIGHT), rgb(DARK)

    def tone(s, a, e):
        n = layers(s.p, 0.04, 4)
        muzzle = smooth(0.2, 0.26, np.hypot(s.p[..., 2], 0.6 * (s.p[..., 1] - y0 + 0.07)) + 0.015 * n) * smooth(0.17, 0.13, np.abs(s.p[..., 0]) + 0.01 * n) * smooth(0.05, 0.01, s.p[..., 1] - y0 + 0.01 * n) * (s.p[..., 2] > 0)
        around = np.exp(-((np.abs(a) - 0.4) / 0.2) ** 2 - ((e - 0.2) / 0.2) ** 2)
        blush = np.exp(-((np.abs(a) - 0.95) / 0.22) ** 2 - ((e + 0.22) / 0.17) ** 2)
        col = mix(mix(brown, dark, (0.3 * around + 0.25 * smooth(0.6, 1.2, e))[..., None]), rgb('#d0683f'), (0.35 * blush)[..., None])
        return mix(col, light, muzzle[..., None])
    mouth = [(0, y0 - 0.07, 0.36), (0.01, y0 - 0.108, 0.33), (0.05, y0 - 0.122, 0.3), (0.1, y0 - 0.112, 0.26), (0.14, y0 - 0.075, 0.21)]
    face = parts.animal_head(fig, solid, c, mouth, dict(az=0.4, el=0.2, r=0.04, open_=0.86, tilt=-0.22, low=-0.62, sink=0.0, lazy=-0.07), tone, '#7a4a2a', dye='dark', slot='fur', fuzz=(60000, 0.028))
    hairs = lambda s: wool.hues(rgb(DARK), s.p, 0.2)
    parts.brow(fig, face, 'BrowL', [(0.2, 0.47), (0.4, 0.55), (0.6, 0.45)], 0.014, hairs, 1, count=1500, long=0.034)
    parts.brow(fig, face, 'BrowR', [(-0.2, 0.53), (-0.4, 0.62), (-0.6, 0.54)], 0.014, hairs, 2, count=1500, long=0.034)
    nose = join(egg((0, y0 - 0.024, 0.335), (0.058, 0.034, 0.034)), egg((0, y0 - 0.045, 0.338), (0.028, 0.026, 0.026)), 0.016)
    fig.add('Nose', radial(nose, (0, y0 - 0.028, 0.335), 0.2), (12, 8), only('Head'), '#1d1212', lambda s: 0.0005 * noise(s.p, 0.009), flags=1, fine=0.0014, counts=[(12, 8), (8, 5), (5, 3)])
    for side in (1, -1):
        m = face.frame(1.12 * side, 0.72, -0.012)
        parts.add_ear(fig, 'Ear' + 'LR'[side < 0], frame(m[:3, 3], unit(vec(0.3 * side, 0.05, 1)), unit(vec(0.95 * side, 1, 0))), 0.09, FUR, '#c98f6a', dye='dark', slot='fur', fibres=fur(4000, 0.026, 0.001, 0.8))
    hat(fig, y0)


def hat(fig, y0):
    """It was knitted for somebody else."""
    m = placed((-0.03, y0 + 0.232, 0.01), rotation(x=0.05, z=0.24))
    mine = dict(slot='hat', dye=1.0, worn='hat1')
    crown = lathe([[0.03, 0.118], [0.07, 0.124], [0.115, 0.104], [0.145, 0.066], [0.155, 0.0]], lambda p, a, v: p + vec(-0.02, -0.005, -0.02) * smooth(0.4, 1, v)[..., None])
    fig.add('Hat', moved(crown, m), (18, 7), only('Head'), wool.yarn(rgb(HAT)), lambda s: wool.knit(*s.stitches(36), 0.009), density=0.9, counts=[(18, 7), (9, 4), (6, 2)], **mine)
    brim = lathe([[0.02, 0.105], [-0.014, 0.122], [-0.004, 0.142], [0.03, 0.146], [0.054, 0.14], [0.06, 0.124]])
    fig.add('Brim', moved(brim, m), (18, 6), only('Head'), wool.yarn(rgb(HAT) * 1.15), lambda s: wool.rib(*s.stitches(39), 2, 1, 0.01), density=0.9, counts=[(18, 6), (9, 3), (6, 2)], **mine)
    parts.pompon(fig, 'Pompon', (m @ vec(-0.02, 0.185, -0.02, 1))[:3], 0.052, only('Head'), CREAM, slot='hat', worn='hat1')


def scarf(fig):
    body = fig.body
    band = lambda f: lambda s: np.where((f(s) % 1 < 0.42)[..., None], rgb(CREAM), rgb(SCARF))
    dye = lambda f: lambda s: (f(s) % 1 >= 0.42).astype(float)
    knit = lambda s: wool.rib(s.v * s.long / 0.026, s.u * s.around / 0.02, 2, 1, 0.011)
    parts.scarf_ring(fig, 'Scarf', 0.205, 0.212, 0.92, 0.066, wool.yarn(band(lambda s: s.v * 8)), knit, dye(lambda s: s.v * 8), slot='cloth', low=(11, 24))
    face = lambda s: wool.rib(s.u * s.around / 0.024, s.along / 0.02, 2, 1, 0.011)
    for name, a, ys, seed in (('EndLong', 0.2, [0.94, 0.86, 0.75, 0.62, 0.48, 0.35], 0), ('EndShort', -0.24, [0.93, 0.85, 0.76, 0.66, 0.57], 2)):
        stripes = lambda s, n=len(ys): s.v * n * 1.05 + 0.2
        path = [body.at(a - 0.03 * i, y, 0.075 + 0.012 * np.sin(i * 1.3 + seed) - (0.02 if i == 0 else 0) - 0.02 * smooth(0.6, 0.4, y)) for i, y in enumerate(ys)]
        parts.scarf_end(fig, name, path, [body.out(a, y) for y in ys], 0.082, 0.028, parts.torso(fig), wool.yarn(band(stripes)), face, dye(stripes), low=(12, 11), slot='cloth')
