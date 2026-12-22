"""Run: python -I test/evidence/test_evidence.py"""
import math
import sys
import unittest
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import box

sys.path.insert(0, str(Path(__file__).parents[2] / 'tools/evidence'))

from align import offsets, oriented, refine
from camera import from_record, looking_at, project, straighten, to_record
from mapillary import best, rate
from scene import town_houses
from walls import SCALE, choose, grid, nudge, outline, straight, view

SIZE = (1917, 1280)
CENTRE = np.array(SIZE) / 2


class Open:
    """A survey with the given roof edges, where nothing covers anything."""
    def __init__(self, edges=()):
        self.edges = np.array(edges, float).reshape(-1, 2, 3)
        self.house = np.arange(len(self.edges)) // 4

    def visible(self, points, eye, **_):
        return np.ones(np.shape(points)[:-1], bool)


def town():
    """Flat square roofs of 20 m at different heights, 45 m apart."""
    edges = []
    for i in range(-5, 6):
        for k in range(-5, 6):
            y = 6 + (i * 7 + k * 3) % 11
            corners = [(45 * i + a, y, 45 * k + b) for a, b in ((0, 0), (20, 0), (20, 20), (0, 20))]
            edges += list(zip(corners, corners[1:] + corners[:1]))
    return Open(edges)


def drawn(scene, camera):
    """A picture of the bright roofs on dark ground, so that the true camera is known. It is drawn at 4 times the size."""
    large = Image.new('L', (SIZE[0] * 4, SIZE[1] * 4), 60)
    for k, roof in enumerate(scene.edges.reshape(-1, 4, 2, 3)[:, :, 0]):
        pixels, _ = project(camera, roof, CENTRE)
        ImageDraw.Draw(large).polygon([tuple(p) for p in pixels * 4], fill=150 + 20 * (k % 5))
    return np.asarray(large.resize(SIZE, Image.Resampling.BOX), float)


class CameraTest(unittest.TestCase):
    def test_looks_at_its_target(self):
        camera = looking_at((10, 5, -20), 1000, math.radians(200), math.radians(-45), 4500)
        pixels, depth = project(camera, [(10, 5, -20)], CENTRE)
        np.testing.assert_allclose(pixels[0], CENTRE, atol=1e-6)
        self.assertAlmostEqual(depth[0], 1000)

    def test_north_is_up_and_east_is_right_when_it_looks_north(self):
        camera = looking_at((0, 0, 0), 1000, 0, math.radians(-45), 4500)
        (north, east, high), _ = project(camera, [(0, 0, -10), (10, 0, 0), (0, 10, 0)], CENTRE)
        self.assertLess(north[1], CENTRE[1])
        self.assertGreater(east[0], CENTRE[0])
        self.assertLess(high[1], CENTRE[1])

    def test_a_point_behind_the_camera_has_a_negative_depth(self):
        camera = looking_at((0, 0, 0), 100, 0, 0, 4500)
        self.assertLess(project(camera, [(0, 0, 500)], CENTRE)[1][0], 0)

    def test_the_json_form_gives_the_same_pixels(self):
        camera = np.array([300, 1200, -900, 3.4, -0.8, 0.05, 4500, 0])
        record = to_record(camera, SIZE, id='1')
        points = np.random.default_rng(1).uniform(-100, 100, (20, 3))
        np.testing.assert_allclose(project(from_record(record), points, record['centre'])[0], project(camera, points, CENTRE)[0], atol=1e-6)

    def test_straighten_removes_the_bend(self):
        bent = looking_at((0, 0, 0), 1000, 0.5, -0.8, 4500, bend=0.16)
        flat = np.append(bent[:7], 0)
        point = [(130, 0, -90)]
        (x, y), = project(bent, point, CENTRE)[0]
        self.assertGreater(np.hypot(*(project(flat, point, CENTRE)[0][0] - (x, y))), 1)
        picture = np.zeros((*SIZE[::-1], 3), 'uint8')
        picture[int(y) - 1:int(y) + 2, int(x) - 1:int(x) + 2] = 255
        rows, columns = np.nonzero(straighten(picture, bent)[..., 0] > 100)
        np.testing.assert_allclose((columns.mean() + 0.5, rows.mean() + 0.5), project(flat, point, CENTRE)[0][0], atol=1)


class AlignTest(unittest.TestCase):
    def test_finds_how_far_a_line_is_from_its_edge(self):
        grey = np.zeros((200, 200))
        grey[104:] = 255
        move, normal, clear = offsets(*oriented(grey, 1), np.array([[(40., 100.), (160., 100.)]]), 8)
        self.assertTrue(clear[0])
        self.assertAlmostEqual(move[0] * normal[0, 1], 4, delta=0.5)

    def test_refine_finds_the_camera_again(self):
        scene = town()
        truth = looking_at((0, 0, 0), 1400, 0.6, -0.8, 4500, bend=0.16)
        start = truth + [3, -3, 3, 0.001, -0.001, 0.002, 20, 0]
        points = scene.edges.reshape(-1, 3)
        found = refine(drawn(scene, truth), start, scene)
        error = np.hypot(*(project(found, points, CENTRE)[0] - project(truth, points, CENTRE)[0]).T)
        self.assertLess(np.median(error), 0.7)


class WallTest(unittest.TestCase):
    SQUARE = [[0, 0], [20, 0], [20, 10], [0, 10]]

    def wall(self, ring, side):
        for first, a, b in outline(ring):
            along = (b - a) / np.hypot(*(b - a))
            out = np.array([-along[1], along[0]])
            if np.allclose(out, side):
                return dict(point=first, a=a, b=b, out=out, bottom=0., top=8.)

    def test_the_first_point_is_on_the_left_from_outside_for_both_ring_directions(self):
        for ring in (self.SQUARE, self.SQUARE[::-1]):
            south = self.wall(ring, (0, 1))
            np.testing.assert_allclose((south['a'], south['b']), ((0, 10), (20, 10)))

    def test_a_small_corner_does_not_split_a_side(self):
        ring = [[8, 0], [20, 0], [20, 10], [0, 10], [0, 0], [4, 0.1]]
        self.assertEqual(sorted(round(np.hypot(*(b - a))) for _, a, b in outline(ring)), [10, 10, 20, 20])

    def test_only_photos_from_the_front_show_a_wall(self):
        south = self.wall(self.SQUARE, (0, 1))
        from_south = looking_at((10, 0, 10), 1300, 0, -0.8, 4500)
        from_north = looking_at((10, 0, 10), 1300, math.pi, -0.8, 4500)
        self.assertGreater(view(south, from_south, SIZE, Open())['density'], 2)
        self.assertIsNone(view(south, from_north, SIZE, Open()))

    def test_a_mark_on_the_wall_is_at_its_metres_in_the_straight_picture(self):
        south = self.wall(self.SQUARE, (0, 1))
        camera = looking_at((10, 0, 10), 1300, 0.4, -0.8, 4500)
        (x, y), = project(camera, [(6, 5, 10)], CENTRE)[0]
        picture = np.zeros((*SIZE[::-1], 3), 'uint8')
        picture[int(y), int(x)] = 255
        front, houses, trees = straight(picture, camera, south, Open())
        rows, columns = np.nonzero(front[..., 0] > 60)
        top = grid(south, 1 / SCALE)[0, 0, 1]
        self.assertAlmostEqual(columns.mean() / SCALE, 6, delta=0.3)
        self.assertAlmostEqual(top - rows.mean() / SCALE, 5, delta=0.3)
        self.assertFalse(houses.any() or trees.any())

    def test_nudge_takes_away_a_shift_of_the_camera(self):
        scene = town()
        camera = looking_at((0, 0, 0), 1400, 0.6, -0.8, 4500)
        grey = np.roll(drawn(scene, camera), (-2, 3), (0, 1))
        shift, edges = nudge(grey, camera, dict(ring=[[0, 0], [20, 0], [20, 20], [0, 20]]), scene)
        self.assertEqual(edges, 4)
        np.testing.assert_allclose(shift, (3, -2), atol=0.8)

    def test_choose_takes_the_best_photo_of_each_date_and_no_hidden_one(self):
        good, small, hidden = (dict(seen=s, trees=0, density=d) for s, d in ((1, 3), (1, 2), (0.1, 3)))
        chosen = choose([('2024', small, 'a'), ('2024', good, 'b'), ('2023', hidden, 'c'), ('2022', small, 'd')])
        self.assertEqual([c[2] for c in chosen], ['b', 'd'])


class TownTest(unittest.TestCase):
    def test_a_house_outside_the_centre_is_found_by_its_number(self):
        found = {h['id']: h for h in town_houses(Path(__file__).parents[2])}
        # Raatuse 47 stands on the corner of Pikk, 750 m from the middle of the map.
        house = found[6586110]
        self.assertEqual(house['base'], -5.89)
        np.testing.assert_allclose(np.mean(house['ring'], 0), (697, -296), atol=2)


class StreetTest(unittest.TestCase):
    WALL = dict(a=np.array([0., 10.]), b=np.array([20., 10.]), out=np.array([0., 1.]))

    MIDDLE = np.array([10., 10.])

    def photo(self, x, z, compass, year=2024):
        return dict(x=x, z=z, computed_compass_angle=compass, captured_at=(year - 1970) * 31556952000 + 1e10, quality_score=0.5)

    def test_a_direct_and_new_view_is_better(self):
        direct = rate(self.photo(10, 25, 0), self.WALL, self.MIDDLE)
        self.assertGreater(direct, rate(self.photo(24, 20, 305), self.WALL, self.MIDDLE))
        self.assertGreater(direct, rate(self.photo(10, 25, 0, 2016), self.WALL, self.MIDDLE))

    def test_a_photo_that_looks_away_or_is_behind_the_wall_is_no_use(self):
        self.assertIsNone(rate(self.photo(10, 25, 180), self.WALL, self.MIDDLE))
        self.assertIsNone(rate(self.photo(10, -5, 180), self.WALL, self.MIDDLE))

    def test_a_house_in_between_hides_the_wall(self):
        photo = self.photo(10, 25, 0)
        self.assertEqual(best([photo], self.WALL, []), [photo])
        self.assertEqual(best([photo], self.WALL, [box(-20, 15, 40, 18)]), [])


if __name__ == '__main__':
    unittest.main()
