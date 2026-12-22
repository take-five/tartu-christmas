"""Writes places.json: shops, places to eat and public houses, as [x, z, pull]. The tool for the paths puts more people near them.

Usage: python -I places.py <osm.json> <places.json>
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / 'centre'))

import osm

SHOPS = {'supermarket': 3, 'mall': 6, 'department_store': 4, 'convenience': 1.5}
AMENITIES = {'marketplace': 3, 'restaurant': 0.8, 'cafe': 0.8, 'fast_food': 0.8, 'pub': 0.8, 'bar': 0.6, 'pharmacy': 1, 'bank': 0.6, 'post_office': 1, 'university': 1.2, 'college': 1.2,
             'school': 1, 'kindergarten': 0.6, 'library': 1.2, 'theatre': 1.2, 'cinema': 1.2, 'arts_centre': 1, 'hospital': 2, 'clinic': 1, 'bus_station': 3}
QUIET = {'vacant', 'car', 'car_repair', 'car_parts', 'tyres', 'storage_rental', 'trade', 'boat'}


def pull(tags):
    shop = tags.get('shop')
    return max(0 if not shop or shop in QUIET else SHOPS.get(shop, 0.6), AMENITIES.get(tags.get('amenity'), 0), 1 if tags.get('railway') == 'station' else 0)


def main(source, target):
    places = [(f.centre, pull(f.tags)) for f in osm.read(source)]
    rows = sorted([round(c.x), round(c.y), p] for c, p in places if p and c)
    Path(target).write_text('[\n' + ',\n'.join(json.dumps(r) for r in rows) + '\n]\n')
    print(len(rows), 'places')


main(*sys.argv[1:3])
