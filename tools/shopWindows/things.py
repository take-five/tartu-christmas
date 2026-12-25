"""Goods and furniture that no model of Poly Haven has. Each function takes the studio `s` and a place."""
import math

from mathutils import Matrix

WOOD, DARK_WOOD, PALE_WOOD, WHITE, BLACK, STEEL, GOLD = "#8a5f3a", "#3d281b", "#c9a877", "#eeeae2", "#1c1b1c", "#b9bcc0", "#c79a45"
RED, GREEN, CREAM = "#9e1f24", "#2f5238", "#e8dcc2"
BRIGHT = ["#a3282c", "#2f5a74", "#d9a441", "#3f6b4c", "#e6ded0", "#6b3a5a", "#c4622d", "#26364f", "#8fa7a0", "#d8b9a5"]


def pick(s, values):
    return s.random.choice(values)


def gift(s, x, y, z, w, h, paper=None, ribbon=None):
    paper, ribbon = paper or pick(s, [RED, CREAM, GREEN, "#b08d57", "#dcd6cc"]), ribbon or pick(s, [GOLD, RED, WHITE])
    if paper == ribbon:
        ribbon = GOLD
    turn = s.random.uniform(-0.5, 0.5)
    s.box(x, y, z, w, w * 0.8, h, s.paint(paper, 0.5), turn)
    s.box(x, y, z - 0.001, w * 1.012, w * 0.12, h + 0.004, s.paint(ribbon, 0.35), turn, soft=0)
    s.box(x, y, z - 0.001, w * 0.13, w * 0.81, h + 0.004, s.paint(ribbon, 0.35), turn, soft=0)
    for side in (-1, 1):
        s.turned(x, y, z + h + w * 0.08, [(w * 0.02, 0), (w * 0.1, w * 0.12), (w * 0.07, w * 0.22), (0.001, w * 0.2)], s.paint(ribbon, 0.35), tilt=side * 1.1, turn=turn)


def bauble(s, x, y, z, r, colour=None):
    s.ball(x, y, z + r, r, s.paint(colour or pick(s, [RED, GOLD, "#d8d8d8", "#7c1f2b", GREEN]), 0.12, 0.8))
    s.turned(x, y, z + 2 * r - r * 0.04, [(r * 0.22, 0), (r * 0.22, r * 0.25), (0.001, r * 0.27)], s.paint(GOLD, 0.3, 1.0), parts=10)


def bottle(s, x, y, z=0.0, h=0.31, glass=None, label=None, cap=None):
    glass, label = glass or pick(s, ["#1f3322", "#26180f", "#3a4a2a", "#5a1c22", "#c8b878"]), label or pick(s, ["#efe8d6", "#e3d3a8", "#7d1f26", "#23252b"])
    k = h / 0.31
    s.turned(x, y, z, [(0.001, 0), (0.036 * k, 0.003), (0.037 * k, 0.19 * k), (0.03 * k, 0.215 * k), (0.0145 * k, 0.24 * k), (0.0135 * k, 0.3 * k), (0.015 * k, 0.31 * k), (0.001, 0.31 * k)], s.paint(glass, 0.08))
    s.turned(x, y, z + 0.055 * k, [(0.0378 * k, 0), (0.0378 * k, 0.09 * k)], s.paint(label, 0.7))
    s.turned(x, y, z + 0.262 * k, [(0.0158 * k, 0), (0.0158 * k, 0.05 * k), (0.001, 0.0505 * k)], s.paint(cap or pick(s, [RED, GOLD, BLACK]), 0.35, 0.3))


def jar(s, x, y, z, h, content, lid=WOOD):
    r = h * 0.36
    s.turned(x, y, z, [(0.001, 0), (r, 0.004), (r, h * 0.82), (r * 0.85, h * 0.9), (0.001, h * 0.9)], s.paint(content, 0.25))
    s.turned(x, y, z + h * 0.86, [(r * 0.95, 0), (r * 0.95, h * 0.14), (0.001, h * 0.15)], s.paint(lid, 0.5))


def carton(s, x, y, z, w, h, colour, stripe, turn=0.0, d=None):
    """A box of goods with a label that has no name."""
    d = d or w * 0.6
    s.box(x, y, z, w, d, h, s.paint(colour, 0.45), turn, soft=0.002)
    c, n = math.cos(turn), math.sin(turn)
    front = d / 2 + 0.0005
    s.box(x + front * n, y - front * c, z + h * 0.55, w * 0.999, 0.001, h * 0.22, s.paint(stripe, 0.45), turn, soft=0)
    s.box(x + front * n, y - front * c, z + h * 0.32, w * 0.6, 0.001, h * 0.06, s.paint("#55565a", 0.5), turn, soft=0)


def book(s, x, y, z, w=0.15, h=0.22, d=0.025, cover=None, turn=0.0, lean=0.18):
    """A book that stands with its cover to the street."""
    cover = cover or pick(s, BRIGHT)
    s.box(x, y, z, w, d, h, s.paint(cover, 0.45), turn, -lean, soft=0.002)
    ink = pick(s, [c for c in BRIGHT + [WHITE] if c != cover])
    kind = s.random.randrange(4)
    base = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(-lean, 4, "X")
    front = -d / 2 - 0.0012

    def mark(u, v, a, b, colour):
        o = s.box(0, 0, 0, a, 0.0016, b, s.paint(colour, 0.5), soft=0)
        o.matrix_world = base @ Matrix.Translation((u, front, v))

    if kind == 0:
        mark(0, h * 0.12, w * 0.78, h * 0.42, ink)
    elif kind == 1:
        for k in range(4):
            mark(0, h * (0.1 + 0.1 * k), w * (0.8 - 0.16 * k), h * 0.05, ink)
    elif kind == 2:
        o = s.turned(0, 0, 0, [(0.001, 0), (w * 0.3, 0), (w * 0.3, 0.002), (0.001, 0.002)], s.paint(ink, 0.5))
        o.matrix_world = base @ Matrix.Translation((0, front + 0.001, h * 0.36)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    else:
        mark(-w * 0.22, h * 0.06, w * 0.3, h * 0.5, ink)
    title = WHITE if sum(int(cover[i:i + 2], 16) for i in (1, 3, 5)) < 380 else BLACK
    mark(0, h * 0.8, w * 0.7, h * 0.045, title)
    mark(0, h * 0.72, w * 0.45, h * 0.025, title)


def pile(s, x, y, z, count):
    for _ in range(count):
        h = s.random.uniform(0.018, 0.04)
        w = s.random.uniform(0.18, 0.24)
        turn = s.random.uniform(-0.25, 0.25)
        s.box(x, y, z, w, 0.15, h, s.paint(pick(s, BRIGHT), 0.5), turn, soft=0.002)
        z += h + 0.0005
    return z


def spines(s, x0, x1, y, z, tall):
    """A row of books on a shelf."""
    x = x0
    while x < x1 - 0.05:
        w, h = s.random.uniform(0.014, 0.045), tall * s.random.uniform(0.68, 0.96)
        colour = pick(s, BRIGHT + ["#5a4632", "#3a4a5a", "#7a2f2a", "#cfc4ae", "#46553f"])
        s.box(x + w / 2, y, z, w * 0.95, 0.15, h, s.paint(colour, 0.6), soft=0)
        if s.random.random() < 0.6:
            s.box(x + w / 2, y - 0.0755, z + h * s.random.uniform(0.55, 0.75), w * 0.7, 0.001, h * 0.12, s.paint(pick(s, [WHITE, GOLD, BLACK]), 0.6), soft=0)
        x += w
        if s.random.random() < 0.04:
            x += 0.09


def loaf(s, x, y, z, w, crust="#a9682f", turn=0.0):
    s.turned(x, y, z + w * 0.2, [(0.001, -w / 2)] + [(w * 0.23 * math.sin(math.pi * k / 10) ** 0.45, -w / 2 + w * k / 10) for k in range(1, 10)] + [(0.001, w / 2)], s.paint(crust, 0.75), tilt=math.pi / 2, turn=turn)
    for k in (-1, 0, 1):
        s.box(x + k * w * 0.24 * math.cos(turn), y + k * w * 0.24 * math.sin(turn), z + w * 0.408, w * 0.03, w * 0.2, w * 0.022, s.paint("#d2a566", 0.9), turn + 0.5)


def crate(s, x, y, z, w, d, h):
    """An open box of thin boards."""
    board = s.paint("#b08a5c", 0.8)
    for side in (-1, 1):
        for k in range(3):
            s.box(x, y + side * d / 2, z + h * k / 3 + 0.004, w, 0.012, h / 3 - 0.012, board)
            s.box(x + side * w / 2, y, z + h * k / 3 + 0.004, 0.012, d, h / 3 - 0.012, board)
    s.box(x, y, z, w, d, 0.01, board)
    for a in (-1, 1):
        s.box(x + a * (w / 2 - 0.02), y - d / 2 - 0.008, z, 0.03, 0.012, h, board)


def poster(s, x, y, z, w, h):
    """A framed print of simple forms."""
    s.box(x, y, z, w, 0.025, h, s.paint(pick(s, [BLACK, DARK_WOOD, PALE_WOOD]), 0.5))
    s.box(x, y - 0.014, z + 0.02, w - 0.04, 0.004, h - 0.04, s.paint("#eee8da", 0.8), soft=0)
    ground, form = pick(s, ["#c9b08a", "#8fa7a0", "#b98a7a", "#6f8296"]), pick(s, ["#26364f", "#7a2a30", "#2f5238", "#c4622d"])
    s.box(x, y - 0.018, z + h * 0.12, w * 0.74, 0.003, h * 0.76, s.paint(ground, 0.8), soft=0)
    s.flat(x, y - 0.022, z + h * 0.12, [(-w * 0.37, 0), (w * 0.37, 0), (w * 0.37, h * 0.2), (w * 0.12, h * 0.42), (-w * 0.1, h * 0.24), (-w * 0.37, h * 0.36)], s.paint(form, 0.8), 0.002)
    s.flat(x + w * 0.15, y - 0.022, z + h * 0.62, [(w * 0.09 * math.cos(k * 0.4), w * 0.09 * math.sin(k * 0.4)) for k in range(16)], s.paint("#f0d9a0", 0.8), 0.002)


def heart(s, x, y, z, size, word=False, lean=0.1):
    """A gingerbread heart with white icing."""
    def shape(k):
        return [(k * 16 * math.sin(t) ** 3 / 34, k * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t) + 17) / 34) for t in [2 * math.pi * i / 40 for i in range(40)]]
    s.flat(x, y, z, shape(size), s.paint("#7a4520", 0.8), 0.014, lean=lean)
    icing = s.paint("#f6f1e8", 0.5)
    outline = [(u * 0.86, v * 0.86 + size * 0.06) for u, v in shape(size)]
    for u, v in outline[::2]:
        s.ball(x + u, y - 0.009 + v * math.sin(lean), z + v * math.cos(lean), size * 0.022, icing)


def stand(s, x, y, z, r, h, colour=WHITE):
    s.turned(x, y, z, [(0.001, 0), (r * 0.55, 0), (r * 0.5, 0.012), (0.014, 0.03), (0.014, h - 0.02), (r, h - 0.01), (r, h), (0.001, h)], s.paint(colour, 0.2))
    return z + h


def cup(s, x, y, z, colour=WHITE):
    s.turned(x, y, z, [(0.001, 0), (0.05, 0.004), (0.075, 0.014), (0.07, 0.014), (0.001, 0.008)], s.paint(colour, 0.2))
    s.turned(x, y, z + 0.012, [(0.022, 0), (0.036, 0.02), (0.041, 0.06), (0.037, 0.06), (0.033, 0.045), (0.001, 0.045)], s.paint(colour, 0.2))
    s.turned(x, y, z + 0.055, [(0.001, 0), (0.036, 0.0005)], s.paint("#4a2a16", 0.3))


def goblet(s, x, y, z, wine=None):
    glass = s.paint("#e9eef0", 0.03, clear=0.9)
    s.turned(x, y, z, [(0.001, 0), (0.036, 0.001), (0.004, 0.012), (0.0035, 0.09), (0.02, 0.105), (0.037, 0.14), (0.035, 0.19), (0.032, 0.21)], glass)
    if wine:
        s.turned(x, y, z + 0.1, [(0.001, 0), (0.018, 0.006), (0.033, 0.035), (0.0345, 0.045), (0.001, 0.045)], s.paint(wine, 0.1))


def candle(s, x, y, z, h, colour=CREAM, r=0.022):
    s.turned(x, y, z, [(0.001, 0), (r, 0), (r, h), (r * 0.8, h - 0.003), (0.001, h - 0.004)], s.paint(colour, 0.5))
    s.turned(x, y, z + h, [(0.001, 0), (0.007, 0.012), (0.005, 0.024), (0.001, 0.04)], s.paint("#ffc062", 0.5, glow=14))


def cone_tree(s, x, y, z, h, colour):
    s.turned(x, y, z, [(0.001, 0), (h * 0.27, 0), (0.001, h)], s.paint(colour, 0.7))
    s.ball(x, y, z + h, h * 0.035, s.paint(GOLD, 0.25, 0.9))


def spruce(s, x, y, z, h, lights=26, only=None):
    """A small spruce in a pot with warm lights."""
    s.turned(x, y, z, [(0.001, 0), (h * 0.12, 0), (h * 0.15, h * 0.2), (0.001, h * 0.2)], s.paint(pick(s, ["#8c8a84", "#b5643c", "#e4ddd0"]), 0.7))
    s.put("pine_sapling_small", x, y, z + h * 0.16, height=h * 0.86, only=only or pick(s, ["_a", "_b", "_c"]), turn=s.random.uniform(0, 6))
    for _ in range(lights):
        t = s.random.uniform(0.1, 0.95)
        a = s.random.uniform(math.pi, 2 * math.pi)
        r = h * 0.26 * (1 - t)
        s.ball(x + math.cos(a) * r, y + math.sin(a) * r, z + h * (0.18 + 0.8 * t), 0.006, s.paint("#ffd08a", 0.5, glow=9))


def star(s, x, y, z, r, colour, points=7, inner=0.46, lit=1.6):
    """A paper star with folds, and a lamp inside when `lit` is above 0."""
    import bpy
    corners = []
    for k in range(points * 2):
        a, q = math.pi * k / points, r if k % 2 == 0 else r * inner
        corners.append((math.sin(a) * q, 0, math.cos(a) * q))
    mesh = bpy.data.meshes.new("star")
    mesh.from_pydata([(0, -r * 0.24, 0), *corners], [], [(0, 1 + k, 1 + (k + 1) % len(corners)) for k in range(len(corners))])
    s.add(mesh, Matrix.Translation((x, y, z)), s.paint(colour, 0.8, glow=lit))


def wreath(s, x, y, z, r, bow=RED):
    for k in range(30):
        a = 2 * math.pi * k / 30
        s.put("fir_sapling", x + math.cos(a) * r, y, z + math.sin(a) * r - r * 0.2, height=r * 0.62, only="_a", turn=a * 3, tilt=Matrix.Rotation(a, 4, "Y"))
    for k in range(9):
        a = 2 * math.pi * k / 9 + 0.3
        s.ball(x + math.cos(a) * r, y - r * 0.26, z + math.sin(a) * r, r * 0.08, s.paint(pick(s, [RED, GOLD]), 0.15, 0.7))
    if bow:
        for side in (-1, 1):
            s.turned(x, y - r * 0.33, z - r, [(r * 0.03, 0), (r * 0.17, r * 0.2), (r * 0.1, r * 0.4), (0.001, r * 0.36)], s.paint(bow, 0.5), tilt=side * 1.25)
            s.box(x + side * r * 0.12, y - r * 0.33, z - r * 1.5, r * 0.13, 0.004, r * 0.5, s.paint(bow, 0.5), tilt=0)


def table(s, x, y, r=0.35, h=0.74, top=WOOD):
    s.turned(x, y, 0, [(0.001, 0), (r * 0.62, 0), (r * 0.6, 0.02), (0.03, 0.04), (0.03, h - 0.03), (r, h - 0.03), (r, h), (0.001, h)], s.paint(top, 0.35))


def pendant(s, x, y, z, r, colour, ceiling=3.2):
    s.stick((x, y, z + r * 0.8), (x, y, ceiling), 0.006, s.paint(BLACK))
    s.turned(x, y, z, [(r, 0), (r * 0.9, r * 0.35), (r * 0.3, r * 0.8), (0.02, r * 0.95)], s.paint(colour, 0.4))
    s.ball(x, y, z + r * 0.16, r * 0.42, s.paint("#ffd9a0", 0.5, glow=7))


def shelves(s, x0, x1, y, heights, material, d=0.3, side=True, top=None):
    for z in heights:
        s.box((x0 + x1) / 2, y, z - 0.025, x1 - x0, d, 0.025, material)
    if side:
        low, high = min(heights) - 0.025, top or max(heights) + 0.35
        for x in (x0, x1):
            s.box(x, y, low, 0.03, d, high - low, material)


def menu_board(s, x, y, z, w, h, words, lean=0.0):
    """A chalk board with the kinds of things on sale and no prices, because no source has them."""
    s.box(x, y, z, w, 0.02, h, s.paint(DARK_WOOD, 0.6))
    s.box(x, y - 0.011, z + 0.02, w - 0.04, 0.004, h - 0.04, s.paint("#23272a", 0.9), soft=0)
    chalk = s.paint("#e8e6df", 0.9, glow=0.15)
    step = (h - 0.08) / len(words)
    for k, word in enumerate(words):
        s.text(x, y - 0.016, z + h - 0.05 - step * (k + 0.72), word, step * (0.62 if k == 0 else 0.5), chalk)


def garment(s, coats, x, y, z, turn, colour):
    """A coat or a shirt on a hanger. `z` is the height of the rail."""
    mesh = pick(s, coats)
    s.place(mesh, x, y, z - 0.06 - 0.72, height=0.72, turn=turn, tint=s.paint(colour, 0.85))
    s.stick((x, y, z - 0.08), (x, y, z + 0.01), 0.003, s.paint(STEEL, 0.3, 1))


def rail(s, coats, x0, x1, y, z, colours, step=0.075, legs=True):
    metal = s.paint(BLACK, 0.4, 0.6)
    s.stick((x0, y, z), (x1, y, z), 0.012, metal)
    if legs:
        for x in (x0, x1):
            s.stick((x, y, 0), (x, y, z), 0.012, metal)
            s.stick((x, y - 0.25, 0.012), (x, y + 0.25, 0.012), 0.012, metal)
    x = x0 + 0.1
    while x < x1 - 0.08:
        garment(s, coats, x, y, z, math.pi / 2 + s.random.uniform(-0.2, 0.2), pick(s, colours))
        x += step * s.random.uniform(0.8, 1.3)


def folded(s, x, y, z, count, colours):
    for _ in range(count):
        s.box(x, y, z, 0.27, 0.32, 0.03, s.paint(pick(s, colours), 0.95), s.random.uniform(-0.03, 0.03), soft=0.011)
        z += 0.031


def screen(s, x, y, z, w=0.55, turn=0.0, on=True):
    s.box(x, y, z + 0.12, w, 0.03, w * 0.58, s.paint(BLACK, 0.4), turn)
    c, n = math.cos(turn), math.sin(turn)
    s.box(x + 0.017 * n, y - 0.017 * c, z + 0.135, w - 0.025, 0.002, w * 0.58 - 0.03, s.paint("#bcd2e4" if on else "#0e1012", 0.3, glow=1.1 if on else 0), turn, soft=0)
    s.box(x, y, z, 0.05, 0.04, 0.14, s.paint(BLACK, 0.4), turn)
    s.box(x, y, z, 0.22, 0.17, 0.012, s.paint(BLACK, 0.4), turn)
    if on:
        for k in range(5):
            s.box(x + (0.018 * n) - w * (0.18 - 0.02 * (k % 3)) * c, y - 0.0185 * c - w * 0.18 * n, z + 0.17 + w * 0.09 * k, w * (0.5 - 0.09 * (k % 3)), 0.002, 0.012, s.paint("#4a6b86", 0.5, glow=0.5), turn, soft=0)
