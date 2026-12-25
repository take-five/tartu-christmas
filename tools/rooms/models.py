"""Makes public/rooms/models.glb.gz: chairs, stools, tables, lamps and the goods of the cafes.
Usage: blender -b --factory-startup -P models.py -- <file.glb.gz>
The forms are from the photos of Cruffin, Karlova Kohv and Werner that GUESSES.md names. The sizes are those of src/rooms/cafe.js, bakery.js, roastery.js, confectionery.js and interior.js, because people sit on the chairs."""
import gzip
import math
import pathlib
import sys

import bpy
import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from forms import CRUST, PAPER, PLAIN, TAU, WOOD, Form, board, dome, grid, lathe, linear, mix, rounded, slab, sweep  # noqa: E402

DARK_OAK, OAK, IRON, CLOTH, BRASS = "#5f351d", "#4a3021", "#191817", "#a8a196", "#b08a45"
LOAF, GOLD, BROWN, CREAM, SUGAR, CHOCOLATE, GREEN, BERRY, SALMON = [linear(c) for c in ("#c07f3c", "#d79b4c", "#7c451d", "#e3cfa6", "#eee8de", "#3a1f14", "#55722e", "#a32c34", "#d0693a")]
random = np.random.default_rng(6)


def edge(low, high, r, steps=3):
    """Layers of a slab with round edges."""
    turns = np.linspace(0, math.pi / 2, steps + 1)
    return [(r * (1 - math.sin(t)), low + r * (1 - math.cos(t))) for t in turns] + [(r * (1 - math.cos(t)), high - r * (1 - math.sin(t))) for t in turns]


def leg(top, foot, thick, thin, colour, cover=WOOD, steps=5, bow=0.0):
    t = np.linspace(0, 1, steps)[:, None]
    line = np.array(top) * (1 - t) + np.array(foot) * t
    line[:, 2] += bow * np.sin(t[:, 0] * math.pi)
    # Two rings close to each end make it round.
    return sweep(line, np.linspace(thick, thin, steps), colour, 8, cover)


def chair():
    seat = board(0.42, 0.41, 0.05, edge(0.405, 0.44, 0.008, 2), DARK_OAK, WOOD, (2, 2))
    cushion = board(0.39, 0.38, 0.06, edge(0.438, 0.468, 0.013), CLOTH, PLAIN, (5, 5))
    # The cloth is a little higher in the middle.
    cushion.bend(lambda s, y, d: (s, y + 0.008 * np.where(y > 0.45, np.clip(1 - (s / 0.2) ** 2, 0, 1) * np.clip(1 - (d / 0.2) ** 2, 0, 1), 0), d))
    out = seat + cushion
    back = board(0.43, 0.19, 0.045, edge(-0.009, 0.009, 0.006, 2), DARK_OAK, WOOD, (8, 2))
    back.uv = back.uv[:, ::-1]
    back.turn(-90, "s")
    # The board is bent around the back of the guest, and leans back.
    back.bend(lambda s, y, d: (0.42 * np.sin(s / 0.42), y, d + 0.42 * (1 - np.cos(s / 0.42)))).bend(lambda s, y, d: (s, y + 0.785, d - 0.262 - 0.12 * y))
    out += back
    for s in (-1, 1):
        # A back leg is one bent piece from the floor to the board.
        line = [(s * 0.185, 0, -0.262), (s * 0.182, 0.15, -0.226), (s * 0.18, 0.32, -0.2), (s * 0.178, 0.45, -0.193), (s * 0.174, 0.6, -0.202), (s * 0.168, 0.74, -0.222), (s * 0.165, 0.85, -0.238)]
        out += sweep(line, [0.012, 0.016, 0.02, 0.021, 0.018, 0.015, 0.011], DARK_OAK, 8, WOOD)
        out += leg((s * 0.172, 0.42, 0.165), (s * 0.19, 0, 0.195), 0.021, 0.013, DARK_OAK)
        out += leg((s * 0.182, 0.215, -0.215), (s * 0.182, 0.215, 0.18), 0.011, 0.011, DARK_OAK, steps=3)
        out += slab(rounded(0.02, 0.36, 0.006, 2), [(0, 0.355), (0, 0.41)], DARK_OAK, WOOD, ()).move(s * 0.176, 0, -0.01)
    for d in (-0.19, 0.17):
        out += slab(rounded(0.34, 0.02, 0.006, 2), [(0, 0.355), (0, 0.41)], DARK_OAK, WOOD, ()).move(0, 0, d)
    return out


def stool():
    seat = board(0.4, 0.29, 0.1, edge(0.6, 0.645, 0.014), OAK, WOOD, (4, 3), 4)
    # A saddle: low in the middle, and its left and right ends are higher.
    seat.bend(lambda s, y, d: (s, y + np.where(y > 0.62, 1, 0.5) * (0.35 * s**2 - 0.012 * np.clip(1 - (d / 0.13) ** 2, 0, 1)), d))
    out = seat
    for s in (-1, 1):
        for d in (-1, 1):
            out += leg((s * 0.12, 0.61, d * 0.085), (s * 0.185, 0, d * 0.165), 0.019, 0.013, OAK)
        out += leg((s * 0.155, 0.29, -0.126), (s * 0.155, 0.29, 0.126), 0.01, 0.01, OAK, steps=3)
    for d in (-1, 1):
        out += leg((-0.162, 0.215, d * 0.136), (0.162, 0.215, d * 0.136), 0.01, 0.01, OAK, steps=3)
    return out


def table(r, colour):
    a = np.arange(56) * TAU / 56
    ring = np.column_stack([np.cos(a), np.sin(a)]) * r
    # The lower edge of the board is cut away, and the upper one is round.
    top = slab(ring, [(0.035, 0.727), (0.004, 0.744), (0, 0.749), (0.001, 0.755), (0.004, 0.759), (0.008, 0.76)], colour, WOOD, (0.93, 0.84, 0.72, 0.58, 0.42, 0.22))
    foot = lathe([(r * 0.62, 0), (r * 0.625, 0.004), (r * 0.62, 0.009), (r * 0.56, 0.014), (r * 0.35, 0.022), (0.07, 0.034), (0.045, 0.05), (0.037, 0.075), (0.034, 0.12), (0.034, 0.69), (0.05, 0.705), (0.13, 0.715), (0.135, 0.727)], IRON, 32)
    return top + foot


def cone():
    """A lamp of brass. Its bulb is part of the room."""
    outside = [(0.151, 0.0), (0.1505, 0.004), (0.13, 0.036), (0.1, 0.082), (0.065, 0.136), (0.035, 0.181), (0.02, 0.199), (0.011, 0.206), (0.0075, 0.225), (0.003, 0.228)]
    inside = [(0.012, 0.196), (0.03, 0.178), (0.062, 0.13), (0.097, 0.077), (0.127, 0.031), (0.149, 0.0), (0.151, 0.0)]
    return (lathe(outside, BRASS, 40) + lathe(inside, "#e9dfc8", 40)).move(y=0.04)


def paper():
    """A shade of cloth over ribs of wire, 84 cm wide."""
    ribs, steps = 26, 6
    sides, rows = ribs * steps, 17
    t = np.linspace(0.955, 0.045, rows) * math.pi
    a = np.arange(sides) * TAU / sides
    tt, aa = np.meshgrid(t, a, indexing="ij")
    # The cloth hangs a little inside between two ribs.
    between = np.abs(np.sin(aa * ribs / 2))
    r = 0.42 * np.sin(tt) ** 0.8 * (1 - 0.028 * between)
    y = 0.175 * np.cos(tt)
    places = np.column_stack([(r * np.cos(aa)).ravel(), y.ravel(), (r * np.sin(aa)).ravel()])
    out = Form(places, lathe(np.zeros((rows, 2)), IRON, sides).faces, IRON, PAPER)
    # Light shines through the cloth, most of all in the middle, where the bulb is close. The ribs are dark lines.
    glow = 0.55 + 0.45 * np.exp(-((y / 0.09) ** 2)) + 0.25 * np.clip(-y / 0.175, 0, 1)
    out.colour = np.clip((mix(linear("#a4571f"), linear("#ffb466"), 0.25 + 0.75 * between**0.5) * glow[..., None]).reshape(-1, 3), 0, 1)
    return out + lathe([(0.03, 0.17), (0.03, 0.19), (0.012, 0.2), (0.005, 0.21)], IRON, 12)


def leaves(count, spread, y, size=0.012, colour=GREEN):
    """Small bent leaves in a heap."""
    out = None
    for k in range(count):
        t, r = k * 2.4 + random.uniform(-0.3, 0.3), spread * math.sqrt((k + 0.5) / count)
        one = slab(rounded(size * 2.2, size, size / 2, 2), [(0, 0), (0, 0.0012)], mix(colour, colour * 1.7, random.uniform()), PLAIN, ())
        one.bend(lambda s, h, d: (s, h - 9 * s**2, d)).turn(random.uniform(-25, 25), "d").turn(math.degrees(t)).move(math.cos(t) * r, y + random.uniform(0, 0.007), math.sin(t) * r)
        out = one if out is None else out + one
    return out


def crumbs(count, spread, y, size, colours):
    out = None
    for k in range(count):
        t, r = k * 2.4, spread * math.sqrt((k + 0.5) / count)
        one = slab(rounded(size * random.uniform(0.7, 1.4), size, size / 3, 2), [(size * 0.2, 0), (0, size * 0.25), (size * 0.25, size * 0.5)], colours[k % len(colours)], PLAIN, ())
        one.turn(random.uniform(-20, 20), "s").turn(random.uniform(0, 360)).move(math.cos(t) * r, y, math.sin(t) * r)
        out = one if out is None else out + one
    return out


def croissant(almonds=False):
    """A bow of dough. Its layers lie on each other as steps, the highest in the middle."""
    n, sides = 41, 14
    t = np.linspace(-1, 1, n)
    line = np.column_stack([0.056 * np.sin(t * 1.25) / math.sin(1.25), np.zeros(n), 0.022 * t**2])
    layer = np.abs(t) * 3.6
    step = layer - np.floor(layer)
    r = (0.0275 * np.clip(1 - np.abs(t) ** 2.4, 0, 1) ** 0.62 + 0.0045) * (1 + 0.2 * (1 - step) - 0.07)
    out = sweep(line, r, GOLD, sides, CRUST, flat=0.9)
    ring = np.append(np.repeat(step, sides), [0, 0])
    # The upper side is baked darker, and the grooves between the layers stay light.
    up = out.places[:, 1] / 0.027
    out.colour = mix(mix(GOLD, LOAF, 0.5 + 0.5 * up), BROWN, np.clip(0.75 * (1 - ring) * (up > -0.2) * (0.5 + 0.5 * up), 0, 1))
    out.colour = mix(out.colour, CREAM * 0.9, 0.7 * (ring > 0.88))
    out.places[:, 1] = np.maximum(out.places[:, 1] + 0.021, 0.0)
    if almonds:
        out.colour = mix(out.colour, SUGAR, 0.65 * np.clip(up - 0.55, 0, 1) * 2)
        out += crumbs(7, 0.024, 0.046, 0.011, [CREAM, CHOCOLATE, SUGAR])
    return out


def swirl(filling, turns=2.3, w=0.103):
    """A bun of a rolled band. The filling is the dark line between its turns."""
    sides, rings = 38, 15
    phase = lambda r, a: (r * turns + a / TAU) % 1
    groove = lambda r, a: np.exp(-(((phase(r, a) - 0.5) / 0.2) ** 2))
    out, r, a = dome(w, 0.037, w, lambda r, a: np.sqrt(np.clip(1 - r**5, 0, 1)) * (0.66 + 0.34 * (1 - r) - 0.24 * groove(r, a) * (r > 0.08) * (r < 0.93)), GOLD, rings, sides, CRUST)
    dark = groove(r, a) * (r > 0.05) * (r < 0.93)
    out.colour = mix(mix(GOLD, LOAF, 0.3 + 0.5 * np.sin(a * 3) ** 2), filling, dark)
    out.colour = mix(out.colour, BROWN, 0.55 * np.clip((r - 0.86) * 5, 0, 1))
    return out


def knot():
    """A bun of cardamom: a band that goes three times through itself, with sugar."""
    n = 72
    t = np.arange(n + 1) / n * TAU
    line = np.column_stack([0.0125 * (np.sin(t) + 2 * np.sin(2 * t)) * 0.95, 0.021 + 0.0085 * -np.sin(3 * t), 0.0125 * (np.cos(t) - 2 * np.cos(2 * t)) * 0.85])
    out = sweep(line, 0.0135, GOLD, 9, CRUST, ends=False)
    up = out.places[:, 1]
    out.colour = mix(LOAF, BROWN, np.clip((up - 0.028) * 38, 0, 0.75))
    # Dark seeds and pale sugar in small dots.
    dots = random.uniform(size=len(up))
    out.colour = mix(out.colour, CHOCOLATE, 0.6 * (dots < 0.12) * (up > 0.02))
    out.colour = mix(out.colour, SUGAR, 0.7 * (dots > 0.9) * (up > 0.025))
    out.places[:, 1] = np.maximum(up, 0.001)
    return out


def glazed():
    """A long bun with stripes of white glaze over chocolate."""
    out, r, a = dome(0.105, 0.04, 0.066, lambda r, a: np.clip(1 - r**3.2, 0, 1) ** 0.6, GOLD, 9, 40, CRUST, 2.5)
    s, y, d = out.places.T
    out.colour = mix(LOAF, BROWN, np.clip(r * 1.3 - 0.35, 0, 0.6))
    bands = np.sin((s + d * 0.35) * TAU / 0.021)
    glaze = (bands > 0.25) * (r < 0.84)
    out.colour = mix(out.colour, CHOCOLATE, 0.85 * (r < 0.8))
    out.colour = mix(out.colour, SUGAR, 0.95 * glaze)
    out.places[:, 1] += 0.0016 * glaze
    return out


def monkey():
    """A high bun of small pieces of dough with cheese and rocket."""
    rows, sides = 9, 26
    k = np.linspace(0, 1, rows)
    a = np.arange(sides) * TAU / sides
    kk, aa = np.meshgrid(k, a, indexing="ij")
    bumps = np.sin(aa * 5 + np.floor(kk * 3.2) * 1.9) * np.abs(np.sin(kk * math.pi * 3.2))
    r = (0.041 + 0.006 * kk) * (1 + 0.09 * bumps) * np.where(kk > 0.95, 0.8, 1)
    out = Form(np.column_stack([(r * np.cos(aa)).ravel(), (0.064 * kk).ravel(), (r * np.sin(aa)).ravel()]), lathe(np.zeros((rows, 2)), IRON, sides).faces, LOAF, CRUST)
    out.colour = mix(mix(LOAF, GOLD, 0.5 + 0.5 * bumps.ravel()), linear("#8e3a1c"), 0.8 * np.clip(-bumps.ravel(), 0, 1))
    top, r, a = dome(0.082, 0.02, 0.082, lambda r, a: (1 - r**2) * (0.8 + 0.2 * np.sin(a * 4 + r * 9)), SALMON, 4, 18, CRUST)
    top.colour = mix(SALMON, CREAM, 0.5 + 0.5 * np.sin(a * 3 + r * 11))
    return out + top.move(y=0.06) + leaves(8, 0.032, 0.076, 0.013) + crumbs(9, 0.028, 0.079, 0.012, [SUGAR])


def cruffin():
    """A high round bun of thin layers, with cream, berries and a leaf."""
    rows, sides = 15, 28
    k = np.linspace(0, 1, rows)
    a = np.arange(sides) * TAU / sides
    kk, aa = np.meshgrid(k, a, indexing="ij")
    lines = (kk * 4.2 + aa / TAU) % 1
    r = (0.0345 + 0.008 * kk) * (1 + 0.05 * (0.5 - np.abs(lines - 0.5)) * 2) * np.where(kk > 0.97, 0.78, 1)
    out = Form(np.column_stack([(r * np.cos(aa)).ravel(), (0.074 * kk**1.02).ravel(), (r * np.sin(aa)).ravel()]), lathe(np.zeros((rows, 2)), IRON, sides).faces, GOLD, CRUST)
    out.colour = mix(mix(GOLD, LOAF, kk.ravel()), BROWN, 0.75 * np.clip(1 - lines.ravel() * 3.5, 0, 1))
    cream, r, a = dome(0.07, 0.02, 0.07, lambda r, a: (1 - r**2.4) * (0.86 + 0.14 * np.sin(a + r * 13)), CREAM, 5, 20)
    cream.colour = mix(SUGAR, linear("#d98a90"), 0.55 * np.clip(np.sin(a + r * 13), 0, 1))
    berry = dome(0.017, 0.012, 0.017, lambda r, a: np.sqrt(np.clip(1 - r**2, 0, 1)), BERRY, 4, 10)[0]
    return out + cream.move(y=0.071) + berry.move(-0.011, 0.085, 0.004) + leaves(3, 0.012, 0.09, 0.012).move(0.012)


def slice_of(kind):
    """A square of high bread with a heap on it."""
    bread = slab(rounded(0.096, 0.082, 0.012, 3), [(0.003, 0), (0, 0.005), (0, 0.026), (0.001, 0.042), (0.005, 0.049), (0.012, 0.051)], CREAM, CRUST, (0.6,))
    y = bread.places[:, 1]
    bread.colour = mix(mix(CREAM, LOAF, 0.25), LOAF, np.clip((y - 0.036) * 80, 0, 1) + (y < 0.004))
    cheese, r, a = dome(0.084, 0.013, 0.07, lambda r, a: (1 - r**4) * (0.75 + 0.25 * np.sin(a * 5 + r * 7)), SUGAR, 4, 18, PLAIN, 3)
    if kind == "green":
        return bread + cheese.move(y=0.049) + leaves(13, 0.036, 0.059, 0.013)
    fish = None
    for k in range(4):
        band = slab(rounded(0.05, 0.022, 0.008, 3), [(0.002, 0), (0, 0.002), (0.002, 0.004)], mix(SALMON, CREAM, 0.12 * (k % 3)), PLAIN, (0.5,))
        band.bend(lambda s, h, d: (s, h + 0.003 * np.sin(s * 190 + k), d)).turn(k * 50 - 60).move(-0.022 + (k % 2) * 0.042, 0.06 + k * 0.0008, -0.016 + (k // 2) * 0.03)
        fish = band if fish is None else fish + band
    return bread + cheese.move(y=0.049) + fish + leaves(4, 0.026, 0.067, 0.009)

PALE_OAK, OAK_TOP = "#d9ae78", "#cf9c62"


def square_stool(h, w=0.34):
    """A stool of light oak with a flat square seat and four straight legs that lean out."""
    out = board(w, w, 0.02, edge(h - 0.034, h, 0.006, 2), OAK_TOP, WOOD, (3, 3))
    lean = lambda y: 0.022 * (1 - y / h)
    at = w / 2 - 0.045
    for s in (-1, 1):
        for d in (-1, 1):
            post = slab(rounded(0.036, 0.036, 0.005, 2), [(0.004, 0), (0, 0.004), (0, h * 0.35), (0, h * 0.7), (0, h - 0.033)], PALE_OAK, WOOD, ())
            post.uv = np.column_stack([post.places[:, 0] + post.places[:, 2], post.places[:, 1]])
            out += post.bend(lambda x, y, z, s=s, d=d: (x + s * (at + lean(y)), y, z + d * (at + lean(y))))
        # Rungs join the legs below the seat and near the floor, at different heights on the two pairs of sides.
        for y, along in ((h - 0.075, False), (h - 0.075, True), (h * 0.34, False), (h * 0.42, True)):
            long = 2 * (at + lean(y))
            rung = slab(rounded(long, 0.018, 0.004, 2), [(0, y - 0.017), (0, y + 0.017)], PALE_OAK, WOOD, ())
            rung.uv = np.column_stack([rung.places[:, 2] + rung.places[:, 1], rung.places[:, 0]])
            out += rung.move(d=s * (at + lean(y))).turn(90 if along else 0)
    return out


def oak_table(w=0.66, h=0.74):
    """A square table of oak with round edges. The board has a net, because cups and a candle throw shadows on it."""
    out = board(w, w, 0.02, edge(h - 0.034, h, 0.007), OAK_TOP, WOOD, (8, 8))
    at = w / 2 - 0.05
    for s in (-1, 1):
        for d in (-1, 1):
            post = slab(rounded(0.045, 0.045, 0.006, 2), [(0.004, 0), (0, 0.004), (0, h * 0.35), (0, h * 0.7), (0, h - 0.033)], PALE_OAK, WOOD, ())
            post.uv = np.column_stack([post.places[:, 0] + post.places[:, 2], post.places[:, 1]])
            out += post.move(s * at, 0, d * at)
        for along in (False, True):
            rail = slab(rounded(2 * at, 0.02, 0.004, 2), [(0, h - 0.1), (0, h - 0.034)], PALE_OAK, WOOD, ())
            rail.uv = np.column_stack([rail.places[:, 2] + rail.places[:, 1], rail.places[:, 0]])
            out += rail.move(d=s * at).turn(90 if along else 0)
    return out


def disc():
    """A flat white lamp on a thin bent arm. The arm goes to the wall behind it. The light below it is part of the room."""
    shade = lathe([(0.197, 0.003), (0.226, 0.0), (0.231, 0.003), (0.229, 0.007), (0.17, 0.018), (0.09, 0.028), (0.035, 0.034), (0.018, 0.045), (0.004, 0.046)], "#ece9e2", 48)
    turns = np.linspace(0, math.pi, 13)
    bow = [(-0.075 + 0.075 * math.cos(t), 0.2 + 0.075 * math.sin(t), 0) for t in turns]
    line = [(0, 0.04, 0), (0, 0.12, 0), *bow, (-0.165, 0.172, 0), (-0.2, 0.154, 0), (-0.26, 0.15, 0), (-0.46, 0.15, 0)]
    plate = lathe([(0.04, 0), (0.04, 0.012), (0.036, 0.018), (0.002, 0.018)], "#6d7072", 20).turn(90, "s").move(0, 0.15, -0.475)
    return shade + sweep(line, 0.0085, "#6d7072", 8).turn(-90) + plate


def bag():
    """A white paper bag of coffee with a flat folded top."""
    layers = [(0.006, 0), (0, 0.006), (0, 0.06), (0, 0.12), (0, 0.17), (0.001, 0.21), (0.001, 0.235), (0.001, 0.252), (0.003, 0.262), (0.003, 0.27)]
    out = slab(rounded(0.132, 0.078, 0.014, 3), layers, "#e6e1d6", PLAIN, (0.5,))
    # It gets thin towards the fold, and the paper has soft creases.
    out.bend(lambda s, y, d: (s + 0.0015 * np.sin(y * 70), y, d * (1 - 0.86 * np.clip((y - 0.14) / 0.09, 0, 1) ** 1.3) + 0.0018 * np.sin(s * 85 + y * 40) * (y > 0.01)))
    y = out.places[:, 1]
    out.colour = mix(out.colour, out.colour * 0.78, (np.abs(y - 0.235) < 0.003) * 1.0)
    return out


def muffin():
    """A dark muffin in a paper cup with folds, with pieces of chocolate on it."""
    sides = 36
    paper_cup = lathe([(0.004, 0), (0.026, 0), (0.0265, 0.002), (0.031, 0.02), (0.036, 0.04)], "#5a3a26", sides)
    fold = 1 + 0.035 * (np.arange(len(paper_cup.places)) % 2 * 2 - 1) * (paper_cup.places[:, 1] > 0.001)
    paper_cup.places[:, 0] *= fold
    paper_cup.places[:, 2] *= fold
    top, r, a = dome(0.088, 0.036, 0.088, lambda r, a: np.sqrt(np.clip(1 - r**2.6, 0, 1)) * (1 + 0.07 * np.sin(a * 3 + r * 6)), linear("#4a2817"), 8, 26, CRUST)
    top.colour = mix(linear("#53301c"), linear("#2e170d"), 0.5 + 0.5 * np.sin(a * 5 + r * 14))
    return paper_cup + top.move(y=0.036) + crumbs(8, 0.026, 0.066, 0.009, [CHOCOLATE, CHOCOLATE * 1.8])


def sandwich():
    """Two slices of dark bread with a filling, in a band of brown paper."""
    out = None
    for low, high, inset, colour in ((0, 0.018, 0, "#a06a3c"), (0.018, 0.024, -0.003, "#5c7d33"), (0.024, 0.032, 0.001, "#e3c98a"), (0.032, 0.038, -0.002, "#c4574a"), (0.038, 0.043, -0.003, "#6a8a3a"), (0.043, 0.061, 0, "#a06a3c")):
        r = min(0.004, (high - low) / 2)
        part = slab(rounded(0.112, 0.082, 0.01, 3), [(inset + r, low), (inset, low + r), (inset, high - r), (inset + r, high)], colour, CRUST, (0.5,) if high > 0.06 or low == 0 else ())
        part.bend(lambda s, y, d, k=low: (s, y + (0.0015 * np.sin(s * 160 + k * 900) if 0.01 < k < 0.042 else 0), d))
        out = part if out is None else out + part
    band = slab(rounded(0.05, 0.088, 0.008, 3), [(0.002, -0.0005), (0, 0.002), (0, 0.06), (0.002, 0.0635)], "#c2a17a", PLAIN, (0.5,))
    return out + band.move(y=0.0006)


SHELL, LEATHER, BLACK_WOOD, WHITE = "#8b8880", "#6e4a33", "#3a2318", "#ece8de"
CARAMEL, PINK, RED = [linear(c) for c in ("#b9824a", "#d9a7a4", "#8f1f26")]


def shell_chair():
    """A round chair of grey cloth. Its back goes around the guest and is lower at the sides."""
    out = board(0.45, 0.43, 0.17, edge(0.39, 0.468, 0.025), SHELL, PLAIN, (4, 4), 4).move(d=0.02)
    back = board(0.7, 0.4, 0.09, edge(-0.02, 0.02, 0.016), SHELL, PLAIN, (16, 5), 3).turn(-90, "s")
    # High in the middle, 43 cm above the floor at its lower edge, and leaning back.
    back.bend(lambda s, y, d: (s, 0.43 + (y + 0.2) * (1 - 0.55 * np.clip(np.abs(s) / 0.35, 0, 1) ** 2.2), d))
    r = 0.232
    back.bend(lambda s, y, d: ((r - d) * np.sin(s / r) * (1 + 0.12 * (y - 0.43)), y, -(r - d) * np.cos(s / r) * (1 + 0.3 * (y - 0.43) * np.cos(s / r / 2))))
    out += back
    out += slab(rounded(0.3, 0.28, 0.06, 4), [(0, 0.37), (0, 0.392)], IRON, PLAIN, ())
    for s in (-1, 1):
        for d in (-1, 1):
            out += leg((s * 0.12, 0.38, d * 0.11), (s * 0.205, 0, d * 0.21 + 0.01), 0.015, 0.009, IRON, PLAIN)
    return out


def leather_chair():
    """A chair with a dark frame around brown leather, on straight legs, and with arms."""
    seat = board(0.43, 0.42, 0.04, edge(0.4, 0.468, 0.022), LEATHER, PLAIN, (5, 5))
    seat.bend(lambda s, y, d: (s, y + 0.008 * np.where(y > 0.45, np.clip(1 - (s / 0.2) ** 2, 0, 1) * np.clip(1 - (d / 0.2) ** 2, 0, 1), 0), d))
    out = seat.move(d=0.015)
    lean = lambda s, y, d: (s, y + 0.7, d - 0.215 - 0.09 * (y + 0.2))
    out += board(0.37, 0.37, 0.03, edge(-0.022, 0.022, 0.014), LEATHER, PLAIN, (5, 5)).turn(-90, "s").bend(lean)
    for s in (-1, 1):
        out += sweep([(s * 0.2, 0, -0.245), (s * 0.2, 0.2, -0.215), (s * 0.2, 0.45, -0.205), (s * 0.2, 0.7, -0.225), (s * 0.198, 0.905, -0.25)], [0.014, 0.018, 0.02, 0.018, 0.015], BLACK_WOOD, 8, WOOD)
        out += leg((s * 0.198, 0.41, 0.2), (s * 0.2, 0, 0.21), 0.02, 0.014, BLACK_WOOD)
        out += slab(rounded(0.024, 0.39, 0.006, 2), [(0, 0.35), (0, 0.405)], BLACK_WOOD, WOOD, ()).move(s * 0.2, 0, 0)
        out += sweep([(s * 0.2, 0.67, -0.225), (s * 0.235, 0.668, -0.12), (s * 0.252, 0.655, 0.05), (s * 0.252, 0.645, 0.2)], [0.013, 0.017, 0.02, 0.018], BLACK_WOOD, 8, WOOD)
        out += leg((s * 0.252, 0.65, 0.18), (s * 0.25, 0, 0.18), 0.015, 0.014, BLACK_WOOD)
    for d in (-0.2, 0.2):
        out += slab(rounded(0.39, 0.024, 0.006, 2), [(0, 0.35), (0, 0.405)], BLACK_WOOD, WOOD, ()).move(0, 0, d)
    top = np.linspace(-0.205, 0.205, 7)
    out += sweep([(s, 0.9 + 0.018 * (1 - (s / 0.205) ** 2), -0.25) for s in top], 0.017, BLACK_WOOD, 8, WOOD)
    out += sweep([(s, 0.505, -0.212) for s in (-0.2, 0, 0.2)], 0.012, BLACK_WOOD, 6, WOOD)
    return out


def cafe_table(w=0.7, h=0.75):
    """A square board of oak on one black post. The board has a net, because cups and a candle throw shadows on it."""
    out = board(w, w, 0.02, edge(h - 0.032, h, 0.006), OAK_TOP, WOOD, (8, 8))
    out += slab(rounded(0.42, 0.42, 0.02, 3), [(0.002, 0), (0, 0.003), (0, 0.012), (0.004, 0.016)], IRON, PLAIN, (0.5, 0.15))
    out += lathe([(0.05, 0.016), (0.034, 0.026), (0.03, 0.05), (0.03, h - 0.06), (0.05, h - 0.045), (0.12, h - 0.04), (0.12, h - 0.032)], IRON, 20)
    return out


def cake(body, top, trim, count, berries=None, sprinkle=None):
    """A round cake on a silver plate, with `count` small heaps of cream around its edge."""
    plate = lathe([(0.09, 0), (0.1, 0.004), (0.15, 0.009), (0.151, 0.012), (0.1, 0.0125), (0.001, 0.0125)], "#a9acad", 32)
    r, h = 0.128, 0.078
    side = lathe([(r, 0.0125), (r, 0.03), (r, 0.05), (r, h - 0.006), (r - 0.006, h), (r * 0.8, h + 0.001), (r * 0.5, h + 0.002), (0.001, h + 0.002)], WHITE, 32)
    y = side.places[:, 1]
    layers = np.abs(np.sin((y - 0.0125) * math.pi / 0.022)) < 0.45
    side.colour = mix(np.broadcast_to(body, (len(y), 3)), np.broadcast_to(top, (len(y), 3)), y > h - 0.01)
    side.colour = mix(side.colour, side.colour * 0.8, layers * (y < h - 0.01) * 1.0)
    out = plate + side
    for k in range(count):
        a = (k + 0.5) * TAU / count
        heap = dome(0.034, 0.02, 0.034, lambda q, t: (1 - q**1.6) * (0.9 + 0.1 * np.sin(t * 4 + q * 6)), trim, 3, 8)[0]
        out += heap.move(math.cos(a) * r * 0.82, h, math.sin(a) * r * 0.82)
        if berries is not None:
            out += dome(0.015, 0.012, 0.015, lambda q, t: np.sqrt(np.clip(1 - q**2, 0, 1)), berries, 2, 6)[0].move(math.cos(a) * r * 0.82, h + 0.016, math.sin(a) * r * 0.82)
    if sprinkle is not None:
        out += crumbs(14, r * 0.55, h + 0.001, 0.014, sprinkle)
    return out


def cake_slice():
    """A piece of a cake with pale layers."""
    wedge = np.array([(-0.062, 0), (-0.02, -0.0145), (0.02, -0.028), (0.045, -0.036), (0.053, -0.02), (0.055, 0), (0.053, 0.02), (0.045, 0.036), (0.02, 0.028), (-0.02, 0.0145)])
    out = None
    for k, (low, high, colour) in enumerate(((0, 0.018, CARAMEL), (0.018, 0.024, SUGAR), (0.024, 0.042, CARAMEL), (0.042, 0.048, SUGAR), (0.048, 0.062, CARAMEL), (0.062, 0.071, PINK))):
        part = slab(wedge, [(0, low), (0, high)], colour, PLAIN if k % 2 else CRUST, (0.5,) if high > 0.07 else ())
        out = part if out is None else out + part
    return out + dome(0.024, 0.015, 0.024, lambda q, t: 1 - q**1.6, SUGAR, 3, 8)[0].move(0.036, 0.071)


def puff():
    """A light round bun with cream in its middle and sugar on it."""
    low = dome(0.09, 0.032, 0.09, lambda r, a: np.sqrt(np.clip(1 - r**4, 0, 1)) * (0.9 + 0.1 * np.sin(a * 3)), GOLD, 5, 18, CRUST)[0]
    cream = lathe([(0.038, 0.022), (0.044, 0.03), (0.038, 0.038)], CREAM, 18)
    top, r, a = dome(0.084, 0.032, 0.084, lambda r, a: np.sqrt(np.clip(1 - r**2.4, 0, 1)) * (1 + 0.09 * np.sin(a * 4 + r * 8)), LOAF, 6, 18, CRUST)
    top.colour = mix(mix(LOAF, BROWN, 0.35 + 0.35 * np.sin(a * 5 + r * 9)), SUGAR, 0.75 * np.clip(1 - r * 1.5, 0, 1))
    return low + cream + top.move(y=0.036)


def cup_lamp():
    """A lamp in the form of a black cup that hangs upside down, with its saucer above it. The bulb is part of the room."""
    outside = [(0.112, 0), (0.113, 0.004), (0.109, 0.03), (0.098, 0.075), (0.078, 0.115), (0.055, 0.138), (0.05, 0.143), (0.05, 0.155), (0.09, 0.16), (0.148, 0.172), (0.151, 0.176), (0.146, 0.179), (0.06, 0.171), (0.012, 0.175), (0.008, 0.2), (0.002, 0.202)]
    inside = [(0.001, 0.134), (0.03, 0.134), (0.052, 0.132), (0.074, 0.111), (0.094, 0.073), (0.105, 0.03), (0.109, 0.002), (0.112, 0)]
    turns = np.linspace(-math.pi / 2, math.pi / 2, 9)
    handle = [(0.1 + 0.042 * math.cos(t), 0.066 + 0.036 * math.sin(t), 0) for t in turns]
    return lathe(outside, IRON, 36) + lathe(inside, "#d8ccb4", 36) + sweep(handle, 0.007, IRON, 8)


def cut(s, d, marks):
    """How near a place on a loaf is to a cut of the knife, from 0 to 1. A cut is a line from one place to another."""
    out = np.zeros(len(s))
    for (s0, d0), (s1, d1) in marks:
        long = (s1 - s0) ** 2 + (d1 - d0) ** 2
        t = np.clip(((s - s0) * (s1 - s0) + (d - d0) * (d1 - d0)) / long, 0, 1)
        out = np.maximum(out, np.exp(-(((s - s0 - t * (s1 - s0)) ** 2 + (d - d0 - t * (d1 - d0)) ** 2) / 0.006**2)))
    return out


def loaf(marks, tone):
    """A dark loaf of 24 cm with flour on it and open cuts."""
    out, r, a = dome(0.235, 0.125, 0.2, lambda r, a: np.clip(1 - r**2.7, 0, 1) ** 0.52 * (1 + 0.025 * np.sin(a * 3 + r * 5)), LOAF, 12, 30, CRUST, 2.2)
    s, y, d = out.places.T
    open_cut = cut(s, d, marks) * (y > 0.04)
    out.places[:, 1] += 0.007 * open_cut
    out.colour = mix(LOAF * tone * 0.72, BROWN * 0.6, np.clip(0.5 + 0.35 * np.sin(a * 5 + r * 11) * r + 0.2 * np.sin(a * 11 + r * 23), 0, 1))
    flour = np.clip(0.5 + 0.5 * np.sin(r * 30), 0, 1) * (r < 0.8) * 0.2
    out.colour = mix(out.colour, SUGAR * 0.85, flour)
    out.colour = mix(out.colour, linear("#dfae6a"), 0.85 * open_cut)
    # It sinks in at the foot.
    out.places[:, 1] = np.where(r > 0.97, 0.004, out.places[:, 1])
    return out


def around(half_y, half_d, power, count):
    """The outline of a body that lies along s: a rectangle with sides that bend a little."""
    a = np.arange(count) * TAU / count
    c, s = np.cos(a), np.sin(a)
    r = (np.abs(c) ** power + np.abs(s) ** power) ** (-1 / power)
    return np.column_stack([r * c * half_y, r * s * half_d])


def lying(outline, w, r, colour, cover=PLAIN, inner=(0.5,)):
    """A body with this outline of (height, depth) from its left to its right end, with round edges."""
    return slab(outline, edge(-w / 2, w / 2, r), colour, cover, inner).turn(90, "d")


STEEL, WHITE_CUP, KRAFT = [linear(c) for c in ("#a9adaf", "#e9e3d8", "#b08d5e")]


def espresso(w=0.95):
    """A black coffee machine on four legs. Its smooth back looks at the guests, and cups stand on it."""
    black = linear("#17181a")
    out = lying(around(0.15, 0.255, 4.5, 36), w, 0.03, black).bend(lambda s, y, d: (s, y + 0.335, d - 0.02 - 0.18 * y))
    # The edge of the cover on both ends, and the name plate.
    for s in (-1, 1):
        out += lying(around(0.153, 0.258, 4.5, 36), 0.014, 0.004, STEEL * 0.35, inner=()).bend(lambda x, y, d: (x + s * (w / 2 - 0.055), y + 0.335, d - 0.02 - 0.18 * y))
        for d, foot in ((0.13, 0.24), (-0.16, -0.22)):
            out += leg((s * (w / 2 - 0.08), 0.24, d), (s * (w / 2 - 0.05), 0.0, foot), 0.026, 0.018, black, PLAIN)
            out += lathe([(0.03, 0), (0.03, 0.012), (0.018, 0.016)], black, 14).move(s * (w / 2 - 0.05), 0, foot)
    out += slab(rounded(0.13, 0.004, 0.0015, 2), [(0, -0.011), (0, 0.011)], STEEL, PLAIN, ()).move(w * 0.24, 0.37, 0.231)
    out += slab(rounded(w - 0.1, 0.4, 0.03, 4), edge(0.478, 0.49, 0.004, 2), STEEL * 0.6, PLAIN, ()).move(d=-0.05)
    # The rail around the cups.
    rim = rounded(w - 0.08, 0.42, 0.05, 6)
    rim = np.vstack([rim, rim[:1]])
    out += sweep([(s, 0.545, d - 0.05) for s, d in rim], 0.005, black, 6)
    for s in (-0.4, 0, 0.4):
        for d in (-0.26, 0.16):
            out += sweep([(s, 0.48, d), (s, 0.545, d)], 0.004, black, 6)
    # The side of the staff: a tray, two groups with handles, and the pipes for steam.
    out += slab(rounded(w - 0.16, 0.2, 0.02, 3), edge(0.13, 0.17, 0.006, 2), STEEL * 0.7, PLAIN, (0.5,)).move(d=-0.3)
    for s in (-0.2, 0.2):
        out += lathe([(0.03, 0.2), (0.038, 0.205), (0.038, 0.235), (0.045, 0.24), (0.045, 0.3), (0.03, 0.31)], STEEL, 20).move(s, 0, -0.31)
        out += sweep([(s, 0.22, -0.34), (s, 0.22, -0.39), (s, 0.212, -0.42), (s, 0.205, -0.5)], [0.007, 0.012, 0.015, 0.013], black, 10)
    for s in (-0.4, 0.4):
        out += sweep([(s, 0.36, -0.27), (s, 0.35, -0.33), (s, 0.25, -0.35), (s, 0.17, -0.345)], 0.006, STEEL, 8)
    # Paper cups in piles, and glasses.
    for k, (colour, high) in enumerate([(WHITE_CUP, 7), (KRAFT, 6), (WHITE_CUP, 5), (WHITE_CUP, 7), (WHITE_CUP, 4)]):
        for n in range(high):
            out += lathe([(0.03, 0.0), (0.0395, 0.09), (0.0425, 0.092), (0.0425, 0.096), (0.038, 0.096)], colour * (0.93 + 0.04 * (n % 2)), 16).move(-w * 0.41 + k * 0.095, 0.49 + n * 0.014, -0.02 + (k % 2) * 0.05)
        out += lathe([(0.038, 0), (0.001, 0.001)], colour * 0.8, 16).move(-w * 0.41 + k * 0.095, 0.49 + (high - 1) * 0.014 + 0.09, -0.02 + (k % 2) * 0.05)
    for k in range(8):
        glass = tumbler([linear("#b5431c"), linear("#8f9492"), IRON_GLASS, linear("#6e2413")][k % 4], 16)
        out += glass.move(w * 0.12 + (k % 4) * 0.095, 0.49, 0.07 - (k // 4) * 0.11)
    return out


IRON_GLASS = linear("#2b2624")


def tumbler(colour, ribs=20):
    """A glass with upright ribs."""
    sides = ribs * 2
    out = lathe([(0.028, 0), (0.031, 0.004), (0.033, 0.03), (0.0375, 0.068), (0.039, 0.086), (0.037, 0.087), (0.0345, 0.066), (0.03, 0.02), (0.001, 0.018)], colour, sides)
    y, outside = out.places[:, 1], np.repeat(np.arange(9) < 5, sides)
    rib = np.tile(np.arange(sides) % 2, 9)
    k = 1 - 0.045 * rib * outside * (y > 0.002) * (y < 0.08)
    out.places[:, 0] *= k
    out.places[:, 2] *= k
    # Light goes through the walls, so the ribs differ, and the coffee inside is dark.
    out.colour = mix(out.colour * (1.15 - 0.4 * rib[:, None] * outside[:, None]), linear("#24130c"), (~outside & (y < 0.03)) * 1.0)
    return out


def grinder():
    """A black coffee grinder with a hopper full of beans."""
    black, beans = linear("#17181a"), linear("#2c1810")
    out = slab(rounded(0.2, 0.25, 0.03, 4), edge(0, 0.03, 0.008, 2), black, PLAIN, (0.5,))
    out += slab(rounded(0.15, 0.17, 0.05, 5), [(0.012, 0.028), (0.006, 0.06), (0, 0.12), (0, 0.24), (-0.012, 0.29), (-0.012, 0.35), (0.01, 0.37)], black, PLAIN, (0.5,)).move(d=-0.02)
    out += lathe([(0.0, 0), (0.028, 0), (0.028, 0.004), (0.0, 0.004)], STEEL, 20).turn(90, "s").move(0, 0.2, 0.07)
    out += lathe([(0.055, 0.365), (0.06, 0.385), (0.055, 0.39), (0.105, 0.5), (0.108, 0.53)], beans, 28).move(d=-0.02)
    out += lathe([(0.11, 0.528), (0.111, 0.545), (0.1, 0.552), (0.02, 0.556), (0.001, 0.556)], black, 28).move(d=-0.02)
    out += lathe([(0.018, 0.2), (0.022, 0.25)], STEEL, 14).move(d=-0.135)
    return out


def toaster(w=0.55):
    """A small oven of steel with rows of slots in its back. Its glass door looks at the staff."""
    out = slab(rounded(w, 0.46, 0.02, 4), edge(0.03, 0.35, 0.012), STEEL, PLAIN, (0.66, 0.33))
    y = out.places[:, 1]
    out.colour = mix(STEEL * 0.72, STEEL, np.clip((y - 0.05) / 0.3, 0, 1))
    for s in (-1, 1):
        for d in (-0.18, 0.18):
            out += lathe([(0.016, 0), (0.018, 0.004), (0.014, 0.032)], IRON, 12).move(s * (w / 2 - 0.05), 0, d)
    slot = lambda: slab(rounded(0.05, 0.004, 0.0018, 2), [(0, -0.004), (0, 0.004)], linear("#1b1c1d"), PLAIN, ())
    for row in range(6):
        for k in range(4):
            out += slot().move(-0.105 + k * 0.07, 0.12 + row * 0.028, 0.2295)
    out += slab(rounded(w - 0.13, 0.012, 0.004, 2), [(0.004, 0.08), (0, 0.084), (0, 0.306), (0.004, 0.31)], linear("#0c0c0d"), PLAIN, ()).move(-0.03, 0, -0.232)
    out += sweep([(-0.2, 0.3, -0.24), (-0.19, 0.302, -0.268), (0.13, 0.302, -0.268), (0.14, 0.3, -0.24)], 0.008, STEEL, 8)
    for k in range(3):
        out += lathe([(0.017, 0), (0.016, 0.018), (0.001, 0.019)], IRON, 14).turn(-90, "s").move(w / 2 - 0.045, 0.13 + k * 0.07, -0.228)
    # A tray on top.
    return out + slab(rounded(0.46, 0.33, 0.02, 3), [(0.012, 0.35), (0, 0.352), (-0.004, 0.366)], STEEL * 0.85, PLAIN, (0.92, 0.5))


def bouquet():
    """A white vase with folds, and dried grass, seeds and grey leaves in it."""
    sides = 40
    line = [(0.001, 0.002), (0.045, 0), (0.052, 0.006), (0.074, 0.05), (0.084, 0.09), (0.078, 0.13), (0.05, 0.175), (0.042, 0.2), (0.05, 0.235), (0.066, 0.262), (0.06, 0.262), (0.036, 0.21), (0.001, 0.2)]
    out = lathe(line, linear("#ded9cf"), sides, PLAIN)
    r = np.repeat([p[0] for p in line], sides)
    a = np.tile(np.arange(sides) * TAU / sides, len(line))
    fold = 1 + 0.075 * np.sin(a * 8 + out.places[:, 1] * 9) * np.clip(r / 0.05, 0, 1)
    out.places[:, 0] *= fold
    out.places[:, 2] *= fold
    straw, leaf, seed_red = linear("#d8c39c"), linear("#33463c"), linear("#7d2230")
    for k in range(17):
        turn, lean = k * 2.4, 0.1 + 0.5 * ((k * 7) % 10) / 10
        high = (0.36 + 0.1 * ((k * 3) % 5) / 4) * (1 - 0.32 * lean)
        end = np.array([math.cos(turn) * lean * 0.42, 0.2 + high, math.sin(turn) * lean * 0.36])
        start = np.array([math.cos(turn) * 0.02, 0.2, math.sin(turn) * 0.02])
        t = np.linspace(0, 1, 6)[:, None]
        stem = start * (1 - t) + end * t
        stem[:, 1] += 0.05 * np.sin(t[:, 0] * math.pi) * lean * 2
        out += sweep(stem, 0.0022, straw * 0.7, 5)
        way = stem[-1] - stem[-2]
        if k % 3 == 0:
            # A plume of grass.
            tip = np.array([stem[-1] + way * n * 0.42 for n in range(6)])
            out += sweep(tip, [0.006, 0.02, 0.026, 0.024, 0.016, 0.003], mix(straw, SUGAR, 0.4), 9, CRUST)
        elif k % 3 == 1:
            # Round leaves in pairs along the stem.
            for n in range(2, 6):
                for side in (-1, 1):
                    one = slab(rounded(0.046, 0.04, 0.019, 4), [(0, 0), (0, 0.0012)], leaf * (0.8 + 0.12 * ((n + k) % 4)), PLAIN, ())
                    one.bend(lambda s, h, d: (s + 0.024, h - 5 * s**2, d)).turn(30 * side + 8 * n, "d").turn(math.degrees(turn) + 90 * side + 20 * n)
                    out += one.move(*(stem[n]))
        else:
            for n in range(9):
                spot = stem[-1] + way * (n - 5) * 0.14 + random.normal(0, 0.009, 3)
                out += dome(0.017, 0.013, 0.017, lambda q, t: np.sqrt(np.clip(1 - q**2, 0, 1)), seed_red if k % 2 else mix(straw, SUGAR, 0.5), 3, 6, CRUST)[0].move(*spot)
    return out


def coat(colour, long=0.92):
    """A winter coat that hangs from a hook at the height 0, in front of a wall. Its cloth has folds, and the front is a little open."""
    c = linear(colour)
    rows = [(0.0, 0.035, 0.03), (-0.03, 0.075, 0.045), (-0.06, 0.13, 0.055), (-0.1, 0.185, 0.062), (-0.16, 0.205, 0.07), (-0.3, 0.2, 0.078), (-0.5, 0.2, 0.082), (-0.7, 0.215, 0.09), (-long + 0.03, 0.235, 0.1), (-long, 0.237, 0.1), (-long + 0.02, 0.225, 0.09)]
    sides = 56
    a = np.arange(sides) * TAU / sides
    line = np.array(rows)
    out = Form([(0, 0, 0)] * (len(rows) * sides), [f[::-1] for f in grid(len(rows), sides, closed=True)], c)
    y = np.repeat(line[:, 0], sides)
    t = np.tile(a, len(rows))
    low = np.clip((-y - 0.12) / long, 0, 1)
    fold = 1 + low * (0.09 * np.sin(t * 7 + 0.6 + y * 3) + 0.06 * np.sin(t * 11 + 2)) + 0.02 * np.sin(t * 5 + y * 25)
    # The front edge: one side lies over the other.
    front = np.exp(-(((t - TAU / 4 - 0.12 + 0.1 * low) / 0.09) ** 2))
    out.places = np.column_stack([np.repeat(line[:, 1], sides) * np.cos(t) * fold, y, np.repeat(line[:, 2], sides) * (np.sin(t) * fold - 0.35 * front * (y < -0.05)) + 0.075])
    out.places[:, 2] = np.maximum(out.places[:, 2], 0.012)
    out.uv = np.column_stack([out.places[:, 0], out.places[:, 1]])
    out.colour = c * (1 - 0.45 * front[:, None]) * (1 + 0.5 * (fold - 1)[:, None])
    for s in (-1, 1):
        sleeve = [(s * 0.12, -0.085, 0.075), (s * 0.15, -0.105, 0.076), (s * 0.182, -0.135, 0.082), (s * 0.206, -0.19, 0.09), (s * 0.225, -0.32, 0.1), (s * 0.23, -0.48, 0.115), (s * 0.222, -0.62, 0.125), (s * 0.22, -0.68, 0.125)]
        out += sweep(sleeve, [0.02, 0.043, 0.056, 0.063, 0.06, 0.054, 0.048, 0.046], c * 0.94, 12)
        out += sweep([(s * 0.22, -0.665, 0.125), (s * 0.22, -0.69, 0.125)], 0.05, c * 0.8, 12)
        out += slab(rounded(0.11, 0.008, 0.003, 2), [(0, -0.6), (0, -0.585)], c * 0.7, PLAIN, ()).move(s * 0.1, 0, 0.168)
    # The hood falls to the front of the hook.
    out += sweep([(-0.1, -0.055, 0.07), (-0.085, -0.075, 0.12), (0, -0.115, 0.15), (0.085, -0.075, 0.12), (0.1, -0.055, 0.07)], [0.024, 0.036, 0.042, 0.036, 0.024], c * 0.88, 12)
    for k in range(4):
        out += lathe([(0.011, 0), (0.01, 0.004), (0.001, 0.005)], c * 0.35, 12).turn(90, "s").move(0.03, -0.2 - k * 0.13, 0.15 + 0.004 * k)
    return out


BENT_WOOD = "#1d1714"


def hoop(points, thick, colour, sides=9):
    """A bent stick through these points, with round bends between them."""
    points = np.asarray(points, float)
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
    t = np.linspace(0, far[-1], len(points) * 4 - 3)
    line = np.column_stack([np.interp(t, far, points[:, k]) for k in range(3)])
    for _ in range(3):
        line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
    return sweep(line, thick, colour, sides, WOOD)


def bent_chair():
    """A black chair of bent wood: a round seat, and two hoops one in the other as its back."""
    a = np.arange(40) * TAU / 40
    ring = np.column_stack([np.cos(a) * 0.2, np.sin(a) * 0.198])
    out = slab(ring, edge(0.435, 0.468, 0.012), BENT_WOOD, WOOD, (0.86, 0.55, 0.25)).move(d=0.01)
    # The seat is a little lower than its ring.
    r = np.hypot(out.places[:, 0], out.places[:, 2] - 0.01)
    out.places[:, 1] -= 0.008 * np.clip(1 - (r / 0.17) ** 6, 0, 1) * (out.places[:, 1] > 0.46)
    out.colour = mix(out.colour, linear("#33241a"), (r < 0.172) * 0.9)
    lean = lambda y: -0.17 - 0.075 * max(0, (y - 0.44) / 0.45) - 0.05 * max(0, (0.44 - y) / 0.44)
    outer = [(-0.2, 0), (-0.185, 0.22), (-0.172, 0.44), (-0.188, 0.6), (-0.198, 0.74), (-0.165, 0.855), (-0.08, 0.905), (0, 0.912), (0.08, 0.905), (0.165, 0.855), (0.198, 0.74), (0.188, 0.6), (0.172, 0.44), (0.185, 0.22), (0.2, 0)]
    # The hoop goes around the back of the guest.
    out += hoop([(s, y, lean(y) + 0.9 * s * s * (y > 0.5)) for s, y in outer], 0.0145, BENT_WOOD)
    inner = [(-0.1, 0.45), (-0.112, 0.58), (-0.115, 0.7), (-0.075, 0.795), (0, 0.825), (0.075, 0.795), (0.115, 0.7), (0.112, 0.58), (0.1, 0.45)]
    out += hoop([(s, y, lean(y) + 0.012 + 0.9 * s * s) for s, y in inner], 0.0105, BENT_WOOD)
    for s in (-1, 1):
        out += hoop([(s * 0.13, 0.44, 0.14), (s * 0.14, 0.3, 0.158), (s * 0.152, 0.15, 0.175), (s * 0.168, 0, 0.2)], 0.0145, BENT_WOOD)
    b = np.arange(33) * TAU / 32
    return out + sweep([(0.153 * math.cos(t), 0.225, 0.156 * math.sin(t) + 0.0) for t in b], 0.0085, BENT_WOOD, 8, WOOD, ends=False)


def pot(line, colour, sides=20):
    return lathe(line, colour, sides)


DOUGH, GLAZE, LILAC, ORANGE, BERRY_RED, JAM = [linear(c) for c in ("#c99350", "#e8d7c0", "#8d76a8", "#d9832f", "#a81c28", "#5d1220")]


def berry(size, colour):
    return dome(size, size * 0.8, size, lambda q, t: np.sqrt(np.clip(1 - q**2, 0, 1)), colour, 3, 8)[0]


def swirl_of(r, h, colour):
    """A heap of cream from a bag."""
    return dome(r * 2, h, r * 2, lambda q, t: (1 - q**1.3) * (1 + 0.12 * np.sin(t * 6 + q * 9)), colour, 6, 18)[0]


def tart():
    """A small round tart with red berries on cream."""
    out = pot([(0.032, 0), (0.042, 0.024), (0.043, 0.028), (0.039, 0.028), (0.036, 0.022), (0.001, 0.022)], DOUGH, 24)
    out.cover[:] = CRUST
    out += swirl_of(0.036, 0.016, SUGAR).move(y=0.02)
    for k in range(6):
        out += berry(0.019, BERRY_RED * (0.8 + 0.1 * (k % 3))).move(math.cos(k * TAU / 6) * 0.023, 0.026, math.sin(k * TAU / 6) * 0.023)
    return out + berry(0.02, BERRY_RED).move(y=0.034)


def mousse(body, top, berries):
    """A small round cake in layers, with cream and a berry."""
    y = [0, 0.012, 0.012, 0.03, 0.03, 0.036]
    out = pot([(0.036, 0.0), (0.036, 0.012), (0.0355, 0.013), (0.0355, 0.034), (0.034, 0.039), (0.028, 0.041), (0.001, 0.041)], body, 24)
    out.colour = mix(out.colour, CARAMEL * 0.7, (out.places[:, 1] < 0.0125) * 1.0)
    out.colour = mix(out.colour, np.broadcast_to(top, out.colour.shape), (out.places[:, 1] > 0.036) * 1.0)
    out += lathe([(0.044, -0.001), (0.045, 0.0015), (0.001, 0.0015)], "#c9b071", 20)
    return out + swirl_of(0.019, 0.02, SUGAR).move(y=0.04) + berry(0.016, berries).move(0.004, 0.055, 0.002)


def tray_cake(body, top):
    """A low cake of 28 by 20 cm that is cut into pieces, on a silver tray."""
    out = slab(rounded(0.3, 0.22, 0.015, 3), edge(0, 0.006, 0.002, 2), "#a9acad", PLAIN, ())
    for i in range(4):
        for k in range(2):
            one = slab(rounded(0.066, 0.094, 0.004, 2), [(0.001, 0.006), (0, 0.008), (0, 0.021), (0, 0.022), (0, 0.034), (0.001, 0.04), (0.004, 0.042)], body, CRUST, (0.6,))
            y = one.places[:, 1]
            one.colour = mix(one.colour, np.broadcast_to(SUGAR, one.colour.shape), ((y > 0.0215) & (y < 0.03)) * 0.8)
            one.colour = mix(one.colour, np.broadcast_to(top, one.colour.shape), (y > 0.038) * 1.0)
            out += (one + swirl_of(0.011, 0.01, SUGAR).move(y=0.041) + berry(0.012, BERRY_RED).move(0, 0.047)).move((i - 1.5) * 0.0695, 0, (k - 0.5) * 0.098)
    return out


def gift(colour, ribbon, w=0.2, h=0.07, d=0.13):
    """A box of sweets with a ribbon and a bow."""
    c, r = linear(colour), linear(ribbon)
    out = slab(rounded(w, d, 0.004, 2), edge(0, h * 0.62, 0.002, 2), c * 0.92, PLAIN, ()) + slab(rounded(w + 0.006, d + 0.006, 0.004, 2), edge(h * 0.6, h, 0.002, 2), c, PLAIN, ())
    out += slab(rounded(0.016, d + 0.0085, 0.001, 2), [(0, 0.001), (0, h + 0.0012)], r, PLAIN, ()) + slab(rounded(w + 0.0085, 0.016, 0.001, 2), [(0, 0.001), (0, h + 0.0014)], r, PLAIN, ())
    for s in (-1, 1):
        t = np.linspace(0, TAU, 13)
        out += sweep([(s * 0.021 * (1 - math.cos(x)), h + 0.006 + 0.016 * math.sin(x / 2), 0.012 * math.sin(x)) for x in t], 0.0052, r, 6, flat=0.4)
        out += sweep([(0, h + 0.006, 0), (s * 0.018, h + 0.006, 0.02), (s * 0.03, h + 0.002, 0.04)], [0.004, 0.006, 0.005], r * 0.9, 6, flat=0.3)
    return out + berry(0.013, r).move(y=h + 0.003)


def basket():
    """A tall open basket of thin canes around a jar."""
    cane = linear("#b98f58")
    profile = [(0.07, 0), (0.1, 0.06), (0.112, 0.13), (0.1, 0.2), (0.07, 0.26), (0.05, 0.31), (0.055, 0.36)]
    out = None
    for k in range(22):
        a = k * TAU / 22
        one = sweep([(r * math.cos(a + y * 0.8), y + 0.004, r * math.sin(a + y * 0.8)) for r, y in profile], 0.0026, cane * (0.85 + 0.1 * (k % 3)), 5)
        out = one if out is None else out + one
    for r, y in profile:
        t = np.arange(29) * TAU / 28
        out += sweep([(r * math.cos(x), y + 0.004, r * math.sin(x)) for x in t], 0.0038, cane, 6, ends=False)
    return out + lathe([(0.05, 0.004), (0.06, 0.03), (0.06, 0.17), (0.035, 0.21), (0.035, 0.23), (0.001, 0.232)], "#7d5a32", 20)


def cake_stand():
    """A glass stand with bags of biscuits that are tied at the top."""
    glass = linear("#a9b1b0")
    out = lathe([(0.075, 0), (0.078, 0.004), (0.03, 0.016), (0.012, 0.04), (0.018, 0.07), (0.012, 0.1), (0.03, 0.116), (0.15, 0.124), (0.153, 0.134), (0.15, 0.135), (0.146, 0.128), (0.001, 0.126)], glass, 36)
    for k in range(6):
        a = k * TAU / 5
        far = 0.09 if k < 5 else 0
        bag = lathe([(0.03, 0), (0.042, 0.02), (0.04, 0.06), (0.026, 0.092), (0.007, 0.104), (0.009, 0.11), (0.026, 0.14), (0.024, 0.141), (0.006, 0.112)], mix(DOUGH, SUGAR, 0.15 + 0.12 * (k % 3)), 18, CRUST)
        bag.colour = mix(bag.colour, SUGAR, (bag.places[:, 1] > 0.09) * 0.75)
        fold = 1 + 0.08 * np.sin(np.arctan2(bag.places[:, 2], bag.places[:, 0]) * 9) * (bag.places[:, 1] > 0.05)
        bag.places[:, 0] *= fold
        bag.places[:, 2] *= fold
        bag += lathe([(0.0095, 0.101), (0.011, 0.105), (0.0095, 0.109)], BERRY_RED, 12)
        out += bag.move(math.cos(a) * far, 0.128 + (0.0 if k < 5 else 0.045), math.sin(a) * far)
    return out


def sconce():
    """Two black cups on bent arms beside each other, which light the wall above them. The bulbs are part of the room."""
    out = lathe([(0.05, 0), (0.05, 0.01), (0.035, 0.018), (0.001, 0.02)], IRON, 24).turn(90, "s").move(0, -0.1, -0.16)
    for s in (-1, 1):
        cup = lathe([(0.02, -0.075), (0.045, -0.07), (0.066, -0.035), (0.078, 0.02), (0.082, 0.05), (0.078, 0.05), (0.072, 0.02), (0.058, -0.034), (0.001, -0.055)], IRON, 28)
        cup.colour = mix(cup.colour, linear("#d8ccb4"), np.repeat(np.arange(9) >= 5, 28) * 1.0)
        cup += lathe([(0.025, -0.088), (0.075, -0.08), (0.088, -0.072), (0.086, -0.07), (0.03, -0.078)], IRON, 28)
        out += cup.move(s * 0.15)
        out += hoop([(0, -0.1, -0.15), (s * 0.02, -0.12, -0.08), (s * 0.08, -0.16, -0.02), (s * 0.15, -0.14, 0), (s * 0.15, -0.08, 0)], 0.007, IRON)
    return out


def clip_lamp():
    """A black work lamp on an arm that is fixed to the edge of a shelf. It looks forward and down."""
    out = slab(rounded(0.03, 0.05, 0.005, 2), edge(0, 0.05, 0.004, 2), IRON, PLAIN, ())
    out += hoop([(0, 0.05, 0), (0, 0.16, 0.02), (0, 0.26, 0.1), (0, 0.24, 0.17)], 0.006, IRON)
    head = lathe([(0.068, 0), (0.03, 0.06), (0.022, 0.095), (0.018, 0.1), (0.001, 0.101)], IRON, 24)
    head += lathe([(0.001, 0.07), (0.028, 0.056), (0.067, 0)], "#d8ccb4", 24)
    return out + head.turn(-35, "s").move(0, 0.17, 0.215)


def mirror_cabinet(w=0.72, h=2.15):
    """A tall mirror in a frame of dark carved wood, with turned posts, a drawer and a crown."""
    dark = "#2a1a12"
    out = slab(rounded(w, 0.28, 0.012, 2), edge(0, 0.1, 0.01, 2), dark, WOOD, ()).move(d=0.15)
    out += slab(rounded(w - 0.05, 0.24, 0.006, 2), [(0, 0.1), (0, 0.42)], dark, WOOD, ()).move(d=0.13)
    out += slab(rounded(w, 0.29, 0.012, 2), edge(0.42, 0.455, 0.01), dark, WOOD, (0.6,)).move(d=0.15)
    out += board(w - 0.16, 0.2, 0.012, edge(0, 0.016, 0.006, 2), dark, WOOD, (3, 1)).turn(90, "s").move(0, 0.26, 0.25)
    for s in (-0.13, 0.13):
        out += lathe([(0.012, 0), (0.014, 0.01), (0.001, 0.02)], BRASS, 14).turn(-90, "s").move(s, 0.26, 0.262)
    # The back, the sides and the glass.
    out += slab(rounded(w - 0.06, 0.03, 0.004, 2), [(0, 0.455), (0, h - 0.25)], dark, WOOD, ()).move(d=0.03)
    # The glass has a net, because its edge lies in the dark behind the frame.
    out += board(w - 0.26, h - 0.87, 0.004, [(0, 0), (0, 0.006)], "#a39d8d", PLAIN, (6, 12)).turn(-90, "s").move(0, (h + 0.21) / 2, 0.048)
    for s in (-1, 1):
        post = [(0.03, 0.455), (0.036, 0.47), (0.02, 0.5), (0.03, 0.54), (0.018, 0.58)]
        for k in range(9):
            y = 0.62 + k * (h - 1.0) / 9
            post += [(0.02, y), (0.029, y + 0.045), (0.021, y + 0.09)]
        post += [(0.018, h - 0.34), (0.034, h - 0.3), (0.024, h - 0.27), (0.036, h - 0.25)]
        out += lathe(post, dark, 16, WOOD).move(s * (w / 2 - 0.055), 0, 0.1)
        frame = slab(rounded(0.05, 0.03, 0.01, 3), [(0, 0.5), (0, h - 0.29)], dark, WOOD, ())
        out += frame.move(s * (w / 2 - 0.13), 0, 0.055)
    for y in (0.5, h - 0.34):
        out += slab(rounded(w - 0.22, 0.034, 0.01, 3), edge(y, y + 0.05, 0.008, 2), dark, WOOD, ()).move(d=0.057)
    out += slab(rounded(w + 0.03, 0.2, 0.012, 2), [(0.03, h - 0.25), (0.012, h - 0.215), (0.012, h - 0.2), (0, h - 0.18), (0, h - 0.165), (0.006, h - 0.16)], dark, WOOD, (0.6,)).move(d=0.105)
    # The crown is a flat board with a round upper side, two scrolls and a shell.
    t = np.linspace(0, math.pi, 25)
    crown = np.array([(math.cos(x) * (w / 2 - 0.03), 0.16 * math.sin(x) ** 0.7 * (0.72 + 0.28 * abs(math.cos(x * 2)))) for x in t])
    out += slab(crown, edge(0, 0.03, 0.006, 2), dark, WOOD, (0.6,)).turn(-90, "s").move(0, h - 0.16, 0.07)
    for s in (-1, 1):
        x = np.linspace(0, 4.4 * math.pi, 34)
        r = 0.045 * (1 - x / x[-1] * 0.8)
        out += sweep([(s * (0.17 + v * math.cos(q)), h - 0.1 + v * math.sin(q), 0.115) for v, q in zip(r, x)], 0.007, "#3b261a", 7, WOOD)
    for k in range(7):
        a = math.radians(18 + 24 * k)
        out += sweep([(0, h - 0.12, 0.11), (math.cos(a) * 0.035, h - 0.12 + math.sin(a) * 0.045, 0.122), (math.cos(a) * 0.07, h - 0.12 + math.sin(a) * 0.09, 0.112)], [0.004, 0.01, 0.007], "#3b261a", 7, WOOD)
    return out


def carved_shelf(w=0.72):
    """A small shelf of carved oak with jars on it and black cups below it."""
    tone = "#8a5a33"
    t = np.linspace(-1, 1, 41)
    low = np.column_stack([t * w / 2, -0.24 - 0.035 * np.cos(t * math.pi * 3) - 0.03 * (1 - t**2)])
    line = np.vstack([low, [(w / 2, 0.02), (-w / 2, 0.02)]])
    line[:, 1] += 0.13
    out = slab(line, edge(0, 0.02, 0.005, 2), tone, WOOD, (0.8, 0.4)).turn(-90, "s").move(0, -0.13, 0.002)
    out += slab(rounded(w + 0.04, 0.19, 0.01, 2), edge(0.0, 0.025, 0.007, 2), tone, WOOD, (0.6,)).move(d=0.095)
    for s in (-1, 1):
        out += hoop([(s * (w / 2 - 0.05), 0, 0.16), (s * (w / 2 - 0.05), -0.05, 0.12), (s * (w / 2 - 0.05), -0.07, 0.07), (s * (w / 2 - 0.05), -0.17, 0.03)], 0.012, tone)
        x = np.linspace(0, 3.6 * math.pi, 26)
        out += sweep([(s * (0.13 + 0.045 * (1 - v / 14) * math.cos(v)), -0.11 + 0.045 * (1 - v / 14) * math.sin(v), 0.026) for v in x], 0.006, "#6f4526", 6, WOOD)
    for k in range(5):
        a = (k + 0.5) * TAU / 5
        out += berry(0.026, linear("#9a673c")).turn(90, "s").move(math.cos(a) * 0.022, -0.11 + math.sin(a) * 0.022, 0.022)
    for k, s in enumerate((-0.25, -0.13, 0.12, 0.24)):
        jar = lathe([(0.04, 0), (0.046, 0.006), (0.046, 0.09), (0.04, 0.1), (0.04, 0.106), (0.047, 0.108), (0.047, 0.12), (0.01, 0.126), (0.01, 0.138), (0.001, 0.14)], ["#8f8b82", "#6f6b64"][k % 2], 22)
        out += jar.move(s, 0.025, 0.095)
    for k in range(4):
        out += sweep([(-0.24 + k * 0.16, 0, 0.12), (-0.24 + k * 0.16, -0.03, 0.12), (-0.24 + k * 0.16, -0.04, 0.128)], 0.003, IRON, 6)
        mug = lathe([(0.024, -0.07), (0.036, -0.055), (0.04, 0), (0.037, 0), (0.033, -0.05), (0.001, -0.062)], IRON, 18)
        a = np.linspace(-math.pi / 2, math.pi / 2, 7)
        mug += sweep([(0.036 + 0.022 * math.cos(x), -0.03 + 0.02 * math.sin(x), 0) for x in a], 0.0045, IRON, 6)
        out += mug.turn(90, "d").move(-0.24 + k * 0.16 + 0.03, -0.075, 0.125)
    return out


def newspapers():
    """Three newspapers on wooden sticks that hang from a hook at the height 0."""
    out = None
    for k in range(3):
        stick = sweep([(0, 0.02, 0), (0, -0.3, 0), (0, -0.62, 0)], [0.009, 0.009, 0.008], "#6e4526", 8, WOOD)
        rows, columns = 9, 11
        q, t = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, 1, columns), indexing="ij")
        sheets = None
        for n in range(3):
            wave = 0.018 * np.sin(q * 5 + n + k) * t + 0.012 * n * t
            places = np.column_stack([(0.006 + t * (0.27 - 0.02 * n)).ravel(), (-0.05 - q * 0.42 - 0.13 * t**1.5).ravel(), (wave + 0.004 * n).ravel()])
            front = Form(places, grid(rows, columns), "#b9b4a8")
            print_ = (np.sin(q * 70) > -0.2) & (np.abs(t - 0.5) < 0.42) & (np.abs(q - 0.55) < 0.4) & (np.abs(t - 0.5) > 0.03)
            front.colour = mix(front.colour, linear("#77736b"), print_.ravel() * 0.55)
            front.colour = mix(front.colour, linear("#3a3937"), ((np.abs(q - 0.1) < 0.05) & (np.abs(t - 0.45) < 0.32)).ravel() * 0.8)
            back = Form(places - (0, 0, 0.0015), [f[::-1] for f in front.faces], front.colour)
            sheets = front + back if sheets is None else sheets + front + back
        out = (stick + sheets).turn(-28 + 17 * k).move(-0.03 + k * 0.025, 0, 0.05 + 0.045 * k) + out if out is not None else (stick + sheets).turn(-28).move(-0.03, 0, 0.05)
    return out


def cord(w=0.86):
    """A red cord between two posts of brass, with hooks. The sign on it is part of the room."""
    red = linear("#6d1a20")
    out = None
    for s in (-1, 1):
        post = lathe([(0.13, 0), (0.132, 0.008), (0.12, 0.018), (0.03, 0.03), (0.019, 0.05), (0.019, 0.88), (0.03, 0.89), (0.03, 0.905), (0.018, 0.915), (0.034, 0.95), (0.026, 0.98), (0.001, 0.99)], BRASS, 28).move(s * w / 2)
        out = post if out is None else out + post
    t = np.linspace(-1, 1, 29)
    line = np.column_stack([t * (w / 2 - 0.04), 0.7 + 0.18 * t**2, np.zeros(29)])
    rope = sweep(line, 0.016, red, 12)
    turn = np.sin(np.arctan2(rope.places[:, 2], 0.02) * 2 + rope.places[:, 0] * 130)
    rope.colour = rope.colour * (0.85 + 0.25 * turn[:, None])
    for s in (-1, 1):
        rope += sweep([(s * (w / 2 - 0.075), 0.835, 0), (s * (w / 2 - 0.045), 0.872, 0), (s * (w / 2 - 0.018), 0.898, 0)], [0.02, 0.018, 0.008], BRASS, 12)
    return out + rope


MODELS = {
    "chair": chair, "stool": stool, "table": lambda: table(0.36, "#74492b"), "bigTable": lambda: table(0.55, "#5e432e"), "cone": cone, "paper": paper,
    "Croissant": croissant, "Mandli-šokolaadi croissant": lambda: croissant(True), "Itaalia ahvileib": monkey, "Kardemonisai": knot,
    "Moonirull": lambda: swirl(CHOCOLATE * 0.7), "Kaneelirull": lambda: swirl(linear("#7a3d16"), 2.1), "Šokolaadisai": glazed, "Cruffin": cruffin,
    "green": lambda: slice_of("green"), "salmon": lambda: slice_of("salmon"),
    "oakStool": lambda: square_stool(0.645), "lowStool": lambda: square_stool(0.465), "oakTable": oak_table, "disc": disc, "bag": bag, "muffin": muffin, "sandwich": sandwich,
    "shellChair": shell_chair, "leatherChair": leather_chair, "cafeTable": cafe_table,
    "cakeCream": lambda: cake(CREAM, SUGAR, SUGAR, 10, sprinkle=[CARAMEL, CHOCOLATE]), "cakeBerry": lambda: cake(mix(CREAM, PINK, 0.5), PINK, SUGAR, 8, berries=BERRY),
    "cakeChocolate": lambda: cake(CHOCOLATE, CHOCOLATE * 1.3, CHOCOLATE * 2.2, 12, sprinkle=[SUGAR, CARAMEL]), "cakeNut": lambda: cake(CARAMEL, CREAM, SUGAR, 9, sprinkle=[BROWN, CARAMEL, CHOCOLATE]),
    "cakeRed": lambda: cake(RED, SUGAR, SUGAR, 8, sprinkle=[RED, RED * 1.4]), "cakeSlice": cake_slice, "puff": puff,
    "cupLamp": cup_lamp,
    "loaf": lambda: loaf([((-0.075, 0.03), (0.075, -0.03))], 1.0), "crossLoaf": lambda: loaf([((-0.06, 0), (0.06, 0)), ((0, -0.055), (0, 0.055))], 0.8),
    "espresso": espresso, "grinder": grinder, "toaster": toaster, "bouquet": bouquet,
    "tumbler": lambda: tumbler(linear("#b5431c")), "clearTumbler": lambda: tumbler(linear("#9aa19f")),
    "coatBlue": lambda: coat("#343c4c"), "coatCamel": lambda: coat("#8a7555", 1.02), "coatWine": lambda: coat("#5e303c", 0.85), "coatGreen": lambda: coat("#3d4a3c", 0.8),
    "bentChair": bent_chair, "oakRound": lambda: table(0.4, "#b98a55"), "oakSmall": lambda: table(0.36, "#a9794a"), "tart": tart, "mousse": lambda: mousse(SUGAR, PINK, BERRY_RED), "darkMousse": lambda: mousse(CHOCOLATE, CHOCOLATE * 1.6, ORANGE), "lilacMousse": lambda: mousse(LILAC, LILAC * 1.2, JAM), "orangeMousse": lambda: mousse(ORANGE, GLAZE, ORANGE),
    "trayCake": lambda: tray_cake(CARAMEL, CHOCOLATE * 1.5), "trayPink": lambda: tray_cake(CREAM, PINK), "trayPlum": lambda: tray_cake(DOUGH, JAM * 1.6),
    "giftWhite": lambda: gift("#d9d6cf", "#b5281f"), "giftGrey": lambda: gift("#55565c", "#c2b53a", 0.24, 0.06, 0.16), "giftBlue": lambda: gift("#8ea3b5", "#e8e4da", 0.16, 0.09, 0.12),
    "basket": basket, "cakeStand": cake_stand, "sconce": sconce, "clipLamp": clip_lamp, "mirrorCabinet": mirror_cabinet, "carvedShelf": carved_shelf, "newspapers": newspapers, "cord": cord,
}

if __name__ == "__main__":
    out = pathlib.Path(sys.argv[sys.argv.index("--") + 1])
    plain = out.with_suffix("")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name, make in MODELS.items():
        thing = make().object(name)
        thing.data.calc_loop_triangles()
        print(f"{name}: {len(thing.data.vertices)} corners, {len(thing.data.loop_triangles)} triangles")
    bpy.ops.export_scene.gltf(filepath=str(plain), export_format="GLB", export_materials="NONE", export_attributes=True, export_vertex_color="NAME", export_vertex_color_name="Color", export_active_vertex_color_when_no_material=True, export_meshopt_compression_enable=True, export_yup=True, export_animations=False)
    out.write_bytes(gzip.compress(plain.read_bytes(), 9, mtime=0))
    plain.unlink()
    print("DONE", out, out.stat().st_size)
