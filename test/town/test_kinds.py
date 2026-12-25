"""Run: python -I test/town/test_kinds.py"""
import sys
import unittest
from pathlib import Path

from shapely.geometry import box

ROOT = Path(__file__).parents[2]
sys.path[:0] = [str(ROOT / 'tools/town'), str(ROOT / 'tools/centre')]

import kinds


def kind(use, height, size=(20, 30), **tags):
    house = dict(id=7, use=10, plan=box(0, 0, *size), base=3, top=3 + height, tags={'building': use, **{k.replace('__', ':'): v for k, v in tags.items()}})
    return kinds.kind(house, True)


class Offices(unittest.TestCase):
    def test_a_commercial_house_with_several_storeys_is_an_office(self):
        self.assertEqual(kind('commercial', 14), kinds.PUBLIC)

    def test_a_commercial_house_with_a_shop_is_a_shop(self):
        self.assertEqual(kind('commercial', 14, shop='car'), kinds.SHOP)

    def test_a_low_commercial_house_is_a_shop(self):
        self.assertEqual(kind('commercial', 5), kinds.SHOP)

    def test_a_wide_commercial_hall_is_a_shop_until_the_map_gives_its_storeys(self):
        self.assertEqual(kind('commercial', 14, (60, 60)), kinds.SHOP)
        self.assertEqual(kind('commercial', 14, (60, 60), building__levels='1'), kinds.SHOP)
        self.assertEqual(kind('commercial', 18, (60, 60), building__levels='3'), kinds.PUBLIC)

    def test_a_mall_stays_a_shop(self):
        self.assertEqual(kind('retail', 17, (60, 60), building__levels='2'), kinds.SHOP)


if __name__ == '__main__':
    unittest.main()
