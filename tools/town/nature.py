"""Trees and water of the town."""
import glob
import math
import sqlite3
import struct
import zlib

import numpy as np
import shapely
from shapely.strtree import STRtree

from area import AREA, from_lest, to_lest
from extent import TILE

EMAJOGI = 111998
LOWEST = 3.5
# A wood of real density has too many triangles for the graphics card.
MOST = 105
SPACING = 5
SMALLEST_POND = 60


def ponds(features, ground, view):
    """(polygon, level, name) of every lake and pond, and of small rivers."""
    out = []
    for f in features:
        if f.tags.get('natural') != 'water' or f.id == EMAJOGI or f.type == 'node' or f.polygon is None:
            continue
        shape = f.polygon.intersection(view)
        for p in getattr(shape, 'geoms', [shape]):
            if p.geom_type != 'Polygon' or p.area < SMALLEST_POND or p.intersects(AREA):
                continue
            x0, z0, x1, z1 = p.bounds
            step = max(1, math.sqrt(p.area) / 40)
            xs, zs = np.meshgrid(np.arange(x0, x1, step), np.arange(z0, z1, step))
            wet = shapely.contains_xy(p, xs, zs)
            spots = (xs[wet], zs[wet]) if wet.any() else np.array(p.representative_point().coords[0]).reshape(2, 1)
            level = np.nanmedian(ground.window(x0 - 2, z0 - 2, x1 + 2, z1 + 2)(*spots))
            if not np.isnan(level):
                out.append((p, float(level), f.tags.get('name')))
    return out


def trees(folder, extent, blocked, streets):
    """Laser scan trees outside the centre as rows of x, z, height, crown, conifer. Woods are thinned."""
    corners = extent.view.bounds
    east, north = to_lest([corners[0], corners[2], corners[0], corners[2]], [corners[1], corners[1], corners[3], corners[3]])
    rows = []
    for path in glob.glob(folder + '/*.gpkg'):
        with sqlite3.connect(f'file:{path}?mode=ro', uri=True) as db:
            rows += db.execute('select t.Shape, t.korgus, t.puukroon, t.puutyyp from yksikpuud_keskpunkt t join rtree_yksikpuud_keskpunkt_Shape r on r.id = t.OBJECTID '
                               'where r.minx > ? and r.maxx < ? and r.miny > ? and r.maxy < ? and t.korgus > ?', (min(east), max(east), min(north), max(north), LOWEST)).fetchall()
    # A GeoPackage point ends with two little-endian doubles.
    x, z = from_lest(*zip(*(struct.unpack('<dd', r[0][-16:]) for r in rows)))
    size = np.array([(r[1], r[2], r[3] == 'Okaspuu') for r in rows], float)
    points = shapely.points(x, z)
    free = shapely.contains(extent.view, points) & ~shapely.contains(AREA, points)
    inside, _ = STRtree(blocked).query(points[free], 'within')
    index = np.delete(np.where(free)[0], np.unique(inside))
    near = np.zeros(len(points), bool)
    hit, _ = STRtree(streets).query(points[index], 'dwithin', 14)
    near[index[np.unique(hit)]] = True
    tiles = {}
    # Trees by a street are seen most, so they come first when a tile is full.
    for i in sorted(index, key=lambda i: (not near[i], zlib.crc32(f'{x[i]:.1f},{z[i]:.1f}'.encode()))):
        tile = tiles.setdefault((math.floor(x[i] / TILE), math.floor(z[i] / TILE)), {})
        cell = (x[i] // SPACING, z[i] // SPACING)
        if len(tile) < MOST and cell not in tile:
            tile[cell] = i
    return [(x[i], z[i], *size[i]) for tile in tiles.values() for i in tile.values()], len(index)
