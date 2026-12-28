"""Writes the three levels and the pictures of a baked figure."""
import json
import struct
import zlib

import numpy as np
from kit import DYED, FIBRE, dye_of, paint
from parts import only, swap
from shape import mix, smooth, unit

# Positions are shares of this length, as in src/people/material.js.
REACH = 2.2
# Of the pieces that `thins`, every n-th copy stays on a level, and each one is so much thicker.
THIN = [(1, 1.0), (2, 1.4), (7, 2.4)]
# Tufts for a square metre of long fur and of short felt, and the most for one figure. Felt with shorter fibres has none, because they looked like dirt on a face.
TUFTS = [(0.018, 2600), (0.015, 500)]
MOST_TUFTS = 2200
GAIN = 1.7


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def weights(fig, bones, p):
    # The file has four bones for each point, also for a model with fewer.
    table = np.zeros((len(p), max(4, len(fig.names))))
    for name, w in bones(p).items():
        table[:, fig.names.index(name)] += w
    best = np.argsort(-table, axis=1)[:, :4]
    w = np.take_along_axis(table, best, 1)
    w = w / w.sum(1, keepdims=True)
    whole = np.round(w * 255).astype(int)
    whole[:, 0] += 255 - whole.sum(1)
    return np.where(whole > 0, best, 0), whole


class Level:
    def __init__(self):
        self.lists = {k: [] for k in ('position', 'normal', 'uv', 'bone', 'weight', 'ink', 'part')}
        self.index, self.count = [], 0

    def add(self, p, n, uv, faces, bones, ink, part):
        for key, value in zip(self.lists, (p, n, uv, *bones, np.broadcast_to(ink, (len(p), 4)), np.full(len(p), part))):
            self.lists[key].append(value)
        self.index.append(faces + self.count)
        self.count += len(p)

    def bytes(self):
        joined = {k: np.concatenate(v) for k, v in self.lists.items()}
        index = np.concatenate(self.index)
        # Points without a triangle go away.
        used, index = np.unique(index, return_inverse=True)
        a = {k: v[used] for k, v in joined.items()}
        n = len(used)
        assert np.abs(a['position']).max() < REACH, 'a point is too far from the middle for the numbers of the file'
        points = np.column_stack([np.round(a['position'] / REACH * 32767), a['part']]).astype('<i2')
        normal = np.column_stack([np.round(a['normal'] * 127), np.zeros(n)]).astype('i1')
        uv = np.round(np.clip(a['uv'], 0, 1) * 65535).astype('<u2')
        rows = [points, normal, uv, *(a[key].astype('u1') for key in ('bone', 'weight', 'ink'))]
        return n, len(index.ravel()) // 3, b''.join(r.tobytes() for r in rows), index.ravel().astype('<u2').tobytes()


def write(fig, folder, size=1024):
    folder.mkdir(parents=True, exist_ok=True)
    levels = []
    for level in range(3):
        out = Level()
        for piece in fig.pieces:
            if level not in piece.levels:
                continue
            p, n, t, f = piece.coarse(level)
            uv = fig.uv(piece, t)
            ink = [255, 255, 255, piece.flags]
            if piece.copies:
                step, thick = THIN[level] if piece.thins else (1, 1.0)
                for m, bone in piece.copies[::step]:
                    m = np.asarray(m)
                    q = (p * [thick, 1, thick]) @ m[:3, :3].T + m[:3, 3]
                    out.add(q, unit(n @ m[:3, :3].T), uv, f, weights(fig, bone if callable(bone) else only(bone), q), ink, piece.tag)
                continue
            out.add(p, n, uv, f, weights(fig, piece.bones, p), ink, piece.tag)
            if piece.both:
                q = p * [-1, 1, 1]
                out.add(q, n * [-1, 1, 1], uv, f[:, ::-1], weights(fig, swap(piece.bones), q), ink, piece.tag)
        if level == 0:
            cards(fig, out)
        strips(fig, out, level)
        levels.append(out.bytes())
        print(f'{fig.name}: level {level} has {levels[-1][1]} triangles and {levels[-1][0]} points')
    header = json.dumps({'levels': [{'points': a, 'triangles': b} for a, b, *_ in levels]}).encode()
    header += b' ' * (-len(header) % 4)
    body = b''
    for _, _, points, index in levels:
        body += points + index + b'\0' * (-len(index) % 4)
    (folder / f'{fig.name}.bin').write_bytes(struct.pack('<I', len(header)) + header + body)
    pictures(fig, folder, size)


def bright(colour):
    return GAIN * colour / (1 + (GAIN - 1) * colour)


def bounced(open_, albedo):
    """The light in a hollow with the light that its walls send on, after Jimenez and others (2016). Hollows in white wool stay white, and those in red wool become more red."""
    a, b, c = 2.0404 * albedo - 0.3324, -4.7951 * albedo + 0.6417, 2.7552 * albedo + 0.6903
    # The page adds the shadow of the evening, so the deepest hollows are not black here.
    open_ = 0.18 + 0.82 * open_
    return np.clip(np.maximum(open_, ((open_ * a + b) * open_ + c) * open_), 0, 1)


def half(image, size):
    k = image.shape[0] // size
    return image.reshape(size, k, size, k, -1).mean((1, 3))


def save_png(path, pixels):
    """The first row of the file is the lower edge, because WebGL starts there."""
    data = np.round(np.clip(pixels, 0, 1) * 255).astype(np.uint8)
    h, w, n = data.shape
    rows = np.concatenate([np.zeros((h, 1), np.uint8), data.reshape(h, w * n)], 1).tobytes()
    chunk = lambda kind, body: struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body))
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, {3: 2, 4: 6}[n], 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 6)) + chunk(b'IEND', b''))


def pictures(fig, folder, size):
    m = fig.maps
    # The evening in the globe is darker than the light of a studio.
    base = bright(m['colour'])
    colour = half(base * bounced(m['ao'][..., :1], base), size)
    dye = half(m['dye'][..., :1], size)
    normal = unit(half(m['normal'], size) * 2 - 1) * 0.5 + 0.5
    colour, dye = tuft(fig, colour, dye, size)
    if fig.locks:
        colour, dye = lock_picture(fig, colour, dye, size)
    # Four squares in one picture, because a lossy file would mix the channels of one square. The page puts them together again.
    grey = lambda a: np.repeat(a, 3, -1)
    save_png(folder / f'{fig.name}.png', np.concatenate([srgb(colour), grey(dye), grey(normal[..., :1]), grey(normal[..., 1:2])]))


def outward(piece, u, v):
    """The normals at single places of a piece."""
    e = 1e-3
    a, b = np.clip(v - e, 0, 1), np.clip(v + e, 0, 1)
    n = np.cross(piece.surface(u + e, v) - piece.surface(u - e, v), piece.surface(u, b) - piece.surface(u, a))
    return unit(n) * (-1 if piece.flip else 1)


def cards(fig, out):
    """Tufts of single fibres: small triangles that stand on the wool, see tuft(). The shader shows those along the outline."""
    r = np.random.default_rng(3)
    wanted = []
    for piece in fig.pieces:
        many = next((n for long, n in TUFTS if piece.fibres and piece.fibres['long'] >= long), 0) * (3 if piece.name.startswith(('Head', 'Ear')) else 1)
        if many and not piece.copies:
            wanted.append((piece, many * piece.around * piece.long * (2 if piece.both else 1)))
    room = min(MOST_TUFTS, fig.most - sum(len(f) for f in out.index))
    if room <= 0:
        return
    less = min(1, room / max(1, sum(n for _, n in wanted)))
    x, y, w, h = fig.card
    for piece, many in wanted:
        n = max(2, int(round(many * less)))
        u, v = r.uniform(0.002, 0.998, (n, 1)), r.uniform(0.04, 0.96, (n, 1))
        s = piece.spot(np.repeat(u, 4, 1), np.repeat(v, 4, 1))
        s.high = piece.relief(s) if piece.relief else 0 * s.u
        at, up, high = s.p[:, 0], outward(piece, u, v)[:, 0], np.asarray(s.high)[:, 0]
        colour = paint(piece.colour, s)
        tone = srgb(bright(colour[:, 0]) * r.uniform(0.8, 1.05, (n, 1))) * 255
        dyed = dye_of(piece, s, colour)[:, 0] > 0.5
        flow, long = piece.fibres.get('flow'), piece.fibres['long']
        comb = flow(at) if flow else r.normal(size=(n, 3)) * 0.5
        for i in range(n):
            if piece.both and r.random() < 0.5:
                side, flip = swap(piece.bones), np.array([-1, 1, 1])
            else:
                side, flip = piece.bones, np.ones(3)
            z = unit(up[i] * 0.7 + comb[i] * 0.6 + r.normal(size=3) * 0.18)
            a = unit(np.cross(z, r.normal(size=3)))
            wide, tall = long * 0.95, long * r.uniform(0.75, 1.3)
            foot = at[i] + up[i] * (high[i] - 0.004)
            q = np.array([foot - a * wide / 2, foot + a * wide / 2, foot + z * tall]) * flip
            k = r.integers(3) / 3
            uv = np.array([[k, 0], [k + 1 / 3, 0], [k + 1 / 6, 1]]) * [w, h] + [x, y]
            bones = weights(fig, side, q[:1])
            out.add(q, np.broadcast_to(up[i] * flip, (3, 3)), uv, np.array([[0, 1, 2]]), [np.repeat(b, 3, 0) for b in bones], [*tone[i], FIBRE | (DYED if dyed[i] else 0)], piece.tag & ~7)


def strips(fig, out, level):
    for i, (points, normals, wide, colour, bones, levels, flags, tag) in enumerate(fig.locks):
        if level not in levels or level and i % 2:
            continue
        points, normals = (points, normals) if level == 0 else (points[[0, len(points) // 2, -1]], normals[[0, len(points) // 2, -1]])
        n = len(points)
        x, y, w, h = fig.lock_card
        side = unit(np.cross(np.gradient(points, axis=0), normals)) * wide * (1 if level == 0 else 1.6) / 2
        p = np.stack([points - side, points + side], 1).reshape(-1, 3)
        k, t = i % 3 / 3, np.linspace(0, 1, n)
        uv = np.stack([np.tile([k + 0.004, k + 1 / 3 - 0.004], n), np.repeat(t, 2)], -1) * [w, h] + [x, y]
        a = np.arange(n - 1) * 2
        faces = np.concatenate([np.stack([a, a + 1, a + 3], -1), np.stack([a, a + 3, a + 2], -1)])
        if (np.cross(p[1] - p[0], p[3] - p[0]) @ normals[0]) < 0:
            faces = faces[:, ::-1]
        out.add(p, np.repeat(normals, 2, 0), uv, faces, weights(fig, bones, p), [*np.round(srgb(colour) * 255), flags], tag)


def tuft(fig, colour, dye, size):
    """Draws three tufts in a free corner. Their alpha is the shape of the fibres."""
    x, y, w, h = (np.array(fig.card) * size).astype(int)
    r = np.random.default_rng(8)
    alpha = np.zeros((h * 4, w * 4))
    wide = w * 4 / 3
    t = np.linspace(0, 1, h * 8)
    for k in range(3):
        for _ in range(13):
            # The fibres meet at the tip, because the card is a triangle.
            foot, tall = r.uniform(0.12, 0.88), r.uniform(0.55, 0.97)
            px = (k + mix(foot, 0.5 + r.normal() * 0.05, (t * tall) ** 1.3) + 0.12 * r.normal() * t * (1 - t)) * wide
            py = t * tall * (h * 4 - 1)
            for d in (-1, 0, 1, 2):
                ok = (px + d > k * wide + 2) & (px + d < (k + 1) * wide - 3) & (d < 2.4 - t * 1.6) & (d > t * 1.4 - 1.5)
                alpha[py[ok].astype(int), (px[ok] + d).astype(int)] = 1
    dye[y:y + h, x:x + w, 0] = alpha.reshape(h, 4, w, 4).mean((1, 3))
    colour[y:y + h, x:x + w] = 1
    return colour, dye


def lock_picture(fig, colour, dye, size):
    """Three locks of wavy hair. The alpha is their shape, and the colour is the light and the shadow on single hairs."""
    x, y, w, h = (np.array(fig.lock_card) * size).astype(int)
    r = np.random.default_rng(12)
    fine = 4
    alpha, tone = np.zeros((h * fine, w * fine)), np.ones((h * fine, w * fine))
    wide = w * fine / 3
    row = np.arange(h * fine)
    t = row / (h * fine)
    for k in range(3):
        bend, turn = r.normal() * 0.6, r.uniform(0, 6)
        # The hairs that are drawn last lie on top and are lighter.
        for i in range(70):
            foot, end = r.uniform(-0.36, 0.36), r.uniform(0.62, 0.99)
            narrow = 1 - 0.72 * smooth(0.35, 1.0, t)
            wave = 0.075 * np.sin(t * 9 + turn) * smooth(0, 0.3, t) + 0.03 * np.sin(t * 17 + r.uniform(0, 6))
            line = (k + 0.5 + foot * narrow + wave + 0.05 * bend * t * t) * wide
            half = r.uniform(1.6, 3.2) * (1 - 0.7 * smooth(end - 0.25, end, t))
            own = mix(0.45, 1.0, i / 69) * r.uniform(0.85, 1.1)
            for d in range(-3, 4):
                ok = (np.abs(d) <= half) & (t < end) & (line + d > k * wide + 3) & (line + d < (k + 1) * wide - 4)
                at = (line[ok] + d).astype(int)
                alpha[row[ok], at] = 1
                tone[row[ok], at] = own * (1 - 0.35 * np.abs(d) / 3.2)
    small = lambda a: a.reshape(h, fine, w, fine).mean((1, 3))
    share = small(alpha)
    dye[y:y + h, x:x + w, 0] = share
    colour[y:y + h, x:x + w] = (small(tone * alpha) / np.maximum(share, 0.05) * (share > 0.05) + (share <= 0.05) * 0.6)[..., None]
    return colour, dye
