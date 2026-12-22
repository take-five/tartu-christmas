"""Shows what real photos say about a house or a block.

Usage: python -I tools/evidence/evidence.py --data <survey folder> [--commons <commons.json>] [--mapillary <mapillary.json> --token <token file>] <house> ...
A house is an address like "Rüütli 4", an OpenStreetMap id, or a street name for all its houses.
A house outside the centre has no address in the map. Give its number in the survey, which is `maaamet:ETAK` in OpenStreetMap.
The survey folder has lod2/citygml/*.gml and dsm/*.tif. Output: reference/evidence/<house>/, which git ignores.
The first run of an area downloads photos and finds their cameras, about 20 s for each photo. Later runs use the files.
The Mapillary token is sent to graph.mapillary.com only. Nothing under reference/ may go into git or the page.
Needs numpy, scipy, pillow, rasterio, pyproj and shapely.
"""
import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from shapely.geometry import Point, Polygon

sys.path.insert(0, str(Path(__file__).parent))

import commons
import mapillary
import sheet
from photos import cameras, download, listed
from scene import Scene, city, ground, town_houses
from walls import walls

PROJECT = Path(__file__).parents[2]
ROOT = PROJECT / 'reference/evidence'


def pick(houses, name):
    found = [h for h in houses if name == str(h['id']) or name.lower() in (h.get('street', '').lower(), f"{h.get('street')} {h.get('number')}".lower())]
    if not found:
        sys.exit(f'No house with the name {name} in public/city.json or public/town')
    return found


def registry():
    text = (PROJECT / 'src/data/registry.js').read_text()
    return {key: dict(re.findall(r"(\w+): '?([^',}]+?)'?(?=,| })", row)) for key, row in re.findall(r'^  (\d+): (\{.*\}),$', text, re.M)}


def folder_name(house):
    return re.sub(r'[^\w-]+', '-', f"{house.get('street', 'house')}-{house.get('number', '')}-{house['id']}")


def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument('house', nargs='+')
    ask.add_argument('--data', required=True)
    ask.add_argument('--commons')
    ask.add_argument('--mapillary', help='list of street photos, with x and z')
    ask.add_argument('--token', help='file with the Mapillary token')
    ask.add_argument('--since', default='2022-01-01')
    ask.add_argument('--reach', type=int, default=350, help='metres from the middle of a photo to the houses')
    options = ask.parse_args()

    houses = city(PROJECT) + town_houses(PROJECT)
    chosen = [h for name in options.house for h in pick(houses, name)]
    scene = Scene(options.data, ROOT / 'cache/scene.npz')
    middle = np.concatenate([h['ring'] for h in chosen]).mean(0)
    # Rounded, so that neighbours share one list.
    place = tuple(float(v) for v in np.round(middle / 100) * 100)
    photos = listed(place, options.reach, options.since, ROOT / 'cache')
    download(photos, ROOT / 'raw')
    good = [(record, camera, np.asarray(Image.open(ROOT / 'photos' / record['picture']))) for record, camera in cameras(photos, ROOT)]
    print(f'{len(good)} of {len(photos)} photos have a good camera')

    places = json.loads(Path(options.commons).read_text()) if options.commons else {}
    near = {h['id']: commons.nearby(h, places) for h in chosen}
    known = commons.details(sorted({page for list_ in near.values() for page, _ in list_}), ROOT / 'cache/commons.json')
    taken = json.loads(Path(options.mapillary).read_text()) if options.mapillary else []
    token = Path(options.token).read_text().strip() if options.token else None
    shapes = [Polygon(h['ring']).buffer(-0.5) for h in houses]

    def street(wall):
        x, z = wall['a']
        blocks = [s for s in shapes if s.distance(Point(x, z)) < 60]
        return [mapillary.picture(p, token, ROOT / 'street') for p in mapillary.best(taken, wall, blocks)]

    rows, height = registry(), ground(PROJECT)
    for house in chosen:
        pictures = [dict(known[page], metres=metres) for page, metres in near[house['id']] if page in known]
        # public/heights.bin ends at the edge of the centre. The base of the survey is the lowest ground at a house.
        soil = (lambda *_, base=house['base']: base) if house.get('outside') else height
        result = sheet.write(house, walls(house, houses, scene, soil), good, scene, rows, pictures, street, ROOT / folder_name(house))
        free = [w for w in result['walls'] if w['joined'] <= 0.8]
        print(f"{result['address']}: {sum(bool(w['picture']) for w in free)} of {len(free)} free walls have a picture, {ROOT / folder_name(house)}/sheet.html")


if __name__ == '__main__':
    main()
