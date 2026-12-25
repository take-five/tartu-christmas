"""Survey roofs for houses whose outline stays as it is in the first scene.

The survey has one shape for several houses, or an outline that differs by up to 1 m. The roof is cut to the
outline, and the faces at its border grow until they reach it. So the walls and the map beside them do not move.

Usage: python -I cut_roof.py <data folder> <project folder> <id>...
Gives these houses a survey roof. It changes only them in public/city.json. A later run of build.py takes the roofs away,
because it keeps the first shape of the houses by the square. Run this command again after it.
"""
import glob
import json
import sys
from pathlib import Path

import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union

# A shape that covers less of the outline belongs to a neighbour.
SHARE = 0.1
GROW = (0.2, 0.2, 0.2, 0.2, 0.2, 0.5, 1, 2, 4)
SMALL = 0.05
THIN = 0.2


def _plane(ring):
    """Height as a, b, c with y = a x + b z + c. The points of a face can lie some centimetres off the plane."""
    return np.linalg.lstsq(np.column_stack([ring[:, :2], np.ones(len(ring))]), ring[:, 2], rcond=None)[0]


def _parts(shape):
    return [g for g in getattr(shape, 'geoms', [shape]) if g.geom_type == 'Polygon' and g.area > SMALL]


def _flat(shape):
    """Only the areas of a shape. Cuts along a shared edge also give lines and points."""
    return unary_union(_parts(shape))


def _without_holes(polygon):
    """A face has one ring. A hole is cut open along a line through its middle."""
    if not polygon.interiors:
        return [polygon]
    x = Polygon(polygon.interiors[0]).centroid.x
    low, high = polygon.bounds[1] - 1, polygon.bounds[3] + 1
    halves = [Polygon([(x, low), (end, low), (end, high), (x, high)]) for end in (polygon.bounds[0] - 1, polygon.bounds[2] + 1)]
    return [q for half in halves for p in _parts(polygon.intersection(half)) for q in _without_holes(p)]


def cut(ring, shapes):
    """The roof over a ring as { points, faces, walls } above the lowest floor, with that floor and the top. None without a shape or without a face over the ring."""
    outline = Polygon(ring).buffer(0)
    over = [s for s in shapes if s['roof'] and s['plan'].intersection(outline).area > SHARE * outline.area]
    if not over:
        return None
    faces = [(Polygon(r[:, :2]).buffer(0), _plane(r)) for s in over for r in s['roof']]
    # The highest face wins where two shapes overlap.
    rest = outline
    parts = []
    for face, plane in sorted(faces, key=lambda f: -(f[1] @ [*f[0].centroid.coords[0], 1])):
        # A strip that is left of a face at the border would be thinner than the tolerance of the page. It goes to the face beside it.
        part = _flat(face.intersection(rest)).buffer(-THIN, join_style='mitre').buffer(THIN, join_style='mitre').intersection(rest)
        part = _flat(part)
        rest = _flat(rest.difference(part))
        if part.area > SMALL:
            parts.append([part, plane])
    for reach in GROW:
        # Small steps first, so that the border between two faces goes on in nearly the same direction.
        for part in sorted(parts, key=lambda p: -p[0].area):
            more = _flat(part[0].buffer(reach, join_style='mitre').intersection(rest))
            rest = _flat(rest.difference(more))
            if more.area > SMALL:
                # The two pieces share an edge, which rounding can open.
                part[0] = _flat(unary_union([part[0].buffer(0.002, join_style='mitre'), more.buffer(0.002, join_style='mitre')]).intersection(outline))
    base = min(s['base'] for s in over)
    index = {}
    rings = []
    for part, (a, b, c) in parts:
        for p in _parts(part):
            for q in _without_holes(p.simplify(0.06)):
                rings.append([index.setdefault((round(x, 2), round(a * x + b * z + c - base, 2), round(z, 2)), len(index)) for x, z in q.exterior.coords[:-1]])
    points = list(index)
    if not points:
        return None
    return dict(points=points, faces=rings, walls=[]), base, max(p[1] for p in points)


def main(data, project, *ids):
    sys.path.insert(0, str(Path(__file__).parent))
    import lod2
    from relief import ZERO
    path = Path(project, 'public/city.json')
    city = json.loads(path.read_text())
    shapes = lod2.read(glob.glob(f'{data}/lod2/citygml/*.gml')[0])
    for house in city['buildings']:
        found = str(house['id']) in ids and cut(house['ring'], shapes)
        if found:
            roof, base, top = found
            house |= dict(height=round(float(top), 2), base=round(float(base) - ZERO, 2), roof=roof)
            print(house.get('street'), house.get('number'), house['id'], len(roof['faces']), 'faces')
    path.write_text(json.dumps(city, ensure_ascii=False, separators=(',', ':'), default=float))


if __name__ == '__main__':
    main(*sys.argv[1:])
