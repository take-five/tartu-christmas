"""The festive porch in which the bear is stuck, in half its size: two striped posts, a small roof with snow, a garland of fir with bulbs, two lanterns, and a painted room behind the opening.
Its back is flat and goes to the wall of a house. Its bones are in src/globe/path/scenes/bones.js."""
import numpy as np
import parts
import wool
from kit import GLOSS, GLOW, METAL, TURNING
from parts import fur, only
from shape import TURN, ball, lathe, layers, mix, moved, noise, placed, rgb, rotation, smooth, spline, tube, unit, vec

WOOD, DARK, CREAM, RED, GOLD, FIR = '#9a5f38', '#5f3520', '#f3e6cc', '#b3262f', '#e6b040', '#2f5f3c'
# The middle of a post, the plane of the posts and the height of the beam. The bear is wider than the opening.
POST, FRONT, HIGH = 0.3, 0.33, 1.12
SNOW = '#f3f6ff'


def grain(way=1, base=WOOD):
    def f(s):
        q = s.p * np.where(np.arange(3) == way, 0.12, 1.0)
        return wool.hues(rgb(base) * (1 + 0.2 * noise(q, 0.012, 3) + 0.12 * noise(q, 0.03, 8))[..., None], s.p, 0.06)
    return f


def plate(at, across, up, wide, high, thick=0.02, warp=None):
    """A flat board with its middle at the lower edge. `across` and `up` are directions, and the outside is on the side of across x up."""
    at, across, up = np.asarray(at, float), unit(np.asarray(across, float)), unit(np.asarray(up, float))
    out = np.cross(across, up)

    def f(x, t, lift):
        w = wide(t) if callable(wide) else wide
        h = high(x) if callable(high) else high
        p = at + across * (x * w)[..., None] + up * (t * h)[..., None] + out * (lift - thick)[..., None]
        return warp(p) if warp else p
    return parts.slab(f, thick, 0.02)


def give(p):
    """The middle of a post moves with its bone, and both ends stay."""
    k = np.sin(np.clip(p[:, 1] / HIGH, 0, 1) * np.pi) ** 1.2
    side = np.where(p[:, 0] > 0, 1.0, 0.0)
    return {'LPost': k * side, 'RPost': k * (1 - side), 'Frame': 1 - k}


def make(fig):
    fig.most = 14000
    room(fig)
    posts(fig)
    roof(fig)
    garland(fig)
    lanterns(fig)


def room(fig):
    """What the opening shows: a warm room as on the scenery of a theatre."""
    frame = only('Frame')

    def painted(s):
        x, y = s.p[..., 0], s.p[..., 1]
        n = noise(s.p, 0.05, 2)
        paper = mix(rgb('#d9893f'), rgb('#e9a552'), (np.abs(((x * 16) % 1) - 0.5) < 0.24)[..., None] * 1.0)
        # A lamp hangs in the room, and its light becomes weaker to the sides.
        light = 0.42 + 1.0 * np.exp(-((x - 0.02) ** 2 + (y - 0.78) ** 2) / 0.075)
        col = paper * light[..., None]
        wood = rgb('#8a4a26') * (0.8 + 0.3 * (np.abs(((x * 14) % 1) - 0.5) < 0.43))[..., None] * (0.6 + 0.5 * light)[..., None]
        col = np.where((y < 0.34)[..., None], wood, col)
        col = np.where(((y > 0.335) & (y < 0.36))[..., None], rgb('#c98a4c'), col)
        shade = (np.abs(x - 0.02) < 0.028 + 0.7 * (0.845 - y)) & (y > 0.79) & (y < 0.845)
        col = np.where(shade[..., None], rgb('#fff0b8') * 1.3, col)
        col = np.where(((np.abs(x - 0.02) < 0.0035) & (y >= 0.845))[..., None], rgb('#3a2018'), col)
        # A scarf on a hook, and a picture with a heart.
        scarf = (np.abs(x - 0.125 - 0.006 * np.sin(y * 40)) < 0.02) & (y > 0.42) & (y < 0.68)
        col = np.where(scarf[..., None], np.where((((y * 22) % 1) < 0.5)[..., None], rgb(RED), rgb(CREAM)) * 0.85, col)
        px, py = x + 0.14, y - 0.66
        col = np.where(((np.abs(px) < 0.052) & (np.abs(py) < 0.062))[..., None], rgb(GOLD) * 0.8, col)
        col = np.where(((np.abs(px) < 0.041) & (np.abs(py) < 0.051))[..., None], rgb(CREAM) * 0.85, col)
        heart = (px / 0.026) ** 2 + ((py + 0.004) / 0.026 - 0.75 * np.sqrt(np.abs(px) / 0.026)) ** 2 < 1
        col = np.where(heart[..., None], rgb(RED), col)
        return np.clip(col * (1 + 0.06 * n)[..., None], 0, 1)
    fig.add('Room', plate((0, 0, 0.018), (1, 0, 0), (0, 1, 0), 0.34, HIGH + 0.06, 0.012), (8, 2), frame, painted, flags=TURNING, density=0.8, counts=[(8, 2), (5, 1), (5, 1)], open_cage=0.8)
    # The two sides have boards that go up, and people see them from both sides.
    for s, side in ((1, 'L'), (-1, 'R')):
        lines = lambda q: -0.004 * np.exp(-((((q.p[..., 2] * 15) % 1) - 0.5) / 0.05) ** 2)
        fig.add('Side' + side, plate((0.332 * s + 0.01, 0, FRONT / 2), (0, 0, -1), (0, 1, 0), FRONT / 2, HIGH + 0.135, 0.02), (8, 2), frame, grain(1, '#2f6f66'), lines, density=0.55, counts=[(8, 2), (5, 1), (5, 1)], open_cage=0.8)
    fig.add('Step', plate((0, 0.034, FRONT + 0.1), (1, 0, 0), (0, 0, -1), 0.385, FRONT + 0.09, 0.04), (8, 3), frame, grain(0), density=0.5, counts=[(8, 3), (5, 1), (5, 1)], open_cage=0.8)
    zig = lambda s: np.where((np.abs(((s.v * 7) % 1) - 0.5) < 0.2)[..., None], rgb(CREAM), rgb('#a03038'))
    fig.add('Mat', plate((0, 0.052, FRONT + 0.075), (1, 0, 0), (0, 0, -1), 0.2, 0.19, 0.018), (8, 4), frame, wool.yarn(zig, 0.07), lambda s: wool.knit(s.u * s.around / 0.0125, s.along / 0.0105, 0.005), density=0.8, counts=[(8, 4), (5, 2), (5, 1)], open_cage=0.8)


def posts(fig):
    rows = [[0.03, 0.0], [0.03, 0.058], [0.075, 0.058], [0.09, 0.05], [0.105, 0.04], [0.2, 0.0385], [0.5, 0.041], [0.9, 0.0385], [1.0, 0.039], [1.015, 0.049], [1.04, 0.053], [HIGH - 0.03, 0.056], [HIGH, 0.056], [HIGH, 0.0]]

    def striped(s):
        a = np.arctan2(s.p[..., 0] - POST, s.p[..., 2] - FRONT) / TURN
        on = (((s.p[..., 1] * 4.6 + a) % 1) < 0.5) & (s.p[..., 1] > 0.105) & (s.p[..., 1] < 1.0)
        turned = np.where(((s.p[..., 1] > 0.09) & (s.p[..., 1] < 1.015))[..., None], np.where(on[..., None], rgb(RED), rgb(CREAM)), rgb(GOLD))
        return wool.hues(turned, s.p, 0.05)
    fig.add('Post', moved(lathe(rows), placed((POST, 0, FRONT))), (14, 16), give, striped, both=True, flags=GLOSS, density=0.75, counts=[(14, 16), (9, 11), (6, 7)])
    beam = plate((0, HIGH - 0.02, FRONT + 0.035), (1, 0, 0), (0, 1, 0), 0.385, 0.1, 0.075)
    fig.add('Beam', beam, (8, 2), only('Roof'), grain(0, '#a8683c'), density=0.5, counts=[(8, 2), (5, 1), (5, 1)], open_cage=0.8)


EAVE, RIDGE, WIDE, DEEP = 1.2, 1.48, 0.47, 0.46


def slope(x, up=0.0):
    """The height of the upper side of the roof. The ends of the eaves turn up a little."""
    k = np.abs(x) / WIDE
    return RIDGE - (RIDGE - EAVE) * k + 0.05 * smooth(0.6, 1.1, k) - 0.022 * np.exp(-(k / 0.08) ** 2) + up


def roof(fig):
    mine = only('Roof')

    def board(x, t, lift):
        return np.stack([x * WIDE, slope(x * WIDE) + lift, mix(DEEP, 0.0, t)], -1)
    shingles = lambda s: 0.005 * (1 - ((s.v * 7) % 1)) + 0.002 * noise(s.p, 0.03, 3)
    fig.add('Roof', parts.slab(board, 0.026, 0.02), (22, 3), mine, grain(2, '#7a3a2a'), shingles, density=0.5, counts=[(22, 3), (12, 1), (7, 1)], open_cage=0.8)

    # The board in the gable has a round lower edge and a painted star.
    def gable(x, t, lift):
        low = HIGH + 0.075 - 0.012 * np.abs(np.sin(x * 4 * np.pi)) ** 0.7
        return np.stack([x * WIDE * 0.86, mix(low, np.maximum(low + 0.004, slope(x * WIDE * 0.86) - 0.02), t), FRONT + 0.04 + lift], -1)

    def star(s):
        x, y = s.p[..., 0], s.p[..., 1] - 1.32
        a = np.arctan2(x, y)
        r = np.hypot(x, y)
        in_ = r < 0.058 * (0.62 + 0.38 * np.cos(a * 5)) + 0.004
        dots = np.hypot(((np.abs(x) - 0.1) % 0.075) - 0.0375, s.p[..., 1] - 1.235) < 0.0095
        return np.where((in_ | dots)[..., None], rgb(GOLD), grain(0, '#2f6f66')(s))
    fig.add('Gable', parts.slab(gable, 0.022, 0.01), (26, 4), mine, star, density=0.7, counts=[(26, 4), (14, 2), (8, 1)], open_cage=0.8)

    # The front edge of the roof as a board with round teeth.
    def edge(x, t, lift):
        k = x * WIDE * 1.01
        return np.stack([k, slope(k, 0.012) - t * (0.05 + 0.02 * np.abs(np.sin(x * 7 * np.pi)) ** 0.7), DEEP + 0.004 + lift], -1)
    fig.add('Edge', parts.slab(edge, 0.016, 0.01), (46, 2), mine, lambda s: wool.hues(rgb(CREAM), s.p, 0.05), density=0.6, counts=[(46, 2), (26, 1), (12, 1)], open_cage=0.8)

    # Thick snow, which hangs over the edges.
    def snow(x, t, lift):
        k = x * (WIDE + 0.022)
        soft = np.sqrt(np.clip(1 - np.abs(x) ** 6, 0, 1)) * np.sqrt(np.clip(1 - np.abs(2 * t - 1) ** 8, 0, 1))
        thick = (0.05 + 0.018 * noise(np.stack([k, t * 0.4, 0 * k], -1), 0.12, 4)) * soft
        y = slope(k) + np.where(lift > 0.009, thick + 0.016, -0.004) + 0.03 * np.exp(-(x / 0.16) ** 2)
        return np.stack([k, y - 0.02 * smooth(0.12, 0.0, t) * (lift > 0.009), mix(DEEP + 0.03, 0.0, t)], -1)
    fluff = lambda s: rgb(SNOW) * (1 + 0.03 * layers(s.p, 0.04, 6))[..., None]
    fig.add('Blanket', parts.slab(snow, 0.02, 0.05), (28, 8), mine, fluff, lambda s: 0.004 * layers(s.p, 0.03, 6), density=0.5, counts=[(28, 8), (16, 4), (9, 2)], open_cage=2)
    r = np.random.default_rng(4)
    for i, x in enumerate(np.linspace(-0.44, 0.44, 14)):
        x, long = x + r.uniform(-0.012, 0.012), r.uniform(0.05, 0.12)
        top = vec(x, slope(x) - 0.045, DEEP + 0.018)
        fig.add(f'Icicle{i}', tube([top + [0, 0.03, 0], top - [0, long * 0.4, 0], top - [0, long, 0]], [[0, 0.0105], [0.5, 0.008], [1, 0.001]]), (6, 4), mine, lambda s: wool.hues(rgb('#dcecff'), s.p, 0.03), lambda s: 0.0012 * np.sin(s.along * 260), flags=GLOSS, density=0.4, levels=(0, 1) if i % 2 else (0, 1, 2), counts=[(6, 4), (4, 2), (3, 1)])
    # This heap falls when the bear comes out.
    at = fig.joints['Snow']
    fig.add('MovingHeap', ball(at - [0, 0.012, 0], (0.15, 0.055, 0.095)), (13, 8), only('Snow'), fluff, lambda s: 0.012 * layers(s.p, 0.06, 9), density=0.5, counts=[(13, 8), (8, 5), (6, 3)])


def garland(fig):
    """Fir around both posts and in two arcs below the beam."""
    r = np.random.default_rng(6)
    needles = lambda p: r.normal(size=p.shape)
    green = lambda s: wool.hues(rgb(FIR) * (1 + 0.5 * noise(s.p, 0.02, 3))[..., None], s.p, 0.2)
    t = np.linspace(0, 1, 60)
    turn = t * TURN * 2.6 + 0.4
    climb = np.stack([POST + np.sin(turn) * 0.052, mix(0.13, 1.03, t), FRONT + np.cos(turn) * 0.052], -1)
    fluff = fur(9000, 0.05, 0.0018, 0.35, None, 1.0, 0.35)
    fig.add('Climb', tube(climb, 0.014), (6, 40), give, green, lambda s: 0.004 * noise(s.p, 0.01, 4), both=True, fibres=fluff, density=0.7, counts=[(6, 40), (4, 22), (3, 12)])
    arcs = []
    for s in (1, -1):
        x = np.linspace(0, 1, 30)
        arcs.append(np.stack([s * mix(0.0, 0.37, x), HIGH + 0.05 - 0.075 * np.sin(np.pi * x) ** 0.9, FRONT + 0.072 + 0 * x], -1))
        fig.add('Arc' + 'LR'[s < 0], tube(arcs[-1], lambda q: 0.027 + 0.006 * np.sin(q * np.pi)), (8, 14), only('Roof'), green, lambda s: 0.008 * noise(s.p, 0.014, 4), fibres=fur(9000, 0.06, 0.002, 0.3, None, 1.0, 0.35), density=0.8, counts=[(8, 14), (5, 8), (4, 5)])
    # Loose twigs stand out of the outline.
    lines = [(climb * [k, 1, 1], vec(POST * k, 0, FRONT), give, 34) for k in (1, -1)] + [(a, None, only('Roof'), 26) for a in arcs]
    for line, axis, bones, count in lines:
        for i in range(count):
            p = line[min(len(line) - 1, int((i + r.uniform()) / count * len(line)))]
            away = unit((p - axis) * [1, 0, 1]) if axis is not None else unit(vec(0, r.uniform(-1, 0.6), r.uniform(0.2, 1)))
            way = unit(away * 0.7 + r.normal(size=3) * 0.55)
            k = np.linspace(0, 1, 4)[:, None]
            fig.lock(p + way * k * r.uniform(0.045, 0.075) + vec(0, -0.012, 0) * k ** 2, np.broadcast_to(unit(np.cross(way, r.normal(size=3))), (4, 3)), 0.03, rgb(FIR) * r.uniform(0.9, 1.7), bones, levels=(0, 1) if i % 3 else (0, 1, 2))
    spots = [(climb[k] * [s, 1, 1], vec(POST * s, 0, FRONT), give) for s in (1, -1) for k in (7, 19, 31, 43, 55)] + [(a[k], None, only('Roof')) for a in arcs for k in (5, 13, 21, 28)]
    for i, (p, axis, bones) in enumerate(spots):
        out = unit((p - axis) * [1, 0, 1]) if axis is not None else vec(0, -0.35, 0.94)
        if i % 2:
            fig.add(f'Bulb{i}', ball(p + out * 0.046, (0.0145, 0.02, 0.0145)), (7, 5), bones, '#ffc766', flags=GLOW | GLOSS, density=0.4, counts=[(7, 5), (5, 3), (4, 2)])
        else:
            fig.add(f'Bauble{i}', ball(p + out * 0.042, 0.025), (9, 6), bones, (RED, GOLD, '#3f6f9a')[i // 2 % 3], flags=GLOSS, density=0.5, counts=[(9, 6), (6, 4), (4, 3)])
    at = vec(0, HIGH + 0.045, FRONT + 0.105)
    cloth = lambda s: wool.hues(rgb(RED), s.p, 0.07)
    knit = lambda s: wool.knit(s.u * s.around / 0.011, s.along / 0.0095, 0.004)
    for s in (1, -1):
        loop = [at, at + vec(0.045 * s, 0.04, 0.012), at + vec(0.105 * s, 0.045, 0.01), at + vec(0.115 * s, -0.005, 0.012), at + vec(0.055 * s, -0.02, 0.014), at]
        fig.add('Loop' + 'LR'[s < 0], tube(loop, [[0, 0.016], [0.4, 0.032], [0.6, 0.032], [1, 0.016]], flat=0.3, up=(0, 0.3, 1)), (8, 14), only('Roof'), wool.yarn(rgb(RED), 0.07), knit, density=0.9, counts=[(8, 14), (5, 8), (4, 5)])
        end = [at, at + vec(0.03 * s, -0.055, 0.012), at + vec(0.052 * s, -0.115, 0.004), at + vec(0.06 * s, -0.165, 0.01)]
        fig.add('Tail' + 'LR'[s < 0], tube(end, [[0, 0.014], [0.4, 0.024], [1, 0.028]], flat=0.25, up=(0, 0, 1)), (7, 6), only('Roof'), wool.yarn(rgb(RED), 0.07), knit, density=0.9, counts=[(7, 6), (5, 3), (4, 2)])
    fig.add('Knot', ball(at + vec(0, 0.002, 0.018), (0.023, 0.022, 0.018)), (8, 6), only('Roof'), wool.yarn(rgb(RED), 0.07), knit, density=0.9, counts=[(8, 6), (5, 4), (4, 3)])


def lanterns(fig):
    """A lantern hangs from the roof on each side, and swings when the porch shakes."""
    at = fig.joints['LLamp']
    mine = only('LLamp')
    brass = lambda s: wool.hues(rgb(GOLD), s.p, 0.07)
    fig.add('Chain', tube([at, at - vec(0, 0.055, 0)], 0.0045), (4, 2), mine, brass, both=True, flags=METAL, density=0.4, levels=(0, 1), counts=[(4, 2), (3, 1), (3, 1)])
    base = placed(at - vec(0, 0.15, 0))
    fig.add('Glass', moved(lathe([[0.0, 0.0], [0.0, 0.026], [0.03, 0.031], [0.06, 0.026], [0.06, 0.0]]), base), (8, 5), mine, '#ffcf78', both=True, flags=GLOW | GLOSS, density=0.5, counts=[(8, 5), (6, 3), (4, 2)])
    fig.add('Cap', moved(lathe([[0.058, 0.036], [0.066, 0.038], [0.09, 0.016], [0.098, 0.008], [0.1, 0.0]]), base), (8, 4), mine, brass, both=True, flags=METAL, density=0.5, counts=[(8, 4), (6, 3), (4, 2)])
    fig.add('Foot', moved(lathe([[-0.014, 0.0], [-0.01, 0.02], [0.0, 0.035], [0.006, 0.033]]), base), (8, 3), mine, brass, both=True, flags=METAL, density=0.5, counts=[(8, 3), (6, 2), (4, 1)])
    for i in range(4):
        a = i * TURN / 4 + TURN / 8
        way = vec(np.sin(a), 0, np.cos(a))
        p = at - vec(0, 0.15, 0)
        fig.add(f'Bar{i}', tube([p + way * 0.033, p + way * 0.037 + [0, 0.03, 0], p + way * 0.033 + [0, 0.062, 0]], 0.0035), (4, 3), mine, brass, both=True, flags=METAL, density=0.35, levels=(0,), counts=[(4, 3), (3, 1), (3, 1)])
