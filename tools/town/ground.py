"""Ground heights of the town in chunks: nodes every 4 m, one row more than the chunk on every side."""
import glob

import numpy as np
import rasterio
import shapely
from rasterio.merge import merge
from scipy import ndimage

from area import to_lest
from extent import CHUNK

ZERO = 39.1
RIVER = 31.4 - ZERO
STEP = 4
SIDE = CHUNK // STEP + 3
COARSE = 64


class Raster:
    """One lidar model. Reads only the part that is needed."""

    def __init__(self, pattern):
        self.files = [rasterio.open(f) for f in sorted(glob.glob(pattern))]

    def window(self, x0, z0, x1, z1):
        """Returns at(x, z) for points in the box. Points without data are NaN."""
        east, north = to_lest([x0, x1, x0, x1], [z0, z0, z1, z1])
        bounds = [np.floor(min(east)) - 3, np.floor(min(north)) - 3, np.ceil(max(east)) + 3, np.ceil(max(north)) + 3]
        near = [f for f in self.files if f.bounds.left < bounds[2] and f.bounds.right > bounds[0] and f.bounds.bottom < bounds[3] and f.bounds.top > bounds[1]]
        if not near:
            return lambda x, z: np.full(np.shape(x), np.nan)
        data, transform = merge(near, bounds=bounds, nodata=-9999)
        d = np.where(data[0] < -100, np.nan, data[0]) - ZERO

        def at(x, z):
            column, row = ~transform * to_lest(x, z)
            column, row = np.asarray(column) - 0.5, np.asarray(row) - 0.5
            c, r = np.clip(np.floor(column).astype(int), 0, d.shape[1] - 2), np.clip(np.floor(row).astype(int), 0, d.shape[0] - 2)
            s, t = column - c, row - r
            return (d[r, c] * (1 - s) + d[r, c + 1] * s) * (1 - t) + (d[r + 1, c] * (1 - s) + d[r + 1, c + 1] * s) * t
        return at


def filled(height):
    """Places without data take the height of the nearest place that has it."""
    holes = np.isnan(height)
    if holes.all():
        return np.zeros_like(height)
    if holes.any():
        height = height[tuple(ndimage.distance_transform_edt(holes, return_distances=False, return_indices=True))]
    return height


def nodes(cx, cz):
    along = STEP * np.arange(-1, SIDE - 1)
    return np.meshgrid(cx * CHUNK + along, cz * CHUNK + along)


def chunk_heights(raster, cx, cz, river, ponds):
    """`ponds` are (polygon, level). The bed of the river crosses the water level on the shoreline, as in the centre."""
    xs, zs = nodes(cx, cz)
    at = raster.window(xs[0, 0] - 3, zs[0, 0] - 3, xs[-1, -1] + 3, zs[-1, -1] + 3)
    with np.errstate(all='ignore'):
        height = filled(np.nanmean([at(xs + a, zs + b) for a, b in ((0, 0), (1.2, 1.2), (1.2, -1.2), (-1.2, 1.2), (-1.2, -1.2))], axis=0))
    points = shapely.points(xs, zs)
    part = river.intersection(shapely.box(xs[0, 0] - 60, zs[0, 0] - 60, xs[-1, -1] + 60, zs[-1, -1] + 60))
    height = np.maximum(height, RIVER + 0.15)
    if not part.is_empty:
        shapely.prepare(part)
        shore = river.boundary.intersection(shapely.box(xs[0, 0] - 60, zs[0, 0] - 60, xs[-1, -1] + 60, zs[-1, -1] + 60))
        distance, wet = shapely.distance(points, shore), shapely.contains(part, points)
        bank = np.clip(height, RIVER + np.minimum(0.25 * distance, 0.4), RIVER + 1.2 * distance)
        height = np.where(wet, RIVER - np.minimum(1.2 * distance, 1.5), np.where(distance < 25, bank, height))
    for polygon, level in ponds:
        height[shapely.contains(polygon, points)] = level
    return height


# Printable characters except the quote and the backslash, so that JSON needs no escapes.
ALPHABET = [chr(c) for c in range(35, 127) if c != 92]
LONG = ALPHABET[-1]
BASE = len(ALPHABET) - 1
UNIT = 0.02


def packed(height):
    """Text with about one character for each node: the difference from the plane through three known neighbours, in 2 cm."""
    v = np.round(height / UNIT).astype(int)
    p = np.pad(v, ((1, 0), (1, 0)))
    rest = (v - p[1:, :-1] - p[:-1, 1:] + p[:-1, :-1]).ravel()
    zigzag = np.where(rest < 0, -2 * rest - 1, 2 * rest)
    return ''.join(ALPHABET[n] if n < BASE else LONG + ALPHABET[n // BASE // BASE] + ALPHABET[n // BASE % BASE] + ALPHABET[n % BASE] for n in zigzag)
