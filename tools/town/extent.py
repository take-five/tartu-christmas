"""Where the town ends: the built-up city and a strip along every bus line."""
import collections
import csv
import math

import numpy as np
import shapely
from scipy import ndimage
from shapely.geometry import LineString, box

from area import AREA, local

TILE, SIDE = 128, 6
CHUNK = TILE * SIDE
TOWN = 2153396
# Line 31R goes 8 km through fields after the last stop of line 31.
LEFT_OUT = {'31R'}
STREET = 90
# Tiles with data outside the border, because the player can see that far.
VIEW = 2
X0, Z0, NX, NZ = -48, -48, 96, 102
SQUARE = np.ones((3, 3))


def feed(folder, name):
    with open(f'{folder}/{name}', encoding='utf-8-sig') as rows:
        return list(csv.DictReader(rows))


def bus_shapes(folder):
    """{shape id: (line name, LineString)}"""
    names = {r['route_id']: r['route_short_name'] for r in feed(folder, 'routes.txt')}
    line = {t['shape_id']: names[t['route_id']] for t in feed(folder, 'trips.txt')}
    points = collections.defaultdict(list)
    for p in feed(folder, 'shapes.txt'):
        points[p['shape_id']].append((int(p['shape_pt_sequence']), local(float(p['shape_pt_lat']), float(p['shape_pt_lon']))))
    return {i: (line[i], LineString([p for _, p in sorted(points[i])])) for i in line}


def _tile(k, i):
    return box((i + X0) * TILE, (k + Z0) * TILE, (i + X0 + 1) * TILE, (k + Z0 + 1) * TILE)


class Extent:
    def __init__(self, features, folder):
        town = next(f for f in features if f.id == TOWN).polygon
        self.bus = shapely.union_all([line for name, line in bus_shapes(folder).values() if name not in LEFT_OUT])
        houses = np.zeros((NZ, NX))
        for f in features:
            if f.type != 'node' and f.tags.get('building', 'no') not in ('no', 'roof', 'greenhouse', 'ruins') and f.polygon is not None and f.polygon.area > 30:
                c = f.polygon.centroid
                i, k = math.floor(c.x / TILE) - X0, math.floor(c.y / TILE) - Z0
                if 0 <= i < NX and 0 <= k < NZ:
                    houses[k, i] += 1
        built = ndimage.uniform_filter(houses, 3) * 9 >= 3
        open_ = np.zeros((NZ, NX), bool)
        for k in range(NZ):
            for i in range(NX):
                tile = _tile(k, i)
                open_[k, i] = self.bus.distance(tile) < STREET or (built[k, i] and town.intersection(tile).area > tile.area / 2)
        open_ = ndimage.binary_closing(np.pad(open_, 4), iterations=2, structure=SQUARE)[4:-4, 4:-4]
        open_ = ndimage.binary_fill_holes(open_)
        parts, _ = ndimage.label(open_)
        self.open = parts == np.argmax(np.bincount(parts.ravel())[1:]) + 1
        self.seen = ndimage.binary_dilation(self.open, iterations=VIEW, structure=SQUARE)
        outline = shapely.union_all([_tile(k, i) for k, i in zip(*np.where(self.open))] + [AREA])
        # Rounded corners, and a border that stays inside the tiles.
        smooth = outline.buffer(-60).buffer(60).buffer(60).buffer(-64).simplify(12)
        self.area = shapely.Polygon(max(getattr(smooth, 'geoms', [smooth]), key=lambda g: g.area).exterior)
        self.view = shapely.union_all([_tile(k, i) for k, i in zip(*np.where(self.seen))])
        shapely.prepare(self.view)
        self.chunks = sorted({(int(i + X0) // SIDE, int(k + Z0) // SIDE) for k, i in zip(*np.where(self.seen))})

    def sees(self, x, z):
        k, i = math.floor(z / TILE) - Z0, math.floor(x / TILE) - X0
        return 0 <= k < NZ and 0 <= i < NX and bool(self.seen[k, i])
