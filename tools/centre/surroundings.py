"""Streets, water, green areas and street furniture."""
import glob
import sqlite3
import struct

import shapely
from shapely.geometry import Point
from shapely.strtree import STRtree

from area import AREA, from_lest
from buildings import ring_of
from osm import in_area, pieces

BARRIERS = {'fence', 'wall', 'retaining_wall', 'hedge', 'city_wall', 'guard_rail'}
# Size of trees that are on the map but too small for the laser scan.
YOUNG = (5, 2.5)


def near(point, digits=1):
    return [round(v, digits) for v in point]


def line_of(line, digits=1):
    return [near(p, digits) for p in line.simplify(0.1).coords]


def rings(shape):
    for p in pieces(shape.simplify(0.15)):
        yield dict(ring=ring_of(p, 1), holes=[ring_of(shapely.Polygon(h), 1) for h in p.interiors] or None)


def roads(features):
    out = []
    for f in features:
        t = f.tags
        kind = t.get('highway')
        if not kind or kind in ('proposed', 'construction') or f.type == 'node':
            continue
        common = dict(kind=kind, name=t.get('name'), surface=t.get('surface'), width=f.number('width'), lanes=f.number('lanes'))
        if f.type == 'relation' or t.get('area') == 'yes':
            if in_area(f.polygon):
                out += [dict(**common, area=True, line=r['ring'] + r['ring'][:1], holes=r['holes']) for r in rings(f.polygon)]
            continue
        if not in_area(f.line):
            continue
        flags = {k: True for k in ('bridge', 'tunnel') if t.get(k, 'no') != 'no'} | ({'steps': True} if kind == 'steps' else {})
        out += [dict(**common, **flags, line=line_of(p)) for p in pieces(f.line)]
    return out


def shapes(features, wanted):
    """Areas for which `wanted(tags)` returns a kind."""
    out = []
    for f in features:
        kind = wanted(f.tags) if f.type != 'node' else None
        if kind and in_area(f.polygon):
            out += [dict(kind=kind, name=f.tags.get('name'), sport=f.tags.get('sport'), surface=f.tags.get('surface'), **r) for r in rings(f.polygon)]
    return out


def barriers(features):
    out = []
    for f in features:
        kind = 'city_wall' if f.tags.get('historic') == 'citywalls' else f.tags.get('barrier')
        if kind in BARRIERS and f.type == 'way' and in_area(f.line):
            t = f.tags
            out += [dict(kind=kind, height=f.number('height'), material=t.get('material') or t.get('wall') or t.get('fence_type'), line=line_of(p)) for p in pieces(f.line)]
    return out


def spots(features, wanted):
    """Single objects for which `wanted(tags)` returns a kind."""
    out = []
    for f in features:
        kind = wanted(f.tags)
        centre = f.centre if kind else None
        if centre is not None and AREA.contains(centre):
            x, z = near(centre.coords[0])
            out.append(dict(id=f.id, kind=kind, name=f.tags.get('name'), direction=f.number('direction'), x=x, z=z))
    return out


def statue(t):
    if t.get('historic') in ('memorial', 'monument', 'cannon'):
        return t.get('memorial') or t['historic']
    if t.get('tourism') == 'artwork':
        return t.get('artwork_type') or 'artwork'
    return 'fountain' if t.get('amenity') == 'fountain' else 'stone' if t.get('name') == 'Ohvrikivi' else None


def trees(folder, features, buildings, river):
    """Laser scan trees, plus map trees that the scan did not find."""
    with sqlite3.connect(f'file:{glob.glob(folder + "/*.gpkg")[0]}?mode=ro', uri=True) as db:
        rows = db.execute('select Shape, korgus, puukroon, puutyyp from yksikpuud_keskpunkt').fetchall()
    # A GeoPackage point ends with two little-endian doubles.
    east, north = zip(*(struct.unpack('<dd', r[0][-16:]) for r in rows))
    x, z = from_lest(east, north)
    found = [[*p, r[1], r[2], int(r[3] == 'Okaspuu')] for p, r in zip(zip(x, z), rows)]
    blocked = shapely.union_all([shapely.Polygon(b['ring']).buffer(0) for b in buildings] + [river])
    shapely.prepare(blocked)
    free = lambda t: AREA.contains(Point(t[:2])) and not blocked.contains(Point(t[:2]))
    found = [t for t in found if free(t)]
    index = STRtree([Point(t[:2]) for t in found])
    mapped = [[*f.points[0], *YOUNG, int(f.tags.get('leaf_type') == 'needleleaved')] for f in features if f.tags.get('natural') == 'tree' and f.type == 'node']
    young = [t for t in mapped if free(t) and not len(index.query(Point(t[:2]), 'dwithin', 4))]
    return [near(t) for t in found + young], len(young)


def tree_rows(features):
    return [line_of(f.line) for f in features if f.tags.get('natural') == 'tree_row' and f.type == 'way' and in_area(f.line)]
