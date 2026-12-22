"""Building shapes from the Estonian Land Board LOD2 model."""
from xml.etree import ElementTree as ET

import numpy as np
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

from area import AREA, from_lest

BLDG = '{http://www.opengis.net/citygml/building/2.0}'
GML = '{http://www.opengis.net/gml}'
FLAT = 0.05
SEAM = 0.02


def _points(node):
    """GML gives north, east, height. Repeated points are dropped."""
    p = np.array(node.text.split(), float).reshape(-1, 3)
    x, z = from_lest(p[:, 1], p[:, 0])
    out = []
    for point in zip(x, z, p[:, 2]):
        if not out or max(abs(a - b) for a, b in zip(point, out[-1])) > 0.005:
            out.append(point)
    while len(out) > 1 and max(abs(a - b) for a, b in zip(out[0], out[-1])) < 0.005:
        out.pop()
    return np.array(out)


def _normal(p):
    q = p - p[0]
    return np.cross(q, np.roll(q, -1, axis=0)).sum(axis=0) / 2


def _shape(element):
    """Sorts the faces of one building into floor, roof and the upright steps between roof levels.
    No face in this data set has holes."""
    faces = []
    for polygon in element.iter(GML + 'Polygon'):
        ring = _points(next(polygon.iter(GML + 'posList')))
        if len(ring) >= 3:
            faces.append(ring)
    if not faces:
        return None
    base = min(ring[:, 2].min() for ring in faces)
    floor, roof, steps = [], [], []
    for ring in faces:
        normal = _normal(ring)
        size = np.linalg.norm(normal)
        if size < 0.02:
            continue
        upright = abs(normal[2]) / size < FLAT
        if not upright and ring[:, 2].max() - base < FLAT:
            floor.append(Polygon(ring[:, :2]).buffer(0))
        elif not upright:
            roof.append(ring if normal[2] > 0 else ring[::-1])
        elif ring[:, 2].min() - base > 0.3:
            steps.append(ring)
    # Neighbouring floor pieces do not always share exact corners.
    plan = unary_union([f.buffer(SEAM, join_style='mitre') for f in floor]).buffer(-SEAM, join_style='mitre') if floor else None
    return dict(plan=plan, base=base, top=max(ring[:, 2].max() for ring in faces), roof=roof, steps=steps)


def read(path):
    shapes = []
    for _, element in ET.iterparse(path):
        if element.tag != BLDG + 'Building':
            continue
        first = element.find('.//' + GML + 'posList')
        near = first is not None and AREA.buffer(150).contains(Point(_points(first)[0][:2]))
        shape = _shape(element) if near else None
        if shape and shape['plan'] is not None and not shape['plan'].is_empty:
            shapes.append(shape)
        element.clear()
    return shapes
