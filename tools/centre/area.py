"""Project axes and the area of the game: metres, origin on the square, +x east, +z south."""
import math

import numpy as np
from pyproj import Transformer
from shapely.geometry import Polygon

LAT0, LON0 = 58.3801, 26.7225
M_PER_LAT = 111412
M_PER_LON = 111320 * math.cos(math.radians(LAT0))
TO_LATLON = Transformer.from_crs(3301, 4326, always_xy=True)
TO_LEST = Transformer.from_crs(4326, 3301, always_xy=True)

CORNERS = [
    (58.3868, 26.7208), (58.3869, 26.7238), (58.3849, 26.7272), (58.3818, 26.7302), (58.3797, 26.7332),
    (58.3772, 26.7332), (58.3764, 26.7290), (58.3759, 26.7240), (58.3759, 26.7130), (58.3775, 26.7098),
    (58.3792, 26.7085), (58.3833, 26.7088), (58.3840, 26.7100), (58.3845, 26.7165),
]
MARGIN = 100
STEP = 2


def local(lat, lon):
    return (lon - LON0) * M_PER_LON, -(lat - LAT0) * M_PER_LAT


def from_lest(east, north):
    lon, lat = TO_LATLON.transform(east, north)
    return local(np.asarray(lat), np.asarray(lon))


def to_lest(x, z):
    return TO_LEST.transform(LON0 + np.asarray(x) / M_PER_LON, LAT0 - np.asarray(z) / M_PER_LAT)


AREA = Polygon([local(*c) for c in CORNERS])
X0, Z0 = (STEP * math.floor((v - MARGIN) / STEP) for v in AREA.bounds[:2])
NX, NZ = (math.ceil((v + MARGIN - o) / STEP) + 1 for v, o in zip(AREA.bounds[2:], (X0, Z0)))
RECT = (X0, Z0, X0 + (NX - 1) * STEP, Z0 + (NZ - 1) * STEP)
