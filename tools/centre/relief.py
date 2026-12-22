"""Ground heights on the game grid. Height 0 is the ground at the fountain."""
import glob
import math

import numpy as np
import rasterio
import shapely
from rasterio.merge import merge

from area import NX, NZ, RECT, STEP, X0, Z0, to_lest

ZERO = 39.1
RIVER = 31.4 - ZERO

# The square in the frame of src/square/layout.js. Keep in step with ORIGIN and ANGLE there.
ORIGIN, ANGLE = (0, -3), -0.3363
# The lidar model has terraces and noise of some centimetres on the square. A wider mean there
# keeps the slope and removes the bumps. The normal mean returns over FADE metres.
SQUARE_U, SQUARE_V, FADE = (-33, 124), 16, 8
WIDE = 4
# The lidar model also has the steps of the town hall, the fountain and the cellar stairs of Raekoja plats 1.
# They are not ground, so their places are filled in from around them: (u, v, half length, half width).
BUILT = [(-37, 0, 7, 7), (-15, 0, 7, 7), (-34, 28, 4, 5)]

XS, ZS = np.meshgrid(X0 + STEP * np.arange(NX), Z0 + STEP * np.arange(NZ))
NODES = shapely.points(XS, ZS)


class Raster:
    def __init__(self, pattern):
        east, north = to_lest([RECT[0], RECT[2], RECT[0], RECT[2]], [RECT[1], RECT[1], RECT[3], RECT[3]])
        bounds = (math.floor(min(east)) - 5, math.floor(min(north)) - 5, math.ceil(max(east)) + 5, math.ceil(max(north)) + 5)
        data, self.transform = merge([rasterio.open(f) for f in sorted(glob.glob(pattern))], bounds=bounds)
        self.data = np.where(data[0] < -100, np.nan, data[0]) - ZERO

    def at(self, x, z):
        """Bilinear height between the cell centres."""
        column, row = ~self.transform * to_lest(x, z)
        column, row = np.asarray(column) - 0.5, np.asarray(row) - 0.5
        c, r = np.floor(column).astype(int), np.floor(row).astype(int)
        s, t = column - c, row - r
        d = self.data
        return (d[r, c] * (1 - s) + d[r, c + 1] * s) * (1 - t) + (d[r + 1, c] * (1 - s) + d[r + 1, c + 1] * s) * t


def square_frame(x, z):
    dx, dz, c, s = x - ORIGIN[0], z - ORIGIN[1], math.cos(ANGLE), math.sin(ANGLE)
    return dx * c + dz * s, -dx * s + dz * c


def smoothed(raster):
    """The mean around each node: close to it in the streets, and wide on the square."""
    def mean(points):
        return np.mean([raster.at(XS + a, ZS + b) for a, b in points], axis=0)
    height = mean([(0, 0), (0.7, 0.7), (0.7, -0.7), (-0.7, 0.7), (-0.7, -0.7)])
    u, v = square_frame(XS, ZS)
    filled = height.copy()
    for cu, cv, half_u, half_v in BUILT:
        inner = (np.abs(u - cu) < half_u) & (np.abs(v - cv) < half_v)
        for _ in range(400):
            filled[inner] = ((np.roll(filled, 1, 0) + np.roll(filled, -1, 0) + np.roll(filled, 1, 1) + np.roll(filled, -1, 1)) / 4)[inner]
    n = WIDE // STEP
    shifts = [(i, k) for i in range(-n, n + 1) for k in range(-n, n + 1) if math.hypot(i, k) <= n]
    wide = np.mean([np.roll(filled, s, (0, 1)) for s in shifts], axis=0)
    away = np.hypot(np.maximum(np.maximum(SQUARE_U[0] - u, u - SQUARE_U[1]), 0), np.maximum(np.abs(v) - SQUARE_V, 0))
    share = np.clip(away / FADE, 0, 1)
    return wide * (1 - share) + filled * share


class Ground:
    def __init__(self, raster, river, ponds):
        self.real = raster
        height = smoothed(raster)

        # The surface model is unreliable at the shore and under bridges, so the map
        # decides where the water is. The bed crosses the water level exactly on the shoreline.
        distance = shapely.distance(NODES, river.boundary)
        wet = shapely.contains(river, NODES)
        bank = np.clip(height, RIVER + np.minimum(0.25 * distance, 0.4), RIVER + 1.2 * distance)
        height = np.where(wet, RIVER - np.minimum(1.2 * distance, 1.5), np.where(distance < 25, bank, height))
        self.levels = []
        for pond in ponds:
            cells = shapely.contains(pond, NODES)
            level = float(np.median(height[cells])) if cells.any() else float(self._sample(height, *pond.centroid.coords[0]))
            height[cells] = level
            self.levels.append(level)
        self.height = height

    @staticmethod
    def _sample(grid, x, z):
        column, row = (np.asarray(x) - X0) / STEP, (np.asarray(z) - Z0) / STEP
        c, r = np.clip(np.floor(column).astype(int), 0, NX - 2), np.clip(np.floor(row).astype(int), 0, NZ - 2)
        s, t = column - c, row - r
        return (grid[r, c] * (1 - s) + grid[r, c + 1] * s) * (1 - t) + (grid[r + 1, c] * (1 - s) + grid[r + 1, c + 1] * s) * t

    def at(self, x, z):
        return np.maximum(RIVER, self._sample(self.height, x, z))

    def shift(self, x, z):
        """How far the game ground is from the real ground."""
        return self.at(x, z) - self.real.at(x, z)

    def sink_under(self, ring, height_at):
        """Lowers the ground below a flight of stairs so that it does not cover the steps."""
        cells = shapely.contains(ring.buffer(1.4), NODES)
        self.height[cells] = np.minimum(self.height[cells], height_at(XS[cells], ZS[cells]) - 0.05)

    def packed(self):
        """Five Int32: x and z of the first node, step, nodes along x, nodes along z. Then Int16 centimetres, row by row."""
        head = np.array([X0, Z0, STEP, NX, NZ], '<i4')
        return head.tobytes() + np.round(self.height * 100).astype('<i2').tobytes()
