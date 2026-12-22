"""Outer walls of a house of city.json, and straightened pictures of them."""
import math

import numpy as np
from scipy import ndimage, optimize
from shapely.geometry import Point, Polygon

from align import offsets, oriented
from camera import project, sample

SCALE = 20
SHORTEST = 2.5
HEADROOM = 1.5
COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']


def outline(ring):
    """The long straight sides of a ring as (first point, a, b). Small corners in a side are left out.

    a is on the left for a person who looks at the wall from outside.
    """
    ring = np.array(ring, float)
    x, z = ring.T
    if (x * np.roll(z, -1) - np.roll(x, -1) * z).sum() < 0:
        order = np.arange(len(ring))
    else:
        order = np.arange(len(ring))[::-1]
    # The start is a sharp corner, so that no side is cut in two by the start of the ring.
    ways = np.roll(ring[order], -1, 0) - ring[order]
    turn = np.angle((ways[:, 0] + 1j * ways[:, 1]) / (np.roll(ways, 1, 0)[:, 0] + 1j * np.roll(ways, 1, 0)[:, 1] + 1e-9))
    order = np.roll(order, -int(np.abs(turn).argmax()))
    points = ring[order]
    sides = []
    for k, (a, b) in enumerate(zip(points, np.roll(points, -1, 0))):
        if np.hypot(*(b - a)) < 0.05:
            continue
        if sides:
            _, first, last = sides[-1]
            way, before = b - first, last - first
            turn = abs(way[0] * before[1] - way[1] * before[0]) / np.hypot(*way)
            if turn < 0.25 and way @ before > 0 and np.hypot(*way) > np.hypot(*before):
                sides[-1] = (sides[-1][0], first, b)
                continue
        sides.append((int(order[k]), a, b))
    return [s for s in sides if np.hypot(*(s[2] - s[1])) >= SHORTEST]


def walls(house, houses, scene, ground):
    """The walls of a house, with height, compass direction and the house that stands against the wall."""
    near = [(h, Polygon(h['ring']).buffer(0)) for h in houses if h is not house
            and math.hypot(h['ring'][0][0] - house['ring'][0][0], h['ring'][0][1] - house['ring'][0][1]) < 150]
    found = []
    for first, a, b in outline(house['ring']):
        along = (b - a) / np.hypot(*(b - a))
        out = np.array([-along[1], along[0]])
        steps = a + np.outer(np.linspace(0.05, 0.95, 10), b - a)
        joined = [next((h for h, shape in near if shape.contains(Point(p + out * 0.7))), None) for p in steps]
        covered = [h for h in joined if h]
        bottom = float(np.min([ground(*(p + out * 0.7)) for p in steps]))
        side = COMPASS[round(math.degrees(math.atan2(out[0], -out[1])) / 45) % 8]
        found.append(dict(point=first, a=a, b=b, out=out, bottom=bottom, top=_top(a, b, out, scene, bottom), side=side,
                          joined=len(covered) / len(steps), neighbour=covered[0] if covered else None))
    return found


def _top(a, b, out, scene, bottom):
    """The highest roof edge above the wall line. Without LoD2 edges the surface model behind the wall is used."""
    along = b - a
    length = np.hypot(*along)
    p = scene.edges[:, :, [0, 2]] - a
    off, t = np.abs(p @ out), p @ along / length
    on = ((off < 1) & (t > -1) & (t < length + 1)).all(1)
    if on.any():
        return float(scene.edges[on][..., 1].max())
    inside = a + np.outer(np.linspace(0.1, 0.9, 9), along) - out * 1.5
    return float(max(bottom + 3, np.nanmedian(scene.height(*inside.T))))


def grid(wall, step):
    """Points of the wall plane, row by row from the top left corner, seen from outside."""
    length, top = np.hypot(*(wall['b'] - wall['a'])), wall['top'] + HEADROOM
    along = np.arange(step / 2, length, step)
    up = np.arange(top - step / 2, wall['bottom'] - 0.5, -step)
    x, z = (wall['a'][i] + (wall['b'][i] - wall['a'][i]) * along / length for i in (0, 1))
    return np.stack([np.tile(x, (len(up), 1)), np.tile(up[:, None], (1, len(along))), np.tile(z, (len(up), 1))], -1)


def view(wall, camera, size, scene):
    """How well a photo shows a wall: share of the wall in sight, share behind trees, and pixels per metre in the worst direction."""
    points = grid(wall, 1)
    pixels, depth = project(camera, points, np.array(size) / 2)
    if not ((depth > 0).all() and (pixels > 4).all() and (pixels < np.array(size) - 4).all()):
        return None
    across, down = pixels[0, -1] - pixels[0, 0], pixels[-1, 0] - pixels[0, 0]
    metre = np.stack([across / max(points.shape[1] - 1, 1), down / max(points.shape[0] - 1, 1)])
    # Seen from outside, right and down keep their order. A negative determinant is the back of the wall.
    if np.linalg.det(metre) <= 0:
        return None
    below = points[points[..., 1] < wall['top']]
    start = below + np.array([wall['out'][0], 0, wall['out'][1]]) * 0.8
    built, all_clear = (scene.visible(start, camera[:3], start=0.8, trees=t) for t in (False, True))
    return dict(seen=float(built.mean()), trees=float((built & ~all_clear).mean()), density=float(np.linalg.svd(metre)[1][-1]))


def nudge(grey, camera, house, scene, reach=6):
    """The shift in pixels that puts the roof edges of this house on the lines of the picture. It takes away the rest of the camera error."""
    ring = np.array(house['ring'])
    low, high = ring.min(0) - 1, ring.max(0) + 1
    flat = scene.edges[..., [0, 2]]
    ends = scene.edges[((flat > low) & (flat < high)).all((1, 2))]
    if not len(ends):
        return np.zeros(2), 0
    size = np.array([grey.shape[1], grey.shape[0]])
    pixels, _ = project(camera, ends, size / 2)
    pixels = pixels[(np.hypot(*(pixels[:, 1] - pixels[:, 0]).T) > 12) & ((pixels > 0) & (pixels < size)).all((1, 2))]
    if not len(pixels):
        return np.zeros(2), 0
    move, normal, clear = offsets(*oriented(grey, 1), pixels, reach)
    # Two directions are needed to find a shift. A weak pull to 0 covers the case with one.
    if clear.sum() < 4:
        return np.zeros(2), int(clear.sum())
    fit = optimize.least_squares(lambda s: np.append(normal[clear] @ s - move[clear], s * 0.3), np.zeros(2), loss='cauchy', f_scale=1)
    return fit.x, int(clear.sum())


def straight(picture, camera, wall, scene, shift=(0, 0)):
    """The wall from the front, SCALE pixels per metre, and masks of the parts behind houses and behind trees."""
    size = np.array([picture.shape[1], picture.shape[0]])
    pixels, _ = project(camera, grid(wall, 1 / SCALE), size / 2)
    front = sample(picture, pixels + shift)
    rough = grid(wall, 0.5) + np.array([wall['out'][0], 0, wall['out'][1]]) * 0.8
    built, all_clear = (scene.visible(rough, camera[:3], start=0.8, trees=t) for t in (False, True))
    masks = [ndimage.zoom(m.astype('uint8'), np.array(front.shape[:2]) / m.shape, order=0).astype(bool) for m in (~built, built & ~all_clear)]
    return front, *masks


def choose(views, dates=3):
    """The best photo of each of the latest dates. `views` has (date, view, ...) and a view has seen, trees and density."""
    best = {}
    for item in views:
        view = item[1]
        value = view['seen'] * (1 - view['trees'] / 2) * view['density']
        if view['seen'] > 0.3 and view['density'] > 0.8 and value > best.get(item[0], (0,))[0]:
            best[item[0]] = (value, item)
    return [item for _, item in sorted(best.values(), key=lambda v: -v[0])[:dates]]
