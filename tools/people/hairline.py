"""Separates painted hair from skin in the picture of a head, so that the page can give the hair another colour. The picture is a
photo, and at the edge of the hair one pixel shows strands and skin together. Only numpy is needed, see `recolour`."""
import numpy as np

# The median of the hair. Lighter strands need room above it.
GREY = .68
lum = lambda a: a[..., :3] @ np.array([.3, .59, .11])
smooth = lambda low, high, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - low) / (high - low), 0, 1))

def blur(a, k):
    for axis in (0, 1):
        n = a.shape[axis]
        c = np.cumsum(np.concatenate([np.repeat(np.take(a, [0], axis), k, axis), a, np.repeat(np.take(a, [-1], axis), k + 1, axis)], axis, dtype=np.float64), axis)
        a = (np.take(c, range(2 * k, 2 * k + n), axis) - np.take(c, range(0, n), axis)) / (2 * k)
    return a

def spread(picture, share, sizes):
    'the colour of the pixels with a share, which goes on over the others. The nearest ones count most.'
    result, known = np.zeros(picture.shape), np.zeros(share.shape)
    for k in sizes:
        near = blur(share[..., None], k)[..., 0]
        colour = blur(picture * share[..., None], k) / np.maximum(near, 1e-4)[..., None]
        part = (1 - known) * np.clip(near / .06, 0, 1)
        result += colour * part[..., None]; known += part
    return result + (1 - known)[..., None] * (picture * share[..., None]).sum((0, 1)) / max(share.sum(), 1e-6)

def grey_strands(picture):
    'the brightness of the flat strips of hair, on the same scale as the hair on the head'
    light = lum(picture)
    return (GREY * (np.maximum(light, .004) / np.median(light[picture[..., 3] > .3])) ** .85).clip(.1, 1)

def recolour(photo, C, also=None):
    """Returns the picture with grey hair, the share of the hair for each pixel, and the own colour of the hair. The page multiplies the picture
    with the new colour by that share, so `share * grey + (1 - share) * skin` has to come out in linear light. `also` marks more hair, for example a bun."""
    n = photo.shape[0]; v, u = np.mgrid[0:n, 0:n] / n; photo = photo[..., :3].astype(np.float64)
    light = lum(photo); side = abs(u - .5)
    scalp = (v > .70) & (side > .26) & (light > .004); cheek = (side < .12) & (v > .60) & (v < .66)
    own, skin = np.median(photo[scalp], 0), np.median(photo[cheek], 0)
    def between(picture, low, high):
        'where a colour lies between two others, from 0 to 1, and how far they are from each other'
        way = high - low; far = (way ** 2).sum(-1)
        return np.clip(((picture - low) * way).sum(-1) / np.maximum(far, 1e-4), 0, 1), np.sqrt(far)
    nearer = blur(between(photo, skin, own)[0][..., None], 2)[..., 0]
    if C.get('blond'):  # fair strands are as light as skin, but less red
        pure = photo / np.maximum(light, .02)[..., None]
        nearer = np.maximum(nearer, blur(between(pure, skin / lum(skin), own / lum(own))[0][..., None], 3)[..., 0])
    # Eyebrows, nostrils and the shadow below the chin are as dark as hair.
    ellipse = np.sqrt(((u - .5) / .155) ** 2 + ((v - .70) / .15) ** 2)
    allowed = np.clip((ellipse - .92) / .16, 0, 1) * np.clip((v - .47 - .15 * np.clip((.31 - side) / .04, 0, 1)) / .06, 0, 1)
    if C.get('fringe'): allowed = np.maximum(allowed, np.clip((v - C['fringe']) / .012, 0, 1))
    if 'hairlow' in C: allowed = np.maximum(allowed, np.clip((side - .15) / .02, 0, 1) * np.clip((v - C['hairlow']) / .03, 0, 1))
    sure = np.clip((side - .27) / .03, 0, 1) * np.clip((v - .62) / .04, 0, 1)
    if not C.get('balding'): sure = np.maximum(sure, np.clip((v - .93) / .02, 0, 1))
    if C.get('blond'): sure = np.maximum(sure, np.clip((side - .17) / .03, 0, 1) * np.clip((v - .80) / .03, 0, 1))
    if 'hairends' in C: sure = np.maximum(sure, np.clip((side - .31) / .02, 0, 1) * np.clip((v - C['hairends']) / .02, 0, 1))
    if also is not None: sure = np.maximum(sure, also); allowed = np.maximum(allowed, also)
    # The light on a face changes from place to place, so each strand is compared with the skin and the hair beside it.
    is_skin = (nearer < .2) & (light > .1) & (sure < .1) & (v > .35); is_hair = (np.maximum(sure, nearer * allowed) > .75) & (light > .004)
    beside, strands = spread(photo, is_skin * 1.0, (10, 30, 90)), spread(photo, is_hair * 1.0, (10, 30, 90))
    share, far = between(photo, beside, strands)
    # Fair hair has nearly the colour of skin, and only its place tells them apart.
    known = np.clip((far - .1) / .15, 0, 1)
    share = np.maximum(smooth(.15, .85, share) * known + smooth(.1, .9, blur(nearer[..., None], 6)[..., 0]) * (1 - known), sure)
    # Inside the hair a bright strand is still hair.
    for k in (8, 24): share = np.maximum(share, smooth(.6, .9, blur((share * allowed)[..., None], k)[..., 0]))
    middle = np.median(light[scalp]); local = lum(strands)
    hair = np.clip(lum(photo - (1 - share)[..., None] * beside) / np.maximum(share, .2), .3 * local, 2 * local)
    hair = local + (hair - local) * smooth(.4, .95, share)
    grey = (GREY * (np.maximum(hair, .004) / middle) ** .85).clip(.1, 1) ** 2.2
    bare = np.clip(beside + (photo - beside) * ((1 - share) ** 3)[..., None], 0, 1) ** 2.2
    dyed = share * allowed
    # At the edge the grey has the hue of the skin. Otherwise the skin between the strands turns grey, and a pale line goes round the face.
    hue = bare / np.maximum(lum(bare), 1e-3)[..., None]; hue = 1 + (hue - 1) * (1 - smooth(.6, 1, dyed))[..., None]
    mixed = photo ** 2.2 * (1 - allowed)[..., None] + bare * ((1 - share) * allowed)[..., None] + hue * (grey * dyed)[..., None]
    return np.clip(mixed, 0, 1) ** (1 / 2.2), np.clip(grey * dyed / np.maximum(lum(mixed), 1e-4), 0, 1), own
