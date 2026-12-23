"""Writes registry.json: what the Estonian Building Registry says about houses that are far lower in the laser scan than on the map.

Usage: python -I registry.py <data> <gtfs folder>   (before build.py, after new map or scan data)
The data folder is the one of build.py. We found no licence for the answers, see THIRD_PARTY.md.
"""
import json
import sys
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parent / 'centre')]

import extent
import houses
import osm
import unfinished

SOURCE = 'Estonian Building Registry, Maa- ja Ruumiamet, changed. We found no licence for it, see THIRD_PARTY.md. Keys are ETAK numbers. `height` is in metres and `year` the first use'
URL = 'https://livekluster.ehr.ee/api/building/v3/buildingData?ehr_code='
# Uses of the registry as values of the tag `building`. Sheds and other annexes are left out, because the map has wrong heights for them.
ANNEXE = 'abihoone'
USES = {'üksikelamu': 'detached', 'kahe korteriga': 'detached', 'ridaelamu': 'terrace', 'korteriga elamu': 'apartments', 'majutuse': 'hotel',
        'kaubandus': 'retail', 'parkimismaja': 'industrial', 'teeninduse hoone': 'industrial'}


def record(code):
    request = urllib.request.Request(URL + code, headers={'User-Agent': 'map-reader/1.0'})
    house = json.load(urllib.request.urlopen(request, timeout=60))['ehitis']
    data, size = house.get('ehitiseAndmed') or {}, house.get('ehitisePohiandmed') or {}
    use, year, height = (data.get('kaosIdTxt') or '').lower(), str(data.get('esmaneKasutus') or ''), float(size.get('korgus') or 0)
    if not height or ANNEXE in use:
        return None
    return dict(height=height, year=int(year) if year.isdigit() else None, use=next((v for k, v in USES.items() if k in use), 'yes'))


def main(data, gtfs):
    features = osm.read(f'{data}/osm.json')
    town = extent.Extent(features, gtfs)
    found = {}
    for s, f, _ in unfinished.doubtful(houses.measured(f'{data}/lod2', town), houses.from_map(features, town)):
        try:
            answer = record(s['registry']) if s['registry'] else None
        except (OSError, KeyError, ValueError) as error:
            print(s['id'], error)
            continue
        if answer:
            found[s['id']] = answer
        time.sleep(0.2)
    rows = ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(found.items()))
    unfinished.RECORDS.write_text(f'{{"source": {json.dumps(SOURCE)}, "houses": {{\n{rows}\n}}}}\n')
    print(len(found), 'houses')


if __name__ == '__main__':
    main(*sys.argv[1:3])
