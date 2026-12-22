"""Mapillary street photos that look at a wall. They are for looking at only, and stay outside git and the page."""
import json
import math
import time
import urllib.request

import numpy as np
from shapely.geometry import LineString

from photos import AGENT, ask

NEAR, CLOSE = 35, 4
AIM = 32
MOST = 3


class _Stay(urllib.request.HTTPRedirectHandler):
    """Follows no redirect, because the token would go to the other host too."""
    def redirect_request(self, *_):
        return None


def places(wall):
    return [wall['a'] * (1 - t) + wall['b'] * t for t in (0.25, 0.5, 0.75)]


def rate(photo, wall, place):
    """How useful a photo is for a place on a wall, or None. A direct view, a camera that looks at the place, and a new photo count."""
    eye = np.array([photo['x'], photo['z']])
    way = place - eye
    distance = np.hypot(*way)
    compass = photo.get('computed_compass_angle')
    if compass is None or not CLOSE < distance < NEAR or (eye - place) @ wall['out'] <= 0:
        return None
    slant = math.degrees(math.acos(min(1, -(way @ wall['out']) / distance)))
    aside = abs((math.degrees(math.atan2(way[0], -way[1])) - compass + 180) % 360 - 180)
    if aside > AIM or slant > 72:
        return None
    age = time.gmtime().tm_year - _day(photo).tm_year
    return 100 - slant - aside / 2 - 2 * age + 10 * (photo.get('quality_score') or 0)


def _day(photo):
    return time.gmtime(photo['captured_at'] / 1000)


def best(photos, wall, blocks):
    """The best photos with nothing of `blocks` in the way, each from another place or day."""
    near = [p for p in photos if math.dist((p['x'], p['z']), (wall['a'] + wall['b']) / 2) < NEAR + math.dist(wall['a'], wall['b']) / 2]
    rated = sorted(((r, k, i) for k, p in enumerate(near) for i, place in enumerate(places(wall)) for r in [rate(p, wall, place)] if r is not None), reverse=True)
    chosen = []
    for _, k, i in rated:
        photo, place = near[k], places(wall)[i] + wall['out'] * 0.5
        # Pictures of one walk are a few metres apart and show the same.
        if any(math.dist((photo['x'], photo['z']), (c['x'], c['z'])) < 5 and _day(photo)[:3] == _day(c)[:3] for c in chosen):
            continue
        if any(shape.intersects(LineString([(photo['x'], photo['z']), place])) for shape in blocks):
            continue
        chosen.append(photo)
        if len(chosen) == MOST:
            break
    return chosen


def picture(photo, token, folder):
    """Downloads the photo, and returns what the sheet says about it."""
    path, facts = folder / f"{photo['id']}.jpg", folder / f"{photo['id']}.json"
    if not (path.exists() and facts.exists()):
        folder.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(f"https://graph.mapillary.com/{photo['id']}?fields=thumb_2048_url,camera_parameters", headers={**AGENT, 'Authorization': f'OAuth {token}'})
        with urllib.request.build_opener(_Stay).open(request, timeout=30) as reply:
            answer = json.load(reply)
        path.write_bytes(ask(answer['thumb_2048_url']))
        facts.write_text(json.dumps(dict(lens=answer.get('camera_parameters'))))
        time.sleep(0.3)
    # Without a measured lens Mapillary did not place the photo itself. In a trial such photos were off by several metres.
    lens = json.loads(facts.read_text())['lens'] or [0, 0, 0]
    return dict(id=photo['id'], date=time.strftime('%Y-%m-%d', _day(photo)), creator=photo['creator']['username'], licence='CC BY-SA', placed=bool(any(lens[1:])),
                page=f"https://www.mapillary.com/app/?pKey={photo['id']}", picture=f'../street/{path.name}')
