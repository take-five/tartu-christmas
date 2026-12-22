"""Packs wall surfaces from Poly Haven (CC0) into two strips for a texture array.

Usage: python -I build-walls.py <folder with one folder per surface> <public/tex>
Each folder has Diffuse, nor_gl, Rough and AO as .jpg. Needs Pillow and numpy.

walls_c: colour relative to the mean colour of the surface, so that a house can
have any colour. 1.0 is stored as half of the range.
walls_d: normal x, normal y and roughness.
The order must be the same as LAYERS in src/city/wallSurfaces.js.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 1024
BLUR = 90
# Name, how much of the own colour stays, whether large spots are removed, and the contrast.
# Spots would show that the picture repeats.
LAYERS = [
    ('painted_plaster_wall', 0.3, True, 1),
    ('white_stucco_02', 0.3, True, 0.55),
    ('white_rough_plaster', 0.8, True, 0.75),
    ('painted_brick', 0.0, True, 0.8),
    ('red_brick_03', 0.9, False, 0.8),
    ('green_rough_planks', 0.25, True, 0.8),
    ('distressed_painted_planks', 0.8, True, 0.9),
    ('granite_wall', 0.25, True, 0.8),
    ('large_sandstone_blocks_01', 0.3, True, 0.7),
]


def load(folder, kind, mode='RGB'):
    return np.asarray(Image.open(folder / f'{kind}.jpg').convert(mode).resize((SIZE, SIZE), Image.LANCZOS), np.float32) / 255


def blurred(grey):
    """A blur that continues over the edges of the picture."""
    f = np.fft.fftfreq(SIZE)
    window = np.exp(-2 * (np.pi * BLUR) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))
    return np.fft.ifft2(np.fft.fft2(grey) * window).real.astype(np.float32)


def layer(folder, own, flat, contrast):
    colour = load(folder, 'Diffuse') ** 2.2
    grey = colour @ np.array([0.3, 0.59, 0.11], np.float32)
    ratio = colour / colour.mean((0, 1))
    ratio = (grey / grey.mean())[..., None] * (1 - own) + ratio * own
    if flat:
        ratio /= (blurred(grey) / grey.mean())[..., None] ** 0.8
    ratio **= contrast
    ratio *= 0.35 + 0.65 * load(folder, 'AO', 'L')[..., None]
    ratio /= ratio.mean()
    c = np.clip(ratio / 2, 0, 1) ** (1 / 2.2)
    normal = load(folder, 'nor_gl')
    d = np.dstack([normal[..., :2], load(folder, 'Rough', 'L')])
    return c, d


source, target = map(Path, sys.argv[1:3])
strips = zip(*(layer(source / name, *options) for name, *options in LAYERS))
for name, parts, quality in zip('cd', strips, (48, 46)):
    strip = Image.fromarray((np.vstack(parts) * 255 + 0.5).astype(np.uint8))
    strip.save(target / f'walls_{name}.avif', quality=quality, subsampling='4:4:4' if name == 'd' else '4:2:0', speed=3)
