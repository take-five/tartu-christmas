"""Run: python -I test/centre/test_cut_roof.py"""
import sys
import unittest
from pathlib import Path

import numpy as np
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

sys.path.insert(0, str(Path(__file__).parents[2] / 'tools/centre'))

from cut_roof import cut

# A gable roof of 10 m by 8 m with its ridge along x, 5 m above the eaves. The floor is at 40 m.
GABLE = dict(plan=box(0, 0, 10, 8), base=40, top=51, roof=[
    np.array([[0, 0, 46], [10, 0, 46], [10, 4, 51], [0, 4, 51.]]), np.array([[0, 4, 51], [10, 4, 51], [10, 8, 46], [0, 8, 46.]])])
BESIDE = dict(plan=box(10, 0, 20, 8), base=39, top=45, roof=[np.array([[10, 0, 45], [20, 0, 45], [20, 8, 45], [10, 8, 45.]])])


def cover(roof):
    return [Polygon([(roof['points'][i][0], roof['points'][i][2]) for i in f]) for f in roof['faces']]


class CutRoof(unittest.TestCase):
    def check(self, ring, shapes):
        roof, base, top = cut(ring, shapes)
        parts = cover(roof)
        self.assertAlmostEqual(sum(p.area for p in parts), Polygon(ring).area, delta=0.3)
        self.assertLess(unary_union(parts).symmetric_difference(Polygon(ring)).area, 0.3)
        return roof, base, top

    def test_the_same_outline_keeps_the_roof(self):
        roof, base, top = self.check([(0, 0), (10, 0), (10, 8), (0, 8)], [GABLE])
        self.assertEqual((base, round(top, 6), len(roof['faces'])), (40, 11, 2))

    def test_a_larger_outline_stretches_the_faces_along_their_planes(self):
        roof, _, _ = self.check([(-0.5, -0.4), (10, -0.4), (10, 8), (-0.5, 8)], [GABLE])
        self.assertEqual(len(roof['faces']), 2)
        self.assertAlmostEqual(min(p[1] for p in roof['points']), 6 - 0.4 * 5 / 4, delta=0.02)

    def test_a_smaller_outline_cuts_the_faces(self):
        self.check([(2, 0), (7, 0), (7, 6), (2, 6)], [GABLE])

    def test_one_outline_over_two_shapes_uses_both(self):
        roof, base, _ = self.check([(5, 0), (15, 0), (15, 8), (5, 8)], [GABLE, BESIDE])
        self.assertEqual((base, len(roof['faces'])), (39, 3))

    def test_a_neighbour_that_touches_the_outline_is_left_out(self):
        roof, base, _ = self.check([(0, 0), (10.3, 0), (10.3, 8), (0, 8)], [GABLE, BESIDE])
        self.assertEqual((base, len(roof['faces'])), (40, 2))

    def test_no_shape_gives_no_roof(self):
        self.assertIsNone(cut([(50, 50), (60, 50), (60, 60)], [GABLE]))


if __name__ == '__main__':
    unittest.main()
