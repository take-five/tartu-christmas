"""Wikimedia Commons photos near a house, with author, licence and date."""
import json
import re
import time
import urllib.parse

from shapely.geometry import Point, Polygon

from photos import ask

NEAR = 30
MOST = 12
PAUSE = 2.5


def nearby(house, places):
    """Photos within 30 m, first those with the address in the title. `places` maps a page id to x, z and title."""
    shape = Polygon(house['ring'])
    address = re.compile(rf"\b{re.escape(house.get('street', '-'))} {re.escape(house.get('number', '-'))}(?!\w)", re.I)
    found = [(not address.search(title), shape.distance(Point(x, z)), page) for page, (x, z, title) in places.items()]
    return [(page, round(distance, 1)) for _, distance, page in sorted(f for f in found if not f[0] or f[1] < NEAR)[:MOST]]


def details(pages, cache):
    """What Commons says about the pages. Answers are kept in a file, because the service limits fast callers."""
    known = json.loads(cache.read_text()) if cache.exists() else {}
    missing = [p for p in pages if p not in known]
    for i in range(0, len(missing), 50):
        query = urllib.parse.urlencode(dict(action='query', prop='imageinfo', pageids='|'.join(missing[i:i + 50]), iiprop='url|size|extmetadata',
                                            iiextmetadatafilter='LicenseShortName|Artist|DateTimeOriginal', iiurlwidth=1280, format='json'))
        for page, facts in json.loads(ask(f'https://commons.wikimedia.org/w/api.php?{query}'))['query']['pages'].items():
            known[page] = _short(facts)
        cache.write_text(json.dumps(known))
        time.sleep(PAUSE)
    return {p: known[p] for p in pages if known.get(p)}


def _short(facts):
    if 'imageinfo' not in facts:
        return None
    info = facts['imageinfo'][0]
    text = {k: re.sub(r'<[^>]+>', '', str(v['value'])).strip() for k, v in info['extmetadata'].items()}
    return dict(title=facts['title'].removeprefix('File:'), page=info['descriptionurl'], picture=info.get('thumburl', info['url']), size=[info['width'], info['height']],
                licence=text.get('LicenseShortName'), author=text.get('Artist'), date=text.get('DateTimeOriginal'))
