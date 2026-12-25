"""Facade type of a building. The Land Board model has only two uses and the map mostly says "yes",
so size, roof shape and district decide. This is a guess for most buildings."""
import zlib

import numpy as np
import shapely

from area import local

SHED, TIMBER, PLASTER, BRICK, PANEL, BLOCK, SHOP, INDUSTRY, PUBLIC, CHURCH = range(10)


def _district(*corners):
    return shapely.Polygon([local(*c) for c in corners])


# Share of timber houses among small pitched houses, as an estimate from street photos.
DISTRICTS = [
    ('Karlova', 0.85, _district((58.3745, 26.722), (58.3738, 26.738), (58.3700, 26.752), (58.3610, 26.742), (58.3615, 26.722), (58.3700, 26.716))),
    ('Supilinn', 0.9, _district((58.3835, 26.700), (58.3950, 26.695), (58.3950, 26.712), (58.3862, 26.7225), (58.3825, 26.716))),
    ('Ülejõe', 0.65, _district((58.3830, 26.726), (58.3930, 26.716), (58.3960, 26.735), (58.3860, 26.748), (58.3800, 26.738))),
    ('Vaksali', 0.6, _district((58.3830, 26.700), (58.3725, 26.700), (58.3690, 26.716), (58.3760, 26.716))),
    ('Tähtvere', 0.25, _district((58.3830, 26.700), (58.3860, 26.685), (58.3930, 26.690), (58.3950, 26.697), (58.3850, 26.707))),
    ('Tammelinn', 0.4, _district((58.3725, 26.700), (58.3690, 26.716), (58.3570, 26.712), (58.3560, 26.680), (58.3700, 26.680))),
]
ANNELINN = _district((58.3835, 26.748), (58.3830, 26.775), (58.3720, 26.792), (58.3620, 26.785), (58.3640, 26.758), (58.3735, 26.742))
ELSEWHERE = 0.3
# The map calls office houses, shops and halls `commercial`. No photo shows an office house as wide as this, and a supermarket at Sõbra 41 has 3,700 m².
WIDEST_OFFICE = 3000
LOWEST_OFFICE = 6
SHOPS = {'retail', 'commercial', 'supermarket', 'mall', 'kiosk'}
WORKS = {'industrial', 'warehouse', 'hangar', 'silo', 'manufacture', 'farm_auxiliary', 'barn'}
SMALL = {'garage', 'garages', 'shed', 'carport', 'service', 'hut'}
PUBLIC_USE = {'school', 'kindergarten', 'university', 'college', 'hospital', 'public', 'civic', 'government', 'office', 'sports_centre', 'train_station', 'dormitory', 'hotel'}


def is_office(tags, area, height):
    levels = tags.get('building:levels', '')
    storeys = int(levels) if levels.isdigit() else 0
    return tags.get('building') == 'commercial' and not tags.get('shop') and height > LOWEST_OFFICE and (area < WIDEST_OFFICE or storeys > 2)


def kind(h, is_flat):
    use, plan, height = h['tags'].get('building', 'yes'), h['plan'], h['top'] - h['base']
    area, place = plan.area, plan.centroid
    if use in {'church', 'chapel', 'cathedral'}:
        return CHURCH
    if use in SMALL or (h['use'] == 20 and area < 130) or area < 28 or height < 2.6:
        return SHED
    if h['tags'].get('emergency') == 'ambulance_station':
        return PUBLIC
    if is_office(h['tags'], area, height):
        return PUBLIC
    if use in SHOPS or h['tags'].get('shop'):
        return SHOP
    if use in WORKS or (h['use'] == 20 and use == 'yes'):
        return INDUSTRY
    if use in PUBLIC_USE or h['tags'].get('amenity'):
        return PUBLIC
    box = plan.minimum_rotated_rectangle.exterior.coords
    sides = sorted(np.hypot(*np.subtract(box[i], box[i + 1])) for i in (0, 1))
    if is_flat or height > 14:
        if h.get('finished'):
            return PLASTER if use == 'detached' or area < 100 else BLOCK
        if ANNELINN.contains(place) and height > 12.5 and area > 260:
            return PANEL
        if height < 7 and area > 600:
            return SHOP
        if height > 12.5 and sides[1] > 2.6 * sides[0] and area > 450:
            return BRICK
        return BLOCK if area > 160 else PLASTER
    if area > 700:
        return BRICK if height > 8 else INDUSTRY
    share = next((s for _, s, ring in DISTRICTS if ring.contains(place)), ELSEWHERE)
    if (zlib.crc32(str(h['id']).encode()) % 1000) / 1000 < share:
        return TIMBER
    return BRICK if area > 330 and height > 9 else PLASTER
