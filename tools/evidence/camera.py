"""A pinhole camera in the metres of the project: +x east, +y up, +z south.

The eight numbers of a camera are x, y, z, heading, pitch, roll, focal length in pixels and bend of the lens.
Heading 0 looks north and grows clockwise. Pitch is negative when the camera looks down.
The JSON form has no bend, because `straighten` removes it from the picture first.
"""
import math

import numpy as np
from scipy import ndimage


def axes(heading, pitch, roll):
    """Unit vectors to the right, down and forward in the picture."""
    ch, sh, cp, sp = math.cos(heading), math.sin(heading), math.cos(pitch), math.sin(pitch)
    forward = np.array([sh * cp, sp, -ch * cp])
    right = np.array([ch, 0, sh])
    down = np.cross(forward, right)
    cr, sr = math.cos(roll), math.sin(roll)
    return np.array([right * cr + down * sr, down * cr - right * sr, forward])


def project(camera, points, centre):
    """Pixels and depth in metres. A point behind the camera has a depth below 0."""
    p = (np.asarray(points, float) - camera[:3]) @ axes(*camera[3:6]).T
    with np.errstate(divide='ignore', invalid='ignore'):
        ray = p[..., :2] / p[..., 2:]
        pixels = camera[6] * _bend(ray, camera[7]) + centre
    return pixels, p[..., 2]


def _bend(ray, bend):
    # Far outside the picture the formula has no meaning, so the radius is limited.
    return ray * (1 + bend * np.minimum((ray ** 2).sum(-1, keepdims=True), 0.2))


def straighten(picture, camera):
    """The same picture without the bend of the lens, in which straight lines are straight."""
    height, width = picture.shape[:2]
    centre = np.array([width, height]) / 2
    x, y = np.meshgrid(np.arange(width) + 0.5, np.arange(height) + 0.5)
    source = camera[6] * _bend((np.stack([x, y], -1) - centre) / camera[6], camera[7]) + centre
    return sample(picture, source)


def sample(picture, pixels):
    """Colours at places in the picture. The middle of the first pixel is at 0.5, 0.5."""
    at = [pixels[..., 1] - 0.5, pixels[..., 0] - 0.5]
    layers = [ndimage.map_coordinates(picture[..., i].astype(float), at, order=1, mode='nearest') for i in range(3)]
    return np.stack(layers, -1).round().astype('uint8')


def looking_at(target, distance, heading, pitch, focal, bend=0):
    forward = axes(heading, pitch, 0)[2]
    return np.array([*(np.asarray(target, float) - forward * distance), heading, pitch, 0, focal, bend])


def to_record(camera, size, distance=100, **facts):
    """The JSON form that other tools read. It belongs to the straightened picture."""
    right, down, forward = axes(*camera[3:6])
    width, height = size
    return dict(facts, width=width, height=height,
                position=camera[:3].tolist(), target=(camera[:3] + forward * distance).tolist(), up=(-down).tolist(),
                fovY=math.degrees(2 * math.atan(height / 2 / camera[6])), centre=[width / 2, height / 2])


def from_record(record):
    position, target, up = (np.array(record[k], float) for k in ('position', 'target', 'up'))
    forward = (target - position) / np.linalg.norm(target - position)
    heading, pitch = math.atan2(forward[0], -forward[2]), math.asin(forward[1])
    right, down, _ = axes(heading, pitch, 0)
    roll = math.atan2(up @ right, -(up @ down))
    return np.array([*position, heading, pitch, roll, record['height'] / 2 / math.tan(math.radians(record['fovY'] / 2)), 0])
