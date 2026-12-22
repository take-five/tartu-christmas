"""Streets as pictures on the ground, as bridges and as a graph for vehicles."""
import collections

import numpy as np
import shapely
from shapely.geometry import LineString, Point

from area import AREA, RECT

VEHICLES = {'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service', 'road', 'busway',
            'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'}
NOT_BUILT = {'proposed', 'construction', 'corridor', 'raceway', 'elevator', 'platform'}
TURNING = {'turning_circle', 'turning_loop', 'mini_roundabout'}
# In step with src/city/roads.js.
WIDTH = {'trunk': 11, 'primary': 10, 'secondary': 9, 'tertiary': 7.5, 'residential': 5.5, 'unclassified': 5.5, 'living_street': 5, 'pedestrian': 4.5,
         'service': 3.4, 'trunk_link': 5, 'primary_link': 5, 'secondary_link': 5, 'tertiary_link': 5, 'footway': 1.9, 'cycleway': 2.4, 'path': 1.5, 'track': 2.6, 'road': 5}
CENTRE = shapely.box(*RECT)
# A shorter bridge crosses only a ditch, and the ground there is good enough.
SHORTEST = 8


def road_width(tags, number):
    kind = tags.get('highway')
    if number('width'):
        return number('width')
    if number('lanes') and kind in VEHICLES:
        return max(3.4, number('lanes') * 3.2 + 1)
    return WIDTH.get(kind, 2)


def is_set(tags, key):
    return tags.get(key, 'no') != 'no'


def drawn(features):
    """Everything that the ground picture needs: (properties, geometry). The part that city.json has already is left out."""
    for f in features:
        t, kind = f.tags, f.tags.get('highway')
        if f.type == 'node':
            continue
        rail = t.get('railway') in ('rail', 'light_rail') and f.type == 'way'
        parking = t.get('amenity') == 'parking' and not is_set(t, 'building') and t.get('parking', 'surface') == 'surface'
        if not (kind and kind not in NOT_BUILT) and not rail and not parking:
            continue
        area = parking or t.get('area') == 'yes' or f.type == 'relation'
        shape = f.polygon if area else f.line
        if shape is None or shape.is_empty:
            continue
        if kind and shape.intersects(AREA):
            shape = shape.difference(CENTRE)
        elif not kind:
            shape = shape.difference(AREA)
        if rail:
            yield dict(kind='railway', surface='gravel', width=3.2, bridge=is_set(t, 'bridge') or None), shape
            continue
        if is_set(t, 'tunnel') and kind not in VEHICLES:
            continue
        bridge = is_set(t, 'bridge') and f.line.length >= SHORTEST if not area else False
        yield dict(kind=kind or 'service', surface=t.get('surface') or ('asphalt' if parking else None), width=f.number('width'), lanes=f.number('lanes'), area=area or None,
                   steps=kind == 'steps' or None, bridge=bridge or None, unlit=t.get('lit') == 'no' or None), shape


class Decks:
    """Bridges as lines with heights. The laser surface gives the shape, the ground at both ends gives the ends."""

    def __init__(self, features, ground, surface, view):
        self.all = []
        for f in features:
            t = f.tags
            rail = t.get('railway') in ('rail', 'light_rail')
            if f.type != 'way' or not is_set(t, 'bridge') or not (rail or t.get('highway') not in NOT_BUILT | {None, 'steps'}) or f.line.length < SHORTEST or f.line.intersects(AREA) or not view.contains(f.line):
                continue
            line = f.line.segmentize(8)
            points = np.array(line.coords)
            x, z = points.T
            box = (min(x) - 12, min(z) - 12, max(x) + 12, max(z) + 12)
            low, top = ground.window(*box), surface.window(*box)
            ends = [self._bank(low, points[0], points[1]), self._bank(low, points[-1], points[-2])]
            along = np.r_[0, np.cumsum(np.hypot(*np.diff(points, axis=0).T))]
            height = straight = np.interp(along, [0, along[-1]], ends)
            if len(points) > 4:
                seen = np.nanmedian([top(x + a, z + b) for a in (-0.7, 0, 0.7) for b in (-0.7, 0, 0.7)], axis=0)
                seen = np.where(np.isnan(seen) | (seen < straight - 2) | (seen > straight + 5), straight, seen)
                # Trees and cars stand above the deck, so the lower of the neighbours counts.
                seen = np.array([np.sort(seen[max(0, i - 2):i + 3])[1] for i in range(len(seen))])
                share = np.clip(np.minimum(along, along[-1] - along) / 25, 0, 1)
                height = straight * (1 - share) + np.convolve(np.pad(seen, 2, 'edge'), np.ones(5) / 5, 'valid') * share
            width = 3.6 if rail else max(2.4, road_width(t, f.number))
            self.all.append(dict(id=f.id, kind='railway' if rail else t['highway'], line=points, height=height, left=width / 2, right=width / 2, rails=[True, True], width=width))
        self._join()

    @staticmethod
    def _bank(low, end, inner):
        out = np.subtract(end, inner) / np.hypot(*np.subtract(end, inner))
        reach = np.arange(0, 8.5, 0.5)
        return float(np.nanmax(low(end[0] + out[0] * reach, end[1] + out[1] * reach)))

    def _join(self):
        """Bridges side by side are one bridge: no railing and no gap between them."""
        for d in self.all:
            m = len(d['line']) // 2
            a, b = d['line'][m - 1], d['line'][m]
            r = (b - a) / np.hypot(*(b - a))
            middle = (a + b) / 2
            for o in self.all:
                if o is d:
                    continue
                line = LineString(o['line'])
                near = np.array(line.interpolate(line.project(Point(middle))).coords[0]) - middle
                away, along = near @ np.array([-r[1], r[0]]), near @ r
                if abs(along) > 1 or not 0.3 < abs(away) < (d['width'] + o['width']) / 2 + 2.5 or abs(np.interp(line.project(Point(middle)), np.linspace(0, line.length, len(o['height'])), o['height']) - d['height'][m]) > 1.5:
                    continue
                side = 'left' if away > 0 else 'right'
                d[side] = abs(away) * d['width'] / (d['width'] + o['width'])
                d['rails'][side == 'right'] = False

    def raise_banks(self, xs, zs, height):
        """The ground model is cut away in front of a bridge. The bank is filled up to the deck."""
        for d in self.all:
            for end, inner, level in ((d['line'][0], d['line'][1], d['height'][0]), (d['line'][-1], d['line'][-2], d['height'][-1])):
                if not (xs[0, 0] - 20 < end[0] < xs[-1, -1] + 20 and zs[0, 0] - 20 < end[1] < zs[-1, -1] + 20):
                    continue
                r = (inner - end) / np.hypot(*(inner - end))
                dx, dz = xs - end[0], zs - end[1]
                along, across = dx * r[0] + dz * r[1], np.abs(dz * r[0] - dx * r[1])
                near = (along > -10) & (along < 2.5) & (across < d['width'] / 2 + 2.5)
                height[near] = np.maximum(height[near], level - 0.03)


class Graph:
    """Streets for vehicles, split where they meet. Node and way ids are those of OpenStreetMap."""

    def __init__(self, raw, features, view):
        by_id = {f.id: f for f in features if f.type == 'way'}
        ways = [e for e in raw if e['type'] == 'way' and e['tags'].get('highway') in VEHICLES and e['tags'].get('area') != 'yes' and by_id[e['id']].line.intersects(view)]
        count = collections.Counter(n for w in ways for n in w['nodes'])
        self.nodes, self.edges = {}, []
        for w in ways:
            f, t, last = by_id[w['id']], w['tags'], 0
            for i in range(1, len(w['nodes'])):
                if count[w['nodes'][i]] < 2 and i < len(w['nodes']) - 1:
                    continue
                ends = w['nodes'][last], w['nodes'][i]
                line = f.points[last:i + 1]
                last = i
                self.nodes[ends[0]], self.nodes[ends[1]] = line[0], line[-1]
                one = t.get('oneway') in ('yes', '1', 'true') or t.get('junction') in ('roundabout', 'circular') or t.get('oneway') == '-1'
                self.edges.append(dict(way=w['id'], a=ends[0], b=ends[1], line=line, kind=t['highway'], name=t.get('name'), width=round(road_width(t, f.number), 1),
                                       lanes=int(f.number('lanes') or 0) or None, oneway=(-1 if t.get('oneway') == '-1' else 1) if one else None,
                                       both_for_bus=(t.get('oneway:bus') == 'no' or t.get('oneway:psv') == 'no' or None) if one else None,
                                       bus_only=(t.get('access') in ('no', 'private') or t.get('motor_vehicle') == 'no') and (t.get('bus') or t.get('psv')) in ('yes', 'designated') or None,
                                       closed=t.get('access') in ('no', 'private') and not (t.get('bus') or t.get('psv')) or None,
                                       surface=t.get('surface'), speed=int(f.number('maxspeed') or 0) or None, roundabout=t.get('junction') in ('roundabout', 'circular') or None,
                                       bridge=is_set(t, 'bridge') or None, tunnel=is_set(t, 'tunnel') or None, layer=int(f.number('layer') or 0) or None, unlit=t.get('lit') == 'no' or None))
        used = {w['id'] for w in ways}
        self.turning = [n['id'] for n in raw if n['type'] == 'node' and n['tags'].get('highway') in TURNING and n['id'] in self.nodes]
        self.signals = [n['id'] for n in raw if n['type'] == 'node' and n['tags'].get('highway') == 'traffic_signals' and n['id'] in self.nodes]
        self.bans = []
        for r in raw:
            if r['type'] != 'relation' or r['tags'].get('type') != 'restriction':
                continue
            role = {m['role']: m for m in r['members']}
            if {'from', 'via', 'to'} <= set(role) and role['via']['type'] == 'node' and role['via']['ref'] in self.nodes and role['from']['ref'] in used and role['to']['ref'] in used:
                self.bans.append((r['tags'].get('restriction'), role['from']['ref'], role['via']['ref'], role['to']['ref']))
