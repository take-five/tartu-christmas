"""Run: python -I test/town/test_unfinished.py"""
import sys
import unittest
from pathlib import Path

import numpy as np
from shapely.geometry import box

ROOT = Path(__file__).parents[2]
sys.path[:0] = [str(ROOT / 'tools/town'), str(ROOT / 'tools/centre')]

import houses
import kinds
from osm import Feature
from site_ground import SiteGround
from unfinished import doubtful, find

RECORD = {'height': 16.4, 'year': 2022, 'use': 'apartments'}


def scan(height, plan=box(0, 0, 20, 30), number=7, year=2020):
    return dict(id=number, use=10, scan=year, plan=plan, base=3, top=3 + height, roof=[], steps=[])


def on_map(height, plan=box(0, 0, 22, 30), number=7):
    return Feature(99, 'way', {'building': 'yes', 'height': str(height), 'maaamet:ETAK': str(number)}, [], []), plan


class Unfinished(unittest.TestCase):
    def found(self, shape, record, height=16):
        return len(find([shape], [on_map(height)], {7: record} if record else {}))

    def test_a_house_scanned_as_a_foundation(self):
        self.assertEqual(self.found(scan(3.4), RECORD), 1)

    def test_a_shed_with_the_height_of_a_tree_on_the_map_stays_low(self):
        shed = scan(3.6)
        self.assertEqual(len(doubtful([shed], [on_map(16)])), 1)
        self.assertEqual(self.found(shed, None), 0)
        self.assertEqual(self.found(shed, dict(RECORD, height=3.2)), 0)

    def test_a_house_in_use_before_the_scan_stays_as_measured(self):
        self.assertEqual(self.found(scan(11.9), dict(RECORD, height=20.8, year=2006), 20), 0)
        self.assertEqual(self.found(scan(3.4), dict(RECORD, year=None)), 1)

    def test_a_small_difference_stays_as_measured(self):
        self.assertEqual(self.found(scan(14), RECORD), 0)

    def test_a_larger_map_building_around_an_annexe_is_another_house(self):
        self.assertEqual(find([scan(3)], [on_map(16, number=8)], {7: RECORD}), [])

    def join(self, *shapes):
        mapped = [on_map(16)]
        return houses.join(list(shapes), mapped, lambda x, z: 5 + 0 * x, find(shapes, mapped, {7: RECORD}))

    def test_the_finished_house_has_the_outline_and_height_of_the_map_and_stands_on_the_ground(self):
        built, new = self.join(scan(3.4, box(5, 5, 10, 10)))
        self.assertEqual((len(built), new), (1, 0))
        house = built[0]
        self.assertEqual((house['id'], house['base'], house['top'], house['plan'].area), (7, 5, 21, 660))
        self.assertIsNone(houses.roof(house))

    def test_a_measured_house_does_not_change(self):
        built, _ = self.join(scan(15.9))
        self.assertEqual((built[0]['base'], round(built[0]['top'], 1), built[0]['plan'].area), (3, 18.9, 600))

    def test_a_new_block_of_flats_is_not_a_panel_house(self):
        centre = kinds.ANNELINN.centroid
        block = box(centre.x, centre.y, centre.x + 12, centre.y + 45)
        house = dict(scan(17, block), tags={'building': 'apartments'})
        self.assertEqual(kinds.kind(house, True), kinds.PANEL)
        self.assertEqual(kinds.kind(dict(house, finished=True), True), kinds.BLOCK)


class Slope:
    """Ground with a heap at (18, 15)."""

    @staticmethod
    def window(*_):
        return lambda x, z: 0.05 * np.asarray(x) + 3 * np.maximum(0, 1 - np.hypot(np.asarray(x) - 18, np.asarray(z) - 15) / 8)


class Look(unittest.TestCase):
    def test_an_ambulance_station_has_no_shop_windows(self):
        house = dict(id=7, use=10, plan=box(0, 0, 20, 30), base=0, top=11, tags={'building': 'commercial'})
        self.assertEqual(kinds.kind(house, False), kinds.SHOP)
        house['tags']['emergency'] = 'ambulance_station'
        self.assertEqual(kinds.kind(house, False), kinds.PUBLIC)


class Heaps(unittest.TestCase):
    def test_a_heap_goes_away_and_the_slope_stays(self):
        at = SiteGround(Slope, [(5, 5, 30, 25)]).window(0, 0, 60, 60)
        x, z = np.array([18, 20.5, 6, 40, 5, 30]), np.array([15, 12.5, 24, 15, 5, 25])
        np.testing.assert_allclose(at(x, z), 0.05 * x, atol=0.02)


if __name__ == '__main__':
    unittest.main()
