"""Walkable structures above the ground: bridges and stairs."""

import numpy as np
import shapely
from shapely.geometry import LineString, Point

from osm import in_area

STAIR_WIDTH = 2.0
BRIDGE_WIDTH = {'Inglisild': 4.0, 'Kuradisild': 3.0}
PIECES = 12


def _unit(a, b):
    d = np.subtract(b, a)
    return d / np.hypot(*d)


def _landing(ground, end, outward):
    """Moves the end of a bridge outwards to the top of the bank, at most 6 m."""
    reach = np.arange(0, 6.5, 0.5)
    heights = ground.at(end[0] + outward[0] * reach, end[1] + outward[1] * reach)
    first = int(np.argmax(heights >= heights.max() - 0.3))
    return tuple(np.add(end, outward * reach[first])), float(heights[first])


def _hump(surface, a, b, ha, hb, half):
    """The height in the middle that agrees with most surface points along the deck.
    Trees, cars and people above the deck are outliers."""
    t = np.repeat(np.linspace(0.1, 0.9, 41), 9)
    off = np.tile(np.linspace(-half, half, 9), 41)
    dx, dz = _unit(a, b)
    x = a[0] + (b[0] - a[0]) * t - dz * off
    z = a[1] + (b[1] - a[1]) * t + dx * off
    seen = surface.at(x, z)
    humps = np.arange(-1, 3.01, 0.05)
    votes = [np.sum(np.abs(seen - (ha + (hb - ha) * t + h * 4 * t * (1 - t))) < 0.15) for h in humps]
    best = int(np.argmax(votes))
    return float(humps[best]) if votes[best] > 0.3 * len(t) else 0.0


def bridges(features, ground, surface):
    outlines = [f for f in features if f.tags.get('man_made') == 'bridge' and in_area(f.polygon)]
    ways = [f for f in features if f.tags.get('bridge') == 'yes' and 'highway' in f.tags and f.tags['highway'] not in ('steps', 'service') and in_area(f.line)]
    step_ends = [Point(p) for f in features if f.tags.get('highway') == 'steps' for p in (f.points[0], f.points[-1])]
    out = []
    covered = set()
    for outline in outlines:
        shape = outline.polygon
        own = [w for w in ways if shape.buffer(1).contains(w.line.centroid)]
        covered.update(w.id for w in own)
        if own:
            # The way nearest to the middle of the outline gives the direction.
            axis = min(own, key=lambda w: w.line.distance(shape.centroid))
            out.append((outline, axis, shape))
    out += [(w, w, None) for w in ways if w.id not in covered]
    decks = []
    for named, axis, shape in out:
        a, b = axis.points[0], axis.points[-1]
        along = _unit(a, b)
        if shape:
            middle = shape.centroid
            side = np.dot(np.subtract(middle.coords[0], a), (-along[1], along[0]))
            a, b = (tuple(np.add(p, np.multiply((-along[1], along[0]), side))) for p in (a, b))
        ends = [(p, float(ground.at(*p))) if any(s.distance(Point(p)) < 1 for s in step_ends) else _landing(ground, p, out_dir) for p, out_dir in ((a, -along), (b, along))]
        (a, ha), (b, hb) = ends
        line = LineString([a, b])
        width = shape.area / line.length if shape else BRIDGE_WIDTH.get(named.tags.get('name'), axis.number('width') or 2.5)
        hump = _hump(surface, a, b, ha, hb, min(width / 2 - 0.5, 6))
        t = np.linspace(0, 1, PIECES + 1)
        decks.append(dict(id=named.id, name=named.tags.get('name'), kind=axis.tags['highway'], surface=axis.tags.get('surface'), width=width,
                          line=line, heights=ha + (hb - ha) * t + hump * 4 * t * (1 - t), ring=line.buffer(width / 2, cap_style='flat')))
    return decks


def _along(line, x, z):
    return shapely.line_locate_point(line, shapely.points(x, z)) / line.length


def stairs(features, ground):
    found = []
    for f in features:
        if f.tags.get('highway') != 'steps' or f.tags.get('tunnel') or not in_area(f.line) or f.line.length < 1:
            continue
        line = f.line
        ends = [float(ground.at(*p)) for p in (line.coords[0], line.coords[-1])]
        if ends[0] > ends[1]:
            line, ends = line.reverse(), ends[::-1]
        width = f.number('width') or STAIR_WIDTH
        found.append(dict(id=f.id, line=line, bottom=ends[0], top=ends[1], width=width, steps=f.number('step_count'), surface=f.tags.get('surface'),
                          ring=line.buffer(width / 2, cap_style='flat', join_style='mitre')))
    for s in found:
        ground.sink_under(s['ring'], lambda x, z, s=s: s['bottom'] + (s['top'] - s['bottom']) * _along(s['line'], x, z))
    return found
