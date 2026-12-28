"""The face of the Leaning House in half its size: round windows as eyes, shutters as lids, cornices as brows, a corbel as nose and a carved smile.
The page puts it before the two upper windows, see src/globe/places/house.js. y = 1 is the line of the eyes, and +z is away from the wall.
The pieces whose names start with `Moving` leave no shadow in the picture of the others."""
import numpy as np
import parts
import wool
from gifts import snow
from kit import GLOSS, GLOW
from parts import HALF, only
from shape import TURN, ball, lathe, layers, mix, moved, noise, placed, rgb, rotation, smooth, tube, unit, vec
from tractor import grain

K = 0.5
PLASTER, PEACH, ROSE = '#c4b09b', '#c08d78', '#a8625a'
WOOD, SHUTTER, RIM = '#6d4430', '#9b5547', '#4a2c24'
IRIS, INK, LIP = '#3a7a70', '#17100f', '#7a4632'
APART, RX, RY = 1.93, 0.9, 0.84


def make(fig):
    fig.most = 0
    eyes(fig)
    lids(fig)
    brows(fig)
    nose(fig)
    cheeks(fig)
    mouth(fig)


def metres(surface, at=(0, 0, 0), turn=None):
    """A surface in metres of the town around a point that is measured from the middle between the eyes."""
    m = placed((at[0] * K, 1 + at[1] * K, at[2] * K), turn)
    m[:3, :3] = m[:3, :3] * K
    f = moved(surface, m)
    if hasattr(surface, 'columns'):
        f.columns = surface.columns
    return f


chisel = lambda s: 0.0035 * noise(s.p, 0.05, 6) + 0.0012 * noise(s.p, 0.012, 3)
plaster = lambda colour=PLASTER: lambda s: rgb(colour) * (1 + 0.07 * noise(s.p, 0.06, 3) + 0.05 * noise(s.p, 0.008, 5))[..., None]
timber = lambda colour, way=(1, 1, 5): lambda s: grain(s, colour, way)


def eyes(fig):
    face = only('Face')

    def ring(u, v):
        a, b = np.asarray(v, float) * TURN, np.asarray(u, float) * TURN
        # The profile of a window frame: a round outer bead, a hollow and a small inner bead.
        r = 0.13 + 0.035 * np.cos(3 * b)
        out = 0.1 + r * np.cos(b)
        return np.stack([np.sin(a) * (RX + out), np.cos(a) * (RY + out), 0.1 + r * 1.35 * np.sin(b)], -1)
    beads = lambda s: chisel(s) + 0.006 * np.abs(np.sin(s.v * 26 * np.pi)) * smooth(0.12, 0.05, np.abs(s.u - 0.25))
    fig.add('Frame', metres(ring, (APART, 0, 0)), (8, 28), face, plaster(), beads, both=True, density=1.0, counts=[(8, 30), (5, 18), (4, 10)])
    white = lambda s: mix(rgb('#d9c7a2'), rgb('#a98a62'), (0.6 * smooth(0.55, 1.0, np.hypot((np.abs(s.p[..., 0]) / K - APART) / RX, (s.p[..., 1] - 1) / K / RY)))[..., None])
    fig.add('Eye', metres(ball((0, 0, 0.0), (RX + 0.03, RY + 0.03, 0.3)), (APART, 0, 0)), (16, 9), face, white, None, flags=GLOSS | GLOW, both=True, density=0.8, counts=[(18, 11), (12, 8), (8, 5)])

    # The iris is a disc of turned wood under glass.
    def disc(u, v):
        a, r = np.asarray(u, float) * TURN, np.sin(np.asarray(v, float) * HALF)
        return np.stack([np.sin(a) * r * 0.5, np.cos(a) * r * 0.52, 0.235 + 0.12 * np.cos(np.asarray(v, float) * HALF)], -1)

    def iris(s):
        a, r = s.u * TURN, np.sin(s.v * HALF)
        rays = 0.5 + 0.5 * np.sin(a * 34 + 3 * np.sin(a * 5))
        c = mix(rgb(IRIS) * (0.65 + 0.5 * rays * smooth(0.4, 0.8, r))[..., None], rgb('#d9b25e'), (0.6 * smooth(0.68, 0.5, r))[..., None])
        c = mix(c, rgb('#123b3b'), smooth(0.86, 0.94, r)[..., None])
        return mix(rgb(INK), c, smooth(0.52, 0.57, r)[..., None])
    fig.add('MovingPupil', metres(disc, (APART, 0, 0)), (16, 5), only('LPupil'), iris, None, flags=GLOSS | GLOW, both=True, inside=None, density=1.6, counts=[(18, 5), (12, 4), (8, 3)])
    # The highlight is on the same side of both eyes.
    fig.add('MovingShine', ball((0, 0, 0), (0.055, 0.06, 0.02)), (7, 4), None, '#ffffff', flags=GLOSS | GLOW, density=0.3, copies=[(placed(((k * APART - 0.14) * K, 1 + 0.16 * K, 0.345 * K)), side) for k, side in ((1, 'LPupil'), (-1, 'RPupil'))], counts=[(8, 4), (6, 3), (4, 2)])

    # A window sill on two small corbels, with snow.
    def sill(x, t, lift):
        return np.stack([x * 0.98 * (1 - 0.05 * t), -1.02 - 0.11 * t, 0.16 + lift * 2.6 - 0.1 * t], -1)
    fig.add('Sill', metres(parts.slab(sill, 0.15, 0.05, 0.6), (APART, 0, 0)), (8, 4), face, plaster(), lambda s: chisel(s) + 0.006 * np.sin(s.v * 9), both=True, density=0.7, levels=(0, 1), counts=[(10, 4), (6, 2), (4, 1)])
    drift = lambda p, a, v: p + np.stack([0 * a, 0.045 * layers(p * [1, 0, 1], 0.3, 4) - 0.07 * np.maximum(0, np.cos(a)) * np.abs(np.sin(p[..., 0] * 5)) * smooth(0.5, 0.1, v), 0 * a], -1)
    pad = lathe([[-0.03, 0.55, 0.1], [-0.03, 0.92, 0.2], [0.03, 0.95, 0.23], [0.1, 0.72, 0.14], [0.12, 0.0, 0.0]], drift, squash=3.5)
    fig.add('SillSnow', metres(pad, (APART, -1.0, 0.24)), (14, 5), face, lambda s: 0.75 * snow(s), lambda s: 0.004 * layers(s.p, 0.05, 4), both=True, density=0.7, counts=[(14, 5), (9, 3), (6, 2)])


def lids(fig):
    """Curved shutters with slats. They turn around the line through the corners of the eye."""
    size = np.array([RX + 0.045, RY + 0.045, 0.42])

    def lid(x, t, lift):
        side = np.asarray(x, float) * 1.45
        # t = 0 is the lower edge, which hangs down a little in a closed eye.
        up = mix(-0.72, 1.75, t)
        p = np.stack([np.sin(side), np.cos(side) * np.sin(up), np.cos(side) * np.cos(up)], -1)
        return p * size * (1 + np.asarray(lift) / 0.42)[..., None]
    slats = 9

    def relief(s):
        k = (s.v * slats * 1.35) % 1
        return 0.011 * (1 - k) * smooth(0.02, 0.14, k) + 0.0015 * noise(s.p * [0.15, 1, 1], 0.02, 4)

    def tone(s):
        k = (s.v * slats * 1.35) % 1
        c = rgb(SHUTTER) * (0.9 + 0.12 * noise(s.p * [0.1, 1, 1], 0.015, 5) + 0.12 * np.sin(np.floor(s.v * slats * 1.35) * 2.3))[..., None]
        worn = smooth(0.75, 0.98, k) * smooth(-0.1, 0.5, noise(s.p, 0.05, 8))
        return mix(c, rgb('#b98a64'), (0.7 * worn)[..., None]) * mix(1.0, 0.45, smooth(0.1, 0.0, k))[..., None]
    fig.add('MovingLid', metres(parts.slab(lid, 0.05, 0.02, 0.6), (APART, 0, 0)), (16, 9), only('LLid'), tone, relief, both=True, density=1.15, counts=[(18, 10), (12, 6), (8, 4)])
    # The rail at its lower edge with five carved lashes.
    a = np.linspace(-1.36, 1.36, 21)
    low = -0.72
    edge = lambda a, k=1.03: np.stack([np.sin(a), np.cos(a) * np.sin(low), np.cos(a) * np.cos(low)], -1) * size * k
    fig.add('MovingRail', metres(tube(edge(a), [[0, 0.03], [0.5, 0.075], [1, 0.03]]), (APART, 0, 0)), (6, 14), only('LLid'), timber(RIM, (5, 1, 1)), lambda s: 0.002 * noise(s.p, 0.03, 3), both=True, density=0.7, counts=[(6, 14), (4, 9), (3, 6)])
    for k, at in enumerate((-0.8, -0.4, 0.0, 0.4, 0.8)):
        foot = edge(np.array(at))
        way = unit(vec(np.sin(at) * 0.9, -0.62, 0.5))
        lash = np.stack([foot, foot + way * 0.1 + [0, -0.01, 0], foot + way * 0.19 + [0.02 * np.sign(at), 0.03, 0.01]])
        fig.add(f'MovingLash{k}', metres(tube(lash, [[0, 0.05], [0.6, 0.042], [1, 0.02]]), (APART, 0, 0)), (5, 4), only('LLid'), timber(RIM), None, both=True, density=0.4, counts=[(5, 4), (4, 2), (3, 2)])


def brows(fig):
    """A carved cornice in the form of an arch over each eye, with snow on it."""
    x = np.linspace(-1, 1, 21)
    way = np.stack([x * 1.02, 0.34 * (1 - x * x) - 0.06 * x, 0.12 * (1 - x * x)], -1)
    profile = lambda s: 0.009 * np.cos(s.u * TURN * 3) + 0.007 * smooth(0.35, 0.8, np.abs(np.sin(s.v * 13 * np.pi))) * smooth(0.22, 0.1, np.abs(s.u - 0.5)) + 0.0015 * noise(s.p, 0.02, 3)
    fig.add('MovingBrow', metres(tube(way, [[0, 0.07], [0.12, 0.13], [0.5, 0.17], [0.88, 0.13], [1, 0.07]], flat=1.0), (APART, 1.22, 0.3)), (8, 16), only('LBrow'), timber(WOOD, (5, 1, 1)), profile, both=True, density=1.0, counts=[(8, 16), (5, 9), (4, 6)])
    lie = way[2:-2] + [0, 0.13, -0.02]
    lump = lambda s: 0.012 * layers(s.p, 0.09, 7) + 0.0012 * noise(s.p, 0.008, 3)
    fig.add('MovingBrowSnow', metres(tube(lie, [[0, 0.05], [0.2, 0.12], [0.6, 0.15], [0.85, 0.1], [1, 0.05]]), (APART, 1.22, 0.3)), (7, 12), only('LBrow'), lambda s: 0.75 * snow(s), lump, both=True, density=0.7, counts=[(7, 12), (5, 7), (4, 4)])


def nose(fig):
    """A corbel of plaster. It is round at its lower end, with a scroll at each side."""
    face = only('Face')

    def bend(p, a, v):
        q = np.array(p)
        q[..., 2] = np.maximum(q[..., 2], -0.12)
        return q
    rows = [[-0.42, 0.0, 0.0, 0.22], [-0.41, 0.2, 0.2, 0.25], [-0.3, 0.4, 0.42, 0.3], [-0.1, 0.47, 0.52, 0.32], [0.14, 0.39, 0.42, 0.26], [0.42, 0.25, 0.26, 0.16], [0.75, 0.17, 0.17, 0.09], [0.95, 0.19, 0.16, 0.06], [1.0, 0.0, 0.0, 0.05]]
    flutes = lambda s: chisel(s) + 0.008 * np.cos(s.u * TURN * 9) * smooth(0.45, 0.65, s.v) * smooth(0.97, 0.9, s.v)
    blush = lambda s: mix(plaster(PLASTER)(s), plaster(PEACH)(s), smooth(0.72, 0.42, s.v)[..., None])
    fig.add('Nose', metres(lathe(rows, bend), (0, -0.62, 0)), (16, 12), face, blush, flutes, density=1.1, counts=[(18, 12), (10, 7), (7, 4)])
    t = np.linspace(0, 1, 40)
    a = t * TURN * 1.35
    r = 0.2 * (1 - 0.72 * t)
    scroll = np.stack([0 * t + 0.07 * t, np.cos(a) * r, np.sin(a) * r], -1)
    fig.add('Scroll', metres(tube(scroll, [[0, 0.09], [0.6, 0.06], [1, 0.075]]), (0.42, -0.84, 0.28)), (6, 16), face, plaster(PEACH), chisel, both=True, density=0.6, levels=(0, 1), counts=[(6, 16), (4, 9), (3, 6)])
    cap = lathe([[-0.08, 0.16, 0.13], [-0.04, 0.25, 0.22], [0.04, 0.24, 0.2], [0.11, 0.12, 0.1], [0.13, 0.0, 0.0]], lambda p, a, v: p * (1 + 0.12 * np.sin(a * 3 + 1))[..., None] + np.stack([0 * a, -0.1 * np.maximum(0, np.cos(a)) * smooth(0.6, 0.1, v), 0 * a], -1))
    fig.add('NoseSnow', metres(cap, (0.01, 0.36, 0.1)), (10, 5), face, lambda s: 0.75 * snow(s), lambda s: 0.004 * layers(s.p, 0.05, 4), density=0.6, counts=[(10, 5), (7, 3), (5, 2)])


def cheeks(fig):
    """Rosettes of painted plaster."""
    def flower(p, a, v):
        petals = 0.86 + 0.14 * np.abs(np.cos(a * 4)) ** 0.6
        q = p * np.stack([petals, petals, 0 * a + 1], -1)
        return q
    dish = lathe([[0.0, 0.0], [0.0, 0.42], [0.06, 0.45], [0.13, 0.4], [0.11, 0.24], [0.13, 0.16], [0.2, 0.12], [0.22, 0.0]])
    face_on = lambda u, v: 0.74 * flower(np.asarray(dish(u, v)) @ rotation(x=HALF).T, (np.asarray(u) - 0.5) * TURN, v)
    petal = lambda s: chisel(s) - 0.012 * smooth(0.22, 0.0, np.abs(np.cos((s.u - 0.5) * TURN * 4))) * smooth(0.95, 0.7, s.v)
    fig.add('Cheek', metres(face_on, (2.98, -1.02, 0.16), rotation(y=0.12)), (24, 7), only('Face'), lambda s: mix(plaster(ROSE)(s), plaster('#c98f80')(s), smooth(0.72, 0.8, s.v)[..., None]), petal, both=True, density=0.8, counts=[(24, 7), (16, 4), (8, 3)])


def mouth(fig):
    """A moulding that smiles, and below it a hatch that opens downwards."""
    face = only('Face')
    x = np.linspace(-1, 1, 25)
    curve = lambda x: np.stack([x * 1.05, 0.3 * np.abs(x) ** 2.2 - 0.14, 0.1 * (1 - x * x)], -1)
    at = (0, -1.42, 0.56)
    fig.add('Smile', metres(tube(curve(x), [[0, 0.06], [0.5, 0.115], [1, 0.06]]), at), (7, 18), face, timber(LIP, (5, 1, 1)), lambda s: 0.008 * np.cos(s.u * TURN * 3) + 0.001 * noise(s.p, 0.02, 3), density=1.0, counts=[(8, 20), (5, 12), (4, 8)])
    t = np.linspace(0, 1, 30)
    a = -0.6 - t * TURN * 1.1
    curl = curve(np.array(1.0)) + np.stack([0.13 * (1 - 0.7 * t) * np.sin(a) + 0.08, 0.13 * (1 - 0.7 * t) * np.cos(a) - 0.09 + 0.13, 0.05 * t], -1)
    fig.add('Curl', metres(tube(curl, [[0, 0.06], [1, 0.05]]), at), (6, 12), face, timber(LIP), None, both=True, density=0.4, levels=(0, 1), counts=[(6, 12), (4, 7), (3, 4)])
    # The hatch goes from the moulding to the lower lip.
    bowl = lambda x: np.stack([x * 0.82, 0.3 * np.abs(x * 0.78) ** 2.2 - 0.14 - 0.72 * np.sqrt(np.clip(1 - x * x, 0, 1)), 0.13 * (1 - x * x)], -1)

    def dark(u, v):
        x = (np.asarray(u, float) * 2 - 1) * 0.98
        low, top = bowl(x), curve(x * 0.78)
        return mix(top, low, np.asarray(v, float)[..., None]) * [1, 1, 0] + [0, 0, 0.02]
    fig.add('MovingDark', metres(dark, at), (12, 2), only('Jaw'), lambda s: rgb('#2a1014') * (0.7 + 0.5 * smooth(0.2, 1.0, s.v))[..., None], None, density=0.5, closed=False, inside=False, counts=[(12, 1), (8, 1), (6, 1)])
    fig.add('MovingLip', metres(tube(bowl(np.sin(np.linspace(-HALF, HALF, 25))), 0.085), at), (7, 16), only('Jaw'), timber(LIP, (5, 1, 1)), lambda s: 0.001 * noise(s.p, 0.02, 3), density=0.7, counts=[(7, 16), (5, 10), (4, 7)])
    fig.add('MovingTongue', metres(ball((0, 0, 0), (0.42, 0.24, 0.1)), (at[0], at[1] - 0.62, at[2] + 0.05)), (10, 6), only('Jaw'), lambda s: wool.hues(rgb('#c4606a'), s.p, 0.12), lambda s: 0.003 * noise(s.p, 0.012, 3), density=0.5, counts=[(10, 6), (7, 4), (5, 3)])
