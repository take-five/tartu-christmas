"""What the survey knows: the LoD2 houses and the surface heights with trees."""
import glob
import json
import sys
from pathlib import Path
from xml.etree import ElementTree as ET

import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.merge import merge
from scipy.ndimage import binary_dilation

sys.path.insert(0, str(Path(__file__).parents[1] / 'centre'))

from area import from_lest, to_lest

ZERO = 39.1
REACH = 1500
# The side of a file in public/town, in metres.
CHUNK = 768
BLDG = '{http://www.opengis.net/citygml/building/2.0}'
GML = '{http://www.opengis.net/gml}'


def _houses(path):
    """The faces of each house as rings of x, y, z."""
    for _, element in ET.iterparse(path):
        if element.tag != BLDG + 'Building':
            continue
        rings = [np.array(n.text.split(), float).reshape(-1, 3) for p in element.iter(GML + 'Polygon') for n in [next(p.iter(GML + 'posList'))]]
        element.clear()
        if not rings:
            continue
        sizes = np.cumsum([len(r) for r in rings])[:-1]
        north, east, up = np.concatenate(rings).T
        x, z = from_lest(east, north)
        if np.hypot(x, z).min() < REACH:
            yield np.split(np.stack([x, up - ZERO, z], 1), sizes)


def _edges(faces):
    """Edges of the roof: every edge of a face that is not upright and not the floor."""
    base = min(f[:, 1].min() for f in faces)
    seen = {}
    for f in faces:
        q = f - f[0]
        normal = np.cross(q, np.roll(q, -1, 0)).sum(0)
        size = np.linalg.norm(normal)
        if size < 0.04 or abs(normal[1]) / size < 0.05 or f[:, 1].max() - base < 0.05:
            continue
        for a, b in zip(f, np.roll(f, -1, 0)):
            key = tuple(sorted((tuple(np.round(a, 1)), tuple(np.round(b, 1)))))
            seen.setdefault(key, (a, b))
    return [e for e in seen.values() if np.linalg.norm(e[0] - e[1]) > 0.3]


class Scene:
    def __init__(self, data, cache):
        cache = Path(cache)
        if not cache.exists():
            self._build(data, cache)
        with np.load(cache) as c:
            self.edges, self.house, self.surface, self.origin, built = c['edges'], c['house'], c['surface'], c['origin'], c['built']
        self.houses = np.where(built, self.surface, -99)
        # The surface model has cells of 1 m, so a roof also fills the cells beside its walls. They are no trees.
        self.around = np.where(binary_dilation(built, iterations=2) & ~built, -99, self.surface)

    @staticmethod
    def _build(data, cache):
        edges, house, plans = [], [], []
        for path in sorted(glob.glob(f'{data}/lod2/citygml/*.gml')):
            for i, faces in enumerate(_houses(path)):
                found = _edges(faces)
                edges += found
                house += [i] * len(found)
                plans += [f[:, [0, 2]] for f in faces if np.ptp(f[:, 0]) > 0.3 and np.ptp(f[:, 2]) > 0.3]
        raster, transform = merge([rasterio.open(f) for f in sorted(glob.glob(f'{data}/dsm/*.tif'))])
        surface = np.where(raster[0] < -100, np.nan, raster[0]) - ZERO
        flat = [np.stack(to_lest(*p.T), 1) for p in plans]
        shapes = [dict(type='Polygon', coordinates=[[*p.tolist(), p[0].tolist()]]) for p in flat]
        built = rasterize(shapes, surface.shape, transform=transform, dtype='uint8')
        cache.parent.mkdir(parents=True, exist_ok=True)
        np.savez(cache, edges=np.array(edges), house=np.array(house), surface=surface.astype('f4'), built=built.astype(bool), origin=[transform.c, transform.f])

    def height(self, x, z):
        """Height of the highest thing at a place, trees too. NaN outside the data."""
        east, north = to_lest(x, z)
        return self._at(self.surface, east, north)

    def _at(self, grid, east, north):
        column, row = np.floor(east - self.origin[0]).astype(int), np.floor(self.origin[1] - north).astype(int)
        rows, columns = self.surface.shape
        inside = (column >= 0) & (row >= 0) & (column < columns) & (row < rows)
        return np.where(inside, grid[np.clip(row, 0, rows - 1), np.clip(column, 0, columns - 1)], np.nan)

    def visible(self, points, eye, start=1.5, reach=90, step=0.7, slack=0.5, trees=True):
        """True where no house, and no tree, is between the points and the eye."""
        points = np.asarray(points, float)
        way = np.asarray(eye) - points
        way = way / np.hypot(way[..., 0], way[..., 2])[..., None]
        clear = np.ones(points.shape[:-1], bool)
        east, north = to_lest(points[..., 0], points[..., 2])
        # Over 100 m the axes of the project and of the survey differ by a turn only.
        e1, n1 = to_lest(points[..., 0] + way[..., 0], points[..., 2] + way[..., 2])
        for d in np.arange(start, reach, step):
            surface = self._at(self.around if trees else self.houses, east + (e1 - east) * d, north + (n1 - north) * d)
            clear &= ~(surface > points[..., 1] + way[..., 1] * d + slack)
        return clear


def city(project):
    return json.loads((Path(project) / 'public/city.json').read_text())['buildings']


def town_houses(project):
    """The houses outside the centre, by their number in the survey. They have a base but no address."""
    found = []
    for path in sorted((Path(project) / 'public/town').glob('*_*.json')):
        corner = np.array([int(v) for v in path.stem.split('_')]) * CHUNK
        for number, _, base, _, ring, *_ in json.loads(path.read_text()).get('houses', []):
            found.append(dict(id=number, outside=True, base=base / 100, ring=(corner + np.reshape(ring, (-1, 2)) / 10).tolist()))
    return found


def ground(project):
    """The height of the game ground at a place, from public/heights.bin."""
    raw = (Path(project) / 'public/heights.bin').read_bytes()
    x0, z0, step, columns, rows = np.frombuffer(raw, '<i4', 5)
    heights = np.frombuffer(raw, '<i2', columns * rows, 20).reshape(rows, columns) / 100
    return lambda x, z: heights[int(np.clip(round((z - z0) / step), 0, rows - 1)), int(np.clip(round((x - x0) / step), 0, columns - 1))]
