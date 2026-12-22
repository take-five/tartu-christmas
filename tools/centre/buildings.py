"""Joins map buildings with their LOD2 shapes."""
import numpy as np
from shapely.geometry import LineString, Polygon
from shapely.geometry.polygon import orient
from shapely.strtree import STRtree

from osm import in_area
from relief import square_frame

# Shared area of the two outlines divided by their joint area.
CLOSE = 0.75
# Canopies, sky bridges and building sites have no walls that stand on the ground.
LEFT_OUT = {'roof', 'bridge', 'construction', 'no'}


def ring_of(polygon, digits=2):
    points = []
    for x, z in orient(polygon, 1).exterior.coords[:-1]:
        p = [round(x, digits), round(z, digits)]
        if not points or p != points[-1]:
            points.append(p)
    return points[:-1] if points[0] == points[-1] else points


def by_the_square(ring):
    return any(-75 < u < 150 and abs(v) < 75 for u, v in (square_frame(x, z) for x, z in ring))


def _largest(shape):
    return max(shape.geoms, key=lambda g: g.area) if shape.geom_type == 'MultiPolygon' else shape


def _corners(ring, tolerance=0.03):
    """Leaves out points on a straight edge. They come from faces that touch the edge."""
    kept = list(ring)
    i = 0
    while len(kept) > 3 and i < len(kept):
        a, p, b = kept[i - 1], kept[i], kept[(i + 1) % len(kept)]
        along = b - a
        t = np.clip(np.dot(p - a, along) / max(np.dot(along, along), 1e-9), 0, 1)
        if np.linalg.norm(p - a - along * t) < tolerance:
            kept.pop(i)
        else:
            i += 1
    return kept


def _roof(shape):
    """Faces and upright steps as indices into one list of points, because most points are shared."""
    index = {}

    def refs(ring):
        rounded = [(round(float(x), 2), round(float(h - shape['base']), 2), round(float(z), 2)) for x, z, h in _corners(ring)]
        return [index.setdefault(p, len(index)) for p in rounded]
    edge = shape['plan'].boundary.buffer(0.1)
    faces = [refs(r) for r in shape['roof']]
    walls = [refs(r) for r in shape['steps'] if not edge.contains(LineString(r[:, :2]))]
    return dict(points=list(index), faces=faces, walls=walls)


def join(features, shapes, approved, ground, zero):
    """`approved` are the buildings of the first scene. Those by the square keep their ring and height."""
    kept = {b['id']: b for b in approved if by_the_square(b['ring'])}
    tree = STRtree([s['plan'] for s in shapes])
    out = []
    for f in features:
        t = f.tags
        if t.get('building', 'no') in LEFT_OUT or t.get('location') == 'underground' or (f.number('layer') or 0) < 0:
            continue
        plan = f.polygon
        if not in_area(plan):
            continue
        plan = _largest(plan)
        b = dict(id=f.id, street=t.get('addr:street'), number=t.get('addr:housenumber'), name=t.get('name'), kind=t['building'],
                 levels=f.number('building:levels'), height=f.number('height'), roofShape=t.get('roof:shape'), roofLevels=f.number('roof:levels'),
                 colour=t.get('building:colour'), material=t.get('building:material'), roofColour=t.get('roof:colour'), roofMaterial=t.get('roof:material'))
        if f.id in kept:
            old = kept[f.id]
            out.append({**b, **{k: old.get(k) for k in ('height', 'levels', 'colour')}, 'ring': old['ring']})
            continue
        best, match = 0, None
        for i in tree.query(plan):
            other = shapes[i]['plan']
            common = other.intersection(plan).area
            share = common / (plan.area + other.area - common)
            if share > best:
                best, match = share, shapes[i]
        if best >= CLOSE and match['roof']:
            plan = _largest(match['plan'])
            x, z = plan.centroid.coords[0]
            b |= dict(height=round(match['top'] - match['base'], 2), base=round(match['base'] - zero + float(ground.shift(x, z)), 2), roof=_roof(match))
        b['ring'] = ring_of(plan)
        b['holes'] = [ring_of(Polygon(h)) for h in plan.interiors if Polygon(h).area > 4] or None
        out.append(b)
    return out
