"""Writes public/town: index.json, one file for each chunk of 768 m, streets.json and buses.json.

1. python -I cut_osm.py <estonia.osm.pbf> <data>/osm.json
2. python -I build.py <data> <gtfs folder> <project>
3. node tools/town/finish.mjs   (moves tree trunks off the streets and places the lamps)
Run registry.py before step 2 after new scan or map data. It asks the building registry about houses that the scan shows too low.
The data folder has osm.json, lod2/*.gml, puud/*.gpkg, dtm/*.tif and dsm/*.tif.
Needs numpy, scipy, rasterio, pyproj and shapely.
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parent / 'centre')]

import numpy as np
import shapely
from shapely.strtree import STRtree

import buses
import extent
import ground
import houses
import kinds
import nature
import osm
import streets
import unfinished
from extent import CHUNK
from site_ground import SiteGround

SOURCE = ('Streets, water and uses of buildings: © OpenStreetMap contributors, ODbL 1.0. Buildings, trees and heights: Estonian Land and Spatial Development Board. '
          'Bus lines: Ministry of Regional Affairs and Agriculture, national public transport register')
# Lines go this far beyond their chunk, so that a tile needs only one chunk.
MARGIN = 32


def ints(points, x0, z0):
    return [n for x, z in points for n in (round((x - x0) * 10), round((z - z0) * 10))]


def lean(value):
    return {k: v for k, v in value.items() if v not in (None, False)}


def parts(shape, kinds_):
    return [g for g in getattr(shape, 'geoms', [shape]) if g.geom_type in kinds_ and not g.is_empty]


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')))
    return path.stat().st_size


def in_centre(project):
    """Outlines that the centre draws already."""
    city = json.loads((project / 'public/city.json').read_text())
    return shapely.union_all([shapely.Polygon(b['ring']).buffer(0) for b in city['buildings']])


def encode_house(h, x0, z0):
    roof = houses.roof(h)
    item = [h['id'], kinds.kind(h, roof is None), round(h['base'] * 100), round((h['top'] - h['base']) * 10), ints(houses.outline(h['plan']), x0, z0)]
    if roof:
        item.append([[n for x, y, z in roof['points'] for n in (round((x - x0) * 10), round(y * 10), round((z - z0) * 10))], roof['faces'], roof['steps']])
    return item


def main(data, gtfs, project):
    project = Path(project)
    out = project / 'public/town'
    raw = json.loads(Path(data, 'osm.json').read_text())['elements']
    features = osm.read(f'{data}/osm.json')
    town = extent.Extent(features, gtfs)
    lidar, surface = SiteGround(ground.Raster(f'{data}/dtm/*.tif')), ground.Raster(f'{data}/dsm/*.tif')
    river = next(f for f in features if f.id == nature.EMAJOGI).polygon
    ponds = nature.ponds(features, lidar, town.view)
    decks = streets.Decks(features, lidar, surface, town.view)

    centre = in_centre(project)
    shapely.prepare(centre)
    near = lambda x, z: lidar.window(min(x) - 2, min(z) - 2, max(x) + 2, max(z) + 2)(x, z)
    shapes = [s for s in houses.measured(f'{data}/lod2', town) if centre.intersection(s['plan']).area < 0.12 * s['plan'].area]
    mapped = [(f, p) for f, p in houses.from_map(features, town) if centre.intersection(p).area < 0.12 * p.area]
    sites = unfinished.find(shapes, mapped, unfinished.read_records())
    built, new = houses.join(shapes, mapped, near, sites)

    pictures = [(p, s) for p, s in streets.drawn(features) if s.intersects(town.view)]
    lines = [s for p, s in pictures if p['kind'] in streets.VEHICLES and not p.get('area')]
    trees, before = nature.trees(f'{data}/puud', town, [h['plan'] for h in built] + [river] + [p for p, *_ in ponds], lines)
    parks = [f.polygon for f in features if f.tags.get('leisure') == 'park' and f.type != 'node' and f.polygon is not None and not f.polygon.intersects(centre)]
    lamps = [f.points[0] for f in features if f.tags.get('highway') == 'street_lamp' and f.type == 'node']
    shelters = STRtree([shapely.Point(f.points[0]) for f in features if f.type == 'node' and f.tags.get('highway') == 'bus_stop' and f.tags.get('shelter') == 'yes'])
    stops = list(buses.stop_places(gtfs, town.sees))

    chunks = {}
    for cx, cz in town.chunks:
        xs, zs = ground.nodes(cx, cz)
        height = ground.chunk_heights(lidar, cx, cz, river, [(p, level) for p, level, _ in ponds])
        decks.raise_banks(xs, zs, height)
        chunks[cx, cz] = dict(height=height, heights=ground.packed(height), **{k: [] for k in ('houses', 'outlines', 'roads', 'areas', 'water', 'parks', 'decks', 'trees', 'mapped', 'stops')})
    frame = {(cx, cz): shapely.box(cx * CHUNK - MARGIN, cz * CHUNK - MARGIN, (cx + 1) * CHUNK + MARGIN, (cz + 1) * CHUNK + MARGIN) for cx, cz in chunks}
    keys = list(chunks)
    tree = STRtree([frame[k] for k in keys])
    around = lambda shape: [(keys[i], *(CHUNK * n for n in keys[i])) for i in tree.query(shape, 'intersects')]
    own = lambda x, z: (int(x // CHUNK), int(z // CHUNK))

    kind_count = defaultdict(int)
    for h in built:
        c = h['plan'].centroid
        for key, x0, z0 in around(h['plan']):
            if key == own(c.x, c.y):
                chunks[key]['houses'].append(encode_house(h, x0, z0))
                kind_count[chunks[key]['houses'][-1][1]] += 1
            else:
                chunks[key]['outlines'].append([h['id'], round(h['base'] * 100), round((h['top'] - h['base']) * 10), ints(houses.outline(h['plan']), x0, z0)])
    for props, shape in pictures:
        shape = shape.simplify(0.15)
        for key, x0, z0 in around(shape):
            for part in parts(shape.intersection(frame[key]), ('LineString', 'Polygon')):
                if part.geom_type == 'LineString':
                    chunks[key]['roads'].append(lean(dict(props, line=ints(part.coords, x0, z0))))
                elif part.area > 6:
                    chunks[key]['areas'].append(lean(dict(props, line=ints(part.exterior.coords, x0, z0), holes=[ints(r.coords, x0, z0) for r in part.interiors] or None)))
    for name, items in (('parks', [(p, {}) for p in parks]), ('water', [(p, dict(level=round(level * 100), name=name)) for p, level, name in ponds] + [(river, dict(river=True))])):
        for shape, props in items:
            shape = shape.simplify(0.4 if name == 'water' else 1)
            for key, x0, z0 in around(shape):
                for part in parts(shape.intersection(frame[key]), ('Polygon',)):
                    chunks[key][name].append(lean(dict(props, ring=ints(shapely.geometry.polygon.orient(part, 1).exterior.coords[:-1], x0, z0))))
    for d in decks.all:
        for key, x0, z0 in around(shapely.LineString(d['line'])):
            chunks[key]['decks'].append(dict(id=d['id'], kind=d['kind'], line=ints(d['line'], x0, z0), heights=[round(float(h) * 100) for h in d['height']],
                                             left=round(d['left'], 2), right=round(d['right'], 2), rails=d['rails']))
    for x, z, height, crown, conifer in trees:
        if (key := own(x, z)) in chunks:
            chunks[key]['trees'] += [round((x - key[0] * CHUNK) * 10), round((z - key[1] * CHUNK) * 10), round(height * 2), round(crown * 2), int(conifer)]
    for x, z in lamps:
        if (key := own(x, z)) in chunks and not centre.convex_hull.contains(shapely.Point(x, z)):
            chunks[key]['mapped'] += ints([(x, z)], key[0] * CHUNK, key[1] * CHUNK)
    for i, name, x, z in stops:
        if (key := own(x, z)) in chunks and not extent.AREA.contains(shapely.Point(x, z)):
            chunks[key]['stops'].append([i, name, *ints([(x, z)], key[0] * CHUNK, key[1] * CHUNK), len(shelters.query(shapely.Point(x, z), 'dwithin', 15))])

    out.mkdir(exist_ok=True)
    for old in out.glob('*.json'):
        old.unlink()
    total = 0
    x0, z0, x1, z1 = (min(k[0] for k in chunks), min(k[1] for k in chunks), max(k[0] for k in chunks) + 1, max(k[1] for k in chunks) + 1)
    step = ground.COARSE // ground.STEP
    per = CHUNK // ground.COARSE
    coarse = np.full(((z1 - z0) * per + 1, (x1 - x0) * per + 1), np.nan)
    for (cx, cz), c in chunks.items():
        height = c.pop('height')
        coarse[(cz - z0) * per:(cz - z0 + 1) * per + 1, (cx - x0) * per:(cx - x0 + 1) * per + 1] = height[1:-1:step, 1:-1:step]
        total += write(out / f'{cx}_{cz}.json', {k: v for k, v in c.items() if len(v)})
    area = [[round(v) for v in p] for p in town.area.exterior.coords[:-1]]
    print('index', write(out / 'index.json', dict(source=SOURCE, chunks=[list(k) for k in keys], area=area, coarse=dict(x0=x0 * CHUNK, z0=z0 * CHUNK, nx=coarse.shape[1], nz=coarse.shape[0], heights=ground.packed(ground.filled(coarse))))))

    graph = streets.Graph(raw, features, town.view)
    index = {n: i for i, n in enumerate(graph.nodes)}
    lines = buses.every(graph, gtfs)
    print('streets', write(out / 'streets.json', dict(source=SOURCE, nodes=[[n, *(round(v, 1) for v in p)] for n, p in graph.nodes.items()], turning=[index[n] for n in graph.turning], signals=[index[n] for n in graph.signals],
          bans=graph.bans, edges=[lean({**e, 'a': index[e['a']], 'b': index[e['b']], 'line': [round(v, 1) for p in e['line'] for v in p]}) for e in graph.edges])))
    print('buses', write(out / 'buses.json', dict(source=SOURCE, patterns=lines)))
    for l in lines:
        print(l['line'].rjust(3), l['to'][:22].ljust(22), l['length'], 'stops', len(l['stops']), 'furthest stop', max(s['side'] for s in l['stops']), l['error'])
    print('chunks', len(chunks), 'bytes', total, 'buildings', len(built), 'only on the map', new, dict(sorted(kind_count.items())), 'trees', len(trees), 'of', before, 'decks', len(decks.all), 'area km2', round(town.area.area / 1e6, 1), 'edges', len(graph.edges))


main(*sys.argv[1:4])
