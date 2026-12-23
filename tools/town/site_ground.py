"""Ground beside new houses, without the heaps of earth that lay there on the day of the laser scan."""
import numpy as np
from scipy import ndimage

# Rectangles (x0, z0, x1, z1) with sides on level ground. The aerial photo of 2025 shows lawns and car parks in place of the heaps.
HEAPS = [
    (1421, 1328, 1462, 1434),  # Rebase 25 and the house south of it, 3 m
    (-387, -2430, -346, -2394),  # Kummeli 4a, 1.5 m
    (-383, -2394, -346, -2357),  # Kummeli 4, 1.5 m
]


def level(height):
    """A surface through the four sides of a grid, after Coons."""
    t, s = (np.linspace(0, 1, n) for n in height.shape)
    t = t[:, None]
    across = height[:, :1] * (1 - s) + height[:, -1:] * s
    along = height[:1] * (1 - t) + height[-1:] * t
    corners = (height[0, 0] * (1 - s) + height[0, -1] * s) * (1 - t) + (height[-1, 0] * (1 - s) + height[-1, -1] * s) * t
    return across + along - corners


class SiteGround:
    """A raster of ground.py without the heaps."""

    def __init__(self, raster, heaps=HEAPS):
        self.raster = raster
        self.changes = []
        for x0, z0, x1, z1 in heaps:
            height = raster.window(x0 - 2, z0 - 2, x1 + 2, z1 + 2)(*np.meshgrid(np.arange(x0, x1 + 1), np.arange(z0, z1 + 1)))
            self.changes.append((x0, z0, x1, z1, level(height) - height))

    def window(self, x0, z0, x1, z1):
        raw = self.raster.window(x0, z0, x1, z1)
        near = [c for c in self.changes if c[0] < x1 and c[2] > x0 and c[1] < z1 and c[3] > z0]

        def at(x, z):
            height = raw(x, z)
            for left, top, _, _, change in near:
                height = height + ndimage.map_coordinates(change, [np.asarray(z) - top, np.asarray(x) - left], order=1)
            return height
        return at
