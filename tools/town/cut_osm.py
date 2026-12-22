"""Cuts the box of the town out of the Geofabrik extract of Estonia.

Usage: python -I cut_osm.py <estonia.osm.pbf> <osm.json>
The result has the shape of an Overpass answer with geometry. Ways also keep their node ids, which join the streets into a graph.
Needs osmium.
"""
import json
import sys

import osmium

WEST, SOUTH, EAST, NORTH = 26.625, 58.310, 26.815, 58.432
KINDS = ('multipolygon', 'restriction', 'building')


def in_box(p):
    return WEST <= p['lon'] <= EAST and SOUTH <= p['lat'] <= NORTH


def main(source, target):
    relations = {r.id: (dict(r.tags), [(m.type, m.ref, m.role) for m in r.members])
                 for r in osmium.FileProcessor(source, osmium.osm.RELATION) if r.tags.get('type') in KINDS or r.id == 2153396}
    wanted = {kind: {ref for _, members in relations.values() for k, ref, _ in members if k == kind} for kind in 'nw'}
    elements, lines, points = [], {}, {}
    for o in osmium.FileProcessor(source, osmium.osm.NODE | osmium.osm.WAY).with_locations():
        if o.is_node():
            p = dict(lat=o.location.lat, lon=o.location.lon)
            if in_box(p):
                if o.id in wanted['n']:
                    points[o.id] = p
                if o.tags:
                    elements.append(dict(type='node', id=o.id, tags=dict(o.tags), **p))
        elif o.tags or o.id in wanted['w']:
            nodes = [n for n in o.nodes if n.location.valid()]
            geometry = [dict(lat=n.lat, lon=n.lon) for n in nodes]
            if o.id in wanted['w']:
                lines[o.id] = geometry
            if o.tags and any(map(in_box, geometry)):
                elements.append(dict(type='way', id=o.id, tags=dict(o.tags), nodes=[n.ref for n in nodes], geometry=geometry))
    for i, (tags, members) in relations.items():
        found = [dict(type='way', ref=ref, role=role, geometry=lines[ref]) for kind, ref, role in members if kind == 'w' and ref in lines]
        found += [dict(type='node', ref=ref, role=role, **points[ref]) for kind, ref, role in members if kind == 'n' and ref in points]
        if any(in_box(p) for m in found for p in m.get('geometry', [m] if 'lat' in m else [])):
            elements.append(dict(type='relation', id=i, tags=tags, members=found))
    with open(target, 'w') as out:
        json.dump(dict(elements=elements), out)


main(*sys.argv[1:3])
