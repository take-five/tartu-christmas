"""A booth of the Christmas market in half its size, and four boards with goods in their real size. The page puts them together, see src/globe/felt/things/place.js.
The sizes are those of src/globe/square/booth.js, because the figures stand around its counter. x runs along the counter, and +z is the front."""
import numpy as np
import parts
import wool
from gifts import SNOW, snow
from kit import GLOSS, GLOW
from parts import HALF, along, fur, only
from shape import TURN, ball, lathe, layers, mix, moved, noise, placed, rgb, rotation, smooth, tube, unit, vec
from tractor import grain

K = 0.5
L, W, FOOT = 1.65, 1.15, -0.35
PLANK, BEAM, CREAM, FIR = '#a98f6b', '#6b4229', '#dccda9', '#2f6b45'
RED, GOLD, INK = '#c5283a', '#e2a83c', '#2a2024'
# The base of the cloth, which gets its colour in the page.
CLOTH = '#d8d0c6'
BOARD = 0.225


def make(fig):
    fig.most = 0
    walls(fig)
    roof(fig)
    awning(fig)
    counter(fig)
    gingerbread(fig)
    mittens(fig)
    candles(fig)
    toys(fig)


half = lambda surface: moved(surface, placed((0, 0, 0)) * [[K], [K], [K], [1]])


def scaled(m):
    """A matrix in metres of the town for a piece that has its size already."""
    m = np.array(m, float)
    m[:3, 3] *= K
    return m


def put(x, y, z, turn=None, size=(1, 1, 1)):
    m = placed((x, y, z), turn)
    m[:3, :3] = m[:3, :3] @ np.diag(size)
    return (scaled(m), 'Booth')


# Wood.

def planks(s, seed=0, upright=True, wide=BOARD):
    """The number of the board on which a point lies, and the distance to its edge as a share."""
    q = s.p / K
    a = q[..., 0] if upright else q[..., 2]
    a = a + 0.012 * noise(q * [0, 1, 0] + 3.1 * seed, 0.7, seed + 2)
    k = np.floor(a / wide)
    return k + 31 * seed, np.abs(a / wide - k - 0.5) * 2


def board_tone(colour, seed=0, upright=True, wide=BOARD):
    def tone(s):
        k, edge = planks(s, seed, upright, wide)
        own = 0.82 + 0.3 * ((np.sin(k * 12.9898) * 43758.5) % 1)
        way = (1, 6, 1)[::-1] if upright else (6, 1, 1)[::-1]
        q = s.p + np.stack([k * 0.37, 0 * k, k * 0.11], -1)
        rings = np.sin(noise(q * ([4, 0.6, 4] if upright else [0.6, 4, 4]), 0.16, 3) * 30)
        c = rgb(colour) * (own * (0.93 + 0.09 * rings + 0.07 * noise(q * ([1, 0.12, 1] if upright else [0.12, 1, 1]), 0.006, 5)))[..., None]
        # The paint is thinner on the edges of a board.
        c = mix(c, rgb('#8f6a45') * (0.9 + 0.1 * rings)[..., None], (0.5 * smooth(0.78, 0.93, edge + 0.1 * noise(s.p, 0.03, 4)))[..., None])
        return c * mix(1.0, 0.3, smooth(0.94, 0.985, edge))[..., None]
    return tone


def board_relief(seed=0, upright=True, wide=BOARD):
    def f(s):
        k, edge = planks(s, seed, upright, wide)
        own = 0.006 * ((np.sin(k * 78.233) * 43758.5) % 1)
        return own + 0.003 * np.sqrt(np.clip(1 - edge ** 6, 0, 1)) - 0.009 * smooth(0.93, 0.985, edge) + 0.0012 * noise(s.p * ([1, 0.1, 1] if upright else [0.1, 1, 1]), 0.012, 6)
    return f


def board(at, thick, edge=0.012):
    """A slab whose coarse mesh is as thick at its ends as in the middle."""
    f = parts.slab(at, thick, edge, 0.5)

    def columns(n):
        a, b = n - n // 2 - 2, n // 2 - 2
        line = lambda k: np.linspace(edge / 2, 1 - edge / 2, max(1, k) + 1)
        return np.concatenate([[0], line(a) / 2, [0.5], 0.5 + line(b) / 2, [1]])
    f.columns = columns
    return f


def panel(w, y0, y1, top=lambda x: 0, thick=0.05):
    """A wall of boards that looks to +z. Both sides are the same."""
    def at(x, t, lift):
        q = np.stack([x * w / 2, mix(y0, y1 + top(x), t), lift + 0 * x], -1)
        return q * K
    return board(at, thick)


def beam_wood(s):
    return grain(s, BEAM, (1, 7, 1))


carved = lambda s: 0.002 * noise(s.p * [1, 0.15, 1], 0.02, 3) + 0.004 * noise(s.p, 0.07, 6)


def walls(fig):
    quarter = lambda k: rotation(y=k * HALF)
    tone, relief = board_tone(PLANK), board_relief()
    fig.add('Wall', panel(1.13, FOOT, 2.36), (6, 1), None, tone, relief, dye=0.92, slot='coat', density=0.62, copies=[
        put(-1.1, 0, -W), put(0, 0, -W + 0.006), put(1.1, 0, -W), put(-L, 0, -W / 2, quarter(1), (1.05, 1, 1)), put(L, 0, -W / 2, quarter(1), (1.05, 1, 1))], counts=[(6, 1), (6, 1), (6, 1)], fine=0.0035)
    fig.add('Low', panel(1.13, FOOT, 1.0), (6, 2), None, board_tone(PLANK, 1), board_relief(1), dye=0.92, slot='coat', density=0.75, copies=[
        put(-1.1, 0, W - 0.02), put(0, 0, W - 0.014), put(1.1, 0, W - 0.02), put(-L, 0, W / 2, quarter(1), (1.05, 1.09, 1)), put(L, 0, W / 2, quarter(1), (1.05, 1.09, 1))], counts=[(6, 1), (6, 1), (6, 1)], fine=0.0035)
    # The gable, with a heart of felt.
    slope = lambda x: 1.17 * (1 - np.abs(x)) + 0.02

    def heart(s):
        q = s.p / K
        x, y = q[..., 0] / 0.27, (q[..., 1] - 2.8) / 0.27
        return np.hypot(x, y) - HEART(np.arctan2(x, y))
    g = board_tone(PLANK, 2)
    fig.add('Gable', panel(2 * W, 2.3, 2.32, slope), (8, 3), None, lambda s: mix(rgb(RED) * (1 + 0.12 * noise(s.p, 0.01, 3))[..., None], g(s), smooth(-0.03, 0.03, heart(s))[..., None]),
            lambda s: board_relief(2)(s) + 0.008 * smooth(0.04, -0.06, heart(s)), dye=lambda s: 0.92 * smooth(-0.03, 0.03, heart(s)), slot='coat', density=0.7,
            copies=[put(-L, 0, 0, quarter(-1)), put(L, 0, 0, quarter(1))], counts=[(10, 3), (6, 1), (6, 1)])
    post = half(lathe([[FOOT, 0.0], [FOOT, 0.08], [0.6, 0.085], [1.4, 0.074], [2.42, 0.08], [2.42, 0.0]], lambda p, a, v: p + 0.02 * np.stack([noise(p, 0.8, 4), 0 * a, noise(p, 0.8, 5)], -1), squash=7))
    lying = rotation(x=HALF)
    fig.add('Post', post, (8, 4), None, beam_wood, carved, density=0.7, copies=[
        *(put(x, 0, z, rotation(y=x + z)) for x in (-L, L) for z in (W, -W)),
        *(put(x, 2.38, -0.9, lying, (1.05, 0.72, 1.05)) for x in (-L - 0.02, L + 0.02)),
        put(-1.235, 2.3, W, rotation(z=-HALF), (0.8, 1.19, 0.8))], counts=[(8, 4), (5, 1), (4, 1)])
    brace = half(tube([[0, 1.7, 0], [0.2, 1.98, 0], [0.55, 2.24, 0]], 0.045))
    fig.add('Brace', brace, (5, 3), None, beam_wood, carved, density=0.6, copies=[put(-L, 0, W), put(L, 0, W, rotation(y=np.pi))], levels=(0, 1), counts=[(5, 3), (4, 1), (4, 1)])


# The roof.

def over(t):
    """The height and the place across the booth of the roof at the share `t` of the way from the front eave to the back one."""
    x = np.abs(t * 2 - 1)
    z = (1 - 2 * t) * (W + 0.5)
    # The ridge is round, because snow lies on it.
    return 3.6 - 1.42 * np.sqrt(x * x + 0.006) + 0.1 + 0.05 * np.sin(x * np.pi), z


def sagging(p):
    s = p[..., 0]
    q = np.array(p)
    q[..., 1] += -0.2 * (1 - (s / 2.0) ** 2) * smooth(2.0, 3.5, p[..., 1]) + 0.045 * np.sin(s * 2.1 + 0.6) * smooth(3.0, 2.2, p[..., 1])
    return q


def roof(fig):
    booth = only('Booth')
    wide = L + 0.34

    def under(x, t, lift):
        y, z = over(t)
        return sagging(np.stack([x * wide, y - 0.17 + lift * 0.6, z + lift * np.sign(0.5 - t) * 0.6], -1)) * K
    fig.add('Roof', parts.slab(under, 0.05, 0.02, 0.5), (8, 8), booth, board_tone(BEAM, 3, False, 0.24), board_relief(3, False, 0.24), density=0.42, counts=[(8, 8), (6, 4), (4, 2)])

    def lobes(s, k):
        return np.sin(s * 3.1 + k) * 0.5 + np.sin(s * 5.7 + 2 * k) * 0.35 + np.sin(s * 11.3 + k) * 0.2

    def white(x, t, lift):
        t = np.asarray(t, float)
        s = x * (wide + 0.09)
        k = np.where(t < 0.5, 0.4, 2.2)
        # The snow hangs over the eaves in lobes, and it is thickest in the middle of each side.
        end = smooth(0.12, 0.0, np.minimum(t, 1 - t))
        far = np.abs(t * 2 - 1)
        y, z = over(mix(0.5, t, 1.035 + 0.0 * s))
        fat = 0.03 + (0.19 + 0.09 * np.sin(far * np.pi) + 0.07 * layers(np.stack([s, 0 * s, z], -1), 0.75, 9)) * smooth(0.0, 0.05, np.minimum(t, 1 - t)) + 0.05
        # `lift` goes from the lower to the upper side, and the edge between them is round.
        up = mix(-0.03, fat, np.clip(lift / 0.05 , 0, 1))
        y = y - 0.05 + up - end * (0.05 + 0.15 * np.maximum(0, lobes(s, k)))
        z = z + np.sign(z) * (0.45 * up * far + end * 0.05 * lobes(s, k + 1))
        s = s + 0.05 * np.sign(x) * np.abs(x) ** 8 * lobes(t * 6, 3)
        return sagging(np.stack([s, y, z], -1)) * K
    fig.add('Snow', parts.slab(white, 0.05, 0.03, 0.72), (18, 16), booth, lambda s: 0.5 * snow(s, 0.35), lambda s: 0.005 * layers(s.p, 0.09, 5) + 0.0015 * noise(s.p, 0.01, 3), density=0.45, counts=[(18, 16), (9, 8), (6, 5)])

    # A border of felt with round teeth looks out below the snow at all four edges.
    def teeth(long, n, deep):
        def at(x, t, lift):
            drop = deep * (0.45 + 0.55 * np.sqrt(np.abs(np.sin((x + 1) / 2 * n * np.pi))))
            return np.stack([x * long / 2, -t * drop, lift + 0.012 * np.sin(x * 21) * t], -1) * K
        return at
    trim = lambda s: wool.hues(rgb(CLOTH), s.p, 0.12)
    stitched = lambda s: 0.0035 * smooth(0.06, 0.0, np.abs(s.v - 0.25)) * (np.sin(s.u * 500) > 0) + 0.0012 * noise(s.p, 0.008, 3)

    def sag_line(long, z, side):
        flat = teeth(long, 15, 0.17)

        def at(x, t, lift):
            p = flat(x, t, lift) / K
            y, _ = over(0.0)
            return sagging(np.stack([p[..., 0], y - 0.13 + p[..., 1], z + side * p[..., 2]], -1)) * K
        return at
    for k, side in enumerate((1, -1)):
        fig.add(f'Trim{k}', parts.slab(sag_line(2 * wide + 0.02, side * (W + 0.53), side), 0.016, 0.02, 0.5), (30 if side > 0 else 16, 2), booth, trim, stitched, dye=1.0, slot='hat', density=0.6, levels=(0, 1) if side > 0 else (0,), counts=[(32, 2), (16, 1), (4, 1)], fibres=fur(1500, 0.012, 0.0008))

    def barge(x, t, lift):
        a = (x + 1) / 2
        y, z = over(a)
        drop = 0.05 + 0.13 * t * (0.5 + 0.5 * np.sqrt(np.abs(np.sin(a * 12 * np.pi))))
        return sagging(np.stack([wide + 0.02 + lift, y - 0.06 - drop, z], -1)) * K
    fig.add('Barge', parts.slab(barge, 0.03, 0.02, 0.5), (24, 2), booth, trim, stitched, dye=1.0, slot='hat', density=0.6, both=True, counts=[(26, 2), (12, 1), (6, 1)])

    r = np.random.default_rng(4)
    ice = half(lathe([[0.0, 0.022], [-0.1, 0.017], [-0.22, 0.009], [-0.3, 0.0]]))
    spots = [put(s, 2.13 - 0.03 * r.random(), W + 0.57, rotation(y=s), (1, z, 1)) for s, z in zip(np.linspace(-1.9, 1.9, 15) + r.uniform(-0.09, 0.09, 15), r.uniform(0.25, 1.0, 15) ** 1.5)]
    fig.add('Ice', ice, (5, 3), None, '#c9dcf2', None, flags=GLOSS, copies=spots, levels=(0, 1), thins=True, density=0.4, counts=[(5, 2), (3, 1), (3, 1)])


# Cloth.

STRIPES = 11


def awning(fig):
    def at(x, t, lift):
        s = x * (L + 0.06)
        cell = (x + 1) / 2 * STRIPES
        fall = np.clip(t / 0.72, 0, 1)
        hang = np.clip((t - 0.72) / 0.28, 0, 1)
        # The cloth sinks between its poles and has soft folds near the free edge.
        dip = 0.05 * np.sin(fall * np.pi) + 0.02 * np.cos(cell * TURN / 2) * fall
        tooth = 0.16 + 0.09 * np.sqrt(np.abs(np.sin(cell * np.pi)))
        y = mix(2.2, 1.95, fall) - dip - hang * tooth
        z = W + mix(0.08, 0.74, fall) + 0.035 * hang * np.sin(cell * np.pi * 2 + 0.5) + lift * np.where(hang > 0, 1.0, 0.3)
        return np.stack([s, y + lift * np.where(hang > 0, 0.0, 1.0) + 0.012 * noise(np.stack([s, y, z], -1), 0.4, 2), z], -1) * K

    def stripe(s):
        x = np.where(s.u < 0.5, s.u * 2, 2 - s.u * 2)
        return smooth(-0.04, 0.04, np.sin(x * STRIPES * np.pi))
    tone = lambda s: wool.hues(mix(rgb(CREAM), rgb(CLOTH), stripe(s)[..., None]), s.p, 0.1)
    weave = lambda s: 0.001 * np.sin(s.u * 2400) * np.sin(s.v * 380) + 0.003 * np.abs(noise(s.p, 0.11, 7)) + 0.002 * smooth(0.02, 0.0, np.abs(s.v - 0.96)) + 0.0035 * smooth(0.012, 0.0, np.abs(s.v - 0.72))
    fig.add('Awning', parts.slab(at, 0.018, 0.01, 0.5), (46, 6), only('Booth'), tone, weave, dye=stripe, slot='cloth', density=0.85, counts=[(46, 6), (24, 3), (8, 2)], fibres=fur(5000, 0.012, 0.0007, 0.95))


def counter(fig):
    booth = only('Booth')

    def plate(w, y, z, d, thick):
        def at(x, t, lift):
            q = np.stack([x * w, y + lift + 0.01 * np.sin(x * 4 + 1), z + (0.5 - t) * d + 0.012 * noise(np.stack([x * 3, 0 * x, 0 * x], -1), 0.5, 3)], -1)
            return q * K
        return board(at, thick, 0.01)
    top, edge = board_tone('#9c6a3c', 5, False, 0.22), board_relief(5, False, 0.22)
    fig.add('Counter', plate(L + 0.14, 1.015, W - 0.11, 0.68, 0.075), (8, 3), booth, top, edge, density=0.8, counts=[(10, 4), (6, 3), (6, 3)])
    fig.add('Shelf', plate(L - 0.08, 1.57, -W + 0.2, 0.32, 0.045), (6, 2), booth, top, edge, density=0.5, levels=(0, 1), counts=[(6, 3), (6, 1), (4, 1)])

    # A knitted runner with a border of stars hangs over the counter.
    rows = ['...........', '.....o.....', '..o.ooo.o..', '...o.o.o...', '.oo.o.o.oo.', 'oooo...oooo', '.oo.o.o.oo.', '...o.o.o...', '..o.ooo.o..', '.....o.....', '...........', 'o.o.o.o.o.o']

    def runner(x, t, lift):
        s = x * 1.32
        bend = np.clip(t / 0.35, 0, 1)
        fall = np.clip((t - 0.35) / 0.65, 0, 1)
        z = W + mix(-0.12, 0.25, bend) + 0.022 * fall * np.sin(s * 5 + 0.7) + lift * smooth(0.25, 0.4, t)
        y = 1.062 - 0.42 * fall - 0.03 * smooth(0.25, 0.42, t) + 0.015 * np.sin(s * 3.3) * fall + lift * smooth(0.4, 0.25, t)
        return np.stack([s, y, z], -1) * K
    count = 150
    cell = lambda s: (np.where(s.u < 0.5, s.u * 2, 2 - s.u * 2) * count, s.v * s.long / (s.around / 2 / count) / 0.8)
    pattern = lambda s: wool.chart(rows, *cell(s)).astype(float)
    fig.add('Runner', parts.slab(runner, 0.028, 0.02, 0.5), (18, 5), booth, lambda s: wool.hues(mix(rgb(CLOTH), rgb('#dccda9'), pattern(s)[..., None]), s.p, 0.1), lambda s: wool.knit(*cell(s)) * 1.3, dye=lambda s: 1 - pattern(s), slot='cloth', density=1.0, counts=[(18, 5), (9, 3), (5, 2)])

    # A garland of fir with berries and a bow along the front eave, between the lamps.
    x = np.linspace(-L, L, 43)
    line = np.stack([x * 1.08, 2.1 - 0.09 * np.abs(np.sin((x + L) / (2 * L) * 4 * np.pi)), 0 * x + W + 0.64], -1) * K
    needles = lambda s: mix(rgb('#1f4d33'), rgb(FIR), (0.5 + 0.5 * noise(s.p, 0.02, 4))[..., None])
    side = fur(16000, 0.05, 0.0024, 0.15, None, 0.9, 0.35)
    fig.add('Garland', tube(line, 0.035), (5, 24), booth, needles, lambda s: 0.008 * noise(s.p, 0.02, 5), density=0.8, fibres=side, open_cage=1.8, levels=(0, 1), counts=[(6, 27), (4, 13), (3, 6)])
    r = np.random.default_rng(6)
    for k in range(1, 42, 2):
        for way in (-1, 1):
            go = unit(vec(0.75 * way, r.uniform(-0.7, 0.35), r.uniform(0.3, 0.8)))
            foot = line[k] + [0, 0, 0.012]
            points = np.stack([foot, foot + go * 0.045, foot + go * 0.09 - [0, 0.008, 0]])
            fig.lock(points, np.tile(vec(0, 0.3, 1), (3, 1)), 0.055, rgb(FIR) * r.uniform(0.7, 1.2), booth)
    spots = [placed(line[k] + [r.uniform(-0.01, 0.01), r.uniform(-0.03, 0.0), 0.035 + r.uniform(0, 0.01)]) for k in range(2, 42, 3)]
    fig.add('Berry', ball((0, 0, 0), 0.019), (6, 4), None, RED, flags=GLOSS, copies=[(m, 'Booth') for m in spots], levels=(0, 1), density=0.5, counts=[(6, 4), (4, 2), (3, 2)])


# Goods. Each kind stands on a board of 0.66 m.

def cookie(outline, thick, puff=0.5, pinch=0.0):
    """A flat thing that stands up. `outline(a)` is its radius at an angle from the top."""
    def f(u, v):
        a = (np.asarray(u, float) - 0.5) * TURN
        v = np.asarray(v, float)
        # From the middle of the back over the edge to the middle of the front.
        side = np.cos(v * np.pi)
        share = np.where(np.abs(v - 0.5) < 0.12, 1 - puff * 0.12 * (np.abs(v - 0.5) / 0.12) ** 2, (0.5 - np.abs(v - 0.5)) / 0.38 * (1 - puff * 0.12))
        r = outline(a) * share
        z = -np.sign(side) * thick / 2 * np.sqrt(np.clip(1 - share ** (6 - 4 * puff), 0, 1))
        return np.stack([np.sin(a) * r, np.cos(a) * r, z], -1)
    return f


def polar(points):
    """The radius at each angle of an outline of points [x, y], from the top to the right and around."""
    p = np.array(points, float)
    q = np.vstack([p, p[:1]])
    line = np.concatenate([a + (b - a) * np.linspace(0, 1, 40, endpoint=False)[:, None] for a, b in zip(q[:-1], q[1:])])
    a, r = np.arctan2(line[:, 0], line[:, 1]), np.hypot(line[:, 0], line[:, 1])
    order = np.argsort(a)
    a, r = a[order], r[order]
    soft = lambda x: np.interp(x, np.concatenate([a - TURN, a, a + TURN]), np.tile(r, 3))
    return lambda x: np.mean([soft(x + d) for d in np.linspace(-0.09, 0.09, 7)], 0)


HEART = polar([(0, 0.62), (0.3, 0.95), (0.7, 0.98), (0.98, 0.62), (0.9, 0.12), (0.5, -0.45), (0, -0.98), (-0.5, -0.45), (-0.9, 0.12), (-0.98, 0.62), (-0.7, 0.98), (-0.3, 0.95)])
MAN = polar([(0, 1.0), (0.26, 0.9), (0.3, 0.62), (0.2, 0.42), (0.75, 0.36), (0.8, 0.1), (0.34, 0.02), (0.3, -0.25), (0.55, -0.9), (0.24, -0.98), (0, -0.42), (-0.24, -0.98), (-0.55, -0.9), (-0.3, -0.25), (-0.34, 0.02), (-0.8, 0.1), (-0.75, 0.36), (-0.2, 0.42), (-0.3, 0.62), (-0.26, 0.9)])
MITTEN = polar([(0, 1.0), (0.32, 0.86), (0.44, 0.5), (0.44, 0.22), (0.74, 0.42), (0.86, 0.28), (0.7, -0.02), (0.42, -0.4), (0.4, -0.95), (-0.4, -0.95), (-0.42, -0.4), (-0.46, 0.4), (-0.32, 0.86)])
STAR = lambda a: 0.72 + 0.26 * np.cos(a * 5)


def spot_of(fig, name, x, y, z, turn=0.0, lean=0.0):
    at = fig.joints[name]
    return placed(at + [x, y, z], rotation(y=turn) @ rotation(x=lean))


def tray(fig, name, colour='#7d5432'):
    """The board below the goods, with a low edge at the back."""
    plate = board(lambda x, t, lift: np.stack([x * 0.33, 0.012 + lift, (0.5 - t) * 0.3], -1), 0.022, 0.02)
    fig.add(name + 'Tray', moved(plate, spot_of(fig, name, 0, 0, 0)), (4, 1), only(name), lambda s: grain(s, colour, (6, 1, 1)), None, density=0.5, levels=(0, 1), counts=[(6, 3), (6, 1), (4, 1)])


def iced(outline, size, dough='#a4602c', extra=None):
    """Gingerbread with a line of icing along its edge and dots of it inside."""
    def ice(s):
        a, share = (s.u - 0.5) * TURN, np.abs(s.v - 0.5) / 0.5
        front = s.v > 0.5
        r = (1 - np.clip(share, 0, 1)) / 0.76
        wavy = 0.8 + 0.035 * np.sin(a * 26)
        line = smooth(0.075, 0.04, np.abs(r - wavy))
        dot = extra(a, r * outline(a)) if extra else 0
        return front * np.maximum(line, dot)
    tone = lambda s: mix(rgb(dough) * (1 + 0.16 * noise(s.p, 0.02, 3) + 0.1 * noise(s.p, 0.005, 4))[..., None], rgb('#fff6ea'), ice(s)[..., None])
    return tone, lambda s: 0.0055 * ice(s) + 0.0012 * noise(s.p, 0.006, 5)


def dots_at(points, size):
    def f(a, r):
        x, y = np.sin(a) * r, np.cos(a) * r
        return np.max([smooth(size, size * 0.7, np.hypot(x - p, y - q)) for p, q in points], 0)
    return f


def gingerbread(fig):
    b = only('Ginger')
    tray(fig, 'Ginger')
    items = [('Heart', HEART, 0.115, -0.2, 0.05, 0.15, dots_at([(0, 0.25), (0.35, 0.5), (-0.35, 0.5), (0.0, -0.3)], 0.1)), ('Man', MAN, 0.15, 0.03, -0.02, -0.1, dots_at([(0.1, 0.72), (-0.1, 0.72), (0, 0.2), (0, -0.05), (0, 0.55)], 0.055)), ('Star', STAR, 0.115, 0.23, 0.06, -0.2, dots_at([(0.38 * np.sin(k * TURN / 5), 0.38 * np.cos(k * TURN / 5)) for k in range(5)], 0.08))]
    for name, outline, size, x, z, turn, extra in items:
        tone, relief = iced(outline, size, extra=extra)
        low = min(np.cos(a) * outline(a) for a in np.linspace(-np.pi, np.pi, 90)) * size
        fig.add('Ginger' + name, moved(lambda u, v, o=outline, r=size: cookie(o, 0.13 * 0.115 / r * 1.6)(u, v) * r, spot_of(fig, 'Ginger', x, 0.022 - low, z, turn, -0.22)), (30, 4), b, tone, relief, density=1.5, counts=[(34, 5), (16, 3), (9, 3)])
    # A pile of round ones with icing in front.
    for k, (x, z, high) in enumerate(((-0.06, 0.11, 1.0), (0.12, 0.1, 0.62))):
        rings = lambda s: 0.004 * np.abs(np.sin(s.v * 9 * np.pi))
        body = lathe([[0, 0.0], [0, 0.05], [0.03 * high, 0.056], [0.07 * high, 0.052], [0.1 * high, 0.047], [0.108 * high, 0.0]])
        fig.add(f'GingerPile{k}', moved(body, spot_of(fig, 'Ginger', x, 0.02, z)), (10, 4), b, lambda s: mix(rgb('#8f4f26') * (1 + 0.15 * noise(s.p, 0.01, 3))[..., None], rgb('#fff6ea'), smooth(0.8, 0.84, s.v + 0.03 * np.sin(s.u * TURN * 6))[..., None]), rings, density=1.0, levels=(0, 1), counts=[(10, 4), (6, 3), (4, 2)])


def mittens(fig):
    b = only('Mittens')
    tray(fig, 'Mittens')
    rows = ['........', '...o....', '..ooo...', '.oo.oo..', 'oo.o.oo.', '.oo.oo..', '..ooo...', '...o....']
    for k, (x, z, turn, main, other, flip) in enumerate(((-0.23, 0.02, 0.2, RED, '#fff1d2', 1), (-0.045, -0.03, -0.1, '#2c6e8a', '#fff1d2', -1), (0.13, 0.03, -0.15, '#e0a030', '#8a2f45', 1))):
        size = 0.13

        def cell(s, n=26):
            q = (s.p - fig.joints['Mittens']) @ rotation(y=turn)
            return (q[..., 0] + 3) / (0.24 / n), (q[..., 1] + 0) / (0.24 / n) / 0.82
        cuff = lambda s: smooth(-0.56, -0.6, np.cos((s.u - 0.5) * TURN) * MITTEN((s.u - 0.5) * TURN) * (1 - np.abs(s.v - 0.5) * 1.3))

        def tone(s, main=main, other=other, cell=cell, cuff=cuff):
            y = s.p[..., 1]
            low = y < 0.075
            mark = wool.chart(rows, *cell(s))
            return wool.hues(np.where(low[..., None], np.where((np.floor(y / 0.012) % 2 == 0)[..., None], rgb(main), rgb(other)), np.where(mark[..., None], rgb(other), rgb(main))), s.p, 0.1)

        def relief(s, cell=cell):
            c = cell(s)
            low = s.p[..., 1] < 0.075
            return np.where(low, 0.005 * np.abs(np.sin(c[0] * np.pi / 2)), wool.knit(*c) * 1.4)
        shape = lambda u, v, flip=flip: cookie(MITTEN, 0.42, 1.0)(u, v) * [flip * size, size, size]
        fig.add(f'Mitten{k}', moved(shape, spot_of(fig, 'Mittens', x, 0.022 + 0.93 * size, z, turn, -0.14)), (22, 6), b, tone, relief, density=1.5, inside=flip > 0, counts=[(22, 6), (11, 4), (7, 3)], fibres=fur(900, 0.01, 0.0007))
    # A hat with a pompon.
    m = spot_of(fig, 'Mittens', 0.265, 0.02, 0.0)
    hat = lathe([[0, 0.0], [0.0, 0.062], [0.012, 0.074], [0.05, 0.073], [0.056, 0.066], [0.11, 0.06], [0.155, 0.034], [0.17, 0.0]])
    fig.add('MittensHat', moved(hat, m), (12, 6), b, lambda s: wool.hues(np.where((s.v < 0.52)[..., None], rgb('#f3e6d0'), np.where((np.sin(s.v * 60) > 0)[..., None], rgb('#3f7a56'), rgb('#f3e6d0'))), s.p, 0.1), lambda s: np.where(s.v < 0.52, wool.rib(s.u * 48, s.v * 26), wool.knit(s.u * 40, s.v * 30) * 1.2), density=1.2, counts=[(12, 6), (7, 4), (5, 3)])
    parts.pompon(fig, 'MittensPom', fig.joints['Mittens'] + vec(0.265, 0.205, 0), 0.034, b, RED, levels=(0, 1))


def candles(fig):
    b = only('Candles')
    tray(fig, 'Candles')
    kinds = [(-0.25, 0.02, 0.2, 0.045, '#c5283a'), (-0.12, -0.04, 0.27, 0.036, '#f3e2bf'), (0.0, 0.05, 0.13, 0.055, '#2f7a56'), (0.13, -0.03, 0.23, 0.04, '#e2a83c'), (0.25, 0.03, 0.16, 0.048, '#f3e2bf')]
    for k, (x, z, high, r, colour) in enumerate(kinds):
        wax = lathe([[0, 0.0], [0, r * 1.02], [0.01, r], [high - 0.01, r * 0.97], [high, r * 0.86], [high - 0.008, r * 0.55], [high - 0.012, 0.0]], lambda p, a, v, k=k: p * (1 + 0.035 * np.sin(a * 2 + k) * v)[..., None] ** [1, 0, 1])

        def drips(s, k=k):
            long = 0.52 + 0.17 * np.sin(s.u * TURN * 3 + k) + 0.13 * np.sin(s.u * TURN * 7 + 2 * k)
            return 0.006 * smooth(long - 0.03, long + 0.03, s.v) * (0.55 + 0.45 * np.abs(np.sin(s.u * TURN * 3.5 + k))) + 0.0012 * noise(s.p, 0.02, k)
        glow = lambda s, c=colour: mix(rgb(c), rgb('#fff0c8'), (0.55 * smooth(0.55, 1.0, s.v))[..., None])
        m = spot_of(fig, 'Candles', x, 0.022, z)
        fig.add(f'Candle{k}', moved(wax, m), (10, 5), b, glow, drips, density=1.0, counts=[(12, 6), (7, 3), (5, 2)])
        flame = lathe([[high - 0.012, 0.004], [high + 0.012, 0.012], [high + 0.03, 0.013], [high + 0.052, 0.007], [high + 0.075, 0.0]], lambda p, a, v: p + np.stack([0.006 * np.sin(v * 3), 0 * a, 0 * a], -1))
        fig.add(f'CandleFlame{k}', moved(flame, m), (6, 4), b, lambda s: mix(rgb('#ff9a35'), rgb('#ffe9a0'), smooth(0.7, 0.2, s.v)[..., None]), None, flags=GLOW, density=0.4, counts=[(6, 4), (4, 3), (3, 2)])


def toys(fig):
    b = only('Toys')
    tray(fig, 'Toys')
    at = lambda x, y, z, turn=0.0, lean=0.0: spot_of(fig, 'Toys', x, y, z, turn, lean)
    # A drum with cords.
    drum = lathe([[0, 0.0], [0, 0.082], [0.02, 0.085], [0.022, 0.078], [0.098, 0.078], [0.1, 0.085], [0.12, 0.082], [0.12, 0.0]])

    def zigzag(s):
        y = s.p[..., 1] - 0.022
        a = (s.u * 9) % 1
        return smooth(0.09, 0.05, np.abs(np.abs(a * 2 - 1) - (y - 0.022) / 0.076)) * (y > 0.022) * (y < 0.098)
    skin = lambda s: s.v > 0.84
    fig.add('Drum', moved(drum, at(-0.23, 0.022, 0.0)), (14, 6), b, lambda s: mix(np.where(skin(s)[..., None], rgb('#f6ead2'), np.where((np.abs(s.p[..., 1] - 0.082) < 0.0375)[..., None], rgb('#2c6e8a'), rgb(RED))), rgb(GOLD), zigzag(s)[..., None]), lambda s: 0.003 * zigzag(s), density=1.2, counts=[(14, 7), (8, 5), (6, 4)])
    # Three päkapikk dolls that fit in each other.
    for k, (x, z, size, coat) in enumerate(((-0.07, -0.02, 1.0, RED), (0.045, 0.03, 0.74, '#3f7a56'), (0.13, 0.05, 0.54, '#e0a030'))):
        body = lathe([[0, 0.0], [0, 0.05], [0.05, 0.064], [0.1, 0.052], [0.125, 0.045], [0.16, 0.047], [0.185, 0.036], [0.215, 0.018], [0.25, 0.0]])

        def tone(s, coat=coat, size=size, k=k):
            y = (s.p[..., 1] - 0.022) / size
            a = (s.u - 0.5) * TURN
            face = np.hypot(a / 0.85, (y - 0.145) / 0.026) < 1
            beard = (np.hypot(a / 0.9, (y - 0.112) / 0.034) < 1)
            eye = np.hypot((np.abs(a) - 0.3) / 0.11, (y - 0.152) / 0.0045) < 1
            cheek = np.hypot((np.abs(a) - 0.5) / 0.17, (y - 0.14) / 0.006) < 1
            nose = np.hypot(a / 0.15, (y - 0.14) / 0.006) < 1
            c = np.where((np.abs(y - 0.03) < 0.006)[..., None], rgb(GOLD), rgb(coat))
            for where, tint in ((y > 0.165, rgb(RED if k else '#2c6e8a')), (np.abs(y - 0.168) < 0.006, rgb('#fff1d2')), (face, rgb('#f3c79c')), (beard, rgb('#fbf3e4')), (cheek & face, rgb('#e58a72')), (nose, rgb('#d9694f')), (eye, rgb(INK))):
                c = np.where(np.asarray(where)[..., None], tint, c)
            return c
        fig.add(f'Doll{k}', moved(lambda u, v, f=body, size=size: f(u, v) * size, at(x, 0.022, z)), (14, 8), b, tone, lambda s: 0.0008 * noise(s.p, 0.02, 4), density=1.7, counts=[(14, 9), (8, 6), (5, 4)])
    # A ball of two colours, and a wooden star.
    fig.add('ToyBall', moved(ball((0, 0, 0), 0.06), at(0.245, 0.08, 0.04, 0.3, 0.5)), (14, 8), b, lambda s: np.where(((s.u * 8) % 2 < 1)[..., None], rgb(RED), rgb('#fff1d2')), lambda s: -0.002 * smooth(0.05, 0.0, np.abs((s.u * 8) % 1 - 0.5) * -1 + 0.5), density=1.0, counts=[(12, 7), (7, 4), (5, 3)])
    fig.add('ToyStar', moved(lambda u, v: cookie(STAR, 0.26)(u, v) * 0.1, at(0.2, 0.115, -0.1, -0.1, -0.12)), (20, 4), b, lambda s: grain(s, GOLD, (1, 5, 1)), lambda s: 0.001 * noise(s.p, 0.01, 2), density=0.7, levels=(0, 1), counts=[(20, 4), (10, 2), (6, 2)])
