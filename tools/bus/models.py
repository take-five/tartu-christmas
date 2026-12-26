"""Makes public/bus/cabin.glb.gz: the inside of the bus as a rider sees it.
Usage: node tools/bus/plan.mjs > <plan.json>, then blender -b --factory-startup -P tools/bus/models.py -- <plan.json> <file.glb.gz>
The forms are from photos of the same model, the Scania Citywide LF with a gas engine, in Poland and Estonia. The dark red seats and the
yellow poles and door bows are seen through the windows of Tartu bus 382. GUESSES.md lists what no photo shows.
The colours of the corners hold the light of the lamps in the ceiling with its soft shadows, so the page computes none of it."""
import gzip
import json
import math
import pathlib
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(pathlib.Path(__file__).parents[1] / "rooms"))
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from forms import Form, linear, mix  # noqa: E402
from shapes import box, closed, cushion, disc, ring, sheet, tube, welded  # noqa: E402

# Kinds of surface, the same numbers as KIND in src/bus/model/Shape.js.
LAMP, MATT, GLOSS, FABRIC, FLOOR = 6, 11, 12, 13, 14
YELLOW, JOINT, SHELL, WALL, LINING, BASE, DARK, CEILING, RED = [linear(c) for c in ("#e2a714", "#1f2124", "#777c82", "#b3b2ac", "#cfcdc6", "#70757a", "#26282c", "#c4c2bb", "#a8131d")]
GROUND, STRIPE, PILLAR, SIGNAL, WHITE, SKIN, HAIR, COAT, TROUSERS = [linear(c) for c in ("#7a7771", "#d6a51c", "#b9b9b5", "#c4161c", "#d8d8d4", "#b98a6c", "#2c2119", "#7d1a1e", "#20242c")]
SCREEN, DIAL, GREEN = np.array([0.05, 0.16, 0.42]), np.array([0.32, 0.34, 0.36]), np.array([0.03, 0.2, 0.06])

args = sys.argv[sys.argv.index("--") + 1:]
PLAN = json.loads(pathlib.Path(args[0]).read_text())
F, SILL, GLASS = PLAN["floor"], PLAN["level"]["sill"], PLAN["level"]["glass"]
WIDE, TOP, FRONT, BACK = 1.2, 2.68, PLAN["side"][0] - 0.06, 6.1
# The lamps are two rows of flat covers between the middle of the ceiling and the round channels above the windows.
LAMP_IN, LAMP_OUT, CHANNEL = 0.6, 0.8, 0.34
RAIL = PLAN["rail"]
OPENINGS = PLAN["openings"]


def joined(forms):
    forms = list(forms)
    out = forms[0]
    for one in forms[1:]:
        out = out + one
    return out


def shaped(line, count, size):
    """Points of a line of (a, b) with even steps."""
    line = np.array(line, float)
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    at = np.linspace(0, long[-1], count) if size is None else np.linspace(0, long[-1], max(2, int(long[-1] / size) + 1))
    return np.column_stack([np.interp(at, long, line[:, k]) for k in range(2)])


# ---------------------------------------------------------------- the room


def size_of(z):
    """The channel becomes thin over the place of the driver."""
    return CHANNEL - 0.25 * float(np.clip((-4.15 - z) / 1.0, 0, 1)) ** 1.5


def channel(z):
    """The round channel above the windows, as points (distance from the middle, height) from the window to the lamps."""
    cx, cy, r = 1.17, TOP, size_of(z)
    arc = [(cx - r * math.sin(t), cy - r * math.cos(t)) for t in np.linspace(0, math.pi / 2, 9)]
    return [(1.262, GLASS - 0.02), (1.2, GLASS - 0.012), (cx, GLASS + 0.01)] + arc[1:]


def ceiling():
    parts = []
    steps = np.linspace(FRONT + 0.1, BACK, 40)
    for side in (-1, 1):
        parts.append(sheet(np.arange(11), steps, lambda i, z: (side * channel(z)[int(i)][0], channel(z)[int(i)][1], z), CEILING, GLOSS, (-side, -1, 0)))
        # The frame of the lamps, their covers, and the short pieces between them.
        parts.append(sheet([0, 1], steps, lambda v, z: (side * (LAMP_OUT + (1.17 - size_of(z) - LAMP_OUT) * v), TOP, z), CEILING * 0.8, MATT, (0, -1, 0)))
        for a, b, y in ((LAMP_IN - 0.02, LAMP_IN + 0.012, TOP - 0.008), (LAMP_OUT - 0.012, LAMP_OUT + 0.02, TOP - 0.008)):
            parts.append(sheet([side * a, side * b], steps, lambda x, z, y=y: (x, y, z), CEILING * 0.8, MATT, (0, -1, 0)))
        for z in np.arange(-4.9, 5.0, 1.18):
            parts.append(box(sorted((side * LAMP_IN, side * LAMP_OUT)), (TOP - 0.022, TOP + 0.02), (z, z + 1.13), np.array([1.0, 0.95, 0.86]), LAMP, 0.012, 1, 2, "+y"))
            parts.append(box(sorted((side * LAMP_IN, side * LAMP_OUT)), (TOP - 0.012, TOP + 0.02), (z + 1.13, z + 1.18), CEILING * 0.7, MATT, 0.004, 1, 2, "+y"))
        # A dark joint runs along the channel, and flaps for the air conditioner are in it.
        for z in np.arange(-3.4, 5.4, 1.1):
            t = 0.95
            x, y = 1.17 - (CHANNEL + 0.002) * math.sin(t), TOP - (CHANNEL + 0.002) * math.cos(t)
            along = np.array([math.cos(t), -math.sin(t)]) * 0.013
            parts.append(sheet([-1, 1], [z, z + 0.16], lambda u, w: (side * (x + along[0] * u), y + along[1] * u, w), CEILING * 0.3, MATT, (-side, -1, 0)))
    parts.append(sheet(np.linspace(-LAMP_IN, LAMP_IN, 7), steps, lambda x, z: (x, TOP + 0.012 - 0.02 * abs(x / LAMP_IN) ** 4, z), CEILING, GLOSS, (0, -1, 0)))
    for z in (-3.0, -0.6, 1.9, 4.2):
        parts.append(box((-LAMP_IN, LAMP_IN), (TOP - 0.004, TOP + 0.03), (z - 0.004, z + 0.004), JOINT, MATT, 0.001, 1, 2, "+y"))
    # Hatches in the roof, loudspeakers and cameras.
    for z in (-1.75, 3.1):
        parts.append(box((-0.4, 0.4), (TOP - 0.018, TOP + 0.02), (z - 0.36, z + 0.36), CEILING * 0.92, GLOSS, 0.016, 2, 0.2, "+y"))
        parts.append(box((-0.07, 0.07), (TOP - 0.032, TOP - 0.01), (z + 0.2, z + 0.25), SIGNAL * 0.8, GLOSS, 0.008))
    for z in (-2.9, 0.1, 5.4):
        parts.append(disc((0.25, TOP + 0.002, z), 0.06, 0.012, JOINT * 1.6, MATT, (0, -1, 0)))
        parts.append(disc((-0.28, TOP + 0.002, z + 0.2), 0.05, 0.02, WHITE, GLOSS, (0, -1, 0)))
        parts.append(disc((-0.28, TOP - 0.018, z + 0.2), 0.034, 0.024, DARK, GLOSS, (0, -1, 0), 12))
    return joined(parts)


def floor():
    xs, zs = np.linspace(-WIDE, WIDE, 29), np.linspace(FRONT - 0.09, BACK, 135)
    parts = [sheet(xs, zs, lambda x, z: (x, F + 0.06 * max(0, (abs(x) - 1.14) / 0.06) ** 2, z), GROUND, FLOOR, (0, 1, 0))]
    for a, b in OPENINGS:
        parts.append(box((1.1, 1.265), (F - 0.01, F + 0.007), (a, b), STRIPE, MATT, 0.003, 1, 0.3, "-y"))
        for x in (1.13, 1.165, 1.2):
            parts.append(box((x, x + 0.012), (F, F + 0.01), (a + 0.02, b - 0.02), JOINT, MATT, 0.002, 1, 0.6, "-y"))
    return joined(parts)


def platform(outline, high, stripe=True):
    """A raised part of the floor. `outline` are points (x, z) along its free edge, and it ends at the wall. The edge has a yellow band."""
    line = np.array(outline, float)
    rows = [(F, 0), (F + 0.03, 0.0), (F + high - 0.02, 0), (F + high - 0.006, -0.006), (F + high, -0.02)]
    way = np.gradient(line, axis=0)
    normal = np.column_stack([way[:, 1], -way[:, 0]])
    normal /= np.linalg.norm(normal, axis=1)[:, None]
    middle = np.array([np.sign(line[len(line) // 2, 0]) * WIDE if abs(line[:, 0]).max() < 1.3 and np.ptp(np.sign(line[:, 0])) == 0 else 0, line[:, 1].mean() + (0 if np.ptp(np.sign(line[:, 0])) == 0 else 9)])
    if ((line - middle) * normal).sum() < 0:
        normal = -normal
    side = sheet(np.arange(len(line)), np.arange(len(rows)), lambda i, k: (line[int(i), 0] + normal[int(i), 0] * rows[int(k)][1], rows[int(k)][0], line[int(i), 1] + normal[int(i), 1] * rows[int(k)][1]), GROUND * 0.8, FLOOR, (0, 1, 0))
    # A sheet has no single side here, so each face looks away from the middle.
    p = side.places
    fixed = []
    for f in side.faces:
        a, b, c = p[f[0]], p[f[1]], p[f[2]]
        n = np.cross(b - a, c - a)
        out = p[f[0]] - (middle[0], F - 1, middle[1])
        fixed.append(f if n @ out > 0 else f[::-1])
    side.faces = fixed
    if not stripe:
        return side
    band = np.column_stack([line[:, 0] - normal[:, 0] * 0.018, np.full(len(line), F + high), line[:, 1] - normal[:, 1] * 0.018])
    return side + tube(band, np.full(len(band), 0.026), STRIPE, MATT, sides=6, flat=0.22)


def corner(cx, cz, r, start, end, n=6):
    return [(cx + r * math.cos(a), cz + r * math.sin(a)) for a in np.linspace(math.radians(start), math.radians(end), n)]


def platforms():
    parts = []
    z0, z1, x0 = 2.06, 3.8, 0.28
    for side in (-1, 1):
        edge = [(1.2, z0), (0.9, z0), (0.6, z0)] + corner(x0 + 0.16, z0 + 0.16, 0.16, 270, 180) + [(x0, z) for z in np.linspace(z0 + 0.35, z1 - 0.35, 7)] + corner(x0 + 0.16, z1 - 0.16, 0.16, 180, 90) + [(0.6, z1), (0.9, z1), (1.2, z1)]
        parts.append(platform([(side * x, z) for x, z in edge], 0.3))
        us = np.linspace(0, 1, 8)
        parts.append(sheet(us, np.linspace(0, 1, 16), lambda u, v: top_of(side, x0, z0, z1, u, v), GROUND, FLOOR, (0, 1, 0)))
        # Covers over the rear wheels, below the seats at the windows.
        parts.append(box(sorted((side * 0.785, side * 1.19)), (F + 0.28, 1.02), (2.405, 3.595), SHELL * 0.8, GLOSS, 0.07, 4, 0.16, "-y"))
    # The floor of the back row comes forward beside the last door.
    edge = [(-1.2, 4.98), (-0.8, 4.98), (-0.4, 4.98), (0, 4.98), (0.3, 4.98)] + corner(0.36, 5.1, 0.12, 270, 340) + [(0.56, 5.2), (0.9, 5.205), (1.2, 5.205)]
    parts.append(platform(edge, 0.38))
    front = lambda x: np.interp(x, [p[0] for p in edge], [p[1] for p in edge])
    parts.append(sheet(np.linspace(-WIDE, WIDE, 26), np.linspace(0, 1, 13), lambda x, v: (x, F + 0.38, front(x) + 0.004 + (BACK - front(x)) * v), GROUND, FLOOR, (0, 1, 0)))
    return joined(parts)


def top_of(side, x0, z0, z1, u, v):
    """The top of a platform with two round corners."""
    z = z0 + (z1 - z0) * v
    d = min(z - z0, z1 - z)
    left = x0 + (0.16 - math.sqrt(max(0, 0.16**2 - (0.16 - d) ** 2)) if d < 0.16 else 0) + 0.004
    return side * (left + (WIDE - left) * u), F + 0.3, z


def walls():
    parts = []
    for side in (-1, 1):
        gaps = OPENINGS if side > 0 else []
        ends = [FRONT] + [v for a, b in gaps for v in (a, b)] + [BACK]
        for a, b in zip(ends[::2], ends[1::2]):
            if b - a < 0.1:
                continue
            zs = np.linspace(a, b, max(2, int((b - a) / 0.16)))
            # From the floor up: the dark foot, the light panel, a groove, and a round ledge below the window.
            foot = [(1.2, F + 0.05), (1.2, F + 0.1), (1.188, F + 0.115), (1.188, F + 0.2)]
            panel = [(1.188, F + 0.2), (1.18, F + 0.21), (1.176, F + 0.4), (1.18, SILL - 0.13)]
            ledge = [(1.18, SILL - 0.13), (1.165, SILL - 0.115), (1.152, SILL - 0.09), (1.148, SILL - 0.05), (1.155, SILL - 0.015), (1.175, SILL), (1.225, SILL + 0.004), (1.266, SILL + 0.004)]
            for line, colour, kind in ((foot, BASE, MATT), (panel, WALL, MATT), (ledge, BASE * 1.25, GLOSS)):
                parts.append(sheet(np.arange(len(line)), zs, lambda i, z: (side * line[int(i)][0], line[int(i)][1], z), colour, kind, (-side, 0.2, 0)))
        for a, b in PLAN["pillars"]["1" if side > 0 else "-1"]:
            parts.append(box(sorted((side * 1.262, side * 1.166)), (SILL, GLASS + 0.02), (a - 0.012, b + 0.012), PILLAR, MATT, 0.03, 3, 0.3, "-y+y" + ("+x" if side > 0 else "-x")))
        for a, b in PLAN["panes"]["1" if side > 0 else "-1"]:
            # Black rubber around the glass, and the bar of the upper window that opens.
            x = sorted((side * 1.236, side * 1.268))
            parts += [box(x, (SILL, SILL + 0.028), (a, b), DARK, MATT, 0.008, 1, 1.5), box(x, (GLASS - 0.045, GLASS), (a, b), DARK, MATT, 0.008, 1, 1.5)]
            parts += [box(x, (SILL, GLASS), z, DARK, MATT, 0.008, 1, 0.8) for z in ((a - 0.002, a + 0.026), (b - 0.026, b + 0.002))]
            if b - a > 1.2 and a > -4.2:
                x = sorted((side * 1.212, side * 1.266))
                parts.append(box(x, (2.112, 2.166), (a, b), JOINT, GLOSS, 0.012, 2, 1.5))
                parts.append(box(x, (2.16, GLASS), ((a + b) / 2 - 0.016, (a + b) / 2 + 0.016), JOINT, GLOSS, 0.008, 1, 1.5))
                parts.append(box(sorted((side * 1.19, side * 1.22)), (2.12, 2.158), (a + 0.05, a + 0.13), DARK, GLOSS, 0.008))
    # The wall behind the back row, with the cover of the engine as a soft step.
    line = [(F + 0.3, 6.08), (1.0, 6.08), (1.5, 6.05), (1.62, 6.02), (1.7, 6.03), (2.3, 6.08), (TOP, 6.09)]
    parts.append(sheet(np.linspace(-WIDE, WIDE, 14), np.arange(len(line)), lambda x, i: (x, line[int(i)][0], line[int(i)][1]), WALL, MATT, (0, 0, -1)))
    parts.append(box((-0.45, 0.45), (1.86, 2.2), (6.03, 6.1), WALL * 1.1, GLOSS, 0.03, 3, 0.4, "+z"))
    # The cover over the windscreen carries the front display.
    line = [(GLASS - 0.05, FRONT - 0.004), (2.44, FRONT - 0.004), (2.5, FRONT + 0.02), (2.57, FRONT + 0.09), (2.63, FRONT + 0.22), (TOP + 0.005, FRONT + 0.42)]
    parts.append(sheet(np.linspace(-1.262, 1.262, 10), np.arange(len(line)), lambda x, i: (x, line[int(i)][0], line[int(i)][1]), JOINT * 1.5, MATT, (0, -0.3, 1)))
    # The wall below the windscreen, and the ledge from it to the glass.
    line = [(F, 0.0), (0.6, 0.0), (0.98, 0.0), (1.025, -0.03), (1.035, -0.15)]
    parts.append(sheet(np.linspace(-WIDE, WIDE, 14), np.arange(len(line)), lambda x, i: (x, line[int(i)][0], FRONT - 0.09 + line[int(i)][1] * (1 - 0.45 * (x / WIDE) ** 4)), DARK * 1.6, MATT, (0, 1, 1)))
    # Covers over the doors, where their engines are.
    for a, b in OPENINGS:
        parts.append(box((1.02, 1.262), (GLASS + 0.004, GLASS + 0.17), (a + 0.01, b - 0.01), CEILING * 0.86, GLOSS, 0.05, 3, 0.3, "+x"))
        parts.append(box((1.012, 1.03), (GLASS + 0.065, GLASS + 0.115), ((a + b) / 2 - 0.13, (a + b) / 2 + 0.13), GREEN * 3, GLOSS, 0.006))
        for z in (a - 0.035, b + 0.035):
            if FRONT < z:
                parts.append(box((1.17, 1.262), (F, GLASS + 0.02), (z - 0.032, z + 0.032), JOINT * 1.3, MATT, 0.014, 2, 0.4, "-y+y+x"))
    return joined(parts)


# ---------------------------------------------------------------- seats

# The side view of a seat as (z, y) from the floor below it: the front lip, the cushion, the bend and the back. src/passengers/plan.js
# has the height of the cushion and the place of the hips, so the middle of the seat has to stay on this line.
PROFILE = np.array([(-0.232, 0.405), (-0.226, 0.436), (-0.205, 0.457), (-0.12, 0.456), (0.0, 0.45), (0.1, 0.447), (0.148, 0.466), (0.172, 0.515), (0.196, 0.66), (0.226, 0.84), (0.244, 0.95), (0.252, 1.0)])


def profile(v):
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(PROFILE, axis=0), axis=1))])
    long /= long[-1]
    return [float(np.interp(v, long, PROFILE[:, k])) for k in (0, 1)]


def seat():
    """A seat with a hard shell, a cushion and a handle on its back."""
    def at(u, v, wide=0.2, behind=0.0):
        s = 2 * u - 1
        z, y = profile(v)
        back = np.clip((v - 0.5) / 0.14, 0, 1)
        # The front lip and the shoulders are round, and the sides come up around the rider.
        half = wide * (1 - 0.14 * np.clip((0.1 - v) / 0.1, 0, 1) ** 2 - 0.2 * np.clip((v - 0.9) / 0.1, 0, 1) ** 2 - 0.05 * back * np.clip((v - 0.6) / 0.4, 0, 1))
        rise = 0.034 * abs(s) ** 3
        return s * half, y + rise * (1 - back) - behind * (1 - back) * 1.0, z - rise * back * 1.1 + behind * back
    us, vs = np.array([0, 0.045, 0.12, 0.3, 0.5, 0.7, 0.88, 0.955, 1]), np.array([0, 0.02, 0.05, 0.12, 0.3, 0.42, 0.5, 0.56, 0.62, 0.75, 0.88, 0.95, 0.98, 1])
    pad = cushion(us, vs, at, 0.03, 0.004, RED, FABRIC)
    shell = cushion(us, vs, lambda u, v: at(u, v * 1.0, 0.219, 0.02), 0.032, 0.002, SHELL, GLOSS)
    out = pad + shell
    out += tube([(-0.165, 0.985, 0.262), (-0.15, 1.05, 0.274), (0.15, 1.05, 0.274), (0.165, 0.985, 0.262)], 0.0125, SHELL * 0.8, GLOSS, 0.06, 7)
    return out


def legs(xs, z, y):
    """What holds a row of seats: a tube below them and a bent leg near the aisle."""
    low, high = min(xs) - 0.16, max(xs) + 0.16
    aisle = min(xs, key=abs)
    parts = [box((low, high), (y + 0.352, y + 0.392), (z - 0.03, z + 0.03), BASE, GLOSS, 0.012, 2, 0.6)]
    if len(xs) < 5:
        parts.append(tube([(aisle, y + 0.36, z), (aisle, y + 0.2, z + 0.02), (aisle, y + 0.012, z + 0.12)], 0.024, BASE, GLOSS, 0.08, 7))
        parts.append(disc((aisle, y, z + 0.12), 0.055, 0.014, BASE, GLOSS, (0, 1, 0), 10))
    return joined(parts)


# ---------------------------------------------------------------- poles and rails


def pole(points, bend=0.16, r=0.017):
    return tube(points, r, YELLOW, GLOSS, bend, 8)


def joint(x, y, z, r=0.026, high=0.05):
    return tube([(x, y - high / 2, z), (x, y + high / 2, z)], np.full(2, r), JOINT, GLOSS, sides=8)


def button(x, y, z, turn):
    """A stop button on a pole: a yellow box with a red key. `turn` is where it looks to, in degrees from the back."""
    a = math.radians(turn)
    out = box((-0.029, 0.029), (-0.062, 0.062), (-0.024, 0.04), YELLOW, GLOSS, 0.014, 2) + box((-0.018, 0.018), (-0.03, 0.02), (0.03, 0.047), SIGNAL * 1.4, GLOSS, 0.008)
    p = out.places.copy()
    out.places = np.column_stack([p[:, 0] * math.cos(a) + p[:, 2] * math.sin(a) + x, p[:, 1] + y, -p[:, 0] * math.sin(a) + p[:, 2] * math.cos(a) + z])
    return out


def strap(x, z):
    """A loop to hold on, below a rail."""
    y = RAIL
    parts = [box((x - 0.02, x + 0.02), (y - 0.045, y + 0.021), (z - 0.022, z + 0.022), JOINT, GLOSS, 0.01, 2)]
    line = np.array([(0, -0.03), (0.012, -0.05), (0.04, -0.1), (0.052, -0.14), (0.045, -0.175), (0.02, -0.192), (-0.02, -0.192), (-0.045, -0.175), (-0.052, -0.14), (-0.04, -0.1), (-0.012, -0.05), (0, -0.03)])
    parts.append(tube([(x, y + b, z + a) for a, b in line], np.full(len(line), 0.0125), SHELL * 1.3, GLOSS, sides=6, flat=0.28, loop=True))
    return joined(parts)


def validator(x, y, z):
    """A ticket reader beside a door. It shows a blue light until somebody holds a card to it."""
    parts = [box((x - 0.12, x - 0.012), (y - 0.15, y + 0.15), (z - 0.085, z + 0.085), JOINT * 1.5, GLOSS, 0.03, 3, 0.2)]
    parts.append(box((x - 0.126, x - 0.11), (y + 0.015, y + 0.12), (z - 0.06, z + 0.06), SCREEN, LAMP, 0.006, 1))
    parts.append(disc((x - 0.12, y - 0.07, z), 0.045, 0.006, SHELL * 1.4, GLOSS, (-1, 0, 0), 14))
    parts.append(box((x - 0.03, x + 0.03), (y - 0.05, y + 0.05), (z - 0.08, z + 0.08), JOINT, GLOSS, 0.01))
    return joined(parts)


def rails():
    parts = []
    # Beside the doors: a pole, and a frame to the wall that holds a dark sheet and clear glass.
    guards = [-3.98, -0.38, 1.08, 3.8]
    x = 0.88
    for z in guards:
        parts.append(pole([(x, F, z), (x, 2.3, z), (x - 0.09, TOP + 0.01, z)], 0.2))
        parts.append(pole([(x, 1.42, z), (1.19, 1.42, z)], 0) + pole([(x, 0.52, z), (1.19, 0.52, z)], 0))
        parts += [joint(x, y, z) for y in (0.52, 1.42)] + [disc((x, F, z), 0.036, 0.012, YELLOW, GLOSS, (0, 1, 0), 10)]
        parts.append(box((x + 0.03, 1.17), (0.56, 0.98), (z - 0.005, z + 0.005), DARK * 1.3, GLOSS, 0.004, 1, 0.3))
        if z != -3.98:
            parts.append(button(x, 1.62, z, -90))
    # Each reader is on the side away from the door, because the open door comes close to the pole.
    for z in (-3.9, 1.16, 3.72):
        parts.append(validator(x, 1.2, z))
    # Poles from the floor to the ceiling, and those that stand on the backs of seats.
    for z in (-0.6, 0.95):
        parts.append(pole([(-0.55, F, z), (-0.55, 2.42, z), (-0.62, TOP + 0.01, z)], 0.2) + disc((-0.55, F, z), 0.036, 0.012, YELLOW, GLOSS, (0, 1, 0), 10) + joint(-0.55, 1.18, z) + button(-0.55, 1.5, z, 90))
    for one in PLAN["seatPoles"]:
        px, z, y = one["x"], one["z"] + 0.285, F + one["raise"]
        parts.append(pole([(px, y + 0.9, z), (px, 2.2, z), (px + math.copysign(0.33, px), TOP + 0.01, z)], 0.3) + joint(px, y + 1.0, z, 0.027, 0.09) + button(px, y + 1.2, z, 0))
        parts.append(box(sorted((px, px + math.copysign(0.06, px))), (y + 0.9, y + 0.96), (z - 0.02, z + 0.02), JOINT, GLOSS, 0.012))
    # The long rails near the ceiling with their straps.
    for one in PLAN["rails"]:
        px, (a, b) = one["x"], one["z"]
        parts.append(pole([(px, TOP + 0.01, a), (px, RAIL, a), (px, RAIL, b), (px, TOP + 0.01, b)], 0.16))
        for z in np.linspace(a, b, max(2, round((b - a) / 1.3)) + 1)[1:-1]:
            parts.append(pole([(px, RAIL, z), (px, TOP + 0.01, z)], 0, 0.013) + tube([(px, RAIL, z - 0.035), (px, RAIL, z + 0.035)], np.full(2, 0.024), JOINT, GLOSS))
        parts += [strap(px, z + d) for z in one["straps"] for d in (-0.16, 0.16)]
    # At the window of the place for prams.
    parts.append(pole([(-1.2, 1.2, -0.66), (-1.12, 1.2, -0.62), (-1.12, 1.2, 0.98), (-1.2, 1.2, 1.02)], 0.06, 0.016))
    # Handles in the four corners of the doors to the back wall.
    parts.append(pole([(-1.19, 1.24, 4.9), (-1.1, 1.24, 4.95), (-1.1, 1.24, 5.6), (-1.19, 1.24, 5.65)], 0.06, 0.014))
    return joined(parts)


# ---------------------------------------------------------------- pieces along the walls


def arches():
    """Covers over the front wheels, with a rail so that bags stay on them."""
    parts = []
    for side in (-1, 1):
        x = sorted((side * 0.7, side * 1.19))
        z0, z1 = (-3.66, -2.405)
        parts.append(box(x, (F, 1.03), (z0, z1), SHELL * 0.8, GLOSS, 0.09, 4, 0.16, "-y"))
        parts.append(box(sorted((side * 0.76, side * 1.17)), (1.0, 1.045), (z0 + 0.08, z1 - 0.08), BASE, MATT, 0.02, 2, 0.16, "-y"))
        parts.append(box(sorted((side * 0.688, side * 0.72)), (F, F + 0.09), (z0 + 0.04, z1 - 0.04), BASE * 0.7, MATT, 0.012, 2, 0.3, "-y"))
        rail = [(side * 0.76, 1.03, z0 + 0.12), (side * 0.76, 1.17, z0 + 0.12), (side * 0.76, 1.17, z1 - 0.06), (side * 1.18, 1.17, z1 - 0.06)]
        parts.append(tube(rail, 0.0145, YELLOW, GLOSS, 0.09, 8))
        parts.append(tube([(side * 0.76, 1.03, -2.75), (side * 0.76, 1.17, -2.75)], 0.0125, YELLOW, GLOSS, 0))
    return joined(parts)


def pram_place():
    """The place for wheelchairs and prams: a cushion for the back, two seats that fold up, a heater and a blue button."""
    parts = []
    z = -0.735
    parts.append(tube([(-1.17, 0.5, z), (-1.17, 1.22, z), (-0.62, 1.22, z), (-0.62, 0.5, z)], 0.0165, YELLOW, GLOSS, 0.1, 8) + tube([(-1.17, 0.52, z), (-0.62, 0.52, z)], 0.0165, YELLOW, GLOSS, 0))
    parts.append(box((-1.03, -0.77), (0.56, 1.05), (z + 0.02, z + 0.1), RED, FABRIC, 0.032, 3, 0.2) + box((-0.995, -0.805), (1.02, 1.56), (z + 0.02, z + 0.085), RED, FABRIC, 0.03, 3, 0.2))
    parts.append(box((-1.01, -0.79), (0.55, 1.5), (z - 0.01, z + 0.028), SHELL, GLOSS, 0.01, 1, 0.4))
    for a in (-0.16, 0.36):
        parts.append(box((-1.175, -1.125), (0.62, 1.04), (a, a + 0.42), SHELL, GLOSS, 0.022, 3, 0.2) + box((-1.135, -1.085), (0.6, 0.98), (a + 0.015, a + 0.405), SHELL * 1.15, GLOSS, 0.024, 3, 0.2))
        parts.append(box((-1.16, -1.1), (0.965, 1.03), (a + 0.03, a + 0.39), RED, FABRIC, 0.024, 3, 0.2))
    parts.append(box((-1.186, -1.165), (0.86, 0.97), (-0.36, -0.31), YELLOW, GLOSS, 0.008) + box((-1.17, -1.158), (0.89, 0.93), (-0.35, -0.32), linear("#1d4fa0"), GLOSS, 0.005))
    heaters = [(-1, -0.6, 1.0), (-1, -2.3, -0.95), (1, -2.3, -0.5), (-1, 3.95, 4.9), (1, 1.2, 2.0)]
    for side, a, b in heaters:
        parts.append(box(sorted((side * 1.195, side * 1.105)), (F + 0.07, F + 0.21), (a, b), WALL * 0.75, GLOSS, 0.014, 2, 0.3))
        for y in (F + 0.105, F + 0.135, F + 0.165):
            parts.append(box(sorted((side * 1.11, side * 1.1035)), (y, y + 0.012), (a + 0.04, b - 0.04), DARK, MATT, 0.002, 1, 1))
    # Hammers for the windows, and a first aid box.
    for x, zz in ((-1, -2.58), (1, -1.38), (-1, 1.89), (1, 2.46), (-1, 3.39)):
        parts.append(box(sorted((x * 1.17, x * 1.14)), (1.93, 2.07), (zz - 0.022, zz + 0.022), SIGNAL * 1.2, GLOSS, 0.01, 2))
        parts.append(box(sorted((x * 1.15, x * 1.128)), (2.02, 2.05), (zz - 0.045, zz + 0.045), SIGNAL * 1.2, GLOSS, 0.009, 1))
    # The boxes behind the two displays of the ceiling. The displays belong to the page.
    for one in PLAN["news"][1:]:
        parts.append(box((-0.62, 0.62), (2.115, 2.455), (one["z"] - 0.09, one["z"] - 0.004), JOINT, GLOSS, 0.018, 3, 0.4))
        parts += [box((x - 0.03, x + 0.03), (2.44, TOP + 0.01), (one["z"] - 0.07, one["z"] - 0.025), JOINT, GLOSS, 0.008, 1) for x in (-0.45, 0.45)]
    return joined(parts)


# ---------------------------------------------------------------- the place of the driver


def cab():
    parts = []
    z = -3.72
    parts.append(box((-1.19, -0.29), (F, F + 0.16), (FRONT, z), GROUND * 0.7, FLOOR, 0.015, 1, 0.3, "-y"))
    # The wall behind the driver goes up to the ceiling at the side of the window, and has a notice on it.
    parts.append(box((-1.19, -0.72), (F, TOP), (z - 0.03, z + 0.035), WALL, MATT, 0.025, 3, 0.25, "+y"))
    parts.append(box((-0.76, -0.28), (F, 1.43), (z - 0.03, z + 0.035), WALL, MATT, 0.025, 3, 0.25))
    parts.append(box((-0.76, -0.28), (2.28, 2.36), (z - 0.03, z + 0.035), JOINT, GLOSS, 0.02, 2))
    parts.append(tube([(-0.29, F + 0.02, z), (-0.29, TOP, z)], 0.026, JOINT, GLOSS, 0))
    for y0, y1, colour in ((1.5, 1.94, WHITE), (1.24, 1.43, linear("#d7c25a"))):
        parts.append(box((-1.1, -0.79), (y0, y1), (z + 0.034, z + 0.039), colour, GLOSS, 0.002, 1, 0.3))
    for k in range(9):
        parts.append(box((-1.07, -0.82 - 0.05 * (k * 7 % 4)), (1.87 - k * 0.04, 1.882 - k * 0.04), (z + 0.038, z + 0.0405), BASE if k else SIGNAL, MATT, 0.001, 1, 1))
    # The low door of the cab, round at the front, with a rail on it.
    def door(u, v):
        long = [(-0.28, z), (-0.28, -4.55), (-0.32, -4.78), (-0.44, -4.93)]
        d = np.interp(u, [0, 0.72, 0.88, 1], [0, 1, 2, 3])
        x, zz = [np.interp(d, range(4), [p[k] for p in long]) for k in (0, 1)]
        return x + 0.02 * math.sin(v * math.pi), F + 0.02 + v * 0.9, zz
    parts.append(cushion(np.linspace(0, 1, 16), np.linspace(0, 1, 9), door, 0.024, 0.024, WALL, GLOSS))
    parts.append(tube([(-0.28, 1.29, z - 0.05), (-0.28, 1.3, -4.52), (-0.33, 1.29, -4.8), (-0.45, 1.27, -4.94)], 0.026, JOINT, GLOSS, 0.12, 8))
    parts.append(box((-0.262, -0.24), (0.95, 1.05), (-4.1, -3.98), DARK, GLOSS, 0.01, 2))
    # The board with the instruments goes around the driver.
    def board(u, v):
        x = -1.19 + 0.89 * u
        side = abs((x + 0.72) / 0.45)
        near = 0.11 * min(1, side) ** 2
        line = [(0.52, -5.05), (0.86, -5.02), (0.97, -4.93 + near), (1.0, -4.9 + near), (1.035, -4.93 + near), (1.1, -5.12 + near * 0.6), (1.12, -5.2), (1.1, -5.42)]
        k = v * (len(line) - 1)
        y, zz = [np.interp(k, range(len(line)), [p[i] for p in line]) for i in (0, 1)]
        return x, y + (0.05 * math.exp(-((x + 0.72) / 0.17) ** 2) if 0.5 < v < 0.95 else 0), zz
    parts.append(sheet(np.linspace(0, 1, 19), np.linspace(0, 1, 15), board, DARK * 1.8, GLOSS, (0, 1, 0.6)))
    for x in (-0.8, -0.64):
        parts.append(disc((x, 1.115, -5.045), 0.058, 0.004, DARK * 0.5, GLOSS, (0, 0.88, 0.47)) + ring((x, 1.12, -5.043), 0.054, 0.0018, DIAL, LAMP, 0.5, 20, 4))
        parts.append(tube([(x, 1.121, -5.043), (x - 0.03, 1.137, -5.07)], 0.002, np.array([0.7, 0.05, 0.02]), LAMP, 0, 4))
    parts.append(box((-0.745, -0.695), (1.112, 1.13), (-5.09, -5.01), SCREEN * 0.5, LAMP, 0.004, 1))
    keys = [(SIGNAL, 0), (SIGNAL, 1), (YELLOW, 2), (GREEN * 4, 3), (BASE, 4), (BASE, 5)]
    for colour, k in keys:
        parts.append(disc((-0.5 + 0.055 * (k % 3), 1.062 + 0.026 * (k // 3), -4.93 - 0.06 * (k // 3)), 0.018, 0.012, colour, GLOSS, (0, 0.95, 0.3), 9))
    parts.append(box((-0.45, -0.33), (1.13, 1.31), (-5.06, -5.03), DARK, GLOSS, 0.01, 2) + box((-0.44, -0.34), (1.15, 1.295), (-5.035, -5.027), SCREEN * 0.9, LAMP, 0.003, 1))
    # The wheel with three arms, on a column.
    tilt, c = 0.62, np.array([-0.72, 1.17, -4.74])
    parts.append(ring(c, 0.215, 0.0155, DARK * 1.4, GLOSS, tilt, 26, 7))
    hub = c + np.array([0, -0.035, -0.03])
    for a in (0.15, math.pi - 0.15, 1.5 * math.pi):
        rim = c + 0.21 * np.array([math.cos(a), math.sin(a) * math.sin(tilt), -math.sin(a) * math.cos(tilt)])
        parts.append(tube([hub, (hub + rim) / 2 + (0, -0.008, 0), rim], np.array([0.03, 0.018, 0.014]), DARK * 1.2, GLOSS, sides=6, flat=0.6))
    parts.append(tube([hub + (0, 0.02, 0.012), hub, hub + (0, -0.08, -0.07), (-0.72, 0.7, -5.0)], np.array([0.055, 0.075, 0.05, 0.06]), DARK * 1.3, GLOSS, sides=12))
    # The board on the side of the door, a red fire extinguisher, a mirror and a blind.
    parts.append(box((-0.3, 0.58), (F, 0.99), (FRONT - 0.03, FRONT + 0.2), DARK * 1.5, MATT, 0.05, 3, 0.25, "-y-z"))
    parts.append(tube([(-0.17, F + 0.02, -5.1), (-0.17, F + 0.06, -5.1), (-0.17, F + 0.36, -5.1), (-0.17, F + 0.41, -5.1), (-0.17, F + 0.43, -5.1)], np.array([0.055, 0.06, 0.06, 0.035, 0.018]), SIGNAL, GLOSS, sides=14))
    parts.append(box((-0.2, -0.14), (F + 0.42, F + 0.47), (-5.13, -5.04), DARK, GLOSS, 0.01))
    parts.append(box((-1.1, -0.36), (2.06, 2.3), (FRONT + 0.03, FRONT + 0.045), DARK, MATT, 0.005, 1, 0.3))
    parts.append(tube([(-0.2, 2.5, FRONT + 0.1), (-0.2, 2.32, FRONT + 0.22), (-0.24, 2.24, FRONT + 0.26)], 0.01, DARK, GLOSS, 0.05, 6) + box((-0.36, -0.12), (2.1, 2.25), (FRONT + 0.25, FRONT + 0.28), DARK, GLOSS, 0.014, 2))
    for side in (-1, 1):
        parts.append(tube([(side * 1.2, 1.0, FRONT + 0.02), (side * 1.2, 2.4, FRONT + 0.01)], 0.045, PILLAR * 0.6, MATT, 0, 8))
    return joined(parts)


def limb(points, radii, colour, flat=1.0, sides=9, kind=MATT):
    """An arm, a leg or a body: a tube through soft points."""
    t = np.linspace(0, 1, len(points))
    fine = np.linspace(0, 1, len(points) * 3)
    points = np.array(points, float)
    line = np.column_stack([np.interp(fine, t, points[:, k]) for k in range(3)])
    for _ in range(2):
        line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
    return tube(line, np.interp(fine, t, radii), colour, kind, sides=sides, flat=flat)


def ball(centre, size, colour, change=lambda p: p, rows=10, sides=14):
    """A body like a ball. `change` moves its corners, which are on a ball of the size 1."""
    a, b = np.linspace(0, math.pi, rows + 1), np.arange(sides) * 2 * math.pi / sides
    p = np.array([(math.sin(u) * math.cos(v), math.cos(u), math.sin(u) * math.sin(v)) for u in a for v in b])
    from forms import grid
    return closed(welded(Form(change(p) * size + centre, grid(rows + 1, sides, closed=True), colour, MATT)))


def driver():
    """The driver from behind and from the side, in a dark red jacket like on a photo of a Tartu bus of 2023. The face is plain."""
    x, parts = -0.72, []
    y = F + 0.16
    # The seat of the driver: a high back with a head rest, on a spring foot.
    parts.append(box((x - 0.25, x + 0.25), (y + 0.36, y + 0.48), (-4.46, -4.0), DARK * 1.4, MATT, 0.05, 3, 0.2))
    back = lambda u, v: (x + (2 * u - 1) * (0.245 - 0.05 * v), y + 0.42 + 0.66 * v, -4.03 + 0.13 * v - 0.035 * abs(2 * u - 1) ** 2)
    parts.append(cushion(np.linspace(0, 1, 11), np.linspace(0, 1, 11), back, 0.06, 0.035, DARK * 1.4, MATT))
    parts.append(box((x - 0.14, x + 0.14), (y + 1.1, y + 1.3), (-3.94, -3.86), DARK * 1.4, MATT, 0.035, 3, 0.2) + box((x - 0.17, x + 0.17), (y, y + 0.37), (-4.36, -4.08), DARK, MATT, 0.03, 2, 0.2))
    # The body.
    parts.append(limb([(x, y + 0.45, -4.17), (x, y + 0.6, -4.15), (x, y + 0.8, -4.15), (x, y + 0.96, -4.14), (x, y + 1.02, -4.15), (x, y + 1.06, -4.17)], [0.19, 0.195, 0.2, 0.185, 0.12, 0.066], COAT, 0.68, 14))
    parts.append(tube([(x - 0.055, y + 1.045, -4.13), (x + 0.055, y + 1.045, -4.13), (x + 0.062, y + 1.04, -4.2), (x, y + 1.02, -4.235), (x - 0.062, y + 1.04, -4.2), (x - 0.055, y + 1.045, -4.13)], np.full(6, 0.02), COAT * 0.7, MATT, sides=6, loop=True))
    parts.append(limb([(x, y + 0.98, -4.165), (x, y + 1.13, -4.19)], [0.054, 0.05], SKIN, sides=10))
    def head(p):
        p = p.copy()
        # The chin is narrow and forward, the back of the head is round.
        low = np.clip(-p[:, 1], 0, 1)
        p[:, 0] *= 1 - 0.3 * low**1.5
        p[:, 2] = np.where(p[:, 2] > 0, p[:, 2] * (1 - 0.45 * low), p[:, 2] * (1 - 0.08 * low))
        nose = np.exp(-((p[:, 0] / 0.16) ** 2) - (((p[:, 1] + 0.12) / 0.2) ** 2)) * (p[:, 2] < -0.7)
        p[:, 2] -= 0.2 * nose
        return p
    centre = np.array([x, y + 1.2, -4.205])
    parts.append(ball(centre, (0.078, 0.118, 0.098), SKIN, head, 14, 20))
    def hair(p):
        p = head(p)
        # The hair ends above the ears and at the neck, and it is open over the face.
        low = np.where(p[:, 2] < -0.35, 0.42, np.where(p[:, 2] < 0.15, 0.05, -0.55))
        p[:, 1] = np.maximum(p[:, 1], low)
        return p * (1 + 0.03 * np.sin(p[:, 0] * 19 + p[:, 2] * 7)[:, None])
    parts.append(ball(centre + (0, 0.006, 0.006), (0.084, 0.124, 0.104), HAIR, hair, 14, 20))
    parts.append(limb([centre + (-0.022, -0.062, -0.077), centre + (0, -0.06, -0.083), centre + (0.022, -0.062, -0.077)], [0.003, 0.005, 0.003], SKIN * (0.7, 0.45, 0.45), 1, 6))
    for side in (-1, 1):
        eye = centre + (side * 0.031, 0.008, -0.081)
        parts.append(ball(eye, (0.0115, 0.006, 0.006), WHITE * 0.8, rows=5, sides=8) + ball(eye + (0, 0, -0.0035), (0.005, 0.0055, 0.0045), HAIR * 0.5, rows=4, sides=7))
        parts.append(limb([eye + (-0.017, 0.016, 0.004), eye + (0, 0.02, 0), eye + (0.017, 0.016, 0.004)], [0.0025, 0.0045, 0.0025], HAIR, 1, 5))
        parts.append(ball(centre + (side * 0.079, -0.012, 0.008), (0.012, 0.03, 0.018), SKIN, rows=5, sides=8))
        shoulder = (x + side * 0.185, y + 0.93, -4.15)
        parts.append(limb([shoulder, (x + side * 0.25, y + 0.8, -4.2), (x + side * 0.265, y + 0.67, -4.3), (x + side * 0.235, y + 0.66, -4.45), (x + side * 0.205, y + 0.69, -4.64)], [0.075, 0.066, 0.058, 0.048, 0.038], COAT, sides=10))
        parts.append(limb([(x + side * 0.205, y + 0.69, -4.63), (x + side * 0.2, y + 0.7, -4.69), (x + side * 0.2, y + 0.685, -4.755)], [0.028, 0.04, 0.026], SKIN, 0.7, 8))
        parts.append(limb([(x + side * 0.09, y + 0.53, -4.16), (x + side * 0.115, y + 0.545, -4.42), (x + side * 0.12, y + 0.53, -4.62), (x + side * 0.12, y + 0.3, -4.7), (x + side * 0.12, y + 0.08, -4.76)], [0.09, 0.085, 0.066, 0.052, 0.045], TROUSERS, sides=9))
        parts.append(box((x + side * 0.12 - 0.045, x + side * 0.12 + 0.045), (y + 0.01, y + 0.09), (-4.98, -4.71), DARK, GLOSS, 0.03, 2))
    return joined(parts)


def panes():
    """Clear glass over the dark sheets beside the doors. The page draws it with the glass of the bus."""
    parts = []
    for z in (-3.98, -0.38, 1.08, 3.8):
        parts.append(sheet([0.91, 1.17], [1.0, 1.39], lambda x, y: (x, y, z), WHITE, MATT, (0, 0, 1)))
    return joined(parts)


# ---------------------------------------------------------------- light and export


def lit(things, rays=48):
    """Multiplies the colours by the light of the ceiling lamps and by the light that all walls throw back. Hidden places get less of both."""
    corners, faces = [], []
    for form, moves in things:
        for dx, dy, dz in moves:
            n = sum(len(c) for c in corners)
            corners.append(form.places + (dx, dy, dz))
            # The covers of the lamps would hide the lamps.
            faces += [tuple(i + n for i in f) for f in form.faces if form.cover[f[0]] != LAMP]
    tree = BVHTree.FromPolygons([Vector(p) for p in np.vstack(corners)], faces)
    lamps = np.array([(s * 0.7, TOP - 0.03, z) for s in (-1, 1) for z in np.arange(-4.6, 5.8, 0.36)])
    k = np.arange(rays) + 0.5
    high, turn = np.sqrt(1 - k / rays), k * 2.399963
    for form, moves in things:
        move = np.array(moves[len(moves) // 2])
        normals = normals_of(form)
        for i, (p, n) in enumerate(zip(form.places + move, normals)):
            if form.cover[i] == LAMP:
                continue
            v = Vector(n)
            side = v.orthogonal().normalized()
            other = v.cross(side)
            start = Vector(p) + v * 0.004
            free = 0.0
            for h, t in zip(high, turn):
                flat = math.sqrt(1 - h * h)
                found = tree.ray_cast(start, v * h + side * (flat * math.cos(t)) + other * (flat * math.sin(t)), 0.9)[3]
                free += 1 if found is None else (found / 0.9) ** 0.7 * 0.8
            direct = 0.0
            for lamp in lamps[np.abs(lamps[:, 2] - p[2]) < 2.6]:
                way = lamp - p
                away = np.linalg.norm(way)
                way /= away
                facing = way @ n
                if facing <= 0 or way[1] <= 0:
                    continue
                if tree.ray_cast(start, Vector(way), away - 0.03)[0] is None:
                    direct += facing * way[1] / away**2
            form.colour[i] *= min(1.3, 0.2 + 0.6 * free / rays + 0.092 * direct)


def normals_of(form):
    """Normals weighted by area, so that a flat side stays flat beside its round edge."""
    out = np.zeros_like(form.places)
    for f in form.faces:
        p = form.places[list(f)]
        n = np.cross(p[1] - p[0], p[2] - p[0])
        if len(f) == 4:
            n = n + np.cross(p[2] - p[0], p[3] - p[0])
        out[list(f)] += n
    size = np.linalg.norm(out, axis=1)
    return np.where(size[:, None] > 0, out / np.maximum(size, 1e-12)[:, None], (0, 1, 0))


def thing_of(name, form, mesh=None, move=(0, 0, 0)):
    if mesh is None:
        # Only the pattern of the fabric needs places on the surface.
        form.uv = form.uv * (form.cover == FABRIC)[:, None]
        thing = form.object(name)
        n = normals_of(form)
        thing.data.normals_split_custom_set_from_vertices(np.column_stack([n[:, 0], -n[:, 2], n[:, 1]]).tolist())
        thing.data.calc_loop_triangles()
        print(f"{name}: {len(form.places)} corners, {len(thing.data.loop_triangles)} triangles")
    else:
        thing = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(thing)
    thing.location = (move[0], -move[2], move[1])
    return thing


if __name__ == "__main__":
    out = pathlib.Path(args[1])
    plain = out.with_suffix("")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    here = [(0, 0, 0)]
    seats = [(x, F + row["raise"], row["z"]) for row in PLAN["rows"] for x in row["xs"]]
    things = {name: (make(), here) for name, make in (("ceiling", ceiling), ("floor", floor), ("platforms", platforms), ("walls", walls), ("rails", rails), ("arches", arches), ("pramPlace", pram_place), ("cab", cab), ("driver", driver))}
    things["legs"] = (joined(legs(row["xs"], row["z"], F + row["raise"]) for row in PLAN["rows"]), here)
    # The light of one seat in the middle of the bus is that of all seats.
    things["seat"] = (seat(), sorted(seats, key=lambda p: (p[0] > 0, p[2])))
    lit(list(things.values()))
    things["glass"] = (panes(), here)
    for name, (form, moves) in things.items():
        mesh = None
        for move in moves:
            mesh = thing_of(name, form, mesh, move).data
    bpy.ops.export_scene.gltf(filepath=str(plain), export_format="GLB", export_materials="NONE", export_attributes=True, export_vertex_color="NAME", export_vertex_color_name="Color", export_active_vertex_color_when_no_material=True, export_meshopt_compression_enable=True, export_yup=True, export_animations=False)
    out.write_bytes(gzip.compress(plain.read_bytes(), 9, mtime=0))
    plain.unlink()
    print("DONE", out, out.stat().st_size)
