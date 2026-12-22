"""Finds the camera of an aerial photo from the roof edges of the LoD2 houses.

1. `search` tries all headings and usual angles and distances at 1/6 of the size. It uses the place of the photo list.
2. `settle` tries small changes of all numbers of the camera at once at 1/3 of the size.
3. `refine` moves each projected roof edge along its normal to the strongest line in the picture, and fits the camera to that.
Edges of every fifth house are left out of the fit, and `check` measures the error on them.
"""
import math

import numpy as np
from scipy import ndimage, optimize

from camera import axes, looking_at, project

BINS = 6
HELD_OUT = 5


def oriented(grey, sigma):
    """Strength of lines per direction, evened out between bright and dark places."""
    gx, gy = ndimage.gaussian_filter(grey, sigma, order=(0, 1)), ndimage.gaussian_filter(grey, sigma, order=(1, 0))
    size = np.hypot(gx, gy)
    even = size + ndimage.gaussian_filter(size, 12 * sigma) + 1e-3
    return gx / even, gy / even


def seen_edges(scene, camera, size):
    """The roof edges in the picture that nothing covers: both ends in 3D and in pixels, and the house."""
    ends = scene.edges
    pixels, depth = project(camera, ends, np.array(size) / 2)
    inside = ((depth > 50) & (depth < 2500)).all(1) & ((pixels > 0) & (pixels < size)).all((1, 2))
    index = np.flatnonzero(inside)
    middle = ends[index].mean(1) + [0, 0.3, 0]
    index = index[scene.visible(middle, camera[:3], start=2.5, reach=60, step=1)]
    return ends[index], pixels[index], scene.house[index]


def search(grey, place, scene, focal, bend=0, step=6, headings=range(0, 360, 2), pitches=range(-64, -24, 4),
           distances=(1000, 1130, 1270, 1430, 1620, 1820)):
    """Possible starts, best first, as (score, camera). A correlation finds the shift in the picture."""
    small = ndimage.zoom(ndimage.gaussian_filter(grey, step / 2), 1 / step, order=1)
    height, width = small.shape
    size = np.array([width, height])
    spectrum = np.fft.rfft2(_layers(small))

    target = np.array([place[0], np.nan_to_num(scene.height(np.array(place[0]), np.array(place[1]))), place[1]])
    ends = scene.edges[np.linalg.norm(scene.edges[:, 0] - scene.edges[:, 1], axis=1) > 5]
    ends = ends[np.hypot(*(ends.mean(1)[:, [0, 2]] - np.array(place)).T) < 600]
    reach = round(260 / step)
    found = []
    for distance in distances:
        for pitch in pitches:
            for heading in headings:
                camera = looking_at(target, distance, math.radians(heading), math.radians(pitch), focal / step, bend)
                drawn = _draw(ends, camera, size)
                match = np.fft.irfft2((spectrum * np.fft.rfft2(drawn).conj()).sum(0), (height, width)) / math.sqrt(drawn.sum() + 1)
                match = np.roll(match, (reach, reach), (0, 1))[:2 * reach + 1, :2 * reach + 1]
                y, x = np.unravel_index(match.argmax(), match.shape)
                # A small shift in the picture is a small turn of the camera.
                camera[3] -= math.atan((x - reach) * step / focal) / math.cos(camera[4])
                camera[4] += math.atan((y - reach) * step / focal)
                camera[6] = focal
                found.append((float(match[y, x]), camera))
    return sorted(found, key=lambda f: -f[0])


def _layers(grey):
    """The strength of lines in the picture, one layer per direction, with a mean of 0."""
    gx, gy = oriented(grey, 1)
    angle, strength = np.arctan2(gy, gx) % math.pi, np.hypot(gx, gy)
    layers = np.array([strength * np.maximum(0, np.cos(2 * (angle - b * math.pi / BINS))) ** 2 for b in range(BINS)])
    return layers - layers.mean((1, 2), keepdims=True)


def _layer(along):
    normal = (np.arctan2(along[:, 1], along[:, 0]) + math.pi / 2) % math.pi
    return np.round(normal / (math.pi / BINS)).astype(int) % BINS


def settle(grey, camera, scene, step=3, blurs=(4, 1.5), focals=(3000, 4600)):
    """A closer start, as (score, camera). It turns and moves the camera around the place in the middle of the picture."""
    small = ndimage.zoom(ndimage.gaussian_filter(grey, step / 2), 1 / step, order=1)
    layers = _layers(small)
    size = np.array([grey.shape[1], grey.shape[0]])
    forward = axes(*camera[3:6])[2]
    distance = camera[1] / -forward[1]
    around = camera[:3] + forward * distance
    middle = np.array([around[0], around[2], distance, *camera[3:8]])
    width = np.array([45, 45, 0.25 * distance, 0.07, 0.09, 0.07, 0, 0.1])

    def build(v):
        return np.array([*(np.array([v[0], 0, v[1]]) - axes(*v[3:6])[2] * v[2]), *v[3:8]])

    for blur in blurs:
        maps = np.array([ndimage.gaussian_filter(layer, blur) for layer in layers])
        ends, pixels, house = seen_edges(scene, build(middle), size)
        ends = ends[(np.hypot(*(pixels[:, 1] - pixels[:, 0]).T) > 25) & (house % HELD_OUT != 0)]
        inner = ends[:, None, 0] + (ends[:, 1] - ends[:, 0])[:, None] * np.linspace(0.1, 0.9, 5)[:, None]

        def cost(v):
            p, _ = project(build(v), inner, size / 2)
            layer = _layer(p[:, -1] - p[:, 0])
            p = np.floor(p / step).astype(int)
            ok = ((p >= 0) & (p < [small.shape[1], small.shape[0]])).all(2)
            p = np.where(ok[..., None], p, 0)
            return -(maps[layer[:, None], p[..., 1], p[..., 0]] * ok).sum()

        bounds = [(m - w, m + w) for m, w in zip(middle, width)]
        bounds[6] = focals
        fit = optimize.differential_evolution(cost, bounds, popsize=20, maxiter=250, tol=1e-6, seed=1, x0=middle)
        middle, width = fit.x, width / 5
    return -fit.fun / len(ends), build(middle)


def _draw(ends, camera, size):
    """One small picture per line direction, with the roof edges as ones."""
    pixels, depth = project(camera, ends, size / 2)
    ok = (depth > 50).all(1) & ((pixels > 0) & (pixels < size)).all((1, 2))
    a, along = pixels[ok, 0], pixels[ok, 1] - pixels[ok, 0]
    layer = _layer(along)
    count = np.maximum(1, np.ceil(np.hypot(*along.T)).astype(int))
    which = np.repeat(np.arange(len(a)), count)
    t = (np.arange(count.sum()) - np.repeat(np.cumsum(count) - count, count) + 0.5) / count[which]
    p = (a[which] + along[which] * t[:, None]).astype(int)
    drawn = np.zeros((BINS, size[1], size[0]))
    drawn[layer[which], p[:, 1], p[:, 0]] = 1
    return drawn


def offsets(gx, gy, pixels, reach):
    """How far along its normal each edge is from the strongest line, and whether that line is clear.

    The strength is a mean over the whole edge, because a single bright dot should not win.
    """
    a, along = pixels[:, 0], pixels[:, 1] - pixels[:, 0]
    normal = np.stack([-along[:, 1], along[:, 0]], 1) / np.hypot(*along.T)[:, None]
    line = a[:, None] + along[:, None] * np.linspace(0.08, 0.92, 24)[None, :, None]
    move = np.arange(-reach, reach + 0.5, 0.5)
    p = line[:, None] + normal[:, None, None] * move[None, :, None, None]

    def sample(g):
        return ndimage.map_coordinates(g, [p[..., 1] - 0.5, p[..., 0] - 0.5], order=1, mode='nearest')
    strength = np.abs((sample(gx) * normal[:, 0, None, None] + sample(gy) * normal[:, 1, None, None]).mean(2))
    best = strength.argmax(1)
    peak = strength.max(1)
    clear = (best > 0) & (best < len(move) - 1) & (peak > 0.18) & (peak > 2.2 * np.median(strength, 1))
    return move[best], normal, clear


def refine(grey, camera, scene, reaches=(12, 8, 5, 5, 4)):
    size = (grey.shape[1], grey.shape[0])
    scale = np.array([1, 1, 1, 1e-3, 1e-3, 1e-3, 3, 0.01])
    for reach in reaches:
        gx, gy = oriented(grey, max(1, reach / 8))
        ends, pixels, house = seen_edges(scene, camera, size)
        keep = (np.hypot(*(pixels[:, 1] - pixels[:, 0]).T) > max(12, reach)) & (house % HELD_OUT != 0)
        ends, pixels = ends[keep], pixels[keep]
        move, normal, clear = offsets(gx, gy, pixels, reach)
        if clear.sum() < 20:
            break
        ends, normal, aim = ends[clear], normal[clear], (pixels + (move[:, None] * normal)[:, None])[clear]
        start = camera

        def error(change):
            now, _ = project(start + change * scale, ends, np.array(size) / 2)
            return ((now - aim) * normal[:, None]).sum(2).ravel()

        camera = start + optimize.least_squares(error, np.zeros(8), loss='cauchy', f_scale=max(1, reach / 6)).x * scale
    return camera


def check(grey, camera, scene, reach=12, held_out=True):
    """Distances in pixels between projected edges and picture lines, on houses that the fit did not use."""
    gx, gy = oriented(grey, 1)
    _, pixels, house = seen_edges(scene, camera, (grey.shape[1], grey.shape[0]))
    keep = (np.hypot(*(pixels[:, 1] - pixels[:, 0]).T) > 20) & ((house % HELD_OUT == 0) == held_out)
    if not keep.any():
        return dict(edges=0, clear=0, median=99., rms=99., within3=0.)
    move, _, clear = offsets(gx, gy, pixels[keep], reach)
    size = np.abs(move[clear]) if clear.any() else np.array([99.])
    return dict(edges=int(keep.sum()), clear=int(clear.sum()), median=float(np.median(size)),
                rms=float(np.sqrt(np.mean(size ** 2))), within3=float(np.mean(size <= 3)))
