"""Gives the office houses in public/town their type again, after a change of `is_office` in kinds.py. build.py needs all survey data, and this step needs only the map.

Usage: python -I offices.py <data>/osm.json
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parent / 'centre')]

import shapely
from shapely.strtree import STRtree

import kinds
import osm
from extent import CHUNK


def main(source):
    mapped = [(f.tags, f.polygon) for f in osm.read(source) if f.type != 'node' and f.tags.get('building', 'no') != 'no']
    mapped = [(tags, plan) for tags, plan in mapped if plan is not None and not plan.is_empty]
    tree = STRtree([plan for _, plan in mapped])
    changed = set()
    for path in sorted((HERE.parents[1] / 'public/town').glob('*_*.json')):
        x0, z0 = (int(v) * CHUNK for v in path.stem.split('_'))
        text = path.read_text()
        for number, kind, _, height, ring, *_ in json.loads(text).get('houses', []):
            if kind != kinds.SHOP:
                continue
            plan = shapely.Polygon([(x0 + x / 10, z0 + z / 10) for x, z in zip(ring[::2], ring[1::2])]).buffer(0)
            # The same rule as `join` in houses.py: the tags of the house that covers most of the plan.
            common = [(mapped[i][1].intersection(plan).area, i) for i in tree.query(plan)]
            most, i = max(common, default=(0, None))
            if most > 0.4 * plan.area and kinds.is_office(mapped[i][0], plan.area, height / 10):
                assert text.count(f'[{number},{kind},') == 1, number
                text = text.replace(f'[{number},{kind},', f'[{number},{kinds.PUBLIC},')
                changed.add(number)
        if text != path.read_text():
            path.write_text(text)
    print(len(changed), 'office houses:', *sorted(changed))


if __name__ == '__main__':
    main(sys.argv[1])
