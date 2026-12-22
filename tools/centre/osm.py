"""Reads an Overpass response into plain features with shapely geometry in project axes."""
import json
from dataclasses import dataclass

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union

from area import AREA, RECT, local

FRAME = box(*RECT)


@dataclass
class Feature:
    id: int
    type: str
    tags: dict
    points: list
    members: list

    @property
    def line(self):
        return LineString(self.points)

    @property
    def polygon(self):
        if self.type == 'way':
            return Polygon(self.points).buffer(0) if len(self.points) > 3 and self.points[0] == self.points[-1] else None
        outer, inner = (unary_union(list(polygonize(unary_union([line for role, line in self.members if role == kind])))) for kind in ('outer', 'inner'))
        return None if outer.is_empty else outer.difference(inner)

    @property
    def centre(self):
        if len(self.points) == 1:
            return Point(self.points[0])
        shape = self.polygon or (self.line if self.points else None)
        return shape.centroid if shape else None

    def number(self, key):
        digits = self.tags.get(key, '').replace(',', '.').split(' ')[0].strip('<>~m')
        try:
            return float(digits)
        except ValueError:
            return None


def _points(geometry):
    return [local(p['lat'], p['lon']) for p in geometry or [] if p]


def read(path):
    features = []
    with open(path) as source:
        elements = json.load(source)['elements']
    for e in elements:
        points = _points([e] if e['type'] == 'node' else e.get('geometry'))
        members = [(m.get('role'), LineString(p)) for m in e.get('members', []) if len(p := _points(m.get('geometry'))) > 1]
        if e.get('tags') and (points or members):
            features.append(Feature(e['id'], e['type'], e['tags'], points, members))
    return features


def pieces(shape):
    """The simple parts of a shape after the cut at the edge of the terrain."""
    cut = shape.intersection(FRAME)
    return [g for g in getattr(cut, 'geoms', [cut]) if not g.is_empty and g.geom_type in ('Polygon', 'LineString')]


def in_area(shape):
    return shape is not None and not shape.is_empty and shape.intersects(AREA)
