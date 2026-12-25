"""The rooms of kebab and wok places. No photo of one was used, and nothing here has the name or the sign of a real place."""
import math

from mathutils import Matrix

from scenes import AT_WORK, RESTING, guest, menu_screen, paper_cup, plain_seat, wall
from things import *

MEAT = ["#6e3a1e", "#85492a", "#9c5f33", "#4c2412", "#7a4122"]
"""A salad in a steel tray: the colours of its pieces, their size and how long they are."""
SALADS = [
    (("#c8321f", "#d9482c", "#b3261a"), 0.013, 1.0), (("#6f9f3a", "#87b548", "#5a8a30"), 0.017, 1.8), (("#6a2a5a", "#7d3a6c", "#8f4f80"), 0.009, 4.0),
    (("#cfe0a8", "#7fa850", "#e2ebc4"), 0.015, 0.6), (("#efe6d2", "#d9c6d2", "#f4eee0"), 0.01, 3.0), (("#ecc244", "#f0cf62"), 0.009, 1.0), (("#f2efe6", "#e8e4d6"), 0.013, 1.0), (("#d97a2a", "#e08c3a"), 0.008, 4.0),
]


def tiles(s, colours, x0, x1, z0, z1, w=0.3, h=0.1):
    """Glazed tiles on the far wall. Each row starts half a tile later than the one below."""
    paints = [s.paint(c, 0.25) for c in colours]
    for row in range(round((z1 - z0) / h)):
        x = x0 - (w / 2 if row % 2 else 0)
        while x < x1:
            s.box(x + w / 2, 0.24, z0 + row * h, w - 0.008, 0.02, h - 0.008, pick(s, paints), soft=0)
            x += w


def leaned(s, x, y, z, lean):
    """Puts forms on a plane that leans to the street, because the camera sees no level surface."""
    base = Matrix.Translation((x, y, z)) @ Matrix.Rotation(lean, 4, "X")

    def put(o, u, v, h, turn=0.0):
        o.matrix_world = base @ Matrix.Translation((u, v, h)) @ Matrix.Rotation(turn, 4, "Z")
    return put


def salad_tray(s, x, y, z, w, d, salad):
    colours, size, long = salad
    put = leaned(s, x, y, z, 0.75)
    steel = s.paint(STEEL, 0.25, 0.9)
    put(s.box(0, 0, 0, w, d, 0.02, steel), 0, 0, 0)
    for u in (-w / 2, w / 2):
        put(s.box(0, 0, 0, 0.006, d, 0.045, steel, soft=0), u, 0, 0)
    for v in (-d / 2, d / 2):
        put(s.box(0, 0, 0, w, 0.006, 0.045, steel, soft=0), 0, v, 0)
    for _ in range(150):
        u, v = s.random.uniform(-1, 1), s.random.uniform(-1, 1)
        heap = 0.02 + 0.035 * (1 - u * u) * (1 - v * v) * s.random.uniform(0.6, 1)
        o = s.box(0, 0, 0, size * long, size, size * 0.7, s.paint(pick(s, colours), 0.5), soft=0)
        put(o, u * (w / 2 - 0.02), v * (d / 2 - 0.02), heap, s.random.uniform(0, 3.1))


def grill(s, x, y, z):
    """Meat on an upright spit in front of glowing heaters."""
    steel, dark = s.paint("#a9acb0", 0.3, 0.8), s.paint("#2a2624", 0.6)
    s.box(x, y, z, 0.62, 0.42, 0.07, steel)
    s.box(x, y + 0.17, z + 0.07, 0.56, 0.05, 1.0, dark)
    for u in (-0.29, 0.29):
        s.box(x + u, y + 0.06, z + 0.07, 0.025, 0.28, 1.0, steel)
    s.box(x, y + 0.04, z + 1.07, 0.62, 0.36, 0.06, steel)
    for k in range(7):
        s.box(x, y + 0.14, z + 0.14 + 0.13 * k, 0.5, 0.012, 0.05, s.paint("#ff7a24", 0.5, glow=3.2), soft=0)
    s.stick((x, y - 0.04, z + 0.07), (x, y - 0.04, z + 1.07), 0.012, steel)
    s.turned(x, y - 0.04, z + 0.12, [(0.001, 0), (0.15, 0), (0.15, 0.012), (0.001, 0.012)], steel)
    # The spit is wider at the top. Small pieces of its surface are lighter or burnt.
    radius = lambda h: 0.105 + 0.085 * h + 0.008 * math.sin(h * 19) + 0.005 * math.sin(h * 47)
    outline = [(0.001, 0)] + [(radius(k / 40), 0.78 * k / 40) for k in range(41)] + [(0.001, 0.785)]
    s.turned(x, y - 0.04, z + 0.14, outline, s.paint("#6f3a1d", 0.5))
    for _ in range(620):
        h, a = s.random.random(), s.random.uniform(math.pi, 2 * math.pi)
        r = radius(h)
        s.box(x + r * math.cos(a), y - 0.04 + r * math.sin(a), z + 0.14 + 0.77 * h, s.random.uniform(0.015, 0.05), 0.008, s.random.uniform(0.006, 0.02), s.paint(pick(s, MEAT), 0.45), a + math.pi / 2, soft=0)
    s.light(x, y - 0.5, z + 0.6, 0.25, 3.5, "#ff9a50", (x, y, z + 0.5))


def roll(s, x, y, z, k, lean=0.0):
    """Meat and salad in thin bread, with paper around its lower half."""
    for low, r, tall, c in ((0, 0.024, 0.075, "#f0eadc"), (0.07, 0.027, 0.055, "#dcb67c")):
        s.turned(x + lean * low, y, z + low, [(0.001, 0), (r, 0), (r * 1.08, tall), (0.001, tall)], s.paint(c, 0.7, glow=0.2), tilt=lean, parts=16)
    for n in range(7):
        s.ball(x + lean * 0.13 - 0.02 + 0.0066 * n, y - 0.006 * (n % 2), z + 0.126, 0.009, s.paint(("#8c4e28", "#6f9f3a", "#c8321f", "#efe6d2")[(n + k) % 4], 0.6, glow=0.2))


def plate(s, x, y, z, r, parts):
    """A round plate that looks to the street. `parts` are heaps on it: [(colours, u, v, radius)]."""
    dish = s.turned(x, y, z, [(0.001, 0), (r * 0.7, 0), (r, 0.012), (r * 0.98, 0.016), (0.001, 0.006)], s.paint("#efece4", 0.3, glow=0.15))
    dish.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    for colours, u, v, wide in parts:
        for _ in range(46):
            a, q = s.random.uniform(0, 6.28), wide * r * math.sqrt(s.random.random())
            s.box(x + u * r + q * math.cos(a), y - 0.016 - 0.012 * (1 - q / (wide * r)), z + v * r + q * math.sin(a), r * 0.17, 0.008, r * 0.08, s.paint(pick(s, colours), 0.6, glow=0.2), soft=0)


def kebab_food(s, x, y, z, k):
    if k == 1:
        plate(s, x, y, z + 0.045, 0.085, [(MEAT, -0.3, 0.25, 0.45), (("#e6ac44", "#efc060"), 0.4, 0.2, 0.4), (("#6f9f3a", "#87b548", "#c8321f"), 0, -0.45, 0.4)])
        return
    for u in ((-0.03, 0.03) if k == 2 else (0,)):
        roll(s, x + u, y, z - 0.02, k, 0.22)


def squeeze_bottles(s, x, y, z):
    for u, c in ((-0.06, "#b8261c"), (0, "#f0ece2"), (0.06, "#d9a22c")):
        s.turned(x + u, y, z, [(0.001, 0), (0.024, 0), (0.025, 0.12), (0.01, 0.145), (0.004, 0.18), (0.001, 0.18)], s.paint(c, 0.4), parts=14)


def drinks_fridge(s, x, w, h):
    """Drinks behind a glass door. The labels have no names."""
    s.box(x, 0.05, 0, w, 0.36, h, s.paint("#2c3034", 0.4))
    s.box(x, -0.14, 0.12, w - 0.08, 0.02, h - 0.3, s.paint("#dfe8ee", 0.5, glow=0.55), soft=0)
    s.box(x, -0.15, h - 0.15, w - 0.06, 0.02, 0.11, s.paint("#e9f0f2", 0.5, glow=0.9), soft=0)
    for row in range(5):
        z = 0.16 + row * (h - 0.42) / 5
        s.box(x, -0.19, z - 0.012, w - 0.08, 0.1, 0.012, s.paint(STEEL, 0.3, 0.8), soft=0)
        n = int((w - 0.12) / 0.072)
        for k in range(n):
            c, u = ("#b3261a", "#2f6f3a", "#d9862a", "#24569a", "#efe9dc")[(k // 2 + row) % 5], x - (w - 0.12) / 2 + 0.036 + 0.072 * k
            if row < 2:
                s.turned(u, -0.2, z, [(0.001, 0), (0.028, 0), (0.028, 0.16), (0.01, 0.205), (0.01, 0.235), (0.001, 0.235)], s.paint(c, 0.25), parts=14)
            else:
                s.turned(u, -0.2, z, [(0.001, 0), (0.026, 0), (0.029, 0.008), (0.029, 0.105), (0.024, 0.115), (0.001, 0.115)], s.paint(c, 0.25, 0.3), parts=14)


def till(s, x, z):
    s.box(x, -0.2, z, 0.06, 0.06, 0.14, s.paint(BLACK, 0.4))
    s.box(x, -0.22, z + 0.12, 0.32, 0.03, 0.22, s.paint("#26282c", 0.4), 0.15)


def kebab_wall(s):
    """Two grills, salads in steel trays behind glass, flat bread, drinks and lit boards."""
    wall(s, "#d8d2c4", skirting="#5a5c60")
    tiles(s, ["#e9e4d8", "#e4ded0", "#eee9de"], -2.9, 2.9, 0.9, 1.75)
    steel, wood, dark = s.paint("#a9acb0", 0.3, 0.8), s.paint("#b98a55", 0.5), s.paint("#33373a", 0.5)
    s.box(-0.35, 0.12, 0.84, 4.3, 0.24, 0.04, steel)
    grill(s, -1.92, 0.02, 0.88)
    grill(s, -1.2, 0.02, 0.88)
    # Counter, with the trays behind a low sheet of glass.
    s.box(-0.35, -0.2, 0, 4.5, 0.5, 0.88, wood)
    for k in range(30):
        s.box(-2.525 + 0.15 * k, -0.455, 0.14, 0.142, 0.012, 0.7, s.paint(("#b98a55", "#ad7f4c", "#c49560")[k * 7 % 3], 0.5), soft=0)
    s.box(-0.35, -0.2, 0, 4.52, 0.52, 0.12, dark)
    s.box(-0.35, -0.2, 0.88, 4.56, 0.58, 0.035, dark)
    s.box(0.42, -0.2, 0.915, 1.96, 0.42, 0.03, steel)
    for k, salad in enumerate(SALADS):
        salad_tray(s, -0.42 + 0.24 * k, -0.22, 1.0, 0.22, 0.26, salad)
    for u in (-0.56, 1.4):
        s.box(u, -0.2, 0.915, 0.015, 0.42, 0.34, steel)
    s.box(0.42, -0.14, 1.255, 1.98, 0.32, 0.012, steel)
    s.box(0.42, -0.31, 1.24, 1.94, 0.012, 0.014, s.paint("#fff0d4", 0.5, glow=5), soft=0)
    for k in range(9):
        s.turned(0.0 + 0.001 * (k % 3), -0.12, 1.267 + 0.011 * k, [(0.001, 0), (0.14, 0), (0.145, 0.005), (0.14, 0.01), (0.001, 0.01)], s.paint(("#e0bd86", "#d2a566")[k % 2], 0.8))
    squeeze_bottles(s, 0.5, -0.14, 1.267)
    squeeze_bottles(s, 0.74, -0.14, 1.267)
    till(s, 1.62, 0.915)
    s.place(guest(s, "Male_Adult_06", AT_WORK), -0.62, 0.0, 0.0, turn=-0.5)
    s.place(guest(s, "Male_Adult_12", AT_WORK), 1.28, 0.02, 0.0, turn=0.1)
    drinks_fridge(s, 2.36, 0.72, 1.95)
    for k, ground in enumerate(("#2b2521", "#8a4a16", "#2b2521")):
        menu_screen(s, -0.98 + 1.24 * k, 2.02, 1.18, 0.6, ground, kebab_food)
    s.box(-0.35, 0.05, 2.68, 4.5, 0.4, 0.06, wood)


def small_table(s, x, top):
    s.box(x, 0, 0.72, 0.8, 0.6, 0.035, s.paint(top, 0.45), soft=0.008)
    s.stick((x, 0, 0.02), (x, 0, 0.72), 0.035, s.paint(BLACK, 0.4, 0.6))
    s.box(x, 0, 0, 0.46, 0.42, 0.02, s.paint(BLACK, 0.4, 0.6))


def basket(s, x, y, z, k):
    """A roll in its paper in a small basket."""
    s.box(x, y, z, 0.25, 0.17, 0.035, s.paint("#a8332a", 0.6))
    s.box(x, y, z + 0.03, 0.23, 0.15, 0.008, s.paint("#f0eadc", 0.8), soft=0)
    for low, r, tall, c in ((0, 0.03, 0.1, "#f4efe4"), (0.095, 0.032, 0.06, "#dcb67c")):
        part = s.turned(0, 0, 0, [(0.001, 0), (r, 0), (r, tall), (0.001, tall)], s.paint(c, 0.75), parts=16)
        part.matrix_world = Matrix.Translation((x - 0.085 + low, y - 0.02, z + 0.07)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
    for n in range(8):
        s.ball(x + 0.076, y - 0.04 + 0.006 * n, z + 0.06 + 0.007 * (n * 3 % 5), 0.009, s.paint(("#8c4e28", "#6f9f3a", "#c8321f")[(n + k) % 3], 0.6))


def kebab_room(s):
    for x in (-1.35, 1.3):
        small_table(s, x, "#c9a06a")
        squeeze_bottles(s, x + 0.02, 0.18, 0.755)
        s.box(x + 0.2, 0.18, 0.755, 0.09, 0.07, 0.1, s.paint(STEEL, 0.3, 0.8))
    basket(s, -1.52, -0.14, 0.755, 0)
    basket(s, 1.42, -0.14, 0.755, 1)
    paper_cup(s, -1.12, -0.12, 0.755)
    paper_cup(s, 1.12, -0.1, 0.755)
    plain_seat(s, -1.95, 0.0, 1.35, "Male_Adult_13")
    plain_seat(s, -0.75, 0.0, -1.35)
    plain_seat(s, 0.7, 0.0, 1.35)
    plain_seat(s, 1.9, 0.0, -1.35, "Female_Adult_14", RESTING)


NOODLES, GREENS, PRAWN = ("#e6b558", "#dca346", "#efc878"), ("#5f9a3a", "#7fb04a", "#c8321f", "#e08c3a"), ("#e8875a", "#8c4e28", "#efb48a")


def noodle_bowl(s, x, y, z, r, k=0):
    """A bowl with a heap of noodles, vegetables and two sticks."""
    s.turned(x, y, z, [(0.001, 0), (r * 0.45, 0), (r * 0.5, r * 0.08), (r * 0.95, r * 0.62), (r, r * 0.7), (r * 0.94, r * 0.7), (0.001, r * 0.5)], s.paint(("#23282c", "#b3261a", "#efe9dc")[k % 3], 0.25, glow=0.1))
    for n in range(60):
        a, q = s.random.uniform(0, 6.28), r * 0.85 * math.sqrt(s.random.random())
        up = z + r * (0.66 + 0.4 * (1 - (q / r) ** 2) * s.random.uniform(0.7, 1))
        s.box(x + q * math.cos(a), y + q * math.sin(a), up, r * s.random.uniform(0.35, 0.6), r * 0.06, r * 0.06, s.paint(pick(s, NOODLES if n % 3 else GREENS + PRAWN), 0.5, glow=0.12), s.random.uniform(0, 3.1), s.random.uniform(-0.4, 0.4), soft=0)
    for u in (0, r * 0.14):
        s.stick((x + r * 0.2 + u, y - r * 0.2, z + r * 0.8), (x + r * 1.05 + u, y - r * 0.1, z + r * 1.75), r * 0.03, s.paint("#a5682f", 0.6))


def noodle_box(s, x, y, z, w=0.1, red=False):
    """A folded paper box for noodles, wider at the top."""
    low, high, h = w * 0.36, w * 0.5, w * 0.95
    s.turned(x, y, z, [(0.001, 0), (low * 1.414, 0), (high * 1.414, h), (0.001, h)], s.paint("#a8332a" if red else "#f0ece2", 0.7), parts=4, turn=math.pi / 4)
    for side in (-1, 1):
        s.box(x, y + side * high * 0.5, z + h, w * 0.8, high * 0.8, 0.004, s.paint("#a8332a" if red else "#e6e1d4", 0.7), tilt=side * 0.5, soft=0)


def wok_food(s, x, y, z, k):
    if k == 1:
        noodle_box(s, x, y, z - 0.005, 0.11, True)
        for n in range(16):
            s.box(x - 0.04 + 0.005 * n, y - 0.02, z + 0.095, 0.012, 0.01, s.random.uniform(0.012, 0.035), s.paint(pick(s, NOODLES + GREENS), 0.5, glow=0.2), tilt=0.2, soft=0)
        return
    noodle_bowl(s, x, y, z - 0.01, 0.075, k)


def flames(s, x, y, z, wide):
    for k in range(11):
        h = 0.07 + 0.035 * (k * 7 % 4)
        s.turned(x + wide * (k / 10 - 0.5), y - 0.02 * (k % 2), z, [(0.001, 0), (0.017, h * 0.3), (0.01, h * 0.65), (0.001, h)], s.paint(("#ff8a2a", "#ffb040", "#5a8cff")[k % 3], 0.5, glow=4), parts=10)


def wok(s, x, y, z, r, lean=0.0, turn=0.0, tossed=False):
    iron = s.paint("#26262a", 0.35, 0.7)
    pan = [(r * math.sin(t), r * 0.75 * (1 - math.cos(t))) for t in [k * 1.35 / 8 for k in range(9)]]
    o = s.turned(0, 0, 0, [(max(0.001, a), b) for a, b in pan] + [(a * 0.96, b + 0.006) for a, b in reversed(pan)], iron)
    base = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(lean, 4, "X")
    o.matrix_world = base
    handle = s.stick((0, 0, 0), (0, 0.26, 0), 0.016, s.paint("#6b4527", 0.6))
    handle.matrix_world = base @ Matrix.Translation((r * 0.95, 0, r * 0.62)) @ Matrix.Rotation(1.35, 4, "Y")
    for n in range(90):
        a, q = s.random.uniform(0, 6.28), r * 0.8 * math.sqrt(s.random.random())
        up = r * 0.45 + (r * s.random.uniform(0, 1.5) * (1 - q / r) if tossed else 0.03 * s.random.random())
        piece = s.box(0, 0, 0, r * s.random.uniform(0.12, 0.34), r * 0.05, r * 0.05, s.paint(pick(s, NOODLES + GREENS + PRAWN), 0.5), soft=0)
        piece.matrix_world = base @ Matrix.Translation((q * math.cos(a), q * math.sin(a), up)) @ Matrix.Rotation(s.random.uniform(0, 3.1), 4, "Z") @ Matrix.Rotation(s.random.uniform(-0.7, 0.7), 4, "Y")


def lantern(s, x, y, z, r):
    """A round lamp of red paper with golden rings."""
    s.stick((x, y, z + r * 0.8), (x, y, 3.2), 0.004, s.paint(BLACK))
    s.ball(x, y, z, r, s.paint("#c02a1c", 0.8, glow=0.9), 0.82)
    for low in (-0.86, 0.76):
        s.turned(x, y, z + r * low, [(0.001, 0), (r * 0.4, 0), (r * 0.4, r * 0.1), (0.001, r * 0.1)], s.paint(GOLD, 0.4, 0.6))
    s.stick((x, y, z - r * 1.5), (x, y, z - r * 0.85), r * 0.05, s.paint(GOLD, 0.6))


def wok_wall(s):
    """An open kitchen: pans over gas flames below a steel hood, a cook, and a counter with bowls and paper boxes."""
    wall(s, "#2b2927", skirting=None)
    tiles(s, ["#33443f", "#2c3c38", "#3a4d47"], -2.9, 2.9, 0.86, 1.95, 0.15, 0.15)
    steel, bamboo, dark = s.paint("#a9acb0", 0.3, 0.8), ["#a9824a", "#9c7741", "#b48e56"], s.paint("#26282a", 0.5)
    # The stove stands behind the counter, a little higher, so that one sees the flames.
    s.box(-0.9, 0.05, 0, 3.4, 0.36, 1.06, steel)
    for x, tossed in ((-2.2, False), (-1.35, True), (0.25, False)):
        s.turned(x, 0.0, 1.06, [(0.1, 0), (0.12, 0.02), (0.1, 0.05)], dark)
        flames(s, x, -0.02, 1.09, 0.24)
        if tossed:
            wok(s, x + 0.02, -0.05, 1.3, 0.2, 0.35, 0.3, True)
        else:
            wok(s, x, -0.02, 1.2, 0.21, 0.42, 0.2)
        s.light(x, -0.35, 1.15, 0.15, 1.6, "#ff9a4a", (x, 0.1, 1.3))
    hood = s.flat(-0.9, 0.0, 1.98, [(-1.75, 0), (1.75, 0), (1.45, 0.28), (-1.45, 0.28)], s.paint("#6f7275", 0.55, 0.4), 0.4)
    hood.data.bevel_depth = 0.004
    s.box(-0.9, -0.21, 1.985, 3.4, 0.012, 0.014, s.paint("#fff0d4", 0.5, glow=5), soft=0)
    for k in range(5):
        x = -0.55 + 0.17 * k
        s.stick((x, 0.2, 1.56), (x, 0.2, 1.86), 0.006, steel)
        s.turned(x, 0.19, 1.5, [(0.001, 0), (0.04, 0.02), (0.045, 0.05), (0.001, 0.045)], steel, parts=16)
    s.box(-0.21, 0.21, 1.86, 0.9, 0.02, 0.02, steel)
    s.place(guest(s, "Male_Adult_03", AT_WORK), -0.95, -0.02, 0.0, turn=0.45)
    # Counter
    for k in range(38):
        s.box(-2.775 + 0.15 * k, -0.43, 0.08, 0.142, 0.05, 0.84, s.paint(bamboo[k * 5 % 3], 0.5), soft=0.004)
    s.box(0, -0.2, 0, 5.7, 0.44, 0.92, dark)
    s.box(0, -0.2, 0.92, 5.8, 0.6, 0.04, s.paint("#4a2c1c", 0.35))
    for k, x in enumerate((-2.5, -1.75, -0.35)):
        noodle_bowl(s, x, -0.36, 0.96, 0.1, k)
    for row, count in enumerate((4, 3, 2)):
        for k in range(count):
            noodle_box(s, 0.72 + 0.115 * (k + row / 2), -0.3, 0.96 + 0.1 * row, 0.105, (k + row) % 3 == 0)
    # Vegetables behind glass.
    for k, salad in enumerate((SALADS[1], SALADS[7], SALADS[2], SALADS[4])):
        salad_tray(s, 1.42 + 0.2 * k, -0.24, 1.03, 0.18, 0.22, salad)
    s.box(1.72, -0.18, 1.24, 0.86, 0.3, 0.012, steel)
    for u in (1.3, 2.14):
        s.box(u, -0.2, 0.96, 0.012, 0.36, 0.29, steel)
    till(s, 2.4, 0.96)
    s.place(guest(s, "Female_Adult_04", AT_WORK), 1.72, 0.02, 0.0, turn=-0.1)
    for k, ground in enumerate(("#7a1c14", "#22201e")):
        menu_screen(s, 1.32 + 0.95 * k, 1.78, 0.9, 0.56, ground, wok_food)
    for x in (-2.45, -0.9, 0.62):
        lantern(s, x, -0.4, 2.52, 0.14)


def stool(s, x, y, colour="#a8743f"):
    metal = s.paint(BLACK, 0.4, 0.6)
    s.turned(x, y, 0.45, [(0.001, 0), (0.17, 0), (0.18, 0.015), (0.17, 0.035), (0.001, 0.035)], s.paint(colour, 0.5))
    for a in range(4):
        c, n = math.cos(a * math.pi / 2 + 0.78), math.sin(a * math.pi / 2 + 0.78)
        s.stick((x + 0.19 * c, y + 0.19 * n, 0), (x + 0.12 * c, y + 0.12 * n, 0.45), 0.012, metal)


def wok_room(s):
    for x in (-1.3, 1.35):
        small_table(s, x, "#6b4a30")
        s.turned(x + 0.05, 0.16, 0.755, [(0.001, 0), (0.035, 0), (0.035, 0.1), (0.001, 0.1)], s.paint("#7a1c14", 0.5), parts=16)
        for k in range(8):
            s.stick((x + 0.03 + 0.006 * k, 0.16, 0.77), (x + 0.01 + 0.012 * k, 0.16, 0.95), 0.003, s.paint("#c9a262", 0.6))
        s.turned(x + 0.17, 0.16, 0.755, [(0.001, 0), (0.022, 0), (0.022, 0.09), (0.009, 0.115), (0.009, 0.14), (0.001, 0.14)], s.paint("#2a1712", 0.2), parts=14)
    noodle_bowl(s, -1.47, -0.14, 0.755, 0.095, 0)
    noodle_bowl(s, -1.08, -0.14, 0.755, 0.095, 1)
    noodle_bowl(s, 1.5, -0.14, 0.755, 0.095, 2)
    noodle_box(s, 1.17, -0.14, 0.755, 0.1, True)
    for x, turn, who in ((-1.9, 1.35, "Female_Adult_15"), (-0.7, -1.35, None), (0.75, 1.35, None), (1.95, -1.35, "Male_Adult_12")):
        stool(s, x, 0.0)
        if who:
            s.place(guest(s, who, RESTING), x + 0.12 * math.sin(turn), -0.12 * math.cos(turn), 0.0, turn=turn)


MIDDLES = {"kebab": kebab_room, "wok": wok_room}
BACKS = {"kebab": kebab_wall, "wok": wok_wall}
