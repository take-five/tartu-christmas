"""Finds the path of every bus line pattern on the street graph.

The official shape is sampled every STEP metres. Each sample can lie on several directed edges.
The best chain is the one that stays near the shape and whose length on the streets equals the length of the shape.
"""
import collections
import heapq

import numpy as np
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree

from area import local
from extent import LEFT_OUT, bus_shapes, feed

STEP, REACH, CHOICES = 25, 45, 8
SIGMA, SLACK, U_TURN = 6, 9, 60


class Network:
    def __init__(self, graph):
        self.lines, self.cost, self.start, self.end, self.id = [], [], [], [], []
        for i, e in enumerate(graph.edges):
            line = LineString(e['line'])
            factor = 1.6 if e['closed'] else 1.25 if e['kind'] == 'service' else 1
            ways = {None: (1, -1), 1: (1,), -1: (-1,)}[e['oneway']]
            for way in (1, -1) if e['both_for_bus'] else ways:
                self.lines.append(line if way > 0 else line.reverse())
                self.cost.append(line.length * factor)
                self.start.append(e['a'] if way > 0 else e['b'])
                self.end.append(e['b'] if way > 0 else e['a'])
                self.id.append((i + 1) * way)
        self.out = collections.defaultdict(list)
        for d, node in enumerate(self.start):
            self.out[node].append(d)
        self.tree = STRtree(self.lines)
        way = [graph.edges[abs(i) - 1]['way'] for i in self.id]
        self.banned = {(d, n) for kind, a, via, b in graph.bans if kind and kind.startswith('no_') for d in self._into(via, a, way) for n in self.out[via] if way[n] == b}

    def _into(self, node, way, ways):
        return [d for d, end in enumerate(self.end) if end == node and ways[d] == way] if way in ways else []

    def near(self, x, z):
        p = Point(x, z)
        found = sorted((self.lines[d].distance(p), d) for d in self.tree.query(p, 'dwithin', REACH))[:CHOICES * 2]
        return [(gap, d, self.lines[d].project(p)) for gap, d in found]

    def routes(self, d, limit):
        """Shortest ways from the end of edge d: {edge: (length up to its start, previous edge)}"""
        best, done, queue = {}, {}, [(0.0, d, None)]
        while queue:
            length, at, before = heapq.heappop(queue)
            if at in done and at != d:
                continue
            if before is not None:
                done[at] = (length, before)
            travelled = length + (0 if before is None else self.cost[at])
            if travelled > limit:
                continue
            for n in self.out[self.end[at]]:
                if n in done or (at, n) in self.banned:
                    continue
                price = travelled + (U_TURN if self.id[n] == -self.id[at] else 0)
                if price < best.get(n, np.inf):
                    best[n] = price
                    heapq.heappush(queue, (price, n, at))
        return done


def match(network, shape):
    count = max(2, round(shape.length / STEP))
    marks = [shape.interpolate(k / count, normalized=True) for k in range(count + 1)]
    layers = [(m, c) for m in marks if (c := network.near(m.x, m.y))]
    score = {(d, i): gap ** 2 / (2 * SIGMA ** 2) for i, (gap, d, _) in enumerate(layers[0][1])}
    back = []
    for (m0, before), (m1, now) in zip(layers, layers[1:]):
        straight = m0.distance(m1)
        ways = {}
        new, link = {}, {}
        for i, (_, d, s) in enumerate(before):
            if (d, i) not in score:
                continue
            ways = network.routes(d, straight * 2 + 250)
            left = network.lines[d].length - s
            for j, (gap, n, t) in enumerate(now):
                if n == d and t >= s - 3:
                    length = max(0, t - s)
                elif n in ways:
                    length = left + ways[n][0] + t
                else:
                    continue
                price = score[d, i] + gap ** 2 / (2 * SIGMA ** 2) + abs(length - straight) / SLACK
                if price < new.get((n, j), np.inf):
                    new[n, j] = price
                    via = []
                    if not (n == d and t >= s - 3):
                        at = n
                        while at != d or not via:
                            via.append(at)
                            at = ways[at][1]
                            if at == d:
                                break
                    link[n, j] = ((d, i), via[::-1])
        if not new:
            raise ValueError(f'no way from {m0} to {m1}')
        back.append(link)
        score = new
    state = min(score, key=score.get)
    path = []
    end = layers[-1][1][state[1]][2]
    for link in reversed(back):
        state, via = link[state]
        path[:0] = via
    path.insert(0, state[0])
    return path, layers[0][1][state[1]][2], end


def patterns(folder):
    names, trips = bus_shapes(folder), {t['trip_id']: t for t in feed(folder, 'trips.txt')}
    stops = {s['stop_id']: s for s in feed(folder, 'stops.txt')}
    calls = collections.defaultdict(list)
    for c in feed(folder, 'stop_times.txt'):
        if c['trip_id'] in trips:
            calls[c['trip_id']].append((int(c['stop_sequence']), c['stop_id']))
    count = collections.Counter((trips[t]['shape_id'], trips[t]['trip_headsign'], tuple(s for _, s in sorted(c))) for t, c in calls.items())
    for (shape, headsign, ids), trips_a_week in sorted(count.items(), key=lambda p: (names[p[0][0]][0], -p[1])):
        name, line = names[shape]
        if name not in LEFT_OUT:
            yield name, headsign, trips_a_week, line, [stops[i] for i in ids]


def every(graph, folder):
    network, known, out = Network(graph), {}, []
    for name, headsign, trips, shape, stops in patterns(folder):
        if shape.wkb not in known:
            known[shape.wkb] = match(network, shape)
        path, first, last = known[shape.wkb]
        points = [p for d in path for p in network.lines[d].coords]
        line = LineString(points)
        track = LineString([line.interpolate(s) for s in np.arange(first, line.length - (network.lines[path[-1]].length - last), 5)])
        away = np.array([track.distance(shape.interpolate(s)) for s in np.arange(0, shape.length, 10)])
        back = np.array([shape.distance(Point(p)) for p in track.coords])
        at, placed = first, []
        for s in stops:
            x, z = local(float(s['stop_lat']), float(s['stop_lon']))
            # Stops come in order, so a line that uses a street twice still finds the right pass.
            options = [(line.interpolate(d).distance(Point(x, z)), d) for d in np.arange(at, min(line.length, at + 6000), 4)]
            best = min(options)[0] if options else 0
            at = next((d for gap, d in options if gap <= best + 1.5), at)
            placed.append(dict(id=int(s['stop_id']), name=s['stop_name'], at=round(float(at), 1), side=round(float(best), 1)))
        out.append(dict(line=name, to=headsign, trips=trips, length=round(line.length), path=[network.id[d] for d in path], start=round(first, 1), end=round(last, 1), stops=placed,
                        error=dict(middle=round(float(np.median(away)), 1), p95=round(float(np.percentile(away, 95)), 1), most=round(float(away.max()), 1), detour=round(float(back.max()), 1), length=round(track.length / shape.length, 3))))
    return out


def stop_places(folder, sees):
    used = {s for _, _, _, _, stops in patterns(folder) for s in (x['stop_id'] for x in stops)}
    for s in feed(folder, 'stops.txt'):
        if s['stop_id'] in used:
            x, z = local(float(s['stop_lat']), float(s['stop_lon']))
            if sees(x, z):
                yield int(s['stop_id']), s['stop_name'], x, z
