"""Parts that several figures have: limbs, boots, mittens, eyes, buttons, cloth edges, spines, locks of wool. The sizes are those of the figure that asks."""
import numpy as np
import wool
from kit import CUP, GLOSS, fibres, threads
from shape import (TURN, Creases, ball, bar, cut, egg, frame, join, keyed, lathe, layers, mix, moved, noise, placed, radial, rgb, rotation,
                   smooth, spline, tube, unit, vec)

HALF = np.pi / 2


# Bones.

def only(bone):
    return lambda p: {bone: np.ones(len(p))}


def torso(fig, long=False, front=0.55, back=0.12):
    """A coat hangs from the spine. Below the hips it goes partly with the legs, and a `long` one also with the calves."""
    j = fig.joints
    chain = ['Pelvis', 'Spine', 'Spine1', 'Spine2']
    hip, knee, size = j['LThigh'][1], j['LCalf'][1], j['Neck'][1] / 0.945

    def f(p):
        out = {}
        ys = [j[n][1] for n in chain]
        for i, name in enumerate(chain):
            up = np.clip((p[:, 1] - ys[i - 1]) / (ys[i] - ys[i - 1]), 0, 1) if i else np.ones(len(p))
            down = np.clip((ys[i + 1] - p[:, 1]) / (ys[i + 1] - ys[i]), 0, 1) if i < 3 else np.ones(len(p))
            out[name] = np.minimum(up, down)
        ahead = smooth(-0.5, 0.8, p[:, 2] / np.maximum(np.hypot(p[:, 0], p[:, 2]), 1e-6))
        k = mix(back, front, ahead) * smooth(hip + 0.03, hip - 0.24 * size, p[:, 1])
        left = smooth(-0.2 * size, 0.2 * size, p[:, 0])
        for n in chain:
            out[n] = out[n] * (1 - k)
        low = smooth(knee + 0.05, knee - 0.2, p[:, 1]) * 0.6 if long else 0
        for side, share in (('L', left), ('R', 1 - left)):
            out[side + 'Thigh'] = k * share * (1 - low)
            if long:
                out[side + 'Calf'] = k * share * low
        return out
    return f


def arm(fig, side='L', shoulder=0.07):
    j = fig.joints
    a, b, c = (j[side + n] for n in ('UpperArm', 'Forearm', 'Hand'))
    way = unit(c - a)
    elbow = (b - a) @ way
    has_clavicle = side + 'Clavicle' in j

    def f(p):
        s = (p - a) @ way
        k, body = smooth(elbow - 0.075, elbow + 0.075, s), 1 - smooth(-shoulder, shoulder * 0.8, s)
        return {side + 'UpperArm': (1 - k) * (1 - body), side + 'Forearm': k * (1 - body), 'Spine2': body * (0.6 if has_clavicle else 1), **({side + 'Clavicle': body * 0.4} if has_clavicle else {})}
    return f


def leg(fig, side='L'):
    j = fig.joints
    knee = j[side + 'Calf'][1]
    hip = j[side + 'Thigh'][1]

    def f(p):
        k = smooth(knee + 0.05, knee - 0.05, p[:, 1])
        top = smooth(hip - 0.02, hip + 0.08, p[:, 1]) * 0.5
        return {side + 'Thigh': (1 - k) * (1 - top), side + 'Calf': k, 'Pelvis': top}
    return f


def foot(fig, low, high, side='L'):
    def f(p):
        w = smooth(low, high, p[:, 1])
        return {side + 'Foot': 1 - w, side + 'Calf': w}
    return f


def swap(bones):
    """The bones of the mirrored copy."""
    def f(p):
        flip = {'L': 'R', 'R': 'L'}
        two = lambda n: flip[n[0]] + n[1:] if n[0] in 'LR' and len(n) > 1 and n[1].isupper() else n
        return {two(n): w for n, w in bones(p * [-1, 1, 1]).items()}
    return f


# Cloth.

class Wrap:
    """The outline of a body as rings [y, half width, half depth, forward]. Other clothes lie on it."""

    def __init__(self, rows, dents=None):
        self.rows = np.array([list(r) + [0] * (4 - len(r)) for r in rows], float)
        self.dents = dents

    def at(self, a, y, lift=0.0):
        a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float))
        w, d, z = np.moveaxis(keyed(self.rows, y), -1, 0)
        extra = lift + (self.dents(a, y) if self.dents else 0)
        return np.stack([np.sin(a) * (w + extra), y, np.cos(a) * (d + extra) + z], -1)

    def out(self, a, y):
        e = 0.01
        return unit(np.cross(self.at(a + e, y) - self.at(a - e, y), self.at(a, y + e) - self.at(a, y - e)))

    def frame(self, a, y, lift=0.0):
        return frame(self.at(a, y, lift), self.out(a, y))


def slab(at, thick=0.008, edge=0.06, front=0.74):
    """Cloth with two sides from `at(x, y, lift)`, where x goes from -1 to 1 and y from 0 to 1. The columns run around it, and the share `front` of them is outside."""
    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        outer = u <= front
        x = np.where(outer, -1 + 2 * u / front, 1 - 2 * (u - front) / (1 - front))
        round_ = np.sqrt(np.clip(1 - np.clip((np.abs(x) - (1 - edge)) / edge, 0, 1) ** 2, 0, 1))
        lift = np.where(outer, 1, -1) * round_ * thick / 2
        close = np.sqrt(np.clip(1 - np.clip(np.abs(v * 2 - 1) - 0.985, 0, 1) ** 2 / 0.015 ** 2, 0, 1))
        return at(x, v, lift * close + thick / 2)

    def columns(n):
        # A coarse mesh must have a column on each edge, or the cloth ends in teeth.
        outside = max(2, min(n - 1, round(n * 0.8)))
        x = np.linspace(-1, 1, outside + 1)
        if outside > 6:
            x[1:-1] = np.linspace(edge - 1, 1 - edge, outside - 1)
        return np.concatenate([(x + 1) / 2 * front, np.linspace(front, 1, n - outside + 1)[1:]])
    f.columns = columns
    return f


def along_edge(points, size=0.012, gap=0.02, out=None, thick=0.0016, colour='#f3e9d6'):
    """Blanket stitches along a line of points on cloth. `out` are the normals there. They are only in the bake."""
    points = np.asarray(points, float)
    step = np.linalg.norm(np.diff(points, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(step)])
    n = max(3, int(s[-1] / gap))
    at = np.stack([np.interp((np.arange(n) + 0.5) / n * s[-1], s, points[:, k]) for k in range(3)], -1)
    up = np.stack([np.interp((np.arange(n) + 0.5) / n * s[-1], s, out[:, k]) for k in range(3)], -1)
    way = unit(np.stack([np.interp((np.arange(n) + 0.5) / n * s[-1], s, np.gradient(points[:, k])) for k in range(3)], -1))
    side = np.cross(up, way)
    t = np.linspace(0, 1, 5)[None, :, None]
    line = at[:, None] + side[:, None] * t * size + up[:, None] * (0.001 + 0.0022 * np.sin(t * np.pi))
    return threads(line, thick, colour)


def running(points, out, long=0.012, gap=0.01, thick=0.0016, colour='#f3e9d6'):
    """A line of single stitches."""
    points = np.asarray(points, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
    n = max(2, int(s[-1] / (long + gap)))
    t = (np.arange(n)[:, None] + np.linspace(0.05, 0.05 + long / (long + gap), 5)[None]) / n * s[-1]
    at = np.stack([np.interp(t, s, points[:, k]) for k in range(3)], -1)
    up = np.stack([np.interp(t, s, np.asarray(out)[:, k]) for k in range(3)], -1)
    return threads(at + up * (0.0005 + 0.002 * np.sin(np.linspace(0, np.pi, 5)))[None, :, None], thick, colour)


def sleeve(fig, wrap_in, r, elbow=0.95, wrist=0.8, creases=(), bunch=0.012, start=None, end=0.0, crest=None, drop=0.012):
    """A sleeve from inside the body to the wrist. Cloth piles up in folds above the wrist and in the bend of the elbow."""
    j = fig.joints
    a, b, c = j['LUpperArm'], j['LForearm'], j['LHand']
    first = vec(*(start if start is not None else (a[0] - wrap_in, a[1] + 0.015, a[2])))
    last = c + unit(c - b) * end
    points = [first, a + vec(0.01, 0.0, 0), mix(a, b, 0.5) + vec(0.005, -0.004, 0), b + vec(0.006, -0.006, -0.01), mix(b, last, 0.5) + vec(0, -drop, 0), last]
    folds = Creases(list(creases), wide=1.4)

    def warp(p, a_, v, radius):
        middle = p * 0
        u = (a_ / TURN) % 1
        # Rings of cloth above the wrist, each one a little tilted.
        near = smooth(0.55, 0.8, v) * smooth(1.0, 0.93, v)
        wave = np.sin((v * 13 + 0.55 * np.sin(a_ + 1.2) + 0.3 * np.sin(a_ * 2 + v * 9)) * np.pi)
        ring = near * bunch * np.sign(wave) * np.abs(wave) ** 0.75
        # The inside of the elbow.
        bend = np.exp(-((v - 0.52) / 0.09) ** 2) * bunch * 0.7 * np.sin((v - 0.52) * 60 + 0.4 * np.sin(a_ * 2)) * (0.45 + 0.55 * np.cos(a_ - 0.4))
        amount = ring + bend + folds(u, v)
        return p, amount
    rows = [[0, r * 1.0], [0.14, r * 1.12], [0.3, r * 1.05], [0.5, r * elbow], [0.72, r * 0.95], [0.88, r * 1.02], [0.97, r * wrist], [1, r * wrist * 0.82]]
    base = tube(points, rows, up=(0, 0, 1), round_ends=False)
    middle = tube(points, 1e-5, up=(0, 0, 1), round_ends=False)

    def f(u, v):
        p, m = base(u, v), middle(u, v)
        way = unit(p - m)
        return p + way * warp(p, np.asarray(u) * TURN, np.asarray(v), None)[1][..., None]
    return f


# Hands. y goes along the fingers, x to the thumb and z out of the back of the hand.

def hand_frame(fig, side='L'):
    j = fig.joints
    at = j[side + 'Hand']
    along = unit(j[side + 'Finger2'] - at)
    thumb = j[side + 'Finger01'] - at
    thumb = unit(thumb - along * (thumb @ along))
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = thumb, along, np.cross(thumb, along), at
    return m


def add_mittens(fig, size, colour, relief, dye=0.0, point=1.0, cuff=None, fibres=None, low=(14, 9), thumb_colour=None, density=1.3, flat=0.66, long=1.0):
    """Mittens with a palm that is a little hollow, a thumb and a soft point."""
    m = hand_frame(fig)
    k = size
    path = np.array([[0.0, -0.045, 0.0], [0, 0.0, 0.002], [0.004, 0.05 * long, 0.006], [0.004, 0.105 * long, 0.002], [0.0, 0.158 * long, -0.016]]) * k
    rows = [[0, 0.046 * k], [0.2, 0.053 * k], [0.45, 0.071 * k], [0.7, 0.069 * k], [0.88, 0.047 * k], [0.97, 0.02 * k], [1, 0.0]]
    hand = tube(path, rows, up=(0, 0, 1), flat=flat, round_ends=False)
    fig.add('Mitten', moved(hand, m), low, only('LHand'), colour, relief, dye=dye, both=True, fibres=fibres, density=density)
    thumb = tube(np.array([[0.022, -0.004, 0.002], [0.052, 0.022, 0.0], [0.081, 0.052, -0.006], [0.09, 0.088, -0.014]]) * k, [[0, 0.03 * k], [0.4, 0.031 * k], [0.8, 0.027 * k], [1, 0.02 * k]], up=(0, 0, 1), flat=0.85)
    fig.add('Thumb', moved(thumb, m), (8, 6), only('LHand'), thumb_colour or colour, relief, dye=dye, both=True, fibres=fibres and {**fibres, 'count': fibres['count'] // 4}, density=density)


# Feet.

def foot_frame(fig):
    ankle, toe = fig.joints['LFoot'], fig.joints['LToe0']
    return placed((ankle[0], 0, ankle[2]), rotation(y=np.arctan2(toe[0] - ankle[0], toe[2] - ankle[2])))


def add_boots(fig, wide, long, shaft, colour, relief=None, sole='#4a342c', trim='#e8d9b8', slouch=0.01, toe=1.0, up=0.0, fibres=None, cuff=None, low=(20, 12), leg_wide=None, seed=4, bend=None):
    """Felt boots with a round toe, a heel, a sole and folds at the ankle. `up` lifts the toe."""
    m = foot_frame(fig)
    w, l = wide / 2, long / 2
    lw = leg_wide or w * 0.92
    ahead = long * 0.17
    solid = join(egg((0, w * 0.62, ahead + l * 0.42), (w * 1.0, w * 0.74 * toe, l * 0.62)), egg((0, w * 0.6, ahead - l * 0.55), (w * 0.84, w * 0.8, l * 0.46)), 0.04)
    solid = join(solid, bar((0, w * 0.9, ahead - l * 0.42), (0.0, shaft - lw * 0.55, -0.008), lw * 0.95, lw), 0.045)
    folds = Creases([[0.5, 0.60, 0.72, 0.64, 0.028, slouch], [0.5, 0.68, 0.24, 0.72, 0.03, slouch * 1.1], [0.62, 0.77, 0.86, 0.73, 0.03, slouch * 0.8], [0.12, 0.7, 0.32, 0.66, 0.03, slouch * 0.7]], wide=1.5)
    raw = radial(lambda p: np.maximum(solid(p), 0.012 - p[..., 1]), (0, w * 0.95, ahead - l * 0.3), reach=long)

    def boot(u, v):
        p = raw(u, v)
        n = unit(p - [0, w * 0.95, ahead - l * 0.3])
        p = p + n * (folds(u, v) * smooth(0.02, 0.05, p[..., 1]))[..., None]
        p[..., 1] = np.maximum(p[..., 1], 0.012)
        if up:
            p = p + curl(p)
        return p

    def curl(p):
        k = smooth(ahead + l * 0.15, ahead + l * 1.05, p[..., 2])
        return np.stack([p[..., 0] * -0.35 * k, up * k ** 1.5, -up * 0.25 * k ** 2], -1)
    bones = foot(fig, w * 1.2, w * 1.2 + 0.07)
    # The poles of the surface are the sole and the open end, so few rows are lost there.
    fig.add('Boot', moved(lambda u, v: boot(u, mix(0.1, 0.985, np.asarray(v))), m), low, bones, colour, relief, both=True, fibres=fibres, part=3, density=1.1)

    def outline(p, a, v):
        s, c = np.sin(a), np.cos(a)
        heel = smooth(0.35, -0.5, c)
        q = np.stack([p[..., 0] * mix(1.03, 0.86, heel), p[..., 1], p[..., 2]], -1)
        return q + curl(q) if up else q
    h = 0.02
    rings = [[0.0, 0.0, 0.0, ahead], [0.0, w * 0.9, l * 0.96, ahead], [0.004, w * 1.02, l * 1.02, ahead], [h * 0.8, w * 1.06, l * 1.04, ahead], [h, w * 1.03, l * 1.02, ahead], [h * 1.05, w * 0.8, l * 0.8, ahead]]
    piece = fig.add('Sole', moved(lathe(rings, outline), m), (18, 5), bones, sole, lambda s: wool.felt(s.p, 0.001), both=True, part=3, density=0.5)
    if trim:
        a = np.linspace(-np.pi, np.pi, 160)
        ring = lathe([[h * 1.0, w * 1.035, l * 1.02, ahead], [h * 1.01, w * 1.035, l * 1.02, ahead]], outline)
        line = ring((a / TURN) + 0.5, a * 0)
        out = unit(line - [0, h, ahead])
        n = 34
        pick = np.linspace(0, 159, n + 1).astype(int)[:-1]
        t = np.linspace(0, 1, 4)[None, :, None]
        stitch = line[pick][:, None] + vec(0, 0.018, 0) * t - out[pick][:, None] * (t * 0.012) + out[pick][:, None] * 0.0015
        p, f, c, d = threads(stitch, 0.0019, trim)
        fig.pieces[-2].extra.append((p @ m[:3, :3].T + m[:3, 3], f, c, d))
    return m


# Faces.

class Face:
    """A head of one soft mass. `solid` is a distance, `centre` a point inside it."""

    def __init__(self, fig, solid, centre):
        self.fig, self.solid, self.centre = fig, solid, np.asarray(centre, float)
        self.surface = radial(solid, centre)

    def on(self, az, el, lift=0.0):
        p = self.surface.on(np.asarray(az, float), np.asarray(el, float))
        return p + self.out(az, el) * lift if np.any(lift) else p

    def out(self, az, el):
        e = 1e-2
        az, el = np.asarray(az, float), np.asarray(el, float)
        return unit(np.cross(self.surface.on(az + e, el) - self.surface.on(az - e, el), self.surface.on(az, el + e) - self.surface.on(az, el - e)))

    def frame(self, az, el, lift=0.0):
        return frame(self.on(az, el, lift), self.out(az, el))

    def refresh(self, solid):
        self.solid = solid
        self.surface = radial(solid, self.centre)


def warped_face(surface, wide=0.45, arc=TURN, low=-1.45, high=1.45):
    """The front `arc` of a head between two heights. The middle has more columns, and so more texels."""
    def f(u, v):
        x = np.asarray(u, float) - 0.5
        return surface(0.5 + (x * (1 - wide) + wide * 4 * x ** 3) * arc / TURN, (mix(low, high, np.asarray(v, float)) / np.pi + 0.5))
    return f


def eye_colour(gaze, iris='#4a2a16', pupil='#070505', rim='#120a08', size=0.62, hole=0.36, white=None):
    """`white` is the colour of the ball beside the iris. A lid that turns leaves a part of it bare."""
    dark, brown, edge = rgb(pupil), rgb(iris), rgb(rim)

    def f(s, centre, r):
        d = np.arccos(np.clip(unit(s.p - centre) @ gaze, -1, 1))
        k = smooth(hole - 0.04, hole + 0.04, d)[..., None]
        shine = (0.55 + 0.9 * smooth(0.2, -0.8, (s.p[..., 1] - centre[1]) / r) * smooth(hole, size, d))[..., None]
        c = mix(dark, brown * shine * 1.3, k)
        c = mix(c, edge, smooth(size - 0.08, size + 0.05, d)[..., None])
        return c if white is None else mix(c, rgb(white), smooth(size + 0.16, size + 0.24, d)[..., None])
    return f


def add_eye(fig, face, side, az, el, r, colour, skin, sink=0.35, open_=0.42, tilt=0.12, low_open=-0.55, iris='#4a2a16', look=(0.0, 0.0), hood=0.3, felt=None, lashes=None, at=None, size=0.62, hole=0.36, lid_bone='Head', far=1.75, white=None):
    """A ball of glass between two lids of felt. `open_` is the angle of the edge of the upper lid, and `tilt` lifts its outer corner. A lid that turns has a bone in the middle of the eye, and goes on to `far` behind it."""
    m = face.frame(az * side, el)
    # The eyes of an animal look ahead more than its face does.
    z = unit(m[:3, 2] * 0.45 + vec(0.14 * side, 0.02, 0.75))
    m = frame(m[:3, 3] - m[:3, 2] * r * sink, z)
    if at is not None:
        m[:3, 3] = at
    centre = m[:3, 3]
    gaze = m[:3, :3] @ unit(vec(look[0], look[1], 1))
    name = 'LR'[side < 0]
    paint_ = eye_colour(gaze, iris, size=size, hole=hole, white=white)
    fig.add('Eye' + name, moved(ball((0, 0, 0), r), m), (16, 10), only('Head'), lambda s: paint_(s, centre, r), flags=GLOSS, density=0.9, fine=0.0012, counts=[(16, 10), (9, 6), (6, 4)])

    def lid(edge, far, thick, puff, tip):
        def f(u, v):
            v = np.asarray(v, float)
            x = (np.asarray(u, float) - 0.5) * 2
            lon = x * 1.75
            first = edge + tilt * x * side - 0.24 * np.sign(edge if edge else 1) * np.abs(x) ** 2.4 * (1 if tip > 0 else 0.6)
            # The edge of the lid is round: its first part turns in to the glass.
            k = np.clip((v - 0.14) / 0.86, 0, 1)
            e = first + (far - first) * k
            turn = np.clip(v / 0.14, 0, 1)
            deep = r * (1.02 + thick * np.sin(turn * HALF) + puff * np.sin(k * np.pi * 0.62) ** 1.3)
            e = e - tip * 0.10 * np.sin(turn * np.pi) * 0.6
            return np.stack([np.sin(lon) * np.cos(e) * deep, np.sin(e) * deep, np.cos(lon) * np.cos(e) * deep], -1)
        return f
    mine = dict(closed=False, fibres=felt, density=1.2, fine=0.0016)
    upper = fig.add('Lid' + name, moved(lid(open_, far, 0.2, hood, 1), m), (12, 7), only(lid_bone), skin, lambda s: wool.felt(s.p, 0.0012), **mine, counts=[(12, 7), (7, 3), (4, 1)])
    lower = fig.add('LowLid' + name, moved(lid(low_open, -1.75, 0.16, hood * 0.6, -1), m), (12, 5), only('Head'), skin, lambda s: wool.felt(s.p, 0.0012), **mine, counts=[(12, 5), (6, 2), (4, 1)])
    for piece in (upper, lower):
        n = np.cross(np.gradient(piece.surface(*np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 9))), axis=1), np.gradient(piece.surface(*np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 9))), axis=0))
        p = piece.surface(*np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, 9)))
        piece.flip = (n * (p - centre)).sum() < 0
    if lashes:
        x = np.linspace(-0.85, 0.85, 9)
        lon = x * 1.5
        e = open_ + tilt * x * side - 0.24 * np.abs(x) ** 2.4
        a = np.stack([np.sin(lon) * np.cos(e), np.sin(e), np.cos(lon) * np.cos(e)], -1) * r * 1.18
        b = a + np.stack([np.sin(lon) * 0.5, 0.35 + 0 * lon, np.cos(lon) * 0.5], -1) * r * 0.5
        p, f, c, d = threads(np.stack([a, mix(a, b, 0.5) - [0, r * 0.06, 0], b], 1) @ m[:3, :3].T + centre, 0.0022, lashes)
        upper.extra.append((p, f, c, d))
    return m


def animal_head(fig, solid, c, mouth, eyes, tone, lid, neck=None, arc=TURN * 0.999, low=-1.3, high=1.05, fuzz=(60000, 0.022), iris='#3a1d10', groove=(0.0105, 0.022), counts=((38, 23), (17, 11), (10, 6)), flow=None, line='#2c120c', **dyed):
    """A head of felt with fur, a carved mouth and two eyes of glass between lids. `solid` is the mass around `c`, and `mouth` lists the points of the left half of the mouth.
    `eyes` are { az, el, r, open_, tilt, sink, look } and `tone(spot, turn, height)` is the colour of the fur."""
    face = Face(fig, solid, c)
    lines = []
    for s in (1, -1):
        solid, cut_ = carve(face, solid, [(x * s, y + (0.007 if s > 0 and i == len(mouth) - 1 else 0), z) for i, (x, y, z) in enumerate(mouth)], groove[0], 0.01, 0.5)
        lines.append(cut_)
    az, el, r = eyes['az'], eyes['el'], eyes['r']
    for s in (1, -1):
        m = face.frame(az * s, el)
        solid = cut(solid, egg(m[:3, 3] + m[:3, 2] * 0.011, r * 1.1), 0.03)
    face.refresh(solid)
    apart = near(lines, 0.005)

    def skin(s):
        a, e = angles(s.p, c)
        return mix(wool.hues(tone(s, a, e), s.p, 0.1), rgb(line), (0.95 * smooth(groove[1], groove[1] - 0.007, apart(s.p)))[..., None])
    flow = flow or (lambda p: unit((p - c) * [1.2, 0.5, 0] + [0, -0.02, 0] - [0, 0, 0.12]))
    fig.add('Head', warped_face(face.surface, 0.38, arc, low, high), counts[0], neck or only('Head'), skin, lambda s: wool.felt(s.p, 0.0022),
            fibres=fur(fuzz[0], fuzz[1], 0.0009, 0.94, flow, 0.4, 0.14, where=lambda s: 1 - 0.97 * smooth(groove[1] + 0.004, groove[1] - 0.002, apart(s.p))), density=1.5, fine=0.0022, closed=False, inside=False, counts=list(counts), **dyed)
    for side, more in ((1, 0.0), (-1, eyes.get('lazy', -0.08))):
        add_eye(fig, face, side, az, el, r, None, lambda s: wool.hues(rgb(lid), s.p, 0.12), sink=eyes.get('sink', 0.04), open_=eyes['open_'] + more, tilt=eyes.get('tilt', -0.15), low_open=eyes.get('low', -0.6), hood=0.16, felt=fur(1600, 0.013, 0.0009, 0.92), iris=iris, look=eyes.get('look', (0.0, 0.0)), size=0.8, hole=eyes.get('hole', 0.5))
    return face


def doll_head(fig, y0, size, skin, blush, nose=0.03, cheeks=(0.1, 0.075), eyes=(0.4, 0.1, 0.027), mouth=(0.36, -0.077, 0.026), brows=(0.46, 0.066, 0.05), thread='#8f3a34', pink='#e59c88', hair='#8a7d72', neck=0.085, fine_hair=26000, low=-1.35, high=0.95, arc=4.4):
    """The head of a sewn doll: one soft ball with full cheeks, two beads as eyes, a small ball as a nose and a mouth of one thread.
    `eyes` are the turn and the height on the ball and the size, and `mouth` is [half of its turn, height, how far the corners go up].
    `brows` are single stitches of thick thread: [height, length, how much the outer end drops]."""
    c = vec(0, y0, 0)
    w, h, d = size
    solid = join(egg((0, y0 + h * 0.12, -0.005), (w, h, d)), egg((0, y0 - h * 0.34, 0.02), (w * 0.97, h * 0.68, d * 0.9)), 0.07)
    for s in (1, -1):
        solid = join(solid, egg((cheeks[0] * s, y0 - 0.045, d * 0.6), (cheeks[1], cheeks[1] * 0.9, cheeks[1] * 0.85)), 0.06)
    solid = join(solid, bar((0, y0 - h * 0.5, 0.0), (0, y0 - h * 1.4, -0.005), neck, neck), 0.04)
    face = Face(fig, solid, c)
    az, el, r = eyes
    # The thread that holds a bead pulls the felt in.
    for s in (1, -1):
        solid = cut(solid, egg(face.on(az * s, el), r * 1.25), 0.03)
    face.refresh(solid)
    base, red = rgb(skin), rgb(blush)

    def colour(s):
        q = s.p - [0, y0 - 0.04, 0]
        cheek = smooth(0.055, 0.02, np.hypot(np.abs(q[..., 0]) - cheeks[0] * 1.08, q[..., 1])) * (s.p[..., 2] > 0)
        return wool.hues(mix(base, red, (0.5 * cheek)[..., None]), s.p, 0.035)
    neck_ = lambda p: {'Head': smooth(y0 - 0.23, y0 - 0.15, p[:, 1]), 'Neck': 1 - smooth(y0 - 0.23, y0 - 0.15, p[:, 1])}
    fig.add('Head', warped_face(face.surface, 0.4, arc, low, high), (32, 20), neck_, colour, lambda s: 0.0007 * noise(s.p, 0.03, 4), fibres=fur(fine_hair, 0.013, 0.0007, 0.97, None, 1.0, 0.05), density=1.6, fine=0.0022, closed=False, inside=False, counts=[(32, 20), (15, 9), (9, 5)])
    for s in (1, -1):
        m = frame(face.on(az * s, el, -r * 0.05), unit(face.out(az * s, el) * 0.6 + vec(0.1 * s, 0, 0.6)))
        side = 'LR'[s < 0]
        fig.add('Eye' + side, moved(ball((0, 0, 0), (r, r * 1.12, r * 0.62)), m), (12, 8), only('Head'), '#120c0b', flags=GLOSS, density=0.8, fine=0.0014, counts=[(12, 8), (8, 5), (5, 3)])
    wide, height, up = mouth
    a = np.linspace(-wide, wide, 15)
    line = np.array([face.surface.along(vec(np.sin(t) * w, height + up * (t / wide) ** 2, np.cos(t) * w)) for t in a])
    line = line + unit(line - c) * 0.002
    fig.add('Smile', tube(line, [[0, 0.004], [0.08, 0.0056], [0.5, 0.0052], [0.92, 0.0056], [1, 0.004]]), (6, 14), only('Head'), lambda s: wool.hues(rgb(thread), s.p, 0.12), lambda s: 0.0007 * np.sin((s.along / 0.009 + s.u) * TURN), density=1.3, fine=0.0006, counts=[(6, 14), (4, 8), (3, 5)])
    high_, long, drop = brows
    for s in (1, -1):
        t = np.linspace(-1, 1, 7)
        line = face.on((az + t * long / w) * s, high_ + (0.03 if s < 0 else 0) - drop * (t + 0.35) ** 2, 0.002)
        fig.add('Brow' + 'LR'[s < 0], tube(line, [[0, 0.0035], [0.2, 0.0065], [0.8, 0.006], [1, 0.0035]]), (6, 7), only('Head'), lambda s: wool.hues(rgb(hair), s.p, 0.12), lambda s: 0.0009 * np.sin((s.along / 0.011 + s.u) * TURN), density=1.0, fine=0.0007, counts=[(6, 7), (4, 4), (3, 2)])
    if nose:
        at = face.on(0.0, (eyes[1] - 0.2) * 0.9, nose * 0.45)
        fig.add('Nose', ball(at, (nose * 1.08, nose * 0.95, nose * 0.9)), (12, 8), only('Head'), lambda s: wool.hues(rgb(pink), s.p, 0.06), lambda s: wool.felt(s.p, 0.0008), fibres=fur(1800, 0.01, 0.0007, 0.95, None, 1.0, 0.08), density=1.2, counts=[(12, 8), (7, 5), (5, 3)])
    return face


def brow(fig, face, name, line, thick, colour, seed=1, lift=0.4, count=2600, long=0.035, levels=(0, 1), bone='Head'):
    """A bushy brow along [az, el] points: a soft roll with long strands."""
    points = face.on(*np.array(line, float).T) + face.out(*np.array(line, float).T) * thick * lift
    way = unit(points[-1] - points[0])
    surface = tube(points, [[0, thick * 0.6], [0.35, thick], [1, thick * 0.45]], up=(0, 0, 1), flat=0.75)
    fig.add(name, surface, (7, 6), only(bone), colour, lambda s: layers(s.p, 0.012, seed, 3) * thick * 0.35,
            fibres=dict(count=count, long=long, thick=0.0013, lie=0.35, flow=lambda p: way * np.sign(0.4 + 0 * p[:, :1]) + vec(0, 0.35, 0), curl=0.35, seed=seed, tint=0.25), density=1.0, levels=levels, counts=[(7, 6), (5, 3), (4, 2)])


# Small things.

def add_button(fig, name, m, r, bones, colour, holes=4, thread='#f3e9d6', wood=False, levels=(0, 1), worn='all'):
    rings = [[-r * 0.1, r * 0.7], [0, r * 0.98], [r * 0.2, r * 1.04], [r * 0.36, r * 0.95], [r * 0.34, r * 0.74], [r * 0.24, r * 0.62], [r * 0.25, 0]]
    face = lathe(rings)
    turn = placed((0, 0, 0), rotation(x=HALF))
    grain = lambda s: wool.hues(rgb(colour), s.p * [1, 6, 1] if wood else s.p, 0.22 if wood else 0.05, 4, 0.02)
    piece = fig.add(name, moved(face, m @ turn), (10, 5), bones, grain, density=1.2, flags=GLOSS if not wood else 0, fine=0.0012, levels=levels, counts=[(10, 5), (6, 3), (5, 2)], worn=worn)
    h = r * 0.24
    lines = np.array([[[-h, -h, 0], [0, 0, r * 0.12], [h, h, 0]], [[-h, h, 0], [0, 0, r * 0.12], [h, -h, 0]]]) + [0, 0, r * 0.27]
    p, f, c, d = threads(lines, r * 0.1, thread)
    piece.extra.append((p @ m[:3, :3].T + m[:3, 3], f, c, d))
    return piece


def slack(rows, folds, sag=None, sag_at=(0.45, 0.25)):
    """A round garment over `rows` with creases, whose lower edge does not hang even."""
    def drop(p, a, v):
        q = p + unit(p * [1, 0, 1]) * folds(a / TURN + 0.5, v)[..., None]
        if sag:
            q[..., 1] += sag(a) * smooth(*sag_at, p[..., 1])
        return q
    return lathe(rows, drop)


def cord(fig, name, points, r, bones, colour, plies=3, low=(6, 20), turns=None, **options):
    """A twisted cord."""
    base = tube(points, r, **{k: options.pop(k) for k in ('up', 'flat') if k in options})
    turns = turns or base.long / (r * 7)
    relief = lambda s: np.abs(np.sin((s.u * plies / 2 + s.v * turns * plies / 2) * TURN)) ** 0.7 * r * 0.35
    return fig.add(name, base, low, bones, colour, relief, **{'density': 0.8, **options})


def fringe(points, down, long, count, thick, colour, seed=2, spread=0.2, strands=5):
    """Loose ends of yarn for the bake and for pictures, as threads."""
    r = np.random.default_rng(seed)
    t = np.linspace(0, 1, count * strands)
    at = np.stack([np.interp(t, np.linspace(0, 1, len(points)), np.asarray(points)[:, k]) for k in range(3)], -1)
    s = np.linspace(0, 1, 7)[None, :, None]
    aside = r.normal(size=(len(at), 1, 3)) * spread * long
    return threads(at[:, None] + np.asarray(down) * long * s * r.uniform(0.8, 1.15, (len(at), 1, 1)) + aside * s ** 2, thick, colour)


def add_mug(fig, colour, second, size=1.0):
    """A mug in the right hand. The page shows it only to those who drink."""
    m = hand_frame(fig, 'R')
    up, ahead = np.array(fig.cup['up']), np.array(fig.cup['ahead'])
    at = (m @ vec(0, 0.075 * size, 0, 1))[:3] + ahead * 0.075 * size
    y = unit(up)
    x = unit(np.cross(y, ahead))
    f = np.eye(4)
    f[:3, 0], f[:3, 1], f[:3, 2], f[:3, 3] = x, y, np.cross(x, y), at
    k = size
    rings = [[-0.052, 0], [-0.052, 0.036], [-0.045, 0.045], [0.0, 0.047], [0.046, 0.048], [0.052, 0.045], [0.046, 0.041], [0.03, 0.039], [0.03, 0]]
    light, dark = rgb(second), rgb(colour)
    band = lambda s: np.where(((np.abs((s.u * 14) % 1 - 0.5) * 2 + (s.p - at) @ y / 0.022 / k) % 1.4 < 0.6)[..., None] & (np.abs((s.p - at) @ y)[..., None] < 0.03 * k), light, dark)
    top = lambda s: np.where((s.v > 0.8)[..., None], rgb('#4a2614'), band(s))
    fig.add('Cup', moved(lathe([[a * k, b * k] for a, b in rings]), f), (12, 9), only('RHand'), top, flags=CUP, density=0.6, counts=[(12, 9), (8, 6), (5, 4)])
    fig.add('CupEar', moved(tube(np.array([[-0.044, 0.026, 0], [-0.075, 0.02, 0], [-0.077, -0.018, 0], [-0.044, -0.026, 0]]) * k, 0.0085 * k), f), (6, 6), only('RHand'), colour, flags=CUP, density=0.5, levels=(0, 1), counts=[(6, 6), (4, 3), (3, 2)])


# Heads of animals and people.

def fur(count, long=0.02, thick=0.0009, lie=0.94, flow=None, curl=0.4, tint=0.14, seed=1, where=None):
    return dict(count=count, long=long, thick=thick, lie=lie, flow=flow, curl=curl, tint=tint, seed=seed, where=where)


def carve(face, solid, line, r=0.0115, soft=0.01, end=1.0):
    """A groove along points near the head, for a mouth. It ends in a share `end` of the radius. Returns the new solid and the line on the skin."""
    pts = np.array([face.surface.along(np.asarray(p, float) - face.centre) for p in line])
    size = r * np.linspace(1, end, len(pts))
    for a, b, ra, rb in zip(pts[:-1], pts[1:], size[:-1], size[1:]):
        solid = cut(solid, bar(a, b, ra, rb), soft)
    return solid, pts


def near(lines, fade=0.0):
    """The distance to the closest of the lines. At their ends it is larger by `fade`, so a mouth becomes thin there."""
    parts = []
    for line in lines:
        more = fade * np.linspace(0, 1, len(line)) ** 2
        # A bar with a negative radius is a line that is farther away.
        parts += [bar(p, q, -m, -n) for p, q, m, n in zip(line[:-1], line[1:], more[:-1], more[1:])]
    return lambda p: np.min([d(p) for d in parts], 0)


def yarn_hair(centre, pole, thick=0.013, seed=1, wobble=0.35):
    """Hair of thick yarn that is combed from the parting in the middle to a point on each side. `pole` is the direction of the left one.
    Returns the relief and a colour that is a function of the base colour."""
    c, q = np.asarray(centre, float), unit(np.asarray(pole, float))
    e = unit(np.cross(q, vec(0, 1, 0.2)))
    f = np.cross(q, e)

    def threads_of(p):
        d = (p - c) * np.where(p[..., :1] - c[0] < 0, [-1.0, 1, 1], [1.0, 1, 1])
        size = np.linalg.norm(d, axis=-1)
        d = d / size[..., None]
        far = np.arccos(np.clip(d @ q, -1, 1))
        around = np.arctan2(d @ f, d @ e)
        # Fewer threads near the point, so none of them becomes too thin.
        n = TURN * size.mean() / thick
        k = around / TURN * n + wobble * noise(np.stack([around * 2, far * 3], -1), 1.0, seed) * 2 + (p[..., 0] < c[0]) * 1000
        return k, far * size

    def relief(s):
        k, along = threads_of(s.p)
        x = (k - np.floor(k) - 0.5) * 2
        high = noise(np.stack([np.floor(k) * 7.3, 0 * k], -1), 1.0, seed + 1)
        ply = np.abs(np.sin((along / (thick * 1.9) + x * 0.4) * np.pi)) ** 0.8
        return thick * (0.42 * np.sqrt(np.clip(1 - x * x, 0, 1)) * (0.72 + 0.28 * ply) + 0.13 * high)

    def tone(base):
        def f_(s):
            k, along = threads_of(s.p)
            own = noise(np.stack([np.floor(k) * 5.1, 0 * k + 3], -1), 1.0, seed + 2)[..., None]
            x = np.abs(k - np.floor(k) - 0.5) * 2
            return wool.hues(base * (1 + 0.24 * own), s.p, 0.08) * mix(1.12, 0.42, smooth(0.55, 1.0, x))[..., None]
        return f_
    return relief, tone


def rope(fig, name, points, r, bones, base, plies=3, turns=None, up=(0, 0, 1), **options):
    """A braid as `plies` ropes of yarn that go around each other."""
    t = np.linspace(0, 1, 121)
    line = spline(np.asarray(points, float), t)
    long = np.linalg.norm(np.diff(line, axis=0), axis=1).sum()
    turns = turns or long / (r * 5.2)
    way = unit(np.gradient(line, axis=0))
    side = unit(np.cross(way, np.asarray(up, float)))
    out = np.cross(side, way)
    counts = options.pop('counts', None)
    size = options.pop('size', lambda t: 1 + 0 * t)(t)[:, None]
    for k in range(plies):
        phase = t * turns * TURN / 1.0 + k * TURN / plies
        path = line + side * (np.sin(phase)[:, None] * r * 0.62) * size + out * (np.sin(2 * phase)[:, None] * r * 0.34) * size
        own = tube(path, np.column_stack([t, r * 0.62 * size[:, 0]]), flat=0.8, up=up)
        n = max(2, round(TURN * r * 0.62 / 0.013))
        relief = lambda s, n=n: 0.0052 * np.sqrt(np.clip(1 - (((s.u * n + s.along * 9) % 1 - 0.5) * 2) ** 2, 0, 1)) * (0.8 + 0.2 * np.abs(np.sin((s.along / 0.024 + s.u * n * 0.4) * np.pi)))
        tone = lambda s: wool.hues(base, s.p, 0.1) * mix(0.4, 1.12, np.clip(s.high / 0.005, 0, 1))[..., None]
        fig.add(f'{name}{k}', own, (7, 20), bones, tone, relief, counts=counts, **options)


def angles(p, c):
    d = p - c
    return np.arctan2(d[..., 0], d[..., 2]), np.arctan2(d[..., 1], np.hypot(d[..., 0], d[..., 2]))


def add_ear(fig, name, m, r, colour, inner, deep=1.0, fibres=None, **more):
    """A round ear with a hollow. y is up and z is the front."""
    shell = lathe([[-0.02, 0.0], [-0.02, r * 0.78], [-0.004, r * 0.98], [0.014, r], [0.021, r * 0.86], [0.006, r * 0.66], [-0.006 * deep, r * 0.3], [-0.008 * deep, 0]])
    fig.add(name, moved(shell, m @ placed((0, r * 0.7, 0), rotation(x=HALF))), (14, 7), only('Head'), lambda s: mix(wool.hues(rgb(colour), s.p, 0.12), rgb(inner), smooth(0.6, 0.72, s.v)[..., None]), lambda s: wool.felt(s.p, 0.0014),
            fibres=fibres or fur(2200, 0.016), counts=[(14, 7), (7, 4), (5, 2)], **more)


def pompon(fig, name, at, r, bones, colour, second=None, dye=0.0, seed=7, **more):
    """A ball of cut yarn."""
    lumps = lambda s: r * 0.09 * layers(s.p, r * 0.35, seed, 3)
    base = rgb(colour)
    tone = lambda s: wool.hues(base if second is None else np.where((noise(s.p, r * 0.4, 3) > 0.1)[..., None], base, rgb(second)), s.p, 0.12)
    spikes = dict(count=5200, long=r * 0.42, thick=0.0022, lie=0.0, flow=None, curl=1, tint=0.2, seed=seed, lift=r * 0.12)
    fig.add(name, ball(at, r), (12, 8), bones, tone, lumps, dye=dye, fibres=spikes, density=0.9, counts=[(12, 8), (7, 5), (5, 3)], **more)


def scarf_ring(fig, name, wide, deep, y, r, colour, relief, dye, tilt=0.02, turns=((0.0, 0.0), (0.045, -0.012)), low=(11, 26), flat=0.75, **more):
    """A thick scarf in turns that press into each other."""
    bones = lambda p: {'Spine2': 0.65 + 0 * p[:, 0], 'Neck': 0.35 + 0 * p[:, 0]}
    for i, (up, out) in enumerate(turns):
        a = np.linspace(np.pi, 3 * np.pi, 25)
        wave = 0.012 * np.sin(a * 2 + i * 2) + 0.008 * np.sin(a * 3 + i)
        ring = np.stack([np.sin(a) * (wide + out), y + up + wave - np.cos(a) * tilt * (1 - 2 * i), np.cos(a) * (deep + out) + 0.01], -1)
        base, mid = tube(ring, r, flat=flat, up=(0, 0, 1), round_ends=False), tube(ring, 1e-5, flat=flat, up=(0, 0, 1), round_ends=False)

        def rolled(u, v, base=base, mid=mid, i=i):
            p = base(u, v)
            n = unit(p - mid(u, v))
            u, v = np.asarray(u), np.asarray(v)
            fold = 0.16 * np.sin((u * 2 + v * 3 + i * 0.3) * TURN) + 0.12 * np.sin((u * 3 - v * 5) * TURN)
            return p + n * (r * fold)[..., None]
        fig.add(f'{name}{i}', rolled, low, bones, colour, relief, dye=dye, density=0.95, counts=[low, (6, 12), (4, 7)], **more)


def scarf_end(fig, name, path, normals, wide, thick, bones, colour, relief, dye, low=(12, 10), fringe_colour='#f3e9d6', long=0.07, ripple=0.4, flare=1.15, **more):
    """An end of a scarf: a thick band along `path` that hangs in soft waves, with a fringe."""
    t = np.linspace(0, 1, len(path))
    path, normals = np.asarray(path, float), np.asarray(normals, float)

    def at(x, v, lift):
        p, n = spline(path, v), unit(spline(normals, v))
        e = 1e-3
        way = unit(spline(path, np.minimum(v + e, 1)) - spline(path, np.maximum(v - e, 0)))
        side = np.cross(way, n)
        w = wide * mix(0.8, flare, smooth(0, 0.5, v))
        bend = ripple * wide * (0.35 * np.sin(x * 2.4 + v * 5 + 1) * smooth(0, 0.3, v) + 0.18 * np.sin(v * 13 + x))
        return p + side * (x * w)[..., None] + n * (lift + bend)[..., None]
    fig.add(name, slab(at, thick, 0.16), low, bones, colour, relief, dye=dye, open_cage=0.8, density=0.95, counts=[low, (7, 5), (5, 2)], **more)
    # Tassels.
    e = np.linspace(-0.88, 0.88, 7)
    ends = at(e, 0 * e + 0.985, 0 * e)
    down = unit(spline(path, 1.0) - spline(path, 0.95)) * 0.5 + vec(0, -0.6, 0)
    n = unit(normals[-1])
    copies = [(along(p, -down + vec(0.12 * np.sin(i * 2.1), 0, 0.1 * np.cos(i * 1.7)), n), bones) for i, p in enumerate(ends)]
    tassel = tube([[0, 0.004, 0], [0, -0.02, 0.002], [0.003, -long * 0.6, 0], [0, -long, 0.003]], [[0, 0.006], [0.12, 0.0095], [0.25, 0.0075], [0.8, 0.0125], [1, 0.009]], round_ends=False)
    fig.add(name + 'Fringe', tassel, (5, 4), None, fringe_colour if isinstance(fringe_colour, str) else fringe_colour, lambda s: 0.0018 * np.abs(np.sin((s.u * 4 + s.v * 0.6) * np.pi)), copies=copies, dye=dye if fringe_colour is colour else 0.0, density=0.8, levels=(0, 1), counts=[(5, 3), (3, 1), (3, 1)], **more)


def along(at, way, up=(0, 0, 1), size=1.0):
    """A matrix whose y axis goes along `way`, and whose z axis is close to `up`."""
    y = unit(np.asarray(way, float))
    x = unit(np.cross(y, np.asarray(up, float)))
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x * size, y * size, np.cross(x, y) * size, at
    return m
