"""Makes public/town/rides.json: the streets, stops and trips that the buses of one winter evening need.

Usage: python3 -I tools/town/rides.py <folder of the unpacked GTFS feed> public/town
"""
import collections
import csv
import datetime
import json
import math
import re
import sys

# A Wednesday, the last working day before Christmas Eve. On 24 December the buses already have the Sunday timetable.
DAY = '2026-12-23'
# All day lines have buses in these hours, and the light of the scene fits the start of them.
FROM, UNTIL = 16 * 3600, 20 * 3600

# Metres.
LOOP = 70
# A stop this near to a turn on the spot belongs to the way back, because its sign stands on that side of the street.
TURN = 3
# Corners of the mapped streets where a 12 m bus would touch a house, and the places that leave enough room.
MOVED = {(3369.4, 873.5): (3372.2, 872.2), (536.5, 828.1): (535.4, 827.6)}


def feed(folder, name):
    with open(f'{folder}/{name}', encoding='utf-8-sig') as rows:
        yield from csv.DictReader(rows)


def seconds(clock):
    h, m, s = map(int, clock.split(':'))
    return h * 3600 + m * 60 + s


def services(folder):
    weekday = ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')[datetime.date.fromisoformat(DAY).weekday()]
    day = DAY.replace('-', '')
    runs = {c['service_id'] for c in feed(folder, 'calendar.txt') if c[weekday] == '1' and c['start_date'] <= day <= c['end_date']}
    for c in feed(folder, 'calendar_dates.txt'):
        if c['date'] == day:
            (runs.add if c['exception_type'] == '1' else runs.discard)(c['service_id'])
    return runs


def evening_trips(folder):
    """{(line, headsign, stop ids): [(arrival, departure) at the stops]}, and the text for the display on the front of these trips."""
    runs = services(folder)
    names = {r['route_id']: r['route_short_name'] for r in feed(folder, 'routes.txt')}
    trips = {t['trip_id']: t for t in feed(folder, 'trips.txt') if t['service_id'] in runs}
    calls = collections.defaultdict(list)
    for c in feed(folder, 'stop_times.txt'):
        if c['trip_id'] in trips:
            calls[c['trip_id']].append((int(c['stop_sequence']), int(c['stop_id']), seconds(c['arrival_time']), seconds(c['departure_time'])))
    out = collections.defaultdict(list)
    signs = collections.defaultdict(collections.Counter)
    for trip, list_ in calls.items():
        list_.sort()
        if FROM <= list_[0][3] < UNTIL:
            t = trips[trip]
            key = names[t['route_id']], t['trip_headsign'], tuple(c[1] for c in list_)
            out[key].append([c[2:] for c in list_])
            signs[key][re.sub(r'\s*-\s*', ' - ', t['trip_short_name']).strip()] += 1
    return out, {key: texts.most_common(1)[0][0] for key, texts in signs.items()}


def encode(times):
    """The first departure, and then the seconds to each stop. A long stop is a pair: the seconds to it, and the seconds there."""
    legs = ((arrival - before, departure - arrival) for (_, before), (arrival, departure) in zip(times, times[1:]))
    return [times[0][1]] + [[way, stay] if stay else way for way, stay in legs]


def points(streets, step):
    line = streets['edges'][abs(step) - 1]['line']
    line = list(zip(line[::2], line[1::2]))
    return line if step > 0 else line[::-1]


def without_loops(streets, path, stops):
    """The matched path sometimes drives around a traffic island and crosses itself, where the real bus just turns."""
    lengths = [sum(math.dist(a, b) for a, b in zip(p, p[1:])) for p in (points(streets, s) for s in path)]
    i = 0
    while i < len(path) - 2:
        end, size = points(streets, path[i])[-1], 0
        for j in range(i + 1, len(path) - 1):
            size += lengths[j]
            if size > LOOP:
                break
            if points(streets, path[j])[-1] != end:
                continue
            (ax, az), (bx, bz) = points(streets, path[i])[-2:]
            (cx, cz), (dx, dz) = points(streets, path[j + 1])[:2]
            straight = ((bx - ax) * (dx - cx) + (bz - az) * (dz - cz)) / math.dist((ax, az), (bx, bz)) / math.dist((cx, cz), (dx, dz))
            start = sum(lengths[:i + 1])
            if straight > -0.8 and not any(start <= at <= start + size for _, at in stops):
                del path[i + 1:j + 1], lengths[i + 1:j + 1]
                stops = [[id_, round(at - size, 1) if at > start else at] for id_, at in stops]
            break
        i += 1
    return path, stops


def moved(line):
    return [v for p in zip(line[::2], line[1::2]) for v in MOVED.get(p, p)]


def length(line):
    p = list(zip(line[::2], line[1::2]))
    return sum(math.dist(a, b) for a, b in zip(p, p[1:]))


def after_moves(streets, path, stops):
    """The stops with their distance along the streets after the corners were moved, and behind a turn beside them."""
    out = []
    for id_, at in stops:
        before = after = 0
        for step, following in zip(path, path[1:] + [None]):
            line = streets['edges'][abs(step) - 1]['line']
            old, new = length(line), length(moved(line))
            if before + old >= at:
                turns = following == -step and before + old - at < TURN
                at = after + new + TURN if turns else after + (at - before) * new / old
                break
            before, after = before + old, after + new
        out.append([id_, round(at, 1)])
    return out


def main(folder, town):
    streets = json.load(open(f'{town}/streets.json'))
    patterns = json.load(open(f'{town}/buses.json'))['patterns']
    evening, signs = evening_trips(folder)
    signals = set(streets['signals'])
    edges, index, stops, out = [], {}, {}, []

    def edge(step):
        n = abs(step) - 1
        if n not in index:
            e = streets['edges'][n]
            index[n] = len(edges)
            line = [round(v * 10) for v in moved(e['line'])]
            deltas = line[:2] + [b - a for a, b in zip(line, line[2:])]
            # Lanes 0 means that nobody mapped them. 1 for one-way, 1 for a bridge, 1 for a signal at each end.
            edges.append([deltas, round(e['width'] * 10), e.get('lanes', 0), int('oneway' in e and not e.get('both_for_bus')), e.get('speed', 50 if e['kind'] != 'service' else 20),
                          int(e.get('layer', 0) > 0), int(e.get('a', 0) in signals), int(e.get('b', 0) in signals)])
        return (index[n] + 1) * (1 if step > 0 else -1)

    for p in patterns:
        ids = tuple(s['id'] for s in p['stops'])
        times = sorted(evening.pop((p['line'], p['to'], ids), []))
        if not times:
            continue
        for s in p['stops']:
            stops[s['id']] = s['name'].strip()
        path, places = without_loops(streets, list(p['path']), [[s['id'], s['at']] for s in p['stops']])
        if len(path) < len(p['path']):
            print(p['line'], p['to'], 'without', len(p['path']) - len(path), 'streets of small loops')
        out.append(dict(line=p['line'], to=p['to'].strip(), sign=signs[p['line'], p['to'], ids] or p['to'].strip(), path=[edge(s) for s in path], stops=after_moves(streets, path, places),
                        trips=[encode(t) for t in times]))
    if evening:
        print('left out:', {k[:2]: len(v) for k, v in evening.items()})
    data = dict(source=json.load(open(f'{town}/buses.json'))['source'], day=DAY, start=FROM, period=UNTIL - FROM, stops=stops, edges=edges, patterns=out)
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    with open(f'{town}/rides.json', 'w', encoding='utf-8') as file:
        file.write(text)
    print(len(text), 'characters,', len(edges), 'streets,', len(out), 'patterns,', sum(len(p['trips']) for p in out), 'trips, lines', sorted({p['line'] for p in out}, key=int))


main(*sys.argv[1:3])
