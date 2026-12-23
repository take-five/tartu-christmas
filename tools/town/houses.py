"""Buildings of the town: measured shapes from the Land Board with the uses from OpenStreetMap."""
import glob
from xml.etree import ElementTree as ET

import numpy as np
import shapely
from shapely.geometry import LineString, Polygon
from shapely.strtree import STRtree

from area import from_lest
from buildings import _corners, _largest
from lod2 import BLDG, FLAT, GML, SEAM, _normal
from ground import ZERO

CORE = '{http://www.opengis.net/citygml/2.0}'
GEN = '{http://www.opengis.net/citygml/generics/2.0}'
HOUSE, OUTBUILDING = 10, 20
SMALLEST = 14
NO_WALLS = {'roof', 'bridge', 'construction', 'no', 'greenhouse', 'ruins'}
# LOD2 roofs show plant rooms and lift heads on flat roofs. Smaller steps than this are left out.
PLAIN = 0.35


def _rings(element):
    lists = [np.array(p.find('.//' + GML + 'posList').text.split(), float).reshape(-1, 3) for p in element.iter(GML + 'Polygon')]
    if not lists:
        return []
    every = np.concatenate(lists)
    x, z = from_lest(every[:, 1], every[:, 0])
    rings = np.split(np.column_stack([x, z, every[:, 2]]), np.cumsum([len(p) for p in lists])[:-1])
    out = []
    for ring in rings:
        keep = np.abs(ring - np.roll(ring, 1, axis=0)).max(axis=1) > 0.005
        if keep.sum() >= 3:
            out.append(ring[keep])
    return out


def _shape(faces):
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
    plan = shapely.union_all([f.buffer(SEAM, join_style='mitre') for f in floor]).buffer(-SEAM, join_style='mitre') if floor else None
    return dict(plan=plan, base=base - ZERO, top=max(ring[:, 2].max() for ring in faces) - ZERO, roof=roof, steps=steps)


def _registry(element):
    """The number of the house in the building registry."""
    links = {r.findtext(CORE + 'informationSystem'): r.findtext(f'{CORE}externalObject/{CORE}name') for r in element.iter(CORE + 'externalReference')}
    return next((number for system, number in links.items() if 'ehr.ee' in system), None)


def measured(folder, extent):
    """Every building of the Land Board model that the player can see."""
    text = lambda element, name: element.find(f'{GEN}*[@name="{name}"]/{GEN}value').text
    found = {}
    for path in sorted(glob.glob(folder + '/*.gml')):
        for _, element in ET.iterparse(path):
            if element.tag != BLDG + 'Building':
                continue
            number = int(element.get(GML + 'id').split('_')[1])
            use = int(text(element, 'tyyp'))
            first = element.find('.//' + GML + 'posList')
            if use in (HOUSE, OUTBUILDING) and number not in found and first is not None:
                north, east = map(float, first.text.split()[:2])
                if extent.sees(*from_lest(east, north)):
                    shape = _shape(_rings(element))
                    if shape['plan'] is not None and shape['plan'].area > SMALLEST and shape['roof']:
                        shape['plan'] = _largest(shape['plan'])
                        found[number] = dict(id=number, use=use, scan=int(text(element, 'als_aasta')[:4]), registry=_registry(element), **shape)
            element.clear()
    return list(found.values())


def outline(plan, digits=1):
    """Corners in decimetre steps without points on straight edges. Positive area, as the game expects."""
    ring = shapely.geometry.polygon.orient(plan.simplify(0.12), 1).exterior.coords[:-1]
    out = []
    for x, z in ring:
        p = (round(x, digits), round(z, digits))
        if not out or p != out[-1]:
            out.append(p)
    return out[:-1] if out[0] == out[-1] else out


def roof(shape):
    """None for a flat roof. Otherwise points, faces and the steps between levels, as in the centre."""
    if not shape['roof']:
        return None
    heights = [r[:, 2] - ZERO - shape['base'] for r in shape['roof']]
    size = [abs(_normal(r)[2]) for r in shape['roof']]
    if all(h.max() - h.min() < PLAIN for h in heights):
        level = np.average([h.mean() for h in heights], weights=size)
        other = sum(s for s, h in zip(size, heights) if abs(h.mean() - level) > PLAIN)
        if other < 0.02 * sum(size):
            return None
    index = {}

    def refs(ring):
        rounded = [(round(float(x), 1), round(float(h - ZERO - shape['base']), 1), round(float(z), 1)) for x, z, h in _corners(ring, 0.06)]
        found = [index.setdefault(p, len(index)) for p in rounded]
        return [p for i, p in enumerate(found) if p != found[i - 1]]
    edge = shape['plan'].boundary.buffer(0.1)
    faces = [f for f in map(refs, shape['roof']) if len(f) > 2]
    steps = [f for f in (refs(r) for r in shape['steps'] if not edge.contains(LineString(r[:, :2]))) if len(f) > 2]
    return dict(points=list(index), faces=faces, steps=steps)


def from_map(features, extent):
    out = []
    for f in features:
        if f.type == 'node' or f.tags.get('building', 'no') == 'no':
            continue
        if f.tags.get('location') == 'underground' or (f.number('layer') or 0) < 0:
            continue
        plan = f.polygon
        if plan is not None and not plan.is_empty and plan.area > SMALLEST and extent.sees(*plan.centroid.coords[0]):
            out.append((f, _largest(plan)))
    return out


def finished(shape, f, plan, record, ground_at):
    """A house that was a building site in the scan, as it stands today. For houses that the scan shows complete, the height
    in the registry is within 1 m of the scan. The map is often some metres higher, because it counts from the lowest ground."""
    # The base in the scan is the bottom of the building pit.
    base = float(np.nanmedian(ground_at(*np.array(outline(plan)).T)))
    if np.isnan(base):
        base = shape['base']
    return dict(shape, plan=plan, base=base, top=base + min(f.number('height'), record['height']), roof=None, steps=[], record=record, finished=True)


def join(shapes, mapped, ground_at, unfinished=()):
    """Gives every measured building the tags of the map building it shares most of its area with.
    New map buildings that the laser scan does not have yet get walls from the map, and so do the `unfinished` houses."""
    tree = STRtree([p for _, p in mapped])
    covered = np.zeros(len(mapped))
    ready = {s['id']: finished(s, f, plan, record, ground_at) for s, f, plan, record in unfinished}
    shapes = [ready.get(s['id'], s) for s in shapes]
    for s in shapes:
        best = 0.4 * s['plan'].area
        s['tags'] = {}
        for i in tree.query(s['plan']):
            common = mapped[i][1].intersection(s['plan']).area
            covered[i] += common
            if common > best:
                best, s['tags'] = common, mapped[i][0].tags
        if s.get('finished'):
            s['tags'] = dict(s['tags'], building=s['record']['use'])
    new = []
    for (f, plan), area in zip(mapped, covered):
        if area > 0.25 * plan.area or f.tags['building'] in NO_WALLS:
            continue
        levels = f.number('building:levels') or (1 if plan.area < 60 else 2)
        height = f.number('height') or levels * 3 + 1
        base = float(np.nanmax(ground_at(*np.array(outline(plan)).T)))
        if np.isnan(base):
            continue
        new.append(dict(id=f.id, use=HOUSE if plan.area > 60 else OUTBUILDING, plan=plan, base=base, top=base + height, roof=None, steps=[], tags=f.tags))
    return shapes + new, len(new)
