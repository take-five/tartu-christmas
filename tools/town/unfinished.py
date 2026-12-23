"""Houses that were building sites on the day of the laser scan. The model shows only their foundations or lower floors."""
import json
from pathlib import Path

RECORDS = Path(__file__).with_name('registry.json')
# The share of its real height that a measured house must have, and the difference in metres that does not matter.
SHARE, SLACK = 0.8, 2


def is_low(shape, real):
    height = shape['top'] - shape['base']
    return height < SHARE * real and real - height > SLACK


def doubtful(shapes, mapped):
    """Measured houses that are far lower than on the map, as (house, map building, its outline).
    Most of them are sheds: the map often has the height of a tree or of the house beside them."""
    by_number = {f.tags.get('maaamet:ETAK'): (f, plan) for f, plan in mapped}
    pairs = [(s, *by_number[str(s['id'])]) for s in shapes if str(s['id']) in by_number]
    return [(s, f, plan) for s, f, plan in pairs if is_low(s, f.number('height') or 0)]


def find(shapes, mapped, records):
    """Those that the building registry confirms: it has a similar height, and the first use is not before the scan."""
    out = []
    for s, f, plan in doubtful(shapes, mapped):
        record = records.get(s['id'])
        if record and is_low(s, record['height']) and (record['year'] or s['scan']) >= s['scan']:
            out.append((s, f, plan, record))
    return out


def read_records():
    return {int(k): v for k, v in json.loads(RECORDS.read_text())['houses'].items()}
