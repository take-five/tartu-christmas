"""Aerial photos of the Estonian Land and Spatial Development Board: list, download, camera."""
import json
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parents[1] / 'centre'))

from align import check, refine, search, settle
from area import LAT0, LON0, M_PER_LAT, M_PER_LON, local
from camera import from_record, straighten, to_record
from scene import Scene

SITE = 'https://fotoladu.maaruum.ee'
AGENT = {'User-Agent': 'facade-survey/1.0'}
# An 85 mm lens on a full frame sensor, for pictures 1917 pixels wide. The fits of five photos gave it, and the bend too.
FOCAL, BEND = 4500, 0.16
# A camera is used when half of the clear edges of the houses outside the fit are this close.
LIMIT = 3
WORKERS = 6


def ask(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60) as reply:
        return reply.read()


def listed(place, reach, since, folder):
    """The photos whose middle is near the place, newest first. The list gives the middle of the picture, not the aircraft."""
    x, z = place
    name = folder / f'list-{round(x)}-{round(z)}-{reach}.json'
    if not name.exists():
        box = dict(l='a', m=20, a_lat=LAT0 - (z + reach) / M_PER_LAT, u_lat=LAT0 - (z - reach) / M_PER_LAT,
                   a_lng=LON0 + (x - reach) / M_PER_LON, u_lng=LON0 + (x + reach) / M_PER_LON)
        name.parent.mkdir(parents=True, exist_ok=True)
        name.write_bytes(ask(f'{SITE}/paring_db_cluster.php?{urllib.parse.urlencode(box)}'))
    photos = []
    for feature in json.loads(name.read_text())['features']:
        facts = feature['properties']
        if facts.get('date', '') >= since:
            lon, lat = feature['geometry']['coordinates']
            photos.append(dict(id=facts['id'], date=facts['date'], place=local(lat, lon)))
    return sorted(photos, key=lambda p: p['date'], reverse=True)


def download(photos, folder):
    folder.mkdir(parents=True, exist_ok=True)
    for photo in photos:
        path = folder / f"{photo['id']}.jpg"
        if not path.exists():
            path.write_bytes(ask(f"{SITE}/download.php?id={photo['id']}"))
            time.sleep(1.2)


def fit(photo, root):
    """Finds the camera, and writes it with the straightened picture. A failed fit is written too, with its error."""
    record = root / 'cameras' / f"{photo['id']}.json"
    if record.exists():
        return json.loads(record.read_text())
    scene = Scene(None, root / 'cache/scene.npz')
    picture = np.asarray(Image.open(root / 'raw' / f"{photo['id']}.jpg").convert('RGB'))
    grey = picture.mean(2)
    starts = search(grey, photo['place'], scene, FOCAL, BEND)
    _, camera = max((settle(grey, start, scene) for _, start in starts[:2]), key=lambda s: s[0])
    camera = refine(grey, camera, scene)
    error = check(grey, camera, scene)
    straight = root / 'photos' / f"{photo['id']}.jpg"
    for path in (record, straight):
        path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(straighten(picture, camera)).save(straight, quality=95)
    result = to_record(camera, (picture.shape[1], picture.shape[0]), id=photo['id'], date=photo['date'],
                       errorPx=round(error['median'], 2), check=error, bend=camera[7], picture=straight.name)
    record.write_text(json.dumps(result, indent=1))
    return result


def cameras(photos, root):
    """The photos with a good camera, as (record, camera)."""
    with ProcessPoolExecutor(WORKERS) as pool:
        records = list(pool.map(fit, photos, [root] * len(photos)))
    return [(r, from_record(r)) for r in records if r['errorPx'] <= LIMIT and r['check']['within3'] > 0.5]
