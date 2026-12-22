"""Writes public/city.json and public/heights.bin for the whole centre.

Usage: python -I build.py <data folder> <project folder>
The data folder has osm/overpass.json, lod2/citygml/*.gml, puud/*.gpkg, dtm/*.tif and dsm/*.tif.
Needs numpy, rasterio, pyproj and shapely.
"""
import glob
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import buildings
import decks
import lod2
import osm
import surroundings as around
from area import AREA
from relief import RIVER, ZERO, Ground, Raster

SOURCE = '© OpenStreetMap contributors, ODbL 1.0. Buildings, trees and heights: Estonian Land and Spatial Development Board'
GREEN = {'landuse': {'grass', 'flowerbed', 'village_green'}, 'leisure': {'garden'}, 'natural': {'grassland', 'wood', 'scrub'}}
EMAJOGI = 111998
# The dig closed the paths of Keskpark. These approximate the earlier ones and join the paths that are left.
KESKPARK_PATHS = [
    [(200, 100), (205, 122), (207, 150), (218, 208)],
    [(163, 103), (166, 122), (207, 150), (238, 160), (261, 162)],
    [(131, 132), (150, 145), (180, 160), (207, 150)],
]


def compact(value):
    """Drops missing fields and writes whole numbers without a point."""
    if isinstance(value, dict):
        return {k: compact(v) for k, v in value.items() if v is not None}
    if isinstance(value, (list, tuple)):
        return [compact(v) for v in value]
    if isinstance(value, float):
        value = round(value, 2)
        return int(value) if value == int(value) else value
    return value


def green(tags):
    return next((tags[k] for k, kinds in GREEN.items() if tags.get(k) in kinds), None)


def deck(d):
    coords = d['line'].coords
    return dict(id=d['id'], name=d['name'], kind=d['kind'], surface=d['surface'], width=round(d['width'], 1), **{'from': around.near(coords[0], 2), 'to': around.near(coords[-1], 2)},
                heights=[round(float(h), 2) for h in d['heights']], ring=buildings.ring_of(d['ring']))


def stair(s):
    return dict(id=s['id'], surface=s['surface'], width=s['width'], steps=s['steps'], bottom=round(s['bottom'], 2), top=round(s['top'], 2),
                line=[around.near(p, 2) for p in s['line'].coords], ring=buildings.ring_of(s['ring']))


def main(data, project):
    features = osm.read(f'{data}/osm/overpass.json')
    river = osm.pieces(next(f for f in features if f.id == EMAJOGI).polygon)[0]
    ponds = [f for f in features if f.tags.get('natural') == 'water' and f.id != EMAJOGI and osm.in_area(f.polygon)]
    ground = Ground(Raster(f'{data}/dtm/*.tif'), river, [p.polygon for p in ponds])
    bridges = decks.bridges(features, ground, Raster(f'{data}/dsm/*.tif'))
    stairs = decks.stairs(features, ground)

    approved = json.loads(Path(project, 'src/data/plats.json').read_text())['buildings']
    houses = buildings.join(features, lod2.read(glob.glob(f'{data}/lod2/citygml/*.gml')[0]), approved, ground, ZERO)
    trees, young = around.trees(f'{data}/puud', features, houses, river)
    water = [dict(kind='river', name='Emajõgi', level=RIVER, **r) for r in around.rings(river)]
    water += [dict(kind='pond', name=p.tags.get('name'), level=level, **r) for p, level in zip(ponds, ground.levels) for r in around.rings(p.polygon)]
    city = dict(
        source=SOURCE,
        area=[around.near(p) for p in AREA.exterior.coords[:-1]],
        buildings=houses,
        roads=around.roads(features) + [dict(kind='footway', surface='paving_stones', line=p) for p in KESKPARK_PATHS],
        water=water,
        parks=around.shapes(features, lambda t: 'park' if t.get('leisure') == 'park' else None),
        grass=around.shapes(features, green),
        courts=around.shapes(features, lambda t: 'pitch' if t.get('leisure') == 'pitch' else None),
        playgrounds=around.shapes(features, lambda t: 'playground' if t.get('leisure') == 'playground' else None),
        piers=around.shapes(features, lambda t: 'pier' if t.get('man_made') in ('pier', 'quay') else None),
        trees=trees,
        treeRows=around.tree_rows(features),
        benches=around.spots(features, lambda t: 'bench' if t.get('amenity') == 'bench' else None),
        lamps=around.spots(features, lambda t: 'lamp' if t.get('highway') == 'street_lamp' else None),
        stops=around.spots(features, lambda t: 'bus_stop' if t.get('highway') == 'bus_stop' else None),
        statues=around.spots(features, around.statue),
        barriers=around.barriers(features),
        decks=[deck(d) for d in bridges],
        stairs=[stair(s) for s in stairs],
    )
    text = json.dumps(compact(city), ensure_ascii=False, separators=(',', ':'))
    Path(project, 'public/city.json').write_text(text)
    print('city.json', len(text.encode()), {k: len(v) for k, v in city.items() if k != 'source'}, 'with roof', sum('roof' in h for h in houses), 'young trees', young)
    Path(project, 'public/heights.bin').write_bytes(ground.packed())


main(*sys.argv[1:3])
