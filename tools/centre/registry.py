"""Writes src/data/registry.js from the Estonian Building Registry (CC BY-SA 3.0).

Usage: python -I registry.py <technical.json> <out.js>
technical.json has one entry for each OpenStreetMap building: the values of
https://livekluster.ehr.ee/api/building/v3/buildingData?ehr_code=...
The registry code comes from the ETAK map, which OpenStreetMap links to with the tag maaamet:ETAK.
"""
import json
import sys

FINISH = {'krohv': 'plaster', 'puit': 'wood', 'puit (vooder)': 'wood', 'puit (palk)': 'wood', 'keraamiline tellis': 'brick', 'looduslik kivi': 'stone', 'klaas': 'glass', 'betoon': 'concrete'}
FINISH_PREFIX = {'metall': 'metal', 'fassaadiplaat': 'panel', 'väike- või suurplokk': 'concrete'}
ROOF = {'plekk': 'tin', 'katusekivi': 'tile', 'eterniit': 'sheet'}
ROOF_PREFIX = {'plaatmaterjal': 'sheet', 'bituumen': 'flat'}


def first(values, exact, prefix):
    for value in values or []:
        if value in exact:
            return exact[value]
        for start, name in prefix.items():
            if (value or '').startswith(start):
                return name
    return None


rows = {}
for key, b in json.load(open(sys.argv[1])).items():
    # The registry has 1977 as the year of 150 houses that are far older, so it is a filler value.
    year = int(b['year']) if str(b.get('year') or '').isdigit() and int(b['year']) != 1977 else None
    row = {'finish': first(b.get('KONS_VALISV'), FINISH, FINISH_PREFIX), 'roof': first(b.get('KONS_KATUS'), ROOF, ROOF_PREFIX), 'year': year}
    row = {k: v for k, v in row.items() if v}
    if row:
        rows[key] = row
with open(sys.argv[2], 'w') as f:
    f.write('// Made by tools/centre/registry.py. Data: Estonian Building Registry, Maa- ja Ruumiamet, CC BY-SA 3.0, changed.\n')
    f.write('// The keys are OpenStreetMap ids. `finish` is the outside of the walls and `year` the first use.\n')
    f.write('export const REGISTRY = {\n')
    for key, row in rows.items():
        f.write(f"  {key}: {{ {', '.join(f'{k}: {v!r}' for k, v in row.items())} }},\n")
    f.write('}\n')
print(len(rows))
