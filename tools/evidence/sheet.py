"""Writes the evidence of one house: a picture per wall, a view from above, sheet.json and sheet.html."""
import html
import io
import json
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon

from area import to_lest
from photos import ask
from walls import HEADROOM, SCALE, choose, nudge, straight, view

ORTHO = 'https://kaart.maaamet.ee/wms/fotokaart'
CREDIT = 'Aerial photos: Maa- ja Ruumiamet, fotoladu.maaruum.ee and fotokaart'
EDGE = 34
YARD = 12


def _font(size):
    return ImageFont.load_default(size)


def _hatch(shape, gap):
    y, x = np.indices(shape)
    return (x + y) % gap < 3


def _ruled(front, houses, trees, wall, title):
    """Adds the metres, grid and marks. Red stripes are parts behind a house, green stripes parts behind a tree."""
    front = front.copy()
    front[houses & _hatch(houses.shape, 14)] = (220, 40, 40)
    front[trees & _hatch(trees.shape, 28)] = (40, 170, 60)
    height, width = front.shape[:2]
    page = Image.new('RGB', (max(width + EDGE + 8, 560), height + EDGE + 22), 'white')
    page.paste(Image.fromarray(front), (EDGE, 22))
    lines = Image.new('RGBA', page.size, (0, 0, 0, 0))
    draw, small = ImageDraw.Draw(lines), _font(11)
    ground = 22 + (wall['top'] + HEADROOM - wall['bottom']) * SCALE
    for m in range(int(width / SCALE) + 1):
        x = EDGE + m * SCALE
        draw.line([(x, 22), (x, 22 + height)], fill=(255, 255, 255, 110 if m % 5 == 0 else 45))
        if m % 5 == 0:
            draw.text((x - 4, 24 + height), str(m), fill='black', font=small)
    for m in range(-1, int((ground - 22) / SCALE) + 1):
        y = ground - m * SCALE
        if 22 <= y <= 22 + height:
            draw.line([(EDGE, y), (EDGE + width, y)], fill=(255, 220, 0, 160) if m == 0 else (255, 255, 255, 110 if m % 5 == 0 else 45))
            if m % 5 == 0:
                draw.text((8, y - 7), str(m), fill='black', font=small)
    draw.text((EDGE, 4), title, fill='black', font=_font(13))
    page.paste(lines, (0, 0), lines)
    return page


def _stack(pages):
    whole = Image.new('RGB', (max(p.width for p in pages), sum(p.height for p in pages)), 'white')
    y = 0
    for page in pages:
        whole.paste(page, (0, y))
        y += page.height
    return whole


def above(house, walls, path, pixels=16):
    """The orthophoto with the outline of the map, a grid of 5 m, and the numbers of the walls. North is up."""
    ring = np.array(house['ring'])
    x0, z0 = ring.min(0) - YARD
    x1, z1 = ring.max(0) + YARD
    side = max(x1 - x0, z1 - z0)
    size = min(2000, int(side * pixels))
    east, north = to_lest(np.array([x0, x0 + side]), np.array([z0 + side, z0]))
    query = f'service=WMS&version=1.1.1&request=GetMap&layers=EESTIFOTO&styles=&srs=EPSG:3301&bbox={east[0]:.2f},{north[0]:.2f},{east[1]:.2f},{north[1]:.2f}&width={size}&height={size}&format=image/jpeg'
    picture = Image.open(io.BytesIO(ask(f'{ORTHO}?{query}'))).convert('RGB')
    draw = ImageDraw.Draw(picture, 'RGBA')
    scale = size / side
    for m in range(0, int(side) + 1, 5):
        draw.line([(m * scale, 0), (m * scale, size)], fill=(255, 255, 255, 60))
        draw.line([(0, m * scale), (size, m * scale)], fill=(255, 255, 255, 60))
    draw.polygon([tuple((p - (x0, z0)) * scale) for p in ring], outline=(255, 220, 0, 255), width=2)
    for k, wall in enumerate(walls):
        x, y = ((wall['a'] + wall['b']) / 2 + wall['out'] * 1.5 - (x0, z0)) * scale
        draw.ellipse([x - 12, y - 12, x + 12, y + 12], fill=(0, 0, 0, 200))
        draw.text((x, y), str(k), fill='white', font=_font(15), anchor='mm')
    picture.save(path, quality=92)


def facts(house, registry, walls):
    known = registry.get(str(house['id']), {})
    base = min(w['bottom'] for w in walls)
    return dict(address=f"{house.get('street', '?')} {house.get('number', '?')}", name=house.get('name'), id=house['id'],
                heightAboveGround=round(max(w['top'] for w in walls) - base, 1), floors=house.get('levels'), year=int(known['year']) if 'year' in known else None,
                wallMaterial=known.get('finish') or house.get('material'), wallColour=house.get('colour'),
                roofMaterial=known.get('roof'), roofShape=house.get('roofShape'), roofColour=house.get('roofColour'),
                areaM2=round(Polygon(house['ring']).area))


def write(house, walls, photos, scene, registry, commons, street, folder):
    """`photos` has (record, camera, picture), and `street` gives the street photos of a wall. Returns what sheet.json has."""
    folder.mkdir(parents=True, exist_ok=True)
    shifts, sheet = {}, dict(facts(house, registry, walls), credit=CREDIT, walls=[], commons=commons, above='above.jpg')
    for k, wall in enumerate(walls):
        entry = dict(wall=k, ringPoint=wall['point'], side=wall['side'], length=round(math.dist(wall['a'], wall['b']), 2), a=wall['a'].tolist(), b=wall['b'].tolist(),
                     bottom=round(wall['bottom'], 2), top=round(wall['top'], 2), joined=wall['joined'],
                     neighbour=wall['neighbour'] and f"{wall['neighbour'].get('street', '?')} {wall['neighbour'].get('number', '?')}", picture=None, photos=[], street=[])
        sheet['walls'].append(entry)
        if wall['joined'] > 0.8:
            continue
        entry['street'] = street(wall)
        views = []
        for record, camera, picture in photos:
            found = view(wall, camera, (record['width'], record['height']), scene)
            if found:
                views.append((record['date'], found, record, camera, picture))
        pages = []
        for date, found, record, camera, picture in choose(views):
            if record['id'] not in shifts:
                shifts[record['id']] = nudge(picture.mean(2), camera, house, scene)
            shift, edges = shifts[record['id']]
            title = f"wall {k}, {wall['side']}, {date}, photo {record['id']}, {found['density']:.1f} px/m, seen {found['seen']:.0%}"
            pages.append(_ruled(*straight(picture, camera, wall, scene, shift), wall, title))
            entry['photos'].append(dict(id=record['id'], date=date, pixelsPerMetre=round(found['density'], 2), seen=round(found['seen'], 2), behindTrees=round(found['trees'], 2),
                                        shift=[round(float(s), 1) for s in shift], shiftEdges=edges, errorPx=record['errorPx']))
        if pages:
            entry['picture'] = f'wall-{k}.png'
            _stack(pages).save(folder / entry['picture'])
    above(house, walls, folder / sheet['above'])
    (folder / 'sheet.json').write_text(json.dumps(sheet, indent=1, ensure_ascii=False))
    (folder / 'sheet.html').write_text(_page(sheet))
    return sheet


def _page(sheet):
    say = lambda v: html.escape(str(v))
    rows = ''.join(f'<tr><th>{say(k)}<td>{say(v)}' for k, v in sheet.items() if k not in ('walls', 'commons', 'above') and v is not None)
    parts = []
    for w in sheet['walls']:
        head = f"<h2>Wall {w['wall']}: {w['side']}, {w['length']} m long, {w['top'] - w['bottom']:.1f} m high</h2>"
        if w['picture']:
            parts.append(f'{head}<img src="{w["picture"]}">')
        else:
            parts.append(f"{head}<p>No picture. " + (f"{say(w['neighbour'])} stands against it.</p>" if w['joined'] > 0.8 else 'No photo shows it well enough.</p>'))
        parts += [f'<figure><img src="{say(p["picture"])}"><figcaption><a href="{say(p["page"])}">Mapillary {say(p["id"])}</a>, {say(p["date"])}, {say(p["creator"])}, CC BY-SA{"" if p["placed"] else ". The place is uncertain, so check that this is the right house"}</figcaption></figure>' for p in w['street']]
    photos = ''.join(f"<li><a href=\"{say(c['page'])}\">{say(c['title'])}</a>, {say(c['date'])}, {say(c['licence'])}, {say(c['author'])}, {c['metres']} m away" for c in sheet['commons'])
    return f"""<!doctype html><meta charset="utf-8"><title>{say(sheet['address'])}</title>
<style>body{{font:15px sans-serif;margin:24px}}img{{max-width:100%}}figure{{display:inline-block;width:31%;margin:4px}}th{{text-align:left;padding-right:16px}}</style>
<h1>{say(sheet['address'])}</h1><table>{rows}</table>
<p>Grid 1 m, stronger every 5 m. Yellow line: ground. Red stripes: behind another house. Green stripes: behind a tree. A wall is seen from outside.
The view from above is an orthophoto in which roofs lean away from the middle of the photo, so only the ground fits the yellow outline.</p>
<h2>From above, north up, grid 5 m</h2><img src="{sheet['above']}">{''.join(parts)}
<h2>Wikimedia Commons</h2><ul>{photos}</ul>"""
