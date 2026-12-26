"""Run: python -I test/people/test_hairline.py"""
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parents[2] / 'tools/people'))

from hairline import lum, recolour

N = 256
SKIN, HAIR = np.array([.78, .58, .48]), np.array([.12, .08, .06])
v, u = np.mgrid[0:N, 0:N] / N


def head(edge=.06):
    """A face with dark hair above it and beside it. Between them lies a strip where strands and skin mix."""
    out = np.maximum((v - .89) / edge, (abs(u - .5) - .24) / edge * (v > .5))
    share = np.clip(out + .5, 0, 1)
    return share, share[..., None] * HAIR + (1 - share)[..., None] * SKIN


class Recolour(unittest.TestCase):
    def setUp(self):
        self.share, self.photo = head()
        self.picture, self.tinted, _ = recolour(self.photo, {})

    def shown(self, colour):
        'what the page shows for a hair colour'
        return self.picture ** 2.2 * (1 + self.tinted[..., None] * (np.array(colour) - 1))

    def test_skin_keeps_its_colour(self):
        face = (v > .5) & (v < .7) & (abs(u - .5) < .1)
        self.assertLess(abs(self.picture[face] - SKIN).max(), .02)
        self.assertLess(self.tinted[face].max(), .02)

    def test_all_hair_gets_the_new_colour(self):
        inside = (v > .7) & (abs(u - .5) > .36)
        self.assertGreater(self.tinted[inside].min(), .98)

    def test_no_pale_line_goes_round_the_face(self):
        # From the forehead up into the hair, dark hair only gets darker. The old line was lighter than the skin or the hair beside it.
        way = lum(self.shown([.05, .03, .02]))[int(.66 * N):int(.97 * N), N // 2]
        self.assertLess(np.diff(way).max(), .01)

    def test_the_edge_is_soft(self):
        way = self.tinted[int(.66 * N):int(.97 * N), N // 2]
        self.assertGreater(((way > .1) & (way < .9)).sum(), 4)


if __name__ == '__main__':
    unittest.main()
