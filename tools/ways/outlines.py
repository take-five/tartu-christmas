"""Corrects the outlines of houses that close a way which is open in reality. The survey has one outline for several houses and the
lane between them, or a house that is gone. The map or the survey has the better outline, and the aerial photo shows which one.

Usage: python -I tools/ways/outlines.py <survey folder with lod2/citygml/*.gml> <map file from Overpass>
It writes to public/city.json and public/town. Run it again after tools/centre/build.py or tools/town/build.py. A second run
changes nothing.
"""
import glob
import json
import sys
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import Polygon

PROJECT = Path(__file__).parents[2]
sys.path.insert(0, str(PROJECT / 'tools/centre'))
sys.path.insert(1, str(PROJECT / 'tools/town'))

import lod2
import osm
from cut_roof import cut
from relief import ZERO

CHUNK = 768
# Houses in the centre that get the outline of the survey. Lai 17 was too wide for the path to Lai 19.
SURVEYED = [30228176]
# Houses of the town that get the outlines of the map: rows of garages, yards between houses, the yard of the factory at Tehase 19c, and parts that are gone.
MAPPED = [720861, 725820, 720471, 724290, 5689885, 706310, 713939, 721481, 722516, 726680, 723310, 8568872, 713326]
# The aerial photo shows a new crossing here.
GONE = [726987]
# Smaller parts and thinner strips come from differences between the two outlines.
SMALLEST, THIN = 14, 0.4
# An outline that agrees with the map by this share was corrected before.
DONE = 0.97
# The survey has no roof over a house that was built later in a yard. Its height in metres is a guess.
NEWER = 7


def ring_of(plan, digits):
    ring = shapely.geometry.polygon.orient(plan.simplify(0.12), 1).exterior.coords[:-1]
    return [(round(x, digits), round(z, digits)) for x, z in ring]


def correct_centre(survey):
    path = PROJECT / 'public/city.json'
    city = json.loads(path.read_text())
    shapes = lod2.read(glob.glob(f'{survey}/lod2/citygml/*.gml')[0])
    for house in city['buildings']:
        if house['id'] not in SURVEYED:
            continue
        old = Polygon(house['ring'])
        shape = max(shapes, key=lambda s: s['plan'].intersection(old).area)
        ring = ring_of(shape['plan'], 2)
        roof, base, top = cut(ring, [shape])
        house |= dict(ring=ring, height=round(float(top), 2), base=round(float(base) - ZERO, 2), roof=roof)
        print(house['street'], house['number'])
    path.write_text(json.dumps(city, ensure_ascii=False, separators=(',', ':'), default=float))


def parts_of(ring, mapped, tree):
    """The parts of an outline that the map has as buildings, with the largest one first. None when nothing is left to correct."""
    plan = Polygon(ring).buffer(0)
    common = shapely.union_all([mapped[i].intersection(plan) for i in tree.query(plan)])
    if common.area > DONE * plan.area:
        return None
    common = common.buffer(-THIN, join_style='mitre').buffer(THIN, join_style='mitre').intersection(plan)
    parts = [Polygon(p.exterior) for p in getattr(common, 'geoms', [common]) if p.geom_type == 'Polygon' and p.area > SMALLEST]
    return sorted(parts, key=lambda p: -p.area)


def number_of(house, part):
    """The largest part keeps the number of the house. The page needs a whole number for the other ones."""
    return house * 10 + part if part else house


def measured(ring, base, roof, x0, z0):
    """The roof in a file as `cut` expects it."""
    points = [(x0 + x / 10, z0 + z / 10, base / 100 + y / 10) for x, y, z in np.reshape(roof[0], (-1, 3))]
    return dict(plan=Polygon(ring).buffer(0), base=base / 100, roof=[np.array([points[i] for i in face]) for face in roof[1]])


def packed(ring, x0, z0):
    return [n for x, z in ring for n in (round((x - x0) * 10), round((z - z0) * 10))]


def correct_town(source):
    mapped = [f.polygon for f in osm.read(source) if f.type != 'node' and f.tags.get('building', 'no') != 'no']
    mapped = [p.buffer(0) for p in mapped if p is not None and not p.is_empty]
    tree = shapely.STRtree(mapped)
    for path in sorted((PROJECT / 'public/town').glob('*_*.json')):
        x0, z0 = (int(v) * CHUNK for v in path.stem.split('_'))
        data = json.loads(path.read_text())
        before = json.dumps(data)
        opened = lambda flat: [(x0 + x / 10, z0 + z / 10) for x, z in np.reshape(flat, (-1, 2))]

        def houses():
            for house in data.get('houses', []):
                number, kind, base, height, flat, *roof = house
                parts = parts_of(opened(flat), mapped, tree) if number in MAPPED else None
                if number in GONE or not parts:
                    if number not in GONE:
                        yield house
                    continue
                print(number, path.stem, [round(p.area) for p in parts])
                for k, part in enumerate(parts):
                    ring = ring_of(part, 1)
                    item = [number_of(number, k), kind, base, height, packed(ring, x0, z0)]
                    found = roof and cut(ring, [measured(opened(flat), base, roof[0], x0, z0)])
                    if roof and not found:
                        item[3] = NEWER * 10
                    if found:
                        shape, low, top = found
                        item[3] = round(float(top) * 10)
                        item.append([[round(float(n) * 10) for x, y, z in shape['points'] for n in (x - x0, y, z - z0)], shape['faces'], shape['walls']])
                    yield item

        def outlines():
            for number, base, height, flat in data.get('outlines', []):
                if number in GONE:
                    continue
                parts = parts_of(opened(flat), mapped, tree) if number in MAPPED else None
                if not parts:
                    yield [number, base, height, flat]
                    continue
                for k, part in enumerate(parts):
                    yield [number_of(number, k), base, height, packed(ring_of(part, 1), x0, z0)]

        for name, items in (('houses', houses), ('outlines', outlines)):
            if name in data:
                data[name] = list(items())
        if json.dumps(data) != before:
            path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))


if __name__ == '__main__':
    survey, source = sys.argv[1:]
    correct_centre(survey)
    correct_town(source)
