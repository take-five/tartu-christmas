"""Makes public/market/models.glb.gz: the goods, the straw and the crib of the Christmas market, as the player sees them from nearby.
Usage: blender -b --factory-startup -P tools/market/models.py -- <file.glb.gz>
The bales, the straw on the floor, the pretzels, the board with hearts, the white desk and the crib are after photos taken on the spot on 25 December 2026. The other goods are guesses.
The hollows of each model are darker in its colours, so the page needs no texture and no more light for them."""
import gzip
import math
import pathlib
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(pathlib.Path(__file__).parents[1] / "rooms"))
import models as cafe  # noqa: E402
from forms import TAU, Form, dome, grid, lathe, linear, mix, rounded, slab, sweep  # noqa: E402

# How a surface shines, see src/square/market/material.js.
MATT, SATIN, GLOSS, METAL = 0, 1, 2, 3
STRAW, PALE_STRAW, OLD_STRAW, PINE, BARK, MOSS, SOIL = [linear(c) for c in ("#b8934a", "#dcbf7c", "#7d6130", "#c39a63", "#5b4029", "#5d6b2c", "#3a2719")]
CRUST, BROWN, ICING, RED, GREEN, WHITE = [linear(c) for c in ("#a8642a", "#6f3a1a", "#efe9dc", "#a3262a", "#2f5a44", "#e6e0d3")]
random = np.random.default_rng(25)
edge = cafe.edge


def shine(form, kind):
    form.cover[:] = kind
    return form


def joined(forms):
    forms = list(forms)
    out = forms[0]
    for one in forms[1:]:
        out += one
    return out


def box(w, h, d, colour, r=0.004, inner=()):
    return slab(rounded(w, d, r, 2), edge(0, h, r, 1), colour, MATT, inner)


def blades(places, ways, long, wide, tones, flat=0.0):
    """Straws: thin strips that begin at `places` and lie along `ways`. They have a small bend. With a large `flat` their wide side is up."""
    n = len(places)
    ways = ways / np.linalg.norm(ways, axis=1)[:, None]
    side = np.cross(ways, random.normal(size=(n, 3)) + (0, flat, 0))
    side *= (wide / np.linalg.norm(side, axis=1))[:, None]
    bend = random.normal(size=(n, 3)) * long[:, None] * 0.09
    points = np.stack([places - side, places + side, places + ways * long[:, None] * 0.5 + bend + side, places + ways * long[:, None] * 0.5 + bend - side, places + ways * long[:, None]], 1)
    faces = [f for k in range(0, 5 * n, 5) for f in ((k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 4))]
    return Form(points.reshape(-1, 3), faces, np.repeat(tones, 5, 0))


def tones(count, low=0.0):
    t = random.uniform(low, 1, count)
    return np.where(t[:, None] < 0.5, mix(OLD_STRAW, STRAW, t * 2), mix(STRAW, PALE_STRAW, t * 2 - 1))


def bale(w=0.84, h=0.42, d=0.48):
    """A bale of straw with two strings that press into it."""
    out = cafe.board(w, d, 0.05, edge(0, h, 0.045, 3), STRAW, MATT, (14, 7))
    s, y, b = out.places.T
    pressed = sum(np.exp(-(((s - x) / 0.022) ** 2)) for x in (-0.2, 0.2))
    lump = 0.012 * np.sin(s * 31 + y * 17) * np.sin(b * 27 + y * 23 + 1) + 0.006 * np.sin(s * 71 + b * 53 + y * 61)
    middle = np.array([0, h / 2, 0])
    way = (out.places - middle) / np.array([w / 2, h / 2, d / 2])
    out.places = out.places + way * (lump - 0.016 * pressed)[:, None] * (y > 0.01)[:, None]
    out.colour = mix(STRAW * 0.55, STRAW, 0.5 + 0.5 * np.sin(s * 90 + y * 140) * np.sin(b * 120 + y * 40))
    # The straws lie flat on the sides, and some stand out.
    n = 620
    face = random.choice(5, n, p=[0.3, 0.2, 0.26, 0.12, 0.12])
    u, v = random.uniform(-0.49, 0.49, (2, n))
    place, along = np.zeros((n, 3)), random.normal(size=(n, 3)) * 0.35
    for k, (fixed, sign, a, c) in enumerate(((1, 1, 0, 2), (2, -1, 0, 1), (2, 1, 0, 1), (0, 1, 2, 1), (0, -1, 2, 1))):
        m, size = face == k, np.array([w, h, d])
        place[m, a], place[m, c], place[m, fixed] = u[m] * size[a], v[m] * size[c], sign * (size[fixed] / 2 + 0.002)
        along[m, a] += np.sign(random.uniform(-1, 1, m.sum())) * 1.2
        along[m, fixed] = sign * random.uniform(0.02, 0.3, m.sum())
    place[:, 1] += h / 2
    out += blades(place, along, random.uniform(0.05, 0.15, n), np.full(n, 0.0024), tones(n))
    out.places[:, 1] = np.maximum(out.places[:, 1], 0)
    for x in (-0.2, 0.2):
        ring = np.array([(x, a * (h / 2 - 0.006) + h / 2, c * (d / 2 - 0.006)) for a, c in ((-1, -0.85), (-0.85, -1), (0.85, -1), (1, -0.85), (1, 0.85), (0.85, 1), (-0.85, 1), (-1, 0.85), (-1, -0.85))])
        out += sweep(ring, 0.004, "#b5402c", 5, ends=False)
    return out


def straw_floor(w=1.3):
    """Loose straw on the boards of the floor. Pieces of it lie beside each other, turned, so it has no edge."""
    n = 900
    a, r = random.uniform(0, TAU, n), w * 0.62 * np.sqrt(random.uniform(0, 1, n))
    place = np.column_stack([np.cos(a) * r, 0.004 + 0.012 * random.uniform(0, 1, n), np.sin(a) * r])
    b = random.uniform(0, TAU, n)
    way = np.column_stack([np.cos(b), random.uniform(-0.03, 0.12, n), np.sin(b)])
    out = blades(place, way, random.uniform(0.08, 0.22, n), np.full(n, 0.0036), tones(n, 0.35), flat=4)
    # No straw goes into the floor, or through a pane beside the patch.
    out.places[:, [0, 2]] *= np.minimum(1, 0.84 / np.maximum(np.hypot(out.places[:, 0], out.places[:, 2]), 0.01))[:, None]
    out.places[:, 1] = np.maximum(out.places[:, 1], 0.002)
    return out


def straw_base(w=5.3, d=2.9):
    """The straw below the loose straw of a whole floor, trodden flat."""
    x, z = [v.ravel() for v in np.meshgrid(np.linspace(-w / 2, w / 2, 70), np.linspace(-d / 2, d / 2, 38), indexing="ij")]
    out = Form(np.column_stack([x, 0.003 + 0.007 * random.uniform(size=len(x)), z]), [f[::-1] for f in grid(70, 38)], STRAW)
    out.colour = mix(OLD_STRAW, linear("#b39a66"), random.uniform(0.2, 1, size=len(x)))
    return out


def pretzel(size=0.14, colour=CRUST, n=40):
    """A pretzel that lies flat, with salt on it."""
    t = np.linspace(0, 1, n + 1)
    corners = np.array([(-0.2, 0.05, -0.33), (0.05, 0.075, -0.12), (0.2, 0.1, 0.06), (0.42, 0.05, 0.12), (0.52, 0.045, -0.12), (0.36, 0.045, -0.38), (0.0, 0.045, -0.46), (-0.36, 0.045, -0.38), (-0.52, 0.045, -0.12), (-0.42, 0.05, 0.12), (-0.2, 0.07, 0.06), (-0.05, 0.14, -0.12), (0.2, 0.05, -0.33)])
    line = np.column_stack([np.interp(t, np.linspace(0, 1, len(corners)), corners[:, k]) for k in range(3)])
    for _ in range(5):
        line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
    thick = 0.036 + 0.028 * np.exp(-(((t - 0.5) / 0.2) ** 2))
    out = sweep(line * size, thick * size * 1.35, colour, 7)
    up = out.places[:, 1] / size
    out.colour = mix(BROWN, colour * 1.25, np.clip(up * 9, 0, 1))
    out.colour = mix(out.colour, ICING, (random.uniform(size=len(up)) > 0.93) * (up > 0.07) * 0.8)
    out.places[:, 1] = np.maximum(out.places[:, 1], 0.0)
    return shine(out, SATIN)


def pretzel_stand():
    """Pretzels on the arms of a wooden post."""
    out = lathe([(0.11, 0), (0.115, 0.004), (0.115, 0.022), (0.02, 0.026), (0.016, 0.03), (0.015, 0.5), (0.02, 0.51), (0.018, 0.53), (0.001, 0.54)], PINE, 20)
    for k, y in enumerate((0.2, 0.34, 0.47)):
        turn = k * 40
        out += sweep([(-0.17, y + 0.02, 0), (-0.15, y, 0), (0.15, y, 0), (0.17, y + 0.02, 0)], 0.008, PINE, 7).turn(turn)
        for s in (-0.135, -0.095, 0.095, 0.135):
            out += pretzel(0.13, CRUST * random.uniform(0.8, 1.15), 28).turn(-90, "s").move(0, -0.012, 0.0).turn(90).move(s, y, 0).turn(turn)
    return out


def tray(w=0.42, d=0.28):
    out = slab(rounded(w, d, 0.012, 2), [(0, 0), (0, 0.012)], PINE * 0.8, MATT, ())
    for a, b, x, z in ((w, 0.012, 0, d / 2), (w, 0.012, 0, -d / 2), (0.012, d, w / 2, 0), (0.012, d, -w / 2, 0)):
        out += box(a, 0.035, b, PINE, 0.003).move(x, 0, z)
    return out


def bun_tray():
    """Round buns with sugar on a wooden tray."""
    out = tray()
    for k in range(15):
        one, r, a = dome(0.082, 0.045, 0.082, lambda r, a: np.sqrt(np.clip(1 - r**2.4, 0, 1)), CRUST, 5, 12)
        one.colour = mix(mix(CRUST * 1.2, BROWN, random.uniform(0.1, 0.6)), ICING, np.clip(1.1 - r * 1.9 + 0.2 * np.sin(a * 5), 0, 0.85))
        out += shine(one, SATIN).turn(random.uniform(0, 360)).move((k % 5 - 2) * 0.08, 0.012, (k // 5 - 1) * 0.086)
    return out


def cup_stack():
    out = joined(lathe([(0.029, 0), (0.039, 0.09), (0.0425, 0.092), (0.0425, 0.096), (0.038, 0.096)], WHITE * (0.94 + 0.05 * (k % 2)), 16).move(0, k * 0.014, 0) for k in range(9))
    return out + lathe([(0.038, 0), (0.001, 0.0005)], WHITE * 0.75, 16).move(0, 0.112 + 0.09, 0)


def flask():
    return shine(lathe([(0.045, 0), (0.05, 0.006), (0.05, 0.2), (0.044, 0.225), (0.032, 0.235)], GREEN * 0.8, 20), GLOSS) + shine(lathe([(0.034, 0.235), (0.036, 0.24), (0.036, 0.3), (0.03, 0.31), (0.001, 0.312)], "#1c1d1f", 20), SATIN)


def jar(content, cloth, h=0.11, r=0.042):
    """A glass with a lid of cloth that is tied with a string, and a paper label."""
    out = shine(lathe([(r * 0.9, 0), (r, 0.006), (r, h * 0.8), (r * 0.86, h * 0.92), (r * 0.86, h)], content, 18), GLOSS)
    y = out.places[:, 1]
    out.colour = mix(out.colour * 0.65, out.colour * 1.5, np.clip(y / h, 0, 1))
    n = 24
    lid = lathe([(r * 0.93, h * 0.965), (r * 1.3, h * 0.84), (r * 1.27, h * 0.85), (r * 0.94, h), (r * 0.8, h * 1.1), (0.001, h * 1.12)], cloth, n)
    fold = 1 + 0.07 * np.sin(np.arange(len(lid.places)) % n * TAU * 6 / n) * (lid.places[:, 1] < h * 0.9)
    lid.places[:, [0, 2]] *= fold[:, None]
    check = (np.arange(len(lid.places)) % 4 < 2)
    lid.colour = mix(lid.colour, WHITE, check * 0.55)
    out += lid + sweep([(r * 0.96 * math.cos(a), h * 0.965, r * 0.96 * math.sin(a)) for a in np.linspace(0, TAU, 15)], 0.0022, PINE, 5, ends=False)
    a = np.linspace(-0.75, 0.75, 7)
    label = Form([((r + 0.0008) * math.sin(t), h * v, (r + 0.0008) * math.cos(t)) for v in (0.2, 0.32, 0.4, 0.62) for t in a], [f[::-1] for f in grid(4, 7)], WHITE)
    label.colour[7:21] = mix(WHITE, linear("#6b4a2a"), 0.7)
    return out + label


def basket(w=0.36, d=0.25, h=0.1):
    """A low basket of canes, with a cloth in it."""
    sides, rows = 40, 7
    ring = rounded(w, d, min(w, d) * 0.45, 10)
    n = len(ring)
    places = np.vstack([np.column_stack([ring[:, 0] * k, np.full(n, y), ring[:, 1] * k]) for y, k in [(h * j / rows, 0.82 + 0.18 * j / rows) for j in range(rows + 1)]])
    weave = np.array([1 if (i // 2 + j) % 2 else -1 for j in range(rows + 1) for i in range(n)])
    out = Form(places * (1, 1, 1), grid(rows + 1, n, closed=True), "#a87a42")
    out.places[:, [0, 2]] *= (1 + 0.018 * weave)[:, None]
    out.colour = mix(linear("#6e4a22"), linear("#c39657"), 0.5 + 0.5 * weave)
    out += sweep(np.column_stack([np.append(ring[:, 0], ring[0, 0]), np.full(n + 1, h), np.append(ring[:, 1], ring[0, 1])]), 0.009, "#a87a42", 6, ends=False)
    return out + slab(ring * 0.85, [(0, h * 0.45), (0, h * 0.5)], WHITE * 0.85, MATT, (0.6,))


def loaf(marks, tone):
    # The kinds of surface of the cafes have other numbers.
    return shine(cafe.loaf(marks, tone * 1.15), MATT)


def bread_basket():
    out = basket(0.42, 0.28, 0.11)
    for s, d, turn, tone in ((-0.09, 0.02, 20, 1.0), (0.1, -0.02, 70, 0.8), (0.0, 0.0, -30, 0.9)):
        out += loaf([((-0.075, 0.03), (0.075, -0.03))], tone).scale(0.85, 0.85, 0.8).turn(turn).move(s, 0.045 if s else 0.1, d)
    return out


def flat(outline, h, colour, r=0.004):
    """A biscuit: a body with a flat outline that the lines from its middle can reach."""
    return slab(np.asarray(outline, float), edge(0, h, r, 1), colour, MATT, ())


def heart_line(size, count=22):
    t = np.arange(count) / count * TAU
    return np.column_stack([size * 0.5 * np.sin(t) ** 3, -size / 32 * (2 + 13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t))])


def biscuit(line, dots, size, icing=ICING):
    """A gingerbread with a line of icing along its edge. It lies flat."""
    out = flat(line, 0.012, BROWN * 1.25)
    ring = np.vstack([line, line[:1]]) * 0.82
    out += shine(sweep(np.column_stack([ring[:, 0], np.full(len(ring), 0.0125), ring[:, 1]]), size * 0.018, icing, 4, ends=False), SATIN)
    for s, d, colour in dots:
        dot = dome(size * 0.09, size * 0.06, size * 0.09, lambda r, a: np.sqrt(np.clip(1 - r**2, 0, 1)), colour, 2, 6)[0]
        out += shine(dot.move(s * size, 0.0115, d * size), SATIN)
    return out


def heart(size=0.17):
    line = heart_line(size)
    return biscuit(line, [(0, 0.05, RED), (-0.12, 0.12, ICING), (0.12, 0.12, ICING), (0, -0.12, ICING), (-0.2, 0.02, RED), (0.2, 0.02, RED)], size)


def star(size=0.15):
    a = np.arange(20) / 20 * TAU
    r = size / 2 * (0.78 + 0.22 * np.cos(a * 5))
    return biscuit(np.column_stack([np.cos(a) * r, np.sin(a) * r]), [(0, 0, ICING)] + [(0.24 * math.cos(k * TAU / 5), 0.24 * math.sin(k * TAU / 5), RED if k % 2 else ICING) for k in range(5)], size)


def hearts_heap():
    """Gingerbread in a basket."""
    out = basket(0.4, 0.27, 0.08)
    for k in range(9):
        one = (heart if k % 2 else star)(0.14 if k % 2 else 0.13)
        out += one.turn(random.uniform(-16, 16), "s").turn(random.uniform(0, 360)).move((k % 3 - 1) * 0.1 + random.uniform(-0.015, 0.015), 0.05 + 0.014 * (k // 3), (k // 3 - 1) * 0.05)
    return out


def heart_board():
    """A board of old planks that stands on the floor, with gingerbread hearts on ribbons."""
    out = joined(box(0.115, 1.55, 0.018, mix(PINE, BARK, random.uniform(0.05, 0.45)), 0.003).move((k - 1.5) * 0.122) for k in range(4))
    for y in (0.25, 1.35):
        out += box(0.48, 0.06, 0.02, PINE * 0.7, 0.003).move(0, y, -0.018)
    for k in range(12):
        s, y = (k % 3 - 1) * 0.15, 1.36 - (k // 3) * 0.3
        out += (heart(0.15) if (k + k // 3) % 2 else star(0.14)).turn(90, "s").turn(random.uniform(-9, 9), "d").move(s, y - 0.09, 0.024)
        out += box(0.012, 0.075, 0.002, RED, 0.0005).move(s, y - 0.03, 0.02)
        out += cafe.berry(0.012, linear("#8d9094")).turn(90, "s").move(s, y + 0.045, 0.018)
    return out


def doll(coat, scarf, h=0.2):
    """A wooden doll that opens in the middle, with a scarf, a face and flowers."""
    sides = 24
    line = [(0.24, 0), (0.27, 0.015), (0.3, 0.12), (0.335, 0.27), (0.335, 0.4), (0.3, 0.52), (0.235, 0.62), (0.215, 0.68), (0.235, 0.76), (0.245, 0.83), (0.215, 0.92), (0.14, 0.98), (0.05, 1.0), (0.001, 1.0)]
    out = lathe([(r * h, y * h) for r, y in np.column_stack([np.interp(np.linspace(0, 13, 28), np.arange(14), [p[k] for p in line]) for k in (0, 1)])], coat, sides)
    y, a = out.places[:, 1] / h, np.arctan2(out.places[:, 0], out.places[:, 2])
    out.colour = mix(out.colour, linear(scarf), (y > 0.64) * 1.0)
    out.colour = mix(out.colour, linear(scarf), ((y > 0.5) & (np.abs(a) < (y - 0.48) * 2.6)) * 1.0)
    out.colour = mix(out.colour, linear("#d8a883"), ((a / 0.72) ** 2 + ((y - 0.81) / 0.11) ** 2 < 1) * 1.0)
    out.colour = mix(out.colour, linear("#3b2416"), (((a / 0.72) ** 2 + ((y - 0.81) / 0.11) ** 2 < 1) & (y > 0.865)) * 1.0)
    out.colour = mix(out.colour, WHITE, ((np.abs(a) < 0.75) & (y < 0.47) & (y > 0.05)) * 0.9)
    out.colour = mix(out.colour, linear("#c9922e"), (np.abs(y - 0.36) < 0.012) * 1.0)
    at = lambda turn, high, size, tint: dome(size * h, size * h * 0.2, size * h, lambda r, a: 1 - r**2, linear(tint), 1, 8)[0].turn(90, "s").move(0, high * h, np.interp(high, [p[1] for p in line], [p[0] for p in line]) * h - 0.0004).turn(turn)
    for turn in (-15, 15):
        out += at(turn, 0.825, 0.035, "#1c1613") + at(turn * 1.9, 0.775, 0.05, "#c9705c")
    out += at(0, 0.755, 0.04, "#a3262a")
    for turn, high, tint in ((0, 0.24, "#b5281f"), (-22, 0.17, "#c9922e"), (22, 0.17, "#33507a"), (-20, 0.3, "#2f5a44"), (20, 0.3, "#2f5a44")):
        out += at(turn, high, 0.1, tint)
    return shine(out, GLOSS)


def toy_horse():
    """A wooden horse on rockers."""
    body = linear("#c79a5c")
    out = sweep([(-0.062, 0.115, 0), (-0.045, 0.118, 0), (0, 0.113, 0), (0.045, 0.118, 0), (0.06, 0.122, 0)], [0.012, 0.027, 0.026, 0.027, 0.012], body, 10)
    out += sweep([(0.042, 0.12, 0), (0.066, 0.155, 0), (0.078, 0.185, 0)], [0.022, 0.017, 0.013], body, 9) + sweep([(0.07, 0.19, 0), (0.092, 0.182, 0), (0.116, 0.165, 0)], [0.013, 0.013, 0.008], body, 9)
    for s, foot in ((-0.045, -0.062), (0.045, 0.062)):
        for d in (-0.018, 0.018):
            out += sweep([(s, 0.115, d), ((s + foot) / 2, 0.07, d * 1.2), (foot, 0.022, d * 1.35)], [0.012, 0.0085, 0.0075], body, 7)
    for d in (-0.024, 0.024):
        out += sweep([(x, 0.014 + 3.2 * x * x, d) for x in np.linspace(-0.11, 0.11, 11)], 0.006, RED, 6)
    for x in (-0.05, 0.05):
        out += sweep([(x, 0.026, -0.024), (x, 0.026, 0.024)], 0.004, RED, 6)
    out += sweep([(0.03, 0.142, 0), (0.05, 0.172, 0), (0.066, 0.2, 0), (0.08, 0.202, 0)], [0.006, 0.01, 0.01, 0.005], "#4a2d1a", 6) + sweep([(-0.06, 0.128, 0), (-0.082, 0.115, 0), (-0.092, 0.07, 0)], [0.006, 0.009, 0.004], "#4a2d1a", 6)
    out += box(0.045, 0.014, 0.05, RED, 0.005).move(0, 0.132)
    for d in (-1, 1):
        out += cafe.berry(0.006, linear("#15110f")).turn(90 * d, "s").move(0.09, 0.187, d * 0.0115) + sweep([(0.072, 0.198, d * 0.006), (0.07, 0.212, d * 0.009)], [0.005, 0.002], body, 5)
    return shine(out, SATIN)


def train():
    """A small train of painted wood."""
    wheel = lambda x, d, r: shine(lathe([(r * 0.3, -0.005), (r, -0.005), (r, 0.005), (r * 0.3, 0.007), (0.001, 0.007)], "#2a2320", 14).turn(90 * np.sign(d), "s").move(x, r, d), SATIN)
    out = None
    for k, (x, colour) in enumerate(((0.12, "#a3262a"), (0, "#33507a"), (-0.11, "#c9922e"))):
        car = box(0.095, 0.016, 0.05, PINE, 0.003).move(x, 0.014) + (box(0.085, 0.034, 0.046, linear(colour), 0.004).move(x, 0.03) if k else sweep([(x - 0.01, 0.05, 0), (x + 0.045, 0.05, 0)], 0.02, colour, 14) + box(0.036, 0.06, 0.046, linear(colour) * 0.8, 0.004).move(x - 0.026, 0.03) + box(0.048, 0.008, 0.056, "#2f5a44", 0.003).move(x - 0.026, 0.09) + lathe([(0.007, 0.06), (0.007, 0.088), (0.011, 0.096), (0.001, 0.096)], "#2a2320", 10).move(x + 0.03))
        for s in (-0.028, 0.028):
            for d in (-0.029, 0.029):
                car += wheel(x + s, d, 0.014)
        if k:
            car += joined(sweep([(x - 0.036, 0.068 + 0.009 * n, z), (x + 0.036, 0.068 + 0.009 * n, z)], 0.008, BARK * 1.4, 7) for n, z in ((0, -0.012), (0, 0.012), (1.4, 0)))
        out = car if out is None else out + car
    return shine(out, SATIN)


def mug(colour, mark):
    """A mug of the market with a handle and a band of marks."""
    sides = 28
    out = lathe([(0.034, 0), (0.039, 0.004), (0.041, 0.03), (0.041, 0.04), (0.041, 0.05), (0.041, 0.06), (0.041, 0.07), (0.0425, 0.098), (0.041, 0.1), (0.038, 0.098), (0.036, 0.02), (0.001, 0.016)], colour, sides)
    ring = np.arange(len(out.places)) // sides
    a = np.arange(len(out.places)) % sides
    out.colour = mix(out.colour, linear(mark), (((ring == 4) & (a % 4 == 0)) | ((ring == 3) & (a % 4 == 2)) | ((ring == 5) & (a % 4 == 2))) * 0.95)
    out.colour = mix(out.colour, WHITE * 0.85, (ring > 8) * 1.0)
    t = np.linspace(-1.45, 1.45, 9)
    return shine(out + sweep([(0.038 + 0.03 * math.cos(x), 0.052 + 0.031 * math.sin(x), 0) for x in t], 0.0056, colour, 7), GLOSS)


def wine_pot():
    """A copper pot with mulled wine, slices of orange and a ladle, on a small burner."""
    copper = linear("#c98d58")
    out = shine(lathe([(0.2, 0.05), (0.235, 0.07), (0.25, 0.12), (0.25, 0.3), (0.262, 0.31), (0.262, 0.318), (0.244, 0.32), (0.238, 0.27), (0.236, 0.262)], copper, 36), SATIN)
    dent = np.sin(np.arctan2(out.places[:, 2], out.places[:, 0]) * 18 + out.places[:, 1] * 120) * 0.0012
    out.places[:, [0, 2]] *= (1 + dent * 3)[:, None]
    out += shine(lathe([(0.237, 0.262), (0.12, 0.2625), (0.001, 0.2625)], "#3a0a10", 24), GLOSS)
    for k in range(6):
        a, r = k * 2.4, 0.06 + 0.02 * k
        one = lathe([(0.034, 0), (0.034, 0.005), (0.029, 0.006), (0.001, 0.006)], "#d9832f", 14)
        one.colour = mix(one.colour, linear("#efc27a"), (np.arange(len(one.places)) // 14 == 2) * 0.8)
        out += shine(one, GLOSS).turn(8, "s").move(math.cos(a) * r, 0.262, math.sin(a) * r)
    for s in (-1, 1):
        out += shine(sweep([(s * 0.245, 0.25, -0.05), (s * 0.29, 0.255, -0.035), (s * 0.3, 0.258, 0), (s * 0.29, 0.255, 0.035), (s * 0.245, 0.25, 0.05)], 0.008, "#7a5a2a", 8), METAL)
    out += shine(sweep([(0.05, 0.24, 0.06), (0.12, 0.34, 0.1), (0.2, 0.47, 0.15), (0.22, 0.5, 0.16), (0.235, 0.49, 0.17)], [0.006, 0.006, 0.006, 0.006, 0.005], "#a9adaf", 7), METAL)
    return out + shine(lathe([(0.16, 0), (0.17, 0.005), (0.17, 0.045), (0.12, 0.052), (0.001, 0.052)], "#1d1e20", 24), SATIN)


def orange_basket():
    out = basket(0.3, 0.24, 0.09)
    for k in range(11):
        a, layer = k * 2.4, k // 8
        r = 0.028 * math.sqrt(k % 8 + 0.4) * (1 - 0.4 * layer)
        out += shine(lathe([(0.001, 0), (0.02, 0.005), (0.034, 0.02), (0.038, 0.037), (0.034, 0.054), (0.02, 0.069), (0.001, 0.073)], linear("#d9761f") * random.uniform(0.85, 1.1), 12), SATIN).move(math.cos(a) * r * 1.25, 0.045 + layer * 0.045, math.sin(a) * r)
    return out


def bottle(glass="#16241a", label="#d9cfb8"):
    out = shine(lathe([(0.034, 0), (0.037, 0.005), (0.037, 0.06), (0.037, 0.15), (0.037, 0.18), (0.03, 0.205), (0.0145, 0.235), (0.0135, 0.28), (0.0155, 0.282), (0.0155, 0.3), (0.001, 0.301)], glass, 18), GLOSS)
    ring = np.arange(len(out.places)) // 18
    out.colour = mix(out.colour, linear("#6d1a20"), (ring >= 7) * 1.0)
    return out + lathe([(0.0375, 0.065), (0.0378, 0.066), (0.0378, 0.145), (0.0375, 0.146)], label, 18)


def wicker_lamp():
    """A shade of canes over the bulb. The bulb is part of the house. The middle of the opening is at the height 0."""
    canes = joined(sweep([(0.2 * math.cos(a), 0, 0.2 * math.sin(a)), (0.15 * math.cos(a + 0.2), 0.08, 0.15 * math.sin(a + 0.2)), (0.03 * math.cos(a + 0.4), 0.17, 0.03 * math.sin(a + 0.4))], 0.0036, PINE, 4, ends=False) for a in np.arange(30) * TAU / 30)
    for r, y in ((0.2, 0), (0.19, 0.022), (0.176, 0.045), (0.158, 0.07), (0.125, 0.1), (0.085, 0.13), (0.045, 0.16)):
        canes += sweep([(r * math.cos(a), y, r * math.sin(a)) for a in np.linspace(0, TAU, 25)], 0.0052, PINE * 0.8, 5, ends=False)
    return canes + sweep([(0, 0.17, 0), (0, 0.6, 0)], 0.004, "#17181a", 5)


def desk(w=1.2, h=0.76, d=0.68):
    """A white desk whose front is cut out in a flat bow. Snow lies on it, see the page."""
    paint = linear("#dde0e0")
    out = box(w + 0.06, 0.03, d + 0.06, paint, 0.006).move(0, h - 0.03)
    n = 15
    s = np.linspace(-w / 2 + 0.1, w / 2 - 0.1, n)
    bow = (h - 0.16) * np.sqrt(np.clip(1 - (np.abs(s) / (w / 2 - 0.1)) ** 3.2, 0, 1))
    for z in (d / 2, -d / 2):
        for back, sign in ((0, 1), (-0.02, -1)):
            places = np.vstack([np.column_stack([s, np.full(n, h - 0.03), np.full(n, z + back)]), np.column_stack([s, bow, np.full(n, z + back)])])
            out += Form(places, [f[::sign] for f in grid(2, n)], paint)
        rim = np.vstack([np.column_stack([s, bow, np.full(n, z)]), np.column_stack([s, bow, np.full(n, z - 0.02)])])
        out += Form(rim, grid(2, n), paint * 0.8)
        for x in (-1, 1):
            out += box(0.1, h - 0.03, 0.02, paint, 0.002).move(x * (w / 2 - 0.05), 0, z - 0.01)
    for x in (-1, 1):
        out += box(0.02, h - 0.03, d - 0.04, paint, 0.002).move(x * (w / 2 - 0.01), 0, -0.01)
    return shine(out, SATIN)


SKIN, HAIR = linear("#c79370"), linear("#4a2f1c")


def robed(robe, cloak, h=0.12, hair=HAIR, lean=0.0, kneels=False, crown=None, veil=None, staff=False):
    """A painted figure in a robe with folds, a cloak, a head and two arms that meet before it."""
    sides = 22
    low = 0.62 if kneels else 1.0
    line = [(0.2, 0), (0.205, 0.02), (0.175, 0.25 * low), (0.15, 0.48 * low), (0.14, 0.6 * low), (0.15, 0.7 * low), (0.13, 0.78 * low), (0.06, 0.83 * low), (0.045, 0.86 * low)]
    out = lathe([(r * h, y * h) for r, y in line], robe, sides)
    a = np.arctan2(out.places[:, 0], out.places[:, 2])
    y = out.places[:, 1] / h
    fold = 1 + 0.1 * np.sin(a * 7 + y * 5) * np.clip(0.75 * low - y, 0, 1)
    out.places *= np.column_stack([fold, np.ones(len(y)), fold * 0.8])
    # The cloak is open at the front, and its edge is a little wider.
    shawl = lathe([(r * h * 1.13, y * h) for r, y in line[1:-1]], cloak, sides)
    b = np.arctan2(shawl.places[:, 0], shawl.places[:, 2])
    pull = np.where(np.abs(b) < 0.7, 0.8, 1.0) * (1 + 0.06 * np.sin(b * 5 + 1))
    shawl.places *= np.column_stack([pull, np.ones(len(b)), pull * 0.82])
    out += shawl
    if kneels:
        out += dome(0.3 * h, 0.2 * h, 0.42 * h, lambda r, t: np.sqrt(np.clip(1 - r**2, 0, 1)), robe, 4, 12)[0].move(0, 0, 0.1 * h)
    top = 0.92 * low * h if not kneels else (0.52 + 0.09) * h
    head = lathe([(0.001, -0.095), (0.045, -0.085), (0.068, -0.04), (0.072, 0.0), (0.066, 0.045), (0.04, 0.078), (0.001, 0.088)], SKIN, 14)
    head += dome(0.026, 0.02, 0.02, lambda r, t: 1 - r**2, SKIN, 2, 6)[0].turn(90, "s").move(0, -0.012, 0.07)
    for s in (-0.025, 0.025):
        head += cafe.berry(0.014, linear("#2a1a12")).turn(90, "s").move(s, 0.012, 0.064)
    covered = lathe([(0.075, -0.09 if veil is not None else -0.045), (0.081, -0.03), (0.081, 0.02), (0.07, 0.062), (0.04, 0.09), (0.001, 0.099)], hair if veil is None else veil, 14)
    c = np.arctan2(covered.places[:, 0], covered.places[:, 2])
    covered.places[:, 2] = np.where((np.abs(c) < 1.0) & (covered.places[:, 1] < 0.055), covered.places[:, 2] * 0.45, covered.places[:, 2])
    head += covered
    if crown is not None:
        head += shine(lathe([(0.07, 0.05), (0.078, 0.11), (0.068, 0.11), (0.062, 0.055)], crown, 14), METAL)
    out += head.scale(h, h, h).turn(lean * 60, "s").move(0, top, 0.02 * h)
    for s in (-1, 1):
        shoulder = 0.72 * low
        out += sweep(np.array([(s * 0.13, shoulder, 0), (s * 0.17, shoulder - 0.16, 0.05), (s * 0.09, shoulder - 0.2, 0.15), (s * 0.02, shoulder - 0.16, 0.19)]) * h, np.array([0.045, 0.05, 0.045, 0.03]) * h, cloak, 7)
        out += sweep(np.array([(s * 0.03, shoulder - 0.165, 0.185), (s * 0.01, shoulder - 0.12, 0.215)]) * h, np.array([0.022, 0.014]) * h, SKIN, 6)
    if staff:
        out += sweep(np.array([(0.2, 0, 0.12), (0.19, 0.6, 0.13), (0.18, 1.02, 0.12), (0.14, 1.12, 0.12), (0.09, 1.08, 0.12)]) * h, 0.014 * h, BARK, 5)
    return shine(out, SATIN)


def sheep(size=0.05):
    round_ = lambda r, a: np.sqrt(np.clip(1 - r**2.4, 0, 1)) * (1 + 0.1 * np.sin(a * 7 + r * 9) * r)
    wool = dome(size * 0.62, size * 0.38, size * 0.36, round_, WHITE * 0.85, 6, 18)[0].move(y=size * 0.55)
    wool += dome(size * 0.6, size * 0.2, size * 0.34, round_, WHITE * 0.55, 3, 14)[0].turn(180, "s").move(y=size * 0.56)
    dark = linear("#3a2f28")
    wool += sweep(np.array([(0.5, 0.78, 0), (0.7, 0.88, 0), (0.82, 0.82, 0), (0.94, 0.7, 0)]) * size, np.array([0.17, 0.16, 0.14, 0.07]) * size, dark, 7)
    for s in (-0.35, 0.35):
        for d in (-0.18, 0.18):
            wool += sweep(np.array([(s, 0.4, d), (s, 0, d)]) * size, 0.055 * size, dark, 5)
    for d in (-1, 1):
        wool += sweep(np.array([(0.68, 0.92, d * 0.1), (0.66, 0.88, d * 0.26)]) * size, np.array([0.05, 0.03]) * size, dark, 5)
    return wool


def ox(h=0.085):
    hide = linear("#6d4628")
    out = sweep(np.array([(-0.75, 0.62, 0), (-0.6, 0.68, 0), (0, 0.64, 0), (0.5, 0.7, 0), (0.7, 0.72, 0)]) * h, np.array([0.12, 0.28, 0.3, 0.28, 0.16]) * h, hide, 10)
    out += sweep(np.array([(0.55, 0.75, 0), (0.85, 0.82, 0), (1.0, 0.78, 0), (1.2, 0.6, 0)]) * h, np.array([0.2, 0.17, 0.16, 0.1]) * h, hide, 9)
    for d in (-1, 1):
        out += sweep(np.array([(0.95, 0.92, d * 0.1), (1.0, 1.0, d * 0.25), (1.06, 1.12, d * 0.27)]) * h, np.array([0.045, 0.035, 0.01]) * h, WHITE * 0.8, 6)
        for s in (-0.5, 0.5):
            out += sweep(np.array([(s, 0.5, d * 0.16), (s, 0.25, d * 0.17), (s, 0, d * 0.17)]) * h, np.array([0.11, 0.07, 0.075]) * h, hide * 0.85, 7)
    return shine(out, SATIN)


def crib():
    """A stable of logs with moss on its roof, on dark soil with straw, and painted figures. The case around it is part of the page: 0.9 m wide and 0.7 m deep."""
    w, d = 0.9, 0.7
    x, z = [v.ravel() for v in np.meshgrid(np.linspace(-w / 2, w / 2, 25), np.linspace(-d / 2, d / 2, 19), indexing="ij")]
    y = 0.022 + 0.008 * np.sin(x * 23 + z * 9) * np.sin(z * 31) + 0.007 * random.uniform(size=len(x))
    ground = Form(np.column_stack([x, y, z]), [f[::-1] for f in grid(25, 19)], SOIL)
    ground.colour = mix(SOIL * 0.6, SOIL * 1.7, random.uniform(size=len(x)))
    rim = np.array([(-w / 2, d / 2), (w / 2, d / 2)])
    ground += Form([(s, v, q + 0.001) for v in (0, 0.03) for s, q in rim], [(0, 1, 3, 2)], SOIL * 0.8)
    out = ground
    # The stable: walls of thin logs on three sides, open to the front.
    left, right, back, front = -0.27, 0.13, -0.27, -0.03
    log = lambda a, b, r=0.0085: sweep([a, tuple((np.array(a) + np.array(b)) / 2 + (0, random.uniform(-0.001, 0.001), 0)), b], r, mix(BARK, PINE * 0.6, random.uniform(0, 0.7)), 7)
    for k in range(10):
        q = 0.032 + k * 0.0165
        out += log((left - 0.02, q, back), (right + 0.02, q, back)) + log((left, q + 0.008, back - 0.02), (left, q + 0.008, front + 0.02)) + log((right, q + 0.008, back - 0.02), (right, q + 0.008, front + 0.02))
    middle, eave, ridge = (left + right) / 2, 0.2, 0.33
    for k in range(7):
        t = (k + 0.5) / 7
        out += log((middle - (1 - t) * (middle - left), eave + t * (ridge - eave), back), (middle + (1 - t) * (right - middle), eave + t * (ridge - eave), back))
    for q in (left, right):
        out += log((q, 0.02, front), (q, eave, front), 0.011)
    out += log((left - 0.02, eave, front), (right + 0.02, eave, front), 0.01)
    for s in (-1, 1):
        n, m = 13, 11
        u, v = [k.ravel() for k in np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing="ij")]
        half = (right - left) / 2 + 0.05
        lift = 0.013 + 0.007 * random.uniform(size=len(u)) * (u < 0.99)
        over = np.column_stack([middle + s * u * half, ridge + 0.012 - u * (ridge - eave + 0.035) + lift, back - 0.03 + v * (front - back + 0.075)])
        roof = Form(over, [f[::-s] for f in grid(n, m)], MOSS)
        roof.colour = mix(MOSS * 0.45, mix(MOSS, STRAW, 0.3), random.uniform(size=len(u)))
        under = Form(over - (0, 0.016, 0), [f[::s] for f in grid(n, m)], BARK * 0.7)
        out += roof + under
        rows = random.integers(0, len(u), 150)
        out += blades(over[rows], random.normal(size=(150, 3)) * (0.6, 0.5, 0.6) + (s * 0.4, 0.45, 0), random.uniform(0.012, 0.028, 150), np.full(150, 0.0016), mix(MOSS * 0.6, MOSS * 1.6, random.uniform(size=150)))
        out += log((middle, ridge + 0.004, front + 0.035), (middle + s * half, eave - 0.028, front + 0.035), 0.009)
    # Straw lies thick around the stable and thin before it.
    n = 900
    s, q = random.uniform(-w / 2 + 0.03, w / 2 - 0.03, n), random.uniform(-d / 2 + 0.03, d / 2 - 0.05, n)
    keep = random.uniform(size=n) < np.clip(np.abs(s + 0.07) * 3.2, 0.25, 1)
    s, q = s[keep], q[keep]
    heap = 0.03 + 0.035 * random.uniform(size=len(s)) * np.clip(np.abs(s + 0.07) * 4 - 0.7, 0, 1)
    turn = random.uniform(0, TAU, len(s))
    out += blades(np.column_stack([s, heap, q]), np.column_stack([np.cos(turn), random.uniform(-0.1, 0.3, len(s)), np.sin(turn)]), random.uniform(0.04, 0.09, len(s)), np.full(len(s), 0.0012), tones(len(s)), flat=2)
    # Dry branches at the left end.
    for k in range(5):
        line = np.array([(-0.38, 0.02, -0.12), (-0.4 + 0.02 * k, 0.13, -0.13 + 0.02 * k), (-0.42 + 0.05 * k, 0.2 + 0.03 * (k % 3), -0.16 + 0.05 * k)])
        out += sweep(line, [0.005, 0.0035, 0.002], BARK * 1.3, 5) + sweep([tuple(line[1]), tuple(line[1] + (0.02, 0.06, 0.03 * (k % 2) - 0.02))], [0.003, 0.0015], BARK * 1.3, 4)
    blue, wine, gold, brown, green = [linear(c) for c in ("#2f4f8c", "#8a2f2a", "#b08a3a", "#6a4a30", "#3f6a48")]
    manger = joined(sweep([(-0.036, 0.03, z), (0.036, 0.03, z)], 0.005, PINE * 0.7, 6) for z in (-0.016, 0.016)) + joined(sweep([(s, 0, z), (s, 0.036, -z)], 0.0035, BARK, 5) for s in (-0.028, 0.028) for z in (-0.02, 0.02))
    manger += blades(np.column_stack([random.uniform(-0.034, 0.02, 70), random.uniform(0.028, 0.036, 70), random.uniform(-0.016, 0.016, 70)]), random.normal(size=(70, 3)) * (1, 0.35, 0.6), random.uniform(0.012, 0.024, 70), np.full(70, 0.001), tones(70, 0.4))
    manger += sweep([(-0.022, 0.04, 0), (0, 0.044, 0), (0.016, 0.042, 0)], [0.006, 0.0095, 0.008], WHITE, 8) + lathe([(0.001, -0.008), (0.007, -0.004), (0.008, 0.001), (0.005, 0.007), (0.001, 0.0085)], SKIN, 10).move(0.024, 0.045, 0)
    people = [
        (manger, -0.07, 0.03, 15), (robed(WHITE, blue, veil=blue * 1.3, kneels=True), -0.135, 0.0, 60), (robed(brown, wine, 0.125, staff=True, lean=0.12), 0.0, -0.01, -45),
        (robed(green, brown, 0.12, staff=True), -0.24, 0.13, 70), (robed(wine, gold, 0.125, hair=WHITE, crown=linear("#c9a03a")), 0.13, 0.1, -60), (robed(gold, green, 0.12, crown=linear("#c9a03a"), kneels=True), 0.08, 0.18, -95),
        (robed(blue, wine, 0.125, hair=linear("#17110e"), crown=linear("#c9a03a")), 0.22, 0.17, -70), (robed(WHITE, ICING, 0.115, hair=gold), -0.07, -0.13, 0),
        (ox(), 0.055, -0.15, 200), (sheep(), -0.2, 0.22, 20), (sheep(0.045), -0.13, 0.25, -35), (sheep(0.047), -0.31, 0.2, 80),
    ]
    for form, s, q, turn in people:
        out += form.turn(turn).move(s, 0.027, q)
    # No straw goes through the glass.
    out.places = np.clip(out.places, (-w / 2, 0, -d / 2), (w / 2, 1, d / 2 + 0.001))
    return out


def simple_tumbler(colour, ribs=0):
    return lathe([(0.028, 0), (0.033, 0.03), (0.039, 0.086), (0.035, 0.066), (0.001, 0.018)], colour, 12)


def espresso():
    # The one of the cafes has cut glasses with 640 triangles each, and here the player stays behind a pane.
    cafe.tumbler = simple_tumbler
    return shine(cafe.espresso(), SATIN)


MODELS = {
    "bale": bale, "strawFloor": straw_floor, "strawBase": straw_base, "desk": desk, "wickerLamp": wicker_lamp, "heartBoard": heart_board, "espresso": espresso,
    "pretzelStand": pretzel_stand, "bunTray": bun_tray, "cupStack": cup_stack, "flask": flask, "bag": cafe.bag,
    "honey": lambda: jar(linear("#c47a12"), linear("#c9a03a")), "jam": lambda: jar(linear("#6d1020"), RED), "plumJam": lambda: jar(linear("#3a1230"), linear("#33507a"), 0.13), "pickles": lambda: jar(linear("#69722a"), GREEN, 0.15, 0.05),
    "breadBasket": bread_basket, "loaf": lambda: loaf([((-0.075, 0.03), (0.075, -0.03))], 1.0), "crossLoaf": lambda: loaf([((-0.06, 0), (0.06, 0)), ((0, -0.055), (0, 0.055))], 0.8), "heartsHeap": hearts_heap,
    "dollRed": lambda: doll(RED, "#c9922e"), "dollBlue": lambda: doll(linear("#33507a"), "#a3262a", 0.17), "dollGreen": lambda: doll(GREEN, "#e0d2b0", 0.14), "toyHorse": toy_horse, "train": train,
    "mugRed": lambda: mug(RED, "#efe9dc"), "mugGreen": lambda: mug(GREEN, "#efe9dc"), "mugWhite": lambda: mug(WHITE, "#a3262a"), "winePot": wine_pot, "orangeBasket": orange_basket, "bottle": bottle,
    "crib": crib,
}


def darken(thing, reach, rays=40):
    """Makes the colours of hidden places darker. Rays go from each corner to all sides, and the table below the model stops them too."""
    mesh = thing.data
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [p.vertices for p in mesh.polygons])
    k = np.arange(rays) + 0.5
    high, turn = np.sqrt(1 - k / rays), k * 2.399963
    colours = mesh.color_attributes["Color"].data
    for v, colour in zip(mesh.vertices, colours):
        n = v.normal
        side = n.orthogonal().normalized()
        other = n.cross(side)
        start = v.co + n * 0.0015
        open_rays = 0
        for h, t in zip(high, turn):
            flat_ = math.sqrt(1 - h * h)
            way = n * h + side * (flat_ * math.cos(t)) + other * (flat_ * math.sin(t))
            below = way.z < 0 and start.z / -way.z < reach
            if not below and tree.ray_cast(start, way, reach)[0] is None:
                open_rays += 1
        share = 0.3 + 0.7 * open_rays / rays
        c = colour.color
        colour.color = (c[0] * share, c[1] * share, c[2] * share, 1)


# These hang in the air, or a rim of snow or a board hides their foot.
REACH = {"bale": 0.25, "strawFloor": 0.02, "desk": 0.4, "crib": 0.12, "heartBoard": 0.1}

if __name__ == "__main__":
    out = pathlib.Path(sys.argv[sys.argv.index("--") + 1])
    plain = out.with_suffix("")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name, make in MODELS.items():
        thing = make().object(name)
        thing.data.calc_loop_triangles()
        darken(thing, REACH.get(name, 0.08))
        print(f"{name}: {len(thing.data.vertices)} corners, {len(thing.data.loop_triangles)} triangles")
    bpy.ops.export_scene.gltf(filepath=str(plain), export_format="GLB", export_materials="NONE", export_attributes=True, export_vertex_color="NAME", export_vertex_color_name="Color", export_active_vertex_color_when_no_material=True, export_meshopt_compression_enable=True, export_yup=True, export_animations=False)
    out.write_bytes(gzip.compress(plain.read_bytes(), 9, mtime=0))
    plain.unlink()
    print("DONE", out, out.stat().st_size)
